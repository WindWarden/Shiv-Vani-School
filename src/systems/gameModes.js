const RANKS = [
  { min: 0, title: 'Backbencher' },
  { min: 100, title: 'Class Monitor' },
  { min: 300, title: 'Head Boy/Girl' },
  { min: 600, title: '1981 Legend' }
];

export class GameModesSystem {
  constructor(mpClient, audio, onOpenModal, onCloseModal) {
    this.mpClient = mpClient;
    this.audio = audio;
    this.onOpenModal = onOpenModal;
    this.onCloseModal = onCloseModal;

    this.xp = Number(localStorage.getItem('sv_xp') || 0);
    this.coins = Number(localStorage.getItem('sv_coins') || 0);
    this.nightSurvivalOn = false;
    this.hearts = 3;
    this.detentionTimer = 0;

    this.hideSeek = { active: false, seekerId: null, seekerName: '', startedAt: 0, endsAt: 0, tagged: [] };
    this._updateRankUI();
  }

  getRankTitle() {
    let title = RANKS[0].title;
    for (const r of RANKS) {
      if (this.xp >= r.min) title = r.title;
    }
    return title;
  }

  award(xpDelta, coinDelta = 0) {
    this.xp += xpDelta;
    this.coins += coinDelta;
    localStorage.setItem('sv_xp', String(this.xp));
    localStorage.setItem('sv_coins', String(this.coins));
    this._updateRankUI();
  }

  _updateRankUI() {
    const el = document.getElementById('hud-rank');
    if (el) {
      el.textContent = `⭐ ${this.getRankTitle()} • ${this.xp} XP • 🪙${this.coins}`;
    }
  }

  applyHideSeek(hs) {
    if (!hs) return;
    this.hideSeek = hs;
  }

  startDetention() {
    this.detentionTimer = 10.0;
  }

  onGhostCaught(controller) {
    if (!this.nightSurvivalOn) return;
    this.hearts = Math.max(0, this.hearts - 1);
    const hEl = document.getElementById('hud-hearts');
    if (hEl) hEl.textContent = '❤️'.repeat(this.hearts) + '🖤'.repeat(3 - this.hearts);
    if (this.hearts <= 0) {
      this.hearts = 3;
      if (hEl) hEl.textContent = '❤️❤️❤️';
      controller?.teleport(-7.5, 0, 34.5, 0);
    }
  }

  openModal() {
    const hsStatus = this.hideSeek.active
      ? `Active! Seeker: <b>${this.hideSeek.seekerName}</b> (${this.hideSeek.tagged.length} caught)`
      : 'Idle — Start a 2-minute round!';

    this.onOpenModal({
      tag: 'MULTIPLAYER GAME MODES & RANKS',
      title: `Your Rank: ${this.getRankTitle()} (${this.xp} XP)`,
      body: `
        <div style="margin-bottom:12px;padding:10px;border-radius:10px;background:#1e293b;border:1px solid #334155;">
          <b>🕵️ Hide &amp; Seek (2-Min Round)</b><br/>
          <small style="color:#94a3b8;">${hsStatus}</small><br/>
          <button id="gm-start-hs" style="margin-top:8px;padding:8px 14px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">Start Hide &amp; Seek</button>
        </div>
        <div style="margin-bottom:12px;padding:10px;border-radius:10px;background:#1e293b;border:1px solid #334155;">
          <b>❤️ Night Survival (3 Hearts)</b><br/>
          <small style="color:#94a3b8;">Survive Night Ghosts (< 2.2m catch!) or banish with Torch for +25 XP.</small><br/>
          <button id="gm-toggle-surv" style="margin-top:8px;padding:8px 14px;border-radius:8px;border:none;background:${this.nightSurvivalOn ? '#16a34a' : '#475569'};color:#fff;font-weight:700;cursor:pointer;">${this.nightSurvivalOn ? 'Survival: ON' : 'Enable Night Survival'}</button>
        </div>
        <div style="font-size:12px;color:#cbd5e1;">
          <b>Rank Ladder:</b> Backbencher (0) → Class Monitor (100) → Head Boy/Girl (300) → 1981 Legend (600)
        </div>
      `
    });

    setTimeout(() => {
      document.getElementById('gm-start-hs')?.addEventListener('click', () => {
        this.mpClient?.sendHideSeekStart();
        this.onCloseModal?.();
      });
      document.getElementById('gm-toggle-surv')?.addEventListener('click', () => {
        this.nightSurvivalOn = !this.nightSurvivalOn;
        this.hearts = 3;
        const hEl = document.getElementById('hud-hearts');
        if (hEl) {
          hEl.textContent = '❤️❤️❤️';
          hEl.classList.toggle('hidden', !this.nightSurvivalOn);
        }
        this.onCloseModal?.();
      });
    }, 30);
  }

  tick(dt, controller, remotePlayersMap, myId, isNight) {
    const banner = document.getElementById('mode-banner');
    const hEl = document.getElementById('hud-hearts');
    if (hEl) hEl.classList.toggle('hidden', !this.nightSurvivalOn || !isNight);

    if (this.detentionTimer > 0) {
      this.detentionTimer = Math.max(0, this.detentionTimer - dt);
      if (banner) {
        banner.textContent = `🚨 PT SIR DETENTION: Stay in Principal's Office (${Math.ceil(this.detentionTimer)}s)`;
        banner.classList.remove('hidden');
      }
      return;
    }

    if (this.hideSeek.active) {
      const now = Date.now();
      const rem = Math.max(0, Math.ceil((this.hideSeek.endsAt - now) / 1000));
      const headStart = Math.max(0, Math.ceil((this.hideSeek.startedAt + 10000 - now) / 1000));
      const isSeeker = this.hideSeek.seekerId === myId;

      if (banner) {
        if (headStart > 0) {
          banner.textContent = isSeeker
            ? `🕵️ YOU ARE SEEKER! Wait ${headStart}s while Hiders hide...`
            : `🏃 HIDE NOW! Seeker (${this.hideSeek.seekerName}) releases in ${headStart}s!`;
        } else {
          banner.textContent = `🕵️ Hide & Seek (${rem}s) • Seeker: ${this.hideSeek.seekerName} • Caught: ${this.hideSeek.tagged.length}`;
        }
        banner.classList.remove('hidden');
      }

      if (isSeeker && headStart <= 0 && controller && remotePlayersMap) {
        for (const [pid, entry] of remotePlayersMap) {
          if (this.hideSeek.tagged.includes(pid) || entry.inLocker) continue;
          const d = Math.hypot(entry.current.x - controller.position.x, entry.current.z - controller.position.z);
          if (d < 2.2 && Math.abs(entry.current.y - controller.position.y) < 2.2) {
            this.mpClient?.sendHideSeekTag(pid);
            this.award(30, 15);
            this.audio?.playHoopScore();
          }
        }
      }

      if (rem <= 0) {
        this.hideSeek.active = false;
        this.award(25, 10);
      }
    } else if (banner) {
      banner.classList.add('hidden');
    }
  }
}
