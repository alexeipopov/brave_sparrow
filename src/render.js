import { TUNING, WORLD } from './config.js';
import { rigBirds } from './birds.js';
import { drawKite, kiteShadow } from './kite.js';

export async function loadArt() {
  const art = {};
  await Promise.all(['park', 'sparrow', 'pigeon'].map(async name => {
    const image = new Image();
    image.src = new URL(`../assets/${name}.png`, import.meta.url).href;
    await image.decode();
    art[name] = image;
  }));
  return art;
}

// The upright wing projects 62 world units beyond the breast. Make room
// for it in the drawn row, releasing the stance as the sparrow jumps past.
function guardStance(enemy, game) {
  let offset = 0;
  for (const guard of game.enemies) {
    if (!guard.wing || guard.dir !== enemy.dir) continue;
    const behind = (guard.x - enemy.x) * guard.dir;
    if (behind < 0 || (guard !== enemy && (enemy.state !== 'walk' || enemy.dead || enemy.stun))) continue;
    const gap = (game.player.x - guard.x) * guard.dir;
    const approach = guard.state === 'walk'
      ? (TUNING.guardRange - gap) / (TUNING.guardRange - TUNING.guardStop) : 1;
    const brace = Math.min(guard.wing, approach, gap / TUNING.guardStop);
    // Let trailing birds take up the extra space progressively.
    const slack = Math.max(0, behind - TUNING.flockSpacing) * 0.25;
    offset = Math.max(offset, 62 * brace - slack);
  }
  if (!offset) return enemy;
  return { ...enemy, x: enemy.x - enemy.dir * offset, distance: Math.max(0, enemy.distance - offset) };
}

