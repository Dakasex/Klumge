import * as CANNON from 'cannon-es';
import * as THREE from 'three';

export class PhysicsManager {
  constructor(trackCurve) {
    // 1. Initialize Physics World
    this.world = new CANNON.World();
    this.world.gravity.set(0, -9.81, 0);

    // SAP Broadphase for fast collision detection
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.solver.iterations = 10;
    this.world.defaultContactMaterial.friction = 0.3;
    this.world.defaultContactMaterial.restitution = 0.1;

    // Contact Materials
    this.groundMaterial = new CANNON.Material('ground');
    this.carMaterial = new CANNON.Material('car');
    this.wallMaterial = new CANNON.Material('wall');

    const carGroundContact = new CANNON.ContactMaterial(
      this.groundMaterial,
      this.carMaterial,
      {
        friction: 0.16, // Low-grip packed snow surface
        restitution: 0.0
      }
    );
    this.world.addContactMaterial(carGroundContact);

    const carWallContact = new CANNON.ContactMaterial(
      this.wallMaterial,
      this.carMaterial,
      {
        friction: 0.12, // Smooth contact along snow barriers
        restitution: 0.05 // Smooth glancing slide along guardrails
      }
    );
    this.world.addContactMaterial(carWallContact);

    const carCarContact = new CANNON.ContactMaterial(
      this.carMaterial,
      this.carMaterial,
      {
        friction: 0.08, // Low-friction vehicle contact
        restitution: 0.4, // Clean, elastic bump deflection so cars bounce apart instead of locking
        contactEquationRelaxation: 4,
        contactEquationStiffness: 1e7
      }
    );
    this.world.addContactMaterial(carCarContact);

    // Track list of created wall bodies for debug visualization
    this.wallBodies = [];

    // 2. Setup Ground Physics Plane
    this.setupGround();

    // 3. Setup Track Boundary Guardrail Colliders
    if (trackCurve) {
      this.setupGuardrails(trackCurve);
    }

    // 4. Create Car Physics Body
    this.createCarBody();
  }

  setupGround() {
    const groundShape = new CANNON.Plane();
    const groundBody = new CANNON.Body({
      mass: 0,
      material: this.groundMaterial
    });
    groundBody.addShape(groundShape);
    groundBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    groundBody.position.set(0, 0, 0);
    this.world.addBody(groundBody);
    this.groundBody = groundBody;
  }

  setupGuardrails(trackCurve) {
    const SAMPLES = 600; // High wall resolution along track curve for smooth calculation
    const TRACK_WIDTH = 20;
    const KERB_WIDTH = 2.0;
    const offsetDist = TRACK_WIDTH / 2 + KERB_WIDTH + 0.5; // 12.5 units from center (massive 25m clear corridor)

    const up = new THREE.Vector3(0, 1, 0);
    const rawLeftPoints = [];
    const rawRightPoints = [];

    // Collect left & right rail sample points along closed circuit
    for (let i = 0; i <= SAMPLES; i++) {
      const u = (i / SAMPLES) % 1.0;
      const pt = trackCurve.getPointAt(u);
      const tangent = trackCurve.getTangentAt(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize();

      const leftPt = pt.clone().addScaledVector(side, offsetDist);
      const rightPt = pt.clone().addScaledVector(side, -offsetDist);

      rawLeftPoints.push({ pt: leftPt, side: side.clone(), u, tangent: tangent.clone() });
      rawRightPoints.push({ pt: rightPt, side: side.clone().negate(), u, tangent: tangent.clone() });
    }

    // Filter out degenerate or duplicate sample points that are too close (< 0.25 units)
    const filterPoints = (ptsList) => {
      const filtered = [ptsList[0]];
      for (let i = 1; i < ptsList.length; i++) {
        const prev = filtered[filtered.length - 1].pt;
        const curr = ptsList[i].pt;
        if (prev.distanceTo(curr) >= 0.25) {
          filtered.push(ptsList[i]);
        }
      }
      return filtered;
    };

    const leftPoints = filterPoints(rawLeftPoints);
    const rightPoints = filterPoints(rawRightPoints);

    // Wall box dimensions
    const wallHeight = 2.5;
    const wallThickness = 0.6;

    /**
     * Builds smooth guardrail box bodies with subdivision on sharp turn angles.
     * Prevents box corners from protruding into drivable track space.
     */
    const buildWallSegments = (pts, sideName) => {
      const refinedSegments = [];

      // Pass 1: Turn angle check between consecutive segments and subdivision
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i].pt;
        const p2 = pts[i + 1].pt;
        const side1 = pts[i].side;
        const side2 = pts[i + 1].side;

        const dx = p2.x - p1.x;
        const dz = p2.z - p1.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) continue;

        const angle = Math.atan2(dx, dz);

        let prevAngle = angle;
        if (i > 0) {
          const p0 = pts[i - 1].pt;
          prevAngle = Math.atan2(p1.x - p0.x, p1.z - p0.z);
        }

        let nextAngle = angle;
        if (i < pts.length - 2) {
          const p3 = pts[i + 2].pt;
          nextAngle = Math.atan2(p3.x - p2.x, p3.z - p2.z);
        }

        const dAnglePrev = Math.atan2(Math.sin(angle - prevAngle), Math.cos(angle - prevAngle));
        const dAngleNext = Math.atan2(Math.sin(nextAngle - angle), Math.cos(nextAngle - angle));
        const maxTurn = Math.max(Math.abs(dAnglePrev), Math.abs(dAngleNext));

        // Subdivide segment into smaller pieces if turn angle is sharp (> 11.5 deg / 0.20 rad)
        if (maxTurn > 0.20) {
          const subSteps = 3;
          for (let s = 0; s < subSteps; s++) {
            const tA = s / subSteps;
            const tB = (s + 1) / subSteps;
            const subP1 = new THREE.Vector3().lerpVectors(p1, p2, tA);
            const subP2 = new THREE.Vector3().lerpVectors(p1, p2, tB);
            const subSide = new THREE.Vector3().lerpVectors(side1, side2, (tA + tB) / 2).normalize();
            refinedSegments.push({
              p1: subP1,
              p2: subP2,
              side: subSide,
              turnAngle: maxTurn / subSteps,
              sideName
            });
          }
        } else {
          refinedSegments.push({
            p1,
            p2,
            side: side1,
            turnAngle: maxTurn,
            sideName
          });
        }
      }

