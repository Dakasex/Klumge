/**
 * KLUMGE VAZ-2107 rally setup.
 * The driving systems are adapted from the MIT-licensed NFS-3D-Car-Racing project.
 */
export const CARS = [{
  id:'vaz-2107',
  name:'VAZ 2107',
  badge:'RWD · WINTER RALLY',
  tagline:'Классическая семёрка · задний привод',
  colorName:'Зимний синий',
  colorHex:'#7da9c5',
  colorNum:0x7da9c5,
  accentColorNum:0x18232d,
  accentHex:'#18232d',
  glowColor:'rgba(125,169,197,.45)',
  topSpeedKmh:138,
  stats:{speed:72,acceleration:66,handling:78},
  physics:{
    maxSpeed:38.3,
    maxEngineForce:15500,
    maxBrakeForce:17500,
    maxReverseForce:8000,
    maxReverseSpeed:8.5,
    maxSteerAngle:.48,
    steerSpeed:4.8,
    normalLateralGrip:16.5,
    driftLateralGrip:3.1
  }
}];
export function getCarById(id){return CARS.find(car=>car.id===id)||CARS[0];}
