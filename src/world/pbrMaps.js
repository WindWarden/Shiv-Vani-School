import * as THREE from 'three';

function hash2(x, y, seed = 1) {
  let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, isColor = true, repX = 1, repY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Converts a 0..1 float heightmap (size x size) into a tangent-space RGB Normal CanvasTexture.
 */
export function heightToNormalTex(height, size, strength = 2.2, repX = 1, repY = 1) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, nz);

      const idx = (y * size + x) * 4;
      d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTex(c, false, repX, repY);
}

export function makePlasterPBR(baseRgb = [232, 236, 242]) {
  const sz = 256;
  const alb = makeCanvas(sz, sz);
  const rgh = makeCanvas(sz, sz);
  const aCtx = alb.getContext('2d');
  const rCtx = rgh.getContext('2d');
  const aImg = aCtx.createImageData(sz, sz);
  const rImg = rCtx.createImageData(sz, sz);
  const h = new Float32Array(sz * sz);

  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const n1 = hash2(x >> 2, y >> 2, 3);
      const n2 = hash2(x, y, 7);
      const stain = Math.sin(x * 0.04) * Math.cos(y * 0.05) * 0.5 + 0.5;
      const val = n1 * 0.55 + n2 * 0.3 + stain * 0.15;
      h[y * sz + x] = val;

      const delta = (val - 0.5) * 18;
      const idx = (y * sz + x) * 4;
      aImg.data[idx] = Math.max(0, Math.min(255, baseRgb[0] + delta));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, baseRgb[1] + delta));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, baseRgb[2] + delta));
      aImg.data[idx + 3] = 255;

      const rv = Math.round(205 + (val - 0.5) * 34); // ~0.75-0.88 roughness
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTex(alb, true, 2, 2),
    roughnessMap: finalizeTex(rgh, false, 2, 2),
    normalMap: heightToNormalTex(h, sz, 1.4, 2, 2)
  };
}

export function makePolishedTilePBR() {
  const sz = 512;
  const alb = makeCanvas(sz, sz);
  const rgh = makeCanvas(sz, sz);
  const aCtx = alb.getContext('2d');
  const rCtx = rgh.getContext('2d');
  const h = new Float32Array(sz * sz);

  aCtx.fillStyle = '#9aa3ad';
  aCtx.fillRect(0, 0, sz, sz);
  rCtx.fillStyle = '#c8c8c8'; // matte grout
  rCtx.fillRect(0, 0, sz, sz);

  const cols = 4;
  const rows = 4;
  const tw = sz / cols;
  const th = sz / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = 198 + ((r * 13 + c * 7) % 18);
      const x0 = c * tw + 3;
      const y0 = r * th + 3;
      aCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
      aCtx.fillRect(x0, y0, tw - 6, th - 6);

      // Glossy tile surface with subtle polish variation
      const rv = 42 + ((r * 5 + c * 11) % 18); // ~0.16-0.24 roughness
      rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rCtx.fillRect(x0, y0, tw - 6, th - 6);

      // Subtle marble veins & micro-scuffs
      aCtx.strokeStyle = 'rgba(255,255,255,0.12)';
      aCtx.lineWidth = 1.5;
      aCtx.beginPath();
      aCtx.moveTo(x0 + 8, y0 + 18);
      aCtx.quadraticCurveTo(x0 + tw * 0.5, y0 + th * 0.4, x0 + tw - 10, y0 + th - 14);
      aCtx.stroke();
    }
  }

  // Build heightmap for crisp grout bevels
  for (let y = 0; y < sz; y++) {
    const gy = y % th;
    const isGroutY = gy < 3 || gy > th - 3;
    for (let x = 0; x < sz; x++) {
      const gx = x % tw;
      const isGroutX = gx < 3 || gx > tw - 3;
      h[y * sz + x] = (isGroutX || isGroutY) ? 0.15 : 0.85 + hash2(x, y, 2) * 0.04;
    }
  }

  return {
    map: finalizeTex(alb, true, 1, 1),
    roughnessMap: finalizeTex(rgh, false, 1, 1),
    normalMap: heightToNormalTex(h, sz, 2.4, 1, 1)
  };
}

