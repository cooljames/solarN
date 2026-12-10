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
