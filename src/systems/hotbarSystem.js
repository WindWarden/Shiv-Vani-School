export class HotbarSystem {
  constructor(audio) {
    this.audio = audio;
    this.activeSlot = 0; // 0: Phone, 1: FPV Drone, 2: Walkie-Talkie, 3: Paper Plane, 4: Snack
    this.snackCount = 2;
    this.walkieChannel = 1; // 1: General, 2: Basement, 3: Security
    this._bindUI();
  }

  _bindUI() {
    document.querySelectorAll('.hotbar-slot').forEach((btn) => {
      const pick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.selectSlot(Number(btn.dataset.slot));
      };
      btn.addEventListener('click', pick);
      btn.addEventListener('touchstart', pick, { passive: false });
    });
  }

  selectSlot(idx) {
    if (idx < 0 || idx > 4) return;
    this.activeSlot = idx;
    document.querySelectorAll('.hotbar-slot').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.slot) === idx);
    });
  }

  refillSnacks() {
    this.snackCount = 3;
    const badge = document.getElementById('snack-count');
    if (badge) badge.textContent = String(this.snackCount);
  }

  useActiveItem({ controller, phone, sandbox, special, nightHorror, isNight, onAwardXp }) {
    if (this.activeSlot === 0) {
      phone?.toggle();
      return;
    }
    if (this.activeSlot === 1) {
      // Deploy / Recall FPV Recon Drone
      special?.toggleDrone(controller.position, controller.yaw);
      return;
    }
    if (this.activeSlot === 2) {
      // 3-Channel School Walkie-Talkie
      this.walkieChannel = (this.walkieChannel % 3) + 1;
      const chBadge = document.getElementById('walkie-ch');
      if (chBadge) chBadge.textContent = `CH${this.walkieChannel}`;
      this.audio?.playWalkieSquelch();
      if (this.walkieChannel === 1) {
        sandbox?.showPaAnnouncement('📻 WALKIE CH-1 (GENERAL)', 'Campus Security & Student Comms online.');
      } else if (this.walkieChannel === 2) {
        sandbox?.showPaAnnouncement('📻 WALKIE CH-2 (BASEMENT)', '...faint scratching echoes from the 1981 Vent...');
      } else {
        if (isNight && nightHorror) {
          const ghosts = nightHorror.getActiveGhosts();
          const floorHint = ghosts.length ? `Floor ${ghosts[0].floor}` : 'Unknown';
          sandbox?.showPaAnnouncement('📻 WALKIE CH-3 (SECURITY)', `...static whisper... Ghost lurking on ${floorHint}!`);
        } else {
          sandbox?.showPaAnnouncement('📻 WALKIE CH-3 (SECURITY)', 'All wings clear during daytime.');
        }
      }
      return;
    }
    if (this.activeSlot === 3) {
      sandbox?.launchPaperPlane(controller.position, controller.yaw, controller.pitch);
      onAwardXp?.(2, 1);
      return;
    }
    if (this.activeSlot === 4) {
      if (this.snackCount <= 0) {
        sandbox?.showPaAnnouncement('SNACK EMPTY', 'Visit the Ground-Floor Cafeteria to refill!');
        return;
      }
      this.snackCount--;
      const badge = document.getElementById('snack-count');
      if (badge) badge.textContent = String(this.snackCount);
      sandbox.buffTimer = 20;
      sandbox.speedBuff = 1.4;
      sandbox.jumpBuff = 1.25;
      sandbox.buffLabel = '🥟 Samosa Boost';
      this.audio?.playCrunchSip();
    }
  }
}