export function makeConcretePaverPBR() {
  const sz = 512;
  const alb = makeCanvas(sz, sz);
  const rgh = makeCanvas(sz, sz);
  const aCtx = alb.getContext('2d');
  const rCtx = rgh.getContext('2d');
  const h = new Float32Array(sz * sz);

  aCtx.fillStyle = '#c9cfd6';
  aCtx.fillRect(0, 0, sz, sz);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, sz, sz);

  const step = 64;
  for (let y = 0; y < sz; y += step) {
    for (let x = 0; x < sz; x += step) {
      const v = 192 + ((x * 3 + y * 5) % 20);
      aCtx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 4})`;
      aCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  // Weathering dirt & grit specks
  for (let i = 0; i < 2400; i++) {
    const px = Math.floor(hash2(i, 1, 9) * sz);
    const py = Math.floor(hash2(i, 2, 9) * sz);
    aCtx.fillStyle = i % 3 === 0 ? 'rgba(60,55,48,0.08)' : 'rgba(255,255,255,0.06)';
    aCtx.fillRect(px, py, 3, 3);
  }

  for (let y = 0; y < sz; y++) {
    const gy = y % step;
    for (let x = 0; x < sz; x++) {
      const gx = x % step;
      const joint = gx < 2 || gx > step - 2 || gy < 2 || gy > step - 2;
      h[y * sz + x] = joint ? 0.2 : 0.72 + hash2(x >> 1, y >> 1, 5) * 0.14;
    }
  }

  return {
    map: finalizeTex(alb, true, 1, 1),
    roughnessMap: finalizeTex(rgh, false, 1, 1),
    normalMap: heightToNormalTex(h, sz, 2.0, 1, 1)
  };
}

export function makeBrickPBR() {
  const sz = 512;
  const alb = makeCanvas(sz, sz);
  const rgh = makeCanvas(sz, sz);
  const aCtx = alb.getContext('2d');
  const rCtx = rgh.getContext('2d');
  const h = new Float32Array(sz * sz);

  // Mortar base
  aCtx.fillStyle = '#8b8378';
  aCtx.fillRect(0, 0, sz, sz);
  rCtx.fillStyle = '#e6e6e6';
  rCtx.fillRect(0, 0, sz, sz);

  const bh = 32;
  const bw = 96;
  for (let r = 0; r < sz / bh; r++) {
    const off = (r % 2) * (bw / 2);
    for (let c = -1; c < sz / bw + 1; c++) {
      const v = Math.floor((hash2(c, r, 11) - 0.5) * 28);
      const bx = c * bw + off + 3;
      const by = r * bh + 3;
      aCtx.fillStyle = `rgb(${164 + v}, ${62 + Math.floor(v * 0.5)}, ${48 + Math.floor(v * 0.4)})`;
      aCtx.fillRect(bx, by, bw - 6, bh - 6);
      const rv = 195 + Math.floor(hash2(c, r, 12) * 35);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(bx, by, bw - 6, bh - 6);
    }
  }

  for (let y = 0; y < sz; y++) {
    const r = Math.floor(y / bh);
    const off = (r % 2) * (bw / 2);
    const ly = y % bh;
    for (let x = 0; x < sz; x++) {
      const lx = (x - off + sz) % bw;
      const mortar = ly < 3 || ly > bh - 3 || lx < 3 || lx > bw - 3;
      h[y * sz + x] = mortar ? 0.15 : 0.78 + hash2(x >> 1, y >> 1, 13) * 0.14;
    }
  }

  return {
    map: finalizeTex(alb, true, 3, 2),
    roughnessMap: finalizeTex(rgh, false, 3, 2),
    normalMap: heightToNormalTex(h, sz, 2.8, 3, 2)
  };
}

export function makeWoodPBR(baseRgb = [168, 114, 64], darkRgb = [110, 68, 34]) {
  const sz = 256;
  const alb = makeCanvas(sz, sz);
  const rgh = makeCanvas(sz, sz);
  const aCtx = alb.getContext('2d');
  const rCtx = rgh.getContext('2d');
  const aImg = aCtx.createImageData(sz, sz);
  const rImg = rCtx.createImageData(sz, sz);
  const h = new Float32Array(sz * sz);

  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const grain = Math.sin(x * 0.22 + Math.sin(y * 0.04) * 3.5) * 0.5 + 0.5;
      const fine = hash2(x, y >> 2, 19) * 0.25;
      const t = grain * 0.75 + fine;
      h[y * sz + x] = t;

      const idx = (y * sz + x) * 4;
      aImg.data[idx] = Math.round(darkRgb[0] + (baseRgb[0] - darkRgb[0]) * t);
      aImg.data[idx + 1] = Math.round(darkRgb[1] + (baseRgb[1] - darkRgb[1]) * t);
      aImg.data[idx + 2] = Math.round(darkRgb[2] + (baseRgb[2] - darkRgb[2]) * t);
      aImg.data[idx + 3] = 255;

      const rv = Math.round(115 + (1 - t) * 55); // Satin varnished wood (~0.45-0.66)
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTex(alb, true, 1, 1),
    roughnessMap: finalizeTex(rgh, false, 1, 1),
    normalMap: heightToNormalTex(h, sz, 1.5, 1, 1)
  };
}

export function makeBrushedMetalPBR() {
  const sz = 256;
  const rgh = makeCanvas(sz, sz);
  const rCtx = rgh.getContext('2d');
  const rImg = rCtx.createImageData(sz, sz);
  const h = new Float32Array(sz * sz);

  for (let y = 0; y < sz; y++) {
    const streak = hash2(0, y, 23);
    for (let x = 0; x < sz; x++) {
      const wear = hash2(x >> 3, y >> 3, 29) * 0.25;
      const v = streak * 0.75 + wear;
      h[y * sz + x] = v;
      const idx = (y * sz + x) * 4;
      const rv = Math.round(72 + v * 68); // ~0.28-0.55 brushed metallic sheen
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  return {
    roughnessMap: finalizeTex(rgh, false, 1, 1),
    normalMap: heightToNormalTex(h, sz, 1.2, 1, 1)
  };
}

export function makeAsphaltPBR() {
  const sz = 256;
  const alb = makeCanvas(sz, sz);
  const aCtx = alb.getContext('2d');
  const aImg = aCtx.createImageData(sz, sz);
  const h = new Float32Array(sz * sz);

  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const n = hash2(x, y, 31);
      h[y * sz + x] = n;
      const c = Math.round(34 + n * 24);
      const idx = (y * sz + x) * 4;
      aImg.data[idx] = c;
      aImg.data[idx + 1] = c + 2;
      aImg.data[idx + 2] = c + 5;
      aImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  return {
    map: finalizeTex(alb, true, 6, 6),
    normalMap: heightToNormalTex(h, sz, 2.2, 6, 6)
  };
}

export function makeGrassPBR() {
  const sz = 256;
  const alb = makeCanvas(sz, sz);
  const aCtx = alb.getContext('2d');
  const aImg = aCtx.createImageData(sz, sz);
  const h = new Float32Array(sz * sz);

  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const blade = hash2(x, y >> 1, 41);
      const patch = hash2(x >> 3, y >> 3, 43);
      h[y * sz + x] = blade * 0.7 + patch * 0.3;
      const idx = (y * sz + x) * 4;
      aImg.data[idx] = Math.round(38 + patch * 24 + blade * 12);
      aImg.data[idx + 1] = Math.round(108 + patch * 38 + blade * 22);
      aImg.data[idx + 2] = Math.round(36 + patch * 18);
      aImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  return {
    map: finalizeTex(alb, true, 4, 4),
    normalMap: heightToNormalTex(h, sz, 2.1, 4, 4)
  };
}
