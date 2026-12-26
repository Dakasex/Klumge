import * as CANNON from 'cannon-es';
import { createSceneSetup } from './scene/setup.js';
import { setupLighting } from './scene/lighting.js';
import { setupEnvironment } from './scene/environment.js';
import { createTrack } from './scene/track.js';

import { createCarMesh } from './car/Car.js';
import { PhysicsManager } from './car/PhysicsManager.js';
import { InputController } from './car/InputController.js';
import { CarController } from './car/CarController.js';
import { ChaseCamera } from './car/ChaseCamera.js';
import { AICarController } from './ai/AICarController.js';
import { RaceManager } from './race/RaceManager.js';
import { initCarSelectScreen } from './ui/carSelectScreen.js';

// Phase 5: Audio & VFX Modules
import { audioManager } from './audio/AudioManager.js';
import { NitroSystem } from './vfx/NitroSystem.js';
import { ParticleManager } from './vfx/ParticleManager.js';

/**
 * Game State Management
 * MENU: Car Selection Screen overlay active, 3D race not started
 * RACE: Active 3D driving simulation with AI opponents and race logic
 */
export const GAME_STATE = {
  MENU: 'MENU',
  RACE: 'RACE'
};

let currentGameState = GAME_STATE.MENU;

/**
 * Starts the 3D Race session with the selected vehicle configuration and 2 AI Opponents.
 * @param {Object} selectedCar - Vehicle configuration with color and physics parameters.
 */
