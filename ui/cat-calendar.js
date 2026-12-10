"use strict";

// ── Responsive 4:3 Scaling inside the Native Rust Window (maintains 1152x864 HD native sharpness!) ──
const screenEl = document.getElementById('screen');
function fitViewport() {
  const s = Math.min(window.innerWidth / 640, window.innerHeight / 480);
  screenEl.style.setProperty('--scale', String(s));
}
window.addEventListener('resize', fitViewport);
fitViewport();

const MODES = [
  { id: 'compass', name: '命盘',   label: '命盘（四柱·六爻·梅花·奇门）', tdId: 'tdCompass' },
  { id: 'orb',     name: '水晶球', label: '水晶球（星座运势·四象分析）', tdId: 'tdOrb' },
  { id: 'tarot',   name: '塔罗牌', label: '塔罗牌（78张韦特三牌阵）',    tdId: 'tdTarot' },
];

let modeIdx = 0;
let sceneState = 'home'; // 'home' | 'topdown' | 'blueScroll' | 'redScroll'
let busy = false;

const homeStage = document.getElementById('homeStage');
const homePoster = document.getElementById('homePoster');
const homeRigCanvas = document.getElementById('homeRigCanvas');
const homeV1 = document.getElementById('homeV1');
const homeV2 = document.getElementById('homeV2');
const scrollAnimCanvas = document.getElementById('scrollAnimCanvas');
const scrollAnimV = document.getElementById('scrollAnimV');
const fsBlue = document.getElementById('fsBlue');
const fsRed = document.getElementById('fsRed');

// ── Blue Starry Calendar: Vintage Gothic + Baroque Scrollwork + Solid Cat-Paw Cutout + Wreath-Centered Clock ──
const ZODIAC_PATHS = [
  'M2 4 C2 1.5 5.5 1.5 6 4.5 C6.5 1.5 10 1.5 10 4 M6 4.5 L6 10.5',
  'M2.5 2 C3.5 4.2 8.5 4.2 9.5 2 M6 4.2 A3.1 3.1 0 1 0 6 10.4 A3.1 3.1 0 1 0 6 4.2',
  'M2.5 2.2 Q6 3.6 9.5 2.2 M2.5 9.8 Q6 8.4 9.5 9.8 M4.4 2.9 L4.4 9.1 M7.6 2.9 L7.6 9.1',
  'M3.5 4.2 A1.7 1.7 0 1 0 3.5 7.6 A1.7 1.7 0 1 0 3.5 4.2 M3.5 4.2 Q7 2.2 9.5 4.5 M8.5 7.8 A1.7 1.7 0 1 0 8.5 4.4 A1.7 1.7 0 1 0 8.5 7.8 M8.5 7.8 Q5 9.8 2.5 7.5',
  'M3.4 7.8 A1.6 1.6 0 1 0 3.4 4.6 A1.6 1.6 0 1 0 3.4 7.8 M4.8 5.4 C5.4 2 9 2.2 8.6 5.8 C8.3 8.5 6.8 9.6 8.8 10.2',
  'M2.2 3.2 L2.2 8.5 M2.2 4.5 C3.4 2.6 4.8 3.2 4.8 5 L4.8 8.5 M4.8 4.5 C6 2.6 7.4 3.2 7.4 5 L7.4 8.5 C7.4 9.8 8.8 9.8 9.6 8 C10.2 6.5 9.2 5.2 8.2 6.2 L7.4 9.8',
  'M2 9.6 L10 9.6 M2 7.4 L4.1 7.4 A2.2 2.2 0 1 1 7.9 7.4 L10 7.4',
  'M2 3.2 L2 8.5 M2 4.5 C3.3 2.6 4.7 3.2 4.7 5 L4.7 8.5 M4.7 4.5 C6 2.6 7.4 3.2 7.4 5 L7.4 8.2 C7.4 9.6 8.8 9.6 9.8 8.6 M8.6 8.2 L10 8.6 L9.5 10',
  'M2.4 9.6 L9.6 2.4 M6.2 2.4 L9.6 2.4 L9.6 5.8 M3.6 5.2 L6.8 8.4',
  'M2.2 3.5 C3.2 2.4 4.2 3 4.2 4.5 L4.2 8.8 M4.2 5 C5.4 2.6 7 3.2 7 5.2 L7 8.4 C7 10 9.6 10 9.6 8.2 C9.6 6.8 7.5 6.8 7.2 8.2',
  'M1.8 4.6 L3.6 3 L5.4 4.6 L7.2 3 L9 4.6 L10.2 3.5 M1.8 8.2 L3.6 6.6 L5.4 8.2 L7.2 6.6 L9 8.2 L10.2 7.1',
  'M2.8 2.2 Q5.4 6 2.8 9.8 M9.2 2.2 Q6.6 6 9.2 9.8 M2.4 6 L9.6 6',
];
const CLOCK_ROMAN = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
const CLOCK_ZODIAC_IDX = [8, 9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7];
const MONTH_EN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WEEK_EN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const WEEK_GLYPHS = ['☉','☽','♂','☿','♃','♀','♄'];
const SVG_NS = 'http://www.w3.org/2000/svg';
const FIXED_YEAR = 2026;
const FIXED_MONTH = 12;
const FIXED_DAY = 9;

function svgEl(tag, attrs = {}, text = '') {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text) el.textContent = text;
  return el;
}

function svgArcPath(cx, cy, r, deg0, deg1) {
  const a0 = deg0 * Math.PI / 180;
  const a1 = deg1 * Math.PI / 180;
  const x0 = (cx + r * Math.cos(a0)).toFixed(2);
  const y0 = (cy + r * Math.sin(a0)).toFixed(2);
  const x1 = (cx + r * Math.cos(a1)).toFixed(2);
  const y1 = (cy + r * Math.sin(a1)).toFixed(2);
  return `M ${x0},${y0} A ${r},${r} 0 0 1 ${x1},${y1}`;
}

function buildAstronomicalClock() {
  const marks = document.getElementById('clockFaceMarks');
  marks.innerHTML = '';

  for (let i = 0; i < 12; i++) {
    const degMid = i * 30 - 90;
    const a = degMid * Math.PI / 180;
    const isCurrentMonth = (i === 0);
    const secG = svgEl('g', {
      id: `clockSector${i}`,
      style: `color:${isCurrentMonth ? '#e2ebf6' : '#d3dce7'}`
    });

    // 5 concentric silver dial rings partitioned by 30deg sector for localized foil shimmer
    const d0 = degMid - 15.35;
    const d1 = degMid + 15.35;
    secG.appendChild(svgEl('path', {
      d: svgArcPath(120, 120, 112, d0, d1),
      stroke: 'currentColor', 'stroke-width': '2', 'stroke-opacity': '0.92'
    }));
    secG.appendChild(svgEl('path', {
      d: svgArcPath(120, 120, 106, d0, d1),
      stroke: 'currentColor', 'stroke-width': '1', 'stroke-opacity': '0.58'
    }));
    secG.appendChild(svgEl('path', {
      d: svgArcPath(120, 120, 85, d0, d1),
      stroke: 'currentColor', 'stroke-width': '0.9', 'stroke-opacity': '0.52'
    }));
    secG.appendChild(svgEl('path', {
      d: svgArcPath(120, 120, 65, d0, d1),
      stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-opacity': '0.86'
    }));
    secG.appendChild(svgEl('path', {
      d: svgArcPath(120, 120, 61, d0, d1),
      stroke: 'currentColor', 'stroke-width': '0.7', 'stroke-opacity': '0.45', 'stroke-dasharray': '2 3'
    }));

    // 5 minute/hour ticks belonging to this sector
    for (let k = -2; k <= 2; k++) {
      const m = (i * 5 + k + 60) % 60;
      const ta = (m * 6 - 90) * Math.PI / 180;
      const isHour = (k === 0);
      const r0 = isHour ? 99.5 : 102.5;
      secG.appendChild(svgEl('line', {
        x1: (120 + r0 * Math.cos(ta)).toFixed(2),
        y1: (120 + r0 * Math.sin(ta)).toFixed(2),
        x2: (120 + 106 * Math.cos(ta)).toFixed(2),
        y2: (120 + 106 * Math.sin(ta)).toFixed(2),
        stroke: 'currentColor',
        'stroke-width': isHour ? '1.8' : '0.85',
        'stroke-opacity': isHour ? '0.92' : '0.48'
      }));
    }

    const b = ((i * 30 - 15) - 90) * Math.PI / 180;
    secG.appendChild(svgEl('line', {
      x1: (120 + 85 * Math.cos(b)).toFixed(2),
      y1: (120 + 85 * Math.sin(b)).toFixed(2),
      x2: (120 + 100 * Math.cos(b)).toFixed(2),
      y2: (120 + 100 * Math.sin(b)).toFixed(2),
      stroke: 'currentColor', 'stroke-width': '0.75', 'stroke-opacity': '0.42'
    }));

    const zx = 120 + 92 * Math.cos(a), zy = 120 + 92 * Math.sin(a);
    const zp = svgEl('g', {
      transform: `translate(${zx.toFixed(2)} ${zy.toFixed(2)}) translate(-5 -5) scale(0.84)`
    });
    zp.appendChild(svgEl('path', {
      d: ZODIAC_PATHS[CLOCK_ZODIAC_IDX[i]],
      stroke: 'currentColor',
      'stroke-opacity': isCurrentMonth ? '1' : '0.86',
      'stroke-width': isCurrentMonth ? '2.0' : '1.45',
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none'
    }));
    secG.appendChild(zp);

    const rx = 120 + 75 * Math.cos(a), ry = 120 + 75 * Math.sin(a);
    secG.appendChild(svgEl('text', {
      class: 'gothic-font',
      x: rx.toFixed(2), y: ry.toFixed(2),
      fill: 'currentColor',
      stroke: 'currentColor',
      'stroke-width': isCurrentMonth ? '0.28' : '0.16',
      'font-size': (i % 3 === 0) ? '13.2' : '11.4',
      'font-weight': '700',
      'text-anchor': 'middle', 'dominant-baseline': 'central'
    }, CLOCK_ROMAN[i]));

    marks.appendChild(secG);
  }
}

