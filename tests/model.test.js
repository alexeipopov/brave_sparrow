import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, spawnEnemy, peck, step, waveCount, hurtPlayer, parseRecord, bestRecord } from '../src/model.js';
import { KITE } from '../src/config.js';

test('waves use doubled Fibonacci counts, beyond Number precision', () => {
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => waveCount(i + 1)), [6n, 10n, 16n, 26n, 42n, 68n, 110n, 178n]);
  assert.equal(createGame().total, waveCount(1));
  assert.equal(waveCount(100), waveCount(99) + waveCount(98));
  assert.ok(waveCount(100) > BigInt(Number.MAX_SAFE_INTEGER));
  assert.throws(() => waveCount(0), RangeError);
});

test('pecks respect facing, height, cooldown and count a defeated enemy once', () => {
  const game = createGame(); game.phase = 'combat';
  const front = spawnEnemy(game, 'normal'); front.x = game.player.x + 110;
  const behind = spawnEnemy(game, 'normal'); behind.x = game.player.x - 110;
  peck(game); peck(game);
  assert.equal(front.hp, 1); assert.equal(behind.hp, 2);
  game.player.cooldown = 0; game.player.y = 200; peck(game);
  assert.equal(front.hp, 1);
  game.player.cooldown = 0; game.player.y = 0; peck(game);
  assert.equal(game.kills, 1n);
  game.player.cooldown = 0; peck(game);
  assert.equal(game.kills, 1n);
});

test('three hearts and invulnerability prevent one attack causing repeated damage', () => {
  const game = createGame(); game.phase = 'combat';
  hurtPlayer(game, 1); hurtPlayer(game, 1);
  assert.equal(game.player.hp, 2);
  game.player.invulnerable = 0; hurtPlayer(game, 1);
  game.player.invulnerable = 0; hurtPlayer(game, 1);
  assert.equal(game.phase, 'over');
});

test('a jump leaves the ground and returns, player stays inside arena', () => {
  const game = createGame();
  step(game, { jump: true }, 1 / 60);
  assert.ok(game.player.y > 0);
  for (let i = 0; i < 90; i++) step(game, { right: true }, 1 / 60);
  assert.equal(game.player.y, 0);
  assert.ok(game.player.x <= 1215);
});

test('up to eight pigeons fit simultaneously and a full group waits for space', () => {
  const game = combat(3, 1);
  game.player.invulnerable = 60;
  for (let i = 0; i < 1800; i++) { step(game, {}, 1 / 60); game.events.length = 0; }
  assert.equal(game.enemies.filter(e => !e.dead).length, 8);
  assert.equal(game.total, waveCount(3));
  assert.equal(game.spawned, 8n);
  assert.ok(game.pendingFormation === null);
  game.enemies.pop();
  step(game, {}, 1 / 60);
  assert.ok(game.pendingFormation);
  assert.equal(game.spawned, 8n);
});

test('a completed wave advances once, including past wave five', () => {
  const game = combat(5, 1);
  game.spawned = 42n; game.defeated = 42n;
  step(game, {}, 1 / 60);
  assert.equal(game.completed, 5); assert.equal(game.wave, 6); assert.equal(game.total, 68n);
  assert.equal(game.phase, 'break'); assert.equal(game.defeated, 0n);
  step(game, {}, 1 / 60); assert.equal(game.wave, 6);
});

function combat(wave, seed) {
  const game = createGame(seed);
  Object.assign(game, { phase: 'combat', wave, previous: waveCount(wave - 1), total: waveCount(wave), kiteTimer: KITE.nextWaveDelay });
  return game;
}

test('a feint retreats once without damage and brings reinforcements from behind', () => {
  const game = combat(2, 1);
  for (let i = 0; i < 60; i++) step(game, {}, 1 / 60);
  assert.equal(game.formation.name, 'pincers');
  assert.equal(game.enemies[0].dir, -game.enemies[1].dir);
  game.enemies = []; game.defeated = 2n;
  for (let i = 0; i < 600 && game.enemies[0]?.state !== 'feint'; i++) step(game, {}, 1 / 60);
  const [decoy, quick, last] = game.enemies;
  assert.equal(decoy.state, 'feint');
  assert.equal(quick.dir, -decoy.dir);
  assert.equal(last.dir, -decoy.dir);
  const x = decoy.x;
  for (let i = 0; i < 36; i++) step(game, {}, 1 / 60);
  assert.ok((x - decoy.x) * decoy.dir > 0);
  assert.equal(decoy.state, 'walk');
  assert.equal(game.player.hp, 3);
});

