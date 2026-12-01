import * as THREE from 'three';

function makeNpcTag(name, subtitle) {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 88;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect?.(4, 4, 312, 80, 14);
  if (!ctx.roundRect) ctx.rect(4, 4, 312, 80);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 28px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(name, 160, 34);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px Arial';
  ctx.fillText(subtitle, 160, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTeacherMesh({ torsoW, heightScale, outfitColor, labCoat, specs, hairBun }) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.72 });
  const coatMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 });
  const lanyardMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 });

  // Lower skirt/salwar & shoes
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(torsoW * 0.46, torsoW * 0.56, 0.74, 12), outfitMat);
  lower.position.y = 0.42;
  g.add(lower);
  for (const sx of [-0.08, 0.08]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.2), shoeMat);
    shoe.position.set(sx, 0.035, 0.02);
    g.add(shoe);
  }

  // Smooth rounded Torso (with optional crisp white Lab Coat for Sneha Mam)
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(torsoW * 0.4, 0.26, 6, 12),
    labCoat ? coatMat : outfitMat
  );
  torso.scale.set(1.12, 1.0, 0.68);
  torso.position.y = 1.04;
  g.add(torso);
  if (labCoat) {
    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(torsoW * 0.2, 0.24, 4, 8), outfitMat);
    inner.position.set(0, 1.06, 0.03);
    g.add(inner);
  } else {
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.22), lanyardMat);
    lan.position.y = 1.12;
    g.add(lan);
  }

  // Smooth Capsule Arms
  for (const ax of [-(torsoW * 0.5 + 0.05), torsoW * 0.5 + 0.05]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.34, 4, 8), labCoat ? coatMat : outfitMat);
    arm.position.set(ax, 1.02, 0);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skinMat);
    hand.position.set(ax, 0.78, 0);
    g.add(arm, hand);
  }

  // Head, Hair & Optional Specs
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  head.position.y = 1.47;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.153, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hair.position.set(0, 1.48, -0.01);
  g.add(head, hair);

  if (hairBun) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), hairMat);
    bun.position.set(0, 1.45, -0.15);
    g.add(bun);
  } else {
    const longHair = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.08), hairMat);
    longHair.position.set(0, 1.35, -0.11);
    g.add(longHair);
  }

  // Eyes facing +Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  for (const ex of [-0.045, 0.045]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), eyeMat);
    eye.position.set(ex, 1.48, 0.135);
    g.add(eye);
  }
  if (specs) {
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.02), frameMat);
    bridge.position.set(0, 1.49, 0.145);
    g.add(bridge);
  }

  g.scale.set(1, heightScale, 1);
  return g;
}

export function buildTeacherNPCs(scene, physics, onInteract) {
  // 1. Diksha Mam — Computer Lab 1 (Floor 1 North, X: -26.5, Y: 4.2, Z: -24.5)
  const diksha = buildTeacherMesh({
    torsoW: 0.44,
    heightScale: 0.98,
    outfitColor: 0x0f766e, // neat teal kurti/saree
    labCoat: false,
    specs: true,
    hairBun: true
  });
  diksha.position.set(-26.5, 4.2, -24.5);
  const dTag = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: makeNpcTag('Diksha Mam', 'Computer Science'), transparent: true, depthWrite: false })
  );
  dTag.position.set(0, 2.05, 0);
  dTag.scale.set(1.4, 0.38, 1);
  diksha.add(dTag);
  scene.add(diksha);

  physics.addBoxCollider(-26.8, 4.2, -24.8, -26.2, 6.0, -24.2);
  physics.addInteractable({
    id: 'NPC-DIKSHA',
    x: -26.5, y: 4.2, z: -24.5,
    radius: 2.5,
    label: 'Talk to Diksha Mam (Computer Lab)',
    onInteract: () =>
      onInteract({
        tag: 'COMPUTER SCIENCE FACULTY',
        title: 'Diksha Mam',
        body: '<p>"Welcome to Computer Lab 1! Make sure you log in with your student ID and try out Python loops and HTML/CSS projects on the workstations."</p>'
      })
  });

  // 2. Sneha Mam — Chemistry Lab (Floor 2 West, X: -26.8, Y: 8.4, Z: 1.5)
  const sneha = buildTeacherMesh({
    torsoW: 0.33,
    heightScale: 1.08,
    outfitColor: 0x7c3aed,
    labCoat: true,
    specs: false,
    hairBun: false
  });
  sneha.position.set(-26.8, 8.4, 1.5);
  sneha.rotation.y = Math.PI * 0.5;
  const sTag = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: makeNpcTag('Sneha Mam', 'Chemistry Lab'), transparent: true, depthWrite: false })
  );
  sTag.position.set(0, 2.15, 0);
  sTag.scale.set(1.4, 0.38, 1);
  sneha.add(sTag);
  scene.add(sneha);

  physics.addBoxCollider(-27.1, 8.4, 1.2, -26.5, 10.2, 1.8);
  physics.addInteractable({
    id: 'NPC-SNEHA',
    x: -26.8, y: 8.4, z: 1.5,
    radius: 2.5,
    label: 'Talk to Sneha Mam (Chemistry Lab)',
    onInteract: () =>
      onInteract({
        tag: 'CHEMISTRY FACULTY',
        title: 'Sneha Mam',
        body: '<p>"Good to see you in the Chemistry Lab! Always check the MSDS safety binders before titration, and handle the analytical balances and distillation glassware with care."</p>'
      })
  });
}
