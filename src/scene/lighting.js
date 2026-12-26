import * as THREE from 'three';

export function setupLighting(scene) {
  // 1. Hemisphere Light (Realistic sky color & ground bounce reflection)
  const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x334422, 0.6);
  hemiLight.position.set(0, 500, 0);
  scene.add(hemiLight);

  // 2. Ambient Light (Base illumination)
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(ambientLight);

  // 3. Directional Sunlight (Casts dynamic realistic shadows)
  const dirLight = new THREE.DirectionalLight(0xfff5ea, 1.3);
  dirLight.position.set(200, 300, 150);
  dirLight.castShadow = true;

  // Shadow Map Configuration for clear track & barrier shadows
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 1000;
  
  const d = 350;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;

  scene.add(dirLight);

  return {
    dirLight,
    hemiLight,
    ambientLight
  };
}