test('a timed jump through a real pincer bowls both birds once without free damage', () => {
  for (const seed of [1, 1000]) {
    const game = combat(2, seed);
    for (let i = 0; i < 500 && !game.enemies.some(e => e.state === 'windup' && e.timer < 0.35); i++) {
      step(game, {}, 1 / 60);
    }
    step(game, { jump: true }, 1 / 60);
    for (let i = 0; i < 40; i++) step(game, {}, 1 / 60);
    assert.equal(game.events.filter(e => e.type === 'bowl').length, 1);
    const pair = game.enemies.filter(e => e.pincer);
    assert.equal(pair.length, 2);
    assert.ok(pair.every(e => e.stun > 1 && e.knockback * e.dir < 0 && e.hp === 2));
    assert.equal(game.player.hp, 3);
    assert.equal(game.kills, 0n);
    for (let i = 0; i < 95; i++) step(game, {}, 1 / 60);
    assert.ok(pair.every(e => e.stun <= 0 && e.state !== 'dizzy'));
    assert.equal(game.events.filter(e => e.type === 'bowl').length, 1);
  }
});

test('a grounded sparrow is hit, and parallel charges cannot bowl', () => {
  const game = combat(2, 1);
  for (let i = 0; i < 360; i++) step(game, {}, 1 / 60);
  assert.equal(game.player.hp, 2);
  assert.ok(!game.events.some(e => e.type === 'bowl'));
  game.player.y = 105;
  for (const e of game.enemies) Object.assign(e, {state: 'charge', timer: 0.2, dir: 1, x: game.player.x});
  step(game, {}, 1 / 60);
  assert.ok(!game.events.some(e => e.type === 'bowl'));
});

test('two quick pigeons stay behind the train leader from either side', () => {
  for (const seed of [1, 1000]) {
    const game = combat(3, seed);
    for (let i = 0; i < 300; i++) step(game, {}, 1 / 60);
    const [leader, first, last] = game.enemies;
    assert.deepEqual(game.enemies.map(e => e.kind), ['heavy', 'quick', 'quick']);
    assert.ok((leader.x - first.x) * leader.dir > 120);
    assert.ok((first.x - last.x) * leader.dir > 120);
  }
});

test('the raised wing stops a frontal rush without cancelling the heavy pigeon’s lunge', () => {
  for (const seed of [1, 1000]) {
    const game = combat(3, seed);
    for (let i = 0; i < 50; i++) step(game, {}, 1 / 60);
    const heavy = game.enemies[0];
    const rush = { left: heavy.dir > 0, right: heavy.dir < 0, attack: true };
    for (let i = 0; i < 200 && game.player.hp === 3; i++) step(game, rush, 1 / 60);
    assert.ok(game.events.filter(e => e.type === 'block').length >= 2);
    assert.equal(heavy.hp, 4);
    assert.equal(heavy.stun, 0);
    assert.equal(heavy.state, 'charge');
    assert.equal(game.player.hp, 2);
    assert.ok((game.player.x - heavy.x) * heavy.dir > 0);
  }
});

test('jumping through the guard allows a back peck during the same windup', () => {
  for (const side of [-1, 1]) {
    const game = createGame();
    game.phase = 'combat'; game.spawnTimer = 60;
    const heavy = spawnEnemy(game, 'heavy', side);
    heavy.x = game.player.x + side * 150;
    const forward = { left: side < 0, right: side > 0 };
    for (let i = 0; i < 10; i++) step(game, forward, 1 / 60);
    for (let i = 0; i < 40; i++) step(game, { ...forward, jump: i === 0 }, 1 / 60);
    assert.equal(heavy.state, 'windup');
    assert.ok((game.player.x - heavy.x) * side > 0);
    step(game, { left: side > 0, right: side < 0, attack: true }, 1 / 60);
    assert.equal(heavy.hp, 3);
    assert.equal(heavy.state, 'recover');
    assert.equal(game.player.hp, 3);
  }
});

test('stepping back baits a miss and opens the front of the heavy pigeon', () => {
  const game = createGame();
  game.phase = 'combat'; game.spawnTimer = 60;
  const heavy = spawnEnemy(game, 'heavy');
  heavy.x = game.player.x + 150;
  step(game, { attack: true }, 1 / 60);
  assert.equal(heavy.hp, 4);
  for (let i = 0; i < 80; i++) step(game, { left: i < 14 }, 1 / 60);
  assert.equal(game.player.hp, 3);
  assert.equal(heavy.state, 'recover');
  step(game, { right: true, attack: true }, 1 / 60);
  assert.equal(heavy.hp, 3);
  assert.equal(game.events.filter(e => e.type === 'hit').length, 1);
});

