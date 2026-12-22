import * as THREE from 'three';

export interface ProceduralTextureSet {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  concreteCourtMap: THREE.CanvasTexture;
  concreteCourtBump: THREE.CanvasTexture;
  paverMap: THREE.CanvasTexture;
  greyTileMap: THREE.CanvasTexture;
  greyTileBump: THREE.CanvasTexture;
  redTileMap: THREE.CanvasTexture;
  redTileBump: THREE.CanvasTexture;
  redCorrugatedMap: THREE.CanvasTexture;
  redCorrugatedBump: THREE.CanvasTexture;
  darkSeamRoofMap: THREE.CanvasTexture;
  darkSeamRoofBump: THREE.CanvasTexture;
  timberMap: THREE.CanvasTexture;
  timberBump: THREE.CanvasTexture;
  creamCorrugatedMap: THREE.CanvasTexture;
  creamCorrugatedBump: THREE.CanvasTexture;
  wovenRattanMap: THREE.CanvasTexture;
  wovenRattanBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildGrass(anisotropy: number) {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#5c7e38';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Broad lawn patch mottling
  for (let i = 0; i < 120; i++) {
    const x = hash2d(i, 1.3) * size;
    const y = hash2d(i, 7.9) * size;
    const r = 14 + hash2d(i, 3.1) * 34;
    const bright = hash2d(i, 5.7);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const shade = bright > 0.5 ? 'rgba(118, 152, 66, 0.22)' : 'rgba(66, 95, 38, 0.22)';
    g.addColorStop(0, shade);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine blades
  for (let i = 0; i < 1800; i++) {
    const x = hash2d(i, 11.1) * size;
    const y = hash2d(i, 23.7) * size;
    const len = 3 + hash2d(i, 17.3) * 5;
    const tilt = (hash2d(i, 29.4) - 0.5) * 4;
    const lum = 78 + Math.floor(hash2d(i, 31.2) * 54);
    ctx.strokeStyle = `rgba(${lum - 16}, ${lum + 38}, ${Math.floor(lum * 0.42)}, 0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tilt, y - len);
    ctx.stroke();

    const bv = 100 + Math.floor(hash2d(i, 41.2) * 110);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + tilt, y - len);
    bCtx.stroke();
  }

  return {
    map: configureTexture(cColor, 14, 18, true, anisotropy),
    bump: configureTexture(cBump, 14, 18, false, anisotropy),
  };
}

function buildConcreteCourt(anisotropy: number) {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#c2c1bc';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle weathered concrete mottling
  for (let i = 0; i < 320; i++) {
    const x = hash2d(i, 2.2) * size;
    const y = hash2d(i, 6.4) * size;
    const r = 12 + hash2d(i, 9.1) * 42;
    const dark = hash2d(i, 4.3) > 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, dark ? 'rgba(130, 128, 120, 0.14)' : 'rgba(225, 224, 218, 0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine aggregate speckle
  for (let i = 0; i < 2400; i++) {
    const x = hash2d(i, 19.3) * size;
    const y = hash2d(i, 27.1) * size;
    const v = 160 + Math.floor(hash2d(i, 13.5) * 60);
    ctx.fillStyle = `rgba(${v},${v},${v - 3},0.3)`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 110 + Math.floor(hash2d(i, 13.5) * 40);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Expansion joint grid lines
  ctx.strokeStyle = 'rgba(110, 108, 102, 0.42)';
  ctx.lineWidth = 2;
  bCtx.strokeStyle = '#3c3c3c';
  bCtx.lineWidth = 2;
  for (let g = 1; g < 4; g++) {
    const p = (size / 4) * g;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, size);
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();
  }

  return {
    map: configureTexture(cColor, 2, 2, true, anisotropy),
    bump: configureTexture(cBump, 2, 2, false, anisotropy),
  };
}

function buildPaver(anisotropy: number) {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#dddcd5';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = hash2d(i, 5.1) * size;
    const y = hash2d(i, 8.7) * size;
    const v = 200 + Math.floor(hash2d(i, 2.9) * 35);
    ctx.fillStyle = `rgba(${v},${v},${v - 4},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(165, 162, 154, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const p = (size / 4) * i;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  return configureTexture(cColor, 2, 2, true, anisotropy);
}

function buildRoofTiles(
  baseRgb: [number, number, number],
  darkRgb: [number, number, number],
  lightRgb: [number, number, number],
  repeatX: number,
  repeatY: number,
  anisotropy: number,
) {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  const tw = size / cols;
  const th = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * tw;
      const y = r * th;
      const jitter = (hash2d(c + 3, r + 7) - 0.5) * 18;
      const grad = ctx.createLinearGradient(x, y, x + tw, y);
      grad.addColorStop(0, `rgb(${Math.max(0, darkRgb[0] + jitter)},${Math.max(0, darkRgb[1] + jitter)},${Math.max(0, darkRgb[2] + jitter)})`);
      grad.addColorStop(0.52, `rgb(${Math.min(255, lightRgb[0] + jitter)},${Math.min(255, lightRgb[1] + jitter)},${Math.min(255, lightRgb[2] + jitter)})`);
      grad.addColorStop(1, `rgb(${Math.max(0, darkRgb[0] + jitter - 8)},${Math.max(0, darkRgb[1] + jitter - 8)},${Math.max(0, darkRgb[2] + jitter - 8)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, tw, th);

      // Horizontal lip shadow between tile rows
      ctx.fillStyle = 'rgba(20, 12, 10, 0.34)';
      ctx.fillRect(x, y + th - 4, tw, 4);
      ctx.fillStyle = 'rgba(255, 240, 225, 0.08)';
      ctx.fillRect(x, y, tw, 2);

      const bg = bCtx.createLinearGradient(x, y, x + tw, y);
      bg.addColorStop(0, '#383838');
      bg.addColorStop(0.5, '#e8e8e8');
      bg.addColorStop(1, '#303030');
      bCtx.fillStyle = bg;
      bCtx.fillRect(x, y, tw, th);
      bCtx.fillStyle = '#202020';
      bCtx.fillRect(x, y + th - 3, tw, 3);
    }
  }

  return {
    map: configureTexture(cColor, repeatX, repeatY, true, anisotropy),
    bump: configureTexture(cBump, repeatX, repeatY, false, anisotropy),
  };
}

function buildCorrugated(
  baseHex: string,
  shadowRgba: string,
  highlightRgba: string,
  ribs: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
) {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const w = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * w;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, shadowRgba);
    g.addColorStop(0.45, highlightRgba);
    g.addColorStop(1, shadowRgba);
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);

    const bg = bCtx.createLinearGradient(x, 0, x + w, 0);
    bg.addColorStop(0, '#363636');
    bg.addColorStop(0.5, '#e2e2e2');
    bg.addColorStop(1, '#363636');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x, 0, w, size);
  }

  return {
    map: configureTexture(cColor, repeatX, repeatY, true, anisotropy),
    bump: configureTexture(cBump, repeatX, repeatY, false, anisotropy),
  };
}

function buildDarkSeamRoof(anisotropy: number) {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  const ribs = 16;
  const w = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * w;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#2a2e35');
    g.addColorStop(0.18, '#4e555f');
    g.addColorStop(0.32, '#3a3f46');
    g.addColorStop(0.85, '#31363d');
    g.addColorStop(1, '#24272d');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);

    bCtx.fillStyle = '#e8e8e8';
    bCtx.fillRect(x + 1, 0, 2.5, size);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(x + 3.5, 0, 2, size);
  }

  return {
    map: configureTexture(cColor, 8, 1, true, anisotropy),
    bump: configureTexture(cBump, 8, 1, false, anisotropy),
  };
}

function buildTimber(anisotropy: number) {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#cfa97b';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i++) {
    const x = hash2d(i, 3.7) * size;
    const width = 1 + hash2d(i, 12.1) * 4;
    const alpha = 0.06 + hash2d(i, 8.2) * 0.14;
    ctx.fillStyle = hash2d(i, 1.9) > 0.45 ? `rgba(148, 102, 54, ${alpha})` : `rgba(232, 206, 166, ${alpha})`;
    ctx.fillRect(x, 0, width, size);

    const bv = 105 + Math.floor(hash2d(i, 6.6) * 55);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, 0, width, size);
  }

  return {
    map: configureTexture(cColor, 1, 2, true, anisotropy),
    bump: configureTexture(cBump, 1, 2, false, anisotropy),
  };
}

function buildWovenRattan(anisotropy: number) {
  const size = 128;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#3a3e44';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const alt = ((x + y) / cell) % 2 === 0;
      ctx.fillStyle = alt ? '#4c525a' : '#2e3237';
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.fillStyle = alt ? '#5a6068' : '#3a3f46';
      if (alt) ctx.fillRect(x + 1, y + 2, cell - 2, 2);
      else ctx.fillRect(x + 2, y + 1, 2, cell - 2);

      bCtx.fillStyle = alt ? '#d6d6d6' : '#787878';
      bCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }

  return {
    map: configureTexture(cColor, 2, 2, true, anisotropy),
    bump: configureTexture(cBump, 2, 2, false, anisotropy),
  };
}

function buildContactShadow(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(18, 22, 16, 0.34)');
  grad.addColorStop(0.65, 'rgba(18, 22, 16, 0.14)');
  grad.addColorStop(1, 'rgba(18, 22, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const grass = buildGrass(anisotropy);
  const court = buildConcreteCourt(anisotropy);
  const paverMap = buildPaver(anisotropy);
  const greyTile = buildRoofTiles([122, 108, 101], [86, 75, 70], [148, 134, 126], 10, 4, anisotropy);
  const redTile = buildRoofTiles([146, 86, 74], [98, 54, 46], [174, 108, 92], 12, 6, anisotropy);
  const redCorrugated = buildCorrugated(
    '#c45848',
    'rgba(105, 36, 26, 0.38)',
    'rgba(240, 140, 118, 0.25)',
    14,
    8,
    1,
    anisotropy,
  );
  const darkSeam = buildDarkSeamRoof(anisotropy);
  const timber = buildTimber(anisotropy);
  const creamCorrugated = buildCorrugated(
    '#dfc17c',
    'rgba(148, 116, 56, 0.28)',
    'rgba(255, 240, 198, 0.25)',
    18,
    2,
    1,
    anisotropy,
  );
  const woven = buildWovenRattan(anisotropy);
  const contactShadowMap = buildContactShadow();

  const all: THREE.Texture[] = [
    grass.map,
    grass.bump,
    court.map,
    court.bump,
    paverMap,
    greyTile.map,
    greyTile.bump,
    redTile.map,
    redTile.bump,
    redCorrugated.map,
    redCorrugated.bump,
    darkSeam.map,
    darkSeam.bump,
    timber.map,
    timber.bump,
    creamCorrugated.map,
    creamCorrugated.bump,
    woven.map,
    woven.bump,
    contactShadowMap,
  ];

  return {
    grassMap: grass.map,
    grassBump: grass.bump,
    concreteCourtMap: court.map,
    concreteCourtBump: court.bump,
    paverMap,
    greyTileMap: greyTile.map,
    greyTileBump: greyTile.bump,
    redTileMap: redTile.map,
    redTileBump: redTile.bump,
    redCorrugatedMap: redCorrugated.map,
    redCorrugatedBump: redCorrugated.bump,
    darkSeamRoofMap: darkSeam.map,
    darkSeamRoofBump: darkSeam.bump,
    timberMap: timber.map,
    timberBump: timber.bump,
    creamCorrugatedMap: creamCorrugated.map,
    creamCorrugatedBump: creamCorrugated.bump,
    wovenRattanMap: woven.map,
    wovenRattanBump: woven.bump,
    contactShadowMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
