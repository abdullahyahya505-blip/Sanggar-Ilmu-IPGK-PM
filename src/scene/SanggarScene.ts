import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDING_LABEL_ANCHORS,
  CAMERA_PRESETS,
  GAZEBOS,
  getInsideGazeboCamera,
  LIGHTING_PALETTES,
  type CameraPresetId,
  type CameraTargetState,
  type LightingMode,
  type ProjectedLabel,
} from './constants';
import { buildBuildingsSystem } from './buildings';
import { buildEnvironmentSystem } from './environment';
import { buildGazeboSystem } from './gazebos';
import { createProceduralTextures } from './textures';

export interface SceneCallbacks {
  onSelectGazebo: (id: number | null) => void;
  onUserCancelAutoRotate: () => void;
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onContextLost: (lost: boolean) => void;
  onError: (message: string) => void;
}

// Pre-allocated scratch helpers (zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _colC = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SanggarScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.Fog;
  private skyMat: THREE.ShaderMaterial;

  private textures: ReturnType<typeof createProceduralTextures>;
  private gazeboSys: ReturnType<typeof buildGazeboSystem>;
  private buildingsSys: ReturnType<typeof buildBuildingsSystem>;
  private envSys: ReturnType<typeof buildEnvironmentSystem>;
  private envMapTex: THREE.Texture;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private pointerActive = false;
  private lastHoverTime = 0;

  private camTransition: { pos: THREE.Vector3; target: THREE.Vector3; active: boolean } = {
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
    active: false,
  };

  private lightingMode: LightingMode = 'day';
  private lightBlend = 0; // 0 = day, 1 = evening
  private lightTargetBlend = 0;
  private autoRotate = false;
  private selectedGazeboId: number | null = null;
  private showLabels = true;
  private disposed = false;

  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastTime = 0;
  private resizeObserver: ResizeObserver;

  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.scene = new THREE.Scene();
    const dayPal = LIGHTING_PALETTES.day;
    this.fog = new THREE.Fog(dayPal.fogColor, dayPal.fogNear, dayPal.fogFar);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(dayPal.skyHorizon);

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 260);
    const initial = CAMERA_PRESETS.bird;
    this.camera.position.set(...initial.position);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = dayPal.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Studio RoomEnvironment reflection for realistic glass & metal roofs
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMapTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTex;
    this.scene.environmentIntensity = dayPal.envIntensity;
    pmrem.dispose();

    // Gradient sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(dayPal.skyTop) },
        uMid: { value: new THREE.Color(dayPal.skyMid) },
        uHorizon: { value: new THREE.Color(dayPal.skyHorizon) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uTop, smoothstep(0.24, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 24, 16), this.skyMat);
    this.scene.add(skyDome);

    // 3-point warm/cool outdoor lighting rig (1 shadow caster for mobile efficiency)
    this.hemiLight = new THREE.HemisphereLight(
      dayPal.hemiSky,
      dayPal.hemiGround,
      dayPal.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(dayPal.sunColor, dayPal.sunIntensity);
    this.sunLight.position.set(...dayPal.sunPosition);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 120;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.sunLight.target.position.set(0, 0, -2);

    this.fillLight = new THREE.DirectionalLight(dayPal.fillColor, dayPal.fillIntensity);
    this.fillLight.position.set(30, 18, -22);
    this.scene.add(this.fillLight);

    // Procedural textures & 3D scene assemblies
    this.textures = createProceduralTextures(this.renderer);
    this.envSys = buildEnvironmentSystem(this.textures);
    this.buildingsSys = buildBuildingsSystem(this.textures);
    this.gazeboSys = buildGazeboSystem(this.textures);

    this.scene.add(this.envSys.group);
    this.scene.add(this.buildingsSys.group);
    this.scene.add(this.gazeboSys.group);

    // OrbitControls tuned for desktop + touch phones
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initial.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.panSpeed = 0.85;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 88;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.045; // Never dip below ground
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.9;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.update();

    this.raycaster.layers.set(1);

    // Cancel camera animation & auto-rotate smoothly whenever user manually takes control
    this.controls.addEventListener('start', () => {
      if (this.camTransition.active) {
        this.camTransition.active = false;
      }
      if (this.autoRotate) {
        this.autoRotate = false;
        this.controls.autoRotate = false;
        this.callbacks.onUserCancelAutoRotate();
      }
    });
    this.controls.addEventListener('change', () => {
      this.clampAboveGround();
      this.requestRender();
    });

    // Pointer tap/hover listeners on canvas
    this.boundPointerDown = (e) => {
      this.pointerActive = true;
      this.pointerDownPos.x = e.clientX;
      this.pointerDownPos.y = e.clientY;
    };
    this.boundPointerUp = (e) => {
      if (!this.pointerActive) return;
      this.pointerActive = false;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      // Treat as tap only if minimal drag distance
      if (Math.hypot(dx, dy) < 8) {
        this.handleTap(e);
      }
    };
    this.boundPointerMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (now - this.lastHoverTime < 60) return;
      this.lastHoverTime = now;
      this.handleHover(e);
    };
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.boundContextRestored = () => {
      this.callbacks.onContextLost(false);
      this.requestRender();
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Pre-compile shaders on hardware GPUs to prevent first-interaction hitch
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.requestRender();
  }

  private clampAboveGround(): void {
    if (this.controls.target.y < 0.05) {
      this.controls.target.y = 0.05;
    }
    if (this.camera.position.y < 0.45) {
      this.camera.position.y = 0.45;
    }
  }

  private raycastGazebos(clientX: number, clientY: number): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.gazeboSys.hitMeshes, false);
    if (hits.length === 0) return null;
    const id = hits[0].object.userData.gazeboId;
    return typeof id === 'number' ? id : null;
  }

  private handleTap(e: PointerEvent): void {
    const id = this.raycastGazebos(e.clientX, e.clientY);
    this.setSelectedGazebo(id);
    this.callbacks.onSelectGazebo(id);
  }

  private handleHover(e: PointerEvent): void {
    const id = this.raycastGazebos(e.clientX, e.clientY);
    this.gazeboSys.setHovered(id);
    this.renderer.domElement.style.cursor = id !== null ? 'pointer' : 'grab';
    this.requestRender();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  }

  public setSelectedGazebo(id: number | null): void {
    this.selectedGazeboId = id;
    this.gazeboSys.setSelected(id);
    this.requestRender();
  }

  public setCameraPreset(preset: CameraPresetId): void {
    let targetState: CameraTargetState;
    if (preset === 'inside') {
      const gz =
        GAZEBOS.find((g) => g.id === (this.selectedGazeboId ?? 5)) ?? GAZEBOS[4];
      if (this.selectedGazeboId === null) {
        this.setSelectedGazebo(gz.id);
        this.callbacks.onSelectGazebo(gz.id);
      }
      targetState = getInsideGazeboCamera(gz);
    } else {
      targetState = CAMERA_PRESETS[preset];
    }

    this.camTransition.pos.set(...targetState.position);
    this.camTransition.target.set(...targetState.target);
    this.camTransition.active = true;

    if (this.autoRotate) {
      this.autoRotate = false;
      this.controls.autoRotate = false;
    }
    this.requestRender();
  }

  public enterGazebo(id: number): void {
    const gz = GAZEBOS.find((g) => g.id === id);
    if (!gz) return;
    this.setSelectedGazebo(id);
    this.callbacks.onSelectGazebo(id);
    const targetState = getInsideGazeboCamera(gz);
    this.camTransition.pos.set(...targetState.position);
    this.camTransition.target.set(...targetState.target);
    this.camTransition.active = true;
    if (this.autoRotate) {
      this.autoRotate = false;
      this.controls.autoRotate = false;
    }
    this.requestRender();
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    // On software WebGL keep autoRotate driven gently only when user activates it
    this.controls.autoRotate = enabled && !this.isSoftwareGl;
    if (enabled) {
      this.camTransition.active = false;
      // Gently pull toward center overview target if user was zoomed right inside a gazebo
      if (this.camera.position.distanceTo(this.controls.target) < 8) {
        this.camTransition.pos.set(...CAMERA_PRESETS.bird.position);
        this.camTransition.target.set(...CAMERA_PRESETS.bird.target);
        this.camTransition.active = true;
      }
    }
    this.requestRender();
  }

  public setLightingMode(mode: LightingMode): void {
    this.lightingMode = mode;
    this.lightTargetBlend = mode === 'evening' ? 1 : 0;
    this.requestRender();
  }

  public setShowLabels(show: boolean): void {
    this.showLabels = show;
    this.updateProjectedLabels();
  }

  private applyLightingBlend(t: number): void {
    const d = LIGHTING_PALETTES.day;
    const e = LIGHTING_PALETTES.evening;

    _colA.setHex(d.skyTop).lerp(_colB.setHex(e.skyTop), t);
    this.skyMat.uniforms.uTop.value.copy(_colA);

    _colA.setHex(d.skyMid).lerp(_colB.setHex(e.skyMid), t);
    this.skyMat.uniforms.uMid.value.copy(_colA);

    _colA.setHex(d.skyHorizon).lerp(_colB.setHex(e.skyHorizon), t);
    this.skyMat.uniforms.uHorizon.value.copy(_colA);
    this.fog.color.copy(_colA);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_colA);
    }

    this.fog.near = THREE.MathUtils.lerp(d.fogNear, e.fogNear, t);
    this.fog.far = THREE.MathUtils.lerp(d.fogFar, e.fogFar, t);

    _colC.setHex(d.sunColor).lerp(_colB.setHex(e.sunColor), t);
    this.sunLight.color.copy(_colC);
    this.sunLight.intensity = THREE.MathUtils.lerp(d.sunIntensity, e.sunIntensity, t);
    this.sunLight.position.set(
      THREE.MathUtils.lerp(d.sunPosition[0], e.sunPosition[0], t),
      THREE.MathUtils.lerp(d.sunPosition[1], e.sunPosition[1], t),
      THREE.MathUtils.lerp(d.sunPosition[2], e.sunPosition[2], t),
    );

    _colC.setHex(d.fillColor).lerp(_colB.setHex(e.fillColor), t);
    this.fillLight.color.copy(_colC);
    this.fillLight.intensity = THREE.MathUtils.lerp(d.fillIntensity, e.fillIntensity, t);

    _colC.setHex(d.hemiSky).lerp(_colB.setHex(e.hemiSky), t);
    this.hemiLight.color.copy(_colC);
    _colC.setHex(d.hemiGround).lerp(_colB.setHex(e.hemiGround), t);
    this.hemiLight.groundColor.copy(_colC);
    this.hemiLight.intensity = THREE.MathUtils.lerp(d.hemiIntensity, e.hemiIntensity, t);

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(d.exposure, e.exposure, t);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(d.envIntensity, e.envIntensity, t);
  }

  private updateProjectedLabels(): void {
    if (!this.showLabels) {
      this.callbacks.onLabelsUpdate([]);
      return;
    }
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const items: Array<{ id: 'blokN' | 'dewan'; text: string; pos: [number, number, number] }> = [
      { id: 'blokN', text: 'Blok N', pos: BUILDING_LABEL_ANCHORS.blokN },
      { id: 'dewan', text: 'Dewan Sri Kandi', pos: BUILDING_LABEL_ANCHORS.dewan },
    ];
    const projected: ProjectedLabel[] = items.map((item) => {
      _vec3.set(...item.pos).project(this.camera);
      const visible = _vec3.z >= -1 && _vec3.z <= 1;
      return {
        id: item.id,
        text: item.text,
        x: (_vec3.x * 0.5 + 0.5) * w,
        y: (-_vec3.y * 0.5 + 0.5) * h,
        visible,
      };
    });
    this.callbacks.onLabelsUpdate(projected);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const delta = Math.min(0.08, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      let keepAnimating = false;

      // Smooth camera transition damping
      if (this.camTransition.active) {
        const lambda = this.isSoftwareGl ? 12 : 6.2;
        _targetPos.copy(this.camTransition.pos);
        _targetLook.copy(this.camTransition.target);
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);

        const posDist = this.camera.position.distanceTo(_targetPos);
        const tgtDist = this.controls.target.distanceTo(_targetLook);
        if (posDist < 0.04 && tgtDist < 0.04) {
          this.camera.position.copy(_targetPos);
          this.controls.target.copy(_targetLook);
          this.camTransition.active = false;
        } else {
          keepAnimating = true;
        }
      }

      // Smooth lighting transition damping
      if (Math.abs(this.lightBlend - this.lightTargetBlend) > 0.004) {
        this.lightBlend = THREE.MathUtils.damp(this.lightBlend, this.lightTargetBlend, 5.5, delta);
        this.applyLightingBlend(this.lightBlend);
        keepAnimating = true;
      } else if (this.lightBlend !== this.lightTargetBlend) {
        this.lightBlend = this.lightTargetBlend;
        this.applyLightingBlend(this.lightBlend);
      }

      // Software WebGL manual slow orbit step when Pusing Automatik is toggled on
      if (this.autoRotate) {
        if (this.isSoftwareGl) {
          const offset = this.camera.position.clone().sub(this.controls.target);
          offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), delta * 0.25);
          this.camera.position.copy(this.controls.target).add(offset);
        }
        keepAnimating = true;
      }

      this.controls.update();
      this.clampAboveGround();
      this.renderer.render(this.scene, this.camera);
      this.updateProjectedLabels();

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty || keepAnimating) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) this.afterDraw(done);
      else done();
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('pointerup', this.boundPointerUp);
    dom.removeEventListener('pointermove', this.boundPointerMove);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.controls.dispose();
    this.gazeboSys.dispose();
    this.buildingsSys.dispose();
    this.envSys.dispose();
    this.textures.dispose();
    this.skyMat.dispose();
    this.envMapTex.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
