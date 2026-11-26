// Central tuning constants for RIDGELINE: simulation step, flight physics,
// terrain dimensions, runway geometry, mission parameters, and HUD colors.

export const STEP = 1 / 60;
export const VIEW = Object.freeze({ width: 1280, height: 720, fov: 620 });

export const PHYSICS = Object.freeze({
  minSpeed: 38,
  stallSpeed: 54,
  cruiseSpeed: 108,
  maxSpeed: 178,
  maxThrustAccel: 28,
  dragCoeff: 0.0021,
  gearDrag: 0.0009,
  gravitySpeedCoupling: 24,
  baseLiftSpeed: 88,
  climbLiftFactor: 0.95,
  bankLiftPenalty: 18,
  pitchRate: 1.35,
  rollRate: 2.2,
  rollReturnRate: 0.9,
  maxPitch: 0.68,
  maxRoll: 1.15,
  turnRateFactor: 0.62,
  fuelBurnIdle: 0.16,
  fuelBurnThrottle: 0.68,
  safeTouchdownVsi: 9.5,
  maxTouchdownSpeed: 98,
  rolloutDecel: 26,
  feetPerUnit: 12,
  knotsPerUnit: 1,
});

export const TERRAIN = Object.freeze({
  cellSize: 60,
  drawDistance: 2100,
  nearDistance: 35,
  gridStepsZ: 38,
  gridHalfWidth: 16,
  riverWidth: 52,
  runwayX: 0,
  runwayZStart: 6200,
  runwayLength: 760,
  runwayWidth: 76,
  runwayElevation: 18,
});

export const MISSION = Object.freeze({
  ringCount: 8,
  ringRadius: 34,
  ringOuterRadius: 44,
  ringScoreCenter: 250,
  ringScoreGraze: 120,
  landingBaseScore: 600,
  fuelBonusMultiplier: 6,
  hullBonusMultiplier: 4,
});

export const PALETTE = Object.freeze({
  skyTop: '#16325b',
  skyMid: '#3a6ea5',
  skyHorizon: '#f2b880',
  sunCore: '#fff6d6',
  sunGlow: 'rgba(255, 206, 128, 0.35)',
  hudPanel: 'rgba(11, 18, 28, 0.78)',
  hudBorder: 'rgba(130, 195, 255, 0.35)',
  hudText: '#eef5ff',
  hudAmber: '#ffb84d',
  hudCyan: '#6be6ff',
  hudGreen: '#5ef09b',
  hudRed: '#ff5c6c',
});