function renderMoonAperture() {
  const g = document.getElementById('moonPhaseAperture');
  g.innerHTML = '';
  const winPath = 'M 86,105 A 34,34 0 0 1 154,105 Q 137,96 120,104 Q 103,96 86,105 Z';
  g.appendChild(svgEl('path', {
    d: winPath,
    fill: '#0e1d35', 'fill-opacity': '0.94',
    stroke: 'currentColor', 'stroke-width': '1.5'
  }));
  [[98, 95, 1.1], [106, 84, 1.4], [136, 86, 1.3], [143, 95, 1.0]].forEach(([sx, sy, sr]) => {
    g.appendChild(svgEl('circle', { cx: sx, cy: sy, r: sr, fill: 'currentColor', 'fill-opacity': '0.85' }));
  });
  const cx = 120, cy = 87.5, R = 10.5;
  g.appendChild(svgEl('circle', {
    cx, cy, r: R,
    fill: '#182d4d', stroke: 'currentColor', 'stroke-width': '1.15', 'stroke-opacity': '0.7'
  }));
  g.appendChild(svgEl('path', {
    d: `M ${cx} ${cy - R} A ${R} ${R} 0 0 1 ${cx} ${cy + R} A ${(R * 0.62).toFixed(1)} ${R} 0 0 0 ${cx} ${cy - R} Z`,
    fill: 'currentColor'
  }));
}

function updateClockHands() {
  const now = new Date();
  const sec = now.getSeconds() + now.getMilliseconds() / 1000;
  const min = now.getMinutes() + sec / 60;
  const hr  = (now.getHours() % 12) + min / 60;
  const hEl = document.getElementById('clockHourHand');
  const mEl = document.getElementById('clockMinuteHand');
  const sEl = document.getElementById('clockSecondHand');
  if (hEl) hEl.style.transform = `rotate(${(hr * 30).toFixed(2)}deg)`;
  if (mEl) mEl.style.transform = `rotate(${(min * 6).toFixed(2)}deg)`;
  if (sEl) sEl.style.transform = `rotate(${(sec * 6).toFixed(2)}deg)`;
}

function createCatPawTodaySvg(dayNum) {
  // Enlarged, playfully tilted (-20deg) dry-brush paw stamp centered on its main pad belly at (0,0),
  // keeping single- and double-digit dates upright, row-aligned with neighbors, and fully enclosed inside the pad
  const isDouble = dayNum >= 10;
  const fontSize = isDouble ? 15.8 : 18.5;
  const baselineY = isDouble ? 3.5 : 3.9; // places Grenze Gotisch optical ink center dead-on (0, 0)
  const svg = svgEl('svg', { class: 'paw-today-svg', viewBox: '-32 -36 64 72', fill: 'none', 'aria-label': `Today ${dayNum}` });
  const defs = svgEl('defs');
  const mask = svgEl('mask', { id: 'pawTodayCutoutMask', maskUnits: 'userSpaceOnUse', x: '-32', y: '-36', width: '64', height: '72' });
  mask.appendChild(svgEl('rect', { x: -32, y: -36, width: 64, height: 72, fill: '#ffffff' }));
  mask.appendChild(svgEl('text', {
    class: 'gothic-font',
    x: '0', y: String(baselineY),
    fill: '#000000',
    'font-size': String(fontSize),
    'font-weight': '800',
    'text-anchor': 'middle',
    'dominant-baseline': 'alphabetic'
  }, String(dayNum)));
  defs.appendChild(mask);
  svg.appendChild(defs);

  const pawWrap = svgEl('g', { mask: 'url(#pawTodayCutoutMask)' });
  const img = svgEl('image', {
    x: '-27.14', y: '-35.0', width: '50', height: '63',
    href: 'media/paw-today-stamp.png',
    preserveAspectRatio: 'xMidYMid meet',
    transform: 'rotate(-20)'
  });
  img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', 'media/paw-today-stamp.png');
  pawWrap.appendChild(img);
  svg.appendChild(pawWrap);
  return svg;
}

(function buildCal() {
  buildAstronomicalClock();
  renderMoonAperture();
  updateClockHands();
  setInterval(updateClockHands, 250);

  const ribbonTitleEl = document.getElementById('calRibbonTitle');
  if (ribbonTitleEl) ribbonTitleEl.textContent = `${FIXED_YEAR} · ${MONTH_EN[FIXED_MONTH - 1]}`;

  const weekIdx = 3;
  const zodiacIdx = 8;
  document.getElementById('clockWeekText').textContent = WEEK_EN[weekIdx];
  document.getElementById('dialZodiacTag').innerHTML =
    `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" style="flex-shrink:0"><path d="${ZODIAC_PATHS[zodiacIdx]}" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg><span>XII</span>`;
  document.getElementById('dialWeekTag').textContent = `${WEEK_GLYPHS[weekIdx]}\uFE0E ${WEEK_EN[weekIdx]}`;
  document.getElementById('dialMoonTag').innerHTML =
    `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" style="flex-shrink:0" aria-label="New Moon">` +
    `<circle cx="7" cy="7" r="5.2" stroke="currentColor" stroke-width="1.25" stroke-opacity="0.72"/>` +
    `<path d="M 7,1.8 A 5.2,5.2 0 0 1 7,12.2 A 3.2,5.2 0 0 0 7,1.8 Z" fill="currentColor"/>` +
    `</svg><span>New</span>`;

  const wkRow = document.getElementById('calWeekRow');
  WEEK_EN.forEach((d, idx) => {
    const el = document.createElement('div');
    el.className = 'blue-cal-head matte-silver-muted foil-text';
    el.style.backgroundPosition = `${-(idx * 37) % 108}px ${-(idx * 19) % 108}px`;
    el.textContent = d;
    wkRow.appendChild(el);
  });

  const g = document.getElementById('calGrid');
  for (let i = 0; i < 2; i++) g.appendChild(document.createElement('div'));
  for (let d = 1; d <= 31; d++) {
    const el = document.createElement('div');
    el.className = 'blue-cal-cell' + (d === FIXED_DAY ? ' active' : '');
    el.dataset.day = String(d);
    if (d === FIXED_DAY) {
      el.appendChild(createCatPawTodaySvg(d));
    } else {
      const sp = document.createElement('span');
      sp.className = 'matte-silver foil-text';
      sp.style.backgroundPosition = `${-(d * 29) % 108}px ${-(d * 43) % 108}px`;
      sp.textContent = String(d);
      el.appendChild(sp);
    }
    g.appendChild(el);
  }
})();

// ── Ancient Chinese Water Clock (古代銅壺滴漏 · 十二地支 · 幾時幾刻 · 當前時運) ──
const SHICHEN_BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const KE_NAMES = ['一刻','二刻','三刻','四刻','五刻','六刻','七刻','八刻'];
// Traditional Chinese twelve-god names + current Shichen fortune for 丁巳日 (2026-12-09)
const TIANSHEN_TC = {
  '青龙': '青龍', '明堂': '明堂', '天刑': '天刑', '朱雀': '朱雀',
  '金匮': '金匱', '天德': '天德', '白虎': '白虎', '玉堂': '玉堂',
  '天牢': '天牢', '玄武': '玄武', '司命': '司命', '勾陈': '勾陳',
};
const SHICHEN_FORTUNE_FALLBACK = [
  '白虎凶時', '玉堂吉時', '天牢凶時', '玄武凶時',
  '司命吉時', '勾陳凶時', '青龍吉時', '明堂吉時',
  '天刑凶時', '朱雀凶時', '金匱吉時', '天德吉時',
];

function getCurrentShichenFortune(shichenIdx) {
  try {
    if (window.Solar) {
      const times = window.Solar.fromYmd(2026, 12, 9).getLunar().getTimes();
      const targetZhi = SHICHEN_BRANCHES[shichenIdx];
      const match = times.find(t => t.getZhi && t.getZhi() === targetZhi);
      if (match) {
        const god = TIANSHEN_TC[match.getTianShen()] || match.getTianShen();
        const luck = match.getTianShenLuck() === '吉' ? '吉時' : '凶時';
        return `${god}${luck}`;
      }
    }
  } catch (_) {}
  return SHICHEN_FORTUNE_FALLBACK[shichenIdx] || '黃道吉時';
}

