import { TUNING, WORLD } from './config.js';

const cycle = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1, x));
const ease = t => t * t * (3 - 2 * t);

// Joint and outline coordinates are in the original paintings. Cache the
// individual parts once, so a moving bird needs no per-frame clipping.
function part(image, x, y, w, h, outline) {
  const layer = document.createElement('canvas');
  layer.width = Math.ceil(w / 2); layer.height = Math.ceil(h / 2);
  const c = layer.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.scale(layer.width / w, layer.height / h);
  c.translate(-x, -y);
  if (outline) c.clip(new Path2D(outline));
  c.drawImage(image, 0, 0);
  return ctx => ctx.drawImage(layer, x, y, w, h);
}

function pivot(c, x, y, angle) {
  c.translate(x, y); c.rotate(angle); c.translate(-x, -y);
}

// Join the feathered thigh to the ankle. The rear-facing hock flexes as
// the foot lifts. The toes rotate about the ankle independently.
function leg(c, toes, hipX, hipY, x, y, angle, far) {
  const hockX = (hipX + x) / 2 - 23;
  const hockY = hipY + (y - hipY) * 0.41;
  c.beginPath(); c.moveTo(hipX, hipY);
  c.quadraticCurveTo(hockX, hockY, x, y + 7);
  c.lineCap = 'round';
  c.lineWidth = 46; c.strokeStyle = '#281712'; c.stroke();
  c.lineWidth = 29; c.strokeStyle = far ? '#b65330' : '#dc6941'; c.stroke();
  c.save();
  c.translate(x, y); c.rotate(angle);
  toes(c);
  c.restore();
}

function pigeonLeg(c, toes, phase, walking, far, bob, tuck) {
  // During stance the foot moves back exactly as far as the body moves forward.
  const swing = clamp(phase * 2 - 1);
  const step = walking ? 190 * (0.5 - 2 * phase + 2 * ease(swing)) : 0;
  const lift = walking ? Math.sin(Math.PI * swing) : 0;
  const x = 777 + step + (far ? -1 : 1) * (walking ? 22 : 126) - tuck * 65;
  const y = 880 - (far ? 14 : 0) - lift * 67 - tuck * 60;
  leg(c, toes, far ? 694 : 872, 758 + bob, x, y, 0.4 * Math.sin(cycle * swing) + tuck * 0.55, far);
}

