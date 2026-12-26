import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class CarController {
  constructor(carMeshObj, physicsManager, inputController, config = {}) {
    this.meshObj = carMeshObj; // { mesh, frontLeftPivot, frontRightPivot, wheels }
    this.carMesh = carMeshObj.mesh;
    this.carBody = physicsManager.carBody;
    this.input = inputController;

    // Driving Parameters (Configurable with defaults)
    this.maxEngineForce = config.maxEngineForce ?? 24000;
    this.maxBrakeForce = config.maxBrakeForce ?? 18000;
    this.maxReverseForce = config.maxReverseForce ?? 9000;
    this.maxSpeed = config.maxSpeed ?? 44.0; // ~158 km/h
    this.maxReverseSpeed = config.maxReverseSpeed ?? 10.0; // ~36 km/h

    // Steering Parameters
    this.maxSteerAngle = config.maxSteerAngle ?? 0.45; // Radians (~25.8 deg)
    this.currentSteerAngle = 0;
    this.steerSpeed = config.steerSpeed ?? 8.0;

    // Grip & Drift Parameters
    this.normalLateralGrip = config.normalLateralGrip ?? 38.0;
    this.driftLateralGrip = config.driftLateralGrip ?? 4.5;
    this.currentGrip = this.normalLateralGrip;

    // Current State
    this.isDrifting = false;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.enabled = true;

    // Vectors reuse to prevent GC allocations
    this._forwardVec = new THREE.Vector3();
    this._rightVec = new THREE.Vector3();
    this._velVec = new THREE.Vector3();
  }

  update(deltaTime, boostMultiplier = 1.0, accelMultiplier = 1.0) {
    if (!this.carBody) return;

    // 1. Calculate Local Forward & Lateral Vectors
    const quat = new THREE.Quaternion(
      this.carBody.quaternion.x,
      this.carBody.quaternion.y,
      this.carBody.quaternion.z,
      this.carBody.quaternion.w
    );

    // Forward direction in car local coordinate frame (-Z axis)
    this._forwardVec.set(0, 0, -1).applyQuaternion(quat);
    this._rightVec.set(1, 0, 0).applyQuaternion(quat);

    const effectiveMaxSpeed = this.maxSpeed * boostMultiplier;

    // 2. Direct, Responsive Acceleration & Braking (Instant Throttle Response)
    if (this.enabled && this.input.keys.forward) {
      if (this.forwardSpeed < effectiveMaxSpeed) {
        const accelRate = (this.maxEngineForce / 1000) * 0.95 * accelMultiplier; // e.g. 22.8 m/s² (or ~40 m/s² with nitro)
        this.forwardSpeed = Math.min(effectiveMaxSpeed, this.forwardSpeed + accelRate * deltaTime);
      } else if (this.forwardSpeed > effectiveMaxSpeed) {
        // Smoothly settle back to top speed when boost ends
        this.forwardSpeed = Math.max(effectiveMaxSpeed, this.forwardSpeed - 10.0 * deltaTime);
      }
    } else if (this.enabled && this.input.keys.backward) {
      if (this.forwardSpeed > 0.5) {
        const brakeRate = (this.maxBrakeForce / 1000) * 1.5; // e.g. 27 m/s² fast braking
        this.forwardSpeed = Math.max(0, this.forwardSpeed - brakeRate * deltaTime);
      } else {
        const revRate = (this.maxReverseForce / 1000) * 1.0;
        this.forwardSpeed = Math.max(-this.maxReverseSpeed, this.forwardSpeed - revRate * deltaTime);
      }
    } else if (!this.enabled) {
      // Auto brake when disabled (e.g. countdown or race finished)
      if (this.forwardSpeed > 0.5) {
        this.forwardSpeed = Math.max(0, this.forwardSpeed - 20.0 * deltaTime);
      } else {
        this.forwardSpeed = 0;
      }
    } else {
      // Natural Coasting / Rolling Friction Deceleration
      if (Math.abs(this.forwardSpeed) > 0.1) {
        const sign = Math.sign(this.forwardSpeed);
        this.forwardSpeed = sign * Math.max(0, Math.abs(this.forwardSpeed) - 4.0 * deltaTime);
      } else {
        this.forwardSpeed = 0;
      }
    }

    const absoluteSpeed = Math.abs(this.forwardSpeed);

    // 3. Handle Speed-Sensitive Steering (Agile at low speed, smooth & stable at high speed)
    const speedRatio = Math.min(1.0, absoluteSpeed / (this.maxSpeed * 0.9));
    const effectiveMaxSteer = THREE.MathUtils.lerp(this.maxSteerAngle, 0.18, speedRatio);

    let targetSteer = 0;

    if (this.input.keys.left) {
      targetSteer = effectiveMaxSteer;
    } else if (this.input.keys.right) {
      targetSteer = -effectiveMaxSteer;
    }

    // Smooth, progressive steering response (No sudden snapping or twitching)
    this.currentSteerAngle += (targetSteer - this.currentSteerAngle) * Math.min(1.0, deltaTime * 8.0);

    // Rotate visual front wheels (wheels turn visually at all speeds)
    if (this.meshObj.frontLeftPivot && this.meshObj.frontRightPivot) {
      this.meshObj.frontLeftPivot.rotation.y = this.currentSteerAngle;
      this.meshObj.frontRightPivot.rotation.y = this.currentSteerAngle;
    }

    // Motion factor: 0 at standstill, smoothly scaling up with car movement speed
    const motionFactor = Math.min(1.0, absoluteSpeed / 3.0);

    if (Math.abs(this.currentSteerAngle) > 0.005 && motionFactor > 0.01) {
      // Invert steering when reversing
      const dirSign = this.forwardSpeed >= -0.2 ? 1 : -1;
      const driftYawBonus = this.isDrifting ? 1.35 : 1.0;

      const yawRate = dirSign * this.currentSteerAngle * motionFactor * driftYawBonus * 2.0;
      this.carBody.angularVelocity.y = yawRate;
    } else {
      // Direct zero yaw when driving straight - stops any self-turning or invisible-wall spin
      this.carBody.angularVelocity.y = 0;
    }

    // 4. Handle Drift Mechanics & Side Friction
    const isTurningHard = Math.abs(this.currentSteerAngle) > 0.10;
    const isFastEnough = absoluteSpeed > 4.5;

    if (this.input.keys.drift && isTurningHard && isFastEnough) {
      this.isDrifting = true;
    } else if (!this.input.keys.drift || absoluteSpeed < 2.0) {
      this.isDrifting = false;
    }

    // 5. Snow-tire lateral response: packed snow grips firmly, handbrake
    // releases the rear axle so the car can carry a controlled drift angle.
    const lateralTarget = this.isDrifting
      ? this.currentSteerAngle * absoluteSpeed * 0.24
      : this.currentSteerAngle * absoluteSpeed * 0.025;
    const lateralGrip = this.isDrifting ? this.driftLateralGrip : this.normalLateralGrip;
    this.lateralSpeed += (lateralTarget - this.lateralSpeed) * Math.min(1.0, deltaTime * lateralGrip);
    this.lateralSpeed *= Math.exp(-0.12 * deltaTime);
    this.carBody.velocity.x = this._forwardVec.x * this.forwardSpeed + this._rightVec.x * this.lateralSpeed;
    this.carBody.velocity.z = this._forwardVec.z * this.forwardSpeed + this._rightVec.z * this.lateralSpeed;

    // 6. Upright Stabilization (Keep car flat on ground plane & eliminate pitch/roll oscillation)
    const euler = new THREE.Euler().setFromQuaternion(quat, 'YXZ');
    euler.x = 0;
    euler.z = 0;

    const restoredQuat = new THREE.Quaternion().setFromEuler(euler);
    this.carBody.quaternion.set(
      restoredQuat.x,
      restoredQuat.y,
      restoredQuat.z,
      restoredQuat.w
    );

    this.carBody.angularVelocity.x = 0;
    this.carBody.angularVelocity.z = 0;

    if (this.carBody.position.y < -0.2) {
      this.carBody.position.y = 0.0;
      if (this.carBody.velocity.y < 0) this.carBody.velocity.y = 0;
    }

    // 7. Update Visual Wheels Rotation
    const wheelRotDelta = (this.forwardSpeed / 0.4) * deltaTime;
    if (this.meshObj.wheels) {
      for (const wheel of this.meshObj.wheels) {
        wheel.rotation.x += wheelRotDelta;
      }
    }

    // 8. Sync Three.js Mesh with Cannon Physics Body
    this.carMesh.position.copy(this.carBody.position);
    this.carMesh.quaternion.copy(this.carBody.quaternion);
  }
}