      // Pass 2: Instantiate Cannon box bodies with corner beveling and outward offset
      for (const seg of refinedSegments) {
        const { p1, p2, side, turnAngle } = seg;
        const dx = p2.x - p1.x;
        const dz = p2.z - p1.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) continue;

        const angle = Math.atan2(dx, dz);

        // 1. Trim half-length on corners so rectangular ends do not penetrate track boundary
        let trim = 0;
        if (turnAngle > 0.05) {
          trim = (wallThickness / 2) * Math.tan(turnAngle / 2);
        }
        const halfLen = Math.max(0.08, (len / 2) - trim);

        // 2. Midpoint calculation with subtle outward shift on curved track zones
        let midX = (p1.x + p2.x) / 2;
        let midZ = (p1.z + p2.z) / 2;

        if (turnAngle > 0.05) {
          const shift = Math.min(0.25, (wallThickness / 2) * (1 - Math.cos(turnAngle / 2)) + 0.08 * Math.sin(turnAngle));
          midX += side.x * shift;
          midZ += side.z * shift;
        }

        const wallShape = new CANNON.Box(
          new CANNON.Vec3(wallThickness / 2, wallHeight / 2, halfLen)
        );

        const wallBody = new CANNON.Body({
          mass: 0,
          material: this.wallMaterial
        });
        wallBody.addShape(wallShape);
        wallBody.position.set(midX, wallHeight / 2, midZ);
        wallBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), angle);
        wallBody.sideName = sideName;

        this.world.addBody(wallBody);
        this.wallBodies.push(wallBody);
      }
    };

    buildWallSegments(leftPoints, 'left');
    buildWallSegments(rightPoints, 'right');
  }

  /**
   * Temporary Debug Visualizer:
   * Renders lightweight transparent wireframe boxes matching Cannon-es guardrail colliders in Three.js scene.
   */
  createDebugWireframes(scene) {
    if (!scene) return null;

    if (this.debugWireframesGroup) {
      scene.remove(this.debugWireframesGroup);
    }

    const debugGroup = new THREE.Group();
    debugGroup.name = 'PhysicsWallDebugWireframes';

    const leftWireframeMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e, // Green for Left Wall colliders
      wireframe: true,
      transparent: true,
      opacity: 0.35
    });

    const rightWireframeMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4, // Cyan for Right Wall colliders
      wireframe: true,
      transparent: true,
      opacity: 0.35
    });

    for (const body of this.wallBodies) {
      const shape = body.shapes[0];
      if (shape && shape.halfExtents) {
        const geo = new THREE.BoxGeometry(
          shape.halfExtents.x * 2,
          shape.halfExtents.y * 2,
          shape.halfExtents.z * 2
        );
        const mat = body.sideName === 'right' ? rightWireframeMat : leftWireframeMat;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
        debugGroup.add(mesh);
      }
    }

    scene.add(debugGroup);
    this.debugWireframesGroup = debugGroup;
    return debugGroup;
  }

  createCarBody() {
    // Chassis half-extents (matching 1.9m width, 0.8m height, 4.0m length)
    const chassisShape = new CANNON.Box(new CANNON.Vec3(0.95, 0.4, 2.0));
    
    this.carBody = new CANNON.Body({
      mass: 1000,
      material: this.carMaterial,
      linearDamping: 0.06,
      angularDamping: 0.12
    });

    // Add shape offset slightly up so center of mass is near chassis floor
    this.carBody.addShape(chassisShape, new CANNON.Vec3(0, 0.4, 0));

    // Spawn Position at Start Line (0, 0.4, 0), facing -Z (track direction towards waypoint (0,0,-80))
    this.carBody.position.set(0, 0.4, 0);
    this.carBody.quaternion.set(0, 0, 0, 1);

    this.world.addBody(this.carBody);
  }

  createAICarBody(position, quaternion) {
    const chassisShape = new CANNON.Box(new CANNON.Vec3(0.95, 0.4, 2.0));
    const aiBody = new CANNON.Body({
      mass: 1000,
      material: this.carMaterial,
      linearDamping: 0.15,
      angularDamping: 0.85
    });

    aiBody.addShape(chassisShape, new CANNON.Vec3(0, 0.4, 0));

    if (position) {
      aiBody.position.copy(position);
    } else {
      aiBody.position.set(0, 0.4, 0);
    }

    if (quaternion) {
      aiBody.quaternion.copy(quaternion);
    } else {
      aiBody.quaternion.set(0, 0, 0, 1);
    }

    this.world.addBody(aiBody);
    return aiBody;
  }

  update(deltaTime) {
    // Match the vehicle model's 120 Hz fixed simulation. The caller may still
    // provide a larger frame delta; Cannon catches up with bounded substeps.
    const timeStep = 1 / 120;
    const clampedDt = Math.min(Math.max(deltaTime || 0, 0), 0.1);
    if (clampedDt > 0) this.world.step(timeStep, clampedDt, 8);
  }
}
