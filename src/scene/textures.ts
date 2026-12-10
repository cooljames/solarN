import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper for repeatable realistic grain
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

let cachedSolar: PBRTextureSet | null = null;
export function getSolarPanelTextures(): PBRTextureSet {
  if (cachedSolar) return cachedSolar;

  const size = 1024;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  // Aluminum outer frame border + dark silicone base
  aCtx.fillStyle = '#09152b';
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#242424'; // low roughness (glossy tempered glass)
  rCtx.fillRect(0, 0, size, size);

  const cols = 6;
  const rows = 10;
  const framePad = 18;
  const innerW = size - framePad * 2;
  const innerH = size - framePad * 2;
  const cellW = innerW / cols;
  const cellH = innerH / rows;

  // Draw individual monocrystalline silicon cells
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = framePad + c * cellW;
      const y = framePad + r * cellH;
      const pad = 2.6;
      const cw = cellW - pad * 2;
      const ch = cellH - pad * 2;

      // Subtle cell-to-cell iridescent navy/indigo variation
      const v = hash2(c + 3, r + 7);
      const blue = Math.round(52 + v * 18);
      const green = Math.round(24 + v * 9);
      const red = Math.round(10 + v * 6);

      const grad = aCtx.createLinearGradient(x, y, x + cw, y + ch);
      grad.addColorStop(0, `rgb(${red}, ${green}, ${blue})`);
      grad.addColorStop(0.5, `rgb(${red + 3}, ${green + 5}, ${blue + 10})`);
      grad.addColorStop(1, `rgb(${red}, ${green - 2}, ${blue - 4})`);
      aCtx.fillStyle = grad;

      // Chamfered monocrystalline cell corners
      const cut = 5.5;
      aCtx.beginPath();
      aCtx.moveTo(x + pad + cut, y + pad);
      aCtx.lineTo(x + pad + cw - cut, y + pad);
      aCtx.lineTo(x + pad + cw, y + pad + cut);
      aCtx.lineTo(x + pad + cw, y + pad + ch - cut);
      aCtx.lineTo(x + pad + cw - cut, y + pad + ch);
      aCtx.lineTo(x + pad + cut, y + pad + ch);
      aCtx.lineTo(x + pad, y + pad + ch - cut);
      aCtx.lineTo(x + pad, y + pad + cut);
      aCtx.closePath();
      aCtx.fill();

      // Fine horizontal collector fingers
      aCtx.strokeStyle = 'rgba(175, 208, 242, 0.14)';
      aCtx.lineWidth = 1;
      for (let fy = y + pad + 8; fy < y + pad + ch - 4; fy += 9) {
        aCtx.beginPath();
        aCtx.moveTo(x + pad + 2, fy);
        aCtx.lineTo(x + pad + cw - 2, fy);
        aCtx.stroke();
      }

      // 3 crisp silver busbars per cell
      aCtx.fillStyle = 'rgba(195, 214, 232, 0.58)';
      bCtx.fillStyle = '#c8c8c8';
      for (let b = 1; b <= 3; b++) {
        const bx = x + pad + (cw * b) / 4;
        aCtx.fillRect(bx - 0.8, y + pad + 1, 1.6, ch - 2);
        bCtx.fillRect(bx - 0.8, y + pad + 1, 1.6, ch - 2);
      }

      // Cell seam groove in bump & slightly rougher backsheet gap
      bCtx.strokeStyle = '#505050';
      bCtx.lineWidth = 2.8;
      bCtx.strokeRect(x + 1, y + 1, cellW - 2, cellH - 2);

      rCtx.strokeStyle = '#626262';
      rCtx.lineWidth = 2.8;
      rCtx.strokeRect(x + 1, y + 1, cellW - 2, cellH - 2);
    }
  }

  // White/silver backsheet diamonds at cell intersections
  aCtx.fillStyle = 'rgba(215, 226, 238, 0.72)';
  for (let r = 1; r < rows; r++) {
    for (let c = 1; c < cols; c++) {
      const ix = framePad + c * cellW;
      const iy = framePad + r * cellH;
      aCtx.beginPath();
      aCtx.moveTo(ix, iy - 5);
      aCtx.lineTo(ix + 5, iy);
      aCtx.lineTo(ix, iy + 5);
      aCtx.lineTo(ix - 5, iy);
      aCtx.closePath();
      aCtx.fill();
    }
  }

  // Anodized aluminum perimeter frame
  aCtx.strokeStyle = '#a6b1bc';
  aCtx.lineWidth = framePad * 1.4;
  aCtx.strokeRect(framePad * 0.5, framePad * 0.5, size - framePad, size - framePad);

  bCtx.strokeStyle = '#ffffff';
  bCtx.lineWidth = framePad * 1.4;
  bCtx.strokeRect(framePad * 0.5, framePad * 0.5, size - framePad, size - framePad);

  rCtx.strokeStyle = '#6e6e6e';
  rCtx.lineWidth = framePad * 1.4;
  rCtx.strokeRect(framePad * 0.5, framePad * 0.5, size - framePad, size - framePad);

  cachedSolar = {
    map: finalizeTexture(albedoC, true, 1, 1),
    bumpMap: finalizeTexture(bumpC, false, 1, 1),
    roughnessMap: finalizeTexture(roughC, false, 1, 1),
  };
  return cachedSolar;
}

