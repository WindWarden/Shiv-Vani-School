import { CAMPUS_ROOMS, FLOOR_HEIGHT, FLOOR_NAMES, getRoomSpawnPoint } from '../world/campusData.js';

const HOUSE_BADGE_COLORS = {
  aravali: '#dc2626', nilgiri: '#16a34a', shivalik: '#2563eb', vindhyachal: '#eab308'
};

export class CampusHUD {
  constructor(onTeleport) {
    this.onTeleport = onTeleport;
    this.floorEl = document.getElementById('hud-floor');
    this.zoneEl = document.getElementById('hud-zone');
    this.metaEl = document.getElementById('hud-room-meta');
    this.camModeEl = document.getElementById('hud-cam-mode');
    this.fpsEl = document.getElementById('hud-fps');
    this.promptEl = document.getElementById('interact-prompt');
    this.promptLabelEl = document.getElementById('interact-label');
    this.promptKeyEl = document.getElementById('interact-key');
    this.playersEl = document.getElementById('hud-players');

    this.minimapPanel = document.getElementById('minimap-panel');
    this.minimapOpenBtn = document.getElementById('minimap-open-btn');
    this.minimapTitle = document.getElementById('minimap-title');
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.mctx = this.minimapCanvas.getContext('2d');

    this.modal = document.getElementById('interaction-modal');
    this.modalTag = document.getElementById('modal-tag');
    this.modalTitle = document.getElementById('modal-title');
    this.modalBody = document.getElementById('modal-body');
    this.modalActions = document.getElementById('modal-actions');

    this.dirModal = document.getElementById('directory-modal');
    this.dirSearch = document.getElementById('dir-search');
    this.dirList = document.getElementById('dir-list');
    this.dirFloorFilter = 'all';

    this.chatPanel = document.getElementById('chat-panel');
    this.chatMessages = document.getElementById('chat-messages');
    this.chatInput = document.getElementById('chat-input');
    this.chatPreviewStack = document.getElementById('chat-preview-stack');
    this.chatUnreadDot = document.getElementById('chat-unread-dot');
    this._chatOpen = false;
    this._lastSentAt = 0;

    this.bindUI();
    this.renderDirectory();
  }

  bindUI() {
    document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('dir-close').addEventListener('click', () => this.toggleDirectory(false));
    document.getElementById('chat-close').addEventListener('click', () => this.toggleChat(false));
    document.getElementById('minimap-minimize-btn').addEventListener('click', () => this.toggleMinimap(false));
    this.minimapOpenBtn.addEventListener('click', () => this.toggleMinimap(true));

    // Prevent touch/pointer events inside chat from triggering canvas drag or closing mobile keyboard
    for (const evt of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'mousedown']) {
      this.chatPanel.addEventListener(evt, (e) => e.stopPropagation());
    }

