import * as THREE from 'three';
import { GAZEBO_DIMS, GAZEBOS, type GazeboSpec } from './constants';
import type { ProceduralTextureSet } from './textures';

export interface GazeboSystem {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  setSelected: (id: number | null) => void;
  setHovered: (id: number | null) => void;
  dispose: () => void;
}

const SIDES = 8;
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _euler = new THREE.Euler();
const _yAxis = new THREE.Vector3(0, 1, 0);

function vertexAngle(k: number): number {
  return (k * Math.PI) / 4 + Math.PI / 8;
}

function createOctagonPadGeometry(radius: number, height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let k = 0; k < SIDES; k++) {
    const a = vertexAngle(k);
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (k === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  // Shift so bottom sits flush at y = 0, top at y = height + bevel
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

function createOctagonRoofGeometry(radius: number, rise: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];

  for (let k = 0; k < SIDES; k++) {
    const a0 = vertexAngle(k);
    const a1 = vertexAngle((k + 1) % SIDES);
    const x0 = Math.cos(a0) * radius;
    const z0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius;
    const z1 = Math.sin(a1) * radius;

    // Winding for upward outward normal (a0 -> a1 increases in XZ, so cross(v1-apex, v0-apex) points up-out)
    positions.push(0, rise, 0, x1, 0, z1, x0, 0, z0);
    uvs.push(0.5, 1, 1, 0, 0, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createCurvedBraceGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.46, 0);
  shape.lineTo(0.46, -0.075);
  shape.quadraticCurveTo(0.14, -0.14, 0.075, -0.46);
  shape.lineTo(0, -0.46);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.035);
  geo.computeVertexNormals();
  return geo;
}

function createHighlightRingGeometry(innerR: number, outerR: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let k = 0; k < SIDES; k++) {
    const a = vertexAngle(k);
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (k === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  for (let k = SIDES - 1; k >= 0; k--) {
    const a = vertexAngle(k);
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (k === SIDES - 1) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function buildGazeboSystem(textures: ProceduralTextureSet): GazeboSystem {
  const group = new THREE.Group();
  group.name = 'SanggarIlmu_12Gazebos';

  const count = GAZEBOS.length; // 12
  const { postRadius, padRadius, padHeight, postSize, eavesHeight, roofRadius, apexHeight, railingHeight } =
    GAZEBO_DIMS;
  const padTopY = padHeight + 0.03; // account for slight bevel top
  const sideLen = 2 * postRadius * Math.sin(Math.PI / SIDES);
  const apothem = postRadius * Math.cos(Math.PI / SIDES);
  const roofRise = apexHeight - eavesHeight;

  // Shared PBR Materials
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4dd,
    map: textures.paverMap,
    roughness: 0.88,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xdcb88c,
    map: textures.timberMap,
    bumpMap: textures.timberBump,
    bumpScale: 0.015,
    roughness: 0.68,
    metalness: 0.02,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x3b4148,
    map: textures.darkSeamRoofMap,
    bumpMap: textures.darkSeamRoofBump,
    bumpScale: 0.028,
    roughness: 0.44,
    metalness: 0.58,
    side: THREE.DoubleSide,
  });

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x292d33,
    roughness: 0.36,
    metalness: 0.72,
  });

  const soffitMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b55,
    roughness: 0.76,
    metalness: 0.02,
    side: THREE.BackSide,
  });

  const tableTopMat = new THREE.MeshStandardMaterial({
    color: 0x2f343b,
    roughness: 0.42,
    metalness: 0.18,
  });

  const frameMetalMat = new THREE.MeshStandardMaterial({
    color: 0x22262b,
    roughness: 0.4,
    metalness: 0.65,
  });

  const chairWovenMat = new THREE.MeshStandardMaterial({
    color: 0x454a52,
    map: textures.wovenRattanMap,
    bumpMap: textures.wovenRattanBump,
    bumpScale: 0.02,
    roughness: 0.78,
    metalness: 0.08,
  });

  const highlightMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const hoverMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Geometries
  const padGeo = createOctagonPadGeometry(padRadius, padHeight);
  const postHeight = eavesHeight - padTopY;
  const postGeo = new THREE.BoxGeometry(postSize, postHeight, postSize);
  const topBeamLen = sideLen + 0.08;
  const topBeamGeo = new THREE.BoxGeometry(topBeamLen, 0.15, 0.13);
  const braceGeo = createCurvedBraceGeometry();
  const railGeo = new THREE.BoxGeometry(sideLen - postSize * 0.65, 0.065, 0.06);
  const balusterGeo = new THREE.BoxGeometry(0.036, railingHeight - 0.18, 0.036);
  const roofGeo = createOctagonRoofGeometry(roofRadius, roofRise);
  const soffitGeo = createOctagonRoofGeometry(roofRadius - 0.04, roofRise - 0.06);
  const hipSlopeLen = Math.hypot(roofRadius, roofRise);
  const ridgeGeo = new THREE.BoxGeometry(0.055, 0.055, hipSlopeLen + 0.04);
  const finialGeo = new THREE.ConeGeometry(0.14, 0.18, 8);
  const eavesTrimGeo = new THREE.BoxGeometry(
    2 * roofRadius * Math.sin(Math.PI / SIDES) + 0.06,
    0.09,
    0.05,
  );
  const contactShadowGeo = new THREE.PlaneGeometry(5.1, 5.1);
  contactShadowGeo.rotateX(-Math.PI / 2);

  // Furniture geometries
  const tableTopGeo = new THREE.BoxGeometry(1.38, 0.055, 0.82);
  const tableApronGeo = new THREE.BoxGeometry(1.24, 0.075, 0.68);
  const tableLegGeo = new THREE.BoxGeometry(0.05, 0.72, 0.05);
  const chairSeatGeo = new THREE.BoxGeometry(0.46, 0.055, 0.45);
  const chairBackGeo = new THREE.BoxGeometry(0.46, 0.42, 0.055);
  const chairLegGeo = new THREE.BoxGeometry(0.035, 0.44, 0.035);
  const chairArmGeo = new THREE.BoxGeometry(0.045, 0.04, 0.42);
  const chairArmPostGeo = new THREE.BoxGeometry(0.035, 0.19, 0.035);

  const balustersPerSide = 9;
  const closedSidesTotal = count * (SIDES - 1);
  const chairsTotal = count * 4;

  // InstancedMeshes for crisp mobile performance
  const padInst = new THREE.InstancedMesh(padGeo, padMat, count);
  const contactInst = new THREE.InstancedMesh(
    contactShadowGeo,
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
    count,
  );
  const postInst = new THREE.InstancedMesh(postGeo, timberMat, count * SIDES);
  const topBeamInst = new THREE.InstancedMesh(topBeamGeo, timberMat, count * SIDES);
  const braceInst = new THREE.InstancedMesh(braceGeo, timberMat, count * SIDES * 2);
  const railTopInst = new THREE.InstancedMesh(railGeo, timberMat, closedSidesTotal);
  const railBottomInst = new THREE.InstancedMesh(railGeo, timberMat, closedSidesTotal);
  const balusterInst = new THREE.InstancedMesh(balusterGeo, timberMat, closedSidesTotal * balustersPerSide);
  const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, count);
  const soffitInst = new THREE.InstancedMesh(soffitGeo, soffitMat, count);
  const ridgeInst = new THREE.InstancedMesh(ridgeGeo, ridgeMat, count * SIDES);
  const eavesTrimInst = new THREE.InstancedMesh(eavesTrimGeo, ridgeMat, count * SIDES);
  const finialInst = new THREE.InstancedMesh(finialGeo, ridgeMat, count);

  const tableTopInst = new THREE.InstancedMesh(tableTopGeo, tableTopMat, count);
  const tableApronInst = new THREE.InstancedMesh(tableApronGeo, frameMetalMat, count);
  const tableLegInst = new THREE.InstancedMesh(tableLegGeo, frameMetalMat, count * 4);

  const chairSeatInst = new THREE.InstancedMesh(chairSeatGeo, chairWovenMat, chairsTotal);
  const chairBackInst = new THREE.InstancedMesh(chairBackGeo, chairWovenMat, chairsTotal);
  const chairLegInst = new THREE.InstancedMesh(chairLegGeo, frameMetalMat, chairsTotal * 4);
  const chairArmInst = new THREE.InstancedMesh(chairArmGeo, chairWovenMat, chairsTotal * 2);
  const chairArmPostInst = new THREE.InstancedMesh(chairArmPostGeo, frameMetalMat, chairsTotal * 2);

  // Shadow settings
  [padInst, tableTopInst].forEach((m) => {
    m.receiveShadow = true;
    m.castShadow = false;
  });
  [
    postInst,
    topBeamInst,
    braceInst,
    railTopInst,
    railBottomInst,
    balusterInst,
    roofInst,
    ridgeInst,
    eavesTrimInst,
    finialInst,
    tableTopInst,
    tableLegInst,
    chairSeatInst,
    chairBackInst,
    chairArmInst,
  ].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  // Instance counters
  let iPost = 0;
  let iSide = 0;
  let iBrace = 0;
  let iClosedSide = 0;
  let iBaluster = 0;
  let iTableLeg = 0;
  let iChair = 0;
  let iChairLeg = 0;
  let iChairArm = 0;

  const hitGeo = new THREE.CylinderGeometry(2.28, 2.28, 3.6, 8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMeshes: THREE.Mesh[] = [];

  const roofApothem = roofRadius * Math.cos(Math.PI / SIDES);
  const hipPitch = Math.atan2(roofRise, roofRadius);

  // SINGLE LOOP creating all 12 gazebos from GAZEBOS (x = -7.2, 0, 7.2; z = 13, 5, -3, -11)
  for (let gi = 0; gi < count; gi++) {
    const g: GazeboSpec = GAZEBOS[gi];

    // Pad
    _pos.set(g.x, 0.01, g.z);
    _quat.identity();
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    padInst.setMatrixAt(gi, _mat4);

    // Ground contact shadow right under pad
    _pos.set(g.x, 0.04, g.z);
    _mat4.compose(_pos, _quat, _scale);
    contactInst.setMatrixAt(gi, _mat4);

    // Roof & soffit
    _pos.set(g.x, eavesHeight, g.z);
    _mat4.compose(_pos, _quat, _scale);
    roofInst.setMatrixAt(gi, _mat4);
    soffitInst.setMatrixAt(gi, _mat4);

    // Finial apex cap
    _pos.set(g.x, apexHeight + 0.04, g.z);
    _mat4.compose(_pos, _quat, _scale);
    finialInst.setMatrixAt(gi, _mat4);

    // 8 posts, top beams, corner braces, ridges, eaves trims, and 7 slatted railings
    for (let k = 0; k < SIDES; k++) {
      const a0 = vertexAngle(k);
      const a1 = vertexAngle((k + 1) % SIDES);
      const px = g.x + Math.cos(a0) * postRadius;
      const pz = g.z + Math.sin(a0) * postRadius;

      // Post
      _pos.set(px, padTopY + postHeight / 2, pz);
      _quat.setFromAxisAngle(_yAxis, -a0);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      postInst.setMatrixAt(iPost++, _mat4);

      // Raised roof ridge seam from apex to vertex
      const midR = roofRadius * 0.5;
      const rx = g.x + Math.cos(a0) * midR;
      const rz = g.z + Math.sin(a0) * midR;
      const ry = eavesHeight + roofRise * 0.5 + 0.025;
      _pos.set(rx, ry, rz);
      // Local +Z points toward outward vertex direction (cos(a0), 0, sin(a0)), tilted down by hipPitch
      const dir = new THREE.Vector3(Math.cos(a0), 0, Math.sin(a0));
      const yaw = Math.atan2(dir.x, dir.z);
      _euler.set(hipPitch, yaw, 0, 'YXZ');
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _scale);
      ridgeInst.setMatrixAt(iSide, _mat4);

      // Side midpoint & normal angle
      const nx = (Math.cos(a0) + Math.cos(a1)) * 0.5;
      const nz = (Math.sin(a0) + Math.sin(a1)) * 0.5;
      const sideYaw = Math.atan2(nx, nz);

      // Top timber fascia beam along side k
      const mx = g.x + Math.cos(((k + 1) * Math.PI) / 4) * apothem;
      const mz = g.z + Math.sin(((k + 1) * Math.PI) / 4) * apothem;
      _pos.set(mx, eavesHeight - 0.08, mz);
      _quat.setFromAxisAngle(_yAxis, sideYaw);
      _mat4.compose(_pos, _quat, _scale);
      topBeamInst.setMatrixAt(iSide, _mat4);

      // Dark metal eaves trim fascia
      const ex = g.x + Math.cos(((k + 1) * Math.PI) / 4) * roofApothem;
      const ez = g.z + Math.sin(((k + 1) * Math.PI) / 4) * roofApothem;
      _pos.set(ex, eavesHeight - 0.02, ez);
      _quat.setFromAxisAngle(_yAxis, sideYaw);
      _mat4.compose(_pos, _quat, _scale);
      eavesTrimInst.setMatrixAt(iSide, _mat4);

      iSide++;

      // Two curved corner braces along side k
      const p0x = g.x + Math.cos(a0) * postRadius;
      const p0z = g.z + Math.sin(a0) * postRadius;
      const p1x = g.x + Math.cos(a1) * postRadius;
      const p1z = g.z + Math.sin(a1) * postRadius;
      const tx = (p1x - p0x) / sideLen;
      const tz = (p1z - p0z) / sideLen;
      const braceYaw = Math.atan2(-tz, tx);

      // Brace near vertex k pointing toward k+1
      _pos.set(p0x + tx * 0.06, eavesHeight - 0.12, p0z + tz * 0.06);
      _quat.setFromAxisAngle(_yAxis, braceYaw);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      braceInst.setMatrixAt(iBrace++, _mat4);

      // Brace near vertex k+1 pointing toward k
      _pos.set(p1x - tx * 0.06, eavesHeight - 0.12, p1z - tz * 0.06);
      _quat.setFromAxisAngle(_yAxis, braceYaw + Math.PI);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      braceInst.setMatrixAt(iBrace++, _mat4);

      // Slatted railings (leave entranceSideIndex open!)
      if (k !== g.entranceSideIndex) {
        _quat.setFromAxisAngle(_yAxis, sideYaw);
        _pos.set(mx, padTopY + railingHeight - 0.03, mz);
        _mat4.compose(_pos, _quat, _scale);
        railTopInst.setMatrixAt(iClosedSide, _mat4);

        _pos.set(mx, padTopY + 0.14, mz);
        _mat4.compose(_pos, _quat, _scale);
        railBottomInst.setMatrixAt(iClosedSide, _mat4);
        iClosedSide++;

        // Vertical balusters
        const clearLen = sideLen - postSize * 1.15;
        for (let b = 0; b < balustersPerSide; b++) {
          const frac = (b + 1) / (balustersPerSide + 1) - 0.5;
          const bx = mx + tx * clearLen * frac;
          const bz = mz + tz * clearLen * frac;
          _pos.set(bx, padTopY + 0.14 + (railingHeight - 0.18) / 2, bz);
          _quat.setFromAxisAngle(_yAxis, sideYaw);
          _mat4.compose(_pos, _quat, _scale);
          balusterInst.setMatrixAt(iBaluster++, _mat4);
        }
      }
    }

    // Interior furniture: rotate table neatly perpendicular to entrance axis
    const tableYaw = g.entranceAngle + Math.PI / 2;
    const tCos = Math.cos(-tableYaw);
    const tSin = Math.sin(-tableYaw);
    const localToWorld = (lx: number, ly: number, lz: number): THREE.Vector3 => {
      return new THREE.Vector3(
        g.x + lx * tCos - lz * tSin,
        padTopY + ly,
        g.z + lx * tSin + lz * tCos,
      );
    };

    // Table top & apron
    _quat.setFromAxisAngle(_yAxis, tableYaw);
    _scale.set(1, 1, 1);
    _pos.copy(localToWorld(0, 0.74, 0));
    _mat4.compose(_pos, _quat, _scale);
    tableTopInst.setMatrixAt(gi, _mat4);

    _pos.copy(localToWorld(0, 0.68, 0));
    _mat4.compose(_pos, _quat, _scale);
    tableApronInst.setMatrixAt(gi, _mat4);

    // 4 table legs
    const legOffsets: [number, number][] = [
      [-0.58, -0.31],
      [0.58, -0.31],
      [-0.58, 0.31],
      [0.58, 0.31],
    ];
    for (const [lx, lz] of legOffsets) {
      _pos.copy(localToWorld(lx, 0.36, lz));
      _mat4.compose(_pos, _quat, _scale);
      tableLegInst.setMatrixAt(iTableLeg++, _mat4);
    }

    // 4 dark grey woven chairs (2 on each long side of the table)
    const chairConfigs: { lx: number; lz: number; yawOffset: number }[] = [
      { lx: -0.34, lz: -0.66, yawOffset: 0 },
      { lx: 0.34, lz: -0.66, yawOffset: 0 },
      { lx: -0.34, lz: 0.66, yawOffset: Math.PI },
      { lx: 0.34, lz: 0.66, yawOffset: Math.PI },
    ];

    for (const ch of chairConfigs) {
      const cyaw = tableYaw + ch.yawOffset;
      const cq = new THREE.Quaternion().setFromAxisAngle(_yAxis, cyaw);
      const cCenter = localToWorld(ch.lx, 0, ch.lz);

      const cPos = (ox: number, oy: number, oz: number): THREE.Vector3 => {
        const cc = Math.cos(-cyaw);
        const cs = Math.sin(-cyaw);
        return new THREE.Vector3(
          cCenter.x + ox * cc - oz * cs,
          cCenter.y + oy,
          cCenter.z + ox * cs + oz * cc,
        );
      };

      // Seat
      _pos.copy(cPos(0, 0.44, 0));
      _mat4.compose(_pos, cq, _scale);
      chairSeatInst.setMatrixAt(iChair, _mat4);

      // Backrest
      _pos.copy(cPos(0, 0.67, -0.2));
      _mat4.compose(_pos, cq, _scale);
      chairBackInst.setMatrixAt(iChair, _mat4);
      iChair++;

      // 4 chair legs
      const cLegs: [number, number][] = [
        [-0.19, -0.18],
        [0.19, -0.18],
        [-0.19, 0.18],
        [0.19, 0.18],
      ];
      for (const [ox, oz] of cLegs) {
        _pos.copy(cPos(ox, 0.22, oz));
        _mat4.compose(_pos, cq, _scale);
        chairLegInst.setMatrixAt(iChairLeg++, _mat4);
      }

      // 2 armrests + front posts
      for (const sideX of [-0.21, 0.21]) {
        _pos.copy(cPos(sideX, 0.63, -0.01));
        _mat4.compose(_pos, cq, _scale);
        chairArmInst.setMatrixAt(iChairArm, _mat4);

        _pos.copy(cPos(sideX, 0.535, 0.17));
        _mat4.compose(_pos, cq, _scale);
        chairArmPostInst.setMatrixAt(iChairArm, _mat4);
        iChairArm++;
      }
    }

    // Invisible simplified hit proxy cylinder on layer 1 for fast mobile/desktop raycasting
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(g.x, 1.8, g.z);
    hitMesh.layers.set(1);
    hitMesh.userData.gazeboId = g.id;
    hitMesh.name = `GazeboHit_${g.id}`;
    group.add(hitMesh);
    hitMeshes.push(hitMesh);
  }

  // Finalize all InstancedMeshes & compute bounding spheres so nothing vanishes during orbiting
  const allInstanced = [
    padInst,
    contactInst,
    postInst,
    topBeamInst,
    braceInst,
    railTopInst,
    railBottomInst,
    balusterInst,
    roofInst,
    soffitInst,
    ridgeInst,
    eavesTrimInst,
    finialInst,
    tableTopInst,
    tableApronInst,
    tableLegInst,
    chairSeatInst,
    chairBackInst,
    chairLegInst,
    chairArmInst,
    chairArmPostInst,
  ];
  for (const inst of allInstanced) {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // Selection & hover visual highlight rings
  const selectPadRingGeo = createHighlightRingGeometry(padRadius + 0.02, padRadius + 0.24);
  const selectEavesRingGeo = createHighlightRingGeometry(roofRadius - 0.05, roofRadius + 0.14);
  const selectPadRing = new THREE.Mesh(selectPadRingGeo, highlightMat);
  const selectEavesRing = new THREE.Mesh(selectEavesRingGeo, highlightMat);
  selectPadRing.position.y = 0.065;
  selectEavesRing.position.y = eavesHeight + 0.01;
  selectPadRing.visible = false;
  selectEavesRing.visible = false;
  group.add(selectPadRing, selectEavesRing);

  const hoverRingGeo = createHighlightRingGeometry(padRadius + 0.04, padRadius + 0.18);
  const hoverRing = new THREE.Mesh(hoverRingGeo, hoverMat);
  hoverRing.position.y = 0.06;
  hoverRing.visible = false;
  group.add(hoverRing);

  let selectedId: number | null = null;
  let hoveredId: number | null = null;

  const setSelected = (id: number | null) => {
    selectedId = id;
    if (id === null) {
      selectPadRing.visible = false;
      selectEavesRing.visible = false;
      return;
    }
    const target = GAZEBOS.find((g) => g.id === id);
    if (!target) return;
    selectPadRing.position.set(target.x, 0.068, target.z);
    selectEavesRing.position.set(target.x, eavesHeight + 0.015, target.z);
    selectPadRing.visible = true;
    selectEavesRing.visible = true;
    if (hoveredId === id) {
      hoverRing.visible = false;
    }
  };

  const setHovered = (id: number | null) => {
    hoveredId = id;
    if (id === null || id === selectedId) {
      hoverRing.visible = false;
      return;
    }
    const target = GAZEBOS.find((g) => g.id === id);
    if (!target) return;
    hoverRing.position.set(target.x, 0.062, target.z);
    hoverRing.visible = true;
  };

  const dispose = () => {
    [
      padGeo,
      contactShadowGeo,
      postGeo,
      topBeamGeo,
      braceGeo,
      railGeo,
      balusterGeo,
      roofGeo,
      soffitGeo,
      ridgeGeo,
      eavesTrimGeo,
      finialGeo,
      tableTopGeo,
      tableApronGeo,
      tableLegGeo,
      chairSeatGeo,
      chairBackGeo,
      chairLegGeo,
      chairArmGeo,
      chairArmPostGeo,
      hitGeo,
      selectPadRingGeo,
      selectEavesRingGeo,
      hoverRingGeo,
    ].forEach((geo) => geo.dispose());

    [
      padMat,
      timberMat,
      roofMat,
      ridgeMat,
      soffitMat,
      tableTopMat,
      frameMetalMat,
      chairWovenMat,
      highlightMat,
      hoverMat,
      hitMat,
      contactInst.material as THREE.Material,
    ].forEach((mat) => mat.dispose());
  };

  return { group, hitMeshes, setSelected, setHovered, dispose };
}
