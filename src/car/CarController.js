import * as THREE from 'three';

/**
 * KLUMGE vehicle dynamics.
 *
 * The tyre-force curve and the fixed-step vehicle-dynamics approach are adapted
 * from Slipstream by Tomislav Bacinger (MIT):
 * https://github.com/thompgt/slipstream
 *
 * Adapted for a front-engine, rear-wheel-drive VAZ-2107 and the existing
 * Cannon-es collision world. This is a planar 4-wheel model with load transfer,
 * a Pacejka-style lateral tyre curve, a friction circle, engine torque curve,
 * automatic gearbox and speed-sensitive steering. It is not a full 6-DOF
 * professional simulator; vertical collision and track barriers remain Cannon-es.
 */
export class CarController {
  constructor(carMeshObj, physicsManager, inputController, config = {}) {
    this.meshObj = carMeshObj;
    this.carMesh = carMeshObj.mesh;
    this.carBody = physicsManager.carBody;
    this.input = inputController;

    this.mass = 1000;
    this.yawInertia = 1450;
    this.wheelbase = 2.42;
    this.track = 1.38;
    this.cgHeight = 0.52;
    this.frontWeightBias = 0.52;
    this.wheelRadius = 0.31;
    this.maxSpeed = config.maxSpeed ?? 38.3;
    this.maxSteerAngle = config.maxSteerAngle ?? 0.48;

    // 1.6-litre VAZ engine: torque is interpolated over the rev range.
    this.torqueCurve = [[900, 105], [1800, 118], [2800, 125], [3800, 123], [4800, 112], [5600, 94]];
    this.gearRatios = [3.67, 2.10, 1.36, 1.00];
    this.finalDrive = 3.90;
    this.gear = 1;
    this.rpm = 900;
    this.shiftTimer = 0;

    // Packed snow baseline; the surface can still be changed here for ice/asphalt.
    this.peakGrip = config.peakGrip ?? 0.68;
    this.tyreB = 8.5;
    this.tyreC = 1.35;
    this.tyreE = 0.70;
    this.loadSensitivity = 0.10;
    this.brakeForce = config.maxBrakeForce ?? 10500;
    this.steerRate = 2.7;

    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.yawRate = 0;
    this.longitudinalAccel = 0;
    this.lateralAccel = 0;
    this.currentSteerAngle = 0;
    this.isDrifting = false;
    this.enabled = true;
    this.engineLoad = 0;

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._up = new THREE.Vector3(0, 1, 0);
  }

