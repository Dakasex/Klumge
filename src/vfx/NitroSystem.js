import * as THREE from 'three';

/**
 * NitroSystem: Manages player Nitro tank, boost physics multipliers, drift recharge, and camera FOV warping.
 */
export class NitroSystem {
  constructor(camera) {
    this.camera = camera;
    this.maxFuel = 100;
    this.fuel = 100;
    this.isActive = false;

    // Rates
    this.drainRate = 26.0; // Consumes ~26% per second (~3.8s duration)
    this.passiveRechargeRate = 4.0; // +4% per sec passive recharge
    this.driftRechargeRate = 18.0; // +18% per sec extra recharge when executing clean drifts

    // Camera FOV parameters
    this.baseFov = 60.0;
    this.boostFov = 76.0;
  }

  /**
   * Updates nitro tank state and applies speed/FOV effects.
   * @param {number} deltaTime
   * @param {boolean} wantsNitro - Whether player is holding Nitro key (Shift / N)
   * @param {number} currentSpeed - Forward speed in m/s
   * @param {boolean} isDrifting - Whether car is currently drifting
   * @returns {Object} { isActive, speedMultiplier, accelMultiplier }
   */
  update(deltaTime, wantsNitro, currentSpeed, isDrifting) {
    const isMovingForward = currentSpeed > 3.5;

    if (wantsNitro && isMovingForward && this.fuel > 1.0) {
      this.isActive = true;
      this.fuel = Math.max(0, this.fuel - this.drainRate * deltaTime);
    } else {
      this.isActive = false;
      // Passive recharge
      let recharge = this.passiveRechargeRate * deltaTime;
      if (isDrifting && currentSpeed > 5.0) {
        recharge += this.driftRechargeRate * deltaTime;
      }
      this.fuel = Math.min(this.maxFuel, this.fuel + recharge);
    }

    // Dynamic Camera FOV Warp
    if (this.camera) {
      const targetFov = this.isActive ? this.boostFov : this.baseFov;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1.0, deltaTime * 6.0);
      this.camera.updateProjectionMatrix();
    }

    return {
      isActive: this.isActive,
      fuelPercent: (this.fuel / this.maxFuel) * 100,
      speedMultiplier: this.isActive ? 1.35 : 1.0, // 158 km/h -> ~213 km/h
      accelMultiplier: this.isActive ? 1.8 : 1.0
    };
  }

  reset() {
    this.fuel = 100;
    this.isActive = false;
    if (this.camera) {
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }
  }
}
