import * as THREE from 'three';

function addBox(parent, w, h, d, x, y, z, mat, castShadow = true, receiveShadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function addContactShadow(parent, x, y, z, w, d, matLib) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), matLib.contactShadow);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.02, z);
  parent.add(m);
}

function addTree(parent, x, z, scale = 1, matLib) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.28 * scale, 2.8 * scale, 8),
    matLib.woodDoor
  );
  trunk.position.y = 1.4 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const crownOffsets = [
    [0, 3.6, 0, 1.45],
    [-0.7, 3.1, 0.5, 1.05],
    [0.7, 3.2, -0.4, 1.1],
    [0.1, 4.3, 0.2, 1.0]
  ];
  for (const [cx, cy, cz, r] of crownOffsets) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), matLib.foliageGreen);
    leaf.position.set(cx * scale, cy * scale, cz * scale);
    leaf.castShadow = true;
    g.add(leaf);
  }
  addContactShadow(g, 0, 0, 0, 2.8 * scale, 2.8 * scale, matLib);
  parent.add(g);
}

function addPottedPlant(parent, x, y, z, matLib, scale = 1) {
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.17 * scale, 0.38 * scale, 10),
    matLib.potTerracotta
  );
  pot.position.set(x, y + 0.19 * scale, z);
  pot.castShadow = true;
  parent.add(pot);

  const bush = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.32 * scale, 1),
    matLib.foliageGreen
  );
  bush.position.set(x, y + 0.55 * scale, z);
  bush.castShadow = true;
  parent.add(bush);
  addContactShadow(parent, x, y, z, 0.75 * scale, 0.75 * scale, matLib);
}

function addMotorcycle(parent, x, z, rotY, colorHex, matLib) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.6 });
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12);
  wheelGeo.rotateZ(Math.PI / 2);

  const w1 = new THREE.Mesh(wheelGeo, matLib.blackLeather);
  w1.position.set(0, 0.28, 0.55);
  const w2 = new THREE.Mesh(wheelGeo, matLib.blackLeather);
  w2.position.set(0, 0.28, -0.55);
  g.add(w1, w2);

  addBox(g, 0.24, 0.36, 1.15, 0, 0.55, 0, bodyMat);
  addBox(g, 0.28, 0.14, 0.55, 0, 0.78, -0.15, matLib.blackLeather);
  addBox(g, 0.62, 0.05, 0.05, 0, 0.92, 0.42, matLib.steelPipe);
  parent.add(g);
}

function addSchoolBus(parent, x, z, matLib, physics) {
  const bus = new THREE.Group();
  bus.position.set(x, 0, z);
  // Facing East (+X) out of the open ground bay
  addBox(bus, 7.6, 2.1, 2.35, 0, 1.55, 0, matLib.busYellow);
  addBox(bus, 7.7, 0.18, 2.4, 0, 2.65, 0, matLib.whiteConcrete);
  // Black stripe & windows
  addBox(bus, 7.64, 0.75, 2.38, 0, 1.95, 0, matLib.granite);
  // Front windshield
  addBox(bus, 0.12, 0.9, 2.1, 3.82, 1.92, 0, matLib.blueGlass);
  // Grill & headlights
  addBox(bus, 0.12, 0.5, 1.2, 3.82, 0.9, 0, matLib.darkGreyMetal);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.6 });
  addBox(bus, 0.14, 0.22, 0.3, 3.83, 0.88, -0.82, headMat);
  addBox(bus, 0.14, 0.22, 0.3, 3.83, 0.88, 0.82, headMat);
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 12);
  rimGeo.rotateX(Math.PI / 2);
  for (const wx of [-2.2, 2.2]) {
    for (const wz of [-1.05, 1.05]) {
      const w = new THREE.Mesh(wheelGeo, matLib.blackLeather);
      w.position.set(wx, 0.46, wz);
      const r = new THREE.Mesh(rimGeo, matLib.steelPipe);
      r.position.set(wx, 0.46, wz);
      bus.add(w, r);
    }
  }
  addContactShadow(bus, 0, 0, 0, 8.2, 2.9, matLib);
  // School signboard on side
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.55), matLib.signboard);
  sign.position.set(0, 1.2, 1.2);
  bus.add(sign);

  parent.add(bus);
  physics.addBoxCollider(x - 3.9, 0, z - 1.3, x + 3.9, 2.8, z + 1.3);
}

