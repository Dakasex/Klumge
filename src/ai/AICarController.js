import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const TOTAL_WAYPOINTS = 300;

export class AICarController {
  constructor(id, meshObj, carBody, trackCurve, config = {}) {
    this.id = id;
    this.meshObj = meshObj;
    this.carMesh = meshObj.mesh;
    this.carBody = carBody;
    this.trackCurve = trackCurve;

    // AI Configuration & Personality
    this.name = config.name || 'AI Competitor';
    this.colorHex = config.colorHex || '#10b981';
    this.maxSpeed = config.maxSpeed || 42.0; // ~151 km/h on straights
    this.maxEngineForce = config.maxEngineForce || 24000;
    this.maxBrakeForce = config.maxBrakeForce || 18000;
    this.maxSteerAngle = config.maxSteerAngle || 0.45;
    this.laneOffset = config.laneOffset !== undefined ? config.laneOffset : 0; // Lateral offset from centerline (-left, +right)
    this.cornerSpeedMin = config.cornerSpeedMin || 27.0; // ~97 km/h for superspeedway banking turns

    // Generate discrete dense waypoints along track curve
    this.waypoints = this.generateWaypoints(trackCurve);
    this.currentWaypointIndex = 0;

    // Driving State
    this.currentSteerAngle = 0;
    this.forwardSpeed = 0;

    // Stuck & Collision Recovery
    this.stuckTimer = 0;
    this.isRecovering = false;
    this.recoveryTimer = 0;
    this.recoverySteerDir = 1;

    // Reusable Vectors to prevent GC allocations
    this._forwardVec = new THREE.Vector3();
    this._rightVec = new THREE.Vector3();
    this._targetPos = new THREE.Vector3();
    this._toTargetVec = new THREE.Vector3();
  }

  generateWaypoints(curve) {
    const points = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < TOTAL_WAYPOINTS; i++) {
      const u = i / TOTAL_WAYPOINTS;
      const position = curve.getPointAt(u);
      position.y = 0.4;
      const tangent = curve.getTangentAt(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize();

      points.push({
        index: i,
        u,
        position,
        tangent,
        side
      });
    }
    return points;
  }

