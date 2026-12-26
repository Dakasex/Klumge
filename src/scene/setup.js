import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export function createSceneSetup(canvas) {
  // Check WebGL Availability
  if (!window.WebGLRenderingContext) {
    showWebGLError(canvas, 'Your browser does not support WebGL.');
    return null;
  }

  // 1. Scene creation
  const scene = new THREE.Scene();

  // 2. Camera setup (Chase-cam position over track start line)
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    2000
  );
  camera.position.set(0, 7, 210);

  // 3. WebGL Renderer setup with fallback error handling
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
  } catch (e) {
    showWebGLError(canvas, 'WebGL context creation failed. Please ensure WebGL is enabled in your browser.');
    return null;
  }

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // 4. Orbit Controls (Disabled by default so ChaseCamera has full control)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.target.set(0, 2, 140);
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.minDistance = 5;
  controls.maxDistance = 400;
  controls.enabled = false;
  controls.update();

  // 5. Window Resize Handler
  function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  window.addEventListener('resize', onWindowResize);

  // 6. Animation Loop callbacks
  const animateCallbacks = [];

  function registerAnimateCallback(fn) {
    animateCallbacks.push(fn);
  }

  renderer.setAnimationLoop((time) => {
    if (controls && controls.enabled) {
      controls.update();
    }
    for (let i = 0; i < animateCallbacks.length; i++) {
      animateCallbacks[i](time);
    }
    renderer.render(scene, camera);
  });

  return {
    scene,
    camera,
    renderer,
    controls,
    registerAnimateCallback
  };
}

function showWebGLError(canvas, msg) {
  const container = canvas.parentElement || document.body;
  const errDiv = document.createElement('div');
  errDiv.style.position = 'absolute';
  errDiv.style.top = '50%';
  errDiv.style.left = '50%';
  errDiv.style.transform = 'translate(-50%, -50%)';
  errDiv.style.color = '#ef4444';
  errDiv.style.fontFamily = 'sans-serif';
  errDiv.style.textAlign = 'center';
  errDiv.style.padding = '20px';
  errDiv.style.background = 'rgba(15, 23, 42, 0.9)';
  errDiv.style.borderRadius = '10px';
  errDiv.style.border = '1px solid #ef4444';
  errDiv.innerHTML = `<h2>WebGL Error</h2><p style="margin-top:8px;color:#94a3b8;">${msg}</p>`;
  container.appendChild(errDiv);
}