function buildAndUpdateWaterClock() {
  const svg = document.getElementById('waterClockSvg');
  if (!svg) return;
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();
  const minsSinceZi = ((h + 1) % 24) * 60 + m;
  const shichenIdx = Math.floor(minsSinceZi / 120);
  const minsIntoShichen = minsSinceZi % 120;
  const keIdx = Math.min(7, Math.floor(minsIntoShichen / 15));
  const dayFrac = minsSinceZi / 1440;

  const shikeLabel = `${SHICHEN_BRANCHES[shichenIdx]}時${KE_NAMES[keIdx]}`;
  const shikeEl = document.getElementById('wcShikeText');
  if (shikeEl) shikeEl.textContent = shikeLabel;
  const subEl = document.getElementById('wcSubText');
  if (subEl) subEl.textContent = getCurrentShichenFortune(shichenIdx);

  const cavityTop = 104, cavityBot = 284, cavityH = cavityBot - cavityTop;
  const waterY = cavityBot - Math.max(0.05, Math.min(0.96, dayFrac)) * cavityH;
  const waterH = cavityBot - waterY;

  svg.innerHTML = '';
  const defs = svgEl('defs');
  const clip = svgEl('clipPath', { id: 'wcJarClip' });
  clip.appendChild(svgEl('rect', { x: 18, y: 102, width: 52, height: 182, rx: 4 }));
  defs.appendChild(clip);
  svg.appendChild(defs);

  const upper = svgEl('g', { stroke: '#e8cc7c', 'stroke-width': '1.6', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  upper.appendChild(svgEl('circle', { cx: 44, cy: 8.5, r: 2.5, fill: '#e8cc7c', stroke: 'none' }));
  upper.appendChild(svgEl('path', { d: 'M 25,16 Q 44,9 63,16' }));
  upper.appendChild(svgEl('path', { d: 'M 23,18 L 65,18 L 61,44 Q 58,50 49,51 L 39,51 Q 30,50 27,44 Z', fill: 'rgba(232,204,124,0.11)' }));
  upper.appendChild(svgEl('path', { d: 'M 26,27 Q 35,23 44,27 Q 53,31 62,27', 'stroke-width': '1.05', 'stroke-opacity': '0.72' }));
  upper.appendChild(svgEl('path', { d: 'M 28,37 L 60,37', 'stroke-width': '0.9', 'stroke-opacity': '0.52' }));
  upper.appendChild(svgEl('path', { d: 'M 41.5,51 L 41.5,57 L 46.5,57 L 46.5,51', fill: '#e8cc7c', 'fill-opacity': '0.25' }));
  upper.appendChild(svgEl('path', { d: 'M 20,20 C 12,24 12,86 15,98', 'stroke-width': '1.1', 'stroke-opacity': '0.58' }));
  upper.appendChild(svgEl('path', { d: 'M 68,20 C 76,24 76,86 73,98', 'stroke-width': '1.1', 'stroke-opacity': '0.58' }));
  svg.appendChild(upper);

  svg.appendChild(svgEl('line', {
    x1: 44, y1: 59, x2: 44, y2: 96,
    stroke: '#e8cc7c', 'stroke-width': '0.7', 'stroke-opacity': '0.28', 'stroke-dasharray': '2 4'
  }));
  svg.appendChild(svgEl('path', {
    class: 'wc-drop',
    d: 'M 44,58 C 44,58 47.2,63.2 47.2,65.4 A 3.2,3.2 0 1 1 40.8,65.4 C 40.8,63.2 44,58 44,58 Z',
    fill: '#ebd082'
  }));

  const jar = svgEl('g');
  const waterGroup = svgEl('g', { 'clip-path': 'url(#wcJarClip)' });
  waterGroup.appendChild(svgEl('rect', {
    x: 18, y: waterY.toFixed(1), width: 52, height: (waterH + 4).toFixed(1),
    fill: '#e8cc7c', 'fill-opacity': '0.26'
  }));
  for (let wy = Math.ceil(waterY / 16) * 16 + 8; wy < cavityBot - 4; wy += 16) {
    waterGroup.appendChild(svgEl('line', {
      x1: 23, y1: wy, x2: 65, y2: wy,
      stroke: '#e8cc7c', 'stroke-width': '0.75', 'stroke-opacity': '0.32'
    }));
  }
  waterGroup.appendChild(svgEl('path', {
    d: `M 18,${waterY.toFixed(1)} Q 31,${(waterY - 2.2).toFixed(1)} 44,${waterY.toFixed(1)} Q 57,${(waterY + 2.2).toFixed(1)} 70,${waterY.toFixed(1)}`,
    stroke: '#f0d88d', 'stroke-width': '1.9', fill: 'none'
  }));
  waterGroup.appendChild(svgEl('ellipse', {
    class: 'wc-ripple',
    cx: 44, cy: waterY.toFixed(1), rx: 11, ry: 2.2,
    stroke: '#f0d88d', 'stroke-width': '1.1', fill: 'none'
  }));
  jar.appendChild(waterGroup);

  const rodTop = Math.max(70, waterY - 38);
  jar.appendChild(svgEl('line', {
    x1: 44, y1: rodTop.toFixed(1), x2: 44, y2: (cavityBot - 6),
    stroke: '#e8cc7c', 'stroke-width': '1.6', 'stroke-opacity': '0.88'
  }));
  jar.appendChild(svgEl('path', {
    d: `M 44,${(rodTop - 7).toFixed(1)} C 47,${(rodTop - 3).toFixed(1)} 47,${(rodTop + 1).toFixed(1)} 44,${(rodTop + 2).toFixed(1)} C 41,${(rodTop + 1).toFixed(1)} 41,${(rodTop - 3).toFixed(1)} 44,${(rodTop - 7).toFixed(1)} Z`,
    fill: '#e8cc7c'
  }));
  jar.appendChild(svgEl('rect', {
    x: 34, y: (waterY - 2.5).toFixed(1), width: 20, height: 5, rx: 2,
    fill: '#dfc06a', stroke: '#9e291c', 'stroke-width': '0.7'
  }));

  jar.appendChild(svgEl('path', {
    d: 'M 14,96 L 74,96 L 71,102 L 71,284 Q 71,289 65,289 L 23,289 Q 17,289 17,284 L 17,102 Z',
    stroke: '#e8cc7c', 'stroke-width': '1.8', fill: 'none', 'stroke-linejoin': 'round'
  }));
  jar.appendChild(svgEl('line', { x1: 17, y1: 103, x2: 71, y2: 103, stroke: '#e8cc7c', 'stroke-width': '1', 'stroke-opacity': '0.6' }));
  jar.appendChild(svgEl('circle', { cx: 12.5, cy: 136, r: 4, stroke: '#e8cc7c', 'stroke-width': '1.3', fill: 'none' }));
  jar.appendChild(svgEl('circle', { cx: 75.5, cy: 136, r: 4, stroke: '#e8cc7c', 'stroke-width': '1.3', fill: 'none' }));
  jar.appendChild(svgEl('path', {
    d: 'M 21,289 L 17,298 L 71,298 L 67,289 M 27,298 L 27,293 M 61,298 L 61,293',
    stroke: '#e8cc7c', 'stroke-width': '1.6', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
  }));
  svg.appendChild(jar);

  const scale = svgEl('g');
  scale.appendChild(svgEl('path', {
    d: `M 71,${waterY.toFixed(1)} L 79,${(waterY - 3.2).toFixed(1)} L 79,${(waterY + 3.2).toFixed(1)} Z`,
    fill: '#f0d88d'
  }));

  for (let i = 0; i < 12; i++) {
    const cy = cavityBot - (i + 0.5) * (cavityH / 12);
    const isNow = (i === shichenIdx);
    scale.appendChild(svgEl('line', {
      x1: 65, y1: cy.toFixed(1), x2: 71, y2: cy.toFixed(1),
      stroke: '#e8cc7c', 'stroke-width': isNow ? '1.8' : '1.0', 'stroke-opacity': isNow ? '1' : '0.62'
    }));
    if (isNow) {
      scale.appendChild(svgEl('rect', {
        x: 84, y: (cy - 7.5).toFixed(1), width: 24, height: 15, rx: 2,
        fill: '#dfc06a'
      }));
      scale.appendChild(svgEl('text', {
        x: 96, y: (cy + 0.5).toFixed(1),
        fill: '#9e291c', 'font-family': "'MiaoliBrush', serif",
        'font-size': '13.5', 'font-weight': '800',
        'text-anchor': 'middle', 'dominant-baseline': 'central'
      }, SHICHEN_BRANCHES[i]));
    } else {
      scale.appendChild(svgEl('text', {
        x: 96, y: (cy + 0.5).toFixed(1),
        fill: '#e8cc7c', 'fill-opacity': '0.78',
        'font-family': "'MiaoliBrush', serif",
        'font-size': '12', 'font-weight': '700',
        'text-anchor': 'middle', 'dominant-baseline': 'central'
      }, SHICHEN_BRANCHES[i]));
    }
  }
  svg.appendChild(scale);
}

buildAndUpdateWaterClock();
setInterval(buildAndUpdateWaterClock, 15000);

// ── 60fps GPU Marauder's Map Engine (WebGL Shader for Stage 2 Art + Pre-Baked Static feImage for UI) ──
window.__lastInkFps = 60;

function makeNoiseDataUrl(outW, outH, genW, genH, freq, octaves, seed, contrast = 1.0) {
  // Generate noise at compact genW x genH, then smoothly upscale to exact outW x outH
  // so WKWebView <feImage> intrinsic pixel dimensions ALWAYS cover the entire filtered element!
  const small = document.createElement('canvas');
  small.width = genW; small.height = genH;
  const sctx = small.getContext('2d');
  const img = sctx.createImageData(genW, genH);
  const data = img.data;
  function hash(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy);
    const c0 = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c0 - a) * uy + (a - b - c0 + d) * ux * uy;
  }
  for (let y = 0; y < genH; y++) {
    for (let x = 0; x < genW; x++) {
      let val = 0, amp = 0.5, f = freq, norm = 0;
      for (let o = 0; o < octaves; o++) {
        val += amp * vnoise(x * f, y * f);
        norm += amp; amp *= 0.5; f *= 2.02;
      }
      val = Math.max(0, Math.min(1, ((val / norm) - 0.5) * contrast + 0.5));
      const v = Math.round(val * 255);
      const idx = (y * genW + x) * 4;
      data[idx] = v; data[idx + 1] = Math.round(((v * 1.13) % 255)); data[idx + 2] = v; data[idx + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  if (outW === genW && outH === genH) return small.toDataURL('image/png');
  const full = document.createElement('canvas');
  full.width = outW; full.height = outH;
  const fctx = full.getContext('2d');
  fctx.imageSmoothingEnabled = true;
  fctx.drawImage(small, 0, 0, outW, outH);
  return full.toDataURL('image/png');
}

// Seamless high-DPI grayscale mottled foil tile for crisp Retina background-clip:text (zero container rasterization!)
function makeTextFoilTileUrl(size, seed) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const sBase = (seed * 2654435761) >>> 0;

  function h2(ix, iy, p, s) {
    const mx = ((ix % p) + p) % p;
    const my = ((iy % p) + p) % p;
    let n = (Math.imul(mx, 374761393) + Math.imul(my, 668265263) + s) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function pnoise(u, v, period, s) {
    const x = u * period, y = v * period;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = h2(ix, iy, period, s), b = h2(ix + 1, iy, period, s);
    const c0 = h2(ix, iy + 1, period, s), d = h2(ix + 1, iy + 1, period, s);
    return a + (b - a) * ux + (c0 - a) * uy + (a - b - c0 + d) * ux * uy;
  }
  function sstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  const inv = 1 / size;
  for (let y = 0; y < size; y++) {
    const v = y * inv;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const n1 = pnoise(u, v, 8,  sBase + 101);
      const n2 = pnoise(u, v, 24, sBase + 203);
      const n3 = pnoise(u, v, 64, sBase + 307);
      const patina = sstep(0.28, 0.72, n1 * 0.55 + n2 * 0.45);
      const flake  = sstep(0.24, 0.52, n2 * 0.45 + n3 * 0.55);
      const pit    = sstep(0.16, 0.34, n3);
      // Tonal mottling in [0.54 .. 1.00]: clearly visible weathered silver texture while keeping glyphs razor-sharp
      const lum = Math.max(0.52, Math.min(1.0, (0.68 + 0.32 * patina) * (0.76 + 0.24 * flake) * (0.86 + 0.14 * pit)));
      const g = Math.round(lum * 255);
      const idx = (y * size + x) * 4;
      data[idx] = g; data[idx + 1] = g; data[idx + 2] = g; data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

(function bakeSvgFilterTextures() {
  const specs = [
    ['feCloudBlue', 640, 480, 160, 120, 0.045, 4, 11, 1.35],
    ['feCloudRed',  640, 480, 160, 120, 0.045, 4, 41, 1.35],
    ['feWearRed',   640, 480, 160, 120, 0.32,  2, 19, 1.25],
    ['feCloudMp',   640, 480, 160, 120, 0.055, 4, 53, 1.35],
    ['feWearMp',    640, 480, 160, 120, 0.35,  2, 29, 1.2],
  ];
  for (const [id, ow, oh, gw, gh, fr, oct, sd, ct] of specs) {
    const el = document.getElementById(id);
    if (!el) continue;
    const url = makeNoiseDataUrl(ow, oh, gw, gh, fr, oct, sd, ct);
    el.setAttribute('href', url);
    el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
  }
  const tileUrl = makeTextFoilTileUrl(324, 17);
  fsBlue.style.setProperty('--foil-mottle', `url(${tileUrl})`);
})();

function createGlInkLayer(canvasId, plainSrc, artSrc, seed, opts = {}) {
  const silverFoil = !!opts.silverFoil;
  const canvas = document.getElementById(canvasId);
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, preserveDrawingBuffer: false });
  let curT = 0;

  if (!gl) {
    const ctx2 = canvas.getContext('2d');
    const imgArt = new Image();
    imgArt.src = artSrc;
    return {
      setT(t) {
        curT = Math.max(0, Math.min(1, t));
        ctx2.clearRect(0, 0, canvas.width, canvas.height);
        if (imgArt.complete && curT > 0.001) {
          ctx2.globalAlpha = curT;
          ctx2.drawImage(imgArt, 0, 0, canvas.width, canvas.height);
          ctx2.globalAlpha = 1;
        }
      }
    };
  }

  const vsSrc = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }`;
  const fsSrc = silverFoil ? `
    precision mediump float;
    uniform sampler2D u_plain;
    uniform sampler2D u_art;
    uniform float u_t;
    uniform float u_seed;
    varying vec2 v_uv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7)) + u_seed * 17.3) * 43758.5453123);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p *= 2.03;
        a *= 0.5;
      }
      return v;
    }
    vec3 applyWeatheredSilver(vec2 uv, vec3 baseRgb, vec3 artRgb) {
      float lPlain = dot(baseRgb, vec3(0.299, 0.587, 0.114));
      float lArt   = dot(artRgb,  vec3(0.299, 0.587, 0.114));
      float silverMask = smoothstep(0.05, 0.21, lArt - lPlain);
      if (silverMask < 0.005) return artRgb;

      // Static contrast-stretched 3-scale antique silver foil mottling on lines, ribbon, border & wreath
      float n1 = vnoise(uv * vec2(38.0, 28.5) + vec2(3.1, 7.4));
      float n2 = vnoise(uv * vec2(115.0, 86.0) + vec2(11.7, 2.3));
      float n3 = vnoise(uv * vec2(290.0, 218.0) + vec2(5.9, 17.1));
      float patina = smoothstep(0.28, 0.72, n1 * 0.55 + n2 * 0.45);
      float flake  = smoothstep(0.26, 0.50, n2 * 0.45 + n3 * 0.55);
      float pit    = smoothstep(0.18, 0.34, n3);
      float wearKeep = (0.54 + 0.46 * patina) * (0.52 + 0.48 * flake) * (0.72 + 0.28 * pit);
      return mix(baseRgb, artRgb, mix(1.0, wearKeep, silverMask));
    }
    void main() {
      vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
      vec4 baseCol = texture2D(u_plain, uv);
      if (u_t <= 0.001) {
        gl_FragColor = baseCol;
        return;
      }
      if (u_t >= 0.999) {
        vec4 artCol = texture2D(u_art, uv);
        gl_FragColor = vec4(applyWeatheredSilver(uv, baseCol.rgb, artCol.rgb), 1.0);
        return;
      }
      float n1 = fbm(uv * vec2(8.5, 6.4) + vec2(u_seed, u_seed * 0.7));
      float n2 = fbm(uv * vec2(21.0, 16.0) + vec2(n1 * 1.4));
      float field = n1 * 0.68 + n2 * 0.32;
      float spread = pow(1.0 - u_t, 1.45) * 0.0085;
      vec2 dispUv = clamp(uv + (vec2(n1, n2) - 0.5) * spread, 0.001, 0.999);
      vec4 artCol = texture2D(u_art, dispUv);
      vec3 foilRgb = applyWeatheredSilver(dispUv, baseCol.rgb, artCol.rgb);
      float thresh = 1.08 - u_t * 1.26;
      float alpha = smoothstep(thresh - 0.14, thresh + 0.10, field);
      gl_FragColor = vec4(mix(baseCol.rgb, foilRgb, alpha), 1.0);
    }` : `
    precision mediump float;
    uniform sampler2D u_plain;
    uniform sampler2D u_art;
    uniform float u_t;
    uniform float u_seed;
    varying vec2 v_uv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7)) + u_seed * 17.3) * 43758.5453123);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p *= 2.03;
        a *= 0.5;
      }
      return v;
    }
    void main() {
      vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
      vec4 baseCol = texture2D(u_plain, uv);
      if (u_t <= 0.001) {
        gl_FragColor = baseCol;
        return;
      }
      if (u_t >= 0.999) {
        gl_FragColor = texture2D(u_art, uv);
        return;
      }
      float n1 = fbm(uv * vec2(8.5, 6.4) + vec2(u_seed, u_seed * 0.7));
      float n2 = fbm(uv * vec2(21.0, 16.0) + vec2(n1 * 1.4));
      float field = n1 * 0.68 + n2 * 0.32;
      float spread = pow(1.0 - u_t, 1.45) * 0.0085;
      vec2 dispUv = clamp(uv + (vec2(n1, n2) - 0.5) * spread, 0.001, 0.999);
      vec4 artCol = texture2D(u_art, dispUv);
      float thresh = 1.08 - u_t * 1.26;
      float alpha = smoothstep(thresh - 0.14, thresh + 0.10, field);
      gl_FragColor = mix(baseCol, artCol, alpha);
    }`;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const locPos = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(locPos);
  gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

  const uPlain = gl.getUniformLocation(prog, 'u_plain');
  const uArt   = gl.getUniformLocation(prog, 'u_art');
  const uT     = gl.getUniformLocation(prog, 'u_t');
  const uSeed  = gl.getUniformLocation(prog, 'u_seed');
  gl.uniform1i(uPlain, 0);
  gl.uniform1i(uArt, 1);
  gl.uniform1f(uSeed, seed);

  let readyCount = 0;
  function loadTex(unit, src) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      readyCount++;
      if (readyCount >= 2) draw();
    };
    img.src = src;
    return tex;
  }
  loadTex(0, plainSrc);
  loadTex(1, artSrc);

  function draw() {
    if (readyCount < 2) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog);
    gl.uniform1f(uT, curT);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  return {
    setT(t) {
      curT = Math.max(0, Math.min(1, t));
      draw();
    }
  };
}

const glArtLayers = {
  ArtBlue: createGlInkLayer('glBlue', 'media/scroll-blue-plain.jpg', 'media/scroll-blue-constellations.jpg', 11.3, { silverFoil: true }),
  ArtRed:  createGlInkLayer('glRed',  'media/scroll-red-plain.jpg',  'media/scroll-red-pearblossom.jpg',    31.7),
};

function setMarauderInk(suffix, t) {
  const u = Math.max(0, Math.min(1, t));
  if (glArtLayers[suffix]) {
    glArtLayers[suffix].setT(u);
    return;
  }
  if (suffix === 'UiBlue') {
    const blueUi = document.querySelector('#fsBlue .blue-ui');
    if (blueUi) {
      if (u >= 0.999) {
        blueUi.style.filter = 'none';
        return;
      }
      blueUi.style.filter = 'url(#inkUiBlue)';
    }
  }
  if (suffix === 'MpPaper') {
    const mpEl = document.getElementById('mpPaper');
    if (mpEl) {
      if (u >= 0.999) {
        mpEl.style.filter = 'none';
        return;
      }
      mpEl.style.filter = 'url(#inkMpPaper)';
    }
  }
  const cm = document.getElementById('cm' + suffix);
  const dm = document.getElementById('dm' + suffix);
  if (!cm || !dm) return;
  const offset = -2.4 + u * 3.55;
  cm.setAttribute('values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.8 0 0 0 ${offset.toFixed(3)}`);
  const baseDisp = suffix === 'UiBlue' ? 0.0 : 1.1;
  const disp = baseDisp + Math.pow(1 - u, 1.5) * 6.2;
  dm.setAttribute('scale', disp.toFixed(2));
}

