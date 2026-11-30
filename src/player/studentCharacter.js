import { createStylizedStudent, HOUSE_COLORS } from './stylizedCharacter.js';

export function createStudentCharacter(house = 'aravali') {
  const char = createStylizedStudent(house);
  let elapsed = 0;

  return {
    mesh: char.root,
    setHouse: (h) => {
      char.badgeMat.color.setHex(HOUSE_COLORS[h] || 0xdc2626);
    },
    showChatBubble: char.showChatBubble,
    triggerHitAnim: char.triggerHitAnim,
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
