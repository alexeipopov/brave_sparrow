import { WORLD, TUNING, ENEMIES, FORMATIONS, KITE } from './config.js';

const firstWave = { previous: 4n, total: 6n };

export function waveCount(wave) {
  if (!Number.isSafeInteger(wave) || wave < 1) throw new RangeError('Wave must be a positive integer');
  let { previous, total: current } = firstWave;
  for (let i = 1; i < wave; i++) [previous, current] = [current, previous + current];
  return current;
}

export function createGame(seed = 1) {
  return {
    phase: 'break', time: 0, wave: 1, completed: 0,
    ...firstWave, spawned: 0n, defeated: 0n, kills: 0n,
    breakLeft: 1.8, spawnTimer: 0.2, nextId: 1, enemies: [], events: [],
    seed, formation: null, pendingFormation: null,
    kite: null, kiteTimer: KITE.firstDelay,
    player: { x: WORLD.width / 2, y: 0, vy: 0, dir: 1, hp: 3, cooldown: 0, attack: 0, invulnerable: 0,
      moving: false, distance: 0, landedAt: -1 },
  };
}

export function spawnEnemy(game, kind, side = 1, speed = ENEMIES[kind].speed) {
  const stats = ENEMIES[kind];
  const enemy = {
    ...stats, kind, id: game.nextId++, maxHp: stats.hp,
    speed: speed * TUNING.walkMultiplier, charge: stats.charge * TUNING.chargeMultiplier,
    x: side > 0 ? WORLD.width + 80 : -80, dir: -side, y: 0,
    state: 'walk', timer: 0, stun: 0, knockback: 0, flash: 0, dead: 0, distance: 0,
  };
  if (kind === 'heavy') {
    enemy.wing = 0;
    enemy.block = 0;
  }
  game.enemies.push(enemy);
  return enemy;
}

function defeat(game, enemy) {
  if (enemy.dead) return;
  enemy.dead = 0.8;
  game.defeated++;
  game.kills++;
  game.events.push({ type: 'defeat', x: enemy.x, y: enemy.y, kind: enemy.kind });
}

function guarding(e, playerX) {
  if (e.kind !== 'heavy' || e.dead || e.stun > 0) return false;
  return e.state === 'windup' || e.state === 'charge' ||
    (e.state === 'walk' && Math.abs(e.x - playerX) <= TUNING.guardRange);
}

export function peck(game) {
  const p = game.player;
  if (p.cooldown > 0 || game.phase !== 'combat') return;
  p.cooldown = TUNING.peckCooldown;
  p.attack = 0.18;
  game.events.push({ type: 'peck', x: p.x, y: p.y });
  for (const e of game.enemies) {
    const ahead = (e.x - p.x) * p.dir;
    if (e.dead || ahead < -12 || ahead > TUNING.peckReach + (e.scale - 1) * 45 || p.y > 106 * e.scale) continue;
    if (guarding(e, p.x) && (p.x - e.x) * e.dir >= 0) {
      e.block = TUNING.blockFlash;
      game.events.push({ type: 'block', x: e.x + e.dir * 80, y: 89 });
      continue;
    }
    e.hp--;
    e.decoy = false;
    e.follow = null;
    e.stun = 0.32;
    e.flash = 0.16;
    e.knockback = p.dir * (e.kind === 'boss' ? 190 : 340);
    e.state = 'recover';
    e.timer = e.recovery;
    game.events.push({ type: 'hit', x: e.x - p.dir * 40, y: p.y + 65 });
    if (e.hp <= 0) defeat(game, e);
  }
}

export function hurtPlayer(game, direction) {
  const p = game.player;
  if (p.invulnerable > 0 || game.phase !== 'combat') return;
  p.hp--;
  p.invulnerable = TUNING.invulnerability;
  p.x = Math.max(65, Math.min(WORLD.width - 65, p.x + direction * 32));
  game.events.push({ type: 'hurt', x: p.x, y: p.y + 70 });
  if (p.hp <= 0) {
    game.phase = 'over';
    game.events.push({ type: 'over' });
  }
}