test('seeded groups fit each wave exactly, including the Baron every fifth wave', () => {
  function run(seed) {
    const entries = [];
    for (let wave = 2; wave <= 10; wave++) {
      const game = combat(wave, seed);
      let bosses = 0;
      while (game.spawned < game.total) {
        game.spawnTimer = 0;
        step(game, {}, 1 / 60);
        const bird = game.enemies.pop();
        if (bird.kind === 'boss') bosses++;
        entries.push([bird.kind, bird.dir]);
        game.defeated++;
      }
      assert.equal(bosses, wave % 5 === 0 ? 1 : 0);
      assert.equal(game.defeated, waveCount(wave));
      step(game, {}, 1 / 60);
      assert.equal(game.formation, null);
      assert.equal(game.wave, wave + 1);
    }
    return entries;
  }
  assert.deepEqual(run(1), run(1));
  assert.notDeepEqual(run(1), run(1000));
});

test('record parsing tolerates corrupt saves and ranks completed waves first', () => {
  for (const raw of [null, '{', '{}', '{"version":1,"wave":-1,"kills":"0"}']) assert.deepEqual(parseRecord(raw), { wave: 0, kills: 0n });
  assert.deepEqual(parseRecord('{"version":1,"wave":3,"kills":"16"}'), { wave: 3, kills: 16n });
  const record = { wave: 3, kills: 16n };
  assert.equal(bestRecord(record, { completed: 2, kills: 999n }), record);
  assert.deepEqual(bestRecord(record, { completed: 3, kills: 17n }), { wave: 3, kills: 17n });
});

test('the final defeated pigeon flies away during the wave break', () => {
  const game = createGame(); game.phase = 'combat'; game.spawned = game.total; game.defeated = game.total - 1n;
  game.kiteTimer = 0;
  step(game, {}, 1 / 60);
  assert.ok(game.kite);
  const e = spawnEnemy(game, 'quick'); e.x = game.player.x + 100;
  step(game, { attack: true }, 1 / 60);
  assert.equal(game.phase, 'break');
  assert.equal(game.kite, null);
  assert.equal(game.total, 10n);
  for (let i = 0; i < 60; i++) step(game, {}, 1 / 60);
  assert.equal(game.enemies.length, 0);
  assert.equal(game.phase, 'break');
});

test('the first kite locks a spot, leaving time to dodge in either direction, even at the edges', () => {
  for (const [x, direction] of [[65, 'right'], [1215, 'left'], [640, 'left'], [640, 'right']]) {
    const game = createGame();
    game.player.x = x;
    game.spawnTimer = 60;
    for (let i = 0; i < 360 && !game.kite; i++) step(game, {}, 1 / 60);
    assert.equal(game.kite.x, x);
    for (let i = 0; i < 60; i++) step(game, { [direction]: i >= 36 }, 1 / 60);
    assert.equal(game.kite.x, x);
    for (let i = 0; i < 90; i++) step(game, {}, 1 / 60);
    assert.equal(game.kite, null);
    assert.equal(game.player.hp, 3);
    assert.equal(game.kills, 0n);
    assert.equal(game.spawned, 0n);
    assert.equal(game.events.filter(e => e.type === 'swoop').length, 1);
  }
});

test('a dive hits once on the ground or in a jump and respects invulnerability', () => {
  for (const action of ['stand', 'jump', 'invulnerable']) {
    const game = createGame();
    game.phase = 'combat'; game.kiteTimer = 0; game.spawnTimer = 60;
    if (action === 'invulnerable') game.player.invulnerable = 1.5;
    for (let i = 0; i < 150; i++) step(game, { jump: action === 'jump' && i === 36, attack: true }, 1 / 60);
    const hits = game.events.filter(e => e.type === 'hurt');
    assert.equal(hits.length, action === 'invulnerable' ? 0 : 1);
    if (action === 'jump') assert.ok(hits[0].y > 140);
    assert.equal(game.player.hp, 3 - hits.length);
    for (let i = 0; i < 400; i++) step(game, {}, 1 / 60);
    assert.equal(game.events.filter(e => e.type === 'kite').length, 2);
  }
});
