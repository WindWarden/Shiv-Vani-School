import * as THREE from 'three';
import {
  heightToNormalTex,
  makePlasterPBR,
  makePolishedTilePBR,
  makeConcretePaverPBR,
  makeBrickPBR,
  makeWoodPBR,
  makeBrushedMetalPBR,
  makeAsphaltPBR,
  makeGrassPBR
} from './pbrMaps.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createBreezewayTileTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5f6770';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 4;
  const rows = 8;
  const tw = 512 / cols;
  const th = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const shade = 82 + ((r * 7 + col * 13) % 20);
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 10})`;
      ctx.fillRect(col * tw + 4, r * th + 4, tw - 8, th - 8);
    }
  }
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 4;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath();
    ctx.moveTo(i * tw, 0);
    ctx.lineTo(i * tw, 512);
    ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    ctx.beginPath();
    ctx.moveTo(0, j * th);
    ctx.lineTo(512, j * th);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCourtyardPavingTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4d8dd';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#b7bec7';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = i * 64;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  for (let i = 0; i < 600; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTerracottaTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a83c32';
  ctx.fillRect(0, 0, 256, 256);
  const bh = 24;
  const bw = 64;
  for (let r = 0; r < 12; r++) {
    const off = (r % 2) * (bw / 2);
    for (let col = -1; col < 5; col++) {
      const v = ((r * 11 + col * 17) % 16) - 8;
      ctx.fillStyle = `rgb(${168 + v}, ${58 + Math.floor(v * 0.5)}, ${48 + Math.floor(v * 0.4)})`;
      ctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 3, bh - 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGraniteTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#373e47';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const g = 46 + (i % 52);
    ctx.fillStyle = `rgb(${g}, ${g + 4}, ${g + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEmblemTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Outer silver/white ring
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fillStyle = '#e5e7eb';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#334155';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 175, 0, Math.PI * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#f8fafc';
  ctx.stroke();

  // Torch / Book crest in center
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(256, 130);
  ctx.lineTo(275, 195);
  ctx.lineTo(237, 195);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(200, 210, 112, 65);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(208, 218, 44, 48);
  ctx.fillRect(260, 218, 44, 48);

  // Curved / bold text
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('SHIV VANI MODEL', 256, 72);
  ctx.font = 'bold 28px Arial';
  ctx.fillText('SR. SEC. SCHOOL', 256, 458);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 28px Arial';
  ctx.fillText('ESTD. 1981', 256, 330);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignboardTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#166534';
  ctx.fillRect(0, 0, 512, 48);
  ctx.fillRect(0, 212, 512, 44);
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('CBSE AFFILIATED • ESTD. 1981', 256, 32);

  ctx.fillStyle = '#14532d';
  ctx.font = 'bold 34px Arial';
  ctx.fillText('SHIV VANI MODEL', 256, 112);
  ctx.fillText('SR. SEC. SCHOOL', 256, 156);
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('Mahavir Enclave, Palam-Dabri Road', 256, 192);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('NURSERY TO CLASS XII', 256, 241);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlaqueTexture(code, label) {
  const c = makeCanvas(256, 96);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(code, 128, 42);
  ctx.font = 'bold 17px Arial';
  ctx.fillStyle = '#dbeafe';
  ctx.fillText(label.slice(0, 24), 128, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSmartBoardTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, 512, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Arial';
  ctx.fillText('TATA ClassEdge • Interactive Smart Classroom', 16, 24);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 22px Arial';
  ctx.fillText('Shiv Vani Model Sr. Sec. School', 24, 78);
  ctx.fillStyle = '#334155';
  ctx.font = '16px Arial';
  ctx.fillText('• Digital Lesson Modules & 3D Simulations', 24, 118);
  ctx.fillText('• CBSE NCERT Concept Explorer', 24, 148);
  ctx.fillText('• Interactive Quiz & Smart Annotation', 24, 178);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(360, 72, 120, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Arial';
  ctx.fillText('LIVE', 398, 124);
  ctx.fillText('MODULE', 385, 146);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createUniformCheckTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3c4a2e'; // olive green base
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#141812'; // black check lines
  for (let i = 0; i < 128; i += 16) {
    ctx.fillRect(i, 0, 3, 128);
    ctx.fillRect(0, i, 128, 3);
  }
  ctx.fillStyle = 'rgba(130, 155, 100, 0.35)';
  for (let i = 8; i < 128; i += 16) {
    ctx.fillRect(i, 0, 2, 128);
    ctx.fillRect(0, i, 128, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShirtStripeTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#cde8d3'; // subtle light-green vertical stripes
  for (let i = 0; i < 128; i += 8) {
    ctx.fillRect(i, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDropCeilingTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = i * 64;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }
  // LED panel in one tile
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(68, 68, 56, 56);
  // AC vent in another tile
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(196, 196, 56, 56);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.strokeRect(202, 202, 44, 44);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMenuBoardTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 244);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 28px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('HEALTHY SCHOOL CANTEEN MENU', 256, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('• Fresh Seasonal Fruit Bowl ......... ₹30', 40, 95);
  ctx.fillText('• Grilled Veg Sandwich .............. ₹35', 40, 132);
  ctx.fillText('• Fresh Lime / Orange Juice ......... ₹25', 40, 169);
  ctx.fillText('• Rajma Chawal / Idli Sambhar ....... ₹45', 40, 206);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHouseBoardsTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);
  const houses = [
    { name: 'ARAVALI', color: '#dc2626', x: 16 },
    { name: 'NILGIRI', color: '#16a34a', x: 138 },
    { name: 'SHIVALIK', color: '#2563eb', x: 260 },
    { name: 'VINDHYACHAL', color: '#eab308', x: 382 }
  ];
  for (const h of houses) {
    ctx.fillStyle = h.color;
    ctx.fillRect(h.x, 20, 114, 216);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(h.x, 20, 114, 216);
    ctx.fillStyle = h.name === 'VINDHYACHAL' ? '#0f172a' : '#ffffff';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(h.name, h.x + 57, 132);
    ctx.font = '12px Arial';
    ctx.fillText('HOUSE', h.x + 57, 155);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWashroomSignTexture(gender) {
  const c = makeCanvas(320, 128);
  const ctx = c.getContext('2d');
  const isGirls = gender === 'girls';
  ctx.fillStyle = isGirls ? '#9d174d' : '#1e40af';
  ctx.fillRect(0, 0, 320, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 310, 118);

  // Gender icon circle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(54, 64, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isGirls ? '#9d174d' : '#1e40af';
  ctx.font = 'bold 34px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isGirls ? '♀' : '♂', 54, 66);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(isGirls ? "GIRLS'" : "BOYS'", 102, 46);
  ctx.font = 'bold 22px Arial';
  ctx.fillText('WASHROOM', 102, 82);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDirectionSignTexture(title, lines) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 512, 52);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 248);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 24px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 35);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'left';
  lines.forEach((line, i) => {
    ctx.fillText(line, 24, 92 + i * 38);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.45)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createRibbedCanopyTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 4, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(x + 8, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTricolorTexture() {
  const c = makeCanvas(256, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ff9933';
  ctx.fillRect(0, 0, 256, 53);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 53, 256, 54);
  ctx.fillStyle = '#138808';
  ctx.fillRect(0, 107, 256, 53);
  // Ashoka Chakra
  ctx.strokeStyle = '#000080';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 80, 20, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 80);
    ctx.lineTo(128 + Math.cos(a) * 19, 80 + Math.sin(a) * 19);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNoticeBoardTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(14, 14, 484, 228);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('SCHOOL NOTICE BOARD', 256, 48);
  const notes = [
    { x: 34, y: 74, col: '#fef9c3', t: 'Annual Sports\nDay: Friday' },
    { x: 186, y: 74, col: '#dbeafe', t: 'Science Expo\n2nd Floor Labs' },
    { x: 338, y: 74, col: '#fce7f3', t: 'Music Band\nAuditions 3PM' }
  ];
  for (const n of notes) {
    ctx.fillStyle = n.col;
    ctx.fillRect(n.x, n.y, 138, 136);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'left';
    n.t.split('\n').forEach((line, idx) => ctx.fillText(line, n.x + 12, n.y + 44 + idx * 28));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTerracottaBumpTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#444444';
  ctx.fillRect(0, 0, 256, 256);
  const bh = 24, bw = 64;
  for (let r = 0; r < 12; r++) {
    const off = (r % 2) * (bw / 2);
    for (let col = -1; col < 5; col++) {
      const v = 165 + ((r * 13 + col * 19) % 45);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(col * bw + off + 3, r * bh + 3, bw - 5, bh - 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createDadoWallTextures() {
  // Lower ~1.25m glossy ceramic school dado tiles (cream/sage) + border strip + matte off-white upper plaster
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rC = makeCanvas(256, 256);
  const rCtx = rC.getContext('2d');

  // Upper matte off-white plaster (top 68%)
  ctx.fillStyle = '#eef1f5';
  ctx.fillRect(0, 0, 256, 174);
  rCtx.fillStyle = '#dadada'; // ~0.85 roughness
  rCtx.fillRect(0, 0, 256, 174);

  // Contrasting border strip
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 174, 256, 7);
  rCtx.fillStyle = '#666666';
  rCtx.fillRect(0, 174, 256, 7);

  // Lower glossy ceramic dado tiles (bottom 30%)
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 181, 256, 75);
  rCtx.fillStyle = '#2e2e2e'; // ~0.18 glossy roughness
  rCtx.fillRect(0, 181, 256, 75);

  const tw = 32, th = 25;
  for (let y = 181; y < 256; y += th) {
    for (let x = 0; x < 256; x += tw) {
      ctx.fillStyle = '#dde5e1';
      ctx.fillRect(x + 2, y + 2, tw - 3, th - 3);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rC);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, roughnessMap };
}

export function createMaterialLibrary() {
  const plaster = makePlasterPBR([232, 236, 242]);
  const pillarPlaster = makePlasterPBR([238, 241, 245]);
  const polishedTile = makePolishedTilePBR();
  const paver = makeConcretePaverPBR();
  const brick = makeBrickPBR();
  const dado = createDadoWallTextures();
  const graniteTex = createGraniteTexture();
  const dropCeilingTex = createDropCeilingTexture();
  const darkWood = makeWoodPBR([142, 92, 48], [92, 54, 24]);
  const lightWood = makeWoodPBR([196, 150, 96], [148, 104, 58]);
  const metal = makeBrushedMetalPBR();
  const asphalt = makeAsphaltPBR();
  const grass = makeGrassPBR();

  // Normal map for ceramic dado tile grout lines & border strip
  const dSize = 256;
  const dH = new Float32Array(dSize * dSize);
  for (let y = 0; y < dSize; y++) {
    for (let x = 0; x < dSize; x++) {
      if (y < 174) dH[y * dSize + x] = 0.55;
      else if (y < 181) dH[y * dSize + x] = 0.85;
      else {
        const gx = x % 32;
        const gy = (y - 181) % 25;
        dH[y * dSize + x] = (gx < 2 || gy < 2) ? 0.15 : 0.9;
      }
    }
  }
  const dadoNormal = heightToNormalTex(dH, dSize, 2.2, 1, 1);
  dadoNormal.wrapT = THREE.ClampToEdgeWrapping;

  const breezewayFloor = new THREE.MeshPhysicalMaterial({
    map: polishedTile.map,
    normalMap: polishedTile.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: polishedTile.roughnessMap,
    roughness: 1.0,
    metalness: 0.06,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.25
  });

  const courtyardFloor = new THREE.MeshStandardMaterial({
    map: paver.map,
    normalMap: paver.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: paver.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
    envMapIntensity: 0.85
  });

  return {
    whiteConcrete: new THREE.MeshStandardMaterial({
      map: plaster.map,
      normalMap: plaster.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: plaster.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.85
    }),
    corridorDado: new THREE.MeshStandardMaterial({
      map: dado.map,
      roughnessMap: dado.roughnessMap,
      normalMap: dadoNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 1.0,
      metalness: 0.05,
      envMapIntensity: 1.05
    }),
    whitePillar: new THREE.MeshStandardMaterial({
      map: pillarPlaster.map,
      normalMap: pillarPlaster.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: pillarPlaster.roughnessMap,
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.9
    }),
    terracotta: new THREE.MeshStandardMaterial({
      map: brick.map,
      normalMap: brick.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: brick.roughnessMap,
      roughness: 1.0,
      metalness: 0.03,
      envMapIntensity: 0.8
    }),
    terracottaSolid: new THREE.MeshStandardMaterial({
      map: brick.map,
      normalMap: brick.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: brick.roughnessMap,
      color: 0xd99b94,
      roughness: 0.95,
      metalness: 0.02
    }),
    granite: new THREE.MeshPhysicalMaterial({
      map: graniteTex,
      normalMap: polishedTile.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.5,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.2
    }),
    courtyardFloor,
    courtyardTile: courtyardFloor,
    breezewayFloor,
    breezewayTile: breezewayFloor,
    interiorFloor: new THREE.MeshPhysicalMaterial({
      map: polishedTile.map,
      normalMap: polishedTile.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: polishedTile.roughnessMap,
      color: 0xedf2f7,
      roughness: 1.0,
      metalness: 0.04,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.15
    }),
    stairStep: new THREE.MeshStandardMaterial({
      map: paver.map,
      normalMap: paver.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0x9ca3af,
      roughness: 0.78,
      metalness: 0.05
    }),
    darkGreyMetal: new THREE.MeshStandardMaterial({
      color: 0x333942,
      normalMap: metal.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: metal.roughnessMap,
      roughness: 1.0,
      metalness: 0.78,
      envMapIntensity: 1.3
    }),
    steelPipe: new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      normalMap: metal.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughnessMap: metal.roughnessMap,
      roughness: 0.85,
      metalness: 0.88,
      envMapIntensity: 1.4
    }),
    blueGlass: new THREE.MeshPhysicalMaterial({
      color: 0x1e3a5f,
      roughness: 0.07,
      metalness: 0.12,
      reflectivity: 0.92,
      ior: 1.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.55,
      transparent: true,
      opacity: 0.62
    }),
    clearGlass: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.05,
      metalness: 0.05,
      reflectivity: 0.9,
      ior: 1.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.34
    }),
    greenCanopy: new THREE.MeshPhysicalMaterial({
      map: createRibbedCanopyTexture(),
      color: 0x4ade80,
      roughness: 0.18,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.25,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false
    }),
    tricolor: new THREE.MeshStandardMaterial({ map: createTricolorTexture(), side: THREE.DoubleSide, roughness: 0.78 }),
    noticeBoard: new THREE.MeshStandardMaterial({ map: createNoticeBoardTexture(), roughness: 0.55 }),
    greenMetal: new THREE.MeshStandardMaterial({
      color: 0x15803d,
      normalMap: metal.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: metal.roughnessMap,
      roughness: 0.95,
      metalness: 0.68,
      envMapIntensity: 1.25
    }),
    woodDoor: new THREE.MeshStandardMaterial({
      map: darkWood.map,
      normalMap: darkWood.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: darkWood.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.95
    }),
    woodStage: new THREE.MeshStandardMaterial({
      map: darkWood.map,
      normalMap: darkWood.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: darkWood.roughnessMap,
      color: 0xc2935b,
      roughness: 0.9,
      metalness: 0.05
    }),
    deskWood: new THREE.MeshStandardMaterial({
      map: lightWood.map,
      normalMap: lightWood.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: lightWood.roughnessMap,
      roughness: 0.92,
      metalness: 0.03,
      envMapIntensity: 1.0
    }),
    deskFrame: new THREE.MeshStandardMaterial({
      color: 0x334155,
      normalMap: metal.normalMap,
      roughnessMap: metal.roughnessMap,
      roughness: 0.95,
      metalness: 0.65,
      envMapIntensity: 1.15
    }),
    redChair: new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      normalMap: plaster.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughness: 0.42,
      clearcoat: 0.3,
      clearcoatRoughness: 0.35
    }),
    blackLeather: new THREE.MeshStandardMaterial({
      color: 0x18181b,
      normalMap: plaster.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.48,
      metalness: 0.05
    }),
    blackCurtain: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.95, side: THREE.DoubleSide }),
    marbleTrim: new THREE.MeshPhysicalMaterial({
      map: polishedTile.map,
      normalMap: polishedTile.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      color: 0xb8c4d0,
      roughness: 0.28,
      clearcoat: 0.4,
      envMapIntensity: 1.1
    }),
    dropCeiling: new THREE.MeshStandardMaterial({
      map: dropCeilingTex,
      normalMap: plaster.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.82
    }),
    smartBoard: new THREE.MeshPhysicalMaterial({
      map: createSmartBoardTexture(),
      roughness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.15
    }),
    menuBoard: new THREE.MeshStandardMaterial({ map: createMenuBoardTexture(), roughness: 0.38 }),
    houseBoard: new THREE.MeshStandardMaterial({ map: createHouseBoardsTexture(), roughness: 0.42 }),
    emblem: new THREE.MeshStandardMaterial({ map: createEmblemTexture(), transparent: true, roughness: 0.32, metalness: 0.25 }),
    signboard: new THREE.MeshStandardMaterial({ map: createSignboardTexture(), roughness: 0.35, clearcoat: 0.3 }),
    busYellow: new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      roughness: 0.28,
      metalness: 0.22,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.25
    }),
    foliageGreen: new THREE.MeshStandardMaterial({
      map: grass.map,
      normalMap: grass.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.88
    }),
    potTerracotta: new THREE.MeshStandardMaterial({
      map: brick.map,
      normalMap: plaster.normalMap,
      color: 0xc26520,
      roughness: 0.86
    }),
    asphalt: new THREE.MeshStandardMaterial({
      map: asphalt.map,
      normalMap: asphalt.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.92
    }),
    sidewalk: new THREE.MeshStandardMaterial({
      map: paver.map,
      normalMap: paver.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      color: 0x9ca3af,
      roughness: 0.88
    }),
    acWhite: new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.35, clearcoat: 0.35 }),
    cctvBlack: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.32, metalness: 0.55 }),
    cctvWhite: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38 }),
    binGreen: new THREE.MeshPhysicalMaterial({ color: 0x16a34a, roughness: 0.38, clearcoat: 0.3 }),
    binBlue: new THREE.MeshPhysicalMaterial({ color: 0x2563eb, roughness: 0.38, clearcoat: 0.3 }),
    porcelain: new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.14,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25
    }),
    screenGlow: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
      roughness: 0.2
    })
  };
}
