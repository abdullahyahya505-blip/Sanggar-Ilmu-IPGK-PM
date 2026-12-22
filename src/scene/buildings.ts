import * as THREE from 'three';
import { LAYOUT } from './constants';
import type { ProceduralTextureSet } from './textures';

export interface BuildingsSystem {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Creates a true hip roof geometry spanning [-hx, hx] x [-hz, hz] at y = 0,
 * rising to a longitudinal ridge along Z with length `ridgeHalfZ * 2` at y = rise.
 */
function createHipRoofGeometry(hx: number, hz: number, rise: number, ridgeHalfZ: number): THREE.BufferGeometry {
  const r0 = [0, rise, -ridgeHalfZ];
  const r1 = [0, rise, ridgeHalfZ];

  const cNW = [-hx, 0, -hz];
  const cNE = [hx, 0, -hz];
  const cSW = [-hx, 0, hz];
  const cSE = [hx, 0, hz];

  const pos: number[] = [];
  const uv: number[] = [];

  const pushTri = (a: number[], b: number[], c: number[], u0: [number, number], u1: [number, number], u2: [number, number]) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uv.push(u0[0], u0[1], u1[0], u1[1], u2[0], u2[1]);
  };

  // West slope (-X)
  const wScale = (hz * 2) / 14;
  const hScale = Math.hypot(hx, rise) / 7;
  const rFrac = ridgeHalfZ / hz;
  pushTri(cNW, cSW, r1, [0, 0], [wScale, 0], [wScale * (0.5 + 0.5 * rFrac), hScale]);
  pushTri(cNW, r1, r0, [0, 0], [wScale * (0.5 + 0.5 * rFrac), hScale], [wScale * (0.5 - 0.5 * rFrac), hScale]);

  // East slope (+X)
  pushTri(cSE, cNE, r0, [0, 0], [wScale, 0], [wScale * (0.5 + 0.5 * rFrac), hScale]);
  pushTri(cSE, r0, r1, [0, 0], [wScale * (0.5 + 0.5 * rFrac), hScale], [wScale * (0.5 - 0.5 * rFrac), hScale]);

  // North hip (-Z)
  const eScale = (hx * 2) / 10;
  pushTri(cNE, cNW, r0, [0, 0], [eScale, 0], [eScale * 0.5, hScale]);

