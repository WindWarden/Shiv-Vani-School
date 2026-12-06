import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_Y, WALL_HEIGHT, getDoorPosition } from './campusData.js';

function addBox(parent, w, h, d, x, y, z, mat, castShadow = false, receiveShadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

export function buildRoomInteriors(scene, matLib, physics, onInteract, onLightToggle, onEnterVent, onOpenSmartboard, onOpenReceptionPC) {
  const group = new THREE.Group();
  group.name = 'RoomInteriors';

  // Pooled PointLights (5 real lights with distance 22, dynamically assigned to nearest lit classrooms!)
  const pooledLights = [
    new THREE.PointLight(0xffe6b3, 0, 22, 1.45),
    new THREE.PointLight(0xffe6b3, 0, 22, 1.45),
    new THREE.PointLight(0xffe6b3, 0, 22, 1.45),
    new THREE.PointLight(0xffe6b3, 0, 22, 1.45),
    new THREE.PointLight(0xffe6b3, 0, 22, 1.45)
  ];
  pooledLights.forEach((l) => scene.add(l));
  const roomLightsMap = new Map(); // roomId -> { on, ledMat, spillMesh, switchMesh, cx, fy, cz }

  // Instanced batch arrays for 60 FPS across 65 classrooms, 4 comp labs, auditorium, libraries!
  const deskTopMats = [];
  const deskLegMats = [];
  const chairRedMats = [];
  const chairBlackMats = [];
  const monitorMats = [];
  const bookMats = [];
  const fanHubMats = [];
  const fanBladeGroups = [];
  const indoorAcMats = [];

  const dummy = new THREE.Object3D();
  const pushMat = (arr, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  // Helper to get front-wall orientation opposite doorSide
  const getFrontDir = (doorSide) => {
    switch (doorSide) {
      case 'S': return { fx: 0, fz: -1, rotY: 0 };
      case 'N': return { fx: 0, fz: 1, rotY: Math.PI };
      case 'E': return { fx: -1, fz: 0, rotY: Math.PI * 0.5 };
      case 'W': return { fx: 1, fz: 0, rotY: -Math.PI * 0.5 };
      default: return { fx: 0, fz: -1, rotY: 0 };
    }
  };

  // ==============================================================
  // 1. ALL 65 CLASSROOMS (Nursery to Class XII)
  // ==============================================================
  const juniorColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b];
  const smartBoardGeo = new THREE.PlaneGeometry(2.4, 1.15);
  const switchGeo = new THREE.BoxGeometry(0.12, 0.18, 0.05);
  const ledPanelGeo = new THREE.BoxGeometry(1.6, 0.05, 0.45);
  const spillGeo = new THREE.PlaneGeometry(4.6, 4.6);

  for (const room of CAMPUS_ROOMS) {
    const fy = FLOOR_Y[room.floor];
    const { x1, z1, x2, z2 } = room.bounds;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const rw = x2 - x1;
    const rd = z2 - z1;

    // Interactive Wall Light Switch inside every Classroom, Lab & Library
    if (room.category === 'classroom' || room.category === 'lab' || room.category === 'library') {
      const dp = getDoorPosition(room);
      const swOffX = dp.axis === 'x' ? 0.85 : (room.doorSide === 'W' ? 0.16 : -0.16);
      const swOffZ = dp.axis === 'z' ? 0.85 : (room.doorSide === 'N' ? 0.16 : -0.16);
      const swX = dp.x + swOffX;
      const swZ = dp.z + swOffZ;

      const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 0.9 });
      const led = new THREE.Mesh(ledPanelGeo, ledMat);
      led.position.set(cx, fy + WALL_HEIGHT - 0.04, cz);
      group.add(led);

      // Warm additive floor light-spill decal extending into corridor/courtyard at night
      const spillMat = new THREE.MeshBasicMaterial({
        map: matLib.contactShadow.map,
        color: 0xffd27d,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const spill = new THREE.Mesh(spillGeo, spillMat);
      spill.rotation.x = -Math.PI / 2;
      const outX = room.doorSide === 'W' ? -2.1 : (room.doorSide === 'E' ? 2.1 : 0);
      const outZ = room.doorSide === 'N' ? -2.1 : (room.doorSide === 'S' ? 2.1 : 0);
      spill.position.set(dp.x + outX, fy + 0.03, dp.z + outZ);
      group.add(spill);

      const swMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 0.4 });
      const swMesh = new THREE.Mesh(switchGeo, swMat);
      swMesh.position.set(swX, fy + 1.32, swZ);
      group.add(swMesh);

      const lightState = { on: true, ledMat, spillMat, swMat, cx, fy, cz, room };
      roomLightsMap.set(room.id, lightState);

      physics.addInteractable({
        id: `LIGHT-${room.id}`,
        x: swX, y: fy, z: swZ,
        radius: 1.5,
        label: `Toggle Room Light (${room.code})`,
        onInteract: () => {
          lightState.on = !lightState.on;
          swMat.color.setHex(lightState.on ? 0x4ade80 : 0x64748b);
          swMat.emissiveIntensity = lightState.on ? 0.4 : 0;
          onLightToggle?.(room.id, lightState.on);
        }
      });
    }

    if (room.category === 'classroom') {
      const fd = getFrontDir(room.doorSide);
      // Place Tata ClassEdge Smart Board on front wall (opposite door)
      const sbX = cx + fd.fx * (rw * 0.5 - 0.14);
      const sbZ = cz + fd.fz * (rd * 0.5 - 0.14);
      const sb = new THREE.Mesh(smartBoardGeo, matLib.smartBoard);
      sb.position.set(sbX, fy + 1.65, sbZ);
      sb.rotation.y = fd.rotY;
      group.add(sb);

      // Interactive Smart Classroom Trigger (opens ShivVani OS)
      physics.addInteractable({
        id: `SMART-${room.id}`,
        x: cx,
        y: fy,
        z: cz,
        radius: 2.8,
        label: `Open ShivVani OS (${room.name})`,
        room,
        onInteract: () => {
          if (onOpenSmartboard) onOpenSmartboard(room);
          else onInteract({ tag: `TATA CLASSEDGE • ${room.code}`, title: room.name, body: `<p>${room.description}</p>` });
        }
      });

      // Teacher Podium near front
      pushMat(deskTopMats, cx + fd.fx * (rw * 0.25), fy + 0.78, cz + fd.fz * (rd * 0.28), 0, fd.rotY, 0, 1.1, 1, 0.55);
      pushMat(deskLegMats, cx + fd.fx * (rw * 0.25), fy + 0.39, cz + fd.fz * (rd * 0.28), 0, fd.rotY, 0, 1.0, 1, 0.5);

      // Rows of student desks (3 cols x 3 rows = 9 dual desks = 18-24 seats)
      const spanX = rw - 2.0;
      const spanZ = rd - 2.2;
      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          const dx = cx + c * (spanX * 0.33);
          const dz = cz + r * (spanZ * 0.28) - fd.fz * 0.45;
          pushMat(deskTopMats, dx, fy + 0.72, dz, 0, fd.rotY, 0, 1.0, 1, 0.48);
          pushMat(deskLegMats, dx, fy + 0.36, dz, 0, fd.rotY, 0, 0.94, 1, 0.42);
          pushMat(chairRedMats, dx - 0.25, fy + 0.42, dz - fd.fz * 0.38, 0, fd.rotY, 0, 0.85, 0.85, 0.85);
          pushMat(chairRedMats, dx + 0.25, fy + 0.42, dz - fd.fz * 0.38, 0, fd.rotY, 0, 0.85, 0.85, 0.85);
        }
      }

      // Junior wing colorful kindergarten props
      if (room.tier === 'junior' && room.floor === 0) {
        const jMat = new THREE.MeshStandardMaterial({
          color: juniorColors[room.id.charCodeAt(2) % juniorColors.length],
          roughness: 0.5
        });
        addBox(group, 0.45, 0.45, 0.45, x1 + 0.5, fy + 0.225, z1 + 0.5, jMat);
        addBox(group, 0.35, 0.55, 0.35, x2 - 0.5, fy + 0.275, z1 + 0.5, matLib.busYellow);
      }

      // Indoor AC + 2 Ceiling Fans
      pushMat(indoorAcMats, cx, fy + 3.15, cz + fd.fz * (rd * 0.5 - 0.2), 0, fd.rotY, 0);
      for (const foff of [-1.2, 1.2]) {
        const fx = cx + (rw > rd ? foff : 0);
        const fz = cz + (rd >= rw ? foff : 0);
        pushMat(fanHubMats, fx, fy + WALL_HEIGHT - 0.32, fz);
        fanBladeGroups.push({ x: fx, y: fy + WALL_HEIGHT - 0.38, z: fz });
      }
    }

    // ==============================================================
    // 2. TOP-FLOOR AUDITORIUM (350 SEATS)
    // ==============================================================
    else if (room.category === 'auditorium') {
      // Grid drop-ceiling with LED panels, AC vents & ceiling fans
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), matLib.dropCeiling);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(cx, fy + WALL_HEIGHT - 0.05, cz);
      group.add(ceil);

      // Raised curved wooden stage on West side (X: -16.5..-11.2, Z: 13.5..27.5)
      addBox(group, 5.2, 0.85, 14.0, -14.0, fy + 0.425, 20.5, matLib.woodStage);
      const stageCurve = new THREE.Mesh(
        new THREE.CylinderGeometry(7.0, 7.0, 0.85, 24, 1, false, 0, Math.PI),
        matLib.woodStage
      );
      stageCurve.position.set(-11.4, fy + 0.425, 20.5);
      group.add(stageCurve);
      physics.addFloorSlab(-16.6, 13.5, -9.8, 27.5, fy + 0.85);
      physics.addRamp(-11.4, 18.5, -9.8, 22.5, 'x', fy + 0.85, fy);

      // Pull-down projector screen at front-left + ceiling-mounted projector
      addBox(group, 0.1, 2.4, 4.2, -16.2, fy + 2.3, 16.5, matLib.whitePillar);
      addBox(group, 0.08, 2.0, 3.8, -16.1, fy + 2.3, 16.5, matLib.smartBoard);
      addBox(group, 0.55, 0.25, 0.45, -7.5, fy + 3.45, 20.5, matLib.whitePillar);

      // Black overhead lighting truss with spotlights
      addBox(group, 0.25, 0.25, 13.5, -9.0, fy + 3.35, 20.5, matLib.darkGreyMetal);
      for (let lz = 14.5; lz <= 26.5; lz += 1.5) {
        addBox(group, 0.22, 0.24, 0.22, -9.0, fy + 3.12, lz, matLib.screenGlow);
      }

      // Thick square white-and-grey-marble structural pillars (exact match to photos!)
      for (const [px, pz] of [[-5.0, 16.2], [-5.0, 24.8], [3.5, 16.2], [3.5, 24.8]]) {
        addBox(group, 0.65, 1.5, 0.65, px, fy + 0.75, pz, matLib.marbleTrim);
        addBox(group, 0.62, WALL_HEIGHT - 1.5, 0.62, px, fy + 1.5 + (WALL_HEIGHT - 1.5) * 0.5, pz, matLib.whitePillar);
        physics.addBoxCollider(px - 0.35, fy, pz - 0.35, px + 0.35, fy + WALL_HEIGHT, pz + 0.35);
      }

      // Heavy black curtains along courtyard & street windows
      for (let wz = 0; wz < 5; wz++) {
        const wx = -13 + wz * 5.2;
        addBox(group, 1.8, 3.0, 0.08, wx, fy + 2.1, 12.25, matLib.blackCurtain);
        addBox(group, 1.8, 3.0, 0.08, wx, fy + 2.1, 28.75, matLib.blackCurtain);
      }

      // Wooden sound/control booth at East back (X: 10.2..13.5, Z: 18.5..22.5)
      addBox(group, 3.2, 2.5, 4.0, 11.9, fy + 1.25, 20.5, matLib.woodDoor);
      addBox(group, 0.12, 1.0, 2.6, 10.3, fy + 1.5, 20.5, matLib.clearGlass);
      physics.addBoxCollider(10.2, fy, 18.5, 13.6, fy + 2.6, 22.5);

      // 350 SEATS: Front row = 16 black cushioned VIP chairs; 14 rows x 24 red chairs (with center aisle) = 336 -> 352 total (trim 2 = exact 350!)
      for (let i = 0; i < 16; i++) {
        const sz = 13.5 + i * 0.88 + (i >= 8 ? 0.8 : 0);
        pushMat(chairBlackMats, -8.5, fy + 0.45, sz, 0, -Math.PI * 0.5, 0, 1.05, 1.05, 1.05);
      }
      let redCount = 0;
      for (let row = 0; row < 15 && redCount < 334; row++) {
        const rx = -7.2 + row * 1.1;
        for (let col = 0; col < 24 && redCount < 334; col++) {
          const rz = 13.2 + col * 0.58 + (col >= 12 ? 1.1 : 0);
          // Skip pillar footprints
          if (
            (Math.abs(rx - -5.0) < 0.6 && (Math.abs(rz - 16.2) < 0.6 || Math.abs(rz - 24.8) < 0.6)) ||
            (Math.abs(rx - 3.5) < 0.6 && (Math.abs(rz - 16.2) < 0.6 || Math.abs(rz - 24.8) < 0.6))
          ) {
            continue;
          }
          pushMat(chairRedMats, rx, fy + 0.42, rz, 0, -Math.PI * 0.5, 0, 0.82, 0.85, 0.82);
          redCount++;
        }
      }

      // Ceiling fans inside auditorium
      for (const fx of [-10, -2, 6]) {
        for (const fz of [15.5, 20.5, 25.5]) {
          pushMat(fanHubMats, fx, fy + WALL_HEIGHT - 0.35, fz);
          fanBladeGroups.push({ x: fx, y: fy + WALL_HEIGHT - 0.4, z: fz });
        }
      }

      physics.addInteractable({
        id: 'AUDITORIUM-STAGE',
        x: -11.5,
        y: fy + 0.85,
        z: 20.5,
        radius: 3.5,
        label: 'Auditorium Stage, Lighting Truss & Projector',
        room,
        onInteract: () =>
          onInteract({
            tag: 'TOP-FLOOR AUDITORIUM • 350 SEATS',
            title: 'Shiv Vani Senior Auditorium',
            body: '<p>Located directly above the Ground Assembly Stage on the 3rd Floor of the Red-and-White Feature Wing, connected via the Red Corner Staircase Tower.</p><ul><li><b>Seating:</b> 334 Red Molded Chairs + 16 Front-Row Black VIP Chairs (350 Capacity).</li><li><b>AV & Lighting:</b> Overhead truss spotlights, ceiling projector, pull-down screen, and rear wooden Sound Control Booth.</li></ul>'
          })
      });
    }

    // ==============================================================
    // 3. ALL 11 LABORATORIES
    // ==============================================================
    else if (room.category === 'lab') {
      if (room.labType === 'computer') {
        // 42–44 desktop PCs in rows
        const cols = 7;
        const rows = 6;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const px = x1 + 1.2 + c * ((rw - 2.4) / (cols - 1));
            const pz = z1 + 1.0 + r * ((rd - 1.8) / (rows - 1));
            pushMat(deskTopMats, px, fy + 0.72, pz, 0, 0, 0, 0.95, 1, 0.55);
            pushMat(monitorMats, px, fy + 1.02, pz - 0.1, 0, 0, 0, 1, 1, 1);
            pushMat(chairBlackMats, px, fy + 0.42, pz + 0.35, 0, Math.PI, 0, 0.78, 0.85, 0.78);
          }
        }
      } else {
        // Long lab experiment benches for Physics, Chem, Bio, Bio-Tech, Geo, Math, Future Skill
        const numBenches = rw > rd ? 3 : 2;
        for (let b = 0; b < numBenches; b++) {
          const bx = rw > rd ? x1 + 1.8 + b * ((rw - 3.6) / Math.max(1, numBenches - 1)) : cx;
          const bz = rw > rd ? cz : z1 + 2.5 + b * ((rd - 5.0) / Math.max(1, numBenches - 1));
          const bw = rw > rd ? 1.2 : rw - 2.0;
          const bd = rw > rd ? rd - 2.2 : 1.3;
          addBox(group, bw, 0.86, bd, bx, fy + 0.43, bz, matLib.granite);
          physics.addBoxCollider(bx - bw * 0.5, fy, bz - bd * 0.5, bx + bw * 0.5, fy + 0.9, bz + bd * 0.5);

          // Apparatus on bench top
          if (room.labType === 'chemistry') {
            addBox(group, 0.35, 0.55, 0.35, bx - 0.3, fy + 1.15, bz, matLib.clearGlass); // distillation column
            addBox(group, 0.28, 0.25, 0.28, bx + 0.3, fy + 1.0, bz, matLib.steelPipe); // centrifuge / balance
            addBox(group, 0.22, 0.28, 0.16, bx, fy + 1.0, bz + 0.3, matLib.redChair); // MSDS binder
          } else if (room.labType === 'biology' || room.labType === 'biotech') {
            for (let m = -1; m <= 1; m++) {
              addBox(group, 0.18, 0.38, 0.22, bx + m * 0.5, fy + 1.05, bz, matLib.darkGreyMetal); // microscopes
              addBox(group, 0.16, 0.26, 0.16, bx + m * 0.5, fy + 1.0, bz + 0.35, matLib.greenCanopy); // specimen jars
            }
          } else if (room.labType === 'geography') {
            const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), matLib.blueGlass);
            globe.position.set(bx, fy + 1.2, bz);
            group.add(globe);
          } else if (room.labType === 'math') {
            const pyr = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 4), matLib.busYellow);
            pyr.position.set(bx, fy + 1.1, bz);
            group.add(pyr);
          } else if (room.labType === 'future') {
            addBox(group, 0.45, 0.48, 0.45, bx - 0.5, fy + 1.1, bz, matLib.darkGreyMetal); // 3D printer
            pushMat(monitorMats, bx + 0.5, fy + 1.1, bz);
          } else if (room.labType === 'physics') {
            addBox(group, 0.8, 0.16, 0.2, bx, fy + 0.96, bz, matLib.steelPipe); // optical bench
          }
        }
      }

      physics.addInteractable({
        id: `LAB-${room.id}`,
        x: cx,
        y: fy,
        z: cz,
        radius: 3.0,
        label: `Inspect ${room.name}`,
        room,
        onInteract: () =>
          onInteract({
            tag: `LABORATORY • ${room.code}`,
            title: room.name,
            body: `<p>${room.description}</p><p><b>Wing:</b> ${room.wing} • <b>Area:</b> ~${Math.round(rw * rd)} sq. m</p>`
          })
      });
    }

    // ==============================================================
    // 4. LIBRARIES (20,000+ Books Aesthetic)
    // ==============================================================
    else if (room.category === 'library') {
      const shelves = Math.floor((rw - 3.5) / 2.2);
      for (let s = 0; s < shelves; s++) {
        const sx = x1 + 1.8 + s * 2.2;
        addBox(group, 0.45, 2.2, rd - 2.2, sx, fy + 1.1, cz, matLib.woodDoor);
        physics.addBoxCollider(sx - 0.25, fy, cz - (rd - 2.2) * 0.5, sx + 0.25, fy + 2.2, cz + (rd - 2.2) * 0.5);
        for (let sh = 0; sh < 4; sh++) {
          pushMat(bookMats, sx, fy + 0.45 + sh * 0.48, cz, 0, 0, 0, 0.5, 1, (rd - 2.4) * 0.9);
        }
      }
      // Issue/return desk
      addBox(group, 2.2, 1.0, 0.8, x2 - 1.5, fy + 0.5, cz, matLib.deskWood);
      pushMat(monitorMats, x2 - 1.5, fy + 1.25, cz);

      physics.addInteractable({
        id: `LIB-${room.id}`,
        x: x2 - 1.5,
        y: fy,
        z: cz,
        radius: 2.6,
        label: `Library Issue / Return Counter (${room.name})`,
        room,
        onInteract: () =>
          onInteract({
            tag: `LIBRARY • ${room.code}`,
            title: room.name,
            body: `<p>${room.description}</p><p>Collection includes 20,000+ textbooks, encyclopedias, periodicals, and competitive exam references.</p>`
          })
      });
    }

    // ==============================================================
    // 5. CONFERENCE ROOM, MUSIC CENTRE, ART, NCC, ADMIN, CLINIC, CAFETERIA
    // ==============================================================
    else if (room.category === 'conference') {
      addBox(group, rw - 4.0, 0.78, 2.2, cx, fy + 0.39, cz, matLib.woodDoor);
      physics.addBoxCollider(cx - (rw - 4) * 0.5, fy, cz - 1.1, cx + (rw - 4) * 0.5, fy + 0.85, cz + 1.1);
      addBox(group, 0.1, 1.6, 3.2, x1 + 0.2, fy + 1.8, cz, matLib.smartBoard);
      for (let i = 0; i < 16; i++) {
        const bx = x1 + 2.3 + i * ((rw - 4.6) / 15);
        pushMat(chairBlackMats, bx, fy + 0.44, cz - 1.55, 0, 0, 0, 0.9, 0.95, 0.9);
        pushMat(chairBlackMats, bx, fy + 0.44, cz + 1.55, 0, Math.PI, 0, 0.9, 0.95, 0.9);
      }
      physics.addInteractable({
        id: 'CONF-TABLE',
        x: cx,
        y: fy,
        z: cz,
        radius: 3.0,
        label: '50-Seat Boardroom & Presentation Screen',
        room,
        onInteract: () =>
          onInteract({
            tag: 'EXECUTIVE CONFERENCE ROOM',
            title: room.name,
            body: `<p>${room.description}</p>`
          })
      });
    } else if (room.category === 'music') {
      // Instrument props per room type
      if (room.subType === 'dance') {
        // Mirrored wall on East back wall!
        const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.92, roughness: 0.06 });
        addBox(group, 0.08, 2.4, rd - 0.6, x2 - 0.14, fy + 1.4, cz, mirrorMat);
      } else if (room.subType === 'tabla') {
        for (const tz of [-0.4, 0.4]) {
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12), matLib.woodStage);
          drum.position.set(cx, fy + 0.21, cz + tz);
          group.add(drum);
        }
      } else if (room.subType === 'guitar' || room.subType === 'sitar') {
        for (const gz of [-0.7, 0.7]) {
          addBox(group, 0.2, 1.15, 0.42, cx + 0.8, fy + 0.65, cz + gz, matLib.woodStage);
        }
      } else if (room.subType === 'band') {
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 16), matLib.redChair);
        drum.position.set(cx, fy + 0.45, cz);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 12), brassMat);
        horn.position.set(cx + 0.9, fy + 1.0, cz + 0.5);
        group.add(drum, horn);
      } else {
        addBox(group, 0.9, 0.55, 0.5, cx, fy + 0.4, cz, matLib.woodDoor); // harmonium
      }
      physics.addInteractable({
        id: `MUS-${room.id}`,
        x: cx,
        y: fy,
        z: cz,
        radius: 2.2,
        label: `Explore ${room.name}`,
        room,
        onInteract: () =>
          onInteract({
            tag: 'MUSIC & PERFORMING ARTS CENTRE',
            title: room.name,
            body: `<p>${room.description}</p>`
          })
      });
    } else if (room.category === 'special') {
      if (room.subType === 'ncc') {
        const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), matLib.houseBoard);
        board.position.set(x2 - 0.15, fy + 1.7, cz);
        board.rotation.y = -Math.PI * 0.5;
        group.add(board);
      } else {
        // Art easels
        for (const az of [-1.5, 0, 1.5]) {
          addBox(group, 0.5, 1.4, 0.7, cx + 0.6, fy + 0.7, cz + az, matLib.deskWood);
        }
      }
      physics.addInteractable({
        id: `SPEC-${room.id}`,
        x: cx,
        y: fy,
        z: cz,
        radius: 2.5,
        label: `Inspect ${room.name}`,
        room,
        onInteract: () =>
          onInteract({
            tag: 'CO-CURRICULAR ZONE',
            title: room.name,
            body: `<p>${room.description}</p>`
          })
      });
    } else if (room.category === 'cafeteria') {
      addBox(group, rw - 2.0, 1.05, 0.9, cx, fy + 0.525, z2 - 1.2, matLib.marbleTrim);
      const menu = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.8), matLib.menuBoard);
      menu.position.set(cx, fy + 2.2, z2 - 0.16);
      menu.rotation.y = Math.PI;
      group.add(menu);
      for (let tx = -1; tx <= 1; tx++) {
        addBox(group, 1.8, 0.75, 0.9, cx + tx * 3.8, fy + 0.375, cz - 1.0, matLib.deskWood);
      }
      physics.addInteractable({
        id: 'CAFE-COUNTER',
        x: cx,
        y: fy,
        z: cz,
        radius: 3.2,
        label: 'School Cafeteria Menu & Counter',
        room,
        onInteract: () =>
          onInteract({
            tag: 'SCHOOL CAFETERIA',
            title: room.name,
            body: `<p>${room.description}</p><ul><li>Fresh Seasonal Fruit Bowl — ₹30</li><li>Grilled Veg Sandwich — ₹35</li><li>Fresh Lime / Orange Juice — ₹25</li></ul>`
          })
      });
    } else if (room.category === 'clinic') {
      addBox(group, 1.9, 0.6, 0.9, cx - 1.2, fy + 0.3, cz - 1.5, matLib.porcelain);
      addBox(group, 1.9, 0.6, 0.9, cx + 1.2, fy + 0.3, cz - 1.5, matLib.porcelain);
      addBox(group, 1.4, 0.75, 0.75, cx, fy + 0.375, cz + 1.8, matLib.deskWood);
      addBox(group, 0.6, 0.9, 0.25, x1 + 0.2, fy + 1.6, cz, matLib.redChair); // First-aid cabinet
      physics.addInteractable({
        id: 'CLINIC-DESK',
        x: cx,
        y: fy,
        z: cz,
        radius: 2.8,
        label: 'Medical Clinic & First-Aid Station',
        room,
        onInteract: () =>
          onInteract({
            tag: 'MEDICAL INFIRMARY',
            title: room.name,
            body: `<p>${room.description}</p>`
          })
      });
    } else if (room.category === 'admin') {
      addBox(group, 2.0, 0.8, 0.85, cx, fy + 0.4, cz, matLib.woodDoor);
      pushMat(monitorMats, cx - 0.3, fy + 1.05, cz);
      pushMat(chairBlackMats, cx, fy + 0.45, cz + 0.75, 0, Math.PI, 0, 1, 1, 1);
      physics.addInteractable({
        id: `ADM-${room.id}`,
        x: cx,
        y: fy,
        z: cz,
        radius: 2.6,
        label: room.id === 'ADMIN-RECEPTION' ? 'Open Reception Computer (Logs & CCTV)' : `${room.name}`,
        room,
        onInteract: () => {
          if (room.id === 'ADMIN-RECEPTION' && onOpenReceptionPC) {
            onOpenReceptionPC();
          } else {
            onInteract({
              tag: 'ADMINISTRATION ZONE',
              title: room.name,
              body: `<p>${room.description}</p>`
            });
          }
        }
      });

      // Secret Ventilation Grate low on wall behind Ground Floor Reception Desk
      if (room.id === 'ADMIN-RECEPTION') {
        addBox(group, 0.92, 0.68, 0.08, cx, fy + 0.42, z2 - 0.1, matLib.darkGreyMetal);
        for (let vy = 0.22; vy <= 0.62; vy += 0.1) {
          addBox(group, 0.78, 0.03, 0.1, cx, fy + vy, z2 - 0.1, matLib.steelPipe);
        }
        physics.addInteractable({
          id: 'RECEPTION-VENT',
          x: cx,
          y: fy,
          z: z2 - 0.55,
          radius: 1.85,
          label: 'Inspect Metal Vent Grate',
          onInteract: () => onEnterVent?.()
        });
      }
    } else if (room.category === 'washroom') {
      // Tiled washroom floor & bright ceiling LED strip
      const tileMat = new THREE.MeshStandardMaterial({
        color: room.gender === 'girls' ? 0xfce7f3 : 0xe0f2fe,
        roughness: 0.35
      });
      addBox(group, rw - 0.3, 0.03, rd - 0.3, cx, fy + 0.015, cz, tileMat);
      addBox(group, 0.5, 0.06, rd - 2.0, cx, fy + WALL_HEIGHT - 0.06, cz, matLib.screenGlow);

      // Individual cubicles with doors & porcelain commodes (57 toilets total!)
      const count = room.toilets;
      const stallSpan = (rd - 1.8) / count;
      for (let i = 0; i < count; i++) {
        const tz = z1 + 1.2 + (i + 0.5) * stallSpan;
        addBox(group, 1.4, 2.0, 0.06, x1 + 0.8, fy + 1.0, tz + stallSpan * 0.48, matLib.marbleTrim);
        addBox(group, 0.05, 1.85, stallSpan * 0.72, x1 + 1.48, fy + 1.0, tz, matLib.woodDoor);
        addBox(group, 0.42, 0.42, 0.52, x1 + 0.35, fy + 0.21, tz, matLib.porcelain);
      }
      // Washbasin counter, chrome taps & full mirror
      addBox(group, 0.6, 0.8, rd - 2.4, x2 - 0.4, fy + 0.4, cz, matLib.porcelain);
      const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.9, roughness: 0.08 });
      addBox(group, 0.05, 1.1, rd - 2.6, x2 - 0.16, fy + 1.55, cz, mirrorMat);
      for (let t = -1.5; t <= 1.5; t += 1.0) {
        addBox(group, 0.14, 0.12, 0.08, x2 - 0.35, fy + 0.88, cz + t, matLib.steelPipe);
      }
    }
  }

  // ==============================================================
  // COMMIT ALL INSTANCED MESHES FOR 60 FPS RENDERING
  // ==============================================================
  const commitInst = (geo, mat, matrices, castShadow = false) => {
    if (!matrices.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    group.add(inst);
  };

  commitInst(new THREE.BoxGeometry(1.0, 0.06, 0.85), matLib.deskWood, deskTopMats);
  commitInst(new THREE.BoxGeometry(0.9, 0.68, 0.75), matLib.deskFrame, deskLegMats);
  commitInst(new THREE.BoxGeometry(0.46, 0.82, 0.46), matLib.redChair, chairRedMats);
  commitInst(new THREE.BoxGeometry(0.5, 0.88, 0.5), matLib.blackLeather, chairBlackMats);
  commitInst(new THREE.BoxGeometry(0.48, 0.34, 0.05), matLib.screenGlow, monitorMats);
  commitInst(new THREE.BoxGeometry(0.6, 0.36, 1.0), matLib.busYellow, bookMats);
  commitInst(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 8), matLib.whitePillar, fanHubMats);
  commitInst(new THREE.BoxGeometry(1.05, 0.28, 0.22), matLib.acWhite, indoorAcMats);

  // Rotating Ceiling Fan Blades (single InstancedMesh updated cleanly each frame!)
  const fanBladeGeo = new THREE.BoxGeometry(1.25, 0.025, 0.12);
  const fanInst = new THREE.InstancedMesh(fanBladeGeo, matLib.whitePillar, fanBladeGroups.length * 2);
  group.add(fanInst);

  // Group per-room props by floor for Floor-Level Interior Culling (hide floors 2+ away)
  const floorGroups = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const toBucket = [];
  for (const ch of group.children) {
    if (ch.isInstancedMesh) continue;
    toBucket.push(ch);
  }
  for (const ch of toBucket) {
    const f = Math.max(0, Math.min(3, Math.floor((ch.position.y + 0.5) / 4.2)));
    group.remove(ch);
    floorGroups[f].add(ch);
  }
  for (const fg of floorGroups) group.add(fg);

  const updateFloorCulling = (playerY) => {
    const pf = Math.max(0, Math.min(3, Math.floor((playerY + 0.5) / 4.2)));
    for (let f = 0; f < 4; f++) {
      floorGroups[f].visible = Math.abs(f - pf) <= 1;
    }
  };

  scene.add(group);

  const updateFans = (timeSec) => {
    const angle = timeSec * 4.5;
    for (let i = 0; i < fanBladeGroups.length; i++) {
      const f = fanBladeGroups[i];
      dummy.position.set(f.x, f.y, f.z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      fanInst.setMatrixAt(i * 2, dummy.matrix);
      dummy.rotation.set(0, angle + Math.PI * 0.5, 0);
      dummy.updateMatrix();
      fanInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    fanInst.instanceMatrix.needsUpdate = true;
  };

  const setRoomLight = (roomId, on) => {
    const st = roomLightsMap.get(roomId);
    if (!st) return;
    st.on = Boolean(on);
    st.swMat.color.setHex(st.on ? 0x4ade80 : 0x64748b);
    st.swMat.emissiveIntensity = st.on ? 0.4 : 0;
  };

  const updateRoomLights = (playerPos, nightFactor) => {
    // Update ceiling LEDs & additive corridor light-spill decals
    const litCandidates = [];
    for (const st of roomLightsMap.values()) {
      st.ledMat.emissiveIntensity = st.on ? (0.7 + nightFactor * 1.1) : 0.02;
      st.spillMat.opacity = st.on ? nightFactor * 0.5 : 0;
      if (st.on) {
        const dx = st.cx - playerPos.x;
        const dy = (st.fy - playerPos.y) * 2.2;
        const dz = st.cz - playerPos.z;
        litCandidates.push({ st, d2: dx * dx + dy * dy + dz * dz });
      }
    }

    litCandidates.sort((a, b) => a.d2 - b.d2);
    const baseIntensity = 0.55 + nightFactor * 2.2;
    for (let i = 0; i < pooledLights.length; i++) {
      const cand = litCandidates[i];
      if (cand && cand.d2 < 650) {
        pooledLights[i].position.set(cand.st.cx, cand.st.fy + 3.2, cand.st.cz);
        pooledLights[i].intensity = baseIntensity;
      } else {
        pooledLights[i].intensity = 0;
      }
    }
  };

  return { group, updateFans, setRoomLight, updateRoomLights, updateFloorCulling };
}