export class Renderer {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.art = art;
    this.birds = rigBirds(art);
    this.particles = [];
    this.shake = 0;
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
  }
  resize() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.canvas.clientWidth * scale);
    this.canvas.height = Math.round(this.canvas.clientHeight * scale);
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    this.viewWidth = Math.max(760, Math.min(1, aspect) * WORLD.width);
  }
  effects(events) {
    for (const event of events) {
      if (!['hit', 'defeat', 'hurt', 'jump', 'bowl', 'block'].includes(event.type)) continue;
      if (event.type === 'hurt') this.shake = 0.18;
      const count = this.reducedMotion ? 3 : event.type === 'bowl' ? 16 : event.type === 'defeat' ? 12 : 7;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: event.x, y: WORLD.ground - event.y, vx: (Math.random() - 0.5) * 250,
          vy: -70 - Math.random() * 200, life: 0.65, max: 0.65,
          angle: Math.random() * Math.PI, type: event.type,
        });
      }
    }
    if (this.particles.length > 100) this.particles.splice(0, this.particles.length - 100);
  }
  shadow(x, y, width) {
    const c = this.ctx;
    c.fillStyle = `rgba(39,40,21,${Math.max(0.04, 0.23 - y / 800)})`;
    c.beginPath(); c.ellipse(x, WORLD.ground - 2, width / 2, 8, 0, 0, Math.PI * 2); c.fill();
  }
  dizzyStars(e, time) {
    const c = this.ctx;
    c.save();
    c.translate(e.x, WORLD.ground - 154 * e.scale);
    c.fillStyle = '#ffdb55'; c.strokeStyle = '#723910'; c.lineWidth = 3;
    c.font = 'bold 25px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI * 2 / 3 + (this.reducedMotion ? 0 : time * 6);
      const x = 33 * Math.cos(angle), y = 10 * Math.sin(angle);
      c.strokeText('★', x, y);
      c.fillText('★', x, y);
    }
    c.restore();
  }
  edgeCount(count, side, left) {
    if (!count) return;
    const c = this.ctx;
    const x = left + (side < 0 ? 56 : this.viewWidth - 56);
    const y = WORLD.ground - 305;
    c.save();
    c.translate(x, y);
    c.fillStyle = '#174e48ef'; c.strokeStyle = '#ffdf95'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(-41, -26, 82, 52, 26); c.fill(); c.stroke();
    c.fillStyle = '#fff0ce'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center';
    c.fillText(count, -side * 10, 12);
    c.lineWidth = 6; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(side * 16, -11); c.lineTo(side * 27, 0); c.lineTo(side * 16, 11); c.stroke();
    c.restore();
  }
  draw(game, dt, menu = false) {
    const c = this.ctx;
    const { width, height } = this.canvas;
    const portrait = height >= width;
    const parkScale = height / WORLD.height;
    const scale = width / this.viewWidth;
    // Keep the entire arena in landscape. A narrower camera leaves room to see
    // an attack even when the sparrow is backed up against the edge.
    const travel = (WORLD.width - this.viewWidth) / 2;
    const limit = travel + Math.min(56, travel);
    const offset = menu ? 0 : Math.max(-limit, Math.min(limit, game.player.x - WORLD.width / 2));
    const left = travel + offset;
    const parkShift = (portrait ? 200 * parkScale : 0) + offset * scale;
    const crop = (WORLD.width * parkScale - width) / 2;
    c.save();
    c.clearRect(0, 0, width, height);
    c.setTransform(parkScale, 0, 0, parkScale, -crop - Math.min(crop, parkShift), 0);
    this.shake = Math.max(0, this.shake - dt);
    const shake = this.reducedMotion ? 0 : Math.sin(game.time * 95) * this.shake * 18;
    c.translate(shake, 0);
    c.drawImage(this.art.park, 0, 0, WORLD.width, WORLD.height);
    // Small light ripples animate the painted pond without moving its shoreline.
    c.strokeStyle = 'rgba(255,248,211,0.23)'; c.lineWidth = 1.3;
    for (let i = 0; i < 14; i++) {
      const x = 355 + (i * 67) % 830;
      const y = 337 + (i * 31) % 76;
      c.beginPath(); c.ellipse(x + Math.sin(game.time + i) * 3, y, 8 + Math.sin(game.time * 1.4 + i) * 4, 1.1, 0, 0, Math.PI * 2); c.stroke();
    }
    if (menu) {
      const size = Math.min(parkScale, width * (portrait ? 0.75 : 0.35) / 326);
      c.setTransform(size, 0, 0, size, width * (portrait ? 0.5 : 0.735), (parkScale - size) * WORLD.ground);
      this.shadow(0, 0, 200);
      this.birds.sparrow(c, game.player, game.time, this.reducedMotion, true);
    } else {
      c.setTransform(scale, 0, 0, scale, (shake - left) * scale, (parkScale - scale) * WORLD.ground);
      if (game.kite) kiteShadow(c, game.kite);
      let before = 0, after = 0;
      for (const enemy of game.enemies) {
        const e = guardStance(enemy, game);
        if (!e.dead && e.x < left) before++;
        if (!e.dead && e.x > left + this.viewWidth) after++;
        if (e.x < left - 175 || e.x > left + this.viewWidth + 175) continue;
        if (!e.dead) this.shadow(e.x, 0, 86 * e.scale);
        c.save();
        if (e.dead) c.globalAlpha = Math.max(0, e.dead / 0.8);
        if (e.flash > 0) c.filter = 'brightness(1.7)';
        else if (e.kind === 'quick') c.filter = 'hue-rotate(20deg) saturate(1.1)';
        else if (e.kind === 'boss') c.filter = 'saturate(1.3) brightness(.85)';
        const hop = this.birds.pigeon(c, e, this.reducedMotion);
        c.restore();
        if ((e.state === 'windup' || e.state === 'feint') && !e.dead && e.stun <= 0) {
          const mark = e.state === 'feint' ? '?' : '!';
          const x = Math.max(left + 18, Math.min(left + this.viewWidth - 18, e.x));
          const y = WORLD.ground - 150 * e.scale - hop;
          c.fillStyle = mark === '?' ? '#aef8ff' : '#ffe5a0';
          c.strokeStyle = mark === '?' ? '#174449' : '#773822'; c.lineWidth = 6;
          c.font = '900 42px Trebuchet MS, sans-serif'; c.textAlign = 'center';
          c.strokeText(mark, x, y);
          c.fillText(mark, x, y);
        }
        if (e.hp < e.maxHp && !e.dead) {
          const y = WORLD.ground - 138 * e.scale;
          c.fillStyle = '#234b49'; c.fillRect(e.x - 22, y, 44, 5);
          c.fillStyle = '#f5c76b'; c.fillRect(e.x - 22, y, 44 * e.hp / e.maxHp, 5);
        }
        if (e.state === 'dizzy' && !e.dead) this.dizzyStars(e, game.time);
      }
      const p = game.player;
      this.shadow(p.x, p.y, 93);
      if (game.kite) drawKite(c, game.kite, WORLD.ground * parkScale / scale + 100, this.reducedMotion);
      c.save();
      if (p.invulnerable > 0 && Math.floor(game.time * 14) % 2 === 0) c.globalAlpha = 0.45;
      this.birds.sparrow(c, p, game.time, this.reducedMotion, false);
      c.restore();
      if (p.attack > 0) {
        c.strokeStyle = `rgba(255,243,185,${p.attack / 0.18})`; c.lineWidth = 5;
        c.beginPath(); c.ellipse(p.x + p.dir * 91, WORLD.ground - p.y - 67, 22, 13, -0.4 * p.dir, -1.2, 1.2); c.stroke();
      }
      if (this.viewWidth < WORLD.width) {
        this.edgeCount(before, -1, left);
        this.edgeCount(after, 1, left);
      }
    }
    for (const p of this.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 360 * dt; p.angle += dt * 5;
      c.save(); c.translate(p.x, p.y); c.rotate(p.angle); c.globalAlpha = Math.max(0, p.life / p.max);
      c.fillStyle = p.type === 'hurt' ? '#f47b64' : p.type === 'defeat' ? '#d5d9de' : p.type === 'block' ? '#aef8ff' : '#fff0ad';
      c.beginPath(); c.ellipse(0, 0, p.type === 'defeat' ? 8 : 5, 2.3, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
    this.particles = this.particles.filter(p => p.life > 0);
    c.restore();
  }
}