  // South hip (+Z)
  pushTri(cSW, cSE, r1, [0, 0], [eScale, 0], [eScale * 0.5, hScale]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a brick-red curved arch rib like those supporting Dewan Sri Kandi's roof eaves.
 */
function createCurvedRibGeometry(spanX: number, dropY: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(spanX, 0);
  shape.lineTo(spanX, -0.35);
  shape.quadraticCurveTo(spanX * 0.25, -0.45, 0.28, -dropY);
  shape.lineTo(0, -dropY);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildBuildingsSystem(textures: ProceduralTextureSet): BuildingsSystem {
  const group = new THREE.Group();
  group.name = 'SanggarIlmu_Buildings';

  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };

  // --- Shared Materials ---
  const concreteSlabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0cec6,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2d32,
      roughness: 0.48,
      metalness: 0.45,
    }),
  );

  const darkGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x162028,
      roughness: 0.14,
      metalness: 0.3,
      reflectivity: 0.85,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    }),
  );

  const redRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd06a58,
      map: textures.redCorrugatedMap,
      bumpMap: textures.redCorrugatedBump,
      bumpScale: 0.03,
      roughness: 0.52,
      metalness: 0.25,
      side: THREE.DoubleSide,
    }),
  );

  const redSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa84336,
      roughness: 0.48,
      metalness: 0.2,
    }),
  );

  // =========================================================================
  // 1. BLOK N (Left: x = -26 to -13, z = -22 to 22, eaves = 3.2 m)
  // =========================================================================
  const bn = LAYOUT.blokN;
  const bnGroup = new THREE.Group();
  bnGroup.name = 'Blok_N';
  const bnCenterX = (bn.xMin + bn.xMax) / 2; // -19.5
  const bnWidth = bn.xMax - bn.xMin; // 13
  const bnLength = bn.zMax - bn.zMin; // 44

  const oliveWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x56603b,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const mustardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a33d,
      roughness: 0.68,
      metalness: 0.05,
    }),
  );
  const woodDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x523426,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const greyRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x998b83,
      map: textures.greyTileMap,
      bumpMap: textures.greyTileBump,
      bumpScale: 0.045,
      roughness: 0.76,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const greyRidgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c524d,
      roughness: 0.7,
      metalness: 0.1,
    }),
  );

  // Verandah raised floor slab spanning full footprint
  const bnSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bnWidth, 0.22, bnLength)),
    concreteSlabMat,
  );
  bnSlab.position.set(bnCenterX, 0.11, 0);
  bnSlab.receiveShadow = true;
  bnGroup.add(bnSlab);

  // Olive recessed main wall body (leaves verandah open along +X courtyard side)
  const bnBodyW = bnWidth - bn.verandahWidth;
  const bnBodyX = bn.xMin + bnBodyW / 2;
  const bnWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bnBodyW, bn.eavesHeight - 0.18, bnLength - 0.6)),
    oliveWallMat,
  );
  bnWall.position.set(bnBodyX, 0.22 + (bn.eavesHeight - 0.18) / 2, 0);
  bnWall.castShadow = true;
  bnWall.receiveShadow = true;
  bnGroup.add(bnWall);

  // Mustard fascia beam along verandah front
  const bnBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.24, bnLength - 0.2)),
    mustardMat,
  );
  bnBeam.position.set(bn.xMax - 0.35, bn.eavesHeight - 0.14, 0);
  bnBeam.castShadow = true;
  bnGroup.add(bnBeam);

  // Verandah mustard columns (InstancedMesh)
  const bnColCount = 12;
  const bnColGeo = trackGeo(new THREE.BoxGeometry(0.18, bn.eavesHeight - 0.3, 0.18));
  const bnColInst = new THREE.InstancedMesh(bnColGeo, mustardMat, bnColCount);
  const bnDummy = new THREE.Object3D();
  for (let i = 0; i < bnColCount; i++) {
    const z = bn.zMin + 1.1 + (i * (bnLength - 2.2)) / (bnColCount - 1);
    bnDummy.position.set(bn.xMax - 0.35, 0.22 + (bn.eavesHeight - 0.3) / 2, z);
    bnDummy.updateMatrix();
    bnColInst.setMatrixAt(i, bnDummy.matrix);
  }
  bnColInst.instanceMatrix.needsUpdate = true;
  bnColInst.castShadow = true;
  bnColInst.receiveShadow = true;
  bnColInst.computeBoundingSphere();
  bnGroup.add(bnColInst);

  // Subtle dark pilasters & wooden classroom doors along Blok N inner wall
  const doorGeo = trackGeo(new THREE.BoxGeometry(0.12, 2.25, 1.55));
  const doorInst = new THREE.InstancedMesh(doorGeo, woodDoorMat, 7);
  const bnFrameGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.38, 1.72));
  const bnFrameInst = new THREE.InstancedMesh(bnFrameGeo, darkTrimMat, 7);
  for (let i = 0; i < 7; i++) {
    const z = -17.5 + i * 5.8;
    bnDummy.position.set(bn.xMax - bn.verandahWidth + 0.04, 0.22 + 1.12, z);
    bnDummy.updateMatrix();
    doorInst.setMatrixAt(i, bnDummy.matrix);
    bnDummy.position.set(bn.xMax - bn.verandahWidth + 0.01, 0.22 + 1.17, z);
    bnDummy.updateMatrix();
    bnFrameInst.setMatrixAt(i, bnDummy.matrix);
  }
  doorInst.instanceMatrix.needsUpdate = true;
  bnFrameInst.instanceMatrix.needsUpdate = true;
  doorInst.computeBoundingSphere();
  bnFrameInst.computeBoundingSphere();
  bnGroup.add(bnFrameInst, doorInst);

  // Subtle white fascia/gutter strip around eaves
  const bnRoofOverhangX = bnWidth / 2 + 0.55;
  const bnRoofOverhangZ = bnLength / 2 + 0.45;
  const bnRise = bn.ridgeHeight - bn.eavesHeight;
  const bnRidgeHalfZ = bnRoofOverhangZ - bnRoofOverhangX * 0.9;
  const bnHipGeo = trackGeo(
    createHipRoofGeometry(bnRoofOverhangX, bnRoofOverhangZ, bnRise, bnRidgeHalfZ),
  );
  const bnRoof = new THREE.Mesh(bnHipGeo, greyRoofMat);
  bnRoof.position.set(bnCenterX, bn.eavesHeight, 0);
  bnRoof.castShadow = true;
  bnRoof.receiveShadow = true;
  bnGroup.add(bnRoof);

  const bnRidgeCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.14, bnRidgeHalfZ * 2 + 0.1)),
    greyRidgeMat,
  );
  bnRidgeCap.position.set(bnCenterX, bn.ridgeHeight + 0.03, 0);
  bnGroup.add(bnRidgeCap);

  // Dark underside soffit plane to block sky leaks
  const bnSoffit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bnWidth + 0.8, 0.08, bnLength + 0.6)),
    greyRidgeMat,
  );
  bnSoffit.position.set(bnCenterX, bn.eavesHeight - 0.02, 0);
  bnGroup.add(bnSoffit);

  group.add(bnGroup);

  // =========================================================================
  // 2. DEWAN SRI KANDI (Right: x = 13 to 33, z = -22 to 22, eaves = 6.6 m)
  // =========================================================================
  const dw = LAYOUT.dewan;
  const dwGroup = new THREE.Group();
  dwGroup.name = 'Dewan_Sri_Kandi';
  const dwCenterX = (dw.xMin + dw.xMax) / 2; // 23
  const dwWidth = dw.xMax - dw.xMin; // 20
  const dwLength = dw.zMax - dw.zMin; // 44

  const pinkWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6bfb7,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );
  const creamUpperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2c37d,
      map: textures.creamCorrugatedMap,
      bumpMap: textures.creamCorrugatedBump,
      bumpScale: 0.025,
      roughness: 0.66,
      metalness: 0.08,
    }),
  );
  const brickRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb64b3b,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const redTileRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b5a4d,
      map: textures.redTileMap,
      bumpMap: textures.redTileBump,
      bumpScale: 0.05,
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );

  // Ground plinth
  const dwSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(dwWidth, 0.24, dwLength)),
    concreteSlabMat,
  );
  dwSlab.position.set(dwCenterX, 0.12, 0);
  dwSlab.receiveShadow = true;
  dwGroup.add(dwSlab);

  // Lower pink wall volume (0.24 to 3.4 m) recessed slightly behind ribs
  const dwLowerH = 3.25;
  const dwInnerW = dwWidth - dw.porchDepth;
  const dwInnerX = dw.xMax - dwInnerW / 2;
  const dwLower = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(dwInnerW, dwLowerH, dwLength - 0.6)),
    pinkWallMat,
  );
  dwLower.position.set(dwInnerX, 0.24 + dwLowerH / 2, 0);
  dwLower.castShadow = true;
  dwLower.receiveShadow = true;
  dwGroup.add(dwLower);

  // Upper cream corrugated wall volume (3.49 to 6.55 m)
  const dwUpperH = dw.eavesHeight - 3.48;
  const dwUpper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(dwInnerW, dwUpperH, dwLength - 0.6)),
    creamUpperMat,
  );
  dwUpper.position.set(dwInnerX, 3.48 + dwUpperH / 2, 0);
  dwUpper.castShadow = true;
  dwUpper.receiveShadow = true;
  dwGroup.add(dwUpper);

  // Horizontal brick-red fascia bands (mid-level & eaves level)
  const dwMidBand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(dw.porchDepth + 0.55, 0.32, dwLength)),
    brickRedMat,
  );
  dwMidBand.position.set(dw.xMin + dw.porchDepth / 2, 3.46, 0);
  dwMidBand.castShadow = true;
  dwGroup.add(dwMidBand);

  const dwEavesBand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(dwWidth + 1.1, 0.3, dwLength + 0.6)),
    brickRedMat,
  );
  dwEavesBand.position.set(dwCenterX, dw.eavesHeight - 0.14, 0);
  dwEavesBand.castShadow = true;
  dwGroup.add(dwEavesBand);

  // Characteristic brick-red curved ribs/arches supporting the upper eaves overhang
  const ribZPositions = [-21.4, -15.3, -9.2, -3.1, 3.0, 9.1, 15.2, 21.3];
  const curvedRibGeo = trackGeo(createCurvedRibGeometry(dw.porchDepth + 0.1, 2.95, 0.34));
  const ribInst = new THREE.InstancedMesh(curvedRibGeo, brickRedMat, ribZPositions.length);
  const fullPillarGeo = trackGeo(new THREE.BoxGeometry(0.32, 3.3, 0.32));
  const pillarInst = new THREE.InstancedMesh(fullPillarGeo, brickRedMat, ribZPositions.length);
  for (let i = 0; i < ribZPositions.length; i++) {
    const rz = ribZPositions[i];
    // Curved arch projects toward -X (from inner wall to outer eaves)
    bnDummy.position.set(dw.xMin + 0.15, dw.eavesHeight - 0.25, rz);
    bnDummy.rotation.set(0, 0, 0);
    bnDummy.updateMatrix();
    ribInst.setMatrixAt(i, bnDummy.matrix);

    // Vertical lower column supporting mid-band
    bnDummy.position.set(dw.xMin + 0.18, 0.24 + 1.65, rz);
    bnDummy.rotation.set(0, 0, 0);
    bnDummy.updateMatrix();
    pillarInst.setMatrixAt(i, bnDummy.matrix);
  }
  ribInst.instanceMatrix.needsUpdate = true;
  pillarInst.instanceMatrix.needsUpdate = true;
  ribInst.castShadow = true;
  pillarInst.castShadow = true;
  ribInst.computeBoundingSphere();
  pillarInst.computeBoundingSphere();
  dwGroup.add(ribInst, pillarInst);

  // Dark glass doors & framed windows facing courtyard (-X) matching photos 1 & 5
  const glassBayCount = 5;
  const bayWidth = 5.4;
  const glassGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.55, bayWidth - 0.3));
  const mullionVGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.68, 0.12));
  const sillGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.16, bayWidth));
  for (let i = 0; i < glassBayCount; i++) {
    const bz = -12.2 + i * 6.1;
    const glass = new THREE.Mesh(glassGeo, darkGlassMat);
    glass.position.set(dw.xMin + dw.porchDepth - 0.02, 0.24 + 1.48, bz);
    dwGroup.add(glass);

    // Outer frame sill & top
    const topBar = new THREE.Mesh(sillGeo, darkTrimMat);
    topBar.position.set(dw.xMin + dw.porchDepth + 0.02, 0.24 + 2.78, bz);
    const botBar = new THREE.Mesh(sillGeo, darkTrimMat);
    botBar.position.set(dw.xMin + dw.porchDepth + 0.02, 0.24 + 0.16, bz);
    dwGroup.add(topBar, botBar);

    // 4 vertical mullions per bay
    for (let m = -2; m <= 2; m++) {
      const mul = new THREE.Mesh(mullionVGeo, darkTrimMat);
      mul.position.set(dw.xMin + dw.porchDepth + 0.04, 0.24 + 1.48, bz + m * 1.24);
      dwGroup.add(mul);
    }
  }

  // Projecting lower red lean-to porch roof at front-right corner (z = 11.5..21.5, matching render & photo 1)
  const leanToRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.6, 0.12, 10.6)),
    redRoofMat,
  );
  leanToRoof.position.set(dw.xMin + 0.15, 3.22, 16.5);
  leanToRoof.rotation.z = 0.24;
  leanToRoof.castShadow = true;
  leanToRoof.receiveShadow = true;
  dwGroup.add(leanToRoof);

  // Dewan Sri Kandi red-brown tiled hip roof
  const dwRoofHX = dwWidth / 2 + 0.9;
  const dwRoofHZ = dwLength / 2 + 0.85;
  const dwRise = dw.ridgeHeight - dw.eavesHeight;
  const dwRidgeHalfZ = dwRoofHZ - dwRoofHX * 0.88;
  const dwHipGeo = trackGeo(createHipRoofGeometry(dwRoofHX, dwRoofHZ, dwRise, dwRidgeHalfZ));
  const dwRoof = new THREE.Mesh(dwHipGeo, redTileRoofMat);
  dwRoof.position.set(dwCenterX, dw.eavesHeight, 0);
  dwRoof.castShadow = true;
  dwRoof.receiveShadow = true;
  dwGroup.add(dwRoof);

  const dwRidgeCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.18, dwRidgeHalfZ * 2 + 0.14)),
    brickRedMat,
  );
  dwRidgeCap.position.set(dwCenterX, dw.ridgeHeight + 0.04, 0);
  dwGroup.add(dwRidgeCap);

  group.add(dwGroup);

  // =========================================================================
  // 3. COVERED WALKWAYS (z = -20.6 back & z = 20.9 front) + Small Red Pavilion
  // =========================================================================
  const buildWalkway = (zCenter: number, name: string, roofSlope: number) => {
    const wg = new THREE.Group();
    wg.name = name;
    const spanX = 26.8; // x: -13.4 to +13.4
    const widthZ = 2.55;
    const colHeight = 2.45;

    // Footpath slab
    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spanX, 0.06, widthZ + 0.2)),
      concreteSlabMat,
    );
    slab.position.set(0, 0.03, zCenter);
    slab.receiveShadow = true;
    wg.add(slab);

    // Corrugated red roof
    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spanX + 0.3, 0.09, widthZ + 0.65)),
      redRoofMat,
    );
    roof.position.set(0, colHeight + 0.18, zCenter);
    roof.rotation.x = roofSlope;
    roof.castShadow = true;
    roof.receiveShadow = true;
    wg.add(roof);

    // Eaves beams
    const beamGeo = trackGeo(new THREE.BoxGeometry(spanX, 0.12, 0.12));
    const b1 = new THREE.Mesh(beamGeo, redSteelMat);
    b1.position.set(0, colHeight, zCenter - widthZ / 2 + 0.18);
    const b2 = new THREE.Mesh(beamGeo, redSteelMat);
    b2.position.set(0, colHeight, zCenter + widthZ / 2 - 0.18);
    wg.add(b1, b2);

    // Slender red steel columns along both sides
    const colXs = [-12.4, -7.4, -2.5, 2.5, 7.4, 12.4];
    const colGeo = trackGeo(new THREE.BoxGeometry(0.11, colHeight, 0.11));
    const colInst = new THREE.InstancedMesh(colGeo, redSteelMat, colXs.length * 2);
    let idx = 0;
    for (const cx of colXs) {
      for (const side of [-1, 1]) {
        bnDummy.position.set(cx, colHeight / 2, zCenter + side * (widthZ / 2 - 0.18));
        bnDummy.rotation.set(0, 0, 0);
        bnDummy.updateMatrix();
        colInst.setMatrixAt(idx++, bnDummy.matrix);
      }
    }
    colInst.instanceMatrix.needsUpdate = true;
    colInst.castShadow = true;
    colInst.computeBoundingSphere();
    wg.add(colInst);

    return wg;
  };

  group.add(buildWalkway(LAYOUT.walkwayBackZ, 'Laluan_Belakang', -0.08));
  group.add(buildWalkway(LAYOUT.walkwayFrontZ, 'Laluan_Hadapan', 0.08));

  // Small red pavilion at x = -11.3, z = -20.8 (matching photo 3 & renders 5/6)
  const pav = LAYOUT.pavilion;
  const pavGroup = new THREE.Group();
  pavGroup.name = 'Pavilion_Kecil';

  const pavSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pav.size + 0.2, 0.09, pav.size + 0.2)),
    concreteSlabMat,
  );
  pavSlab.position.set(pav.x, 0.045, pav.z);
  pavSlab.receiveShadow = true;
  pavGroup.add(pavSlab);

  const pHalf = pav.size / 2 - 0.2;
  const pavPostGeo = trackGeo(new THREE.BoxGeometry(0.16, pav.eavesHeight, 0.16));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(pavPostGeo, redSteelMat);
      p.position.set(pav.x + sx * pHalf, pav.eavesHeight / 2, pav.z + sz * pHalf);
      p.castShadow = true;
      pavGroup.add(p);
    }
  }

  // Low fascia band
  const pavFascia = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pav.size - 0.2, 0.18, pav.size - 0.2)),
    redSteelMat,
  );
  pavFascia.position.set(pav.x, pav.eavesHeight - 0.08, pav.z);
  pavGroup.add(pavFascia);

  // Pyramid hip roof
  const pavRoofGeo = trackGeo(new THREE.ConeGeometry(pav.size * 0.88, pav.ridgeHeight - pav.eavesHeight, 4));
  pavRoofGeo.rotateY(Math.PI / 4);
  const pavRoof = new THREE.Mesh(pavRoofGeo, redTileRoofMat);
  pavRoof.position.set(pav.x, pav.eavesHeight + (pav.ridgeHeight - pav.eavesHeight) / 2, pav.z);
  pavRoof.castShadow = true;
  pavRoof.receiveShadow = true;
  pavGroup.add(pavRoof);

  group.add(pavGroup);

  const dispose = () => {
    disposablesGeo.forEach((g) => g.dispose());
    disposablesMat.forEach((m) => m.dispose());
  };

  return { group, dispose };
}