// Separate the near wing at its painted outline. The tail and flank underneath
// stay on the torso as the shoulder rolls forward and the primaries lift.
function makeWingGuard(image) {
  const edge = 'M338 670Q339 660 381 646L488 617Q534 596 568 578L644 511Q762 407 807 404Q849 394 876 416Q956 436 960 512Q952 592 870 645Q769 727 631 726Q479 730 365 694Q337 685 338 670Z';
  const wing = part(image, 330, 392, 641, 347, edge);
  const primary = part(image, 330, 485, 372, 244,
    'M340 671Q343 657 478 623L562 582L684 495L690 686Q600 728 385 700Q334 686 340 671Z');
  const plumage = part(image, 670, 432, 256, 200,
    'M683 521Q735 453 811 438Q872 432 919 500Q939 556 878 581Q858 603 817 591Q756 650 725 600Q671 607 683 521Z');
  const leadingEdge = new Path2D('M807 404Q849 394 876 416Q956 436 960 512Q952 592 870 645Q769 727 631 726');
  const glint = new Path2D('M717 691Q904 622 930 507Q939 668 717 691Z');
  const tail = new Path2D('M316 750Q362 719 456 680L613 600L745 662Q594 738 389 768Q295 784 316 750Z');
  const shaft = new Path2D('M327 752Q525 699 599 651Q553 705 327 752M360 789L564 720Q535 754 360 789');
  const flank = new Path2D('M501 656Q532 567 610 509Q722 419 817 392Q893 395 964 463Q1002 579 919 680Q849 755 712 768Q549 766 501 656Z');
  const back = new Path2D('M546 718Q477 682 518 615Q550 542 650 476Q751 410 818 392');
  const down = new Path2D('M534 625Q552 608 599 569L570 620Q602 605 659 550Q622 625 551 640L576 613M612 670Q646 664 709 609Q686 666 612 670M599 724Q650 728 711 687Q675 735 599 724M748 686Q806 654 840 592Q811 685 748 686M765 729Q811 716 890 649Q852 713 765 729');
  return (c, e, lift, reduced) => {
    c.save();
    c.lineJoin = 'round';
    c.lineWidth = 10; c.strokeStyle = '#13141c';
    c.fillStyle = '#454b61'; c.fill(tail); c.stroke(tail);
    c.fillStyle = '#22283e'; c.fill(shaft);
    const side = c.createLinearGradient(755, 408, 697, 762);
    side.addColorStop(0, '#989bad'); side.addColorStop(0.5, '#787d90'); side.addColorStop(1, '#52586c');
    c.fillStyle = side; c.fill(flank); c.stroke(back);
    c.save();
    c.clip(flank);
    c.globalAlpha *= 0.21;
    c.translate(-72, 81);
    plumage(c);
    c.translate(-72, -84);
    plumage(c);
    c.restore();
    c.fillStyle = '#474a6144'; c.fill(down);
    const flash = e.block / TUNING.blockFlash;
    const recoil = reduced ? 0 : flash;
    c.translate(826 + lift * 235 - recoil * 38, 536 - lift * 14);
    c.rotate(lift * 1.44 - 0.11 * recoil);
    c.scale(1, 1 + lift * 0.27);
    c.translate(-826, -536);
    for (const spread of [-0.41, -0.26, -0.13, 0.17, 0.31]) {
      c.save();
      pivot(c, 685, 547, spread * lift);
      primary(c);
      c.restore();
    }
    wing(c);
    c.lineWidth = 9; c.strokeStyle = '#15141c'; c.stroke(leadingEdge);
    if (flash > 0) {
      c.globalAlpha *= flash;
      c.fillStyle = '#faffff'; c.fill(glint);
      c.lineWidth = 14; c.strokeStyle = '#b7f5ff'; c.stroke(leadingEdge);
    }
    c.restore();
  };
}

