import * as THREE from 'three';
import { createShirtStripeTexture, createUniformCheckTexture, createContactShadowTexture } from '../world/materials.js';

export const HOUSE_COLORS = {
  aravali: 0xdc2626,
  nilgiri: 0x16a34a,
  shivalik: 0x2563eb,
  vindhyachal: 0xeab308
};

let shared = null;
function getShared() {
  if (shared) return shared;
  shared = {
    geo: {
      torsoBoy: new THREE.CapsuleGeometry(0.16, 0.24, 6, 12),
      torsoGirl: new THREE.CapsuleGeometry(0.14, 0.22, 6, 12),
      collar: new THREE.CylinderGeometry(0.08, 0.115, 0.06, 10),
      skirt: new THREE.CylinderGeometry(0.155, 0.24, 0.31, 14),
      neck: new THREE.CylinderGeometry(0.055, 0.065, 0.1, 8),
      head: new THREE.SphereGeometry(0.145, 14, 12),
      hairTop: new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      ponytail: new THREE.CapsuleGeometry(0.042, 0.24, 4, 8),
      hairBack: new THREE.SphereGeometry(0.135, 10, 8),
      eyeWhite: new THREE.SphereGeometry(0.024, 8, 8),
      eyePupil: new THREE.SphereGeometry(0.014, 6, 6),
      tie: new THREE.BoxGeometry(0.06, 0.28, 0.024),
      belt: new THREE.CylinderGeometry(0.175, 0.175, 0.055, 14),
      buckle: new THREE.BoxGeometry(0.06, 0.05, 0.03),
      badge: new THREE.BoxGeometry(0.08, 0.08, 0.02),
      sleeve: new THREE.CapsuleGeometry(0.055, 0.12, 4, 8),
      forearm: new THREE.CapsuleGeometry(0.042, 0.20, 4, 8),
      hand: new THREE.SphereGeometry(0.046, 8, 8),
      legBoy: new THREE.CapsuleGeometry(0.068, 0.50, 4, 10),
      legGirlUpper: new THREE.CapsuleGeometry(0.054, 0.24, 4, 8),
      sockGirl: new THREE.CapsuleGeometry(0.048, 0.24, 4, 8),
      shoe: new THREE.CapsuleGeometry(0.062, 0.11, 4, 8)
    },
    mat: {
      shirt: new THREE.MeshStandardMaterial({ map: createShirtStripeTexture(), roughness: 0.65 }),
      shirtWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }),
      trouser: new THREE.MeshStandardMaterial({ map: createUniformCheckTexture(), roughness: 0.78 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.62 }),
      hair: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 }),
      sock: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }),
      tie: new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.55 }),
      belt: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }),
      buckle: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 }),
      eyeWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      eyePupil: new THREE.MeshBasicMaterial({ color: 0x111827 }),
      blobShadow: new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false }),
      titanium: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 }),
      phoneScreen: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      beamMat: new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    },
    blobGeo: new THREE.PlaneGeometry(0.75, 0.75),
    phoneBodyGeo: new THREE.BoxGeometry(0.085, 0.17, 0.014),
    phoneScreenGeo: new THREE.PlaneGeometry(0.075, 0.155),
    phoneIslandGeo: new THREE.BoxGeometry(0.036, 0.036, 0.008),
    beamGeo: new THREE.ConeGeometry(1.15, 5.5, 14, 1, true)
  };
  shared.beamGeo.translate(0, -2.75, 0);
  shared.beamGeo.rotateX(Math.PI / 2);
  return shared;
}

