import * as THREE from 'three';

export function createTrack(scene) {
  // 1. Define Track Centerline Curve (High-Speed Oval Speedway Layout)
  const points = [
    // Main Straight (Spawn & Start/Finish at Z=0, driving in -Z forward direction)
    new THREE.Vector3(0, 0, 0),        // Start / Finish Gantry (u = 0.0)
    new THREE.Vector3(0, 0, -80),
    new THREE.Vector3(0, 0, -160),
    new THREE.Vector3(0, 0, -240),
    new THREE.Vector3(0, 0, -320),     // South Straight End

    // Turn 1 & 2 (South Sweeper - Wide gentle arc, radius 85m)
    new THREE.Vector3(15, 0, -370),
    new THREE.Vector3(45, 0, -405),
    new THREE.Vector3(85, 0, -420),
    new THREE.Vector3(125, 0, -405),
    new THREE.Vector3(155, 0, -370),
    new THREE.Vector3(170, 0, -320),    // South Arc Exit into Back Straight

    // Back Straight (driving in +Z direction)
    new THREE.Vector3(170, 0, -240),
    new THREE.Vector3(170, 0, -160),
    new THREE.Vector3(170, 0, -80),
    new THREE.Vector3(170, 0, 0),
    new THREE.Vector3(170, 0, 80),
    new THREE.Vector3(170, 0, 160),
    new THREE.Vector3(170, 0, 240),
    new THREE.Vector3(170, 0, 320),     // North Straight End

    // Turn 3 & 4 (North Sweeper - Wide gentle arc, radius 85m)
    new THREE.Vector3(155, 0, 370),
    new THREE.Vector3(125, 0, 405),
    new THREE.Vector3(85, 0, 420),
    new THREE.Vector3(45, 0, 405),
    new THREE.Vector3(15, 0, 370),
    new THREE.Vector3(0, 0, 320),       // North Arc Exit into Main Straight

    // Main Straight Entry
    new THREE.Vector3(0, 0, 240),
    new THREE.Vector3(0, 0, 160),
    new THREE.Vector3(0, 0, 80),
  ];

  const trackCurve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5);
  const TRACK_WIDTH = 20; // 20 units wide - ultra-spacious 4-lane superspeedway
  const KERB_WIDTH = 2.0; // Red/white rumble strip width
  const SAMPLES = 800; // High resolution for smooth curves

  // 2. Generate Road Geometry procedurally
  const roadPositions = [];
  const roadNormals = [];
  const roadUVs = [];
  const roadIndices = [];

  const kerbPositions = [];
  const kerbNormals = [];
  const kerbColors = [];
  const kerbIndices = [];

  const railPositions = [];
  const railNormals = [];
  const railIndices = [];

  const up = new THREE.Vector3(0, 1, 0);

  // Sample points along the curve
  const curvePoints = trackCurve.getSpacedPoints(SAMPLES);
  
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    const pt = trackCurve.getPointAt(u % 1.0);
    const tangent = trackCurve.getTangentAt(u % 1.0).normalize();
    
    // Side vector perpendicular to path direction
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();

    // Road Vertices (Left & Right)
    const leftPt = pt.clone().addScaledVector(side, TRACK_WIDTH / 2);
    const rightPt = pt.clone().addScaledVector(side, -TRACK_WIDTH / 2);

    roadPositions.push(leftPt.x, leftPt.y + 0.05, leftPt.z);
    roadPositions.push(rightPt.x, rightPt.y + 0.05, rightPt.z);

    roadNormals.push(0, 1, 0);
    roadNormals.push(0, 1, 0);

    const vLength = u * 40; // Texture repetition
    roadUVs.push(0, vLength);
    roadUVs.push(1, vLength);

    // Kerb Vertices (Left kerb & Right kerb)
    const kerbLeftOuter = pt.clone().addScaledVector(side, TRACK_WIDTH / 2 + KERB_WIDTH);
    const kerbRightOuter = pt.clone().addScaledVector(side, -(TRACK_WIDTH / 2 + KERB_WIDTH));

    // Kerb quad left
    const kerbIdxStart = (kerbPositions.length / 3);
    
    // Color pattern (alternating red and white stripes)
    const stripePattern = Math.floor(u * 160) % 2 === 0;
    const r = stripePattern ? 0.16 : 0.94;
    const g = stripePattern ? 0.48 : 0.97;
    const b = stripePattern ? 0.82 : 1.0;

    // Left Kerb
    kerbPositions.push(leftPt.x, leftPt.y + 0.1, leftPt.z);
    kerbPositions.push(kerbLeftOuter.x, kerbLeftOuter.y + 0.08, kerbLeftOuter.z);
    kerbNormals.push(0, 1, 0, 0, 1, 0);
    kerbColors.push(r, g, b, r, g, b);

    // Right Kerb
    kerbPositions.push(rightPt.x, rightPt.y + 0.1, rightPt.z);
    kerbPositions.push(kerbRightOuter.x, kerbRightOuter.y + 0.08, kerbRightOuter.z);
    kerbNormals.push(0, 1, 0, 0, 1, 0);
    kerbColors.push(r, g, b, r, g, b);

    // Barrier Guardrails
    const railHeight = 1.4;
    const railLeftBase = kerbLeftOuter.clone();
    const railRightBase = kerbRightOuter.clone();

    const rIdx = (railPositions.length / 3);
    railPositions.push(railLeftBase.x, railLeftBase.y, railLeftBase.z);
    railPositions.push(railLeftBase.x, railLeftBase.y + railHeight, railLeftBase.z);
    railPositions.push(railRightBase.x, railRightBase.y, railRightBase.z);
    railPositions.push(railRightBase.x, railRightBase.y + railHeight, railRightBase.z);

    const sideNormLeft = side.clone().negate();
    const sideNormRight = side.clone();

    railNormals.push(sideNormLeft.x, 0, sideNormLeft.z);
    railNormals.push(sideNormLeft.x, 0, sideNormLeft.z);
    railNormals.push(sideNormRight.x, 0, sideNormRight.z);
    railNormals.push(sideNormRight.x, 0, sideNormRight.z);

    // Indices calculation
    if (i < SAMPLES) {
      const currentRoad = i * 2;
      const nextRoad = (i + 1) * 2;

      // Road Triangles
      roadIndices.push(currentRoad, nextRoad, currentRoad + 1);
      roadIndices.push(currentRoad + 1, nextRoad, nextRoad + 1);

      // Kerb Triangles
      const kCur = i * 4;
      const kNext = (i + 1) * 4;

      // Left kerb quad
      kerbIndices.push(kCur, kNext, kCur + 1);
      kerbIndices.push(kCur + 1, kNext, kNext + 1);
      // Right kerb quad
      kerbIndices.push(kCur + 2, kNext + 2, kCur + 3);
      kerbIndices.push(kCur + 3, kNext + 2, kNext + 3);

      // Rail Triangles
      const rCur = i * 4;
      const rNext = (i + 1) * 4;
      // Left rail
      railIndices.push(rCur, rCur + 1, rNext);
      railIndices.push(rNext, rCur + 1, rNext + 1);
      // Right rail
      railIndices.push(rCur + 2, rNext + 2, rCur + 3);
      railIndices.push(rNext + 2, rNext + 3, rCur + 3);
    }
  }

  // 3. Build Road Mesh
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUVs, 2));
  roadGeo.setIndex(roadIndices);

  // Procedural Asphalt Texture Generator with center white line
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const ctx = roadCanvas.getContext('2d');

  // Dark asphalt base
  ctx.fillStyle = '#4c5962';
  ctx.fillRect(0, 0, 512, 512);

  // Asphalt grain noise
  for (let i = 0; i < 30000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const gray = Math.floor(Math.random() * 46 + 43);
    ctx.fillStyle = `rgb(${gray},${gray},${gray})`;
    ctx.fillRect(x, y, 1, 1);
  }

  // Edges solid lines (White)
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(16, 0, 8, 512);
  ctx.fillRect(488, 0, 8, 512);

  // Center dashed line (Yellow)
  ctx.fillStyle = '#f59e0b';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(250, y, 12, 36);
  }

  const roadTexture = new THREE.CanvasTexture(roadCanvas);
  roadTexture.wrapS = THREE.ClampToEdgeWrapping;
  roadTexture.wrapT = THREE.RepeatWrapping;
  roadTexture.repeat.set(1, 40);

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTexture,
    roughness: 0.28,
    metalness: 0.22
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // 4. Build Kerbs Mesh
  const kerbGeo = new THREE.BufferGeometry();
  kerbGeo.setAttribute('position', new THREE.Float32BufferAttribute(kerbPositions, 3));
  kerbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(kerbNormals, 3));
  kerbGeo.setAttribute('color', new THREE.Float32BufferAttribute(kerbColors, 3));
  kerbGeo.setIndex(kerbIndices);

  const kerbMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.1
  });

  const kerbMesh = new THREE.Mesh(kerbGeo, kerbMat);
  kerbMesh.receiveShadow = true;
  scene.add(kerbMesh);

  // 5. Build Guardrail Barriers Mesh
  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
  railGeo.setAttribute('normal', new THREE.Float32BufferAttribute(railNormals, 3));
  railGeo.setIndex(railIndices);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xb9cbd4,
    roughness: 0.24,
    metalness: 0.72,
    side: THREE.DoubleSide
  });

  const railMesh = new THREE.Mesh(railGeo, railMat);
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  scene.add(railMesh);

  // 6. Create Start / Finish Line Arch Gantry
  createStartGantry(scene, points[0]);

  return {
    trackCurve,
    trackWidth: TRACK_WIDTH,
    roadMesh
  };
}

