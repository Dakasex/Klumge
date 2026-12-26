import * as THREE from 'three';

export class CheckpointManager {
  constructor(trackCurve, totalLaps = 3, numCheckpoints = 8) {
    this.trackCurve = trackCurve;
    this.totalLaps = totalLaps;
    this.numCheckpoints = numCheckpoints;

    this.checkpoints = [];
    this.cars = new Map();

    this.initCheckpoints();
  }

  initCheckpoints() {
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < this.numCheckpoints; i++) {
      const u = i / this.numCheckpoints;
      const position = this.trackCurve.getPointAt(u);
      position.y = 0.4; // Road surface level

      const tangent = this.trackCurve.getTangentAt(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize();

      this.checkpoints.push({
        index: i,
        u,
        position,
        tangent,
        side,
        radius: 22.0 // Detection radius covering entire track width & borders
      });
    }
  }

  registerCar(carId, name, isPlayer = false) {
    const carData = {
      carId,
      name,
      isPlayer,
      currentLap: 1,
      totalLaps: this.totalLaps,
      lastCheckpointIndex: 0,
      nextCheckpointIndex: 1, // Spawned at Start Line (CP 0), heading to CP 1
      checkpointsPassedInLap: 1,
      isFinished: false,
      finishTime: null,
      lapStartTime: 0,
      lastLapTime: null,
      bestLapTime: null,
      overallProgress: 1.0 // continuous progress value
    };

    this.cars.set(carId, carData);
    return carData;
  }

  /**
   * Updates checkpoint progression for a car.
   * @param {string} carId - Unique vehicle ID.
   * @param {THREE.Vector3|CANNON.Vec3} position - Current world position.
   * @param {number} raceTime - Current race elapsed time in seconds.
   * @param {Object} callbacks - { onLapComplete, onRaceFinish }
   */
  updateCar(carId, position, raceTime, callbacks = {}) {
    const car = this.cars.get(carId);
    if (!car || car.isFinished) return car;

    const nextCp = this.checkpoints[car.nextCheckpointIndex];
    if (!nextCp) return car;

    const carPosVec = new THREE.Vector3(position.x, 0, position.z);
    const cpPosVec = new THREE.Vector3(nextCp.position.x, 0, nextCp.position.z);
    const distToCp = carPosVec.distanceTo(cpPosVec);

    // Check if car is within the checkpoint detection radius
    if (distToCp < nextCp.radius) {
      // Advance to next checkpoint
      car.lastCheckpointIndex = nextCp.index;
      car.checkpointsPassedInLap++;
      car.nextCheckpointIndex = (nextCp.index + 1) % this.numCheckpoints;

      // Check for Lap Completion (Crossed Checkpoint 0 after passing all intermediate checkpoints)
      if (nextCp.index === 0 && car.checkpointsPassedInLap >= this.numCheckpoints) {
        const lapTime = car.lapStartTime > 0 ? (raceTime - car.lapStartTime) : raceTime;
        car.lastLapTime = lapTime;
        if (!car.bestLapTime || lapTime < car.bestLapTime) {
          car.bestLapTime = lapTime;
        }

        console.log(`[LapTracker] 🏁 ${car.name} (${car.isPlayer ? 'Player' : 'AI'}) completed Lap ${car.currentLap}/${this.totalLaps} in ${lapTime.toFixed(2)}s`);

        if (typeof callbacks.onLapComplete === 'function') {
          callbacks.onLapComplete(car, car.currentLap);
        }

        car.currentLap++;
        car.checkpointsPassedInLap = 1;
        car.lapStartTime = raceTime;

        // Check for Race Finish (Completed total designated laps)
        if (car.currentLap > this.totalLaps) {
          car.isFinished = true;
          car.finishTime = raceTime;

          console.log(`[LapTracker] 🏆 ${car.name} FINISHED the race in ${raceTime.toFixed(2)}s!`);

          if (typeof callbacks.onRaceFinish === 'function') {
            callbacks.onRaceFinish(car);
          }
        }
      }
    }

    // Calculate continuous overall progress metric for real-time ranking:
    // progress = (currentLap - 1) + (lastCheckpointIndex / numCheckpoints) + (fraction towards next checkpoint)
    const currentCp = this.checkpoints[car.lastCheckpointIndex];
    const targetCp = this.checkpoints[car.nextCheckpointIndex];
    const segmentDist = currentCp.position.distanceTo(targetCp.position);
    const distFromLast = carPosVec.distanceTo(currentCp.position);
    const fraction = segmentDist > 0 ? Math.min(1.0, distFromLast / segmentDist) : 0;

    car.overallProgress = (car.currentLap - 1) + (car.lastCheckpointIndex / this.numCheckpoints) + (fraction / this.numCheckpoints);

    return car;
  }

  /**
   * Returns current real-time standings ordered 1st, 2nd, 3rd.
   */
  getStandings() {
    const carList = Array.from(this.cars.values());
    // Sort by finished status first (finished earlier = higher rank), then by overallProgress descending
    carList.sort((a, b) => {
      if (a.isFinished && b.isFinished) {
        return a.finishTime - b.finishTime;
      }
      if (a.isFinished) return -1;
      if (b.isFinished) return 1;
      return b.overallProgress - a.overallProgress;
    });

    return carList.map((car, index) => ({
      rank: index + 1,
      carId: car.carId,
      name: car.name,
      isPlayer: car.isPlayer,
      currentLap: Math.min(car.currentLap, this.totalLaps),
      totalLaps: this.totalLaps,
      isFinished: car.isFinished,
      bestLapTime: car.bestLapTime,
      lastLapTime: car.lastLapTime
    }));
  }

  getCarState(carId) {
    return this.cars.get(carId);
  }
}