  update(deltaTime, isRaceActive = true) {
    if (!this.carBody) return;

    // 1. Calculate Local Forward & Lateral Vectors
    const quat = new THREE.Quaternion(
      this.carBody.quaternion.x,
      this.carBody.quaternion.y,
      this.carBody.quaternion.z,
      this.carBody.quaternion.w
    );

    this._forwardVec.set(0, 0, -1).applyQuaternion(quat);
    this._rightVec.set(1, 0, 0).applyQuaternion(quat);

    // If race is inactive (countdown or finish), keep car smoothly at rest
    if (!isRaceActive) {
      this.carBody.velocity.set(0, 0, 0);
      this.carBody.angularVelocity.set(0, 0, 0);
      this.syncMesh();
      return;
    }

    const carPos = new THREE.Vector3(
      this.carBody.position.x,
      0,
      this.carBody.position.z
    );

    // 2. Find Closest Waypoint ahead of car in forward search window
    let bestDist = Infinity;
    let bestIdx = this.currentWaypointIndex;

    for (let offset = -5; offset <= 20; offset++) {
      const idx = (this.currentWaypointIndex + offset + TOTAL_WAYPOINTS) % TOTAL_WAYPOINTS;
      const wp = this.waypoints[idx];
      const d = carPos.distanceTo(wp.position);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    }
    this.currentWaypointIndex = bestIdx;
    const currentWp = this.waypoints[this.currentWaypointIndex];

    // 3. Safety Boundary Check (Only snap if pushed far outside the 20m track > 12m)
    const toCarVec = new THREE.Vector3().subVectors(carPos, currentWp.position);
    const lateralDistFromCenter = toCarVec.dot(currentWp.side);
    const totalDistFromCenter = carPos.distanceTo(currentWp.position);

    if (Math.abs(lateralDistFromCenter) > 11.5 || totalDistFromCenter > 14.0) {
      const safePos = new THREE.Vector3().copy(currentWp.position).addScaledVector(currentWp.side, this.laneOffset);
      this.carBody.position.set(safePos.x, 0.4, safePos.z);

      const lookTarget = new THREE.Vector3().copy(safePos).add(currentWp.tangent);
      const mat = new THREE.Matrix4().lookAt(safePos, lookTarget, new THREE.Vector3(0, 1, 0));
      const threeQuat = new THREE.Quaternion().setFromRotationMatrix(mat);
      this.carBody.quaternion.set(threeQuat.x, threeQuat.y, threeQuat.z, threeQuat.w);

      this.forwardSpeed = 20.0;
      this.carBody.velocity.set(currentWp.tangent.x * 20.0, 0, currentWp.tangent.z * 20.0);
      this.carBody.angularVelocity.set(0, 0, 0);
      this.syncMesh();
      return;
    }

    // 4. Curvature Analysis for Target Corner Speed
    let maxUpcomingTurnAngle = 0;
    for (let step = 1; step <= 8; step++) {
      const aheadWp = this.waypoints[(this.currentWaypointIndex + step) % TOTAL_WAYPOINTS];
      const angle = currentWp.tangent.angleTo(aheadWp.tangent);
      if (angle > maxUpcomingTurnAngle) {
        maxUpcomingTurnAngle = angle;
      }
    }

    const isUpcomingTurn = maxUpcomingTurnAngle > 0.08;
    const targetSpeed = isUpcomingTurn ? this.cornerSpeedMin : this.maxSpeed;

    // 5. Speed Acceleration & Smooth Braking
    if (this.forwardSpeed < targetSpeed) {
      this.forwardSpeed = Math.min(targetSpeed, this.forwardSpeed + 18.0 * deltaTime);
    } else {
      this.forwardSpeed = Math.max(targetSpeed, this.forwardSpeed - 22.0 * deltaTime);
    }

    // 6. Pure Pursuit Target Point Calculation
    const lookaheadSteps = isUpcomingTurn ? 5 : 8;
    const targetIdx = (this.currentWaypointIndex + lookaheadSteps) % TOTAL_WAYPOINTS;
    const targetWp = this.waypoints[targetIdx];

    this._targetPos.copy(targetWp.position).addScaledVector(targetWp.side, this.laneOffset);
    this._targetPos.y = 0;

    this._toTargetVec.subVectors(this._targetPos, carPos).normalize();

    // Local heading error via Pure Pursuit (Exact angle in radians)
    const dotRight = this._toTargetVec.dot(this._rightVec);
    const dotForward = this._toTargetVec.dot(this._forwardVec);
    const angleError = Math.atan2(dotRight, dotForward);

    // Desired steering angle
    const targetSteer = THREE.MathUtils.clamp(-angleError * 1.5, -this.maxSteerAngle, this.maxSteerAngle);
    this.currentSteerAngle += (targetSteer - this.currentSteerAngle) * Math.min(1.0, deltaTime * 10.0);

    // Front wheels visual animation
    if (this.meshObj.frontLeftPivot && this.meshObj.frontRightPivot) {
      this.meshObj.frontLeftPivot.rotation.y = this.currentSteerAngle;
      this.meshObj.frontRightPivot.rotation.y = this.currentSteerAngle;
    }

    // Apply smooth yaw rate
    const motionFactor = Math.min(1.0, this.forwardSpeed / 3.0);
    const yawRate = this.currentSteerAngle * motionFactor * 2.2;
    this.carBody.angularVelocity.y = yawRate;

    // 7. Direct Tire Velocity Projection (100% stable, zero lateral slip/spinout)
    this.carBody.velocity.x = this._forwardVec.x * this.forwardSpeed;
    this.carBody.velocity.z = this._forwardVec.z * this.forwardSpeed;

    // 8. Upright Stabilization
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

    // 9. Visual Wheels Rotation & Mesh Sync
    const wheelRotDelta = (this.forwardSpeed / 0.4) * deltaTime;
    if (this.meshObj.wheels) {
      for (const wheel of this.meshObj.wheels) {
        wheel.rotation.x += wheelRotDelta;
      }
    }

    this.syncMesh();
  }

  syncMesh() {
    this.carMesh.position.copy(this.carBody.position);
    this.carMesh.quaternion.copy(this.carBody.quaternion);
  }
}
