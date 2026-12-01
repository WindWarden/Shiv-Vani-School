import * as THREE from 'three';

const CYCLE_SECONDS = 600; // 5 min Day + 5 min Night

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

  update(nowMs) {
    const elapsedSec = ((nowMs - this.epochMs) / 1000) % CYCLE_SECONDS;
    const phase = (elapsedSec / CYCLE_SECONDS) * Math.PI * 2; // 0..PI = Day, PI..2PI = Night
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
