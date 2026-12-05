import * as THREE from 'three';

const CYCLE_SECONDS = 1500; // 25-minute full school day-night cycle

function formatClock(minsTotal) {
  const h24 = Math.floor(minsTotal / 60) % 24;
  const m = Math.floor(minsTotal % 60);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

export class DayNightCycle {
  constructor(scene, sunLight, hemiLight, ambientLight, renderer) {
    this.scene = scene;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;
    this.ambientLight = ambientLight;
    this.renderer = renderer;
    this.epochMs = Date.now();
    this.nightFactor = 0;

    // Gradient Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x38bdf8) },
        bottomColor: { value: new THREE.Color(0xdbeafe) }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.4, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.65)), 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(180, 20, 14), this.skyMat);
    scene.add(this.skyDome);

    // Starfield (visible at night)
    const starCount = 360;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.46;
      const r = 165;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 5;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.1, transparent: true, opacity: 0 });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    // Glowing Sun & Moon
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4.0, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    scene.add(this.sunMesh, this.moonMesh);

    this.nightFixtures = []; // emissive mats that turn on at dusk/night
  }

  setEpoch(epochMs) {
    if (epochMs) this.epochMs = epochMs;
  }

  registerNightFixture(mat, maxEmissive = 1.1) {
    this.nightFixtures.push({ mat, maxEmissive });
  }

  getScheduleInfo(nowMs = Date.now()) {
    const totalSec = Math.max(0, (nowMs - this.epochMs) / 1000);
    const cycleNumber = Math.floor(totalSec / CYCLE_SECONDS) + 1;
    const t = totalSec % CYCLE_SECONDS;

    if (t < 90) {
      const mins = 7 * 60 + 50 + (t / 90) * 20;
      return {
        elapsedSec: t, cycleNumber, phaseId: 'assembly',
        isAuditoriumAssembly: cycleNumber % 2 === 0,
        periodNum: 0, inTransition: false,
        clockStr: formatClock(mins),
        label: cycleNumber % 2 === 0 ? 'Morning Assembly (Auditorium)' : 'Morning Assembly (Stage)'
      };
    }
    if (t < 450) {
      const pTime = t - 90;
      const pIdx = Math.floor(pTime / 90);
      const pLocal = pTime % 90;
      const mins = 8 * 60 + 10 + (pTime / 360) * 170;
      return {
        elapsedSec: t, cycleNumber, phaseId: 'period',
        periodNum: pIdx + 1, inTransition: pLocal < 15,
        clockStr: formatClock(mins),
        label: pLocal < 15 ? `Period ${pIdx + 1} (Bell Transition)` : `Period ${pIdx + 1}`
      };
    }
    if (t < 570) {
      const mins = 11 * 60 + ((t - 450) / 120) * 30;
      return {
        elapsedSec: t, cycleNumber, phaseId: 'recess',
        periodNum: 0, inTransition: false,
        clockStr: formatClock(mins),
        label: 'Recess / Lunch Break'
      };
    }
    if (t < 930) {
      const pTime = t - 570;
      const pIdx = Math.floor(pTime / 90);
      const pLocal = pTime % 90;
      const mins = 11 * 60 + 30 + (pTime / 360) * 150;
      return {
        elapsedSec: t, cycleNumber, phaseId: 'period',
        periodNum: pIdx + 5, inTransition: pLocal < 15,
        clockStr: formatClock(mins),
        label: pLocal < 15 ? `Period ${pIdx + 5} (Bell Transition)` : `Period ${pIdx + 5}`
      };
    }
    if (t < 1050) {
      const mins = 14 * 60 + ((t - 930) / 120) * 30;
      return {
        elapsedSec: t, cycleNumber, phaseId: 'dispersal',
        periodNum: 0, inTransition: false,
        clockStr: formatClock(mins),
        label: 'Dispersal (Chutti!)'
      };
    }
    if (t < 1200) {
      const mins = 17 * 60 + 30 + ((t - 1050) / 150) * 90;
      return {
        elapsedSec: t, cycleNumber, phaseId: 'dusk',
        periodNum: 0, inTransition: false,
        clockStr: formatClock(mins),
        label: 'Evening Dusk (Empty Campus)'
      };
    }
    const mins = 21 * 60 + ((t - 1200) / 300) * 360;
    return {
      elapsedSec: t, cycleNumber, phaseId: 'night',
      periodNum: 0, inTransition: false,
      clockStr: formatClock(mins),
      label: 'Night Lockdown'
    };
  }

  update(nowMs) {
    const elapsedSec = Math.max(0, (nowMs - this.epochMs) / 1000) % CYCLE_SECONDS;
    // Map 0..1110s -> 0..PI (Day -> Sunset), 1110..1500s -> PI..2*PI (Night)
    const phase = elapsedSec < 1110
      ? (elapsedSec / 1110) * Math.PI
      : Math.PI + ((elapsedSec - 1110) / 390) * Math.PI;
    const sinP = Math.sin(phase); // +1 noon, 0 sunset/sunrise, -1 midnight
    const cosP = Math.cos(phase);

    // Orbit Sun & Moon
    const orbitR = 135;
    this.sunMesh.position.set(cosP * orbitR, sinP * orbitR, -35);
    this.moonMesh.position.set(-cosP * orbitR, -sinP * orbitR, 35);
    this.sunMesh.visible = sinP > -0.15;
    this.moonMesh.visible = sinP < 0.15;

    // Night factor: 0 = full day, 1 = full night
    this.nightFactor = THREE.MathUtils.clamp((-sinP + 0.12) / 0.35, 0, 1);
    const sunsetFactor = Math.max(0, 1 - Math.abs(sinP) * 4.2);

    // Sky colors
    const dayTop = new THREE.Color(0x0284c7);
    const dayBot = new THREE.Color(0xbae6fd);
    const duskTop = new THREE.Color(0x312e81);
    const duskBot = new THREE.Color(0xfb923c);
    const nightTop = new THREE.Color(0x010206);
    const nightBot = new THREE.Color(0x020308);

    const topCol = dayTop.clone().lerp(nightTop, this.nightFactor).lerp(duskTop, sunsetFactor * 0.65);
    const botCol = dayBot.clone().lerp(nightBot, this.nightFactor).lerp(duskBot, sunsetFactor * 0.75);
    this.skyMat.uniforms.topColor.value.copy(topCol);
    this.skyMat.uniforms.bottomColor.value.copy(botCol);
    if (this.scene.fog) this.scene.fog.color.copy(botCol);

    // Stars twinkle
    this.starMat.opacity = Math.max(0, (this.nightFactor - 0.25) / 0.75) * (0.8 + Math.sin(nowMs * 0.003) * 0.2);

    // Natural balanced Day brightness -> True Pitch-Black Night (2% IBL + 1-2% lights)
    if (sinP >= -0.05) {
      this.sunLight.position.set(cosP * 55, Math.max(12, sinP * 60), 28);
      this.sunLight.color.setHex(0xfffbeb).lerp(new THREE.Color(0xfdba74), sunsetFactor * 0.6);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.95, 0.22, sunsetFactor);
    } else {
      this.sunLight.position.set(-cosP * 45, Math.max(18, -sinP * 55), -25);
      this.sunLight.color.setHex(0x475569);
      this.sunLight.intensity = 0.02;
    }

    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.45, 0.02, this.nightFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.45, 0.015, this.nightFactor);
    if (this.ambientLight) {
      this.ambientLight.intensity = THREE.MathUtils.lerp(0.12, 0.01, this.nightFactor);
    }
    if (this.renderer) {
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.92, 0.82, this.nightFactor);
    }
    if (this.scene.fog && typeof this.scene.fog.density === 'number') {
      this.scene.fog.density = THREE.MathUtils.lerp(0.004, 0.022, this.nightFactor);
    }

    // Auto toggle courtyard floodlights & corridor tube lights at dusk/night
    const fixtureOn = this.nightFactor > 0.35;
    for (const f of this.nightFixtures) {
      f.mat.emissiveIntensity = fixtureOn ? f.maxEmissive : 0.05;
    }
  }
}