let cachedBrick: PBRTextureSet | null = null;
export function getBrickTextures(repeatX = 4, repeatY = 2): PBRTextureSet {
  if (cachedBrick) {
    return cachedBrick;
  }
  const size = 1024;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  // Mortar base
  aCtx.fillStyle = '#c4bcb0';
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, size, size);

  const rows = 24;
  const cols = 10;
  const brickH = size / rows;
  const brickW = size / cols;
  const mortar = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * brickW + offset + mortar * 0.5;
      const by = r * brickH + mortar * 0.5;
      const bw = brickW - mortar;
      const bh = brickH - mortar;

      const n = hash2(c + 17, r + 31);
      const n2 = hash2(c * 2 + 5, r * 3 + 11);

      // Realistic terracotta / clay brick palette
      const red = Math.round(156 + n * 42 - n2 * 18);
      const green = Math.round(86 + n * 24 - n2 * 10);
      const blue = Math.round(64 + n * 18 - n2 * 8);

      aCtx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      aCtx.fillRect(bx, by, bw, bh);

      // Subtle inner kiln shading & mineral speckles
      for (let s = 0; s < 14; s++) {
        const sx = bx + hash2(c * 13 + s, r * 7) * bw;
        const sy = by + hash2(c * 5, r * 19 + s) * bh;
        const dark = hash2(sx, sy) > 0.5;
        aCtx.fillStyle = dark ? 'rgba(60, 28, 20, 0.16)' : 'rgba(235, 185, 150, 0.12)';
        aCtx.fillRect(sx, sy, 3 + hash2(s, c) * 6, 2 + hash2(r, s) * 3);
      }

      // Bump height per brick
      const bumpVal = Math.round(175 + n * 55);
      bCtx.fillStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
      bCtx.fillRect(bx, by, bw, bh);

      // Roughness per brick (matte terracotta ~0.78 - 0.92)
      const roughVal = Math.round(196 + n2 * 38);
      rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rCtx.fillRect(bx, by, bw, bh);
    }
  }

  cachedBrick = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY),
    bumpMap: finalizeTexture(bumpC, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY),
  };
  return cachedBrick;
}

