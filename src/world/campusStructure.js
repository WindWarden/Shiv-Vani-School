import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  CAMPUS_ROOMS,
  FLOOR_HEIGHT,
  FLOOR_Y,
  SLAB_THICKNESS,
  WALL_HEIGHT,
  getDoorPosition
} from './campusData.js';
import { createPlaqueTexture, createWashroomSignTexture, createDirectionSignTexture } from './materials.js';

function addBox(parent, w, h, d, x, y, z, mat, castShadow = true, receiveShadow = true, tileMode = null) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (tileMode === 'floor') {
    const uv = geo.attributes.uv;
    const norm = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const ny = Math.abs(norm.getY(i));
      if (ny > 0.5) uv.setXY(i, uv.getX(i) * (w / 2.4), uv.getY(i) * (d / 4.8));
      else uv.setXY(i, uv.getX(i) * (Math.max(w, d) / 2.4), uv.getY(i) * (h / 2.4));
    }
  } else if (tileMode === 'wall') {
    const uv = geo.attributes.uv;
    const norm = geo.attributes.normal;
    const len = Math.max(w, d);
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(norm.getY(i)) < 0.5) {
        uv.setXY(i, uv.getX(i) * (len / 2.6), uv.getY(i));
      }
    }
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function buildSwitchbackStaircase(parent, bounds, matLib, physics, isRedTower) {
  const { x1, z1, x2, z2 } = bounds;
  const w = x2 - x1;
  const d = z2 - z1;
  const wallMat = isRedTower ? matLib.terracotta : matLib.whiteConcrete;

  // Tower outer enclosure walls with openings on floor corridors
  const towerH = isRedTower ? FLOOR_HEIGHT * 4 + 3.0 : FLOOR_HEIGHT * 4 + 1.4;
  if (isRedTower) {
    // Tall red-terracotta staircase tower walls (South, East, and partial North/West)
    addBox(parent, 0.24, towerH, d, x2 - 0.12, towerH * 0.5, (z1 + z2) * 0.5, wallMat);
    addBox(parent, w, towerH, 0.24, (x1 + x2) * 0.5, towerH * 0.5, z2 - 0.12, wallMat);
    physics.addBoxCollider(x2 - 0.25, 0, z1, x2 + 0.05, towerH, z2);
    physics.addBoxCollider(x1, 0, z2 - 0.25, x2, towerH, z2 + 0.05);

    // Rooftop stairhead cap over red tower so rain/night looks enclosed
    addBox(parent, w + 0.3, 0.24, d + 0.3, (x1 + x2) * 0.5, towerH, (z1 + z2) * 0.5, matLib.terracotta);

    // Courtyard-facing red facade columns & glass landing windows on floors 1-4 (leave X: x1..x1+1.8 open at z1 for balcony access!)
    addBox(parent, 0.45, towerH, 0.45, x2 - 0.22, towerH * 0.5, z1 + 0.22, wallMat);
    // White trim bands on tower
    for (let f = 1; f <= 4; f++) {
      const bandY = f * FLOOR_HEIGHT;
      addBox(parent, w - 1.8, 0.28, 0.2, x1 + 1.8 + (w - 1.8) * 0.5, bandY, z1 + 0.05, matLib.whiteConcrete);
      addBox(parent, 0.2, 0.28, d + 0.15, x1 + 0.05, bandY, (z1 + z2) * 0.5, matLib.whiteConcrete);
      if (f < 4) {
        addBox(parent, w - 2.3, 1.8, 0.08, x1 + 1.8 + (w - 2.1) * 0.5, bandY - 1.6, z1 + 0.12, matLib.blueGlass);
      }
    }
    physics.addBoxCollider(x1 + 1.85, 0, z1 - 0.1, x2, towerH, z1 + 0.25);
  }

  // Internal landings and switchback flights (Red tower goes up to Floor 4 / Rooftop Terrace Y=16.8)
  const landW = 1.8;
  const midX = x2 - 1.45;
  const flightLen = midX - (x1 + landW);
  const zMid = (z1 + z2) * 0.5;
  const flightZ1 = z1 + 0.45;
  const flightZ2 = zMid - 0.15;
  const flightZ3 = zMid + 0.15;
  const flightZ4 = z2 - 0.45;

  const numLandings = isRedTower ? 5 : 4;
  const numFlights = isRedTower ? 4 : 3;

  for (let f = 0; f < numLandings; f++) {
    const fy = f * FLOOR_HEIGHT;
    // West Floor Landing (connects to corridors, F3 Auditorium & Rooftop Terrace!)
    if (f > 0) {
      addBox(parent, landW, SLAB_THICKNESS, d, x1 + landW * 0.5, fy - SLAB_THICKNESS * 0.5, zMid, matLib.whiteConcrete);
      physics.addFloorSlab(x1 - 0.2, z1 - 0.2, x1 + landW + 0.2, z2 + 0.2, fy);
      // Guardrail along landing gap
      addBox(parent, 0.08, 1.0, (flightZ3 - flightZ2) + 0.2, x1 + landW, fy + 0.5, zMid, matLib.steelPipe);
    } else {
      physics.addFloorSlab(x1 - 0.2, z1 - 0.2, x2 + 0.2, z2 + 0.2, 0);
    }

    if (f < numFlights) {
      const midY = fy + FLOOR_HEIGHT * 0.5;
      // Mid-Landing on East side + steel post
      addBox(parent, x2 - midX, SLAB_THICKNESS, d - 0.4, (midX + x2) * 0.5, midY - SLAB_THICKNESS * 0.5, zMid, matLib.stairStep);
      addBox(parent, 0.06, 0.95, 0.06, midX + 0.1, midY + 0.48, zMid, matLib.steelPipe);
      physics.addFloorSlab(midX - 0.15, z1, x2, z2, midY);

      // Flight A (goes UP in +X from fy to midY along north half of tower) with 10 distinct steps + sloped handrail
      const steps = 10;
      const stepRun = flightLen / steps;
      const stepRise = (FLOOR_HEIGHT * 0.5) / steps;
      for (let s = 0; s < steps; s++) {
        const sx = x1 + landW + (s + 0.5) * stepRun;
        const sy = fy + (s + 0.5) * stepRise;
        addBox(parent, stepRun + 0.03, stepRise, flightZ2 - flightZ1, sx, sy, (flightZ1 + flightZ2) * 0.5, matLib.stairStep, false, true);
      }
      physics.addRamp(x1 + landW - 0.1, flightZ1 - 0.1, midX + 0.1, flightZ2 + 0.1, 'x', fy, midY);
      const railLen = Math.hypot(flightLen, FLOOR_HEIGHT * 0.5);
      const railA = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.05, 0.05), matLib.steelPipe);
      railA.position.set(x1 + landW + flightLen * 0.5, fy + FLOOR_HEIGHT * 0.25 + 0.92, flightZ2 + 0.04);
      railA.rotation.z = Math.atan2(FLOOR_HEIGHT * 0.5, flightLen);
      parent.add(railA);

      // Flight B (goes UP in -X from midY to fy + FLOOR_HEIGHT along south half of tower)
      for (let s = 0; s < steps; s++) {
        const sx = midX - (s + 0.5) * stepRun;
        const sy = midY + (s + 0.5) * stepRise;
        addBox(parent, stepRun + 0.03, stepRise, flightZ4 - flightZ3, sx, sy, (flightZ3 + flightZ4) * 0.5, matLib.stairStep, false, true);
      }
      const railB = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.05, 0.05), matLib.steelPipe);
      railB.position.set(x1 + landW + flightLen * 0.5, midY + FLOOR_HEIGHT * 0.25 + 0.92, flightZ3 - 0.04);
      railB.rotation.z = -Math.atan2(FLOOR_HEIGHT * 0.5, flightLen);
      parent.add(railB);
      // Note: addRamp 'x' interpolates yStart at minX -> yEnd at maxX, so minX is top (fy+FLOOR_HEIGHT) and maxX is bottom (midY)
      physics.addRamp(x1 + landW - 0.1, flightZ3 - 0.1, midX + 0.1, flightZ4 + 0.1, 'x', fy + FLOOR_HEIGHT, midY);
    }
  }
}