function movePlayer(game, input, dt) {
  const p = game.player;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.attack = Math.max(0, p.attack - dt);
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  const direction = Number(!!input.right) - Number(!!input.left);
  const startX = p.x;
  if (direction) p.dir = direction;
  let stride = TUNING.speed * dt;
  if (direction && !p.y && !input.jump) {
    for (const e of game.enemies) {
      const gap = (e.x - p.x) * direction;
      if (e.dir === direction || gap < 0 || !guarding(e, p.x)) continue;
      // Only stop forward movement. Backing away and jumping remain possible.
      stride = Math.min(stride, Math.max(0, gap - TUNING.guardStop));
    }
  }
  p.x = Math.max(65, Math.min(WORLD.width - 65, p.x + direction * stride));
  p.moving = p.x !== startX;
  p.distance = p.y === 0 && p.moving ? p.distance + Math.abs(p.x - startX) : 0;
  if (input.jump && p.y === 0) {
    p.vy = TUNING.jump;
    game.events.push({ type: 'jump', x: p.x, y: 0 });
  }
  const airborne = p.y > 0;
  p.y += p.vy * dt;
  p.vy -= TUNING.gravity * dt;
  if (p.y <= 0) {
    if (airborne) p.landedAt = game.time;
    p.y = 0; p.vy = 0;
  }
  if (input.attack) peck(game);
}

// Space to the next pigeon on this side of the sparrow. A charge may pass
// through the flock, but the next row should not pile up on a resting bird.
function walkingRoom(game, e) {
  let room = Infinity;
  for (const other of game.enemies) {
    if (other === e || other.dead || (game.player.x - other.x) * e.dir < 0) continue;
    const ahead = (other.x - e.x) * e.dir;
    if (ahead < 0 || (ahead === 0 && other.id > e.id)) continue;
    const spacing = other === e.follow ? TUNING.trainSpacing : TUNING.flockSpacing * (e.scale + other.scale) / 2;
    room = Math.min(room, ahead - spacing);
  }
  return room;
}

function updateEnemy(game, e, dt) {
  e.flash = Math.max(0, e.flash - dt);
  if (e.dead) { e.dead -= dt; e.y += 260 * dt; e.x += e.dir * 130 * dt; return; }
  e.x += e.knockback * dt;
  e.knockback *= Math.exp(-8 * dt);
  e.x = Math.max(-90, Math.min(WORLD.width + 90, e.x));
  if (e.stun > 0) { e.stun -= dt; return; }
  const delta = game.player.x - e.x;
  if (e.state === 'walk') {
    e.dir = Math.sign(delta) || e.dir;
    // Keep the train in line until the leader attacks or the player jumps behind it.
    if (e.follow && (e.follow.hp <= 0 || e.follow.state !== 'walk' || e.follow.dir !== e.dir)) e.follow = null;
    if (e.decoy && Math.abs(delta) <= TUNING.feintRange) {
      e.decoy = false;
      e.state = 'feint'; e.timer = TUNING.feintDuration;
      return;
    }
    const reach = e.kind === 'heavy' ? TUNING.guardStop : 118 * e.scale;
    const room = walkingRoom(game, e);
    // At the arena edge, show the raised wing before starting the windup.
    const entering = e.kind === 'heavy' && (e.x < 0 || e.x > WORLD.width);
    if (entering || Math.abs(delta) > reach || room < -1) {
      const stride = Math.max(-e.speed * dt, Math.min(e.speed * dt, room));
      e.x += e.dir * stride;
      e.distance += stride;
    }
    else {
      // Only a close pincer synchronizes. Breaking out to one side splits the pair.
      if (e.pincer) {
        const partner = game.enemies.find(other => other !== e && other.pincer === e.pincer && !other.dead);
        if (partner?.state === 'walk' && !partner.stun) {
          const gap = (partner.x - game.player.x) * e.dir - reach;
          if (gap > 0 && gap <= TUNING.pincerWaitRange && walkingRoom(game, partner) >= gap) return;
        }
      }
      e.state = 'windup'; e.timer = e.windup;
    }
  } else if (e.state === 'feint') {
    e.x -= e.dir * TUNING.retreatSpeed * TUNING.walkMultiplier * dt;
    e.timer -= dt;
    if (e.timer <= 0) e.state = 'walk';
  } else if (e.state === 'windup') {
    e.timer -= dt;
    if (e.timer <= 0) { e.state = 'charge'; e.timer = e.kind === 'boss' ? 0.55 : 0.3; }
  } else if (e.state === 'charge') {
    e.x += e.dir * e.charge * dt;
    e.timer -= dt;
    const gap = (game.player.x - e.x) * e.dir;
    // The guarded lunge cannot hit a sparrow that has landed behind the wing.
    if ((e.kind !== 'heavy' || gap >= 0) && Math.abs(gap) < 67 * e.scale && game.player.y < 67 * e.scale) hurtPlayer(game, e.dir);
    if (e.timer <= 0) { e.state = 'recover'; e.timer = e.recovery; }
  } else {
    e.timer -= dt;
    if (e.timer <= 0) e.state = 'walk';
  }
}

