import * as THREE from 'three';
import { CAMPUS_ROOMS as ROOMS } from '../world/campusData.js';

export const EMOTE_LIST = [
  { id: 'emote_dance', label: '💃 Dance', key: '1' },
  { id: 'emote_wave', label: '👋 Wave', key: '2' },
  { id: 'emote_clap', label: '👏 Clap', key: '3' },
  { id: 'emote_salute', label: '🫡 Salute', key: '4' },
  { id: 'emote_victory', label: '🏆 Victory', key: '5' },
  { id: 'emote_sit', label: '🧘 Sit', key: '6' }
];

const FOOD_MENU = [
  { id: 'samosa', name: 'Crispy Samosa', icon: '🥟', desc: '+40% Sprint Speed for 20s', speedMult: 1.4, jumpMult: 1.0 },
  { id: 'maggi', name: 'Masala Maggi', icon: '🍜', desc: '+35% Sprint & +30% Jump for 20s', speedMult: 1.35, jumpMult: 1.3 },
  { id: 'coffee', name: 'Cold Coffee', icon: '🧋', desc: '+50% Jump Boost for 20s', speedMult: 1.0, jumpMult: 1.5 },
  { id: 'mango', name: 'Mango Juice', icon: '🥭', desc: '+35% Sprint Speed for 20s', speedMult: 1.35, jumpMult: 1.0 }
];

function roomCenter(room) {
  const b = room.bounds || room;
  return {
    x: (b.x1 + b.x2) * 0.5,
    y: (room.floor || 0) * 4.2,
    z: (b.z1 + b.z2) * 0.5
  };
}

export class SandboxActivities {
  constructor(scene, physics, audio, particlePool, mpClient, onOpenModal, onCloseModal) {
    this.scene = scene;
    this.physics = physics;
    this.audio = audio;
    this.particlePool = particlePool;
    this.mpClient = mpClient;
    this.onOpenModal = onOpenModal;
    this.onCloseModal = onCloseModal;

    this.djMode = false;
    this.activeEmote = null;
    this.buffTimer = 0;
    this.speedBuff = 1.0;
    this.jumpBuff = 1.0;
    this.buffLabel = '';

    this.collectedMedallions = new Set();
    this.hasCrown = false;

    this._planes = [];
    this._droneAngle = 0;
    this._droneBoost = 0;
    this._paTimer = 0;

    this.root = new THREE.Group();
    scene.add(this.root);

    this._setupAuditoriumDj();
    this._setupPrincipalPa();
    this._setupLabExperiments();
    this._setupArtCanvas();
    this._setupCafeteriaFood();
    this._setupMedallions();
    this._setupPaperPlanes();
  }