    const sendBtn = document.getElementById('chat-send');
    sendBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); // Prevent input blur before sending on mobile!
      e.stopPropagation();
      this._sendChat();
    });
    sendBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (Date.now() - this._lastSentAt > 150) this._sendChat();
    });

    this.chatInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        this._sendChat();
      }
    });

    this.dirSearch.addEventListener('input', () => this.renderDirectory());
    document.querySelectorAll('.dir-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.dir-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.dirFloorFilter = btn.dataset.floor;
        this.renderDirectory();
      });
    });
  }

  _sendChat() {
    const text = this.chatInput.value.trim();
    if (!text) return;
    this._lastSentAt = Date.now();
    this.chatInput.value = '';
    if (this._chatSendFn) this._chatSendFn(text);
  }

  addChatMsg(msg) {
    const div = document.createElement('div');
    div.className = `chat-msg${msg.system ? ' system' : ''}`;
    if (msg.system) {
      div.textContent = msg.text;
    } else {
      const col = HOUSE_BADGE_COLORS[msg.house] || '#94a3b8';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'chat-name';
      nameSpan.style.color = col;
      nameSpan.textContent = msg.name;
      div.appendChild(nameSpan);
      div.appendChild(document.createTextNode(`: ${msg.text}`));

      // Floating preview below top-left Chat icon when chat is closed
      if (!this._chatOpen && this.chatPreviewStack) {
        this.chatUnreadDot?.classList.remove('hidden');
        const pill = document.createElement('div');
        pill.className = 'chat-preview-pill';
        const pName = document.createElement('b');
        pName.style.color = col;
        pName.textContent = msg.name;
        pill.appendChild(pName);
        pill.appendChild(document.createTextNode(`: ${msg.text}`));
        this.chatPreviewStack.appendChild(pill);
        while (this.chatPreviewStack.children.length > 3) {
          this.chatPreviewStack.removeChild(this.chatPreviewStack.firstChild);
        }
        setTimeout(() => {
          pill.style.opacity = '0';
          setTimeout(() => pill.remove(), 400);
        }, 5000);
      }
    }
    this.chatMessages.appendChild(div);
    this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    while (this.chatMessages.children.length > 80) {
      this.chatMessages.removeChild(this.chatMessages.firstChild);
    }
  }

  toggleChat(force) {
    const show = force !== undefined ? force : !this._chatOpen;
    this._chatOpen = show;
    this.chatPanel.classList.toggle('hidden', !show);
    if (show) {
      this.chatUnreadDot?.classList.add('hidden');
      if (this.chatPreviewStack) this.chatPreviewStack.innerHTML = '';
      document.exitPointerLock?.();
      setTimeout(() => this.chatInput.focus(), 30);
    }
  }

  isChatOpen() { return this._chatOpen; }

  setPlayerCount(n) {
    if (this.playersEl) this.playersEl.textContent = `${n} Online`;
  }

  isModalOpen() {
    return !this.modal.classList.contains('hidden') || !this.dirModal.classList.contains('hidden') || this._chatOpen;
  }

  showModal({ tag, title, body }) {
    this.modalTag.textContent = tag || 'INFO';
    this.modalTitle.textContent = title || '';
    this.modalBody.innerHTML = body || '';
    this.modalActions.innerHTML = '';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'action-btn';
    closeBtn.textContent = 'Continue Exploring';
    closeBtn.onclick = () => this.closeModal();
    this.modalActions.appendChild(closeBtn);
    this.modal.classList.remove('hidden');
    document.exitPointerLock?.();
  }

  closeModal() { this.modal.classList.add('hidden'); }

  toggleDirectory(forceState) {
    const show = forceState !== undefined ? forceState : this.dirModal.classList.contains('hidden');
    this.dirModal.classList.toggle('hidden', !show);
    if (show) document.exitPointerLock?.();
  }

  toggleMinimap(forceState) {
    const show = forceState !== undefined ? forceState : this.minimapPanel.classList.contains('hidden');
    this.minimapPanel.classList.toggle('hidden', !show);
    this.minimapOpenBtn.classList.toggle('hidden', show);
  }

  renderDirectory() {
    const q = this.dirSearch.value.trim().toLowerCase();
    const filtered = CAMPUS_ROOMS.filter((r) => {
      if (this.dirFloorFilter !== 'all' && String(r.floor) !== this.dirFloorFilter) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
    });
    this.dirList.innerHTML = '';
    for (const r of filtered) {
      const card = document.createElement('div');
      card.className = 'dir-item';
      card.innerHTML = `
        <div class="dir-item-code">${r.code} • ${FLOOR_NAMES[r.floor]}</div>
        <div class="dir-item-name">${r.name}</div>
        <div class="dir-item-sub">${r.wing} (Tap to Jump)</div>
      `;
      card.onclick = () => { const sp = getRoomSpawnPoint(r); this.onTeleport(sp.x, sp.y, sp.z, sp.yaw); this.toggleDirectory(false); };
      this.dirList.appendChild(card);
    }
  }

  detectLocation(pos) {
    if (pos.y < -10) {
      let zone = 'Basement — Forgotten Underground';
      let meta = 'Use Flashlight (F) or Night Vision • Find the 1981 Relic';
      if (pos.z < 6) zone = 'Basement — Zone 1: Ventilation Shaft';
      else if (pos.z < 24) zone = 'Basement — Zone 2: Boiler Corridor';
      else if (pos.z < 34) zone = 'Basement — Zone 3: 1981 Classroom';
      else if (pos.z < 54) zone = 'Basement — Zone 4: Pillar Labyrinth';
      else zone = "Basement — Zone 5: Principal's Vault";
      return { floor: 0, zone, meta, customFloor: 'Underground' };
    }
    if (pos.y >= 16.0) {
      return { floor: 3, zone: 'Open Rooftop Terrace', meta: 'Astronomical Telescope, Solar Panels & Courtyard Zipline', customFloor: 'Rooftop (F4)' };
    }
    const floor = Math.max(0, Math.min(3, Math.floor((pos.y + 0.5) / FLOOR_HEIGHT)));
    for (const r of CAMPUS_ROOMS) {
      if (r.floor !== floor) continue;
      const b = r.bounds;
      if (pos.x >= b.x1 && pos.x <= b.x2 && pos.z >= b.z1 && pos.z <= b.z2) {
        return { floor, zone: `${r.code} • ${r.name}`, meta: r.description };
      }
    }
    let zone = 'Campus Corridor', meta = 'Walk or press E near doors & equipment';
    if (floor === 0) {
      if (pos.z > 29.2) { zone = 'Main Gate & Street Frontage'; meta = 'Walk N through Entry Breezeway → Courtyard'; }
      else if (pos.z >= 12 && pos.z <= 29.2 && pos.x >= -10.5 && pos.x <= -4.5) { zone = 'Entry Breezeway Tunnel'; meta = 'Tiled passage → Central Courtyard'; }
      else if (pos.x >= -14 && pos.x <= 14 && pos.z >= -12 && pos.z <= 12) { zone = 'Central Open-Air Courtyard'; meta = 'Basketball hoop SE corner • Stage right • Staircase Tower beside Stage'; }
      else if (pos.x >= 1 && pos.x <= 13.5 && pos.z >= 10 && pos.z <= 15) { zone = 'Ground Assembly Stage'; meta = 'Take Red Corner Staircase to Top-Floor Auditorium'; }
    } else if (pos.x >= 14 && pos.x <= 20 && pos.z >= 11.5 && pos.z <= 17.5) {
      zone = 'Red Corner Staircase Tower'; meta = 'Links Ground Stage up to 3rd Floor Auditorium';
    }
    return { floor, zone, meta };
  }

  update(pos, yaw, firstPerson, nearestInteractable, fps, remotePlayersMap, ghostsList, fightAlert = null) {
    const loc = this.detectLocation(pos);
    const floorTxt = loc.customFloor || FLOOR_NAMES[loc.floor];
    const camTxt = firstPerson ? '1st Person (V)' : '3rd Person (V)';
    const fpsTxt = `${fps} FPS`;

    if (this._lastFloor !== floorTxt) { this.floorEl.textContent = floorTxt; this._lastFloor = floorTxt; }
    if (this._lastZone !== loc.zone) { this.zoneEl.textContent = loc.zone; this._lastZone = loc.zone; }
    if (this._lastMeta !== loc.meta) { this.metaEl.textContent = loc.meta; this._lastMeta = loc.meta; }
    if (this._lastCam !== camTxt) { this.camModeEl.textContent = camTxt; this._lastCam = camTxt; }
    if (this._lastFps !== fpsTxt) { this.fpsEl.textContent = fpsTxt; this._lastFps = fpsTxt; }

    if (nearestInteractable) {
      if (this._lastPrompt !== nearestInteractable.label) {
        this.promptLabelEl.textContent = nearestInteractable.label;
        this._lastPrompt = nearestInteractable.label;
      }
      this.promptEl.classList.remove('hidden');
    } else {
      this.promptEl.classList.add('hidden');
    }

    const now = performance.now();
    if (!this.minimapPanel.classList.contains('hidden') && (!this._lastMapDraw || now - this._lastMapDraw > 100)) {
      this._lastMapDraw = now;
      this.drawMinimap(loc.floor, pos, yaw, remotePlayersMap, ghostsList, fightAlert);
    }
  }

  drawMinimap(floor, pos, yaw, remotePlayersMap, ghostsList, fightAlert = null) {
    const ctx = this.mctx;
    const W = this.minimapCanvas.width, H = this.minimapCanvas.height;
    this.minimapTitle.textContent = `CAMPUS MAP — ${FLOOR_NAMES[floor].toUpperCase()}`;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, W, H);

    const toPx = (x, z) => ({ px: ((x + 36) / 72) * W, py: ((z + 33) / 72) * H });

    const tl = toPx(-32, -29), br = toPx(32, 29);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(tl.px, tl.py, br.px - tl.px, br.py - tl.py);
    const ctl = toPx(-14, -12), cbr = toPx(14, 12);
    ctx.fillStyle = '#334155'; ctx.fillRect(ctl.px, ctl.py, cbr.px - ctl.px, cbr.py - ctl.py);

    const colorMap = { classroom: '#2563eb', lab: '#0891b2', auditorium: '#dc2626', library: '#7c3aed', conference: '#ea580c', music: '#db2777', special: '#059669', admin: '#d97706', clinic: '#ef4444', cafeteria: '#65a30d', washroom: '#475569' };
    for (const r of CAMPUS_ROOMS) {
      if (r.floor !== floor) continue;
      const a = toPx(r.bounds.x1, r.bounds.z1), b = toPx(r.bounds.x2, r.bounds.z2);
      ctx.fillStyle = colorMap[r.category] || '#3b82f6';
      ctx.fillRect(a.px + 1, a.py + 1, Math.max(2, b.px - a.px - 2), Math.max(2, b.py - a.py - 2));
    }
    const stl = toPx(14, 11.5), sbr = toPx(20, 17.5);
    ctx.fillStyle = '#f97316'; ctx.fillRect(stl.px, stl.py, sbr.px - stl.px, sbr.py - stl.py);

    // Remote players on minimap
    if (remotePlayersMap) {
      for (const [, rp] of remotePlayersMap) {
        const rpos = toPx(rp.current.x, rp.current.z);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(rpos.px, rpos.py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Highlighted Ghosts on minimap (pulsing red/purple markers)
    if (ghostsList && ghostsList.length) {
      const pulse = 0.65 + Math.sin(performance.now() * 0.008) * 0.35;
      for (const gh of ghostsList) {
        const gp = toPx(gh.x, gh.z);
        const sameFloor = gh.floor === floor;
        ctx.fillStyle = sameFloor ? `rgba(239, 68, 68, ${pulse})` : 'rgba(168, 85, 247, 0.45)';
        ctx.beginPath();
        ctx.arc(gp.px, gp.py, sameFloor ? 5.2 : 3.0, 0, Math.PI * 2);
        ctx.fill();
        if (sameFloor) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    // Pre-Fight / Fight Alert marker on minimap
    if (fightAlert && fightAlert.active) {
      const fp = toPx(fightAlert.x, fightAlert.z);
      const pulse = 0.65 + Math.sin(performance.now() * 0.01) * 0.35;
      ctx.fillStyle = `rgba(249, 115, 22, ${pulse})`;
      ctx.beginPath();
      ctx.arc(fp.px, fp.py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px Arial';
      ctx.fillText('⚠️ FIGHT', fp.px - 16, fp.py - 8);
    }

    // Player
    const p = toPx(pos.x, pos.z);
    ctx.save(); ctx.translate(p.px, p.py); ctx.rotate(-yaw);
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
