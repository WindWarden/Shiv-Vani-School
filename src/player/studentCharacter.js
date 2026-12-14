import * as THREE from 'three';
import { createStylizedStudent, HOUSE_COLORS } from './stylizedCharacter.js';

export function createStudentCharacter(house = 'aravali', gender = 'boy') {
  const wrapper = new THREE.Group();
  let char = createStylizedStudent(house, gender);
  wrapper.add(char.root);
  let elapsed = 0;

  return {
    mesh: wrapper,
    setProfile: (newHouse, newGender) => {
      wrapper.remove(char.root);
      char = createStylizedStudent(newHouse, newGender);
      wrapper.add(char.root);
    },
    setHouse: (h) => {
      char.badgeMat.color.setHex(HOUSE_COLORS[h] || 0xdc2626);
    },
    showChatBubble: (t) => char.showChatBubble(t),
    triggerHitAnim: () => char.triggerHitAnim(),
    setGearState: (phoneOpen, flashlightOn) => char.setGearState(phoneOpen, flashlightOn),
    setCrown: (hasCrown) => char.setCrown(hasCrown),
    setSash: (hasSash) => char.setSash(hasSash),
    setGhostMode: (isGhost) => char.setGhostMode(isGhost),
    setDisguise: (role) => char.setDisguise(role),
    setScale: (scale) => char.setScale(scale),
    animate: (dt, speedRatio, stateOverride = null) => {
      elapsed += dt;
      let state = stateOverride;
      if (!state) {
        if (speedRatio > 1.2) state = 'sprint';
        else if (speedRatio > 0.05) state = 'walk';
        else state = 'idle';
      }
      char.updateAnim(dt, state, elapsed);
    }
  };
}
