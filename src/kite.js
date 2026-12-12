import { KITE, WORLD } from './config.js';

const ink = '#2c1a21';
const clamp = t => Math.max(0, Math.min(1, t));
const paths = new Map();
function paint(c, d, fill, width = 0, stroke = ink) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  const shape = paths.get(d);
  c.fillStyle = fill; c.fill(shape);
  if (width) {
    c.strokeStyle = stroke; c.lineWidth = width; c.stroke(shape);
  }
}

function shade(c, top, bottom, light, dark) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  return g;
}

// Each wing folds at the wrist. The long primaries trail the upper wing on a flap.
function wing(c, lift, fold) {
  c.save();
  c.translate(21, -19);
  c.rotate(-lift);
  c.save();
  c.translate(62, -21);
  c.rotate(fold);
  paint(c, 'M-12 -14Q8 -30 45 -19Q91 -7 124 -31Q125 -16 85 -6Q105 -6 128 -15Q124 2 82 8Q104 8 123 3Q112 20 73 21Q93 24 110 21Q92 38 55 31Q68 38 80 38Q69 47 40 40Q28 48 9 39L-14 32Z',
    shade(c, -23, 39, '#6d4a3c', '#241e2a'), 3.2);
  paint(c, 'M-8 -15Q9 -28 48 -17Q78 -10 96 -17Q79 -2 48 -5L68 0Q49 4 34 1L47 10L0 22Z', '#ae5331');
  paint(c, 'M1 -4Q30 0 64 -4L47 4L76 5L49 13L69 17L39 20L52 26L26 25L35 32Q8 33 -4 23Z',
    shade(c, 3, 32, '#ffefc2', '#b9947e'));
  paint(c, 'M12 4L49 2L22 7M14 9L55 12L19 13M11 16L43 22L15 20M9 22L28 29L12 26', '#66393199');
  paint(c, 'M-11 -14Q9 -27 36 -20L61 -16L37 -14L47 -10L13 -12L22 -8L-11 0Z', '#e9934c');
  c.restore();
  paint(c, 'M-13 3Q11 -34 55 -41Q76 -43 83 -27L74 -25L85 -18L77 -17Q91 0 81 14Q77 21 66 16Q57 25 48 20Q39 28 30 23Q18 32 6 22L-11 26Z',
    shade(c, -42, 24, '#df8240', '#672d26'), 3);
  paint(c, 'M-1 6Q25 -26 64 -32L57 -27L76 -24L67 -20L79 -14Q59 -18 50 -11L54 -16Q38 -13 29 -6L31 -11L15 1L15 -4Z', '#f3a356');
  paint(c, 'M5 10Q18 6 21 0Q24 6 32 0L42 -7Q42 1 54 -7Q63 -14 69 -8L78 3L69 -1Q63 -5 61 2Q52 -3 47 6Q35 2 28 12Q15 9 11 18Z', '#883421');
  paint(c, 'M16 13L30 7L24 15M36 8L44 3L42 11M52 2L59 -3L61 5M66 -5L74 0L73 5', '#f3b77b');
  paint(c, 'M10 22Q14 23 25 12L22 22Q30 24 42 13L38 22Q46 20 55 11L54 19Q63 16 67 7L69 16L78 11Q72 20 66 16Q58 24 49 19Q39 27 30 22Q18 30 10 22', '#47252a');
  c.restore();
}

function talon(c, reach) {
  c.save();
  c.translate(17 + 7 * reach, 21 + 21 * reach);
  c.rotate(-0.25 * reach);
  paint(c, 'M-10 -25L4 -26L3 -5Q15 -4 15 9L7 6Q9 11 6 15L-3 10Q-13 15 -14 6Q-15 -1 -6 -5Z', '#f9a52a', 2.8);
  paint(c, 'M-12 5Q-4 -1 0 7Q5 0 11 4Q6 -4 2 -2L-3 -14L-3 -2Q-10 -3 -12 5', '#ffe582');
  paint(c, 'M-14 5Q-7 4 -8 10L-12 19Q-17 13 -14 5M-2 8Q5 4 7 11Q8 17 2 23Q4 14 -2 8M12 4Q22 6 17 17L10 9Z', '#382530', 1.8);
  c.restore();
}

