import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createCarMesh(config = {}) {
  const carGroup = new THREE.Group();

  // Color Palette Resolution
  let bodyColor = 0xdc2626;     // Default Crimson Sport Red
  let accentColor = 0x1e293b;   // Default Dark Carbon Gray
  const glassColor = 0x0f172a;    // Tinted Dark Glass
  const chromeColor = 0xe2e8f0;   // Metallic Chrome

  if (typeof config === 'number') {
    bodyColor = config;
  } else if (typeof config === 'string') {
    bodyColor = parseInt(config.replace('#', '0x'), 16);
  } else if (typeof config === 'object' && config !== null) {
    if (config.colorNum !== undefined) bodyColor = config.colorNum;
    else if (config.bodyColor !== undefined) bodyColor = config.bodyColor;
    else if (config.colorHex !== undefined) bodyColor = parseInt(config.colorHex.replace('#', '0x'), 16);

    if (config.accentColorNum !== undefined) accentColor = config.accentColorNum;
    else if (config.accentColor !== undefined) accentColor = config.accentColor;
    else if (config.accentHex !== undefined) accentColor = parseInt(config.accentHex.replace('#', '0x'), 16);
  }

  // Materials
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.3,
    metalness: 0.5
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.6,
    metalness: 0.2
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: glassColor,
    roughness: 0.1,
    metalness: 0.9
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: chromeColor,
    roughness: 0.2,
    metalness: 0.9
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x93c5fd,
    emissiveIntensity: 1.8,
    roughness: 0.1
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
    roughness: 0.1
  });

  // 1. Main Lower Chassis / Body Shell
  const chassisGeo = new THREE.BoxGeometry(1.9, 0.55, 4.0);
  const chassisMesh = new THREE.Mesh(chassisGeo, bodyMat);
  chassisMesh.position.y = 0.45;
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  carGroup.add(chassisMesh);

  // Front Bumper / Splitter
  const splitterGeo = new THREE.BoxGeometry(2.0, 0.15, 0.5);
  const splitterMesh = new THREE.Mesh(splitterGeo, darkMat);
  splitterMesh.position.set(0, 0.25, -2.05);
  splitterMesh.castShadow = true;
  carGroup.add(splitterMesh);

  // Side Skirts (Left & Right)
  const skirtGeo = new THREE.BoxGeometry(0.1, 0.15, 3.2);
  const skirtLeft = new THREE.Mesh(skirtGeo, darkMat);
  skirtLeft.position.set(0.98, 0.25, 0);
  const skirtRight = skirtLeft.clone();
  skirtRight.position.x = -0.98;
  carGroup.add(skirtLeft);
  carGroup.add(skirtRight);

  // 2. Cabin / Roof Structure
  const cabinGeo = new THREE.BoxGeometry(1.5, 0.5, 2.0);
  const cabinMesh = new THREE.Mesh(cabinGeo, bodyMat);
  cabinMesh.position.set(0, 0.95, 0.1);
  cabinMesh.castShadow = true;
  carGroup.add(cabinMesh);

  // Windshield (Front Glass)
  const windshieldGeo = new THREE.BufferGeometry();
  // Simple slanted windshield plane
  const windshieldMat = glassMat;
  const wsGeo = new THREE.BoxGeometry(1.42, 0.46, 0.1);
  const wsMesh = new THREE.Mesh(wsGeo, windshieldMat);
  wsMesh.position.set(0, 0.92, -0.88);
  wsMesh.rotation.x = Math.PI * 0.18;
  carGroup.add(wsMesh);

  // Rear Window
  const rwMesh = new THREE.Mesh(wsGeo, windshieldMat);
  rwMesh.position.set(0, 0.92, 1.08);
  rwMesh.rotation.x = -Math.PI * 0.18;
  carGroup.add(rwMesh);

  // Side Windows (Left & Right)
  const sideWinGeo = new THREE.BoxGeometry(0.08, 0.38, 1.6);
  const sideWinLeft = new THREE.Mesh(sideWinGeo, windshieldMat);
  sideWinLeft.position.set(0.74, 0.95, 0.1);
  const sideWinRight = sideWinLeft.clone();
  sideWinRight.position.x = -0.74;
  carGroup.add(sideWinLeft);
  carGroup.add(sideWinRight);

  // Roof Top Plate
  const roofPlateGeo = new THREE.BoxGeometry(1.46, 0.08, 1.7);
  const roofPlate = new THREE.Mesh(roofPlateGeo, darkMat);
  roofPlate.position.set(0, 1.2, 0.1);
  carGroup.add(roofPlate);

  // 3. Headlights & Taillights
  const headlightGeo = new THREE.BoxGeometry(0.4, 0.12, 0.1);
  const hlLeft = new THREE.Mesh(headlightGeo, headlightMat);
  hlLeft.position.set(0.65, 0.55, -2.0);
  const hlRight = hlLeft.clone();
  hlRight.position.x = -0.65;
  carGroup.add(hlLeft);
  carGroup.add(hlRight);

  const taillightGeo = new THREE.BoxGeometry(0.45, 0.12, 0.1);
  const tlLeft = new THREE.Mesh(taillightGeo, taillightMat);
  tlLeft.position.set(0.65, 0.55, 2.0);
  const tlRight = tlLeft.clone();
  tlRight.position.x = -0.65;
  carGroup.add(tlLeft);
  carGroup.add(tlRight);

  // 4. Rear Spoiler Wing
  const wingPostGeo = new THREE.BoxGeometry(0.08, 0.4, 0.15);
  const postLeft = new THREE.Mesh(wingPostGeo, darkMat);
  postLeft.position.set(0.6, 0.88, 1.8);
  const postRight = postLeft.clone();
  postRight.position.x = -0.6;
  carGroup.add(postLeft);
  carGroup.add(postRight);

  const wingBladeGeo = new THREE.BoxGeometry(1.9, 0.06, 0.4);
  const wingBlade = new THREE.Mesh(wingBladeGeo, darkMat);
  wingBlade.position.set(0, 1.1, 1.82);
  wingBlade.castShadow = true;
  carGroup.add(wingBlade);

  // 5. Wheels Creation (Rubber Tire + Rim)
  const wheelRadius = 0.4;
  const wheelWidth = 0.3;
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 20);
  wheelGeo.rotateZ(Math.PI / 2); // Orient cylinder horizontally along X axis

  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.55, wheelRadius * 0.55, wheelWidth + 0.02, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  // Helper to construct wheel group
  function createWheelMesh() {
    const wheelMeshGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    wheelMeshGroup.add(tire);

    const rim = new THREE.Mesh(rimGeo, chromeMat);
    wheelMeshGroup.add(rim);

    // Spokes detail
    const spokeGeo = new THREE.BoxGeometry(wheelWidth + 0.03, wheelRadius * 0.85, 0.06);
    const spoke1 = new THREE.Mesh(spokeGeo, chromeMat);
    const spoke2 = spoke1.clone();
    spoke2.rotation.x = Math.PI / 3;
    const spoke3 = spoke1.clone();
    spoke3.rotation.x = -Math.PI / 3;

    wheelMeshGroup.add(spoke1);
    wheelMeshGroup.add(spoke2);
    wheelMeshGroup.add(spoke3);

    return wheelMeshGroup;
  }

  // Wheel Positions
  const frontZ = -1.25;
  const rearZ = 1.25;
  const wheelX = 0.95;
  const wheelY = 0.4;

  // Front Left Steering Pivot
  const flPivot = new THREE.Group();
  flPivot.position.set(wheelX, wheelY, frontZ);
  const flWheel = createWheelMesh();
  flPivot.add(flWheel);
  carGroup.add(flPivot);

  // Front Right Steering Pivot
  const frPivot = new THREE.Group();
  frPivot.position.set(-wheelX, wheelY, frontZ);
  const frWheel = createWheelMesh();
  frPivot.add(frWheel);
  carGroup.add(frPivot);

  // Rear Left Wheel
  const rlWheel = createWheelMesh();
  rlWheel.position.set(wheelX, wheelY, rearZ);
  carGroup.add(rlWheel);

  // Rear Right Wheel
  const rrWheel = createWheelMesh();
  rrWheel.position.set(-wheelX, wheelY, rearZ);
  carGroup.add(rrWheel);

  // Load the actual VAZ-2107 asset; keep the procedural mesh as a network/error fallback.
  const vazLoader = new GLTFLoader();
  vazLoader.load(new URL('../../model/vaz2107.gltf', import.meta.url).href, (gltf) => {
    const model = gltf.scene;
    model.rotation.y = Math.PI;
    const initialBox = new THREE.Box3().setFromObject(model);
    const initialSize = initialBox.getSize(new THREE.Vector3());
    const targetLength = 4.25;
    const scale = targetLength / Math.max(initialSize.x, initialSize.z);
    model.scale.setScalar(scale);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= bounds.min.y;
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        if (node.material) {
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const material of mats) {
            material.envMapIntensity = 1.15;
            for (const texture of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap, material.aoMap]) {
              if (texture) texture.anisotropy = 8;
            }
            if ('roughness' in material) material.roughness = Math.min(material.roughness ?? .6, .48);
          }
        }
      }
    });
    for (const child of carGroup.children) child.visible = false;
    carGroup.add(model);
  }, undefined, (error) => {
    console.warn('VAZ model unavailable; using procedural fallback.', error);
  });

  return {
    mesh: carGroup,
    frontLeftPivot: flPivot,
    frontRightPivot: frPivot,
    wheels: [flWheel, frWheel, rlWheel, rrWheel]
  };
}
