import * as THREE from 'three';

/**
 * Two camera rigs:
 * - chase: smooth external follow camera
 * - cockpit: driver's-eye camera positioned inside the original textured VAZ interior
 */
export class ChaseCamera {
  constructor(camera, carMesh) {
    this.camera = camera;
    this.carMesh = carMesh;
    this.mode = 'chase';

    this.chase = {
      distance: 9.0,
      height: 3.6,
      lookAhead: 4.0,
      lookHeight: 1.2,
      followSpeed: 7.0,
      lookSpeed: 10.0
    };

    // Driver is on the left. The GLTF includes a dedicated textured Interior mesh,
    // dashboard, seats, windows and details; this point sits at the driver's eye.
    this.cockpitEye = new THREE.Vector3(-0.28, 1.18, -0.18);
    this.cockpitLook = new THREE.Vector3(-0.28, 1.12, -18.0);
    this._worldEye = new THREE.Vector3();
    this._worldLook = new THREE.Vector3();
    this._forward = new THREE.Vector3(0, 0, -1);
    this._up = new THREE.Vector3(0, 1, 0);
    this.currentPosition = new THREE.Vector3();
    this.currentLookTarget = new THREE.Vector3();
    this.idealPosition = new THREE.Vector3();
    this.idealLookTarget = new THREE.Vector3();

    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
    this.reset();
  }

  setMode(mode) {
    this.mode = mode === 'cockpit' ? 'cockpit' : 'chase';
    this.camera.fov = this.mode === 'cockpit' ? 78 : 60;
    this.camera.updateProjectionMatrix();
    this.reset();
  }

  toggleMode() {
    this.setMode(this.mode === 'chase' ? 'cockpit' : 'chase');
    return this.mode;
  }

  reset() {
    if (!this.carMesh) return;
    if (this.mode === 'cockpit') {
      this._updateCockpit(1);
      return;
    }
    this._computeChaseVectors();
    this.currentPosition.copy(this.idealPosition);
    this.currentLookTarget.copy(this.idealLookTarget);
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookTarget);
  }

  _computeChaseVectors() {
    const p = this.carMesh.position;
    this._forward.set(0, 0, -1).applyQuaternion(this.carMesh.quaternion).normalize();
    this.idealPosition.copy(p)
      .addScaledVector(this._forward, -this.chase.distance)
      .addScaledVector(this._up, this.chase.height);
    this.idealPosition.y = Math.max(2.5, this.idealPosition.y);
    this.idealLookTarget.copy(p)
      .addScaledVector(this._forward, this.chase.lookAhead)
      .addScaledVector(this._up, this.chase.lookHeight);
  }

  _updateCockpit(dt) {
    this.carMesh.updateMatrixWorld(true);
    this._worldEye.copy(this.cockpitEye);
    this._worldLook.copy(this.cockpitLook);
    this.carMesh.localToWorld(this._worldEye);
    this.carMesh.localToWorld(this._worldLook);

    // Slight suspension/head movement from chassis motion, without excessive camera shake.
    const blend = Math.min(1, Math.max(0, dt * 18));
    this.currentPosition.lerp(this._worldEye, blend);
    this.currentLookTarget.lerp(this._worldLook, blend);
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookTarget);
  }

  update(dt) {
    if (!this.carMesh || !this.camera) return;
    if (this.mode === 'cockpit') {
      this._updateCockpit(dt);
      return;
    }

    this._computeChaseVectors();
    if (this.currentPosition.distanceTo(this.idealPosition) > 15) {
      this.reset();
      return;
    }
    const p = 1 - Math.exp(-dt * this.chase.followSpeed);
    const l = 1 - Math.exp(-dt * this.chase.lookSpeed);
    this.currentPosition.lerp(this.idealPosition, p);
    this.currentLookTarget.lerp(this.idealLookTarget, l);
    this.currentPosition.y = Math.max(2.5, this.currentPosition.y);
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookTarget);
  }
}