function animateMarauderInk(suffix, fromT, toT, durationMs) {
  return new Promise(res => {
    const t0 = performance.now();
    let frames = 0;
    function step(now) {
      frames++;
      const elapsed = now - t0;
      const raw = Math.min(1, elapsed / durationMs);
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      setMarauderInk(suffix, fromT + (toT - fromT) * eased);
      if (raw < 1) requestAnimationFrame(step);
      else {
        if (elapsed > 100) window.__lastInkFps = Math.round((frames * 1000) / elapsed);
        res();
      }
    }
    requestAnimationFrame(step);
  });
}

['ArtBlue', 'UiBlue', 'ArtRed', 'UiRed'].forEach(s => setMarauderInk(s, 0));

function loadReady(v, src) {
  return new Promise(res => {
    const done = () => res();
    v.addEventListener('canplay', done, { once: true });
    v.addEventListener('error', done, { once: true });
    v.src = src;
    v.load();
  });
}
function playEnd(v) {
  return new Promise(res => {
    let settled = false;
    const finish = () => { if (!settled) { settled = true; res(); } };
    try { v.currentTime = 0; } catch (_) {}
    v.addEventListener('ended', finish, { once: true });
    v.addEventListener('error', finish, { once: true });
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(finish);
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));

// ── Home Screen Real-Time 60fps 2.5D 34-Joint WebGL Cat Rig (Live2D / Spine Hybrid) ──
const catRig = (homeRigCanvas && window.createCatRig25D)
  ? window.createCatRig25D(homeRigCanvas, { baseUrl: 'media/rig/' })
  : null;
window.__catRig = catRig;

if (catRig) {
  catRig.onReady(() => {
    catRig.setProp(MODES[modeIdx].id);
    if (sceneState === 'home' && !busy && !document.hidden) {
      homeRigCanvas.style.opacity = '1';
      catRig.start();
    }
  });
}

// Gentle interactive life: hover scroll tassels -> pendulum swing + curious gaze; subtle mouse gaze
const hitBlueBtn = document.getElementById('hitBlue');
const hitRedBtn  = document.getElementById('hitRed');
if (hitBlueBtn && catRig) {
  hitBlueBtn.addEventListener('mouseenter', () => {
    if (sceneState === 'home' && !busy) {
      catRig.nudgeTassel('blue', 1.15);
      catRig.setPointerGaze(-0.75, -0.65);
    }
  });
}
if (hitRedBtn && catRig) {
  hitRedBtn.addEventListener('mouseenter', () => {
    if (sceneState === 'home' && !busy) {
      catRig.nudgeTassel('red', -1.15);
      catRig.setPointerGaze(0.75, -0.65);
    }
  });
}
if (homeStage && catRig) {
  homeStage.addEventListener('mousemove', e => {
    if (sceneState !== 'home' || busy) return;
    const r = homeStage.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    catRig.setPointerGaze(nx, ny);
  });
}

async function pauseRigForTransition() {
  if (!catRig) return;
  await catRig.easeToNeutral();
  catRig.pause();
  homeRigCanvas.style.opacity = '0';
}

function resumeHomeRig() {
  if (!catRig) return;
  if (sceneState !== 'home' || busy || document.hidden) return;
  catRig.setProp(MODES[modeIdx].id);
  if (catRig.isReady()) {
    homeRigCanvas.style.opacity = '1';
    catRig.start();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (catRig) catRig.pause();
  } else if (sceneState === 'home' && !busy) {
    resumeHomeRig();
  }
});