let cachedConcrete: PBRTextureSet | null = null;
export function getConcreteTextures(repeatX = 3, repeatY = 3): PBRTextureSet {
  if (cachedConcrete) return cachedConcrete;

  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#e5e3de';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle architectural plaster mottling
  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 1) * size;
    const y = hash2(i, 2) * size;
    const rad = 2 + hash2(i, 3) * 14;
    const dark = hash2(i, 4) > 0.45;
    aCtx.fillStyle = dark ? 'rgba(170, 168, 162, 0.08)' : 'rgba(255, 255, 252, 0.08)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    const bv = Math.round(115 + hash2(i, 5) * 30);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    bCtx.fillRect(x, y, 3, 3);

    const rv = Math.round(180 + hash2(i, 6) * 45);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.2)`;
    rCtx.fillRect(x, y, rad, rad);
  }

  // Subtle architectural panel seam grid
  aCtx.strokeStyle = 'rgba(130, 130, 128, 0.16)';
  aCtx.lineWidth = 2;
  bCtx.strokeStyle = 'rgba(70, 70, 70, 0.45)';
  bCtx.lineWidth = 2;
  for (const pos of [size * 0.5]) {
    aCtx.beginPath();
    aCtx.moveTo(pos, 0);
    aCtx.lineTo(pos, size);
    aCtx.moveTo(0, pos);
    aCtx.lineTo(size, pos);
    aCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(pos, 0);
    bCtx.lineTo(pos, size);
    bCtx.moveTo(0, pos);
    bCtx.lineTo(size, pos);
    bCtx.stroke();
  }

  cachedConcrete = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY),
    bumpMap: finalizeTexture(bumpC, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY),
  };
  return cachedConcrete;
}

let cachedAsphalt: PBRTextureSet | null = null;
export function getAsphaltTextures(repeatX = 2, repeatY = 12): PBRTextureSet {
  if (cachedAsphalt) return cachedAsphalt;

  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#31353c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Subtle tire wear tracks (slightly smoother & darker)
  const trackGrad = rCtx.createLinearGradient(0, 0, size, 0);
  trackGrad.addColorStop(0.0, 'rgba(220,220,220,0.4)');
  trackGrad.addColorStop(0.25, 'rgba(145,145,145,0.45)');
  trackGrad.addColorStop(0.5, 'rgba(220,220,220,0.4)');
  trackGrad.addColorStop(0.75, 'rgba(145,145,145,0.45)');
  trackGrad.addColorStop(1.0, 'rgba(220,220,220,0.4)');
  rCtx.fillStyle = trackGrad;
  rCtx.fillRect(0, 0, size, size);

  // Fine mineral aggregate grains
  for (let i = 0; i < 9500; i++) {
    const x = hash2(i, 10) * size;
    const y = hash2(i, 11) * size;
    const tone = Math.round(35 + hash2(i, 12) * 52);
    aCtx.fillStyle = `rgb(${tone}, ${tone + 2}, ${tone + 5})`;
    aCtx.fillRect(x, y, 2, 2);

    const bt = Math.round(90 + hash2(i, 13) * 110);
    bCtx.fillStyle = `rgb(${bt}, ${bt}, ${bt})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  cachedAsphalt = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY),
    bumpMap: finalizeTexture(bumpC, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY),
  };
  return cachedAsphalt;
}

let cachedGrass: PBRTextureSet | null = null;
export function getGrassTextures(repeatX = 16, repeatY = 16): PBRTextureSet {
  if (cachedGrass) return cachedGrass;

  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#4e693b';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e4e4e4';
  rCtx.fillRect(0, 0, size, size);

  // Organic soil/moss mottling
  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 21) * size;
    const y = hash2(i, 22) * size;
    const rad = 8 + hash2(i, 23) * 28;
    const warm = hash2(i, 24) > 0.5;
    aCtx.fillStyle = warm ? 'rgba(96, 106, 56, 0.16)' : 'rgba(54, 79, 41, 0.18)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Fine grass blades
  for (let i = 0; i < 7000; i++) {
    const x = hash2(i, 31) * size;
    const y = hash2(i, 32) * size;
    const len = 3 + hash2(i, 33) * 6;
    const ang = (hash2(i, 34) - 0.5) * 0.7;
    const g = Math.round(92 + hash2(i, 35) * 44);
    const r = Math.round(62 + hash2(i, 36) * 32);
    const b = Math.round(44 + hash2(i, 37) * 20);

    aCtx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
    aCtx.stroke();

    const bv = Math.round(135 + hash2(i, 38) * 90);
    bCtx.strokeStyle = `rgb(${bv}, ${bv}, ${bv})`;
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
    bCtx.stroke();
  }

  cachedGrass = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY),
    bumpMap: finalizeTexture(bumpC, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY),
  };
  return cachedGrass;
}

let cachedSoftShadow: THREE.CanvasTexture | null = null;
export function getSoftShadowTexture(): THREE.CanvasTexture {
  if (cachedSoftShadow) return cachedSoftShadow;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedSoftShadow = tex;
  return tex;
}

