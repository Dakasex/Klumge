import { CheckpointManager } from './CheckpointManager.js';
import { RaceOverlay } from '../ui/raceOverlay.js';

export const RACE_STATUS = {
  PRE_RACE: 'PRE_RACE',
  COUNTDOWN: 'COUNTDOWN',
  RACING: 'RACING',
  FINISHED: 'FINISHED'
};

export class RaceManager {
  constructor(trackCurve, totalLaps = 3, options = {}) {
    this.trackCurve = trackCurve;
    this.totalLaps = totalLaps;
    this.status = RACE_STATUS.PRE_RACE;

    this.raceTime = 0;
    this.isDrivingEnabled = false;

    // Callbacks
    this.onRestartRace = options.onRestartRace || null;
    this.onSelectCar = options.onSelectCar || null;

    // Subsystems
    this.checkpointManager = new CheckpointManager(trackCurve, totalLaps, 8);
    this.overlay = new RaceOverlay();

    this.playerCar = null;
    this.aiCars = [];
  }

  setupRacers(playerCarController, aiControllers = []) {
    this.playerCar = playerCarController;
    this.aiCars = aiControllers;

    // Register Player
    this.checkpointManager.registerCar(
      'player',
      playerCarController.meshObj?.mesh?.name || 'Player',
      true
    );

    // Register AI Opponents
    for (const ai of aiControllers) {
      this.checkpointManager.registerCar(
        ai.id,
        ai.name,
        false
      );
    }
  }

  /**
   * Begins the race countdown sequence (3.. 2.. 1.. GO!)
   */
  startCountdown() {
    this.status = RACE_STATUS.COUNTDOWN;
    this.raceTime = 0;
    this.isDrivingEnabled = false;

    this.overlay.startCountdown(
      () => {
        // When "GO!" triggers
        this.status = RACE_STATUS.RACING;
        this.isDrivingEnabled = true;
        console.log('[RaceManager] 🟢 GREEN LIGHT! Race started.');
      },
      () => {
        // When countdown overlay is completely cleared
      }
    );
  }

  /**
   * Main per-frame update loop for race management.
   */
  update(deltaTime, speedKmh = 0, nitroPercent = 100, isNitroActive = false) {
    if (this.status === RACE_STATUS.PRE_RACE || this.status === RACE_STATUS.COUNTDOWN) {
      return;
    }

    if (this.status === RACE_STATUS.RACING) {
      this.raceTime += deltaTime;
    }

    // 1. Update Checkpoints for Player
    if (this.playerCar && this.playerCar.carBody) {
      this.checkpointManager.updateCar(
        'player',
        this.playerCar.carBody.position,
        this.raceTime,
        {
          onLapComplete: (car, lap) => {
            console.log(`[RaceManager] 🏁 Player completed Lap ${lap}/${this.totalLaps}!`);
          },
          onRaceFinish: (car) => {
            this.handlePlayerFinish(car);
          }
        }
      );
    }

    // 2. Update Checkpoints for all AI Cars
    for (const ai of this.aiCars) {
      if (ai && ai.carBody) {
        this.checkpointManager.updateCar(
          ai.id,
          ai.carBody.position,
          this.raceTime
        );
      }
    }

    // 3. Evaluate Real-Time Standings & Update Live In-Race HUD
    const standings = this.checkpointManager.getStandings();
    const playerState = this.checkpointManager.getCarState('player');
    const currentLap = playerState ? playerState.currentLap : 1;

    this.overlay.updateHUD(standings, currentLap, this.totalLaps, this.raceTime, speedKmh, nitroPercent, isNitroActive);
  }

  handlePlayerFinish(playerState) {
    this.status = RACE_STATUS.FINISHED;
    this.isDrivingEnabled = false;

    const standings = this.checkpointManager.getStandings();
    const playerStanding = standings.find(s => s.isPlayer) || { rank: 1 };

    console.log(`[RaceManager] 🏆 RACE FINISHED! Player finished in rank #${playerStanding.rank}`);

    this.overlay.showFinishModal(
      {
        ...playerStanding,
        finishTime: this.raceTime,
        bestLapTime: playerState.bestLapTime,
        totalLaps: this.totalLaps
      },
      standings,
      () => {
        if (typeof this.onRestartRace === 'function') {
          this.onRestartRace();
        }
      },
      () => {
        if (typeof this.onSelectCar === 'function') {
          this.onSelectCar();
        }
      }
    );
  }

  getStandings() {
    return this.checkpointManager.getStandings();
  }
}