function bowl(game) {
  const p = game.player;
  if (p.y <= 0 || game.phase !== 'combat') return;
  for (const left of game.enemies) {
    if (left.dead || left.stun > 0 || left.state !== 'charge' || left.dir !== 1) continue;
    for (const right of game.enemies) {
      if (right.dead || right.stun > 0 || right.state !== 'charge' || right.dir !== -1) continue;
      const gap = right.x - left.x;
      if (gap < 0 || gap > TUNING.bowlContact * (left.scale + right.scale) / 2) continue;
      if (p.y < 67 * Math.max(left.scale, right.scale) || p.x < left.x - 45 || p.x > right.x + 45) continue;
      for (const e of [left, right]) {
        e.state = 'dizzy'; e.timer = 0; e.stun = TUNING.bowlStun;
        e.knockback = -e.dir * TUNING.bowlRecoil;
      }
      const x = (left.x + right.x) / 2;
      game.events.push({ type: 'bowl', x, y: 92 });
      break;
    }
  }
}

function updateKite(game, dt) {
  const p = game.player;
  if (!game.kite) {
    game.kiteTimer -= dt;
    if (game.kiteTimer > 0) return;
    // Lock the shadow to the ground. Approach from inside the arena, even at the edges.
    game.kite = { x: p.x, dir: p.x < WORLD.width / 2 ? -1 : 1, age: 0, y: KITE.height, hit: false };
    game.events.push({ type: 'kite' });
    return;
  }
  const k = game.kite;
  k.age += dt;
  const diveTime = k.age - KITE.approach;
  if (diveTime < 0) return;
  if (diveTime < dt) game.events.push({ type: 'swoop' });
  if (diveTime <= KITE.dive) {
    // The renderer uses the same talon height as the collision check.
    const t = diveTime / KITE.dive;
    k.y = KITE.height - (KITE.height - KITE.clearance) * t * t * (3 - 2 * t);
    if (!k.hit && Math.abs(p.x - k.x) <= KITE.radius && k.y <= p.y + 84 && k.y >= p.y - 20) {
      k.hit = true;
      hurtPlayer(game, Math.sign(p.x - k.x) || k.dir);
    }
  } else if (diveTime >= KITE.dive + KITE.ascent) {
    game.kite = null;
    game.kiteTimer = Math.max(KITE.minDelay, KITE.repeatDelay - (game.wave - 1) * KITE.delayStep);
  }
}

function random(game) {
  game.seed = (Math.imul(game.seed, 1664525) + 1013904223) >>> 0;
  return game.seed / 2 ** 32;
}

function chooseFormation(game) {
  if (game.wave === 2) return game.spawned % 5n === 0n ? 'pincers' : 'feint';
  if (game.wave === 3 && game.spawned === 0n) return 'train';
  // The Baron is followed by a group of three.
  if (game.wave % 5 === 0 && game.spawned === 1n) return random(game) < 0.5 ? 'train' : 'feint';
  // Plan only the next group, even for enormous waves. Never leave a lone bird.
  const remaining = game.total - game.spawned;
  const possible = Object.keys(FORMATIONS).filter(name => {
    const rest = remaining - BigInt(FORMATIONS[name].length);
    return rest === 0n || rest >= 2n;
  });
  const fresh = possible.filter(name => name !== game.formation?.name);
  const choices = fresh.length ? fresh : possible;
  return choices[Math.floor(random(game) * choices.length)];
}