let cachedLeafAlpha: THREE.CanvasTexture | null = null;
export function getLeafClusterTexture(): THREE.CanvasTexture {
  if (cachedLeafAlpha) return cachedLeafAlpha;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Paint clustered organic leaves inside a soft circular silhouette
  for (let i = 0; i < 190; i++) {
    const angle = hash2(i, 41) * Math.PI * 2;
    const dist = Math.sqrt(hash2(i, 42)) * (size * 0.42);
    const lx = size * 0.5 + Math.cos(angle) * dist;
    const ly = size * 0.5 + Math.sin(angle) * dist;
    const rx = 8 + hash2(i, 43) * 14;
    const ry = 5 + hash2(i, 44) * 8;
    const rot = hash2(i, 45) * Math.PI;
    const bright = 185 + Math.round(hash2(i, 46) * 70);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = `rgb(${Math.round(bright * 0.78)}, ${bright}, ${Math.round(bright * 0.68)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedLeafAlpha = tex;
  return tex;
}

let cachedBark: PBRTextureSet | null = null;
export function getBarkTextures(repeatX = 2, repeatY = 4): PBRTextureSet {
  if (cachedBark) return cachedBark;

  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#4f3f33';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e6e6e6';
  rCtx.fillRect(0, 0, size, size);

  // Deep vertical bark furrows and weathered ridges
  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 61) * size;
    const y = hash2(i, 62) * size;
    const h = 45 + hash2(i, 63) * 140;
    const w = 3 + hash2(i, 64) * 10;
    const isFurrow = hash2(i, 65) > 0.42;

    aCtx.strokeStyle = isFurrow
      ? `rgba(38, 28, 21, ${0.35 + hash2(i, 66) * 0.4})`
      : `rgba(116, 98, 82, ${0.24 + hash2(i, 66) * 0.3})`;
    aCtx.lineWidth = w;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.bezierCurveTo(
      x + (hash2(i, 67) - 0.5) * 16,
      y + h * 0.33,
      x + (hash2(i, 68) - 0.5) * 16,
      y + h * 0.66,
      x + (hash2(i, 69) - 0.5) * 10,
      y + h
    );
    aCtx.stroke();

    const bVal = isFurrow ? 45 : 210;
    bCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},0.55)`;
    bCtx.lineWidth = w;
    bCtx.lineCap = 'round';
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + (hash2(i, 69) - 0.5) * 10, y + h);
    bCtx.stroke();
  }

  // Subtle lichen / bark speckles
  for (let i = 0; i < 600; i++) {
    const sx = hash2(i, 71) * size;
    const sy = hash2(i, 72) * size;
    aCtx.fillStyle = hash2(i, 73) > 0.88 ? 'rgba(130, 140, 108, 0.22)' : 'rgba(42, 32, 24, 0.18)';
    aCtx.fillRect(sx, sy, 3 + hash2(i, 74) * 5, 4 + hash2(i, 75) * 8);
  }

  cachedBark = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY),
    bumpMap: finalizeTexture(bumpC, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY),
  };
  return cachedBark;
}