export function buildCampusStructure(scene, matLib, physics, onInteract) {
  const group = new THREE.Group();
  group.name = 'CampusStructure';

  // 1. Floor Slabs (Floors 1, 2, 3) & Roof Parapet
  // Divide slab around courtyard (-14..+14, -12..+12) and two stairwells:
  // SE Tower: (+14..+20, +11.5..+17.5), NW Stair: (-23.5..-17, -21.5..-15)
  const registerWalkableWings = (y, includeAudOverCourtyardBalcony = false) => {
    // North Wing (-32..+32, -29..-12) excluding NW Stair (-23.5..-17, -21.5..-15)
    physics.addFloorSlab(-32, -29, -23.5, -12, y);
    physics.addFloorSlab(-17, -29, 32, -12, y);
    physics.addFloorSlab(-23.5, -29, -17, -21.5, y);
    physics.addFloorSlab(-23.5, -15, -17, -12, y);

    // West Wing (-32..-14, -12..+15)
    physics.addFloorSlab(-32, -12, -14, 15, y);
    // East Wing (+14..+32, -12..+11.5) & (+20..+32, +11.5..+17.5)
    physics.addFloorSlab(14, -12, 32, 11.5, y);
    physics.addFloorSlab(20, 11.5, 32, 17.5, y);
    // South Wing (-32..+14, +12..+29) & (+20..+32, +17.5..+29)
    physics.addFloorSlab(-32, 12, 14, 29, y);
    physics.addFloorSlab(20, 17.5, 32, 29, y);
    if (includeAudOverCourtyardBalcony) {
      physics.addFloorSlab(-17, 12, 14, 29, y);
    }
  };

  for (let f = 1; f <= 3; f++) {
    const fy = FLOOR_Y[f];
    const sy = fy - SLAB_THICKNESS * 0.5;
    // Visual slabs for North, West, East, South wings (world-scale glossy corridor tiles — zero stretching!)
    const slabMat = matLib.interiorFloor;
    addBox(group, 64, SLAB_THICKNESS, 7.5, 0, sy, -25.25, slabMat, true, true, 'floor');
    addBox(group, 8.5, SLAB_THICKNESS, 9.5, -27.75, sy, -16.75, slabMat, true, true, 'floor');
    addBox(group, 49, SLAB_THICKNESS, 9.5, 7.5, sy, -16.75, slabMat, true, true, 'floor');
    addBox(group, 18, SLAB_THICKNESS, 27, -23, sy, 1.5, slabMat, true, true, 'floor');
    addBox(group, 18, SLAB_THICKNESS, 23.5, 23, sy, -0.25, slabMat, true, true, 'floor');
    addBox(group, 12, SLAB_THICKNESS, 6, 26, sy, 14.5, slabMat, true, true, 'floor');
    addBox(group, 46, SLAB_THICKNESS, 17, -9, sy, 20.5, slabMat, true, true, 'floor');
    addBox(group, 12, SLAB_THICKNESS, 11.5, 26, sy, 23.25, slabMat, true, true, 'floor');

    registerWalkableWings(fy, f === 3);
  }

  // Roof Slab / Open Rooftop Terrace over all 4 wings (Y = 16.8)
  const roofY = FLOOR_HEIGHT * 4;
  addBox(group, 64, 0.25, 17, 0, roofY - 0.125, -20.5, matLib.whiteConcrete);
  addBox(group, 18, 0.25, 27, -23, roofY - 0.125, 1.5, matLib.whiteConcrete);
  addBox(group, 18, 0.25, 27, 23, roofY - 0.125, 1.5, matLib.whiteConcrete);
  addBox(group, 64, 0.25, 17, 0, roofY - 0.125, 20.5, matLib.whiteConcrete);
  physics.addFloorSlab(-32, -29, 32, -12, roofY);
  physics.addFloorSlab(-32, -12, -14, 15, roofY);
  physics.addFloorSlab(14, -12, 32, 15, roofY);
  physics.addFloorSlab(-32, 12, 32, 29, roofY);

  // Roof parapet around courtyard & outer perimeter (walkable Rooftop Terrace)
  addBox(group, 29, 0.9, 0.25, 0, roofY + 0.45, -12.1, matLib.whiteConcrete);
  addBox(group, 0.25, 0.9, 25, -14.1, roofY + 0.45, 0, matLib.whiteConcrete);
  addBox(group, 0.25, 0.9, 25, 14.1, roofY + 0.45, 0, matLib.whiteConcrete);
  addBox(group, 29, 0.9, 0.25, 0, roofY + 0.45, 12.1, matLib.terracottaSolid);
  physics.addBoxCollider(-14.3, roofY, -12.3, 14.3, roofY + 1.4, -11.9);
  physics.addBoxCollider(-14.3, roofY, -12.3, -13.9, roofY + 1.4, 12.3);
  physics.addBoxCollider(13.9, roofY, -12.3, 14.3, roofY + 1.4, 12.3);
  physics.addBoxCollider(-14.3, roofY, 11.9, 14.3, roofY + 1.4, 12.3);

  // Outer perimeter roof parapet walls & colliders
  addBox(group, 64, 0.9, 0.25, 0, roofY + 0.45, -28.9, matLib.whiteConcrete);
  addBox(group, 64, 0.9, 0.25, 0, roofY + 0.45, 28.9, matLib.terracottaSolid);
  addBox(group, 0.25, 0.9, 58, -31.9, roofY + 0.45, 0, matLib.whiteConcrete);
  addBox(group, 0.25, 0.9, 58, 31.9, roofY + 0.45, 0, matLib.whiteConcrete);
  physics.addBoxCollider(-32.2, roofY, -29.2, 32.2, roofY + 1.4, -28.7);
  physics.addBoxCollider(-32.2, roofY, 28.7, 32.2, roofY + 1.4, 29.2);
  physics.addBoxCollider(-32.2, roofY, -29.2, -31.7, roofY + 1.4, 29.2);
  physics.addBoxCollider(31.7, roofY, -29.2, 32.2, roofY + 1.4, 29.2);

  // 2. White Wing Pillars, Beams & Sleeker Silver Steel Pipe Balcony Railings (InstancedMesh)
  const railHGeo = new THREE.BoxGeometry(1, 0.028, 0.028);
  const railVGeo = new THREE.BoxGeometry(0.02, 1.0, 0.02);
  const hMatrices = [];
  const vMatrices = [];
  const dummy = new THREE.Object3D();

  const addRailingSegment = (x1, z1, x2, z2, y) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const angle = Math.atan2(z2 - z1, x2 - x1);
    for (const ry of [0.22, 0.45, 0.68, 0.95]) {
      dummy.position.set(cx, y + ry, cz);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.set(len, 1, 1);
      dummy.updateMatrix();
      hMatrices.push(dummy.matrix.clone());
    }
    const count = Math.max(2, Math.floor(len / 0.45));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      dummy.position.set(x1 + (x2 - x1) * t, y + 0.5, z1 + (z2 - z1) * t);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      vMatrices.push(dummy.matrix.clone());
    }
    // Physics rail collider so player stays safely on balcony
    physics.addBoxCollider(
      Math.min(x1, x2) - 0.1,
      y,
      Math.min(z1, z2) - 0.1,
      Math.max(x1, x2) + 0.1,
      y + 1.15,
      Math.max(z1, z2) + 0.1
    );
  };

  // Courtyard White Wing columns + base plinths along N (-12.1), W (-14.1), E (+14.1)
  const northCols = [-14.0, -7.0, 0.0, 7.0, 14.0];
  for (const cx of northCols) {
    addBox(group, 0.42, FLOOR_HEIGHT * 4, 0.42, cx, FLOOR_HEIGHT * 2, -12.1, matLib.whitePillar);
    addBox(group, 0.56, 0.24, 0.56, cx, 0.12, -12.1, matLib.marbleTrim, false, true);
    physics.addBoxCollider(cx - 0.22, 0, -12.32, cx + 0.22, FLOOR_HEIGHT * 4, -11.88);
  }
  const sideCols = [-12.0, -4.0, 4.0, 11.5];
  for (const cz of sideCols) {
    addBox(group, 0.42, FLOOR_HEIGHT * 4, 0.42, -14.1, FLOOR_HEIGHT * 2, cz, matLib.whitePillar);
    addBox(group, 0.56, 0.24, 0.56, -14.1, 0.12, cz, matLib.marbleTrim, false, true);
    physics.addBoxCollider(-14.32, 0, cz - 0.22, -13.88, FLOOR_HEIGHT * 4, cz + 0.22);
    addBox(group, 0.42, FLOOR_HEIGHT * 4, 0.42, 14.1, FLOOR_HEIGHT * 2, cz, matLib.whitePillar);
    addBox(group, 0.56, 0.24, 0.56, 14.1, 0.12, cz, matLib.marbleTrim, false, true);
    physics.addBoxCollider(13.88, 0, cz - 0.22, 14.32, FLOOR_HEIGHT * 4, cz + 0.22);
  }

  for (let f = 1; f <= 3; f++) {
    const fy = FLOOR_Y[f];
    // White Wing balcony beams & railings
    addBox(group, 28.4, 0.35, 0.35, 0, fy - 0.15, -12.1, matLib.whiteConcrete);
    addBox(group, 0.35, 0.35, 24.4, -14.1, fy - 0.15, 0, matLib.whiteConcrete);
    addBox(group, 0.35, 0.35, 24.4, 14.1, fy - 0.15, 0, matLib.whiteConcrete);

    addRailingSegment(-13.9, -12.1, 13.9, -12.1, fy);
    addRailingSegment(-14.1, -11.9, -14.1, 11.9, fy);
    addRailingSegment(14.1, -11.9, 14.1, 11.5, fy);

    if (f < 3) {
      // South Red-and-White Wing horizontal white bands + red terracotta spandrels + railings
      addBox(group, 28.4, 0.38, 0.35, 0, fy - 0.15, 12.1, matLib.whiteConcrete);
      addBox(group, 28.0, 0.9, 0.18, 0, fy + 0.45, 12.1, matLib.terracotta);
      addRailingSegment(-13.9, 12.1, 13.9, 12.1, fy);
    }
  }

  // South Red-and-White Wing Top Floor (Floor 3): Tall Dark Blue-Tinted Grid-Pane Glass Windows!
  const f3Y = FLOOR_Y[3];
  addBox(group, 31.0, 0.45, 0.35, -1.5, f3Y + 0.22, 12.1, matLib.terracotta);
  addBox(group, 31.0, 0.4, 0.35, -1.5, f3Y + 3.9, 12.1, matLib.whiteConcrete);
  addBox(group, 31.0, 3.25, 0.1, -1.5, f3Y + 2.05, 12.1, matLib.blueGlass);
  physics.addBoxCollider(-17.0, f3Y, 11.9, 14.0, f3Y + 4.0, 12.25);
  // Window grid mullions
  for (let gx = -16.5; gx <= 13.5; gx += 1.25) {
    addBox(group, 0.06, 3.25, 0.16, gx, f3Y + 2.05, 12.1, matLib.whitePillar, false, false);
  }
  for (const gy of [f3Y + 1.3, f3Y + 2.55]) {
    addBox(group, 31.0, 0.06, 0.16, -1.5, gy, 12.1, matLib.whitePillar, false, false);
  }

  // South Exterior Facade (Street side Z = +29.0) — Red Terracotta with White Horizontal Bands & Top-Floor Glass
  for (let f = 1; f <= 3; f++) {
    const fy = FLOOR_Y[f];
    addBox(group, 64.0, 0.45, 0.28, 0, fy, 29.05, matLib.whiteConcrete);
    if (f < 3) {
      addBox(group, 64.0, 1.4, 0.24, 0, fy + 0.9, 29.0, matLib.terracotta);
    } else {
      // Floor 3 street facade blue-tinted grid windows over auditorium
      addBox(group, 31.0, 3.2, 0.12, -1.5, fy + 2.1, 29.0, matLib.blueGlass);
    }
  }
  // White Wing Exterior Perimeter Walls (North Z=-29, West X=-32, East X=+32) with ground openings
  // North Outer Wall (-29.05) with Back-Gate Underpass (-3..+3 on Ground)
  addBox(group, 29.0, FLOOR_HEIGHT * 4, 0.24, -17.5, FLOOR_HEIGHT * 2, -29.05, matLib.whiteConcrete);
  addBox(group, 29.0, FLOOR_HEIGHT * 4, 0.24, 17.5, FLOOR_HEIGHT * 2, -29.05, matLib.whiteConcrete);
  addBox(group, 6.0, FLOOR_HEIGHT * 3, 0.24, 0, FLOOR_HEIGHT * 2.5, -29.05, matLib.whiteConcrete);
  physics.addBoxCollider(-32, 0, -29.2, -3, FLOOR_HEIGHT * 4, -28.9);
  physics.addBoxCollider(3, 0, -29.2, 32, FLOOR_HEIGHT * 4, -28.9);
  physics.addBoxCollider(-3, FLOOR_HEIGHT, -29.2, 3, FLOOR_HEIGHT * 4, -28.9);

  // West Outer Wall (-32.05) with Bus Bay opening on Ground (Z: +2..+15)
  addBox(group, 0.24, FLOOR_HEIGHT * 4, 31.0, -32.05, FLOOR_HEIGHT * 2, -13.5, matLib.whiteConcrete);
  addBox(group, 0.24, FLOOR_HEIGHT * 3, 13.0, -32.05, FLOOR_HEIGHT * 2.5, 8.5, matLib.whiteConcrete);
  addBox(group, 0.24, FLOOR_HEIGHT * 4, 14.0, -32.05, FLOOR_HEIGHT * 2, 22.0, matLib.whiteConcrete);
  physics.addBoxCollider(-32.2, 0, -29, -31.9, FLOOR_HEIGHT * 4, 2);
  physics.addBoxCollider(-32.2, 0, 15, -31.9, FLOOR_HEIGHT * 4, 29);

  // East Outer Wall (+32.05)
  addBox(group, 0.24, FLOOR_HEIGHT * 4, 58.0, 32.05, FLOOR_HEIGHT * 2, 0, matLib.whiteConcrete);
  physics.addBoxCollider(31.9, 0, -29, 32.2, FLOOR_HEIGHT * 4, 29);

  // Create InstancedMeshes for silver pipe balcony railings
  const hInst = new THREE.InstancedMesh(railHGeo, matLib.steelPipe, hMatrices.length);
  hMatrices.forEach((m, i) => hInst.setMatrixAt(i, m));
  const vInst = new THREE.InstancedMesh(railVGeo, matLib.steelPipe, vMatrices.length);
  vMatrices.forEach((m, i) => vInst.setMatrixAt(i, m));
  group.add(hInst, vInst);

  // 3. Build SE Red Corner Staircase Tower & NW White Staircase
  buildSwitchbackStaircase(group, { x1: 14.0, z1: 11.5, x2: 20.0, z2: 17.5 }, matLib, physics, true);
  buildSwitchbackStaircase(group, { x1: -23.5, z1: -21.5, x2: -17.0, z2: -15.0 }, matLib, physics, false);

  // Directional Landmark Signboards at Staircase Landings (Floors 0–3)
  const seSignTex = createDirectionSignTexture('LANDMARKS — SE TOWER', [
    '↑ Auditorium (Top Floor 3)',
    '← Assembly Stage & Sports',
    '→ Boys & Girls Washrooms',
    '↓ Admin, Principal & Staff (G)'
  ]);
  const nwSignTex = createDirectionSignTexture('LANDMARKS — NW WING', [
    '1F: Computer Labs 1–2, Math/Geo',
    '2F: Comp 3–4, Physics & Chem',
    'G: Junior Library & Cafeteria',
    '3F: Class XII Senior Wing'
  ]);
  const dirBoardGeo = new THREE.PlaneGeometry(1.7, 0.85);
  const seSignMat = new THREE.MeshBasicMaterial({ map: seSignTex });
  const nwSignMat = new THREE.MeshBasicMaterial({ map: nwSignTex });
  for (let f = 0; f < 4; f++) {
    const fy = FLOOR_Y[f];
    const s1 = new THREE.Mesh(dirBoardGeo, seSignMat);
    s1.position.set(16.9, fy + 2.3, 17.36);
    s1.rotation.y = Math.PI;
    group.add(s1);

    const s2 = new THREE.Mesh(dirBoardGeo, nwSignMat);
    s2.position.set(-20.2, fy + 2.3, -15.14);
    s2.rotation.y = Math.PI;
    group.add(s2);
  }

  // Shared Washroom Signboards (Girls & Boys)
  const girlsSignMat = new THREE.MeshBasicMaterial({ map: createWashroomSignTexture('girls') });
  const boysSignMat = new THREE.MeshBasicMaterial({ map: createWashroomSignTexture('boys') });
  const wcSignGeo = new THREE.PlaneGeometry(1.35, 0.54);

  // 4. Build ALL 103 Rooms' Partition Walls, Doorways, Animated Doors & Blue Room Plaques
  const plaqueGeo = new THREE.PlaneGeometry(0.95, 0.34);
  const doorGeo = new THREE.BoxGeometry(1.12, 2.25, 0.06);
  const wallSet = new Set();
  const cctvPositions = [];
  const outdoorAcPositions = [];

  const addWallSeg = (x1, z1, x2, z2, fy, mat, hasWindow = false) => {
    const key = `${fy.toFixed(1)}:${Math.min(x1, x2).toFixed(2)}:${Math.min(z1, z2).toFixed(2)}:${Math.max(x1, x2).toFixed(2)}:${Math.max(z1, z2).toFixed(2)}`;
    if (wallSet.has(key)) return;
    wallSet.add(key);

    const dx = Math.abs(x2 - x1);
    const dz = Math.abs(z2 - z1);
    const thick = 0.14;
    const w = dx < 0.05 ? thick : dx;
    const d = dz < 0.05 ? thick : dz;
    const len = Math.max(dx, dz);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;

    // Collider always covers full wall segment
    physics.addBoxCollider(cx - w * 0.5, fy, cz - d * 0.5, cx + w * 0.5, fy + WALL_HEIGHT, cz + d * 0.5);

    if (hasWindow && len >= 1.85) {
      // Recessed classroom/lab window with dark frame, tinted glass & 3 horizontal steel grill bars
      const winLen = Math.min(1.5, len - 0.35);
      const isX = dx >= dz;
      // Lower sill (0 -> 1.05m) & upper lintel (2.35 -> WALL_HEIGHT)
      addBox(group, w, 1.05, d, cx, fy + 0.525, cz, mat, false, true, 'wall');
      addBox(group, w, WALL_HEIGHT - 2.35, d, cx, fy + 2.35 + (WALL_HEIGHT - 2.35) * 0.5, cz, mat, false, true);
      // Side piers around window
      const pierLen = (len - winLen) * 0.5;
      if (pierLen > 0.05) {
        if (isX) {
          addBox(group, pierLen, 1.3, thick, cx - (winLen + pierLen) * 0.5, fy + 1.7, cz, mat, false, true);
          addBox(group, pierLen, 1.3, thick, cx + (winLen + pierLen) * 0.5, fy + 1.7, cz, mat, false, true);
        } else {
          addBox(group, thick, 1.3, pierLen, cx, fy + 1.7, cz - (winLen + pierLen) * 0.5, mat, false, true);
          addBox(group, thick, 1.3, pierLen, cx, fy + 1.7, cz + (winLen + pierLen) * 0.5, mat, false, true);
        }
      }
      // Glass pane + dark sill/frame + 3 horizontal steel grill bars
      addBox(group, isX ? winLen : 0.04, 1.26, isX ? 0.04 : winLen, cx, fy + 1.7, cz, matLib.blueGlass, false, false);
      addBox(group, isX ? winLen + 0.08 : 0.2, 0.06, isX ? 0.2 : winLen + 0.08, cx, fy + 1.06, cz, matLib.darkGreyMetal, false, false);
      for (const gy of [1.35, 1.68, 2.02]) {
        addBox(group, isX ? winLen : 0.06, 0.025, isX ? 0.06 : winLen, cx, fy + gy, cz, matLib.steelPipe, false, false);
      }
    } else {
      addBox(group, w, WALL_HEIGHT, d, cx, fy + WALL_HEIGHT * 0.5, cz, mat, false, true, mat === matLib.corridorDado ? 'wall' : null);
    }
  };

  for (const room of CAMPUS_ROOMS) {
    const fy = FLOOR_Y[room.floor];
    const { x1, z1, x2, z2 } = room.bounds;
    const isRedWing = room.wing.includes('South') && !room.wing.includes('South-East');
    const wallMat = (isRedWing && room.doorSide === 'N') ? matLib.terracotta : matLib.corridorDado;

    // 4 walls of room; doorSide gets doorway gap
    const sides = [
      { id: 'N', ax: 'x', a1: x1, a2: x2, fixed: z1, outward: -1 },
      { id: 'S', ax: 'x', a1: x1, a2: x2, fixed: z2, outward: 1 },
      { id: 'W', ax: 'z', a1: z1, a2: z2, fixed: x1, outward: -1 },
      { id: 'E', ax: 'z', a1: z1, a2: z2, fixed: x2, outward: 1 }
    ];

    for (const s of sides) {
      if (s.id !== room.doorSide) {
        if (s.ax === 'x') addWallSeg(s.a1, s.fixed, s.a2, s.fixed, fy, wallMat);
        else addWallSeg(s.fixed, s.a1, s.fixed, s.a2, fy, wallMat);
      } else {
        // Doorway wall with 1.25m gap + recessed classroom/lab windows on corridor side
        const mid = room.id === 'AUDITORIUM' ? 14.5 : (s.a1 + s.a2) * 0.5;
        const halfGap = room.id === 'AUDITORIUM' ? 0.85 : 0.64;
        const wantWin = room.category === 'classroom' || room.category === 'lab' || room.category === 'library';
        if (s.ax === 'x') {
          addWallSeg(s.a1, s.fixed, mid - halfGap, s.fixed, fy, wallMat, wantWin);
          addWallSeg(mid + halfGap, s.fixed, s.a2, s.fixed, fy, wallMat, wantWin);
          addBox(group, halfGap * 2, WALL_HEIGHT - 2.32, 0.14, mid, fy + 2.32 + (WALL_HEIGHT - 2.32) * 0.5, s.fixed, wallMat, false, true);
          // Recessed door frame jambs + overhead lintel
          addBox(group, 0.08, 2.32, 0.2, mid - halfGap + 0.04, fy + 1.16, s.fixed, matLib.darkGreyMetal, false, false);
          addBox(group, 0.08, 2.32, 0.2, mid + halfGap - 0.04, fy + 1.16, s.fixed, matLib.darkGreyMetal, false, false);
          addBox(group, halfGap * 2, 0.08, 0.2, mid, fy + 2.32, s.fixed, matLib.darkGreyMetal, false, false);
        } else {
          addWallSeg(s.fixed, s.a1, s.fixed, mid - halfGap, fy, wallMat, wantWin);
          addWallSeg(s.fixed, mid + halfGap, s.fixed, s.a2, fy, wallMat, wantWin);
          addBox(group, 0.14, WALL_HEIGHT - 2.32, halfGap * 2, s.fixed, fy + 2.32 + (WALL_HEIGHT - 2.32) * 0.5, mid, wallMat, false, true);
          // Recessed door frame jambs + overhead lintel
          addBox(group, 0.2, 2.32, 0.08, s.fixed, fy + 1.16, mid - halfGap + 0.04, matLib.darkGreyMetal, false, false);
          addBox(group, 0.2, 2.32, 0.08, s.fixed, fy + 1.16, mid + halfGap - 0.04, matLib.darkGreyMetal, false, false);
          addBox(group, 0.2, 0.08, halfGap * 2, s.fixed, fy + 2.32, mid, matLib.darkGreyMetal, false, false);
        }

        // Animated Hinged Door + Blue Room Plaque
        const doorPos = getDoorPosition(room);
        if (room.id === 'AUDITORIUM') doorPos.z = 14.5;
        const pivot = new THREE.Group();
        let closedRot = 0;
        let openRot = Math.PI * 0.48;
        if (s.ax === 'x') {
          pivot.position.set(doorPos.x - 0.56, fy, doorPos.z);
          closedRot = 0;
          openRot = s.outward > 0 ? -Math.PI * 0.48 : Math.PI * 0.48;
        } else {
          pivot.position.set(doorPos.x, fy, doorPos.z - 0.56);
          closedRot = -Math.PI * 0.5;
          openRot = closedRot + (s.outward > 0 ? Math.PI * 0.48 : -Math.PI * 0.48);
        }
        const doorMesh = new THREE.Mesh(doorGeo, room.category === 'auditorium' ? matLib.darkGreyMetal : matLib.woodDoor);
        doorMesh.position.set(0.56, 1.125, 0);
        doorMesh.castShadow = true;
        // Metallic door handle on both faces
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.12), matLib.steelPipe);
        handle.position.set(0.96, 1.05, 0);
        doorMesh.add(handle);
        pivot.add(doorMesh);

        // Start Auditorium door open for easy walkthrough; classroom/special doors start closed (press E to open!)
        const startOpen = room.category === 'auditorium';
        pivot.rotation.y = startOpen ? openRot : closedRot;
        group.add(pivot);

        const colIdx =
          s.ax === 'x'
            ? physics.addBoxCollider(doorPos.x - 0.62, fy, doorPos.z - 0.1, doorPos.x + 0.62, fy + 2.3, doorPos.z + 0.1, !startOpen)
            : physics.addBoxCollider(doorPos.x - 0.1, fy, doorPos.z - 0.62, doorPos.x + 0.1, fy + 2.3, doorPos.z + 0.62, !startOpen);

        const doorState = { open: startOpen };
        const setOpen = (open) => {
          doorState.open = Boolean(open);
          pivot.rotation.y = doorState.open ? openRot : closedRot;
          physics.colliders[colIdx].active = !doorState.open;
        };
        physics.doorControllers.set(room.id, setOpen);
        physics.addInteractable({
          id: `DOOR-${room.id}`,
          x: doorPos.x,
          y: fy,
          z: doorPos.z,
          radius: 2.0,
          label: `${room.code} ${room.name} — Open / Close Door`,
          room,
          onInteract: () => setOpen(!doorState.open)
        });

        // Blue Room Number Plaque mounted above doorway on corridor face
        const plaqueMat = new THREE.MeshBasicMaterial({ map: createPlaqueTexture(room.code, room.name) });
        const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
        if (s.ax === 'x') {
          plaque.position.set(doorPos.x, fy + 2.65, doorPos.z + s.outward * 0.09);
          if (s.outward < 0) plaque.rotation.y = Math.PI;
        } else {
          plaque.position.set(doorPos.x + s.outward * 0.09, fy + 2.65, doorPos.z);
          plaque.rotation.y = s.outward > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        }
        group.add(plaque);

        // Extra large clear Washroom signboard with gender icon beside/above washroom door
        if (room.category === 'washroom') {
          const wSign = new THREE.Mesh(wcSignGeo, room.gender === 'girls' ? girlsSignMat : boysSignMat);
          wSign.position.set(doorPos.x, fy + 3.25, doorPos.z + s.outward * 0.1);
          if (s.outward < 0) wSign.rotation.y = Math.PI;
          group.add(wSign);
        }
      }
    }

    // Add 2 CCTV cameras per room/corridor (totals 210+ across campus!)
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    cctvPositions.push([x1 + 0.35, fy + WALL_HEIGHT - 0.25, z1 + 0.35]);
    cctvPositions.push([cx, fy + WALL_HEIGHT - 0.2, cz + (room.doorSide === 'N' ? -2.2 : 2.2)]);

    // Outdoor AC split compressor along courtyard/corridor wall
    if (room.category === 'classroom' || room.category === 'lab') {
      const dp = getDoorPosition(room);
      outdoorAcPositions.push([
        dp.x + (dp.axis === 'x' ? 1.5 : 0.2),
        fy + 2.8,
        dp.z + (dp.axis === 'z' ? 1.5 : 0.2)
      ]);
    }
  }

  // Extra courtyard & balcony corner CCTV cameras to surpass 200+ cameras
  for (let f = 0; f < 4; f++) {
    const fy = FLOOR_Y[f];
    for (const [cx, cz] of [
      [-13.8, -11.8], [13.8, -11.8], [-13.8, 11.8], [13.8, 11.8],
      [-7.5, 28.5], [0, -28.5], [-24.5, 0], [24.5, 0]
    ]) {
      cctvPositions.push([cx, fy + 3.5, cz]);
    }
  }

  // Render all 230+ CCTV cameras with a single InstancedMesh + blinking red LEDs
  const camGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const camInst = new THREE.InstancedMesh(camGeo, matLib.cctvBlack, cctvPositions.length);
  const ledGeo = new THREE.SphereGeometry(0.035, 6, 6);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, cctvPositions.length);
  cctvPositions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 0.75, 1.3);
    dummy.updateMatrix();
    camInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y - 0.04, z + 0.1);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ledInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(camInst, ledInst);

  // Steel Water Coolers, Notice Boards & 4-House Boards on Floors 0–3
  const noticeGeo = new THREE.PlaneGeometry(1.8, 0.9);
  for (let f = 0; f < 4; f++) {
    const fy = FLOOR_Y[f];
    // Steel Water Cooler on West Balcony
    addBox(group, 1.2, 1.05, 0.5, -14.5, fy + 0.525, -4.0, matLib.steelPipe, false, true);
    // Notice Board & 4-House Board on North Balcony wall
    const nb = new THREE.Mesh(noticeGeo, matLib.noticeBoard);
    nb.position.set(-15.5, fy + 1.8, -14.85);
    const hb = new THREE.Mesh(noticeGeo, matLib.houseBoard);
    hb.position.set(15.5, fy + 1.8, -14.85);
    group.add(nb, hb);
  }

  // Trophy Showcase Cabinet near Ground Reception / Principal's Office
  addBox(group, 1.8, 2.1, 0.45, 2.8, 1.05, 15.35, matLib.woodDoor, false, true);
  addBox(group, 1.65, 1.6, 0.47, 2.8, 1.2, 15.35, matLib.clearGlass, false, false);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 });
  for (let tx = 2.2; tx <= 3.4; tx += 0.4) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 0.24, 8), goldMat);
    cup.position.set(tx, 1.45, 15.35);
    group.add(cup);
  }

  // Render all Outdoor AC compressor units with InstancedMesh
  const acGeo = new THREE.BoxGeometry(0.75, 0.52, 0.28);
  const acInst = new THREE.InstancedMesh(acGeo, matLib.acWhite, outdoorAcPositions.length);
  outdoorAcPositions.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    acInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(acInst);

  // Aggressive draw-call merging by material (< 70 draw calls total for 60 FPS on mobile)
  const buckets = new Map();
  const toRemove = [];
  group.updateMatrixWorld(true);
  for (const child of group.children) {
    if (!child.isMesh || child.isInstancedMesh) continue;
    const mat = child.material;
    if (!mat || Array.isArray(mat)) continue;
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    g.applyMatrix4(child.matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const cnt = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    }
    if (!buckets.has(mat)) buckets.set(mat, { geos: [], cast: child.castShadow, recv: child.receiveShadow });
    buckets.get(mat).geos.push(g);
    toRemove.push(child);
  }
  for (const c of toRemove) group.remove(c);
  for (const [mat, b] of buckets) {
    const merged = mergeGeometries(b.geos, false);
    if (merged) {
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = b.cast;
      m.receiveShadow = b.recv;
      group.add(m);
    }
    for (const g of b.geos) g.dispose();
  }

  scene.add(group);
  const updateCctvLeds = (timeSec) => {
    ledInst.visible = Math.sin(timeSec * 4.0) > 0;
  };
  return { group, cctvCount: cctvPositions.length, updateCctvLeds };
}
