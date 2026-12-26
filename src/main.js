import * as THREE from 'three';
import { createSceneSetup } from './scene/setup.js';
import { setupLighting } from './scene/lighting.js';
import { setupEnvironment } from './scene/environment.js';
import { createTrack } from './scene/track.js';
import { createWinterVillage } from './scene/village.js';
import { createCarMesh } from './car/Car.js';
import { PhysicsManager } from './car/PhysicsManager.js';
import { InputController } from './car/InputController.js';
import { CarController } from './car/CarController.js';
import { ChaseCamera } from './car/ChaseCamera.js';
import { CARS } from './car/carData.js';
import { audioManager } from './audio/AudioManager.js';

function createSnow(scene) {
  const count = 7600;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i*3] = (Math.random() - .5) * 180;
    positions[i*3+1] = Math.random() * 55 + 2;
    positions[i*3+2] = (Math.random() - .5) * 180;
    speeds[i] = 2 + Math.random() * 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xf3f8ff, size: .115, transparent: true, opacity: .82, depthWrite: false });
  const flakes = new THREE.Points(geo, mat);
  scene.add(flakes);
  return (dt, target) => {
    const p = geo.attributes.position;
    for (let i = 0; i < count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      y -= speeds[i] * dt;
      x += Math.sin((y + i) * .13) * dt * .7;
      if (y < 0) { y = 42 + Math.random() * 12; x = (Math.random()-.5)*180; z = (Math.random()-.5)*180; }
      if (Math.abs(x-target.x)>95 || Math.abs(z-target.z)>95) { x=target.x+(Math.random()-.5)*180; z=target.z+(Math.random()-.5)*180; }
      p.setXYZ(i,x,y,z);
    }
    p.needsUpdate = true;
    flakes.position.set(target.x, 0, target.z);
  };
}

function addHeadlights(car, scene) {
  const lamps = [];
  for (const x of [-.68, .68]) {
    const light = new THREE.SpotLight(0xdceeff, 85, 72, Math.PI/5, .45, 1.25);
    light.position.set(x, .92, -1.85);
    light.target.position.set(x, .1, -22);
    car.add(light, light.target);
    lamps.push(light);
  }
  return lamps;
}

function startWorld() {
  const canvas = document.getElementById('webgl-canvas');
  const setup = createSceneSetup(canvas);
  if (!setup) return;
  const { scene, camera, registerAnimateCallback } = setup;
  setupLighting(scene);
  setupEnvironment(scene);
  createTrack(scene);
  const villageUpdate = createWinterVillage(scene);
  const physics = new PhysicsManager(null);
  const selectedCar = CARS[0];
  const carObj = createCarMesh(selectedCar);
  carObj.mesh.position.set(0, .4, 0);
  scene.add(carObj.mesh);
  const input = new InputController();
  const driver = new CarController(carObj, physics, input, { peakGrip: .55, maxSpeed: 31 });
  driver.enabled = true;
  const cameraRig = new ChaseCamera(camera, carObj.mesh);
  const headlights = addHeadlights(carObj.mesh, scene);
  const snowUpdate = createSnow(scene);
  const info = document.getElementById('info-overlay');
  info.classList.remove('hidden');
  document.body.classList.remove('menu-active');
  document.getElementById('info-badge').textContent = 'СВОБОДНОЕ КАТАНИЕ';
  document.getElementById('info-car-name').textContent = 'Зимняя глушь · ВАЗ-2107';
  document.getElementById('info-controls').textContent = 'WASD / стрелки — ехать · SPACE — ручник · C — камера · R — вернуть машину';
  const hint = document.getElementById('camera-mode-hint');
  if (hint) hint.textContent = 'ТИХИЙ ЗИМНИЙ МИР';
  const speed = document.createElement('div');
  speed.id = 'free-roam-speed';
  speed.textContent = '0 км/ч';
  info.appendChild(speed);

  // A fixed 120 Hz simulation keeps steering and tyre response consistent at 30/60/120+ FPS.
  const FIXED_STEP = 1 / 120;
  const MAX_FRAME_DELTA = 0.1;
  const MAX_STEPS_PER_FRAME = 12;
  let previous = performance.now();
  let accumulator = 0;
  registerAnimateCallback(() => {
    const now = performance.now();
    const frameDt = Math.min(Math.max((now - previous) / 1000, 0), MAX_FRAME_DELTA);
    previous = now;
    input.update(frameDt);
    accumulator = Math.min(accumulator + frameDt, FIXED_STEP * MAX_STEPS_PER_FRAME);
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
      driver.update(FIXED_STEP);
      physics.update(FIXED_STEP);\n      driver.syncVisual();
      accumulator -= FIXED_STEP;
      steps++;
    }
    cameraRig.update(frameDt);
    snowUpdate(frameDt, carObj.mesh.position);
    villageUpdate(frameDt);
    audioManager.update(Math.abs(driver.forwardSpeed)*3.6, input.keys.forward, driver.isDrifting, false);
    speed.textContent = Math.round(Math.abs(driver.forwardSpeed)*3.6) + ' км/ч';
    const nightFactor = (Math.sin(now*.000035)+1)/2;
    headlights.forEach(l => { l.intensity = 58 + nightFactor*48; });
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyC' && !event.repeat) {
      const mode = cameraRig.toggleMode();
      if (hint) hint.textContent = mode === 'cockpit' ? 'КАМЕРА: ИЗ САЛОНА' : 'КАМЕРА: СНАРУЖИ';
    }
    if (event.code === 'KeyR') {
      physics.carBody.position.set(carObj.mesh.position.x, .4, carObj.mesh.position.z);
      physics.carBody.quaternion.set(0,0,0,1);
      physics.carBody.velocity.set(0,0,0);
      physics.carBody.angularVelocity.set(0,0,0);
      driver.yawRate = 0;
      driver.lateralSpeed = 0;
    }
  });
  console.log('KLUMGE free winter roam ready');
}

window.addEventListener('DOMContentLoaded', startWorld);