function addPrivateVan(parent, x, z, matLib, physics) {
  const van = new THREE.Group();
  van.position.set(x, 0, z);
  addBox(van, 3.8, 1.45, 1.75, 0, 1.05, 0, matLib.whitePillar);
  addBox(van, 3.84, 0.55, 1.78, 0, 1.35, 0, matLib.blueGlass);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-1.2, 1.2]) {
    for (const wz of [-0.82, 0.82]) {
      const w = new THREE.Mesh(wheelGeo, matLib.blackLeather);
      w.position.set(wx, 0.32, wz);
      van.add(w);
    }
  }
  parent.add(van);
  physics.addBoxCollider(x - 2.0, 0, z - 0.95, x + 2.0, 2.0, z + 0.95);
}

export function buildCampusExterior(scene, matLib, physics, onInteract, dayNight, audio) {
  const group = new THREE.Group();
  group.name = 'CampusExterior';

  // 1. Ground Base Terrain, Road & Sidewalks
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.95 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.04;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Front Street (Palam-Dabri Road) & Sidewalk
  addBox(group, 120, 0.06, 9.0, 0, -0.02, 39.5, matLib.asphalt, false, true);
  addBox(group, 100, 0.1, 5.8, 0, 0.02, 32.0, matLib.sidewalk, false, true);
  // Road dashed markings
  for (let x = -45; x <= 45; x += 6) {
    addBox(group, 3.0, 0.02, 0.18, x, 0.02, 39.5, matLib.whitePillar, false, false);
  }

  // Back Gate Private-Van Drop-off Lane
  addBox(group, 80, 0.08, 9.0, 0, 0.0, -33.5, matLib.asphalt, false, true);
  addPrivateVan(group, 5.5, -33.2, matLib, physics);

  // Sidewalk Trees & Motorcycles (svms gate.jpeg)
  addTree(group, -15.5, 33.4, 1.25, matLib);
  addTree(group, -0.5, 33.6, 1.35, matLib);
  addTree(group, 9.5, 33.4, 1.2, matLib);
  addTree(group, 21.0, 33.4, 1.3, matLib);
  addMotorcycle(group, 3.2, 33.2, 0.4, 0x111827, matLib);
  addMotorcycle(group, 5.0, 33.3, 0.35, 0x991b1b, matLib);

  // Hanging White-and-Green School Signboard (svms gate.jpeg)
  addBox(group, 0.14, 3.6, 0.14, 2.8, 1.8, 33.2, matLib.darkGreyMetal);
  addBox(group, 2.2, 0.1, 0.1, 3.8, 3.55, 33.2, matLib.darkGreyMetal);
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.08), matLib.signboard);
  signMesh.position.set(4.1, 2.85, 33.2);
  signMesh.castShadow = true;
  group.add(signMesh);

  // 2. Front Perimeter Wall & Dark Grey Slatted Sliding Main Gate (svms gate.jpeg)
  // Left wall (-32 to -10.5) & Right wall (-1.2 to +32)
  addBox(group, 21.5, 2.6, 0.35, -21.25, 1.3, 29.15, matLib.granite);
  physics.addBoxCollider(-32.0, 0, 28.95, -10.5, 3.0, 29.4);
  addBox(group, 33.2, 2.6, 0.35, 15.4, 1.3, 29.15, matLib.granite);
  physics.addBoxCollider(-1.2, 0, 28.95, 32.0, 3.0, 29.4);

  // Sliding Main Gate Panel (spans X: -10.5 to -4.5, slid partway open by default so player can walk in)
  const gateGroup = new THREE.Group();
  const gateClosedX = -7.5;
  const gateOpenX = -11.4; // slid left along wall so breezeway is passable
  let gateOpen = true;
  gateGroup.position.set(gateOpenX, 0, 29.15);

  addBox(gateGroup, 6.0, 0.14, 0.12, 0, 2.55, 0, matLib.darkGreyMetal);
  addBox(gateGroup, 6.0, 0.14, 0.12, 0, 0.12, 0, matLib.darkGreyMetal);
  for (let gx = -2.85; gx <= 2.85; gx += 0.22) {
    addBox(gateGroup, 0.08, 2.45, 0.06, gx, 1.34, 0, matLib.darkGreyMetal);
  }
  // Circular silver/white School Emblem on left panel of gate
  const emblemFront = new THREE.Mesh(new THREE.CircleGeometry(0.88, 32), matLib.emblem);
  emblemFront.position.set(-1.35, 1.45, 0.07);
  const emblemBack = new THREE.Mesh(new THREE.CircleGeometry(0.88, 32), matLib.emblem);
  emblemBack.rotation.y = Math.PI;
  emblemBack.position.set(-1.35, 1.45, -0.07);
  gateGroup.add(emblemFront, emblemBack);
  group.add(gateGroup);

  const gateColIdx = physics.addBoxCollider(-10.5, 0, 29.0, -4.5, 2.7, 29.35, !gateOpen);
  physics.addInteractable({
    id: 'MAIN-GATE',
    x: -7.5,
    y: 0,
    z: 29.5,
    radius: 3.6,
    label: 'Slide Main Gate (Open / Close)',
    onInteract: () => {
      gateOpen = !gateOpen;
      gateGroup.position.x = gateOpen ? gateOpenX : gateClosedX;
      physics.colliders[gateColIdx].active = !gateOpen;
    }
  });

  // Black-Granite Guard Booth immediately right of Main Gate (X: -4.2 to -1.2, Z: 29.0 to 31.6)
  addBox(group, 3.0, 2.8, 2.6, -2.7, 1.4, 30.3, matLib.granite);
  // Grey metal door & security window
  addBox(group, 0.9, 2.05, 0.08, -3.5, 1.05, 31.62, matLib.darkGreyMetal);
  addBox(group, 0.95, 0.85, 0.08, -2.0, 1.55, 31.62, matLib.blueGlass);
  // Wall lantern on Guard Booth
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.1 });
  addBox(group, 0.22, 0.34, 0.22, -4.25, 2.1, 30.9, lanternMat);
  physics.addBoxCollider(-4.25, 0, 29.0, -1.15, 2.8, 31.65);

  physics.addInteractable({
    id: 'GUARD-BOOTH',
    x: -2.7,
    y: 0,
    z: 32.0,
    radius: 2.6,
    label: 'Security Guard Booth & Gate Register',
    onInteract: () =>
      onInteract({
        tag: 'SECURITY CHECKPOST',
        title: 'Main Gate Guard Booth',
        body: '<p>24×7 Security Desk beside the Main Gate on Palam-Dabri Road. All visitors sign the entry register and receive a Gate Pass from the Reception Desk inside.</p>'
      })
  });

  // 3. Entry Breezeway Tunnel (svms gate after.jpeg) — X: -10.5..-4.5, Z: 12..29
  const breezeGeo = new THREE.PlaneGeometry(6.0, 17.0);
  const bUv = breezeGeo.attributes.uv;
  for (let i = 0; i < bUv.count; i++) bUv.setXY(i, bUv.getX(i) * (6.0 / 2.4), bUv.getY(i) * (17.0 / 4.8));
  const breezeFloor = new THREE.Mesh(breezeGeo, matLib.breezewayFloor);
  breezeFloor.rotation.x = -Math.PI / 2;
  breezeFloor.position.set(-7.5, 0.02, 20.5);
  breezeFloor.receiveShadow = true;
  group.add(breezeFloor);

  // Red terracotta left wall (-10.5) & dark granite right wall (-4.5) with pillars
  addBox(group, 0.24, 3.9, 17.0, -10.5, 1.95, 20.5, matLib.terracotta);
  addBox(group, 0.24, 3.9, 17.0, -4.5, 1.95, 20.5, matLib.granite);
  for (let pz = 13.0; pz <= 28.0; pz += 5.0) {
    addBox(group, 0.45, 3.95, 0.45, -10.3, 1.98, pz, matLib.whitePillar);
    addBox(group, 0.45, 3.95, 0.45, -4.7, 1.98, pz, matLib.whitePillar);
    addPottedPlant(group, -9.85, 0, pz + 1.4, matLib, 0.9);
  }
  // Ceiling tube lights in breezeway (dim at night so flashlight stays essential)
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7ed, emissiveIntensity: 0.1 });
  dayNight?.registerNightFixture(tubeMat, 0.22);
  for (let pz = 14.5; pz <= 27.0; pz += 4.2) {
    addBox(group, 1.4, 0.08, 0.14, -7.5, 3.9, pz, tubeMat, false, false);
  }

  // Low stainless-steel double swing gates halfway through breezeway (Z = 22.0)
  const swingLeft = new THREE.Group();
  swingLeft.position.set(-10.1, 0, 22.0);
  const swingRight = new THREE.Group();
  swingRight.position.set(-4.9, 0, 22.0);
  const buildChromeWing = (g, dir) => {
    addBox(g, 2.35, 0.08, 0.06, dir * 1.18, 1.15, 0, matLib.steelPipe);
    addBox(g, 2.35, 0.08, 0.06, dir * 1.18, 0.2, 0, matLib.steelPipe);
    for (let i = 0.2; i <= 2.3; i += 0.26) {
      addBox(g, 0.04, 1.0, 0.04, dir * i, 0.68, 0, matLib.steelPipe);
    }
  };
  buildChromeWing(swingLeft, 1);
  buildChromeWing(swingRight, -1);
  // Start swung open into the breezeway so player walks right through
  let swingOpen = true;
  swingLeft.rotation.y = -Math.PI * 0.45;
  swingRight.rotation.y = Math.PI * 0.45;
  group.add(swingLeft, swingRight);
  const swingColIdx = physics.addBoxCollider(-10.2, 0, 21.85, -4.8, 1.25, 22.15, !swingOpen);

  physics.addInteractable({
    id: 'BREEZEWAY-SWING-GATE',
    x: -7.5,
    y: 0,
    z: 22.0,
    radius: 2.5,
    label: 'Toggle Steel Breezeway Swing Gates',
    onInteract: () => {
      swingOpen = !swingOpen;
      swingLeft.rotation.y = swingOpen ? -Math.PI * 0.45 : 0;
      swingRight.rotation.y = swingOpen ? Math.PI * 0.45 : 0;
      physics.colliders[swingColIdx].active = !swingOpen;
    }
  });

  // 4. Central Courtyard (X: -14..+14, Z: -12..+12) with world-scale square tiles
  const courtGeo = new THREE.PlaneGeometry(34, 30);
  const cUv = courtGeo.attributes.uv;
  for (let i = 0; i < cUv.count; i++) cUv.setXY(i, cUv.getX(i) * 7, cUv.getY(i) * 6);
  const court = new THREE.Mesh(courtGeo, matLib.courtyardFloor);
  court.rotation.x = -Math.PI / 2;
  court.position.set(0, 0.006, 0);
  court.receiveShadow = true;
  group.add(court);

  // Courtyard sports court lines
  addBox(group, 14, 0.015, 0.12, 0, 0.02, 0, matLib.whitePillar, false, false);
  addBox(group, 0.12, 0.015, 18, 12.6, 0.02, 0, matLib.whitePillar, false, false);

  // Basketball Hoop at SE L-corner near Stage (X: 12.6, Z: 7.5)
  const hoop = new THREE.Group();
  hoop.position.set(12.8, 0, 7.6);
  addBox(hoop, 0.18, 3.4, 0.18, 0.5, 1.7, 0, matLib.darkGreyMetal);
  addBox(hoop, 0.9, 0.12, 0.14, 0.1, 3.1, 0, matLib.darkGreyMetal);
  addBox(hoop, 0.08, 1.05, 1.65, -0.35, 3.1, 0, matLib.clearGlass);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.03, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(-0.68, 2.85, 0);
  hoop.add(rim);
  group.add(hoop);
  physics.addBoxCollider(12.9, 0, 7.3, 13.6, 3.4, 7.9);

  // 5. Ground Assembly Stage & Green Translucent Canopy (svms2.jpeg, svms side.jpeg)
  // Stage: X: +1.0..+13.2, Z: +10.2..+14.8, Y: 0..0.95
  addBox(group, 12.2, 0.95, 4.6, 7.1, 0.475, 12.5, matLib.marbleTrim);
  physics.addBoxCollider(1.0, 0, 10.2, 13.2, 0.9, 14.8);
  physics.addFloorSlab(1.0, 10.2, 13.2, 14.8, 0.95);
  // Walkable steps up to stage on West side (X: 0.0..1.0)
  for (let s = 0; s < 4; s++) {
    const sx = 0.12 + s * 0.24;
    const sh = (s + 1) * 0.23;
    addBox(group, 0.24, sh, 2.8, sx, sh * 0.5, 12.5, matLib.stairStep);
  }
  physics.addRamp(0.0, 11.1, 1.0, 13.9, 'x', 0, 0.95);

  // Green metal pillars & translucent green canopy over Stage
  for (const px of [1.2, 7.1, 13.0]) {
    addBox(group, 0.12, 3.1, 0.12, px, 2.5, 10.45, matLib.greenMetal);
    addBox(group, 0.12, 3.1, 0.12, px, 2.5, 14.6, matLib.greenMetal);
  }
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.08, 4.7), matLib.greenCanopy);
  canopy.position.set(7.1, 4.05, 12.5);
  canopy.rotation.x = 0.06;
  group.add(canopy);
  // Green cross beams
  for (let bx = 1.4; bx <= 12.8; bx += 1.42) {
    addBox(group, 0.06, 0.08, 4.6, bx, 3.98, 12.5, matLib.greenMetal, false, false);
  }
  // Potted plants along Stage front edge
  for (let px = 1.6; px <= 12.6; px += 2.2) {
    addPottedPlant(group, px, 0.95, 10.45, matLib, 0.85);
  }
  // Double glass doors behind stage
  addBox(group, 2.8, 2.5, 0.1, 7.1, 2.2, 14.92, matLib.blueGlass);

  physics.addInteractable({
    id: 'ASSEMBLY-STAGE',
    x: 7.1,
    y: 0.95,
    z: 12.5,
    radius: 3.5,
    label: 'Morning Assembly Stage (Take Stairs Beside Stage to Auditorium)',
    onInteract: () =>
      onInteract({
        tag: 'COURTYARD LANDMARK',
        title: 'Ground Assembly Stage & Canopy',
        body: '<p>Raised grey-stone stage with green translucent canopy for morning assemblies and school celebrations.</p><p><b>Route Tip:</b> Walk just right of the stage into the <b>Red-Terracotta Corner Staircase Tower</b> and climb 3 flights straight up to the <b>350-Seat Top-Floor Auditorium</b>!</p>'
      })
  });

  // 6. Courtyard Greenery, Climbing Vines, Drinking Water Stations & Green/Blue Dustbins
  const courtyardTrees = [
    [-12.8, -10.5], [-12.8, -4.0], [-12.8, 2.0],
    [-8.0, -11.2], [6.5, -11.2], [11.5, -11.2]
  ];
  for (const [tx, tz] of courtyardTrees) {
    addPottedPlant(group, tx, 0, tz, matLib, 1.35);
  }
  // Climbing courtyard trees near White Wing columns (svms.jpeg)
  addTree(group, -13.0, -7.2, 0.85, matLib);
  addTree(group, 13.0, -7.2, 0.85, matLib);

  // Drinking-water stations (North & West walkways)
  for (const [wx, wz, rot] of [[-11.5, -12.6, 0], [11.5, -12.6, 0], [-14.4, -2.5, Math.PI / 2]]) {
    const ws = new THREE.Group();
    ws.position.set(wx, 0, wz);
    ws.rotation.y = rot;
    addBox(ws, 1.5, 1.05, 0.55, 0, 0.525, 0, matLib.steelPipe);
    addBox(ws, 1.54, 0.08, 0.6, 0, 1.06, 0, matLib.marbleTrim);
    group.add(ws);
    physics.addBoxCollider(wx - 0.8, 0, wz - 0.35, wx + 0.8, 1.2, wz + 0.35);
  }

  // Green & Blue Dustbins along ground walkways (svms2.jpeg, svms side.jpeg)
  const binPairs = [
    [-13.5, 10.5],
    [13.4, -10.5],
    [-4.0, -12.4],
    [4.0, -12.4],
    [-13.2, -11.5]
  ];
  for (const [bx, bz] of binPairs) {
    const gBin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.72, 12), matLib.binGreen);
    gBin.position.set(bx, 0.36, bz);
    const bBin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.72, 12), matLib.binBlue);
    bBin.position.set(bx + 0.55, 0.36, bz);
    group.add(gBin, bBin);
  }

  // 7. Yellow School Bus in West Ground Open Side Bay (svms side.jpeg)
  addSchoolBus(group, -22.2, 8.2, matLib, physics);

  // 8. Courtyard Benches under trees
  for (const [bx, bz] of [[-12.0, -7.2], [12.0, -7.2]]) {
    addBox(group, 0.55, 0.44, 1.6, bx, 0.22, bz, matLib.woodDoor);
    addBox(group, 0.08, 0.42, 1.6, bx - 0.24, 0.62, bz, matLib.darkGreyMetal);
    physics.addBoxCollider(bx - 0.3, 0, bz - 0.8, bx + 0.3, 0.85, bz + 0.8);
  }

  // 9. Waving Indian Tricolor Flagpole in Courtyard (X = 7.1, Z = 7.8)
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 6.2, 10), matLib.steelPipe);
  flagPole.position.set(7.1, 3.1, 7.8);
  addBox(group, 0.9, 0.45, 0.9, 7.1, 0.225, 7.8, matLib.marbleTrim);
  const flagGeo = new THREE.PlaneGeometry(1.5, 0.95, 10, 4);
  const flagMesh = new THREE.Mesh(flagGeo, matLib.tricolor);
  flagMesh.position.set(7.85, 5.65, 7.8);
  group.add(flagPole, flagMesh);
  physics.addBoxCollider(6.6, 0, 7.3, 7.6, 6.2, 8.3);

  // 10. Interactive School Bell near Ground Admin / Stage (X = 0.2, Y = 1.8, Z = 14.85)
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
  const bellMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.26, 12), bellMat);
  bellMesh.position.set(0.2, 1.85, 14.82);
  group.add(bellMesh);
  physics.addInteractable({
    id: 'SCHOOL-BELL',
    x: 0.2, y: 0, z: 14.5,
    radius: 2.2,
    label: 'Ring School Bell',
    onInteract: () => audio?.playSchoolBell()
  });

  // 11. Dim Courtyard Marker Fixtures (keep courtyard dark at night)
  const floodMat = new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0xfef08a, emissiveIntensity: 0.02 });
  dayNight?.registerNightFixture(floodMat, 0.12);
  for (const [fx, fz] of [[-13.8, -11.5], [13.8, -11.5], [-13.8, 11.5], [13.8, 11.5]]) {
    addBox(group, 0.45, 0.25, 0.25, fx, 11.8, fz, floodMat, false, false);
  }

  scene.add(group);
  const basePos = flagGeo.attributes.position.array.slice();
  const updateFlag = (timeSec) => {
    const pos = flagGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = basePos[i * 3];
      const waveFactor = (bx + 0.75) / 1.5; // fixed at left edge
      pos.setZ(i, Math.sin(timeSec * 3.5 + bx * 3.2) * 0.14 * waveFactor);
    }
    pos.needsUpdate = true;
  };
  return { group, updateFlag };
}
