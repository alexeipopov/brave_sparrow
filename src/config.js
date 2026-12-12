export const WORLD = { width: 1280, height: 720, ground: 530 };
export const TUNING = {
  speed: 320, jump: 700, gravity: 1850,
  peckCooldown: 0.32, peckReach: 146, invulnerability: 1.25,
  maxEnemies: 8, spawnInterval: 1.15, rest: 3,
  walkMultiplier: 1.3, chargeMultiplier: 1.2,
  formationGap: 2.45, trainSpacing: 140, flockSpacing: 95,
  feintRange: 210, feintDuration: 0.58, retreatSpeed: 185,
  pincerWaitRange: 90, bowlContact: 116, bowlStun: 1.5, bowlRecoil: 420,
  guardRange: 234, guardStop: 152, guardLift: 0.14, blockFlash: 0.18,
};
export const KITE = {
  firstDelay: 3.5, nextWaveDelay: 6.2, repeatDelay: 6, minDelay: 3.8, delayStep: 0.45,
  approach: 0.65, dive: 0.68, ascent: 0.95,
  height: 325, clearance: 12, radius: 86,
};
// Delays are relative to the preceding bird. A group can enter from either side.
export const FORMATIONS = {
  pincers: [
    { kind: 'normal', speed: 105 },
    { kind: 'normal', speed: 105, opposite: true, delay: 0.32 },
  ],
  feint: [
    { kind: 'normal', speed: 115, decoy: true },
    { kind: 'quick', opposite: true, delay: 1.25 },
    { kind: 'normal', opposite: true, delay: 0.85 },
  ],
  train: [
    { kind: 'heavy', speed: 92 },
    { kind: 'quick', follow: true, delay: 1.5 },
    { kind: 'quick', follow: true, delay: 1.5 },
  ],
};
export const ENEMIES = {
  normal: { hp: 2, speed: 75, scale: 1, windup: 0.65, charge: 280, recovery: 1.05, label: 'Голубь' },
  quick: { hp: 1, speed: 130, scale: 0.82, windup: 0.55, charge: 500, recovery: 1.2, label: 'Шустрый' },
  heavy: { hp: 4, speed: 51, scale: 1.18, windup: 0.85, charge: 240, recovery: 1.35, label: 'Пузатый' },
  boss: { hp: 12, speed: 58, scale: 1.5, windup: 1, charge: 530, recovery: 1.7, label: 'Голубиный Барон' },
};