function makePigeon(image) {
  const wingGuard = makeWingGuard(image);
  const chest = 'H815L848 369Q889 414 961 407Q1003 446 1065 431L1129 448L1160 468V838H922L904 820Q880 842 822 824L804 795H722L671 824L650 822L632 824L613 815H300Z';
  const body = part(image, 300, 335, 860, 502, 'M300 335' + chest);
  const torso = part(image, 300, 335, 860, 502, 'M300 744L475 676L562 635L744 465L800 335' + chest);
  const head = part(image, 849, 112, 400, 279,
    'M849 112H1249V328H1100Q1060 357 1016 335Q996 374 974 356Q957 384 934 360Q903 371 868 329Z');
  const claws = part(image, 544, 869, 221, 78);
  const toes = c => { c.translate(-641, -880); claws(c); };
  const collar = new Path2D('M874 351Q897 414 930 387Q962 440 992 405Q1029 459 1055 425Q1104 474 1100 409Q1062 436 1043 388Q1008 418 986 373Q939 396 932 363Q906 385 874 351');
  return (c, e, reduced) => {
    const sx = 146 / 942 * e.scale * (e.kind === 'heavy' ? 1.13 : 1);
    const sy = 129 / 830 * e.scale;
    const walk = !reduced && e.state === 'walk' && !e.stun && !e.dead;
    const cycles = walk ? e.distance / (380 * sx) + e.id * 0.37 : 0;
    const phase = cycles - Math.floor(cycles);
    const beat = phase * 2 % 1;
    const hop = e.state === 'feint' && !reduced ? Math.sin(Math.PI * e.timer / TUNING.feintDuration) : 0;
    const dizzy = e.state === 'dizzy';
    const wind = e.state === 'windup' ? 1 - e.timer / e.windup : 0;
    const charge = e.state === 'charge' ? 1 : 0;
    const roll = e.dead ? -0.35 : dizzy ? -0.17 : e.stun > 0 ? -0.12 : charge * 0.13 - wind * 0.065;
    const bob = walk ? -15 * Math.sin(Math.PI * beat) : dizzy ? 47 : wind * 27;
    // Hold the gaze in world space, then catch up in the second half of a step.
    const thrust = walk ? 190 * (0.27 - beat + ease(clamp((beat - 0.54) / 0.46))) : 0;
    const lift = reduced ? Math.round(e.wing || 0) : ease(e.wing || 0);
    const dx = thrust - 42 * wind + 53 * charge + lift * 32;
    const dy = -bob * 0.7 - 14 * Math.sin(Math.PI * beat) + 35 * wind + (dizzy ? 40 : 0);
    c.save();
    c.translate(e.x, WORLD.ground - e.y - 32 * hop);
    c.scale(sx * e.dir, sy); c.translate(-774, -941);
    const tuck = e.dead ? 1 : hop + charge;
    pigeonLeg(c, toes, (phase + 0.5) % 1, walk, true, bob, tuck);
    pigeonLeg(c, toes, phase, walk, false, bob, tuck);
    c.translate(0, bob);
    pivot(c, 776, 768, roll);
    // A flexible strip of neck plumage bridges the rigid skull and breast.
    c.beginPath();
    c.moveTo(911 + dx, 262 + dy);
    c.bezierCurveTo(896 + dx, 328 + dy, 866, 362, 786, 410);
    c.lineTo(1130, 467);
    c.bezierCurveTo(1124, 403, 1087 + dx, 347 + dy, 1143 + dx, 301 + dy);
    c.closePath();
    c.strokeStyle = '#111316'; c.lineWidth = 10; c.stroke();
    const neck = c.createLinearGradient(990 + dx, 255 + dy, 965, 435);
    neck.addColorStop(0, '#4d5267'); neck.addColorStop(0.67, '#326f75'); neck.addColorStop(1, '#734886');
    c.fillStyle = neck; c.fill();
    c.save();
    c.translate(dx, dy);
    head(c);
    c.restore();
    if (lift) torso(c);
    else body(c);
    c.save();
    c.translate(dx * 0.18, dy * 0.1);
    c.fillStyle = '#5494958a'; c.fill(collar);
    c.restore();
    if (lift) wingGuard(c, e, lift, reduced);
    c.restore();
    return hop * 32;
  };
}