  _setupAuditoriumDj() {
    const aud = ROOMS.find((r) => r.category === 'auditorium');
    if (!aud) return;
    const b = aud.bounds || aud;
    const c = roomCenter(aud);
    const sx = b.x1 + 4.2;
    const sy = c.y + 0.45;
    const sz = c.z;
    this._audBounds = b;
    this._audStagePos = new THREE.Vector3(sx, sy + 1.2, sz);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.6 });
    const neonMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0xec4899, emissiveIntensity: 0.9 });
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 1.8), deckMat);
    consoleBox.position.set(sx + 0.6, sy + 0.5, sz);
    const platter = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 1.5), neonMat);
    platter.position.set(sx + 0.6, sy + 1.04, sz);
    this.root.add(consoleBox, platter);

    // 2 DJ Party Lights + Translucent Sweeping Cones
    this._djLights = [];
    this._djCones = [];
    for (const [lz, col] of [[sz - 3.5, 0xec4899], [sz + 3.5, 0x38bdf8]]) {
      const pt = new THREE.PointLight(col, 0, 18, 1.5);
      pt.position.set(c.x, c.y + 3.6, lz);
      this.root.add(pt);
      this._djLights.push(pt);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 4.4, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      cone.position.set(c.x, c.y + 2.0, lz);
      cone.visible = false;
      this.root.add(cone);
      this._djCones.push(cone);
    }

    this.physics.addInteractable({
      id: 'AUD-DJ-CONSOLE',
      x: sx + 0.8, y: sy, z: sz,
      radius: 2.8,
      label: 'Toggle Annual Day / DJ Party Mode',
      onInteract: () => {
        this.mpClient?.sendDjMode(!this.djMode);
        this.setDjMode(!this.djMode);
      }
    });
  }

  setDjMode(on) {
    this.djMode = Boolean(on);
    for (const c of this._djCones) c.visible = this.djMode;
    for (const l of this._djLights) l.intensity = this.djMode ? 4.5 : 0;
    if (this.djMode && this._audStagePos) {
      this.particlePool?.burstConfetti(this._audStagePos);
    }
  }

  _setupPrincipalPa() {
    const pRoom = ROOMS.find((r) => r.id === 'PRINCIPAL' || /principal/i.test(r.name)) || ROOMS.find((r) => r.category === 'admin');
    if (!pRoom) return;
    const c = roomCenter(pRoom);
    const micBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.14, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.25 })
    );
    micBase.position.set(c.x + 0.4, c.y + 0.95, c.z - 0.3);
    this.root.add(micBase);

    this.physics.addInteractable({
      id: 'PRINCIPAL-PA-MIC',
      x: c.x + 0.4, y: c.y, z: c.z - 0.3,
      radius: 2.8,
      label: 'School PA Announcement Mic',
      onInteract: () => this._openPaModal()
    });
  }

  _openPaModal() {
    const presets = [
      'Attention students: Morning Assembly begins in 5 minutes!',
      'Recess bell! Enjoy Samosas & Cold Coffee at the Cafeteria.',
      'Annual Day DJ Party is starting in the Top-Floor Auditorium!',
      'School buses are ready at the West Bay. Drive safe!'
    ];
    const presetBtns = presets
      .map((p, idx) => `<button type="button" class="pa-preset-btn" data-idx="${idx}" style="display:block;width:100%;text-align:left;padding:8px 10px;margin:5px 0;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;cursor:pointer;">📢 ${p}</button>`)
      .join('');

    this.onOpenModal({
      tag: "PRINCIPAL'S OFFICE • CAMPUS PA",
      title: 'Broadcast Live School Announcement',
      body: `<div>${presetBtns}</div><div style="display:flex;gap:8px;margin-top:10px;"><input id="pa-custom-input" type="text" maxlength="110" placeholder="Type custom announcement..." style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;"/><button id="pa-send-btn" style="padding:8px 14px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">Broadcast</button></div>`
    });

    setTimeout(() => {
      document.querySelectorAll('.pa-preset-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const msg = presets[Number(btn.dataset.idx)];
          if (msg) {
            this.mpClient?.sendPaAnnounce(msg);
            this.onCloseModal?.();
          }
        });
      });
      const sendBtn = document.getElementById('pa-send-btn');
      const inp = document.getElementById('pa-custom-input');
      sendBtn?.addEventListener('click', () => {
        const val = inp?.value.trim();
        if (val) {
          this.mpClient?.sendPaAnnounce(val);
          this.onCloseModal?.();
        }
      });
    }, 30);
  }

  showPaAnnouncement(speaker, text) {
    this.audio?.playPaChime();
    const banner = document.getElementById('pa-banner');
    const txtEl = document.getElementById('pa-banner-text');
    if (banner && txtEl) {
      txtEl.textContent = `📢 ${speaker || 'Principal'}: ${text}`;
      banner.classList.remove('hidden');
      this._paTimer = 6.5;
    }
    if (!this.audio?._muted && typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1.0;
        u.pitch = 1.0;
        window.speechSynthesis.speak(u);
      } catch {}
    }
  }

  _setupLabExperiments() {
    // Chemistry Lab Bubbling Volcano
    const chem = ROOMS.find((r) => r.labType === 'chemistry' || /chemistry/i.test(r.name));
    if (chem) {
      const c = roomCenter(chem);
      this._chemPos = new THREE.Vector3(c.x, c.y + 1.05, c.z);
      const volcano = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.5, 10),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
      );
      volcano.position.set(c.x, c.y + 1.15, c.z);
      this.root.add(volcano);

      this.physics.addInteractable({
        id: 'CHEM-VOLCANO',
        x: c.x, y: c.y, z: c.z,
        radius: 2.8,
        label: 'Trigger Chemistry Volcano Experiment',
        onInteract: () => {
          this.audio?.playFizz();
          this.particlePool?.burstChemSmoke(this._chemPos);
        }
      });
    }

    // Future Skill Lab Flying Quadcopter Drone
    const fs = ROOMS.find((r) => r.labType === 'futureskill' || /future skill/i.test(r.name));
    if (fs) {
      const c = roomCenter(fs);
      this._droneOrigin = new THREE.Vector3(c.x, c.y + 1.9, c.z);
      this._drone = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.08, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.5, roughness: 0.3 })
      );
      this._drone.add(body);
      this._rotors = [];
      for (const [rx, rz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.015, 0.03),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        blade.position.set(rx, 0.06, rz);
        this._drone.add(blade);
        this._rotors.push(blade);
      }
      this._drone.position.copy(this._droneOrigin);
      this.root.add(this._drone);

      this.physics.addInteractable({
        id: 'FUTURESKILL-DRONE',
        x: c.x, y: c.y, z: c.z,
        radius: 3.0,
        label: 'Boost Future Skill Quadcopter Drone',
        onInteract: () => {
          this._droneBoost = 4.0;
          this.audio?.playBubble();
        }
      });
    }
  }

  _setupArtCanvas() {
    const art = ROOMS.find((r) => r.category === 'art' || /art/i.test(r.name));
    if (!art) return;
    const c = roomCenter(art);

    this._artCanvas = document.createElement('canvas');
    this._artCanvas.width = 512;
    this._artCanvas.height = 320;
    this._artCtx = this._artCanvas.getContext('2d');
    this._artCtx.fillStyle = '#fffbeb';
    this._artCtx.fillRect(0, 0, 512, 320);
    this._artTex = new THREE.CanvasTexture(this._artCanvas);
    this._artTex.colorSpace = THREE.SRGBColorSpace;

    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.38),
      new THREE.MeshBasicMaterial({ map: this._artTex, side: THREE.DoubleSide })
    );
    board.position.set(c.x, c.y + 1.55, c.z);
    this.root.add(board);

    this.physics.addInteractable({
      id: 'ART-ROOM-CANVAS',
      x: c.x, y: c.y, z: c.z,
      radius: 3.0,
      label: 'Paint on Shared Art Canvas',
      onInteract: () => this._openArtModal()
    });
  }

  applyArtStrokes(strokes) {
    if (!Array.isArray(strokes) || !this._artCtx) return;
    for (const st of strokes) this.drawArtStroke(st, false);
    if (this._artTex) this._artTex.needsUpdate = true;
  }

  drawArtStroke(st, needsUpload = true) {
    if (!st || !this._artCtx) return;
    if (st.clear) {
      this._artCtx.fillStyle = '#fffbeb';
      this._artCtx.fillRect(0, 0, 512, 320);
    } else {
      this._artCtx.strokeStyle = st.color || '#ef4444';
      this._artCtx.lineWidth = st.size || 5;
      this._artCtx.lineCap = 'round';
      this._artCtx.beginPath();
      this._artCtx.moveTo(st.x1, st.y1);
      this._artCtx.lineTo(st.x2, st.y2);
      this._artCtx.stroke();
    }
    if (needsUpload && this._artTex) this._artTex.needsUpdate = true;
  }

  _openArtModal() {
    const colors = ['#ef4444', '#2563eb', '#16a34a', '#eab308', '#a855f7', '#0f172a'];
    const swatches = colors
      .map((col, idx) => `<button class="art-col-btn" data-col="${col}" style="width:28px;height:28px;border-radius:50%;border:2px solid ${idx === 0 ? '#fff' : '#334155'};background:${col};cursor:pointer;"></button>`)
      .join('');

    this.onOpenModal({
      tag: 'ART & CRAFTS STUDIO • MULTIPLAYER',
      title: 'Shared School Drawing Canvas',
      body: `<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">${swatches}<button id="art-clear-btn" style="margin-left:auto;padding:5px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;cursor:pointer;">Clear</button></div><canvas id="art-draw-pad" width="512" height="320" style="width:100%;max-width:460px;height:auto;border-radius:10px;border:2px solid #475569;touch-action:none;background:#fffbeb;cursor:crosshair;"></canvas>`
    });

    setTimeout(() => {
      const pad = document.getElementById('art-draw-pad');
      if (!pad) return;
      const pctx = pad.getContext('2d');
      pctx.drawImage(this._artCanvas, 0, 0);

      let brushColor = '#ef4444';
      let drawing = false;
      let lx = 0, ly = 0;

      document.querySelectorAll('.art-col-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          brushColor = btn.dataset.col;
          document.querySelectorAll('.art-col-btn').forEach((b) => (b.style.borderColor = '#334155'));
          btn.style.borderColor = '#ffffff';
        });
      });

      document.getElementById('art-clear-btn')?.addEventListener('click', () => {
        const st = { clear: true };
        this.drawArtStroke(st, true);
        pctx.drawImage(this._artCanvas, 0, 0);
        this.mpClient?.sendArtDraw(st);
      });

      const getXY = (e) => {
        const r = pad.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        return [
          ((pt.clientX - r.left) / r.width) * 512,
          ((pt.clientY - r.top) / r.height) * 320
        ];
      };

      const start = (e) => {
        e.preventDefault();
        drawing = true;
        [lx, ly] = getXY(e);
      };
      const move = (e) => {
        if (!drawing) return;
        e.preventDefault();
        const [nx, ny] = getXY(e);
        const st = { x1: lx, y1: ly, x2: nx, y2: ny, color: brushColor, size: 6 };
        this.drawArtStroke(st, true);
        pctx.drawImage(this._artCanvas, 0, 0);
        this.mpClient?.sendArtDraw(st);
        lx = nx;
        ly = ny;
      };
      const end = () => { drawing = false; };

      pad.addEventListener('mousedown', start);
      pad.addEventListener('mousemove', move);
      window.addEventListener('mouseup', end, { once: true });
      pad.addEventListener('touchstart', start, { passive: false });
      pad.addEventListener('touchmove', move, { passive: false });
      pad.addEventListener('touchend', end);
    }, 30);
  }

  _setupCafeteriaFood() {
    const caf = ROOMS.find((r) => r.category === 'cafeteria');
    if (!caf) return;
    const c = roomCenter(caf);
    this.physics.addInteractable({
      id: 'CAFETERIA-POWERUPS',
      x: c.x + 1.2, y: c.y, z: c.z,
      radius: 3.2,
      label: 'Order Cafeteria Snacks (Speed/Jump Buff!)',
      onInteract: () => this._openCafeteriaModal()
    });
  }

  _openCafeteriaModal() {
    const cards = FOOD_MENU.map(
      (f, idx) => `<button type="button" class="food-buy-btn" data-idx="${idx}" style="display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px;margin:6px 0;border-radius:10px;border:1px solid #334155;background:#1e293b;color:#f8fafc;cursor:pointer;"><span style="font-size:24px;">${f.icon}</span><div><b>${f.name}</b><br/><small style="color:#94a3b8;">${f.desc}</small></div></button>`
    ).join('');

    this.onOpenModal({
      tag: 'SHIV VANI CAFETERIA • POWER-UPS',
      title: 'Order Fresh Snacks & Drinks',
      body: `<div>${cards}</div>`
    });

    setTimeout(() => {
      document.querySelectorAll('.food-buy-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = FOOD_MENU[Number(btn.dataset.idx)];
          if (item) {
            this.buffTimer = 20;
            this.speedBuff = item.speedMult;
            this.jumpBuff = item.jumpMult;
            this.buffLabel = `${item.icon} ${item.name}`;
            this.audio?.playCrunchSip();
            this.onCloseModal?.();
          }
        });
      });
    }, 30);
  }

  _setupMedallions() {
    const lib = ROOMS.find((r) => /senior library/i.test(r.name)) || ROOMS.find((r) => r.category === 'library');
    const chem = ROOMS.find((r) => r.labType === 'chemistry');
    const aud = ROOMS.find((r) => r.category === 'auditorium');

    const spots = [
      { id: 'med_lib', label: 'Senior Library', pos: lib ? roomCenter(lib) : { x: -23, y: 4.2, z: -20 }, zone: 'school' },
      { id: 'med_roof', label: 'Rooftop Terrace', pos: { x: 8, y: 16.8, z: -20 }, zone: 'school' },
      { id: 'med_chem', label: 'Chemistry Lab', pos: chem ? { x: (chem.bounds || chem).x1 + 2, y: chem.floor * 4.2, z: (chem.bounds || chem).z1 + 2 } : { x: 23, y: 8.4, z: -18 }, zone: 'school' },
      { id: 'med_aud', label: 'Auditorium Backstage', pos: aud ? { x: (aud.bounds || aud).x1 + 2.2, y: aud.floor * 4.2, z: (aud.bounds || aud).z1 + 2.5 } : { x: -16, y: 12.6, z: 15 }, zone: 'school' },
      { id: 'med_vault', label: 'Underground 1981 Vault', pos: { x: 0, y: -4.5, z: -24 }, zone: 'underground' }
    ];

    const medGeo = new THREE.OctahedronGeometry(0.28, 0);
    const medMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      metalness: 0.85,
      roughness: 0.2
    });

    this._medallions = spots.map((s) => {
      const mesh = new THREE.Mesh(medGeo, medMat);
      mesh.position.set(s.pos.x, s.pos.y + 1.15, s.pos.z);
      this.root.add(mesh);
      return { ...s, mesh };
    });
  }

  _setupPaperPlanes() {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array([
      0, 0, 0.35,   -0.22, 0.04, -0.25,   0, 0.02, -0.2,
      0, 0, 0.35,    0, 0.02, -0.2,       0.22, 0.04, -0.25,
      0, 0, 0.35,    0, -0.09, -0.18,     0, 0.02, -0.2
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    this._planeGeo = geo;
    this._planeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, side: THREE.DoubleSide });
  }

  launchPaperPlane(playerPos, yaw, pitch = 0) {
    if (this._planes.length >= 6) {
      const oldest = this._planes.shift();
      this.root.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(this._planeGeo, this._planeMat);
    mesh.position.set(playerPos.x, playerPos.y + 1.35, playerPos.z);
    const dir = new THREE.Vector3(-Math.sin(yaw), Math.max(-0.15, Math.sin(pitch) + 0.08), -Math.cos(yaw)).normalize();
    mesh.rotation.y = yaw + Math.PI;
    this.root.add(mesh);
    this._planes.push({ mesh, vel: dir.multiplyScalar(9.5), life: 6.5 });
    this.audio?.playSwitchClick();
  }

  selectEmote(emoteId) {
    this.activeEmote = this.activeEmote === emoteId ? null : emoteId;
  }

  tick(dt, timeSec, playerPos, localZone, playerChar) {
    // 1. PA banner timer
    if (this._paTimer > 0) {
      this._paTimer -= dt;
      if (this._paTimer <= 0) {
        document.getElementById('pa-banner')?.classList.add('hidden');
      }
    }

    // 2. Cafeteria buff timer
    if (this.buffTimer > 0) {
      this.buffTimer -= dt;
      if (this.buffTimer <= 0) {
        this.speedBuff = 1.0;
        this.jumpBuff = 1.0;
        this.buffLabel = '';
      }
    }

    // 3. Auditorium DJ Party beams & beat
    if (this.djMode) {
      this._djCones.forEach((cone, idx) => {
        cone.rotation.z = Math.sin(timeSec * 2.8 + idx * 1.5) * 0.6;
        cone.rotation.x = Math.cos(timeSec * 2.1 + idx) * 0.45;
      });
      const inAud = this._audBounds &&
        playerPos.y > 11.5 &&
        playerPos.x >= this._audBounds.x1 && playerPos.x <= this._audBounds.x2 &&
        playerPos.z >= this._audBounds.z1 && playerPos.z <= this._audBounds.z2;
      this.audio?.updateDjBeat(true, Boolean(inAud), dt);
    }

    // 4. Future Skill Lab Drone
    if (this._drone) {
      if (this._droneBoost > 0) this._droneBoost -= dt;
      const spd = this._droneBoost > 0 ? 3.2 : 1.4;
      this._droneAngle += dt * spd;
      this._drone.position.set(
        this._droneOrigin.x + Math.sin(this._droneAngle) * 1.6,
        this._droneOrigin.y + Math.sin(this._droneAngle * 2) * 0.25,
        this._droneOrigin.z + Math.cos(this._droneAngle * 0.8) * 1.2
      );
      this._drone.rotation.y = -this._droneAngle;
      for (const r of this._rotors) r.rotation.y += dt * 28;
    }

    // 5. Paper Airplanes
    for (let i = this._planes.length - 1; i >= 0; i--) {
      const p = this._planes[i];
      p.life -= dt;
      p.vel.y -= 0.9 * dt; // gentle glide descent
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.z = Math.sin(timeSec * 4 + i) * 0.14;
      if (p.life <= 0 || p.mesh.position.y < 0.08) {
        this.root.remove(p.mesh);
        this._planes.splice(i, 1);
      }
    }

    // 6. 1981 Medallions pickup & Crown unlock
    for (const m of this._medallions) {
      const visibleHere = !this.collectedMedallions.has(m.id) && m.zone === localZone;
      m.mesh.visible = visibleHere;
      if (!visibleHere) continue;
      m.mesh.rotation.y = timeSec * 2.2;
      m.mesh.position.y = m.pos.y + 1.15 + Math.sin(timeSec * 3) * 0.12;
      if (Math.hypot(playerPos.x - m.pos.x, playerPos.z - m.pos.z) < 1.8 && Math.abs(playerPos.y - m.pos.y) < 2.2) {
        this.collectedMedallions.add(m.id);
        m.mesh.visible = false;
        this.audio?.playHoopScore();
        if (this.collectedMedallions.size >= 5 && !this.hasCrown) {
          this.hasCrown = true;
          playerChar?.setCrown(true);
          this.particlePool?.burstConfetti(new THREE.Vector3(playerPos.x, playerPos.y + 1.5, playerPos.z));
          this.showPaAnnouncement('1981 LEGACY QUEST', 'You found all 5 Medallions & unlocked the Golden Crown!');
        } else {
          this.showPaAnnouncement('MEDALLION FOUND', `${m.label} (${this.collectedMedallions.size}/5)`);
        }
      }
    }
  }
}
