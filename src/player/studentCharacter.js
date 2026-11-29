import * as THREE from 'three';
import { createShirtStripeTexture, createUniformCheckTexture } from '../world/materials.js';

export function createStudentCharacter() {
  const root = new THREE.Group();

  const shirtMat = new THREE.MeshStandardMaterial({ map: createShirtStripeTexture(), roughness: 0.7 });
  const trouserMat = new THREE.MeshStandardMaterial({ map: createUniformCheckTexture(), roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.55 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

  // Torso (white shirt with subtle light-green stripes)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.24), shirtMat);
  torso.position.y = 1.07;
  torso.castShadow = true;
  root.add(torso);

  // School tie & belt
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.03), tieMat);
  tie.position.set(0, 1.12, -0.13);
  root.add(tie);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.06, 0.25), beltMat);
  belt.position.y = 0.81;
  root.add(belt);

  // Head & Hair
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), skinMat);
  head.position.y = 1.49;
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.26), hairMat);
  hair.position.set(0, 1.6, 0.01);
  root.add(hair);

  // Arms (pivoted at shoulders)
  const makeArm = (x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.31, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.14), shirtMat);
    sleeve.position.y = -0.11;
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.11), skinMat);
    forearm.position.y = -0.34;
    pivot.add(sleeve, forearm);
    root.add(pivot);
    return pivot;
  };
  const armL = makeArm(-0.29);
  const armR = makeArm(0.29);

  // Legs (olive-green & black check trousers + black shoes)
  const makeLeg = (x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.79, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.7, 0.18), trouserMat);
    leg.position.y = -0.35;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.25), shoeMat);
    shoe.position.set(0, -0.74, -0.03);
    pivot.add(leg, shoe);
    root.add(pivot);
    return pivot;
  };
  const legL = makeLeg(-0.11);
  const legR = makeLeg(0.11);

  let walkCycle = 0;
  const animate = (dt, speedRatio) => {
    if (speedRatio > 0.05) {
      walkCycle += dt * (7.5 + speedRatio * 5.0);
      const swing = Math.sin(walkCycle) * 0.55 * Math.min(1, speedRatio);
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.8;
      armR.rotation.x = swing * 0.8;
    } else {
      legL.rotation.x *= 0.82;
      legR.rotation.x *= 0.82;
      armL.rotation.x *= 0.82;
      armR.rotation.x *= 0.82;
    }
  };

  return { mesh: root, animate };
}