  _torqueAt(rpm) {
    const curve = this.torqueCurve;
    if (rpm <= curve[0][0]) return curve[0][1];
    for (let i = 1; i < curve.length; i++) {
      if (rpm <= curve[i][0]) {
        const a = curve[i - 1], b = curve[i];
        const t = (rpm - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return curve[curve.length - 1][1];
  }

  // Normalised Pacejka "magic formula" lateral-force coefficient.
  _tyreForce(slip) {
    const bx = this.tyreB * slip;
    return Math.sin(this.tyreC * Math.atan(bx - this.tyreE * (bx - Math.atan(bx))));
  }

  _wheelGrip(load) {
    const nominal = this.mass * 9.81 / 4;
    return this.peakGrip * Math.max(0.35, 1 - this.loadSensitivity * (load / nominal - 1));
  }

  update(dt, boostMultiplier = 1, accelMultiplier = 1) {
    const body = this.carBody;
    if (!body) return;
    dt = Math.min(Math.max(dt || 0, 0), 1 / 30);
    if (dt <= 0) {
      this.carMesh.position.copy(body.position);
      this.carMesh.quaternion.copy(body.quaternion);
      return;
    }

    // Read the physics body's yaw and transform velocity into car coordinates.
    const yaw = 2 * Math.atan2(body.quaternion.y, body.quaternion.w);
    this._forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this._right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    let u = body.velocity.x * this._forward.x + body.velocity.z * this._forward.z;
    let v = body.velocity.x * this._right.x + body.velocity.z * this._right.z;
    let r = this.yawRate;
    const speed = Math.hypot(u, v);
    const keys = this.input.keys;
    const throttle = this.enabled && keys.forward ? 1 : 0;
    const brake = this.enabled && keys.backward ? 1 : (this.enabled ? 0 : 1);
    const handbrake = this.enabled && keys.drift;

    // Steering lock fades with speed; steering wheel movement is rate-limited.
    const speedFade = Math.min(speed / 42, 1);
    const steeringLock = this.maxSteerAngle * (1 - 0.58 * speedFade);
    const steerInput = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    const targetSteer = steerInput * steeringLock;
    this.currentSteerAngle += (targetSteer - this.currentSteerAngle) * Math.min(1, this.steerRate * dt);

    if (this.meshObj.frontLeftPivot) this.meshObj.frontLeftPivot.rotation.y = this.currentSteerAngle;
    if (this.meshObj.frontRightPivot) this.meshObj.frontRightPivot.rotation.y = this.currentSteerAngle;

    // Gearbox and engine braking.
    const ratio = this.gearRatios[this.gear - 1] * this.finalDrive;
    const wheelRpm = Math.abs(u) / this.wheelRadius * ratio * 60 / (2 * Math.PI);
    this.rpm = Math.max(900, wheelRpm);
    if (this.shiftTimer > 0) this.shiftTimer = Math.max(0, this.shiftTimer - dt);
    if (this.shiftTimer === 0 && throttle > 0.1 && this.rpm > 5200 && this.gear < 4) {
      this.gear++;
      this.shiftTimer = 0.22;
    } else if (this.shiftTimer === 0 && this.rpm < 1850 && this.gear > 1) {
      this.gear--;
      this.shiftTimer = 0.18;
    }
    const activeRatio = this.gearRatios[this.gear - 1] * this.finalDrive;
    const torque = this._torqueAt(Math.min(this.rpm, 5600));
    const engineForce = this.shiftTimer > 0 ? 0 :
      (torque * activeRatio * 0.84 / this.wheelRadius) * throttle *
      Math.min(1.12, Math.max(1, accelMultiplier || 1));
    const engineBrake = (1 - throttle) * Math.min(650, this.rpm * 0.075) * Math.sign(u || 1);
    let drive = engineForce - engineBrake;
    if (u < -0.5 && throttle > 0) drive = 0;
    if (brake > 0 && u < 0.5) drive = -Math.min(2600, this.brakeForce * 0.35) * brake;

    // Quasi-static weight transfer: braking loads the front; cornering loads the outside tyres.
    const baseFront = this.mass * 9.81 * this.frontWeightBias / 2;
    const baseRear = this.mass * 9.81 * (1 - this.frontWeightBias) / 2;
    const longTransfer = this.mass * this.longitudinalAccel * this.cgHeight / this.wheelbase / 2;
    const latTransfer = this.mass * this.lateralAccel * this.cgHeight / this.track / 2;
    const loads = [
      Math.max(80, baseFront - longTransfer + latTransfer),
      Math.max(80, baseFront - longTransfer - latTransfer),
      Math.max(80, baseRear + longTransfer + latTransfer),
      Math.max(80, baseRear + longTransfer - latTransfer)
    ];

    // Four individual contact patches: front wheels steer, rear wheels drive.
    const wheels = [
      { x: -this.track / 2, s: this.wheelbase / 2, front: true, left: true },
      { x: this.track / 2, s: this.wheelbase / 2, front: true, left: false },
      { x: -this.track / 2, s: -this.wheelbase / 2, front: false, left: true },
      { x: this.track / 2, s: -this.wheelbase / 2, front: false, left: false }
    ];
    let forceForward = 0, forceRight = 0, moment = -185 * r;
    const brakeTotal = brake * this.brakeForce;
    let totalSlip = 0;

    for (let i = 0; i < 4; i++) {
      const w = wheels[i];
      const wheelForward = u + r * w.x;
      const wheelRight = v - r * w.s;
      const wheelSteer = w.front ? this.currentSteerAngle : 0;
      const slip = Math.atan2(wheelRight, Math.max(Math.abs(wheelForward), 2)) + wheelSteer;
      const mu = this._wheelGrip(loads[i]) * (handbrake && !w.front ? 0.24 : 1);
      const maxTyreForce = mu * loads[i];

      // RWD torque goes only to the rear axle; braking is biased 68% front.
      let fx = w.front ? 0 : drive / 2;
      if (brakeTotal > 0) {
        const share = w.front ? 0.34 : 0.16;
        fx -= Math.sign(u || 1) * brakeTotal * share;
      }
      const fy = -this._tyreForce(slip) * maxTyreForce * Math.min(speed / 1.2, 1);

      // Friction circle: a tyre cannot brake/accelerate and corner beyond its grip.
      const combined = Math.hypot(fx, fy);
      if (combined > maxTyreForce) {
        const scale = maxTyreForce / combined;
        fx *= scale;
        // fy is scaled with fx to preserve the friction ellipse.
        const lateral = fy * scale;
        forceForward += fx;
        forceRight += lateral;
        moment += -w.s * lateral + w.x * fx;
      } else {
        forceForward += fx;
        forceRight += fy;
        moment += -w.s * fy + w.x * fx;
      }
      totalSlip += Math.abs(slip);
    }

    // Rolling resistance and aerodynamic drag oppose motion.
    const drag = 0.014 * this.mass * 9.81 + 0.42 * speed * speed;
    forceForward -= Math.sign(u) * drag;
    if (Math.abs(u) < 0.18 && throttle === 0) forceForward -= u * 180;

    // Fixed small substeps keep tyre response stable across display refresh rates.
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    let yawNext = yaw;
    for (let i = 0; i < steps; i++) {
      const ax = forceForward / this.mass + r * v;
      const ay = forceRight / this.mass - r * u;
      const ar = moment / this.yawInertia;
      u += ax * h;
      v += ay * h;
      r += ar * h;
      yawNext += r * h;
    }

    // Limit only the engine's terminal speed; do not clamp cornering velocity.
    u = Math.max(-8.5, Math.min(this.maxSpeed * Math.max(1, boostMultiplier || 1), u));
    if (!this.enabled && Math.abs(u) < 0.25 && Math.abs(v) < 0.25) { u = 0; v = 0; r = 0; }

    this.longitudinalAccel = (forceForward / this.mass);
    this.lateralAccel = (forceRight / this.mass);
    this.forwardSpeed = u;
    this.lateralSpeed = v;
    this.yawRate = r;
    this.isDrifting = speed > 5 && (totalSlip / 4 > 0.16 || handbrake);

    // Return the planar model to the Cannon body. Cannon still resolves walls and contacts.
    this._forward.set(-Math.sin(yawNext), 0, -Math.cos(yawNext));
    this._right.set(Math.cos(yawNext), 0, -Math.sin(yawNext));
    body.velocity.x = this._forward.x * u + this._right.x * v;
    body.velocity.z = this._forward.z * u + this._right.z * v;
    body.velocity.y = 0;
    body.angularVelocity.set(0, 0, 0);
    body.quaternion.setFromAxisAngle(this._up, yawNext);
    body.position.y = Math.max(0.38, body.position.y);

    const wheelDelta = (u / this.wheelRadius) * dt;
    if (this.meshObj.wheels) {
      for (const wheel of this.meshObj.wheels) wheel.rotation.x += wheelDelta;
    }
    this.carMesh.position.copy(body.position);
    this.carMesh.quaternion.copy(body.quaternion);
  }
}
