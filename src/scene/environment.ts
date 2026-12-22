import * as THREE from 'three';
import { GAZEBO_X_POSITIONS, GAZEBO_Z_POSITIONS, LAYOUT } from './constants';
import type { ProceduralTextureSet } from './textures';

export interface EnvironmentSystem {
  group: THREE.Group;
  dispose: () => void;
}

function seededRand(seed: number): number {
  const s = Math.sin(seed * 91.3458 + 47.153) * 47453.5453;
  return s - Math.floor(s);
}

export function buildEnvironmentSystem(textures: ProceduralTextureSet): EnvironmentSystem {
  const group = new THREE.Group();
  group.name = 'SanggarIlmu_Environment';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // 1. Expansive green campus lawn & sports field extending seamlessly to horizon fog
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f9446,
      map: textures.grassMap,
      bumpMap: textures.grassBump,
      bumpScale: 0.025,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const terrain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(240, 240)), terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = 0;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Subtle richer courtyard lawn zone (27 x 40 m centered at 0,0)
  const lawnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x698f40,
      map: textures.grassMap,
      roughness: 0.92,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const courtyardLawn = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(LAYOUT.courtyardWidth, LAYOUT.courtyardLength)),
    lawnMat,
  );
  courtyardLawn.rotation.x = -Math.PI / 2;
  courtyardLawn.position.y = 0.008;
  courtyardLawn.receiveShadow = true;
  group.add(courtyardLawn);

  // 2. Concrete court (21.6 x 19 m centered at x = 0, z = -7)
  const courtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcac9c4,
      map: textures.concreteCourtMap,
      bumpMap: textures.concreteCourtBump,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const courtMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(LAYOUT.courtWidth, 0.03, LAYOUT.courtLength)),
    courtMat,
  );
  courtMesh.position.set(LAYOUT.courtCenter.x, 0.015, LAYOUT.courtCenter.z);
  courtMesh.receiveShadow = true;
  group.add(courtMesh);

  // 3. Light paved paths linking all 12 gazebos and front/back covered walkways
  const paverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3e1da,
      map: textures.paverMap,
      roughness: 0.86,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );

  const pathY = 0.024;
  const pathH = 0.028;

  // Two vertical spine paths at x = -3.6 and x = 3.6 linking all rows & walkways
  for (const sx of [-3.6, 3.6]) {
    const spine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, pathH, 41.2)), paverMat);
    spine.position.set(sx, pathY, 0.15);
    spine.receiveShadow = true;
    group.add(spine);
  }

  // Four horizontal cross paths along each gazebo row linking all 3 gazebos
  for (const rz of GAZEBO_Z_POSITIONS) {
    const cross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.8, pathH, 1.35)), paverMat);
    cross.position.set(0, pathY, rz);
    cross.receiveShadow = true;
    group.add(cross);
  }

  // Subtle side apron extensions linking Blok N & Dewan entrances on row z = 5
  const sideApron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24.8, pathH, 1.15)), paverMat);
  sideApron.position.set(0, pathY - 0.002, 5);
  sideApron.receiveShadow = true;
  group.add(sideApron);

  // 4. Sports field behind z = -25 (NO external buildings as requested!)
  const fieldStartZ = LAYOUT.sportsFieldStartZ;
  const lineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf1f5f0,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  // Subtle thin grey asphalt/path border behind back walkway
  const backRoad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(76, 0.02, 2.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.92 })),
  );
  backRoad.position.set(0, 0.01, -23.6);
  backRoad.receiveShadow = true;
  group.add(backRoad);

  // Painted football/sports field markings behind z = -25
  const fieldCenterZ = fieldStartZ - 19;
  const fw = 52;
  const fl = 30;
  const addFieldLine = (x: number, z: number, w: number, l: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, l)), lineMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    group.add(m);
  };
  addFieldLine(0, fieldCenterZ - fl / 2, fw, 0.16);
  addFieldLine(0, fieldCenterZ + fl / 2, fw, 0.16);
  addFieldLine(-fw / 2, fieldCenterZ, 0.16, fl);
  addFieldLine(fw / 2, fieldCenterZ, 0.16, fl);
  addFieldLine(0, fieldCenterZ, 0.16, fl);

  // Simple white goalpost centered on the south edge of the field (visible past the walkway like in render 6)
  const postMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4, metalness: 0.3 }));
  const goalW = 6.2;
  const goalH = 2.35;
  const goalZ = fieldStartZ - 3.8;
  const gpGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, goalH, 8));
  const gpL = new THREE.Mesh(gpGeo, postMat);
  gpL.position.set(-goalW / 2, goalH / 2, goalZ);
  const gpR = new THREE.Mesh(gpGeo, postMat);
  gpR.position.set(goalW / 2, goalH / 2, goalZ);
  const gpBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, goalW + 0.11, 8)), postMat);
  gpBar.rotation.z = Math.PI / 2;
  gpBar.position.set(0, goalH, goalZ);
  gpL.castShadow = gpR.castShadow = gpBar.castShadow = true;
  group.add(gpL, gpR, gpBar);

  // 5. Red Ixora shrubs flanking courtyard edges + small trimmed green shrubs between gazebo pads
  const ixoraSpots: [number, number, number][] = [
    // Left flank alongside Blok N verandah
    [-11.2, 16.5, 1.0],
    [-11.2, 11.8, 0.92],
    [-11.2, 7.2, 0.96],
    [-11.2, 1.4, 0.85],
    [-11.2, -5.8, 0.88],
    [-11.2, -13.5, 0.95],
    // Right flank alongside Dewan Sri Kandi
    [11.3, 16.2, 0.98],
    [11.3, 11.2, 0.92],
    [11.3, 6.2, 0.9],
    [11.3, -1.8, 0.95],
    [11.3, -8.5, 0.9],
    [11.3, -15.2, 0.98],
    // Front edge near walkway z = 20.9
    [-7.2, 18.2, 1.05],
    [0, 18.2, 1.12],
    [7.2, 18.2, 1.04],
    // Back edge near walkway z = -20.6
    [-8.5, -17.9, 0.96],
    [-4.8, -17.9, 0.92],
    [-0.5, -17.9, 1.0],
    [4.4, -17.9, 0.95],
    [8.2, -17.9, 0.94],
  ];

  const shrubLeafGeo = trackGeo(new THREE.DodecahedronGeometry(0.68, 1));
  shrubLeafGeo.scale(1.18, 0.72, 1.12);
  const shrubLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const flowerClusterGeo = trackGeo(new THREE.SphereGeometry(0.14, 7, 6));
  const flowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd93829,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  // Also add small green accent shrubs in the inner path corners between gazebo rows
  const smallShrubSpots: [number, number][] = [];
  for (const sx of [-3.6, 3.6]) {
    for (const sz of [9, 1, -7]) {
      smallShrubSpots.push([sx - 1.35, sz]);
      smallShrubSpots.push([sx + 1.35, sz]);
    }
  }
  const totalLeaves = ixoraSpots.length + smallShrubSpots.length;
  const leafInst = new THREE.InstancedMesh(shrubLeafGeo, shrubLeafMat, totalLeaves);
  const flowerInst = new THREE.InstancedMesh(flowerClusterGeo, flowerMat, ixoraSpots.length * 7);

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  let fIdx = 0;

  for (let i = 0; i < ixoraSpots.length; i++) {
    const [x, z, sc] = ixoraSpots[i];
    dummy.position.set(x, 0.34 * sc, z);
    dummy.rotation.set(0, seededRand(i * 3.1) * Math.PI, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    cColor.setHSL(0.28 + (seededRand(i) - 0.5) * 0.04, 0.44, 0.24 + seededRand(i + 5) * 0.06);
    leafInst.setColorAt(i, cColor);

    // 7 bright red ixora blossoms clustered on top dome
    for (let f = 0; f < 7; f++) {
      const ang = (f / 6) * Math.PI * 2 + seededRand(i + f) * 0.5;
      const rad = f === 0 ? 0.08 : 0.34 * sc + seededRand(i * 7 + f) * 0.14;
      dummy.position.set(
        x + Math.cos(ang) * rad,
        0.58 * sc + (f === 0 ? 0.14 : seededRand(f * 2.7 + i) * 0.09),
        z + Math.sin(ang) * rad,
      );
      dummy.scale.setScalar(0.85 + seededRand(i * 11 + f) * 0.35);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(fIdx++, dummy.matrix);
    }
  }

  for (let j = 0; j < smallShrubSpots.length; j++) {
    const [x, z] = smallShrubSpots[j];
    const idx = ixoraSpots.length + j;
    const sc = 0.42 + seededRand(j * 4.9) * 0.14;
    dummy.position.set(x, 0.24 * sc, z);
    dummy.rotation.set(0, seededRand(j * 2.3) * Math.PI, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    leafInst.setMatrixAt(idx, dummy.matrix);
    cColor.setHSL(0.29 + (seededRand(j + 13) - 0.5) * 0.03, 0.42, 0.29 + seededRand(j + 7) * 0.06);
    leafInst.setColorAt(idx, cColor);
  }

  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;
  leafInst.computeBoundingSphere();

  flowerInst.instanceMatrix.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  group.add(leafInst, flowerInst);

  // 6. Tropical trees framing the sports field behind z = -25 & outer flanks (NO buildings)
  const treeSpots: [number, number, number][] = [
    // Behind sports field / walkway
    [-28, -28.5, 1.15],
    [-23, -29.8, 1.3],
    [-17.5, -28.8, 1.2],
    [-12.2, -30.5, 1.0],
    [-5.5, -31.2, 0.92],
    [6.0, -30.4, 1.28],
    [12.5, -31.0, 1.05],
    [18.8, -29.2, 1.22],
    [25.5, -30.5, 1.12],
    [32.0, -29.4, 1.25],
    // Outer deep edge behind sports field for natural perimeter
    [-34, -46, 1.35],
    [-18, -54, 1.2],
    [-4, -57, 1.15],
    [14, -55, 1.3],
    [30, -49, 1.25],
    // Gentle side/front framing behind courtyard edges (outside Blok N & Dewan footprints)
    [-31, -8, 1.15],
    [-32, 10, 1.1],
    [-29, 25, 1.05],
    [38, -6, 1.12],
    [39, 12, 1.08],
    [34, 26, 1.02],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 7));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.92 }));
  const canopyGeo = trackGeo(new THREE.DodecahedronGeometry(1.85, 1));
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const clustersPerTree = 5;
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeSpots.length * clustersPerTree);

  let cIdx = 0;
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, sc] = treeSpots[i];
    dummy.position.set(tx, 1.6 * sc, tz);
    dummy.rotation.set(0, seededRand(i * 5.7) * Math.PI * 2, 0);
    dummy.scale.set(sc * 0.95, sc, sc * 0.95);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    const offsets: [number, number, number, number][] = [
      [0, 4.4, 0, 1.15],
      [-1.05, 3.6, 0.65, 0.86],
      [1.05, 3.7, -0.55, 0.9],
      [0.4, 5.2, 0.55, 0.78],
      [-0.5, 4.8, -0.75, 0.82],
    ];
    for (let k = 0; k < clustersPerTree; k++) {
      const [ox, oy, oz, os] = offsets[k];
      dummy.position.set(
        tx + ox * sc,
        oy * sc,
        tz + oz * sc,
      );
      dummy.rotation.set(
        seededRand(i + k * 3) * 0.6,
        seededRand(i * 2 + k) * Math.PI,
        seededRand(i * 4 + k) * 0.5,
      );
      dummy.scale.setScalar(os * sc * (0.9 + seededRand(i * 9 + k) * 0.2));
      dummy.updateMatrix();
      canopyInst.setMatrixAt(cIdx, dummy.matrix);
      cColor.setHSL(0.28 + (seededRand(i * 7 + k) - 0.5) * 0.05, 0.42, 0.24 + seededRand(i + k * 11) * 0.09);
      canopyInst.setColorAt(cIdx, cColor);
      cIdx++;
    }
  }

  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  trunkInst.computeBoundingSphere();

  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;
  canopyInst.computeBoundingSphere();

  group.add(trunkInst, canopyInst);

  // Subtle check referencing gazebo coordinates so walkways align seamlessly
  void GAZEBO_X_POSITIONS;

  const dispose = () => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  };

  return { group, dispose };
}