// Overhead Start / Finish Line Gantry
function createStartGantry(scene, startPt) {
  const gantryGroup = new THREE.Group();

  // Metal Pillar Pillars (Left & Right - Placed 15m from center, well clear of 20m road & kerbs)
  const pillarGeo = new THREE.CylinderGeometry(0.5, 0.5, 9, 12);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.2 });

  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-15, 4.5, startPt.z);
  leftPillar.castShadow = true;
  gantryGroup.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(15, 4.5, startPt.z);
  rightPillar.castShadow = true;
  gantryGroup.add(rightPillar);

  // Overhead Crossbar
  const barGeo = new THREE.BoxGeometry(31, 1.2, 1.2);
  const barMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 });
  const bar = new THREE.Mesh(barGeo, barMat);
  bar.position.set(0, 9, startPt.z);
  bar.castShadow = true;
  gantryGroup.add(bar);

  // Start / Finish Banner Text / Checkered Board
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 512;
  bannerCanvas.height = 128;
  const bCtx = bannerCanvas.getContext('2d');

  // Checkered pattern background
  const size = 32;
  for (let x = 0; x < 512; x += size) {
    for (let y = 0; y < 128; y += size) {
      bCtx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#ffffff' : '#0f172a';
      bCtx.fillRect(x, y, size, size);
    }
  }

  // Text Overlay
  bCtx.fillStyle = '#ef4444';
  bCtx.fillRect(100, 34, 312, 60);
  bCtx.font = 'bold 32px sans-serif';
  bCtx.fillStyle = '#ffffff';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('START / FINISH', 256, 64);

  const bannerTex = new THREE.CanvasTexture(bannerCanvas);
  const bannerGeo = new THREE.PlaneGeometry(24, 3.5);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide });
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 7.2, startPt.z);
  banner.castShadow = true;
  gantryGroup.add(banner);

  // Checkered Start Line on Road Surface
  const gridCanvas = document.createElement('canvas');
  gridCanvas.width = 256;
  gridCanvas.height = 64;
  const gCtx = gridCanvas.getContext('2d');
  const sq = 16;
  for (let x = 0; x < 256; x += sq) {
    for (let y = 0; y < 64; y += sq) {
      gCtx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#111111';
      gCtx.fillRect(x, y, sq, sq);
    }
  }

  const gridTex = new THREE.CanvasTexture(gridCanvas);
  const startGridGeo = new THREE.PlaneGeometry(20, 4);
  const startGridMat = new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.8 });
  const startGrid = new THREE.Mesh(startGridGeo, startGridMat);
  startGrid.rotation.x = -Math.PI / 2;
  startGrid.position.set(0, 0.08, startPt.z);
  startGrid.receiveShadow = true;
  gantryGroup.add(startGrid);

  scene.add(gantryGroup);
}
