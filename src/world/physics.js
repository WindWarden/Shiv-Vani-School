export class PhysicsWorld {
  constructor(baseGroundY = 0) {
    this.baseGroundY = baseGroundY;
    this.colliders = []; // { minX, minY, maxX, maxY, minZ, maxZ, active }
    this.floors = [];    // { minX, maxX, minZ, maxZ, y }
    this.ramps = [];     // { minX, maxX, minZ, maxZ, axis: 'x'|'z', yStart, yEnd }
    this.interactables = []; // { id, x, y, z, radius, label, room, action }
    this.doors = [];     // { id, group, closedRot, openRot, open, colliderIdx }
    this.doorControllers = new Map(); // roomId -> (open: boolean) => void
  }

  setDoorOpen(roomId, open) {
    const fn = this.doorControllers.get(roomId);
    if (fn) fn(Boolean(open));
  }

  addBoxCollider(minX, minY, minZ, maxX, maxY, maxZ, active = true) {
    const idx = this.colliders.length;
    this.colliders.push({
      minX: Math.min(minX, maxX),
      minY: Math.min(minY, maxY),
      minZ: Math.min(minZ, maxZ),
      maxX: Math.max(minX, maxX),
      maxY: Math.max(minY, maxY),
      maxZ: Math.max(minZ, maxZ),
      active
    });
    return idx;
  }

  addFloorSlab(minX, minZ, maxX, maxZ, y) {
    this.floors.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      y
    });
  }

  addRamp(minX, minZ, maxX, maxZ, axis, yStart, yEnd) {
    this.ramps.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      axis,
      yStart,
      yEnd
    });
  }

  addInteractable(item) {
    this.interactables.push(item);
  }

  /**
   * Computes highest walkable surface <= currentY + stepUpHeight at (x, z).
   */
  getGroundHeight(x, z, currentY, maxStepUp = 0.75) {
    let bestY = -1000;
    const cap = currentY + maxStepUp;

    for (const f of this.floors) {
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
        if (f.y <= cap && f.y > bestY) {
          bestY = f.y;
        }
      }
    }

    for (const r of this.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        let t = 0;
        if (r.axis === 'x') {
          t = (x - r.minX) / Math.max(0.001, r.maxX - r.minX);
        } else {
          t = (z - r.minZ) / Math.max(0.001, r.maxZ - r.minZ);
        }
        t = Math.max(0, Math.min(1, t));
        const ry = r.yStart + (r.yEnd - r.yStart) * t;
        if (ry <= cap && ry > bestY) {
          bestY = ry;
        }
      }
    }

    return bestY > -999 ? bestY : this.baseGroundY;
  }

  /**
   * Resolves horizontal circle vs AABB collisions for player cylinder (feetY .. feetY + height).
   */
  resolveHorizontal(pos, radius = 0.34, playerHeight = 1.68) {
    const feetY = pos.y + 0.35; // allow stepping up small thresholds/curbs
    const headY = pos.y + playerHeight;

    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        if (!c.active) continue;
        if (headY <= c.minY || feetY >= c.maxY) continue;

        const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Inside box: push out shortest axis
            const ox1 = Math.abs(pos.x - c.minX);
            const ox2 = Math.abs(c.maxX - pos.x);
            const oz1 = Math.abs(pos.z - c.minZ);
            const oz2 = Math.abs(c.maxZ - pos.z);
            const m = Math.min(ox1, ox2, oz1, oz2);
            if (m === ox1) pos.x = c.minX - radius;
            else if (m === ox2) pos.x = c.maxX + radius;
            else if (m === oz1) pos.z = c.minZ - radius;
            else pos.z = c.maxZ + radius;
          }
        }
      }
    }
  }

  findNearestInteractable(pos) {
    let best = null;
    let bestScore = Infinity;
    for (const item of this.interactables) {
      const dy = Math.abs(item.y - pos.y);
      if (dy > 2.2) continue;
      const dx = item.x - pos.x;
      const dz = item.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d <= item.radius) {
        // Doors, light switches, NPCs & sports take priority over nearby seats
        const score = d + (item.isSeat ? 1.4 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }
    return best;
  }

  /**
   * Fast slab ray-AABB line-of-sight check (zero allocations).
   * Returns true if segment A -> B is unobstructed by active colliders.
   */
  hasLineOfSight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const invDx = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
    const invDy = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
    const invDz = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;

    for (const c of this.colliders) {
      if (!c.active) continue;
      // Ignore thin floor curbs or low furniture (< 1.1m tall)
      if (c.maxY - c.minY < 1.1) continue;

      const t1 = (c.minX - ax) * invDx;
      const t2 = (c.maxX - ax) * invDx;
      const t3 = (c.minY - ay) * invDy;
      const t4 = (c.maxY - ay) * invDy;
      const t5 = (c.minZ - az) * invDz;
      const t6 = (c.maxZ - az) * invDz;

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax >= 0 && tmin <= tmax && tmin <= 0.98 && tmax >= 0.02) {
        return false;
      }
    }
    return true;
  }

  /**
   * Returns closest intersection factor t in [0.18..1.0] along segment A -> B for 3rd-person camera wall-push.
   */
  clipCameraSegment(ax, ay, az, bx, by, bz) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const invDx = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
    const invDy = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
    const invDz = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;

    let bestT = 1.0;
    for (const c of this.colliders) {
      if (!c.active || c.maxY - c.minY < 1.1) continue;
      const t1 = (c.minX - ax) * invDx;
      const t2 = (c.maxX - ax) * invDx;
      const t3 = (c.minY - ay) * invDy;
      const t4 = (c.maxY - ay) * invDy;
      const t5 = (c.minZ - az) * invDz;
      const t6 = (c.maxZ - az) * invDz;
      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
      if (tmax >= 0 && tmin <= tmax && tmin >= 0.02 && tmin < bestT) {
        bestT = tmin;
      }
    }
    return Math.max(0.18, bestT - 0.08);
  }
}
