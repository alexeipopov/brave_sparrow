import { loadArt } from '../src/render.js';
import { studies } from './wing-poses.js';

const art = await loadArt();
const draw = studies(art);
const far = new URLSearchParams(location.search).has('far');
const names = far
  ? ['Сейчас в игре', 'Вертикаль', 'Полукруг', 'Перья вниз', 'Высокий блок']
  : ['Сейчас в игре', 'Боком', 'Высокое крыло', 'Навстречу', 'Два крыла'];
const $ = id => document.getElementById(id);
if (far) {
  $('other').textContent = '№ 1–4';
  $('other').href = './wings.html';
}
const grid = $('grid');
let focus = null, combat = false, rate = 1, t = 1.05;
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches;

function paint(c, index) {
  const { width: w, height: h } = c.canvas;
  const label = Math.min(h * .165, w * .206);
  const scene = h - label;
  c.save();
  c.beginPath();
  c.rect(0, 0, w, scene);
  c.clip();
  if (combat) {
    const sw = art.park.width * .385;
    const sh = sw * scene / w;
    c.drawImage(art.park, art.park.width * .44, art.park.height * .738 - sh * .81,
      sw, sh, 0, 0, w, scene);
  } else {
    const sky = c.createLinearGradient(0, 0, w * .24, scene);
    sky.addColorStop(0, '#9fd4cf');
    sky.addColorStop(1, '#e8f4dc');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, scene);
    c.fillStyle = '#eacd9e';
    c.fillRect(0, scene * .86, w, scene * .14);
    c.fillStyle = '#f9e3bc';
    c.fillRect(0, scene * .875, w, scene * .125);
  }
  const number = far && index ? index + 4 : index;
  const wide = far || index === 0;
  const scale = combat ? Math.min(w / (wide ? 525 : 465), scene / 252)
    : Math.min(w / (wide ? 313 : 263), scene / (wide ? 212 : 226));
  const center = wide ? (combat ? 141 : 39) : (combat ? 111 : 12);
  c.translate(w * .5 - scale * center, scene * (combat ? .81 : .87));
  c.scale(scale, scale);
  draw(c, number, t, combat);
  c.restore();

  c.fillStyle = '#fff4da';
  c.fillRect(0, scene - .5, w, label + 1);
  c.translate(w / 2, h - label / 2);
  c.fillStyle = '#143e3a';
  c.font = 'bold ' + label * .45 + 'px Arial, sans-serif';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText(names[index], index ? label * .45 : 0, 0);
  if (index) {
    const x = -c.measureText(names[index]).width / 2 - label * .13;
    c.beginPath();
    c.arc(x, 0, label * .34, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffe5a0';
    c.fillText(number, x, 0);
  }
  c.resetTransform();
}

const cards = names.map((_, i) => {
  const button = document.createElement('button');
  const canvas = document.createElement('canvas');
  button.append(canvas);
  button.onclick = () => select(focus === i ? null : i);
  grid.append(button);
  return { button, c: canvas.getContext('2d', { alpha: false }) };
});

function redraw() {
  $('time').value = Math.round(t * 1000);
  cards.forEach(({button, c}, i) => { if (!button.hidden) paint(c, i); });
}
function resize() {
  const density = Math.min(Math.max(1.5, devicePixelRatio), 2.5);
  for (const {button, c} of cards) {
    if (button.hidden) continue;
    c.canvas.width = Math.round(button.clientWidth * density);
    c.canvas.height = Math.round(button.clientHeight * density);
  }
  redraw();
}
function select(index) {
  focus = index;
  grid.classList.toggle('single', focus !== null);
  grid.classList.toggle('combat', combat);
  $('current').setAttribute('aria-pressed', focus === 0);
  $('solo').setAttribute('aria-pressed', !combat);
  $('combat').setAttribute('aria-pressed', combat);
  $('all').hidden = focus === null;
  cards.forEach(({button}, i) => {
    button.hidden = focus === null ? i === 0 : i !== focus;
    button.setAttribute('aria-label', names[i] + (focus === null ? ', увеличить' : ', показать все варианты'));
    button.title = focus === null ? 'Увеличить' : 'Все варианты';
  });
  resize();
}

let last, request;
function frame(now) {
  t = (t + Math.min(.1, (now - last) / 1000) * rate) % 3;
  redraw();
  last = now;
  request = requestAnimationFrame(frame);
}
function play(on) {
  running = on;
  cancelAnimationFrame(request);
  if (on) {
    last = performance.now();
    request = requestAnimationFrame(frame);
  }
  $('play').textContent = running ? 'Пауза' : 'Смотреть';
}
$('current').onclick = () => select(focus === 0 ? null : 0);
$('all').onclick = () => select(null);
$('solo').onclick = () => { combat = false; select(focus); };
$('combat').onclick = () => { combat = true; select(focus); };
$('play').onclick = () => play(!running);
$('rate').onclick = () => {
  rate = rate === 1 ? .5 : 1;
  $('rate').textContent = rate === 1 ? '1×' : '0,5×';
  $('rate').setAttribute('aria-pressed', rate === .5);
};
$('hold').onclick = () => { play(false); t = 1.05; redraw(); };
$('time').oninput = e => { play(false); t = e.target.valueAsNumber / 1000; redraw(); };
addEventListener('keydown', e => { if (e.key === 'Escape') select(null); });
new ResizeObserver(resize).observe(grid);
select(null);
play(running);
