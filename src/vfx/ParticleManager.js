import * as THREE from 'three';

/**
 * ParticleManager: Manages 3D Drift Smoke, Nitro Exhaust Flames, and 2D Radial Speed Lines.
 */
export class ParticleManager {
  constructor(scene) {
    this.scene = scene;

    // 1. Drift Smoke Particle Pool
    this.maxSmoke = 60;
    this.smokePool = [];
    this.smokeIndex = 0;
    this.setupSmokePool();

    // 2. Twin Nitro Exhaust Flame Cones
    this.nitroFlames = [];
    this.nitroLight = null;
    this.setupNitroFlames();

    // 3. 2D Speed Lines Canvas Overlay
    this.speedLinesCanvas = null;
    this.speedLinesCtx = null;
    this.setupSpeedLinesCanvas();

    // Reusable vectors
    this._rearLeft = new THREE.Vector3();
    this._rearRight = new THREE.Vector3();
  }

  setupSmokePool() {
    const smokeGeo = new THREE.SphereGeometry(0.35, 6, 6);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xd1d5db,
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    });

    const smokeGroup = new THREE.Group();
    smokeGroup.name = 'DriftSmokeGroup';

    for (let i = 0; i < this.maxSmoke; i++) {
      const mesh = new THREE.Mesh(smokeGeo, smokeMat.clone());
      mesh.visible = false;
      mesh.userData = {
        age: 0,
        maxLife: 0.65,
        scale: 1,
        velY: 0.5
      };
      smokeGroup.add(mesh);
      this.smokePool.push(mesh);
    }

    this.scene.add(smokeGroup);
  }

  setupNitroFlames() {
    const flameGeo = new THREE.ConeGeometry(0.18, 1.2, 8);
    flameGeo.rotateX(Math.PI / 2); // Point cone backward

    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85
    });

    // Left & Right Tailpipe Flames
    const leftFlame = new THREE.Mesh(flameGeo, flameMat);
    const rightFlame = new THREE.Mesh(flameGeo, flameMat.clone());

    leftFlame.visible = false;
    rightFlame.visible = false;

    this.nitroFlames = [leftFlame, rightFlame];

    // Cyan Glow PointLight
    this.nitroLight = new THREE.PointLight(0x06b6d4, 0, 8);
    this.scene.add(leftFlame);
    this.scene.add(rightFlame);
    this.scene.add(this.nitroLight);
  }

  setupSpeedLinesCanvas() {
    let canvas = document.getElementById('speed-lines-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'speed-lines-canvas';
      canvas.className = 'speed-lines-overlay';
      document.getElementById('app')?.appendChild(canvas);
    }
    this.speedLinesCanvas = canvas;
    this.speedLinesCtx = canvas.getContext('2d');
    this.resizeCanvas();

    window.addEventListener('resize', () => this.resizeCanvas());
  }

  resizeCanvas() {
    if (!this.speedLinesCanvas) return;
    this.speedLinesCanvas.width = window.innerWidth;
    this.speedLinesCanvas.height = window.innerHeight;
  }

  /**
   * Spawns smoke puff at a specific world position.
   */
  spawnSmokePuff(pos) {
    const p = this.smokePool[this.smokeIndex];
    this.smokeIndex = (this.smokeIndex + 1) % this.maxSmoke;

    p.position.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 0.15, pos.z + (Math.random() - 0.5) * 0.4);
    p.scale.set(0.6, 0.6, 0.6);
    p.material.opacity = 0.35;
    p.userData.age = 0;
    p.userData.velY = 0.4 + Math.random() * 0.4;
    p.visible = true;
  }

  /**
   * Updates all particle systems, flames, and speed lines.
   */
  update(deltaTime, carMesh, forwardSpeed, isDrifting, isNitroActive) {
    const absSpeed = Math.abs(forwardSpeed);

    // 1. Update & Emit Drift Smoke Particles
    if (carMesh && (isDrifting || (absSpeed > 8.0 && forwardSpeed < 0))) {
      // Calculate rear left and right wheel world positions
      this._rearLeft.set(-0.85, 0.3, 1.4).applyMatrix4(carMesh.matrixWorld);
      this._rearRight.set(0.85, 0.3, 1.4).applyMatrix4(carMesh.matrixWorld);

      this.spawnSmokePuff(this._rearLeft);
      this.spawnSmokePuff(this._rearRight);
    }

    // Animate active smoke particles
    for (const p of this.smokePool) {
      if (!p.visible) continue;

      p.userData.age += deltaTime;
      const progress = p.userData.age / p.userData.maxLife;

      if (progress >= 1.0) {
        p.visible = false;
      } else {
        p.position.y += p.userData.velY * deltaTime;
        const currentScale = 0.6 + progress * 2.2;
        p.scale.set(currentScale, currentScale, currentScale);
        p.material.opacity = 0.35 * (1.0 - progress);
      }
    }

    // 2. Update Nitro Exhaust Flames
    if (carMesh && isNitroActive) {
      const jitter = 0.8 + Math.random() * 0.5;

      const flameLeftPos = new THREE.Vector3(-0.45, 0.35, 2.1).applyMatrix4(carMesh.matrixWorld);
      const flameRightPos = new THREE.Vector3(0.45, 0.35, 2.1).applyMatrix4(carMesh.matrixWorld);

      this.nitroFlames[0].position.copy(flameLeftPos);
      this.nitroFlames[0].quaternion.copy(carMesh.quaternion);
      this.nitroFlames[0].scale.set(jitter, jitter, jitter * 1.4);
      this.nitroFlames[0].visible = true;

      this.nitroFlames[1].position.copy(flameRightPos);
      this.nitroFlames[1].quaternion.copy(carMesh.quaternion);
      this.nitroFlames[1].scale.set(jitter, jitter, jitter * 1.4);
      this.nitroFlames[1].visible = true;

      this.nitroLight.position.set(
        (flameLeftPos.x + flameRightPos.x) * 0.5,
        flameLeftPos.y,
        (flameLeftPos.z + flameRightPos.z) * 0.5
      );
      this.nitroLight.intensity = 4.5 * jitter;
    } else {
      this.nitroFlames[0].visible = false;
      this.nitroFlames[1].visible = false;
      if (this.nitroLight) this.nitroLight.intensity = 0;
    }

    // 3. Render 2D Radial Speed Lines on Canvas
    this.renderSpeedLines(isNitroActive);
  }

  renderSpeedLines(isNitroActive) {
    if (!this.speedLinesCtx || !this.speedLinesCanvas) return;

    const ctx = this.speedLinesCtx;
    const w = this.speedLinesCanvas.width;
    const h = this.speedLinesCanvas.height;

    ctx.clearRect(0, 0, w, h);
    if (!isNitroActive) return;

    const cx = w * 0.5;
    const cy = h * 0.52;
    const numLines = 28;

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();

    for (let i = 0; i < numLines; i++) {
      const angle = (i / numLines) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
      const innerR = 120 + Math.random() * 80;
      const outerR = Math.max(w, h) * 0.85;

      const x1 = cx + Math.cos(angle) * innerR;
      const y1 = cy + Math.sin(angle) * innerR;
      const x2 = cx + Math.cos(angle) * outerR;
      const y2 = cy + Math.sin(angle) * outerR;

      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  }
}