function face(c) {
  paint(c, 'M-34 -7Q-34 -40 -6 -42L-12 -47L5 -43L3 -47Q36 -42 34 -9L41 6L33 4L36 16L25 13L22 23L12 20L0 29L-12 20L-22 23L-25 13L-36 16L-33 4L-41 6Z',
    shade(c, -42, 23, '#fff0cc', '#aa8570'), 3.2);
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    paint(c, 'M4 -32L13 -18L12 -29L21 -15L21 -24L31 -13L31 -5L35 0L29 -2L31 9L21 5L17 14L10 13L4 6Z', '#714437');
    paint(c, 'M2 -9L30 -21Q27 -13 25 -2Q14 10 5 0Z', ink);
    paint(c, 'M7 -7L23 -14Q25 1 14 0Q8 -1 7 -7', '#ffb825');
    paint(c, 'M9 -7Q18 -15 18 -6Q15 3 9 -3Z', '#201623');
    paint(c, 'M15 -8Q19 -11 18 -6Q15 -4 15 -8', '#fffce4');
    paint(c, 'M3 -13L25 -29L21 -23L35 -28Q27 -20 3 -10Z', '#fff7da');
    paint(c, 'M9 5L22 4L16 8L25 8L14 17Z', '#fff0cd');
    c.restore();
  }
  paint(c, 'M-13 6Q-6 -15 6 -7L14 6L7 12L0 25L-7 12Z', '#ffb525', 2.6);
  paint(c, 'M-9 4Q-4 -7 3 -5L8 3L1 0Z', '#ffec85');
  paint(c, 'M-9 8Q0 3 10 9Q9 21 0 26Q3 16 -9 8', '#352532', 1.8);
}

export function kiteShadow(c, k) {
  const progress = k.age / (KITE.approach + KITE.dive);
  if (progress > 1) return;
  c.save();
  c.translate(k.x, WORLD.ground + 2);
  c.scale(1, 0.26);
  c.beginPath(); c.arc(0, 0, KITE.radius, 0, Math.PI * 2);
  c.fillStyle = '#d43a1d70'; c.fill();
  c.strokeStyle = '#fff4bd'; c.lineWidth = 12; c.stroke();
  c.strokeStyle = '#b62f1d'; c.lineWidth = 6; c.stroke();
  c.beginPath(); c.arc(0, 0, (0.28 + progress * 0.7) * KITE.radius, 0, Math.PI * 2);
  c.fillStyle = '#371529ab'; c.fill();
  c.restore();
}

export function drawKite(c, k, sky, reduced) {
  const entry = clamp(k.age / KITE.approach);
  const dive = clamp((k.age - KITE.approach) / KITE.dive);
  const exit = clamp((k.age - KITE.approach - KITE.dive) / KITE.ascent);
  const reach = clamp(dive * 2) * (1 - clamp(exit * 3));
  const bank = k.dir * (0.32 * (1 - dive) - 0.58 * exit);
  const span = 0.64 + 0.36 * dive - exit * 0.4;
  const x = k.x + k.dir * (exit * exit * 550 - 190 * (1 - entry) - 85 * (1 - clamp(dive * 2)));
  const y = k.y + (sky - KITE.height) * (1 - entry) ** 2 + sky * exit ** 1.55;
  const beat = reduced ? 0 : Math.sin(14 * k.age) * (1 - dive) * 0.22 + Math.sin(exit * 13) * 0.46;
  const fold = Math.sin(Math.PI * dive);
  c.save();
  c.translate(x, WORLD.ground - y - (44 + reach * 21) * span);
  c.rotate(bank);
  c.scale(span, span);
  c.lineJoin = 'round';
  c.save();
  c.rotate(bank * 0.7);
  c.scale(1, 0.6 + fold * 0.4);
  paint(c, 'M-22 -8L-41 -119L-9 -93L0 -86L10 -93L41 -119L21 -8Z', shade(c, -116, -25, '#e57335', '#642928'), 3);
  paint(c, 'M-39 -115L-16 -57L-23 -99L-7 -61L-8 -90L0 -84L8 -90L7 -61L23 -99L16 -57L39 -115L22 -31L-22 -31Z', '#732f2c');
  c.restore();
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    wing(c, 0.15 - fold * 0.65 + beat + reach * 0.28, 0.28 - 0.49 * fold - beat * 0.52);
    c.restore();
  }
  paint(c, 'M-29 -31Q0 -62 29 -31Q58 8 27 35L19 31L10 41L0 37L-11 41L-20 31L-29 34Q-56 8 -29 -31Z',
    shade(c, -32, 38, '#eb8d40', '#783320'), 3.5);
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    paint(c, 'M7 15L16 24L9 35L5 27L0 30L1 9M19 11L30 8L23 24', '#e67c34');
    talon(c, reach);
    c.restore();
  }
  c.translate(0, 8 * fold - 13 * reach);
  c.rotate(-bank * 0.65);
  face(c);
  c.restore();
}