function startRace(selectedCar) {
  currentGameState = GAME_STATE.RACE;
  document.body.classList.remove('menu-active');

  // Initialize Web Audio Engine
  audioManager.init();

  const canvas = document.getElementById('webgl-canvas');
  if (!canvas) {
    console.error('Canvas element #webgl-canvas not found!');
    return;
  }

  // Update & Show In-Race Info Overlay
  const infoOverlay = document.getElementById('info-overlay');
  const infoCarName = document.getElementById('info-car-name');
  if (infoCarName && selectedCar) {
    infoCarName.textContent = `Car: ${selectedCar.name} (${selectedCar.badge} • ${selectedCar.colorName})`;
  }
  if (infoOverlay) {
    infoOverlay.classList.remove('hidden');
  }

  // 1. Scene, Camera, Renderer, Controls & Animation Loop Setup
  const setup = createSceneSetup(canvas);
  if (!setup) return;

  const { scene, camera, controls, registerAnimateCallback } = setup;

  if (controls) {
    controls.enabled = false;
  }

  // 2. Setup Lighting & Environment
  setupLighting(scene);
  setupEnvironment(scene);

  // 3. Construct 3D Circuit Race Track (Road, Kerbs, Barriers, Start Line)
  const trackData = createTrack(scene);

  // 4. Initialize Cannon-es Physics World & Boundary Colliders
  const physicsManager = new PhysicsManager(trackData ? trackData.trackCurve : null);

  // 5. Create Player Car (Grid Position 1: Center Pole X=0, Z=0)
  const carMeshObj = createCarMesh(selectedCar);
  carMeshObj.mesh.name = selectedCar.name || 'Player';
  scene.add(carMeshObj.mesh);

  const inputController = new InputController();
  const carController = new CarController(carMeshObj, physicsManager, inputController, selectedCar.physics);
  carController.enabled = false; // Locked until countdown finishes
  carController.update(0);

  // 6. Create AI Opponent 1: "Viper GT" (Emerald Green, Grid Row 2 Left X=-3.5, Z=12)
  const ai1Config = {
    name: 'VAZ 2107 Rally #02',
    colorNum: 0x9ca3af,
    colorHex: '#9ca3af',
    accentColorNum: 0x0f172a,
    maxSpeed: 35.0, // snow rally pace
    maxEngineForce: 24000,
    laneOffset: -2.5, // Inside left racing line
    cornerSpeedMin: 26.0
  };
  const ai1MeshObj = createCarMesh(ai1Config);
  ai1MeshObj.mesh.name = 'Viper GT (AI)';
  scene.add(ai1MeshObj.mesh);

  const ai1SpawnPos = new CANNON.Vec3(-3.5, 0.4, 12);
  const ai1Body = physicsManager.createAICarBody(ai1SpawnPos);
  const ai1Controller = new AICarController('ai-1', ai1MeshObj, ai1Body, trackData.trackCurve, ai1Config);
  ai1Controller.syncMesh();

  // 7. Create AI Opponent 2: "Phantom RS" (Cyber Purple, Grid Row 3 Right X=3.5, Z=24)
  const ai2Config = {
    name: 'VAZ 2107 Rally #03',
    colorNum: 0x263c59,
    colorHex: '#263c59',
    accentColorNum: 0x18181b,
    maxSpeed: 37.0, // snow rally pace
    maxEngineForce: 23000,
    laneOffset: 2.5, // Outside right racing line
    cornerSpeedMin: 25.0
  };
  const ai2MeshObj = createCarMesh(ai2Config);
  ai2MeshObj.mesh.name = 'Phantom RS (AI)';
  scene.add(ai2MeshObj.mesh);

  const ai2SpawnPos = new CANNON.Vec3(3.5, 0.4, 24);
  const ai2Body = physicsManager.createAICarBody(ai2SpawnPos);
  const ai2Controller = new AICarController('ai-2', ai2MeshObj, ai2Body, trackData.trackCurve, ai2Config);
  ai2Controller.syncMesh();

  // 8. Setup Smooth Chase Camera Following Player Car
  const chaseCamera = new ChaseCamera(camera, carMeshObj.mesh);

  // 9. Setup Phase 5 Nitro & Particle VFX Subsystems
  const nitroSystem = new NitroSystem(camera);
  const particleManager = new ParticleManager(scene);

  // 10. Setup Race Manager & Checkpoint System (3 Laps)
  const raceManager = new RaceManager(trackData.trackCurve, 3, {
    onRestartRace: () => {
      // Reset player car
      physicsManager.carBody.position.set(0, 0.4, 0);
      physicsManager.carBody.quaternion.set(0, 0, 0, 1);
      physicsManager.carBody.velocity.set(0, 0, 0);
      physicsManager.carBody.angularVelocity.set(0, 0, 0);

      // Reset AI 1
      ai1Body.position.copy(ai1SpawnPos);
      ai1Body.quaternion.set(0, 0, 0, 1);
      ai1Body.velocity.set(0, 0, 0);
      ai1Body.angularVelocity.set(0, 0, 0);
      ai1Controller.currentWaypointIndex = 0;
      ai1Controller.syncMesh();

      // Reset AI 2
      ai2Body.position.copy(ai2SpawnPos);
      ai2Body.quaternion.set(0, 0, 0, 1);
      ai2Body.velocity.set(0, 0, 0);
      ai2Body.angularVelocity.set(0, 0, 0);
      ai2Controller.currentWaypointIndex = 0;
      ai2Controller.syncMesh();

      // Reset Nitro
      nitroSystem.reset();

      // Re-init race manager
      raceManager.setupRacers(carController, [ai1Controller, ai2Controller]);
      raceManager.startCountdown();
    },
    onSelectCar: () => {
      window.location.reload();
    }
  });

  raceManager.setupRacers(carController, [ai1Controller, ai2Controller]);

  // 11. Trigger Race Start Countdown (3.. 2.. 1.. GO!)
  raceManager.startCountdown();

  // C toggles between chase camera and the driver's seat inside the detailed VAZ cabin.
  const onCameraKey = (event) => {
    if (event.code !== 'KeyC' || event.repeat) return;
    const mode = chaseCamera.toggleMode();
    const cameraHint = document.getElementById('camera-mode-hint');
    if (cameraHint) cameraHint.textContent = mode === 'cockpit' ? 'КАМЕРА: САЛОН' : 'КАМЕРА: СНАРУЖИ';
  };
  window.addEventListener('keydown', onCameraKey);

  // 12. Main Animation Loop Callback
  let previousTime = performance.now();

  registerAnimateCallback((time) => {
    const now = performance.now();
    const deltaTime = Math.min((now - previousTime) / 1000, 0.1);
    previousTime = now;

    // Touch steering wheel self-centering and multi-touch pedals
    inputController.update(deltaTime);

    // Step physics simulation
    physicsManager.update(deltaTime);

    // Update Nitro State
    const nitroState = nitroSystem.update(
      deltaTime,
      inputController.keys.nitro,
      carController.forwardSpeed,
      carController.isDrifting
    );

    // Update Player Car with driving enabled flag & nitro boost multipliers
    carController.enabled = raceManager.isDrivingEnabled;
    carController.update(deltaTime, nitroState.speedMultiplier, nitroState.accelMultiplier);

    const speedKmh = carController.forwardSpeed * 3.6;

    // Update Audio Synthesis (Engine RPM, Tire Drift Screech, Nitro Whoosh)
    audioManager.update(speedKmh, inputController.keys.forward, carController.isDrifting, nitroState.isActive);

    // Update 3D Particle VFX (Drift Smoke, Dual Exhaust Flames, Speed Lines)
    particleManager.update(deltaTime, carMeshObj.mesh, carController.forwardSpeed, carController.isDrifting, nitroState.isActive);

    // Update AI Opponent Cars
    ai1Controller.update(deltaTime, raceManager.isDrivingEnabled);
    ai2Controller.update(deltaTime, raceManager.isDrivingEnabled);

    // Update Race Logic (Checkpoints, Laps, Standings, Speedometer, Nitro HUD)
    raceManager.update(deltaTime, speedKmh, nitroState.fuelPercent, nitroState.isActive);

    // Smooth Chase Camera Follow
    chaseCamera.update(deltaTime);
  });

  console.log(`[Phase 5] Race Initialized with Audio, Nitro Boost, Drift VFX & Standings!`);
}

/**
 * Initial Entry Point on Page Load:
 * Launches the Car Select Screen Menu (MENU state)
 */
function init() {
  currentGameState = GAME_STATE.MENU;

  // Initialize the Car Select Screen UI
  initCarSelectScreen((selectedCar) => {
    startRace(selectedCar);
  });

  console.log('[Phase 5] Car Select Screen initialized in MENU state.');
}

window.addEventListener('DOMContentLoaded', init);