export function createStylizedStudent(house = 'aravali', gender = 'boy') {
  const s = getShared();
  const isGirl = gender === 'girl';
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Blob contact shadow under feet
  const blob = new THREE.Mesh(s.blobGeo, s.mat.blobShadow);
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.025;
  root.add(blob);

  // Smooth rounded torso & collar
  const torso = new THREE.Mesh(isGirl ? s.geo.torsoGirl : s.geo.torsoBoy, isGirl ? s.mat.shirtWhite : s.mat.shirt);
  torso.position.y = 1.05;
  torso.scale.set(1.16, 1.0, 0.72);
  torso.castShadow = true;
  const collar = new THREE.Mesh(s.geo.collar, isGirl ? s.mat.shirtWhite : s.mat.shirt);
  collar.position.y = 1.29;
  body.add(torso, collar);

  // Pleated check mini skirt for Girl
  if (isGirl) {
    const skirt = new THREE.Mesh(s.geo.skirt, s.mat.trouser);
    skirt.position.y = 0.73;
    skirt.castShadow = true;
    body.add(skirt);
  }

  // Tie, Belt, Buckle, House Badge
  const zFront = isGirl ? -0.105 : -0.115;
  const tie = new THREE.Mesh(s.geo.tie, s.mat.tie);
  tie.position.set(0, 1.09, zFront);
  const belt = new THREE.Mesh(s.geo.belt, s.mat.belt);
  belt.position.y = 0.82;
  belt.scale.set(isGirl ? 0.92 : 1.05, 1, 0.72);
  const buckle = new THREE.Mesh(s.geo.buckle, s.mat.buckle);
  buckle.position.set(0, 0.82, zFront - 0.008);
  const badgeMat = new THREE.MeshStandardMaterial({ color: HOUSE_COLORS[house] || 0xdc2626, roughness: 0.45 });
  const badge = new THREE.Mesh(s.geo.badge, badgeMat);
  badge.position.set(0.095, 1.18, zFront);
  body.add(tie, belt, buckle, badge);

  // Neck & Head
  const neck = new THREE.Mesh(s.geo.neck, s.mat.skin);
  neck.position.y = 1.33;
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.49;
  const head = new THREE.Mesh(s.geo.head, s.mat.skin);
  head.castShadow = true;
  const hair = new THREE.Mesh(s.geo.hairTop, s.mat.hair);
  hair.position.y = 0.015;
  hair.rotation.x = 0.15;
  headGroup.add(head, hair);

  if (isGirl) {
    // Long back hair & ponytail
    const hBack = new THREE.Mesh(s.geo.hairBack, s.mat.hair);
    hBack.position.set(0, -0.05, 0.11);
    const pony = new THREE.Mesh(s.geo.ponytail, s.mat.hair);
    pony.position.set(0, -0.12, 0.17);
    pony.rotation.x = 0.25;
    headGroup.add(hBack, pony);
  }

  // Eyes (facing -Z forward)
  for (const ex of [-0.048, 0.048]) {
    const ew = new THREE.Mesh(s.geo.eyeWhite, s.mat.eyeWhite);
    ew.position.set(ex, 0.01, -0.128);
    const ep = new THREE.Mesh(s.geo.eyePupil, s.mat.eyePupil);
    ep.position.set(ex, 0.01, -0.145);
    headGroup.add(ew, ep);
  }
  body.add(neck, headGroup);

  // Articulated Arms
  const armX = isGirl ? 0.22 : 0.26;
  const makeArm = (x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.25, 0);
    const sleeve = new THREE.Mesh(s.geo.sleeve, isGirl ? s.mat.shirtWhite : s.mat.shirt);
    sleeve.position.y = -0.1;
    const arm = new THREE.Mesh(s.geo.forearm, s.mat.skin);
    arm.position.y = -0.3;
    const hand = new THREE.Mesh(s.geo.hand, s.mat.skin);
    hand.position.y = -0.44;
    pivot.add(sleeve, arm, hand);
    body.add(pivot);
    return pivot;
  };
  const armL = makeArm(-armX);
  const armR = makeArm(armX);

  // 3D iPhone 18 Pro Max in right hand + additive Flashlight Beam Cone
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0, -0.45, -0.07);
  phoneGroup.rotation.x = -0.35;
  const pBody = new THREE.Mesh(s.geo.phoneBodyGeo, s.mat.titanium);
  const pScreen = new THREE.Mesh(s.geo.phoneScreenGeo, s.mat.phoneScreen);
  pScreen.position.z = 0.008;
  const pIsland = new THREE.Mesh(s.geo.phoneIslandGeo, s.mat.belt);
  pIsland.position.set(-0.02, 0.055, -0.009);
  phoneGroup.add(pBody, pScreen, pIsland);
  phoneGroup.visible = false;
  armR.add(phoneGroup);

  const beamCone = new THREE.Mesh(s.geo.beamGeo, s.mat.beamMat);
  beamCone.position.set(0, 1.25, -0.35);
  beamCone.visible = false;
  body.add(beamCone);

  // 1981 Golden Legacy Crown (hidden until unlocked)
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 1.78, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0x78350f,
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.22
  });
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.055, 8), crownMat);
  crownGroup.add(crownBand);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 4), crownMat);
    spike.position.set(Math.cos(a) * 0.115, 0.06, Math.sin(a) * 0.115);
    crownGroup.add(spike);
  }
  crownGroup.visible = false;
  body.add(crownGroup);

  // Head Boy / Head Girl Gold Sash
  const sash = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.56, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.45, roughness: 0.3 })
  );
  sash.position.set(0, 1.04, 0);
  sash.rotation.z = 0.58;
  sash.visible = false;
  body.add(sash);

  // Ghost Possession Translucent Aura
  const ghostAura = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32, 0.95, 6, 10),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, depthWrite: false })
  );
  ghostAura.position.y = 0.9;
  ghostAura.visible = false;
  body.add(ghostAura);

  // Disguise Coat (PT Sir / Principal)
  const disguiseCoat = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.54, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 })
  );
  disguiseCoat.position.set(0, 1.02, 0);
  disguiseCoat.visible = false;
  body.add(disguiseCoat);

  // Articulated Legs (Girl: bare thigh + knee-high white socks + shoes; Boy: check trousers + shoes)
  const makeLeg = (x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.78, 0);
    if (isGirl) {
      const upper = new THREE.Mesh(s.geo.legGirlUpper, s.mat.skin);
      upper.position.y = -0.17;
      const sock = new THREE.Mesh(s.geo.sockGirl, s.mat.sock);
      sock.position.y = -0.50;
      sock.castShadow = true;
      pivot.add(upper, sock);
    } else {
      const leg = new THREE.Mesh(s.geo.legBoy, s.mat.trouser);
      leg.position.y = -0.33;
      leg.castShadow = true;
      pivot.add(leg);
    }
    const shoe = new THREE.Mesh(s.geo.shoe, s.mat.shoe);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.71, -0.035);
    pivot.add(shoe);
    body.add(pivot);
    return pivot;
  };
  const legL = makeLeg(-0.095);
  const legR = makeLeg(0.095);

  // Overhead Chat Bubble Sprite
  const bubbleCanvas = document.createElement('canvas');
  bubbleCanvas.width = 384;
  bubbleCanvas.height = 112;
  const bubbleTex = new THREE.CanvasTexture(bubbleCanvas);
  bubbleTex.colorSpace = THREE.SRGBColorSpace;
  const bubbleMat = new THREE.SpriteMaterial({ map: bubbleTex, transparent: true, opacity: 0, depthWrite: false });
  const bubbleSprite = new THREE.Sprite(bubbleMat);
  bubbleSprite.position.set(0, 2.35, 0);
  bubbleSprite.scale.set(1.65, 0.48, 1);
  bubbleSprite.visible = false;
  root.add(bubbleSprite);

  let bubbleTimer = 0;
  let hitTimer = 0;
  let walkCycle = 0;
  let holdingPhone = false;
  let torchOn = false;

  const setGearState = (phoneOpen, flashlightOn) => {
    holdingPhone = Boolean(phoneOpen);
    torchOn = Boolean(flashlightOn);
    phoneGroup.visible = holdingPhone || torchOn;
    beamCone.visible = torchOn;
  };

  const setCrown = (hasCrown) => {
    crownGroup.visible = Boolean(hasCrown);
  };

  const setSash = (hasSash) => {
    sash.visible = Boolean(hasSash);
  };

  const setGhostMode = (isGhost) => {
    ghostAura.visible = Boolean(isGhost);
  };

  const setDisguise = (role) => {
    disguiseCoat.visible = Boolean(role);
    if (role === 'principal') disguiseCoat.material.color.setHex(0x0f172a);
    else if (role === 'pt_sir') disguiseCoat.material.color.setHex(0x1d4ed8);
  };

  const setScale = (scale) => {
    root.scale.setScalar(scale || 1.0);
  };

  const showChatBubble = (text) => {
    const ctx = bubbleCanvas.getContext('2d');
    ctx.clearRect(0, 0, 384, 112);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.roundRect?.(6, 6, 372, 82, 18);
    if (!ctx.roundRect) ctx.rect(6, 6, 372, 82);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(178, 88);
    ctx.lineTo(192, 106);
    ctx.lineTo(206, 88);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text || '').slice(0, 32), 192, 47);

    bubbleTex.needsUpdate = true;
    bubbleTimer = 5.5;
    bubbleMat.opacity = 1;
    bubbleSprite.visible = true;
  };

  const triggerHitAnim = () => {
    hitTimer = 0.32;
  };

  const updateAnim = (dt, animState = 'idle', timeSec = 0) => {
    if (bubbleTimer > 0) {
      bubbleTimer -= dt;
      if (bubbleTimer <= 0) {
        bubbleSprite.visible = false;
        bubbleMat.opacity = 0;
      } else if (bubbleTimer < 0.8) {
        bubbleMat.opacity = bubbleTimer / 0.8;
      }
    }

    if (hitTimer > 0) hitTimer -= dt;

    if (animState === 'sit' || animState === 'emote_sit') {
      body.position.y = -0.34;
      body.rotation.set(0, 0, 0);
      legL.rotation.x = -Math.PI * 0.48;
      legR.rotation.x = -Math.PI * 0.48;
      armL.rotation.set(-0.25, 0, 0);
      armR.rotation.set(-0.25, 0, 0);
      return;
    }

    body.position.y = 0;
    body.rotation.z = 0;
    armL.rotation.z = 0;
    armR.rotation.z = 0;

    if (animState === 'emote_dance') {
      const b = Math.sin(timeSec * 9);
      body.position.y = Math.abs(Math.sin(timeSec * 9)) * 0.09;
      body.rotation.z = b * 0.14;
      armL.rotation.set(-1.3 + b * 0.7, 0, -0.45);
      armR.rotation.set(-1.3 - b * 0.7, 0, 0.45);
      legL.rotation.x = b * 0.35;
      legR.rotation.x = -b * 0.35;
      return;
    }
    if (animState === 'emote_wave') {
      armR.rotation.set(-2.5, 0, 0.35 + Math.sin(timeSec * 10) * 0.45);
      armL.rotation.set(0.05, 0, -0.1);
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      return;
    }
    if (animState === 'emote_clap') {
      const c = Math.abs(Math.sin(timeSec * 12));
      armL.rotation.set(-1.15, -0.45 + c * 0.35, 0.35);
      armR.rotation.set(-1.15, 0.45 - c * 0.35, -0.35);
      body.position.y = c * 0.03;
      return;
    }
    if (animState === 'emote_salute') {
      armR.rotation.set(-2.05, 0.4, -0.35);
      armL.rotation.set(0.05, 0, -0.05);
      body.rotation.x = 0;
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      return;
    }
    if (animState === 'emote_victory') {
      const hop = Math.abs(Math.sin(timeSec * 7));
      body.position.y = hop * 0.22;
      armL.rotation.set(-2.7, 0, -0.35);
      armR.rotation.set(-2.7, 0, 0.35);
      legL.rotation.x = -hop * 0.3;
      legR.rotation.x = hop * 0.25;
      return;
    }
    if (animState === 'selfie_peace' || animState === 'selfie_thumbs') {
      armR.rotation.set(-2.3, 0.2, 0.4);
      armL.rotation.set(-0.9, 0, -0.2);
      return;
    }
    if (animState === 'selfie_dab') {
      body.rotation.z = -0.15;
      armL.rotation.set(-2.2, 0.5, -1.1);
      armR.rotation.set(-1.6, -0.6, 0.9);
      return;
    }
    if (animState === 'selfie_lean') {
      body.rotation.z = 0.14;
      armL.rotation.set(-0.4, 0, -0.5);
      armR.rotation.set(-1.1, 0, 0.2);
      return;
    }

    if (animState === 'jump') {
      body.rotation.x = 0.08;
      legL.rotation.x = -0.35;
      legR.rotation.x = 0.25;
      armL.rotation.x = -0.7;
      armR.rotation.x = -0.7;
    } else if (animState === 'walk' || animState === 'sprint') {
      const rate = animState === 'sprint' ? 13 : 8;
      const amp = animState === 'sprint' ? 0.68 : 0.48;
      walkCycle += dt * rate;
      const swing = Math.sin(walkCycle) * amp;
      body.rotation.x = animState === 'sprint' ? 0.12 : 0.03;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.85;
      armR.rotation.x = hitTimer > 0 ? -1.4 : swing * 0.85;
    } else {
      body.rotation.x *= 0.82;
      const breath = Math.sin(timeSec * 2.2) * 0.03;
      legL.rotation.x *= 0.8;
      legR.rotation.x *= 0.8;
      armL.rotation.x = armL.rotation.x * 0.8 + breath;
      armR.rotation.x = hitTimer > 0 ? -1.4 : ((holdingPhone || torchOn) ? -0.95 : (armR.rotation.x * 0.8 - breath));
    }
    if (animState !== 'idle' && (holdingPhone || torchOn) && hitTimer <= 0) {
      armR.rotation.x = -0.95;
    }
  };

  return { root, body, badgeMat, armL, armR, legL, legR, updateAnim, showChatBubble, triggerHitAnim, setGearState, setCrown, setSash, setGhostMode, setDisguise, setScale };
}