// ── 60fps Continuous Hardware-Decoded Waving Lucky Cat Video Loop ──
function startLuckyCatWave() {
  const el = document.getElementById('redLuckyCat');
  if (!el) return;
  try { el.currentTime = 0; } catch (_) {}
  el.classList.add('active');
  const p = el.play();
  if (p && typeof p.catch === 'function') p.catch(() => {});
}

function stopLuckyCatWave(hide = true) {
  const el = document.getElementById('redLuckyCat');
  if (!el) return;
  if (hide) el.classList.remove('active');
  try { el.pause(); } catch (_) {}
}

// ── Native 1152x864 @ 60fps Real-Time Scroll Pull & Roll-Up Choreography (0% blur, 0.0px handoff!) ──
const nativeScrollAssets = (function preloadNativeScrollAssets() {
  const specs = {
    plainBlue:  'media/scroll-blue-plain.jpg',
    plainRed:   'media/scroll-red-plain.jpg',
    rollerBlue: 'media/rig/roller-blue.png',
    rollerRed:  'media/rig/roller-red.png',
    tasselBlue: 'media/rig/tassel-blue.png',
    tasselRed:  'media/rig/tassel-red.png',
  };
  const imgs = {};
  const promises = [];
  for (const [k, src] of Object.entries(specs)) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    imgs[k] = img;
    promises.push(new Promise(res => {
      img.onload = res;
      img.onerror = res;
      img.src = src;
    }));
  }
  const ready = Promise.all(promises);
  return { imgs, ready };
})();

