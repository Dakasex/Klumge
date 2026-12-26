import * as THREE from 'three';

// Helper function to query ground height (race track is flat at Y = 0)
function getGroundHeightAt(x, z) {
  return 0;
}

export class ChaseCamera {
  constructor(camera, carMesh) {
    this.camera = camera;
    this.carMesh = carMesh;

    // Ensure Camera FOV is optimal for racing 3rd-person view
    if (this.camera.fov !== 60) {
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
    }

    // Realistic Chase Cam Offset Parameters
    this.distance = 9.0;   // Distance behind the car (meters)
    this.height = 3.6;     // Height above the car (meters)
    this.lookAhead = 4.0;  // Target point ahead of car along forward vector
    this.lookHeight = 1.2; // Height of look target above car floor

    // Smoothness / Lag factors
    this.followSpeed = 7.0;
    this.lookSpeed = 10.0;

    // Internal vector instances (prevents GC thrashing)
    this.currentPosition = new THREE.Vector3();
    this.currentLookTarget = new THREE.Vector3();
    this.idealPosition = new THREE.Vector3();
    this.idealLookTarget = new THREE.Vector3();

    this._forward = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);

    // Initial camera placement
    this.reset();
  }

  reset() {
    if (!this.carMesh) return;
    this.computeIdealVectors();
    this.currentPosition.copy(this.idealPosition);
    this.currentLookTarget.copy(this.idealLookTarget);
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookTarget);

    const carPos = this.carMesh.position;
    console.log(
      `[ChaseCamera Debug] Initialized -> Car Pos: (${carPos.x.toFixed(1)}, ${carPos.y.toFixed(1)}, ${carPos.z.toFixed(1)}) | Cam Pos: (${this.camera.position.x.toFixed(1)}, ${this.camera.position.y.toFixed(1)}, ${this.camera.position.z.toFixed(1)}) | Distance: ${this.camera.position.distanceTo(carPos).toFixed(1)}m`
    );
  }

  computeIdealVectors() {
    const carPos = this.carMesh.position;
    const carQuat = this.carMesh.quaternion;

    // World forward vector of car (-Z axis in local car space)
    this._forward.set(0, 0, -1).applyQuaternion(carQuat).normalize();

    // Ideal camera position: behind car by distance, up by height
    this.idealPosition.copy(carPos)
      .addScaledVector(this._forward, -this.distance)
      .addScaledVector(this._up, this.height);

    // Enforce fixed floor clearance (camera Y must be at least 2.5m)
    const minCameraY = 2.5;
    if (this.idealPosition.y < minCameraY) {
      this.idealPosition.y = minCameraY;
    }

    // Ideal look target: ahead of car by lookAhead, up by lookHeight
    this.idealLookTarget.copy(carPos)
      .addScaledVector(this._forward, this.lookAhead)
      .addScaledVector(this._up, this.lookHeight);
  }

  update(deltaTime) {
    if (!this.carMesh || !this.camera) return;

    this.computeIdealVectors();

    // If distance gap between current and ideal is huge (> 15m), snap immediately
    if (this.currentPosition.distanceTo(this.idealPosition) > 15.0) {
      this.reset();
      return;
    }

    // Time-based smooth exponential lerp
    const posLerpFactor = 1 - Math.exp(-deltaTime * this.followSpeed);
    const lookLerpFactor = 1 - Math.exp(-deltaTime * this.lookSpeed);

    this.currentPosition.lerp(this.idealPosition, posLerpFactor);
    this.currentLookTarget.lerp(this.idealLookTarget, lookLerpFactor);

    // Enforce minimum ground clearance floor (Y >= 2.5m) during continuous lerp
    this.currentPosition.y = Math.max(2.5, this.currentPosition.y);

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookTarget);
  }
}
