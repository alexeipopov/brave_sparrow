// Standalone animation studies. Coordinates are in the original pigeon painting.
import { WORLD, TUNING } from '../src/config.js';
import { rigBirds } from '../src/birds.js';

const clamp = t => Math.max(0, Math.min(1, t));
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const ink = '#16161d';
const paths = new Map();
function brush(c, path, color, width = 0, stroke = ink) {
  if (!paths.has(path)) paths.set(path, new Path2D(path));
  const p = paths.get(path);
  if (color) { c.fillStyle = color; c.fill(p); }
  if (width) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(p); }
}
function gradient(c, x,y,u,v, ...tones) {
  const g = c.createLinearGradient(x,y,u,v);
  tones.forEach((s,i) => g.addColorStop(i / (tones.length-1),s));
  return g;
}

function layer(image, d) {
  const canvas = document.createElement('canvas');
  canvas.width=image.width;
  canvas.height=image.height;
  const c=canvas.getContext('2d');
  c.clip(new Path2D(d)); c.drawImage(image, 0, 0);
  return canvas;
}

const edge = 'M338 670Q339 660 381 646L488 617Q534 596 568 578L644 511Q762 407 807 404Q849 394 876 416Q956 436 960 512Q952 592 870 645Q769 727 631 726Q479 730 365 694Q337 685 338 670Z';
function pigeonLayers(image) {
  const wing = layer(image,edge);
  const feet = layer(image,'M475 827L670 789L716 791L708 852L803 851L814 795L922 793L1030 823V960H475Z');
  const trunk = layer(image,'M291 753L462 687L526 649L678 543L774 405L810 237L834 70H1270V820H974L908 820L882 816L850 826L812 820L789 788L715 785L664 824L605 820H291Z');
  const c = trunk.getContext('2d');
  const coat = 'M501 660Q530 523 783 408Q853 383 882 419Q957 431 977 514Q984 657 822 741Q651 799 541 717Z';
  brush(c,'M312 755Q356 718 511 658L707 597L744 657Q621 722 364 771Q303 781 312 755Z','#464d63',10);
  brush(c,'M338 754L584 666Q541 700 338 754M357 792L576 718Q544 755 357 792','#242a3b');
  brush(c,coat,gradient(c,724,402,791,752,'#9598ae','#777d92','#535969'));
  brush(c,'M546 718Q469 670 539 582Q617 483 804 396',null,10);
  brush(c,'M525 645Q579 627 619 577Q592 630 525 645M609 686Q661 673 684 636Q674 676 609 686M672 719Q714 719 746 678Q729 716 672 719M788 685Q851 636 876 591Q863 650 788 685','#3b415566');
  const cap = layer(image,edge);
  const a=cap.getContext('2d');
  a.globalCompositeOperation='destination-in';
  a.fillStyle=gradient(a,600,0,771,0,'transparent','#000'); a.fillRect(0,0,image.width,image.height);
  return {wing, feet, trunk, cap};
}

// A feather is rooted at the wrist. The leading and trailing edges have
// different curvature, with the brightest wash along the outer vane.
const vane = 'M0 -0.62 C0.32 -1.02 .65 -1.14 .949 -.36 Q1.049 -.02 .947 .41 C.84 .91 .38 1.12 0 .63Z';
const light = 'M.12 -.53Q.59 -1.15 .947 -.16Q.69 -.74 .12 -.53Z';
const barb = 'M.27 .03Q.71 -.13 .937 .06Q.71 -.024 .27 .12Z';
const coverts = [
  ['M0 -1H.53 C.72 -.77 .74 .74 .58 .9L0 1Z', '#cac7d0', '#888a9d'],
  ['M0 -1H.43 C.61 -.93 .63 .63 .49 .93L0 1Z', '#54596c', '#262d41'],
  ['M0 -1H.29 C.49 -.93 .52 .8 .35 .93L0 1Z', '#c4c0ca', '#898c9f'],
];
function feather(c, x,y, angle, length, radius, outside) {
  c.save();
  c.translate(x,y); c.rotate(angle); c.scale(length,radius);
  if(outside) {
    c.scale(1+7/length,1+7/radius);
    brush(c,vane,ink);
  } else {
    brush(c,vane,gradient(c,0,-1,0,1,'#808497','#474c65','#31354a'),.016,'#252537');
    c.clip(paths.get(vane));
    brush(c,light,'#f9f4ed36');
    brush(c,barb,'#131d3380');
    brush(c,'M.64 .1L.77 .31L.74 .23L.95 .04Q.87 .64 .44 .81L.54 .61','#17183128');
    for (const [d,top,base] of coverts) {
      brush(c,d,gradient(c,.35,-.84,.5,.75,top,base),.008,'#16161da8');
    }
  }
  c.restore();
}
function row(c, list) {
  for(const f of list) feather(c,...f,true);
  for(const f of list) feather(c,...f,false);
}

function folded(c, art, x,y, angle, width,height, flash) {
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(width,height); c.translate(-826,-536);
  c.drawImage(art.wing,0,0);
  brush(c,edge,null,9);
  if (flash) {
    c.globalAlpha *= flash;
    brush(c,'M853 416Q953 430 960 516Q947 641 742 712',null,14,'#dcffff');
  }
  c.restore();
}