function renderNativeScrollFrame(color, t) {
  const ctx = scrollAnimCanvas.getContext('2d');
  const W = 1152, H = 864;
  const isRed = color === 'red';
  const side = isRed ? 1 : -1;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, u) => a + (b - a) * u;
  const sstep = (e0, e1, x) => {
    const u = clamp((x - e0) / (e1 - e0), 0, 1);
    return u * u * (3 - 2 * u);
  };
  const easeInOutCubic = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

  // Exact hanging scroll geometry in native 1152x864 bg-paper.jpg
  const scrollCx = isRed ? 864 : 286;
  const scrollW0 = 396;
  const scrollX0 = scrollCx - scrollW0 * 0.5;
  const scrollTopY = 90;
  const scrollHFull = 297; // exact 4:3 (396 * 864 / 1152)

  // Phase 1 (0..0.34): cat looks up & lifts paw to grip tassel
  // Phase 2 (0.34..1.0): cat pulls tassel down -> native 1152x864 scroll unrolls + smooth log-zoom push-in
  const u1 = clamp(t / 0.34, 0, 1);
  const reach = easeInOutCubic(u1);
  const u2 = clamp((t - 0.34) / 0.66, 0, 1);
  const unrollP = easeInOutCubic(clamp(u2 * 1.04, 0, 1));
  const camP = sstep(0.10, 1.0, u2);

  // Unrolling scroll bottom in world 1152x864 coords
  const scrollBottomY = lerp(108, scrollTopY + scrollHFull, unrollP);
  const scrollWorldH = Math.max(0, scrollBottomY - scrollTopY);

  // Cat paw smoothly arcs up to grip tassel cord, then pulls downward with roller
  const pawStartX = isRed ? 792 : 360;
  const pawStartY = 656;
  const pawGripX = scrollCx + side * 6;
  const pawGripY = 356;
  const pawArcOut = Math.sin(u1 * Math.PI) * side * 34;
  let pawX, pawY;
  if (u2 <= 0) {
    pawX = lerp(pawStartX, pawGripX, reach) + pawArcOut;
    pawY = lerp(pawStartY, pawGripY, reach);
  } else {
    // Tug smoothly downward as scroll unrolls
    const tugTargetY = Math.min(640, scrollBottomY + 248 - unrollP * 115);
    pawX = pawGripX + side * Math.sin(u2 * Math.PI) * 8;
    pawY = lerp(pawGripY, tugTargetY, sstep(0.0, 0.85, u2));
  }

  // Head & eyes look eagerly up at scroll, then follow it downward
  const lookUp = reach * (1.0 - sstep(0.05, 0.78, u2) * 0.65);
  const headLookX = reach * side;
  const hideTassel = t > 0.24;

  if (catRig && catRig.isReady()) {
    catRig.renderScrollPose({
      color,
      armLift: reach,
      pawX,
      pawY,
      hideTassel,
      breath: 0.25 * reach,
      headYaw: headLookX * 0.16,
      headPitch: -0.15 * lookUp + 0.03 * u2,
      headRoll: -headLookX * 0.055,
      headTx: headLookX * 10,
      headTy: -9 * lookUp,
      gazeX: headLookX * 0.82,
      gazeY: -0.88 * lookUp + 0.18 * u2,
      earLDroop: -0.06 * reach,
      earRDroop: -0.06 * reach,
      tBlueAng: (!isRed && !hideTassel) ? Math.sin(u1 * Math.PI) * 0.12 : 0,
      tRedAng:  (isRed  && !hideTassel) ? -Math.sin(u1 * Math.PI) * 0.12 : 0,
    });
  }

  // Smooth exponential camera homography: (0,0,1152,864) -> (scrollX0,scrollTopY,396,297)
  const maxZoom = W / scrollW0;
  const zoom = Math.pow(maxZoom, camP);
  const camW = W / zoom;
  const camH = H / zoom;
  const k = (1.0 - 1.0 / zoom) / (1.0 - 1.0 / maxZoom);
  const camX = scrollX0 * k;
  const camY = scrollTopY * k;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Background + live native 1152x864 WebGL cat rig (fallback to HD poster if rig is not yet ready)
  if (camP < 0.999) {
    const bgSource = (catRig && catRig.isReady()) ? homeRigCanvas : homePoster;
    ctx.drawImage(bgSource, camX, camY, camW, camH, 0, 0, W, H);
  }

  const plainImg  = isRed ? nativeScrollAssets.imgs.plainRed  : nativeScrollAssets.imgs.plainBlue;
  const rollerImg = isRed ? nativeScrollAssets.imgs.rollerRed : nativeScrollAssets.imgs.rollerBlue;
  const tasselImg = isRed ? nativeScrollAssets.imgs.tasselRed : nativeScrollAssets.imgs.tasselBlue;

  // Screen-space scroll rect
  const sx0 = (scrollX0 - camX) * zoom;
  const sy0 = (scrollTopY - camY) * zoom;
  const sw  = scrollW0 * zoom;
  const sh  = scrollWorldH * zoom;
  const rollerSy = sy0 + sh;
  const scx = sx0 + sw * 0.5;

  // 2. Dynamic taut silk cord + tassel once cat grips/pulls
  if (hideTassel && camP < 0.96) {
    const pawSx = (pawX - camX) * zoom;
    const pawSy = (pawY - camY) * zoom;
    const cordStartY = u2 > 0 ? rollerSy : ((114 - camY) * zoom);
    const gripFactor = sstep(0.24, 0.34, t);
    const knotSx = lerp(scx, pawSx, gripFactor * 0.92);
    const knotSy = lerp((132 - camY) * zoom, pawSy - 10 * zoom, gripFactor);

    // Hand-drawn cord
    ctx.save();
    ctx.strokeStyle = isRed ? '#7b281c' : '#223650';
    ctx.lineWidth = Math.max(2.2, 3.4 * zoom);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(scx, cordStartY);
    ctx.quadraticCurveTo((scx + knotSx) * 0.5, (cordStartY + knotSy) * 0.5 + 8 * zoom * (1 - gripFactor), knotSx, knotSy);
    ctx.stroke();

    // Native HD tassel hanging from knot
    if (tasselImg && tasselImg.complete && tasselImg.naturalWidth > 0) {
      const tw = 48 * zoom;
      const th = 100 * zoom;
      ctx.translate(knotSx, knotSy - 10 * zoom);
      ctx.rotate(side * -0.06 * (1 - camP));
      ctx.drawImage(tasselImg, -tw * 0.5, 0, tw, th);
    }
    ctx.restore();
  }

  // 3. Unrolling native 1152x864 parchment + curl shading + native 1152x70 wooden roller
  if (u2 > 0.001 && plainImg && plainImg.complete && plainImg.naturalWidth > 0) {
    const edgeFade = 1.0 - sstep(0.84, 0.995, camP);

    // Soft cast shadow behind unrolling sheet & roller (CoreGraphics GPU shadowBlur)
    if (edgeFade > 0.01) {
      ctx.save();
      ctx.shadowColor = `rgba(18, 16, 14, ${(0.34 * edgeFade).toFixed(3)})`;
      ctx.shadowBlur = 18 * Math.min(2, zoom);
      ctx.shadowOffsetX = 4 * zoom;
      ctx.shadowOffsetY = 10 * zoom;
      ctx.fillStyle = isRed ? '#8f2918' : '#102138';
      ctx.fillRect(sx0 + 2, sy0, Math.max(1, sw - 4), Math.max(1, sh));
      ctx.restore();
    }

    // Bottom-anchored 1:1 slice from native 1152x864 scroll-{color}-plain.jpg (ZERO blur, ZERO drift!)
    if (t >= 0.999) {
      ctx.drawImage(plainImg, 0, 0, W, H);
    } else {
      const srcH = clamp((scrollWorldH / scrollHFull) * H, 1, H);
      ctx.drawImage(plainImg, 0, H - srcH, W, srcH, sx0, sy0, sw, sh);

      // Subtle cylindrical roll-curl shadow just above the bottom roller & crisp ink margins
      if (edgeFade > 0.01) {
        const curlH = Math.min(sh * 0.35, 36 * zoom);
        const grad = ctx.createLinearGradient(0, rollerSy - curlH, 0, rollerSy);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(10, 12, 22, ${(0.34 * edgeFade).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(sx0, rollerSy - curlH, sw, curlH);

        ctx.strokeStyle = `rgba(38, 28, 22, ${(0.72 * edgeFade).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, 2.2 * zoom);
        ctx.beginPath();
        ctx.moveTo(sx0 + 1, sy0);
        ctx.lineTo(sx0 + 1, rollerSy);
        ctx.moveTo(sx0 + sw - 1, sy0);
        ctx.lineTo(sx0 + sw - 1, rollerSy);
        ctx.stroke();
      }
    }

    // Native 1152x70 hand-painted wooden roller gliding down and smoothly off-frame
    if (rollerImg && rollerImg.complete && rollerImg.naturalWidth > 0 && camP < 0.995) {
      const rw = sw * 1.215;
      const rh = rw * (70 / 1152);
      const ry = rollerSy - rh * 0.44;
      if (ry < H + 4) {
        ctx.save();
        ctx.globalAlpha = 1.0 - sstep(0.92, 0.995, camP);
        ctx.drawImage(rollerImg, scx - rw * 0.5, ry, rw, rh);
        ctx.restore();
      }
    }
  }
}

async function playNativeScrollTransition(color, direction) {
  await nativeScrollAssets.ready;
  const isPull = direction === 'pull';
  const durationMs = isPull ? 1240 : 840;
  renderNativeScrollFrame(color, isPull ? 0 : 1);
  scrollAnimCanvas.style.opacity = '1';

  return new Promise(res => {
    const t0 = performance.now();
    function step(now) {
      const raw = Math.min(1, (now - t0) / durationMs);
      const t = isPull ? raw : (1 - raw);
      renderNativeScrollFrame(color, t);
      if (raw < 1) {
        requestAnimationFrame(step);
      } else {
        res();
      }
    }
    requestAnimationFrame(step);
  });
}

// ── L2 / R2: Native 1152x864 @ 60fps Cat Tassel-Pull & Push-In -> GPU Marauder's Map Fractal Ink-Bleed ──
async function openScroll(color) {
  if (busy) return;
  if (sceneState === 'topdown') return;
  const targetState = color === 'blue' ? 'blueScroll' : 'redScroll';
  if (sceneState === targetState) return closeScroll();
  if (sceneState === 'blueScroll' || sceneState === 'redScroll') return;
  busy = true;
  if (catRig) {
    await catRig.easeToNeutral();
    catRig.pause();
  }
  const target = color === 'blue' ? fsBlue : fsRed;
  const cap = color === 'blue' ? 'Blue' : 'Red';
  setMarauderInk('Art' + cap, 0);
  setMarauderInk('Ui' + cap, 0);
  if (color === 'red') stopLuckyCatWave(true);
  target.classList.remove('open');

  await playNativeScrollTransition(color, 'pull');

  target.classList.add('open');
  await wait(30);
  scrollAnimCanvas.style.opacity = '0';

  const pArt = animateMarauderInk('Art' + cap, 0, 1, 960);
  await wait(300);
  if (color === 'red') startLuckyCatWave();
  const pUi = animateMarauderInk('Ui' + cap, 0, 1, 860);
  await Promise.all([pArt, pUi]);

  if (color === 'red') {
    buildAndUpdateWaterClock();
    const petals = document.getElementById('redPetalsLayer');
    if (petals) petals.classList.add('active');
  }

  sceneState = targetState;
  busy = false;
}

async function closeScroll() {
  if (busy) return;
  if (sceneState !== 'blueScroll' && sceneState !== 'redScroll') return;
  busy = true;
  const color = sceneState === 'blueScroll' ? 'blue' : 'red';
  const cap = color === 'blue' ? 'Blue' : 'Red';
  const target = color === 'blue' ? fsBlue : fsRed;

  if (color === 'red') {
    stopLuckyCatWave(true);
    const petals = document.getElementById('redPetalsLayer');
    if (petals) petals.classList.remove('active');
  }

  const pUi = animateMarauderInk('Ui' + cap, 1, 0, 520);
  await wait(160);
  const pArt = animateMarauderInk('Art' + cap, 1, 0, 580);
  await Promise.all([nativeScrollAssets.ready, pUi, pArt]);

  renderNativeScrollFrame(color, 1);
  scrollAnimCanvas.style.opacity = '1';
  target.classList.remove('open');
  await playNativeScrollTransition(color, 'rollup');
  if (catRig) catRig.clearScrollPose(color);
  scrollAnimCanvas.style.opacity = '0';

  sceneState = 'home';
  busy = false;
  resumeHomeRig();
}

// ── L1 / R1: 1152x864 Zero-Jump Zero-Occlusion Prop Toss & Fetch ──
async function switchProp(delta) {
  if (busy || sceneState !== 'home') return;
  busy = true;
  await pauseRigForTransition();
  const from = MODES[modeIdx];
  const nextIdx = (modeIdx + delta + MODES.length) % MODES.length;
  const to = MODES[nextIdx];
  await Promise.all([
    loadReady(homeV1, `media/prop-${from.id}-toss.mp4`),
    loadReady(homeV2, `media/prop-${to.id}-fetch.mp4`),
  ]);
  homeV1.style.opacity = '1'; homeV2.style.opacity = '0';
  await playEnd(homeV1);
  modeIdx = nextIdx;
  homePoster.src = to.id === 'compass'
    ? 'media/home-dual-scrolls.jpg'
    : `media/home-${to.id}.jpg`;
  if (catRig) catRig.setProp(to.id);
  homeV2.style.opacity = '1'; homeV1.style.opacity = '0';
  await playEnd(homeV2);
  homeV2.style.opacity = '0';
  busy = false;
  resumeHomeRig();
}

// ── A / B: Hand-Drawn Nano Banana 48fps Camera Crane-Up / Crane-Down Arcs ──
async function enterTopdown() {
  if (busy) return;
  if (sceneState === 'blueScroll' || sceneState === 'redScroll') return;
  if (sceneState === 'topdown') {
    if (MODES[modeIdx].id === 'tarot') drawNextTarot();
    else if (MODES[modeIdx].id === 'compass') selectMingpanProp(MP_ORDER[mpCursorIdx], true);
    return;
  }
  busy = true;
  await pauseRigForTransition();
  const mode = MODES[modeIdx];
  await loadReady(scrollAnimV, `media/camera-${mode.id}-enter.mp4`);
  scrollAnimV.style.opacity = '1';
  await playEnd(scrollAnimV);
  if (mode.id === 'compass') setMarauderInk('MpPaper', 0);
  document.getElementById(mode.tdId).classList.add('active');
  await wait(30);
  scrollAnimV.style.opacity = '0';
  if (mode.id === 'compass') await animateMarauderInk('MpPaper', 0, 1, 820);
  sceneState = 'topdown';
  busy = false;
}

async function leaveToHome() {
  if (busy) return;
  if (sceneState === 'blueScroll' || sceneState === 'redScroll') return closeScroll();
  if (sceneState !== 'topdown') return;
  busy = true;
  const mode = MODES[modeIdx];
  if (mode.id === 'compass') await animateMarauderInk('MpPaper', 1, 0, 320);
  await loadReady(scrollAnimV, `media/camera-${mode.id}-leave.mp4`);
  scrollAnimV.style.opacity = '1';
  document.getElementById(mode.tdId).classList.remove('active');
  await playEnd(scrollAnimV);
  scrollAnimV.style.opacity = '0';
  sceneState = 'home';
  busy = false;
  resumeHomeRig();
}

// ── Mode 1: Mingpan Desk-Prop Selection + Traditional Chinese Monochrome Brush Marauder's Map Scroll ──
const MP_ORDER = ['bazi', 'liuyao', 'meihua', 'qimen'];
let mpActiveKey = 'bazi';
let mpCursorIdx = 0;
let mpInkBusy = false;

const MP_DATA = {
  bazi: {
    title: '四柱八字 · 丙午冬月申時', sub: '日主丁火',
    items: [
      { k: '年柱 劫財', v: '丙午', s: '火旺', tip: '丙午年柱：火氣充沛、性格熱忱直爽，早年行動力強，適合靠創意與人緣打開局面。' },
      { k: '月柱 正財', v: '庚子', s: '金水', tip: '庚子月柱：金生水潤，做事注重實際與分寸，懂得把想法沉澱為長期積累。' },
      { k: '日柱 日主', v: '丁巳', s: '燈火', tip: '丁巳日柱：外柔內明、洞察力細膩，遇到複雜問題習慣先冷靜思考再精準出手。' },
      { k: '時柱 正財', v: '戊申', s: '土金', tip: '戊申時柱：務實穩健，收尾執行力好，越到後期越容易把事情落成可複用的成果。' },
    ],
    summary: '五行結構：火三成二 · 金二成四 · 土二成 · 水一成六 · 木八分。宜親近草木閱讀，晨間散步以平衡心氣。'
  },
  liuyao: {
    title: '六爻起卦 · 雷火豐之澤雷隨', sub: '坎宮 · 世五應二',
    items: [
      { k: '本卦', v: '雷火豐', s: '明動盛大', tip: '雷火豐：雷電交作、光明盛大，代表當前事務正處勢頭最足、資訊最明朗的階段，宜果斷推進核心目標。' },
      { k: '動爻', v: '三爻動', s: '兄弟化官', tip: '三爻發動：過程中會有協作磨合或臨時插曲，但只要定好邊界與分工，反而能把阻力轉為助力。' },
      { k: '變卦', v: '澤雷隨', s: '順勢而行', tip: '澤雷隨：順應節拍、靈活調整，不必執著於最初的單一路徑，順著回饋微調會更省力。' },
      { k: '用神', v: '父母申', s: '文書吉', tip: '父母爻旺相：利方案定稿、設計交付、學習考證與契約溝通。' },
    ],
    summary: '斷語要旨：大勢明亮可行，重在順勢精簡步驟，切忌於細枝末節反覆內耗。'
  },
  meihua: {
    title: '梅花易數 · 澤火革', sub: '體兌金 · 用離火',
    items: [
      { k: '主卦', v: '澤火革', s: '革故鼎新', tip: '澤火革：水火相激而求變，正是推翻舊方案、把體驗升級到新形態的好時機。' },
      { k: '互卦', v: '天風姤', s: '不期而遇', tip: '天風姤：推進途中容易遇到意外靈感或關鍵好幫手，保持開放接納。' },
      { k: '變卦', v: '澤山咸', s: '感應共鳴', tip: '澤山咸：結果講究「有感而應」，作品做出來最容易直擊人心、引發共鳴。' },
      { k: '體用', v: '火剋金', s: '先難後成', tip: '用火剋體金：前期打磨需要花點工夫，熬過淬煉後成色極佳。' },
    ],
    summary: '斷語要旨：宜大膽革故升級，前期細細淬煉到位，成器之後自能引發直覺共鳴。'
  },
  qimen: {
    title: '奇門遁甲 · 陰遁七局', sub: '值符天輔 · 值使杜門',
    items: [
      { k: '離九宮', v: '天輔景', s: '文昌顯象', tip: '離九宮值符天輔配景門：極利視覺設計、品牌展示、畫稿呈現與創意提案，作品容易一眼出彩。' },
      { k: '坤二宮', v: '杜門辛', s: '專注閉關', tip: '值使落坤二杜門：適合安靜專注打磨核心技術細節，先做扎實再對外發布。' },
      { k: '乾六宮', v: '開門丙', s: '順遂開啟', tip: '乾六宮見開門：對外合作、發布上線或開啟新階段都很順暢。' },
      { k: '馬星', v: '寅馬動', s: '推進加速', tip: '驛馬在寅：事情不會停滯太久，很快就會迎來下一波推進節奏。' },
    ],
    summary: '斷語要旨：離九文昌顯象，坤二靜心打磨，正合先精修原型而後驚豔亮相之局。'
  }
};

function renderMingpanContent(key) {
  const d = MP_DATA[key];
  const box = document.getElementById('mpPaper');
  box.innerHTML = `
    <div>
      <div class="mp-title">
        <span class="mp-title-main">${d.title}</span>
        <span class="mp-title-sub">${d.sub}</span>
      </div>
      <div class="mp-grid">
        ${d.items.map((it, idx) => `
          <div class="hover-node${idx === 0 ? ' focused' : ''}" data-tip="${it.tip}" data-name="${it.v}">
            <div class="k">${it.k}</div><div class="v">${it.v}</div><div class="s">${it.s}</div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="mp-summary">${d.summary}</div>
  `;
  const setTip = el => {
    box.querySelectorAll('.hover-node').forEach(n => n.classList.remove('focused'));
    el.classList.add('focused');
    document.getElementById('mpBadge').textContent = el.dataset.name;
    document.getElementById('mpExplain').textContent = el.dataset.tip;
  };
  box.querySelectorAll('.hover-node').forEach(el => {
    el.addEventListener('mouseenter', () => setTip(el));
    el.addEventListener('click', () => setTip(el));
  });
  setTip(box.querySelector('.hover-node'));
}

function updateMpPropCursor(idx) {
  mpCursorIdx = idx;
  const key = MP_ORDER[idx];
  document.querySelectorAll('#tdCompass .mp-prop-btn').forEach(btn => {
    btn.classList.toggle('cursor-on', btn.dataset.mp === key);
    btn.classList.toggle('selected', btn.dataset.mp === mpActiveKey);
  });
}

async function selectMingpanProp(key, animate = true) {
  if (mpInkBusy) return;
  const idx = MP_ORDER.indexOf(key);
  if (idx >= 0) mpCursorIdx = idx;
  if (key === mpActiveKey && animate) {
    updateMpPropCursor(mpCursorIdx);
    return;
  }
  mpActiveKey = key;
  updateMpPropCursor(mpCursorIdx);
  if (!animate) {
    renderMingpanContent(key);
    return;
  }
  mpInkBusy = true;
  await animateMarauderInk('MpPaper', 1, 0, 280);
  renderMingpanContent(key);
  await animateMarauderInk('MpPaper', 0, 1, 760);
  mpInkBusy = false;
}

document.querySelectorAll('#tdCompass .mp-prop-btn').forEach((btn, idx) => {
  btn.addEventListener('mouseenter', () => updateMpPropCursor(idx));
  btn.addEventListener('click', () => selectMingpanProp(btn.dataset.mp, true));
});
renderMingpanContent('bazi');
updateMpPropCursor(0);

// ── Mode 2: Crystal Ball Horoscope & Four Elements ──
const ELEM_TIPS = {
  fire:  ['火象 · 35%', '行动与灵感引擎：热情、直觉快、敢于率先试错。保持有创造性的目标就能持续发光。'],
  earth: ['土象 · 28%', '落地与秩序根基：务实、重质感、追求把想法做成拿在手里踏实的作品。'],
  air:   ['风象 · 22%', '思考与联结天线：善于跨界联想、抽丝剥茧看清结构，也擅长用简洁有趣的体验打动他人。'],
  water: ['水象 · 15%', '共情与审美感知：对氛围、情绪与细节温度极其敏感；适度留白与独处能快速回血。'],
};
function renderOrb(tab) {
  const box = document.getElementById('orbPaper');
  if (tab === 'daily') {
    box.innerHTML = `
      <div>
        <div style="font-weight:800;font-size:14px;color:#4a3569;margin-bottom:4px">✨ 今日星象 · 射手座</div>
        <div style="font-size:11px;color:#6f6457;margin-bottom:8px">2026-12-09 · 朔月新启</div>
        <div class="bar-row"><span style="width:34px">整体</span><div class="bar-track"><div class="bar-fill" style="width:88%;background:#7c5ca8"></div></div><b>88</b></div>
        <div class="bar-row"><span style="width:34px">灵感</span><div class="bar-track"><div class="bar-fill" style="width:94%;background:#c97834"></div></div><b>94</b></div>
        <div class="bar-row"><span style="width:34px">情感</span><div class="bar-track"><div class="bar-fill" style="width:80%;background:#b8526c"></div></div><b>80</b></div>
        <div class="bar-row"><span style="width:34px">稳健</span><div class="bar-track"><div class="bar-fill" style="width:76%;background:#3c756c"></div></div><b>76</b></div>
      </div>
      <div style="font-size:11px;color:#4a3f33;border-top:1px dashed #c8b694;padding-top:6px;"><b>今日关键词：</b>视野打开<br>适合拍板大框架、清理多余枝节，傍晚灵感尤佳。</div>
    `;
    document.getElementById('orbBadge').textContent = '当日星座运势';
    document.getElementById('orbExplain').textContent = '今日太阳与新月同落火象，创意执行力极高；悬停左侧四角火/土/风/水徽记可看详细解读。';
  } else {
    box.innerHTML = `
      <div>
        <div style="font-weight:800;font-size:13.5px;color:#4a3569;margin-bottom:4px">🌌 本命四象人生分析</div>
        <div style="font-size:11px;color:#6f6457;margin-bottom:8px">示例生日：1994-12-09 · 太阳射手</div>
        <div class="bar-row"><span style="width:34px">🔥火</span><div class="bar-track"><div class="bar-fill" style="width:35%;background:#cf5b36"></div></div><b>35%</b></div>
        <div class="bar-row"><span style="width:34px">⛰土</span><div class="bar-track"><div class="bar-fill" style="width:28%;background:#8b7245"></div></div><b>28%</b></div>
        <div class="bar-row"><span style="width:34px">🍃风</span><div class="bar-track"><div class="bar-fill" style="width:22%;background:#4e8098"></div></div><b>22%</b></div>
        <div class="bar-row"><span style="width:34px">💧水</span><div class="bar-track"><div class="bar-fill" style="width:15%;background:#5b5ea6"></div></div><b>15%</b></div>
      </div>
      <div style="font-size:11px;color:#4a3f33;border-top:1px dashed #c8b694;padding-top:6px;"><b>人生底色：</b>火土双核驱动——既有探索者的先锋热情，又能沉下心把构想落地成器。</div>
    `;
    document.getElementById('orbBadge').textContent = '本命四象';
    document.getElementById('orbExplain').textContent = '火象(35%)主导行动力，土象(28%)守住品质底线；悬停左侧四角元素徽记查看详细人生剖析。';
  }
}
document.querySelectorAll('#orbSubNav .sub-pill').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('#orbSubNav .sub-pill').forEach(x => x.classList.toggle('active', x === b));
    renderOrb(b.dataset.orb);
  };
});
document.querySelectorAll('.elem-btn').forEach(btn => {
  const show = () => {
    document.querySelectorAll('.elem-btn').forEach(x => x.classList.remove('focused'));
    btn.classList.add('focused');
    const [badge, text] = ELEM_TIPS[btn.dataset.elem];
    document.getElementById('orbBadge').textContent = badge;
    document.getElementById('orbExplain').textContent = text;
  };
  btn.addEventListener('mouseenter', show);
  btn.addEventListener('click', show);
});
renderOrb('daily');

// ── Mode 3: Tarot ──
const TAROT_DRAWS = [
  { slot: '现况', name: 'XVII 星星', orient: '正位', tip: '星星正位：你正走在清晰、治愈且充满希望的轨道上，之前的坚持已经开始凝聚成稳定风格。' },
  { slot: '阻力', name: '圣杯王牌',  orient: '逆位', tip: '圣杯王牌逆位：小心因追求完美而迟迟不愿展示，或把过多元素一次塞进同一屏。' },
  { slot: '下一步', name: '宝剑六',  orient: '正位', tip: '宝剑六正位：平稳过渡到下一阶段——保留已验证好用的核心体验，轻装航向完整实现。' },
];
let tarotCount = 0;
function renderTarot() {
  const fan = document.getElementById('tarotFan');
  const slots = document.getElementById('tarotSlots');
  fan.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const b = document.createElement('button');
    b.className = 'fan-card-btn';
    b.title = '点击或按 A 抽出一张牌';
    b.onclick = () => drawNextTarot();
    fan.appendChild(b);
  }
  slots.innerHTML = '';
  TAROT_DRAWS.forEach((c, idx) => {
    const div = document.createElement('div');
    const rev = idx < tarotCount;
    div.className = 'slot-card' + (rev ? ' revealed' : '');
    div.innerHTML = rev
      ? `<div style="font-size:10px;color:#8c5620">${c.slot}</div><div style="font-weight:800;font-size:13px;margin:4px 0">${c.name}</div><div style="font-size:10.5px;color:#28595b">${c.orient}</div>`
      : `<div style="opacity:0.75">${c.slot}</div>`;
    if (rev) {
      const show = () => {
        slots.querySelectorAll('.slot-card').forEach(x => x.classList.remove('focused'));
        div.classList.add('focused');
        document.getElementById('tarotBadge').textContent = `${c.slot} · ${c.name}（${c.orient}）`;
        document.getElementById('tarotExplain').textContent = c.tip;
      };
      div.addEventListener('mouseenter', show);
      div.addEventListener('click', show);
    }
    slots.appendChild(div);
  });
}
function drawNextTarot() {
  if (tarotCount >= 3) return;
  tarotCount++;
  renderTarot();
  const c = TAROT_DRAWS[tarotCount - 1];
  document.getElementById('tarotBadge').textContent = `${c.slot} · ${c.name}（${c.orient}）`;
  document.getElementById('tarotExplain').textContent = c.tip;
}
document.getElementById('tarotResetBtn').onclick = () => {
  tarotCount = 0;
  renderTarot();
  document.getElementById('tarotBadge').textContent = '塔罗指引';
  document.getElementById('tarotExplain').textContent = '已重新洗牌！在上方牌扇点选（或按 A）依次抽出 3 张牌。';
};
renderTarot();

// ── Unified Action Dispatcher (called by both Native Rust Gamepad `gilrs` and Keyboard!) ──
function press(action) {
  if (sceneState === 'topdown' && MODES[modeIdx].id === 'compass') {
    const row = Math.floor(mpCursorIdx / 2), col = mpCursorIdx % 2;
    if (action === 'left' || action === 'right') { updateMpPropCursor(row * 2 + (1 - col)); return; }
    if (action === 'up' || action === 'down') { updateMpPropCursor((1 - row) * 2 + col); return; }
    if (action === 'a') { selectMingpanProp(MP_ORDER[mpCursorIdx], true); return; }
  }
  if (action === 'l2') openScroll('blue');
  else if (action === 'r2') openScroll('red');
  else if (action === 'l1') switchProp(-1);
  else if (action === 'r1') switchProp(1);
  else if (action === 'left' && sceneState === 'home') switchProp(-1);
  else if (action === 'right' && sceneState === 'home') switchProp(1);
  else if (action === 'a') enterTopdown();
  else if (action === 'b') leaveToHome();
}
window.press = press;

document.getElementById('hitBlue').onclick = () => press('l2');
document.getElementById('hitRed').onclick = () => press('r2');

document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) {
    if (e.metaKey && ['q', 'w'].includes(e.key.toLowerCase())) {
      window.ipc?.postMessage('close');
    }
    return;
  }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  const k = e.key.toLowerCase();
  if (e.key === 'ArrowRight' || k === 'd') { e.preventDefault(); press('right'); }
  else if (e.key === 'ArrowLeft')          { e.preventDefault(); press('left'); }
  else if (e.key === 'ArrowDown' || k === 's') { e.preventDefault(); press('down'); }
  else if (e.key === 'ArrowUp' || k === 'w')   { e.preventDefault(); press('up'); }
  else if (k === 'z') { e.preventDefault(); press('l2'); }
  else if (k === 'c') { e.preventDefault(); press('r2'); }
  else if (k === 'q') { e.preventDefault(); press('l1'); }
  else if (k === 'e') { e.preventDefault(); press('r1'); }
  else if (e.key === 'Enter' || k === 'a' || e.key === ' ') { e.preventDefault(); press('a'); }
  else if (e.key === 'Escape' || k === 'b' || e.key === 'Backspace') { e.preventDefault(); press('b'); }
});

// Start the real-time 60fps 2.5D multi-joint Home rig immediately on launch
resumeHomeRig();
