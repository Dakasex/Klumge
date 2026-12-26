import * as THREE from 'three';

export function setupEnvironment(scene) {
  // 1. Scene Fog (Atmospheric horizon blending)
  const skyColor = new THREE.Color(0x70a6ff);
  const fogColor = new THREE.Color(0xd6e6ff);
  
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2(fogColor, 0.0012);

  // 2. Skysphere Gradient Mesh (Smooth horizon transition)
  const skyGeo = new THREE.SphereGeometry(1200, 32, 15);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: skyColor },
      bottomColor: { value: fogColor },
      offset: { value: 30 },
      exponent: { value: 0.6 }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize( vWorldPosition + offset ).y;
        gl_FragColor = vec4( mix( bottomColor, topColor, max( pow( max( h, 0.0 ), exponent ), 0.0 ) ), 1.0 );
      }
    `,
    side: THREE.BackSide
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // 3. Ground Terrain Mesh (Grass terrain around the circuit)
  const terrainGeo = new THREE.PlaneGeometry(1600, 1600, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);

  // Subtle height variation (rolling hills far outside track perimeter)
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Keep entire circuit corridor flat, raise outer terrain into hills beyond track radius (> 520)
    const distFromCenter = Math.sqrt(x * x + z * z);
    if (distFromCenter > 520) {
      const hillHeight = Math.sin(x * 0.02) * Math.cos(z * 0.02) * 14 +
                         Math.sin(x * 0.005 + z * 0.005) * 28;
      pos.setY(i, Math.max(0, hillHeight));
    }
  }
  terrainGeo.computeVertexNormals();

  // Procedural canvas grass texture generator
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2d5a27';
  ctx.fillRect(0, 0, 512, 512);

  // Add grass texture detail
  for (let i = 0; i < 40000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = Math.random() * 30 - 15;
    const r = Math.min(255, Math.max(0, 45 + shade));
    const g = Math.min(255, Math.max(0, 95 + shade));
    const b = Math.min(255, Math.max(0, 35 + shade));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const grassTexture = new THREE.CanvasTexture(canvas);
  grassTexture.wrapS = THREE.RepeatWrapping;
  grassTexture.wrapT = THREE.RepeatWrapping;
  grassTexture.repeat.set(60, 60);

  const terrainMat = new THREE.MeshStandardMaterial({
    map: grassTexture,
    roughness: 0.9,
    metalness: 0.05
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.y = -0.15; // Slightly below track level
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 4. Add Scenery Trees around the track
  addSceneryObjects(scene);
}

function addSceneryObjects(scene) {
  // Tree Trunk & Crown Geometries for instancing/batching
  const trunkGeo = new THREE.CylinderGeometry(0.4, 0.7, 4, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  
  const leavesGeo = new THREE.ConeGeometry(3.5, 9, 7);
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x1e4620, roughness: 0.8 });

  // Tree positions far outside the racing track curve bounds (radius > 410)
  const treePositions = [];
  const numTrees = 140;
  
  for (let i = 0; i < numTrees; i++) {
    const angle = (i / numTrees) * Math.PI * 2;
    const radius = 410 + Math.random() * 200 + (Math.sin(angle * 3) * 60);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    treePositions.push({ x, z, scale: 0.8 + Math.random() * 0.5 });
  }

  const treeGroup = new THREE.Group();

  treePositions.forEach(pos => {
    const tree = new THREE.Group();

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 2;
    trunk.castShadow = true;
    tree.add(trunk);

    const leaves = new THREE.Mesh(leavesGeo, leavesMat);
    leaves.position.y = 75 * 0.1;
    leaves.castShadow = true;
    tree.add(leaves);

    tree.position.set(pos.x, 0, pos.z);
    tree.scale.setScalar(pos.scale);
    treeGroup.add(tree);
  });

  scene.add(treeGroup);
}