// Each tip follows its own arc about the wrist as the wing comes out of the fold.
function flight(c, root, tips, lift, flip=false) {
  const feathers=[];
  const [rx,ry]=root;
  for(let i=0;i<tips.length;i++){
    const [tx,ty,r]=tips[i], t=i/(tips.length-1);
    const x=rx-70*t, y=ry+128*t;
    const spread=lift+(lift*(1-lift))*(.48-.8*t);
    const end=Math.atan2(ty-y,tx-x);
    const foldedAngle=Math.PI-.17-.29*t;
    const angle=foldedAngle+((!flip && end<0?end+cycle:end)-foldedAngle)*spread;
    const shorten=flip ? 1-.64*Math.sin(Math.PI*lift) : 1;
    const length= (Math.hypot(tx-x,ty-y)*spread + (458-153*t)*(1-spread))*shorten;
    feathers.push([x,y,angle,length,35+(r-35)*lift]);
  }
  row(c,feathers);
}
const cycle = Math.PI*2;
const up=[[735,-64,70],[624,-55,74],[516,-15,76],[425,35,83],[344,108,87],[299,205,89],[301,312,110],[337,409,111],[400,503,103],[516,592,95],[629,634,85]];
const out=[[1325,258,58],[1346,342,59],[1321,439,64],[1284,523,71],[1231,603,75],[1146,677,75],[1069,717,73],[970,750,72]];
const back=[[309,279,55],[283,362,59],[277,453,67],[284,541,72],[332,632,77],[413,708,75],[504,770,68],[616,781,67]];
function cap(c,art,x,y,angle,sx,sy,flash) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);c.translate(-826,-536);
  c.drawImage(art.cap,0,0);
  brush(c,'M858 411Q964 441 954 533Q948 600 836 663',null,7);
  if(flash) {
    c.globalAlpha*=flash;
    brush(c,'M858 411Q964 441 954 533Q948 600 836 663',null,15,'#e0fdff');
  }
  c.restore();
}
function highWing(c,art,lift,flash) {
  c.save();c.translate(-36*flash,0);
  flight(c,[826+146*lift,474-72*lift],up,lift);
  cap(c,art,826+181*lift,536-73*lift,1.08*lift,1.08,1.14+.24*lift,flash);
  c.restore();
}
function forwardWing(c,art,lift,flash,far=false) {
  c.save();
  c.translate(-52*flash,far?0:90*lift);
  flight(c,[819,471],out,lift,true);
  if(!far) {
    // Swing the elbow towards the viewer before the tips pass the breast.
    const turn=(Math.PI-.31)*lift;
    const width=1+.22*lift-.31*Math.sin(turn);
    cap(c,art,826-32*lift,536-30*lift,-turn-.05*lift,width,1.14+.15*lift,0);
  }
  c.restore();
}
function wrap(c,art,lift,flash) {
  c.save(); c.translate(-31*flash,0);
  flight(c,[837+142*lift,446],back,lift);
  cap(c,art,826+197*lift,536-61*lift,.36*lift,1+.11*lift,1+.48*lift,flash);
  c.restore();
}

function pose(c,art,which,lift,flash,beat) {
  c.drawImage(art.feet,0,0);
  c.save();
  const squash = [0,.15,.025,.07,.17][which]*lift;
  c.translate(775-flash*26,805);
  c.scale(1,1-squash);
  c.rotate(.035*lift*beat);
  c.translate(-775,-805);
  if(which===4){
    c.save();
    c.translate(56*lift,92*lift);
    c.scale(1,.97);
    forwardWing(c,art,lift,flash,true);
    c.restore();
  }
  c.drawImage(art.trunk,0,0);
  if(which===1) folded(c,art,826+183*lift-36*flash,536-86*lift,-.09*lift,1+lift*.32,1+lift*.53,flash);
  if(which===2) highWing(c,art,lift,flash);
  if(which===3) forwardWing(c,art,lift,flash);
  if(which===4) wrap(c,art,lift,flash);

  c.restore();
}