let cachedDeciduousBranch: THREE.CanvasTexture | null = null;
export function getDeciduousBranchTexture(): THREE.CanvasTexture {
  if (cachedDeciduousBranch) return cachedDeciduousBranch;

  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Woody central twig & lateral sub-twigs
  ctx.strokeStyle = '#4c3a2b';
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.quadraticCurveTo(size * 0.48, size * 0.55, size * 0.51, size * 0.14);
  ctx.stroke();

  const subTwigs: [number, number, number, number][] = [
    [0.5, 0.78, 0.2, 0.58],
    [0.5, 0.72, 0.8, 0.54],
    [0.49, 0.55, 0.16, 0.34],
    [0.5, 0.5, 0.84, 0.3],
    [0.5, 0.34, 0.25, 0.16],
    [0.51, 0.3, 0.76, 0.14],
  ];

  ctx.lineWidth = 4;
  for (const [x0, y0, x1, y1] of subTwigs) {
    ctx.beginPath();
    ctx.moveTo(x0 * size, y0 * size);
    ctx.quadraticCurveTo(
      ((x0 + x1) * 0.5) * size,
      ((y0 + y1) * 0.5 - 0.04) * size,
      x1 * size,
      y1 * size
    );
    ctx.stroke();
  }

  // Paint 110 individually shaped ovate leaves with midribs
  for (let i = 0; i < 115; i++) {
    const t = i / 115;
    let cx: number;
    let cy: number;
    if (i < 40) {
      // Along central stem
      cx = size * (0.5 + (hash2(i, 81) - 0.5) * 0.26);
      cy = size * (0.1 + t * 2.1 * 0.35 + hash2(i, 82) * 0.1);
    } else {
      const twig = subTwigs[i % subTwigs.length];
      const u = 0.25 + hash2(i, 83) * 0.85;
      cx = size * (twig[0] + (twig[2] - twig[0]) * u + (hash2(i, 84) - 0.5) * 0.14);
      cy = size * (twig[1] + (twig[3] - twig[1]) * u + (hash2(i, 85) - 0.5) * 0.14);
    }

    const leafLen = 24 + hash2(i, 86) * 20;
    const leafWid = leafLen * (0.46 + hash2(i, 87) * 0.14);
    const angle = (hash2(i, 88) - 0.5) * Math.PI * 1.4;
    const shade = hash2(i, 89);

    // Rich botanical olive-to-emerald palette
    const r = Math.round(78 + shade * 48);
    const g = Math.round(126 + shade * 62);
    const b = Math.round(52 + shade * 28);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Leaf blade (pointed ovate silhouette)
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.moveTo(0, -leafLen * 0.55);
    ctx.bezierCurveTo(leafWid, -leafLen * 0.15, leafWid * 0.85, leafLen * 0.42, 0, leafLen * 0.55);
    ctx.bezierCurveTo(-leafWid * 0.85, leafLen * 0.42, -leafWid, -leafLen * 0.15, 0, -leafLen * 0.55);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit midrib vein
    ctx.strokeStyle = `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 35)}, ${Math.min(255, b + 20)}, 0.55)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, leafLen * 0.48);
    ctx.lineTo(0, -leafLen * 0.45);
    ctx.stroke();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cachedDeciduousBranch = tex;
  return tex;
}

let cachedPineBough: THREE.CanvasTexture | null = null;
export function getPineBoughTexture(): THREE.CanvasTexture {
  if (cachedPineBough) return cachedPineBough;

  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Woody central bough stem (fanning from bottom center upward)
  ctx.strokeStyle = '#533c2a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.lineTo(size * 0.5, size * 0.22);
  ctx.stroke();

  const subStems: [number, number, number, number][] = [
    [0.5, 0.8, 0.18, 0.52],
    [0.5, 0.8, 0.82, 0.52],
    [0.5, 0.58, 0.22, 0.3],
    [0.5, 0.58, 0.78, 0.3],
    [0.5, 0.38, 0.32, 0.16],
    [0.5, 0.38, 0.68, 0.16],
  ];
  ctx.lineWidth = 4;
  for (const [x0, y0, x1, y1] of subStems) {
    ctx.beginPath();
    ctx.moveTo(x0 * size, y0 * size);
    ctx.lineTo(x1 * size, y1 * size);
    ctx.stroke();
  }

  // Dense radiating clusters of crisp pine/cypress needles
  for (let i = 0; i < 420; i++) {
    const stem = i < 140 ? [0.5, 0.9, 0.5, 0.15] : subStems[i % subStems.length];
    const u = hash2(i, 91);
    const sx = size * (stem[0] + (stem[2] - stem[0]) * u);
    const sy = size * (stem[1] + (stem[3] - stem[1]) * u);

    const baseAngle = Math.atan2(stem[3] - stem[1], stem[2] - stem[0]);
    const fan = (hash2(i, 92) - 0.5) * 1.9;
    const ang = baseAngle + fan;
    const len = 26 + hash2(i, 93) * 30;

    const shade = hash2(i, 94);
    const r = Math.round(42 + shade * 38);
    const g = Math.round(88 + shade * 58);
    const b = Math.round(48 + shade * 30);

    ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cachedPineBough = tex;
  return tex;
}

const plateCache = new Map<string, THREE.CanvasTexture>();
export function getLicensePlateTexture(text: string, isEv = false): THREE.CanvasTexture {
  const key = `${text}_${isEv ? 'ev' : 'std'}`;
  const existing = plateCache.get(key);
  if (existing) return existing;

  const w = 256;
  const h = 64;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = isEv ? '#cbe7fb' : '#f4f6f8';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = isEv ? '#1d4ed8' : '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  if (isEv) {
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(8, 8, 22, h - 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EV', 19, h / 2);
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px "Malgun Gothic", "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, isEv ? w * 0.55 : w * 0.5, h * 0.53);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  plateCache.set(key, tex);
  return tex;
}

const fabricCache = new Map<string, { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }>();
export function getFabricTexture(baseColor: string): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const existing = fabricCache.get(baseColor);
  if (existing) return existing;

  const size = 256;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);

  aCtx.fillStyle = baseColor;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Fine woven textile cross-hatch
  for (let y = 0; y < size; y += 3) {
    aCtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    aCtx.fillRect(0, y, size, 1);
    bCtx.fillStyle = y % 6 === 0 ? '#969696' : '#6c6c6c';
    bCtx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 3) {
    aCtx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    aCtx.fillRect(x, 0, 1, size);
    bCtx.fillStyle = x % 6 === 0 ? '#909090' : '#707070';
    bCtx.fillRect(x, 0, 1, size);
  }

  const pair = {
    map: finalizeTexture(albedoC, true, 3, 3),
    bumpMap: finalizeTexture(bumpC, false, 3, 3),
  };
  fabricCache.set(baseColor, pair);
  return pair;
}
