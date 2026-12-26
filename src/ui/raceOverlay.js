import { audioManager } from '../audio/AudioManager.js';

/**
 * Race Overlay Component: Countdown, Live In-Race HUD with Nitro & Speedometer, and Finish Results Screen.
 */
export class RaceOverlay {
  constructor() {
    this.createDomElements();
  }

  createDomElements() {
    // 1. Center Countdown Overlay
    let countdownEl = document.getElementById('race-countdown');
    if (!countdownEl) {
      countdownEl = document.createElement('div');
      countdownEl.id = 'race-countdown';
      countdownEl.className = 'hidden';
      document.body.appendChild(countdownEl);
    }
    this.countdownEl = countdownEl;

    // 2. Finish Results Modal
    let finishModal = document.getElementById('race-finish-modal');
    if (!finishModal) {
      finishModal = document.createElement('div');
      finishModal.id = 'race-finish-modal';
      finishModal.className = 'hidden';
      document.body.appendChild(finishModal);
    }
    this.finishModal = finishModal;

    // 3. Audio Toggle Button
    let audioToggleBtn = document.getElementById('audio-toggle-btn');
    if (!audioToggleBtn) {
      audioToggleBtn = document.createElement('button');
      audioToggleBtn.id = 'audio-toggle-btn';
      audioToggleBtn.className = 'audio-btn';
      audioToggleBtn.title = 'Toggle Sound (M)';
      audioToggleBtn.tabIndex = -1; // Prevent focus retention from keyboard Space key
      audioToggleBtn.innerHTML = '🔊 SOUND: ON';
      audioToggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        audioToggleBtn.blur();
        const isMuted = audioManager.toggleMute();
        audioToggleBtn.innerHTML = isMuted ? '🔇 SOUND: MUTED' : '🔊 SOUND: ON';
        audioToggleBtn.classList.toggle('muted', isMuted);
      });
      audioToggleBtn.addEventListener('focus', () => audioToggleBtn.blur());
      document.body.appendChild(audioToggleBtn);
    }
    this.audioToggleBtn = audioToggleBtn;

    // Listen for 'M' key for instant sound toggle
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        const isMuted = audioManager.toggleMute();
        audioToggleBtn.innerHTML = isMuted ? '🔇 SOUND: MUTED' : '🔊 SOUND: ON';
        audioToggleBtn.classList.toggle('muted', isMuted);
        audioToggleBtn.blur();
      }
    });

    // 4. Cache In-Game HUD Elements
    this.infoOverlay = document.getElementById('info-overlay');
    this.infoCarName = document.getElementById('info-car-name');
  }

  /**
   * Starts the 3.. 2.. 1.. GO! visual countdown sequence with procedural audio.
   * @param {Function} onGo - Callback when "GO!" fires (driving enabled).
   * @param {Function} onComplete - Callback when countdown fully clears.
   */
  startCountdown(onGo, onComplete) {
    this.countdownEl.classList.remove('hidden');
    this.countdownEl.innerHTML = '';

    const steps = [
      { text: '3', color: '#f59e0b', scale: 'scale(1.2)', isGo: false },
      { text: '2', color: '#f59e0b', scale: 'scale(1.2)', isGo: false },
      { text: '1', color: '#38bdf8', scale: 'scale(1.2)', isGo: false },
      { text: 'GO!', color: '#22c55e', scale: 'scale(1.4)', isGo: true }
    ];

    let currentStep = 0;

    const showStep = () => {
      if (currentStep < steps.length) {
        const item = steps[currentStep];
        this.countdownEl.textContent = item.text;
        this.countdownEl.style.color = item.color;
        this.countdownEl.style.textShadow = `0 0 35px ${item.color}, 0 0 70px ${item.color}`;

        // Play procedural audio chime
        audioManager.playCountdownBeep(item.isGo);

        // Trigger CSS pop animation
        this.countdownEl.classList.remove('pop-anim');
        void this.countdownEl.offsetWidth; // Trigger DOM reflow
        this.countdownEl.classList.add('pop-anim');

        if (item.text === 'GO!' && typeof onGo === 'function') {
          onGo();
        }

        currentStep++;
        setTimeout(showStep, 950);
      } else {
        this.countdownEl.classList.add('hidden');
        if (typeof onComplete === 'function') {
          onComplete();
        }
      }
    };

    showStep();
  }

  /**
   * Updates in-race live HUD tags (Lap, Position, Time, Speedometer & Nitro Tank).
   */
  updateHUD(standings, currentLap, totalLaps, raceTime, speedKmh = 0, nitroPercent = 100, isNitroActive = false) {
    if (!this.infoOverlay) return;

    const playerStanding = standings.find(s => s.isPlayer) || { rank: 1 };
    const rank = playerStanding.rank;
    const rankSuffix = rank === 1 ? '1ST' : rank === 2 ? '2ND' : '3RD';

    // Format race time MM:SS.ms
    const minutes = Math.floor(raceTime / 60);
    const seconds = Math.floor(raceTime % 60);
    const millis = Math.floor((raceTime % 1) * 100);
    const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(2, '0')}`;

    let hudStatsContainer = document.getElementById('hud-live-stats');
    if (!hudStatsContainer) {
      hudStatsContainer = document.createElement('div');
      hudStatsContainer.id = 'hud-live-stats';
      this.infoOverlay.appendChild(hudStatsContainer);
    }

    const displaySpeed = Math.max(0, Math.round(speedKmh));
    const nitroWidth = Math.max(0, Math.min(100, nitroPercent));

    hudStatsContainer.innerHTML = `
      <div class="hud-stats-row">
        <div class="hud-stat-badge pos-badge rank-${rank}">
          <span class="hud-stat-lbl">POS</span>
          <span class="hud-stat-val">${rankSuffix}</span>
        </div>
        <div class="hud-stat-badge lap-badge">
          <span class="hud-stat-lbl">LAP</span>
          <span class="hud-stat-val">${Math.min(currentLap, totalLaps)} / ${totalLaps}</span>
        </div>
        <div class="hud-stat-badge time-badge">
          <span class="hud-stat-lbl">TIME</span>
          <span class="hud-stat-val">${timeFormatted}</span>
        </div>
      </div>

      <!-- NFS Speedometer & Nitro Boost Gauge -->
      <div class="hud-speed-gauge-container">
        <div class="hud-speedometer ${isNitroActive ? 'nitro-active' : ''}">
          <span class="speed-number">${displaySpeed}</span>
          <span class="speed-unit">KM/H</span>
        </div>

        <div class="hud-nitro-bar-container">
          <div class="nitro-label-row">
            <span class="nitro-text ${isNitroActive ? 'nitro-flashing' : ''}">⚡ NITRO [SHIFT]</span>
            <span class="nitro-percent">${Math.round(nitroWidth)}%</span>
          </div>
          <div class="nitro-bar-track">
            <div class="nitro-bar-fill ${isNitroActive ? 'boosting' : ''}" style="width: ${nitroWidth}%"></div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Displays the Race Finished results modal with podium standings.
   */
  showFinishModal(playerStats, standings = [], onRestart, onSelectCar) {
    const rank = playerStats.rank;
    const rankText = rank === 1 ? '1ST PLACE - WINNER 🏆' : rank === 2 ? '2ND PLACE 🥈' : '3RD PLACE 🥉';
    const rankClass = rank === 1 ? 'winner' : 'podium';

    const formatTime = (timeInSec) => {
      if (!timeInSec || timeInSec === Infinity) return '--:--.--';
      const m = Math.floor(timeInSec / 60);
      const s = Math.floor(timeInSec % 60);
      const ms = Math.floor((timeInSec % 1) * 100);
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
    };

    // Construct Leaderboard Rows
    let leaderboardHtml = '';
    standings.forEach((racer) => {
      const isYou = racer.isPlayer ? ' (YOU)' : '';
      const rowClass = racer.isPlayer ? 'player-row' : '';
      leaderboardHtml += `
        <div class="podium-row ${rowClass}">
          <span class="podium-pos">#${racer.rank}</span>
          <span class="podium-name">${racer.name}${isYou}</span>
          <span class="podium-time">${formatTime(racer.finishTime || racer.lastLapTime)}</span>
        </div>
      `;
    });

    this.finishModal.innerHTML = `
      <div class="finish-modal-backdrop"></div>
      <div class="finish-modal-card ${rankClass}">
        <div class="finish-badge">CIRCUIT RACE COMPLETED</div>
        <h1 class="finish-title">RACE FINISHED</h1>
        <div class="finish-rank-display">${rankText}</div>
        
        <div class="finish-stats-grid">
          <div class="finish-stat-box">
            <span class="stat-box-lbl">TOTAL RACE TIME</span>
            <span class="stat-box-val">${formatTime(playerStats.finishTime)}</span>
          </div>
          <div class="finish-stat-box">
            <span class="stat-box-lbl">BEST LAP TIME</span>
            <span class="stat-box-val highlight">${formatTime(playerStats.bestLapTime)}</span>
          </div>
          <div class="finish-stat-box">
            <span class="stat-box-lbl">LAPS COMPLETED</span>
            <span class="stat-box-val">${playerStats.totalLaps} / ${playerStats.totalLaps}</span>
          </div>
        </div>

        <div class="finish-podium-table">
          <div class="podium-header">
            <span>POS</span>
            <span>RACER</span>
            <span>TIME</span>
          </div>
          ${leaderboardHtml}
        </div>

        <div class="finish-actions">
          <button id="btn-restart-race" class="finish-btn primary-btn" type="button">RESTART RACE ↺</button>
          <button id="btn-change-car" class="finish-btn secondary-btn" type="button">GARAGE / CHANGE CAR ➔</button>
        </div>
      </div>
    `;

    this.finishModal.classList.remove('hidden');

    const restartBtn = document.getElementById('btn-restart-race');
    const changeCarBtn = document.getElementById('btn-change-car');

    if (restartBtn && typeof onRestart === 'function') {
      restartBtn.addEventListener('click', () => {
        this.finishModal.classList.add('hidden');
        onRestart();
      });
    }

    if (changeCarBtn && typeof onSelectCar === 'function') {
      changeCarBtn.addEventListener('click', () => {
        this.finishModal.classList.add('hidden');
        onSelectCar();
      });
    }
  }

  hideFinishModal() {
    if (this.finishModal) {
      this.finishModal.classList.add('hidden');
    }
  }
}