function makeSparrow(image) {
  const torso = part(image, 495, 101, 950, 609,
    'M551 541Q611 430 733 327L909 103H1445V709H1008Q865 708 756 663L703 652L653 630Z');
  const wing = part(image, 455, 288, 607, 290,
    'M456 529Q459 488 559 460Q546 427 660 371Q719 342 785 320C902 279 1023 316 1049 391C1066 478 929 554 846 549Q718 585 650 549Q481 554 456 529Z');
  const tail = part(image, 314, 340, 335, 192,
    'M314 340H649L589 424L572 475L506 509L464 516L314 531Z');
  // The original folded wing hides the flank. Paint the exposed feathers
  // under the moving wing and keep the tail root inside the silhouette.
  const flank = new Path2D('M484 493Q593 432 705 345Q804 297 898 322L974 363Q927 531 820 552Q677 593 586 556L597 554Q561 551 524 524L538 525Q498 512 484 493Z');
  const back = new Path2D('M710 344Q593 432 484 493Q498 512 538 525L524 524Q561 551 597 554L586 556Q697 600 828 550');
  const plumage = new Path2D('M545 490Q654 491 785 410Q708 489 612 508L663 510Q601 531 545 490M674 527Q775 504 831 454Q774 523 723 529L762 532Q721 550 674 527');
  const claws = part(image, 582, 721, 216, 69);
  const toes = c => { c.translate(-660, -735); claws(c); };
  const lid = new Path2D('M1172 236Q1149 308 1223 325Q1274 337 1292 277L1198 236Z');
  const eye = new Path2D('M1176 268Q1225 306 1280 282');
  return (c, p, time, reduced, menu) => {
    const idle = menu || (!p.moving && !p.y && !p.attack);
    const t = reduced ? 0 : time;
    const phase = !menu && !reduced && !p.y ? p.distance / 94 % 1 : 0;
    const flight = clamp((phase - 0.18) / 0.82);
    const hop = 4 * flight * (1 - flight);
    const air = menu ? 0 : clamp(p.y / 50);
    const hit = menu ? 0 : Math.sin(p.attack / 0.18 * Math.PI);
    const land = menu || reduced ? 0 : Math.sin(Math.PI * clamp((time - p.landedAt) / 0.16));
    const breath = idle ? Math.sin(t * 3.6) : 0;
    const alert = idle ? Math.max(0, Math.sin(t * 2.3)) ** 8 : 0;
    const crouch = phase < 0.18 ? Math.sin(Math.PI * phase / 0.18) : 0;
    const tuck = 0.62 * hop + air;
    const flap = !reduced && air ? 0.86 + 0.43 * Math.sin((TUNING.jump - p.vy) / 62) : 0;
    const lean = hit * 0.18 + hop * 0.05 + air * (-p.vy / TUNING.jump) * 0.19 - alert * 0.065;
    const lift = -82 * hop + 52 * land + 27 * crouch + 9 * breath + hit * 20;
    const advance = hit * 94;
    c.save();
    c.translate(menu ? 0 : p.x, WORLD.ground - (menu ? 0 : p.y));
    const size = (menu ? 326 : 170) / 1118;
    c.scale((menu ? -1 : p.dir) * size, size);
    c.translate(-879, -784);
    // Both feet spring together. They trail during takeoff and reach forward on landing.
    const reach = 40 * hop * (2 * flight - 1) - air * p.vy * 0.18;
    leg(c, toes, 1000 + advance, 604 + lift, 1070 + reach - 54 * tuck, 728 - hop * 40 - tuck * 69, tuck * 0.46, true);
    leg(c, toes, 763 + advance, 583 + lift, 657 + reach + 6 * tuck, 734 - hop * 40 - tuck * 77, tuck * 0.65, false);
    c.translate(advance, lift);
    pivot(c, 862, 576, lean);
    c.save();
    pivot(c, 595, 475, alert * 0.36 - hop * 0.19 + air * 0.22 - hit * 0.15);
    tail(c);
    c.restore();
    torso(c);
    const feathers = c.createLinearGradient(638, 340, 743, 558);
    feathers.addColorStop(0, '#874322'); feathers.addColorStop(0.56, '#ae5a28'); feathers.addColorStop(1, '#dfba8c');
    c.fillStyle = feathers; c.fill(flank);
    c.strokeStyle = '#52270f'; c.lineWidth = 10; c.lineJoin = 'round'; c.stroke(back);
    c.fillStyle = '#73391788'; c.fill(plumage);
    c.save();
    pivot(c, 950, 409, flap * air + hop * 0.17 + hit * 0.14 + breath * 0.018);
    wing(c);
    c.restore();
    if (idle && t % 3.7 > 3.58) {
      c.fillStyle = '#b86835'; c.fill(lid);
      c.lineWidth = 19; c.lineCap = 'round'; c.strokeStyle = '#29150d'; c.stroke(eye);
    }
    c.restore();
  };
}

export function rigBirds(art) {
  return { pigeon: makePigeon(art.pigeon), sparrow: makeSparrow(art.sparrow) };
}