// The far shoulder is behind the breast. The wrist leads the turn and the
// primaries open independently as they come into view beyond the beak.
const shields = [
  {wrist:[1322,574], turn:2.20, size:[.93,.97], contact:127},
  {wrist:[1120,542], contact:143, tips:[
    [1534,348,58],[1567,432,64],[1547,519,68],[1504,598,73],
    [1442,671,79],[1366,731,81],[1272,773,80],[1167,787,72],
  ]},
  {wrist:[1222,488], turn:-1.36, size:[.78,1.14], contact:129},
  {wrist:[1214,635], contact:151, tips:[
    [1453,56,66],[1534,76,71],[1605,127,73],[1651,201,77],
    [1621,308,80],[1627,422,92],[1605,536,98],[1559,642,94],
    [1490,738,91],[1390,800,88],[1274,832,91],[1159,814,73],
  ]},
];
function shield(c,parts,id,lift,flash,beat) {
  if (!lift) return;
  const {wrist:[x,y],turn,size,tips}=shields[id];
  const sweep=Math.sin(Math.PI*lift);
  const reach=lift+.18*sweep;
  const wx=859+(x-859)*reach-32*flash+(id===0?36*sweep:0);
  const wy=519+(y-519)*lift+(id===2?0:51)*sweep+6*beat*lift;
  c.save();
  // Keep the hidden elbow behind the torso throughout the turn.
  c.beginPath();c.rect(980,0,850,951);c.clip();
  c.translate(wx,wy);
  c.rotate((id===2?-1:1)*(.014*beat+.056*flash));
  // Where the arm meets the body, the upper coverts are in deep shade.
  c.save();
  c.scale(.44+reach*.56,(id===2 ? .71 : 1)*(.75+.25*reach));
  brush(c,'M-300 -153 Q-178 -155 -60 -116 Q80 -71 44 67 Q-12 173 -182 129 L-304 76Z',
    gradient(c,-175,-110,-54,120,'#474e64','#88899b','#41445b'),11);
  brush(c,'M-250 85 Q-137 113 -81 26 Q-125 67 -153 53 Q-105 49 -82 -12 Q-149 14 -132 -40 Q-207 3 -261 -95Z','#585e77');
  brush(c,'M-223 96 Q-109 109 -98 42 M-214 67 Q-123 68 -95 -36 M-172 24 Q-150 17 -143 -34',null,7,'#2c324aa3');
  brush(c,'M-200 -132Q-134 -136 -58 -100 Q-95 -103 -150 -107 Q-173 -73 -208 -63Z','#b0afc24f');
  c.restore();
  if(turn) {
    const angle=turn*lift+(id===0 ? .43 : .23)*sweep;
    const scale=size[0]*(1-.57*sweep);
    folded(c,parts,0,0,angle,scale,size[1],0);
  } else {
    const fan=[];
    for(let i=0;i<tips.length;i++) {
      const [tx,ty,r]=tips[i], k=i/(tips.length-1);
      const rootX=-30*k,rootY=-60+98*k;
      const dx=tx-x-rootX,dy=ty-y-rootY;
      const spread=lift-.15*k*sweep;
      const angle=Math.atan2(dy,dx)*spread + .22*(1-spread);
      const length=Math.hypot(dx,dy)*spread + 80*(1-spread);
      fan.push([rootX,rootY,angle,length,32+(r-32)*lift]);
    }
    row(c,fan);
    cap(c,parts,-33,0,Math.PI+(id===1 ? .57 : 0),.28+.72*lift,.36+.68*lift,0);
  }
  c.restore();
}

export function studies(art) {
  const parts=pigeonLayers(art.pigeon);
  const original=rigBirds(art);
  return (c,which,t,versus=false) => {
    const raise = clamp((t-.35)/.48) - clamp((t-2.1)/.52);
    const lift=smooth(raise);
    const impact = clamp((t-1.42)/.26);
    const flash = Math.sin(Math.PI * Math.pow(impact,.54));
    const beat = Math.sin(t*4.5);
    c.save();
    c.lineJoin='round'; c.lineCap='round';
    c.fillStyle='#35301e32'; c.beginPath();c.ellipse(0,-1,65,8,0,0,Math.PI*2);c.fill();
    if(!which){
      c.translate(0,-WORLD.ground);
      original.pigeon(c,{x:0,y:0,dir:1,kind:'heavy',id:1,state:'windup',scale:1.18,wing:raise,block:flash*TUNING.blockFlash,timer:.5,windup:.85},false);
    }else{
      c.scale(146/942*1.18*1.13,129/830*1.18);c.translate(-774,-941);
      if (which>=5) {
        shield(c,parts,which-5,lift,flash,beat);
        c.drawImage(art.pigeon,0,0);
      } else {
        pose(c,parts,which,lift,flash,beat);
      }
    }
    c.restore();
    if(!versus) return;
    c.save();
    const contact=which>=5 ? shields[which-5].contact : [122,62,56,99,110][which];
    const start=which===0 || which>=5 ? 294 : 233;
    const x=start-(start-102-contact)*(smooth((t-1.04)/.45)-smooth((t-1.51)/.51));
    c.fillStyle='#35301e32'; c.beginPath();c.ellipse(x,-1,48,7,0,0,Math.PI*2);c.fill();
    c.translate(0,-WORLD.ground);
    original.sparrow(c,{x,y:0,dir:-1,attack:t>=1.38 && t<=1.56?1.56-t:0,landedAt:-1,distance:0,vy:0},t,false,false);
    c.restore();
    if(impact>0 && impact<1) {
      c.save();
      c.translate(contact,-54);
      c.globalAlpha=flash;
      for(let i=0;i<6;i++){
        c.rotate(cycle/6);
        c.save();
        c.translate(25*impact,0);
        c.scale(i%2?1:.7,1);
        brush(c,'M1 0L6 -3L19 0L6 3Z','#f0ffff',1.5,'#61bacc');
        c.restore();
      }
      c.restore();
    }
  };
}
