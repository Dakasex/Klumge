/**
 * Car Definitions & Specifications for NFS 3D Racing Game
 * Defines visual attributes, display stats, and corresponding Cannon physics values.
 */

export const CARS = [
  {
    id: 'velocity-gt',
    name: 'Velocity GT',
    badge: 'BALANCED',
    tagline: 'All-Round Circuit Performer',
    colorName: 'Crimson Red',
    colorHex: '#dc2626',
    colorNum: 0xdc2626,
    accentColorNum: 0x1e293b,
    accentHex: '#1e293b',
    glowColor: 'rgba(220, 38, 38, 0.5)',
    topSpeedKmh: 160,
    stats: {
      speed: 75,
      acceleration: 70,
      handling: 80
    },
    physics: {
      maxSpeed: 44.5,          // ~160 km/h (Fast arcade top speed)
      maxEngineForce: 24000,   // Punchy balanced acceleration
      maxBrakeForce: 18000,
      maxReverseForce: 12000,
      maxReverseSpeed: 14,
      maxSteerAngle: 0.45,     // Responsive turning
      steerSpeed: 5.5,
      normalLateralGrip: 28.0,
      driftLateralGrip: 4.5
    }
  },
  {
    id: 'apex-speedster',
    name: 'Apex Speedster',
    badge: 'TOP SPEED',
    tagline: 'High-Velocity Aero Missile',
    colorName: 'Electric Cyan',
    colorHex: '#06b6d4',
    colorNum: 0x06b6d4,
    accentColorNum: 0x0f172a,
    accentHex: '#0f172a',
    glowColor: 'rgba(6, 182, 212, 0.5)',
    topSpeedKmh: 185,
    stats: {
      speed: 90,
      acceleration: 60,
      handling: 65
    },
    physics: {
      maxSpeed: 51.5,          // ~185 km/h (Highest straight-line top speed)
      maxEngineForce: 22000,   // High-gear momentum pull
      maxBrakeForce: 17000,
      maxReverseForce: 11000,
      maxReverseSpeed: 14,
      maxSteerAngle: 0.40,     // High-speed stable steering
      steerSpeed: 5.0,
      normalLateralGrip: 24.0,
      driftLateralGrip: 4.0
    }
  },
  {
    id: 'thunder-coupe',
    name: 'Thunder Coupe',
    badge: 'MAX HANDLING',
    tagline: 'High-Torque Corner Carver',
    colorName: 'Cyber Gold',
    colorHex: '#eab308',
    colorNum: 0xeab308,
    accentColorNum: 0x18181b,
    accentHex: '#18181b',
    glowColor: 'rgba(234, 179, 8, 0.5)',
    topSpeedKmh: 142,
    stats: {
      speed: 65,
      acceleration: 85,
      handling: 90
    },
    physics: {
      maxSpeed: 39.5,          // ~142 km/h
      maxEngineForce: 28000,   // Explosive instant torque & rapid launch
      maxBrakeForce: 20000,
      maxReverseForce: 13000,
      maxReverseSpeed: 14,
      maxSteerAngle: 0.52,     // Ultra-sharp agile turning
      steerSpeed: 6.0,
      normalLateralGrip: 32.0, // Maximum cornering grip
      driftLateralGrip: 5.0
    }
  }
];

export function getCarById(id) {
  return CARS.find(car => car.id === id) || CARS[0];
}