function spawnNext(game, dt) {
  game.spawnTimer -= dt;
  if (game.spawned >= game.total || game.spawnTimer > 0) return;
  const slots = TUNING.maxEnemies - game.enemies.filter(e => !e.dead).length;
  if (slots <= 0) return;
  if (game.wave === 1 || (game.wave % 5 === 0 && game.spawned === 0n)) {
    spawnEnemy(game, game.wave === 1 ? 'normal' : 'boss', game.spawned % 2n === 0n ? 1 : -1);
    game.spawned++;
    game.spawnTimer = game.wave === 1 ? TUNING.spawnInterval : TUNING.formationGap;
    return;
  }
  let group = game.formation;
  if (!group || group.index === FORMATIONS[group.name].length) {
    // Choose once, then wait for the whole group to fit.
    game.pendingFormation ??= chooseFormation(game);
    if (slots < FORMATIONS[game.pendingFormation].length) return;
    group = { name: game.pendingFormation, index: 0, side: random(game) < 0.5 ? -1 : 1 };
    game.formation = group;
    game.pendingFormation = null;
  }
  const birds = FORMATIONS[group.name];
  const member = birds[group.index++];
  const enemy = spawnEnemy(game, member.kind, member.opposite ? -group.side : group.side, member.speed);
  if (group.name === 'pincers') enemy.pincer = group;
  if (member.decoy) enemy.decoy = true;
  if (member.follow) enemy.follow = game.enemies.find(e => e.id === enemy.id - 1);
  game.spawned++;
  game.spawnTimer = birds[group.index]?.delay ?? TUNING.formationGap;
}

export function step(game, input, dt) {
  if (game.phase === 'over') return;
  game.time += dt;
  movePlayer(game, input, dt);
  if (game.phase === 'break') {
    for (const e of game.enemies) if (e.dead) updateEnemy(game, e, dt);
    game.enemies = game.enemies.filter(e => e.hp > 0 || e.dead > 0);
    game.breakLeft -= dt;
    if (game.breakLeft <= 0) { game.phase = 'combat'; game.events.push({ type: 'wave' }); }
    return;
  }
  spawnNext(game, dt);
  for (const e of game.enemies) {
    if (game.phase === 'over') break;
    updateEnemy(game, e, dt);
  }
  bowl(game);
  // A knocked-back pigeon briefly disrupts the next one, without multiplying damage.
  for (const e of game.enemies) {
    if (e.dead || Math.abs(e.knockback) < 130) continue;
    for (const other of game.enemies) {
      if (other === e || other.dead || other.stun > 0) continue;
      if (Math.abs(e.x - other.x) < 58 && (other.x - e.x) * e.knockback > 0) {
        other.stun = 0.22; other.knockback = e.knockback * 0.45;
      }
    }
  }
  game.enemies = game.enemies.filter(e => e.hp > 0 || e.dead > 0);
  for (const e of game.enemies) {
    if (e.kind !== 'heavy') continue;
    e.block = Math.max(0, e.block - dt);
    const lift = (guarding(e, game.player.x) ? 1 : -1) * dt / TUNING.guardLift;
    e.wing = Math.max(0, Math.min(1, e.wing + lift));
  }
  if (game.phase === 'combat' && game.defeated === game.total) {
    game.completed = game.wave;
    game.wave++;
    [game.previous, game.total] = [game.total, game.previous + game.total];
    game.spawned = 0n; game.defeated = 0n;
    game.formation = null;
    game.pendingFormation = null;
    game.kite = null;
    game.kiteTimer = KITE.nextWaveDelay;
    game.phase = 'break'; game.breakLeft = TUNING.rest; game.spawnTimer = 0.2;
    game.events.push({ type: 'clear', wave: game.completed });
  } else if (game.phase === 'combat') updateKite(game, dt);
}

export function parseRecord(raw) {
  try {
    const record = JSON.parse(raw);
    if (record?.version !== 1 || !Number.isSafeInteger(record.wave) || record.wave < 0 || typeof record.kills !== 'string' || !/^\d{1,1000}$/.test(record.kills)) return { wave: 0, kills: 0n };
    return { wave: record.wave, kills: BigInt(record.kills) };
  } catch { return { wave: 0, kills: 0n }; }
}

export function bestRecord(record, game) {
  return game.completed > record.wave || (game.completed === record.wave && game.kills > record.kills)
    ? { wave: game.completed, kills: game.kills } : record;
}
