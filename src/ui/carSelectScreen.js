import { CARS } from '../car/carData.js';

/**
 * Creates and manages the Car Select Menu Screen overlay.
 * @param {Function} onStartRace - Callback triggered with selected car config when Start Race is clicked.
 */
export function initCarSelectScreen(onStartRace) {
  const container = document.getElementById('car-select-screen');
  if (!container) {
    console.error('Car select screen container #car-select-screen not found!');
    return null;
  }

  let selectedCarId = CARS[0].id; // Default select first car (Velocity GT)

  // Render HTML structure
  container.innerHTML = `
    <div class="menu-backdrop"></div>
    <div class="menu-content">
      <!-- Header Area -->
      <header class="menu-header">
        <div class="menu-tag">VEHICLE SHOWROOM // PHASE 3</div>
        <h1 class="menu-title">SELECT YOUR CAR</h1>
        <p class="menu-subtitle">Choose your high-performance machine to enter the circuit</p>
      </header>

      <!-- Car Cards Grid -->
      <div class="cars-grid" id="cars-grid" role="radiogroup" aria-label="Select a vehicle">
        ${CARS.map(car => `
          <div class="car-card ${car.id === selectedCarId ? 'selected' : ''}" 
               data-car-id="${car.id}" 
               tabindex="0"
               role="radio"
               aria-checked="${car.id === selectedCarId}"
               style="--card-theme: ${car.colorHex}; --card-glow: ${car.glowColor};">
            
            <div class="card-glow-bg"></div>
            
            <div class="card-header">
              <div class="car-name-wrap">
                <span class="car-type-badge">${car.badge}</span>
                <h2 class="car-name">${car.name}</h2>
              </div>
              <div class="color-swatch-badge" title="${car.colorName}">
                <span class="swatch-dot" style="background-color: ${car.colorHex}; box-shadow: 0 0 10px ${car.glowColor};"></span>
                <span class="swatch-text">${car.colorName}</span>
              </div>
            </div>

            <!-- Car Visual Preview Card -->
            <div class="car-preview-box">
              <div class="car-silhouette" style="border-color: ${car.colorHex};">
                <svg viewBox="0 0 120 40" class="car-svg" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <!-- Stylized Aerodynamic Race Car Profile -->
                  <path d="M 5 28 L 22 28 L 30 18 L 65 14 L 85 18 L 105 23 L 115 28 L 5 28 Z" fill="${car.colorHex}" fill-opacity="0.85"/>
                  <path d="M 38 18 L 46 10 L 72 10 L 83 18 Z" fill="#0f172a" stroke="${car.colorHex}" stroke-width="1.2"/>
                  <path d="M 2 28 L 118 28 L 115 32 L 5 32 Z" fill="#0b0f19"/>
                  <!-- Wheels -->
                  <circle cx="28" cy="28" r="8" fill="#1e293b" stroke="#64748b" stroke-width="2"/>
                  <circle cx="28" cy="28" r="3.5" fill="${car.colorHex}"/>
                  <circle cx="92" cy="28" r="8" fill="#1e293b" stroke="#64748b" stroke-width="2"/>
                  <circle cx="92" cy="28" r="3.5" fill="${car.colorHex}"/>
                  <!-- Rear Wing Spoiler -->
                  <path d="M 102 14 L 112 14 L 114 18 L 100 18 Z" fill="${car.accentHex || '#1e293b'}"/>
                </svg>
              </div>
              <div class="car-tagline">${car.tagline}</div>
            </div>

            <!-- Stats Bars Container -->
            <div class="car-stats-container">
              <!-- Speed Stat -->
              <div class="stat-row">
                <div class="stat-info">
                  <span class="stat-label">TOP SPEED</span>
                  <span class="stat-value">${car.stats.speed}% <span class="stat-unit">(${car.topSpeedKmh} km/h)</span></span>
                </div>
                <div class="stat-track">
                  <div class="stat-fill" style="width: ${car.stats.speed}%; background: linear-gradient(90deg, #38bdf8, ${car.colorHex});"></div>
                </div>
              </div>

              <!-- Acceleration Stat -->
              <div class="stat-row">
                <div class="stat-info">
                  <span class="stat-label">ACCELERATION</span>
                  <span class="stat-value">${car.stats.acceleration}%</span>
                </div>
                <div class="stat-track">
                  <div class="stat-fill" style="width: ${car.stats.acceleration}%; background: linear-gradient(90deg, #38bdf8, ${car.colorHex});"></div>
                </div>
              </div>

              <!-- Handling Stat -->
              <div class="stat-row">
                <div class="stat-info">
                  <span class="stat-label">HANDLING & GRIP</span>
                  <span class="stat-value">${car.stats.handling}%</span>
                </div>
                <div class="stat-track">
                  <div class="stat-fill" style="width: ${car.stats.handling}%; background: linear-gradient(90deg, #38bdf8, ${car.colorHex});"></div>
                </div>
              </div>
            </div>

            <div class="card-footer">
              <div class="select-indicator">
                <span class="check-icon">✓</span>
                <span class="select-text">${car.id === selectedCarId ? 'SELECTED' : 'CLICK TO SELECT'}</span>
              </div>
            </div>

          </div>
        `).join('')}
      </div>

      <!-- Action Footer Section -->
      <footer class="menu-footer">
        <button id="start-race-btn" class="start-race-btn" type="button">
          <span class="btn-pulse-ring"></span>
          <span class="btn-text">START RACE</span>
          <span class="btn-arrow">➔</span>
        </button>

        <div class="controls-hint">
          <span class="hint-badge">CONTROLS</span>
          <span class="hint-text"><strong>WASD / Arrow Keys</strong> to Drive & Steer &bull; <strong>Space</strong> to Drift / Handbrake</span>
        </div>
      </footer>
    </div>
  `;

  const cards = container.querySelectorAll('.car-card');
  const startBtn = container.getElementById ? container.getElementById('start-race-btn') : document.getElementById('start-race-btn');

  function updateSelectedCard(carId) {
    selectedCarId = carId;
    cards.forEach(card => {
      const isCurrent = card.dataset.carId === carId;
      card.classList.toggle('selected', isCurrent);
      card.setAttribute('aria-checked', isCurrent);
      const textSpan = card.querySelector('.select-text');
      if (textSpan) {
        textSpan.textContent = isCurrent ? 'SELECTED' : 'CLICK TO SELECT';
      }
    });

    if (startBtn) {
      startBtn.classList.remove('disabled');
      startBtn.removeAttribute('disabled');
    }
  }

  // Click listeners on cards
  cards.forEach(card => {
    card.addEventListener('click', () => {
      updateSelectedCard(card.dataset.carId);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        updateSelectedCard(card.dataset.carId);
      }
    });
  });

  // Keyboard navigation for number keys 1, 2, 3
  function handleMenuKeydown(e) {
    if (container.classList.contains('hidden')) return;

    if (e.key === '1' && CARS[0]) updateSelectedCard(CARS[0].id);
    else if (e.key === '2' && CARS[1]) updateSelectedCard(CARS[1].id);
    else if (e.key === '3' && CARS[2]) updateSelectedCard(CARS[2].id);
    else if (e.key === 'Enter') {
      triggerStartRace();
    }
  }

  window.addEventListener('keydown', handleMenuKeydown);

  function triggerStartRace() {
    if (document.activeElement) {
      document.activeElement.blur();
    }
    const selectedCar = CARS.find(c => c.id === selectedCarId) || CARS[0];
    
    // Smooth fade-out of menu screen
    container.classList.add('fade-out');
    
    setTimeout(() => {
      container.classList.add('hidden');
      container.classList.remove('fade-out');
      window.removeEventListener('keydown', handleMenuKeydown);
      
      if (typeof onStartRace === 'function') {
        onStartRace(selectedCar);
      }
    }, 350);
  }

  if (startBtn) {
    startBtn.addEventListener('click', triggerStartRace);
  }

  return {
    show() {
      container.classList.remove('hidden');
      window.addEventListener('keydown', handleMenuKeydown);
    },
    hide() {
      container.classList.add('hidden');
      window.removeEventListener('keydown', handleMenuKeydown);
    },
    getSelectedCar() {
      return CARS.find(c => c.id === selectedCarId) || CARS[0];
    }
  };
}
