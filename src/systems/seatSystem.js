import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_Y } from '../world/campusData.js';

export class SeatSystem {
  constructor(physics, onSitRequest, onStandRequest) {
    this.physics = physics;
    this.onSitRequest = onSitRequest;
    this.onStandRequest = onStandRequest;

    this.seats = new Map();       // seatId -> { x, y, z, yaw, roomId, occupied: null }
    this.playerSeatId = null;     // current player's occupied seat
    this.playerSitting = false;

    this._buildSeats();
  }

  _addSeat(id, x, y, z, yaw, roomId) {
    this.seats.set(id, { id, x, y, z, yaw, roomId, occupied: null });
    // Register as interactable so the existing E-prompt appears
    this.physics.addInteractable({
      id,
      x,
      y,
      z,
      radius: 1.3,
      label: 'Press E to Sit',
      isSeat: true,
      onInteract: () => {
        if (this.playerSitting && this.playerSeatId === id) {
          this.stand();
        } else if (!this.playerSitting) {
          const seat = this.seats.get(id);
          if (!seat.occupied) this.sit(id);
        }
      }
    });
  }

  _buildSeats() {
    let idx = 0;

    for (const room of CAMPUS_ROOMS) {
      const fy = FLOOR_Y[room.floor];
      const { x1, z1, x2, z2 } = room.bounds;
      const cx = (x1 + x2) * 0.5;
      const cz = (z1 + z2) * 0.5;
      const rw = x2 - x1;
      const rd = z2 - z1;

      if (room.category === 'classroom') {
        // Teacher seat
        this._addSeat(`seat_${idx++}`, cx, fy + 0.42, cz + 1.2, Math.PI, room.id);

        // 9 student seats in 3×3 grid
        const spanX = rw - 2.0;
        const spanZ = rd - 2.2;
        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            const sx = cx + c * (spanX * 0.33);
            const sz = cz + r * (spanZ * 0.28) + 0.9;
            this._addSeat(`seat_${idx++}`, sx - 0.25, fy + 0.42, sz, 0, room.id);
            this._addSeat(`seat_${idx++}`, sx + 0.25, fy + 0.42, sz, 0, room.id);
          }
        }
      } else if (room.category === 'auditorium') {
        // Sample of auditorium seats (100 to keep FPS healthy — full 350 tracked server-side)
        for (let col = 0; col < 16; col++) {
          const az = 13.5 + col * 0.88 + (col >= 8 ? 0.8 : 0);
          this._addSeat(`aud_vip_${col}`, -8.5, fy + 0.45, az, -Math.PI * 0.5, room.id);
        }
        for (let row = 0; row < 7; row++) {
          for (let col = 0; col < 12; col++) {
            const ax = -7.2 + row * 1.1;
            const az = 13.2 + col * 0.58 + (col >= 6 ? 1.1 : 0);
            this._addSeat(`aud_${row}_${col}`, ax, fy + 0.42, az, -Math.PI * 0.5, room.id);
          }
        }
      } else if (room.category === 'conference') {
        for (let i = 0; i < 12; i++) {
          const bx = x1 + 2.5 + i * ((rw - 5) / 11);
          this._addSeat(`conf_a_${i}`, bx, fy + 0.44, cz - 1.55, 0, room.id);
          this._addSeat(`conf_b_${i}`, bx, fy + 0.44, cz + 1.55, Math.PI, room.id);
        }
      } else if (room.category === 'lab' && room.labType === 'computer') {
        const cols = 7, rows = 4;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const px = x1 + 1.2 + c * ((rw - 2.4) / (cols - 1));
            const pz = z1 + 1.0 + r * ((rd - 1.8) / (rows - 1));
            this._addSeat(`complab_${room.id}_${r}_${c}`, px, fy + 0.42, pz + 0.35, Math.PI, room.id);
          }
        }
      } else if (room.category === 'library') {
        for (let i = 0; i < 6; i++) {
          this._addSeat(`lib_${room.id}_${i}`, cx + (i - 2.5) * 1.2, fy + 0.42, cz + 1.5, Math.PI, room.id);
        }
      } else if (room.category === 'cafeteria') {
        for (let tx = -1; tx <= 1; tx++) {
          for (let si = 0; si < 3; si++) {
            this._addSeat(`cafe_${tx}_${si}`, cx + tx * 3.8 + (si - 1) * 0.7, fy + 0.42, cz - 1.6, Math.PI, room.id);
          }
        }
      } else if (room.category === 'admin' || room.category === 'clinic') {
        this._addSeat(`admin_${room.id}`, cx + 0.5, fy + 0.42, cz + 0.75, Math.PI, room.id);
      }
    }
  }

  // Server confirms seat claimed
  markOccupied(seatId, playerId) {
    const s = this.seats.get(seatId);
    if (s) s.occupied = playerId;
  }

  markReleased(seatId) {
    const s = this.seats.get(seatId);
    if (s) s.occupied = null;
  }

  sit(seatId) {
    const seat = this.seats.get(seatId);
    if (!seat || seat.occupied) return;
    this.playerSeatId = seatId;
    this.playerSitting = true;
    this.onSitRequest(seat);
  }

  stand() {
    if (!this.playerSitting || !this.playerSeatId) return;
    const seat = this.seats.get(this.playerSeatId);
    this.playerSitting = false;
    const prevId = this.playerSeatId;
    this.playerSeatId = null;
    this.onStandRequest(seat, prevId);
  }

  getSeat(id) { return this.seats.get(id); }
}
