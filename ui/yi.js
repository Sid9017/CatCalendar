
"use strict";
/* ══════════════════ 基础表 ══════════════════ */
const GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
const WX_G = {甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水'};
const WX_Z = {子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水'};
const WX_CLS = {木:'wx-mu',火:'wx-huo',土:'wx-tu',金:'wx-jin',水:'wx-shui'};
const SHENG = {木:'火',火:'土',土:'金',金:'水',水:'木'}, KE = {木:'土',土:'水',水:'火',火:'金',金:'木'};
const wxOf = c => WX_G[c] || WX_Z[c];
const gz60 = s => { const g = GAN.indexOf(s[0]), z = ZHI.indexOf(s[1]); for (let k = 0; k < 60; k++) if (k % 10 === g && k % 12 === z) return k; return -1; };
const gzName = k => GAN[k % 10] + ZHI[k % 12];
const CN_DIGITS = '零壹贰叁肆伍陆柒捌玖';
const cnYear = year => Array.from(String(year), digit => CN_DIGITS[digit]).join('');
// Counts displayed here are ages, ordinals or calendar counts below one hundred.
function cnCount(n) {
  if (n < 10) return CN_DIGITS[n];
  return CN_DIGITS[Math.floor(n / 10)] + '拾' + (n % 10 ? CN_DIGITS[n % 10] : '');
}
const cnDateText = text => text.replace(/[零〇一二三四五六七八九十廿卅]/g, c =>
  ({'〇':'零','十':'拾','廿':'贰拾','卅':'叁拾'})[c] || CN_DIGITS['零一二三四五六七八九'.indexOf(c)]);
const castStage = n => n === 6 ? '成卦' : `第${cnCount(n + 1)}爻`;
const pad2 = n => String(n).padStart(2, '0');
const $ = (s, r = document) => r.querySelector(s);
const ease = {
  outCubic: t => 1 - Math.pow(1 - t, 3), outQuart: t => 1 - Math.pow(1 - t, 4),
  inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
};
function tween(ms, fn, ez = ease.inOutCubic) {
  return new Promise(res => { const t0 = performance.now();
    const f = now => { const t = Math.min(1, (now - t0) / ms); fn(ez(t), t); t < 1 ? requestAnimationFrame(f) : res(); };
    requestAnimationFrame(f); });
}
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ══════════════════ 噪声与宣纸 ══════════════════ */
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
function valueNoise(w, h, cell, seed) {
  const r = rng(seed), gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2, g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const gy = y / cell, y0 = gy | 0; let fy = gy - y0; fy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < w; x++) { const gx = x / cell, x0 = gx | 0; let fx = gx - x0; fx = fx * fx * (3 - 2 * fx);
      const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
      out[y * w + x] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy; } }
  return out;
}
function fbm(w, h, seed, base) {
  const out = new Float32Array(w * h); let amp = 1, tot = 0;
  for (let o = 0; o < 4; o++) { const n = valueNoise(w, h, Math.max(1, base / (1 << o)), seed + o * 97);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp; tot += amp; amp *= .5; }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
function makePaper(W = 640, H = 480, seed = 7) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#ecdfbf'; g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H), d = img.data, r = rng(seed);
  const lo = fbm(W / 4 | 0, H / 4 | 0, seed, 24), hi = valueNoise(W, H, 3, seed + 5), lw = W / 4 | 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, v = lo[(y >> 2) * lw + (x >> 2)], f = hi[y * W + x];
    const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2), vig = Math.max(0, Math.hypot(dx * .9, dy) - .55) * 34;
    const k = (v - .5) * 26 + (f - .5) * 7 + (r() - .5) * 5;
    d[i] += k - vig * .7; d[i + 1] += k * .95 - vig; d[i + 2] += k * .8 - vig * 1.5;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 900; i++) {
    const x = r() * W, y = r() * H, l = 3 + r() * 14, a = r() * Math.PI;
    g.strokeStyle = r() < .55 ? `rgba(122,96,58,${.05 + r() * .08})` : `rgba(255,251,238,${.12 + r() * .2})`;
    g.lineWidth = .4 + r() * .6; g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l / 2 + (r() - .5) * 4, y + Math.sin(a) * l / 2 + (r() - .5) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return c.toDataURL('image/jpeg', .92);
}

/* ══════════════════ 水墨晕染转场 ══════════════════ */
const NW = 160, NH = 120;
const inkFibres = fbm(NW, NH, 11, 22);
const inkGrain = valueNoise(NW, NH, 3, 23);

function inkSurface() {
  const canvas = document.createElement('canvas');
  canvas.width = NW;
  canvas.height = NH;
  const context = canvas.getContext('2d');
  return { canvas, context, image: context.createImageData(NW, NH) };
}

function smoothInk(value) {
  const n = Math.min(1, Math.max(0, value));
  return n * n * (3 - 2 * n);
}

function paintMask(page, surface) {
  surface.context.putImageData(surface.image, 0, 0);
  page.style.maskImage = page.style.webkitMaskImage = `url(${surface.canvas.toDataURL()})`;
}

async function inkReveal(incoming, outgoing, [ox, oy], ms) {
  // One arrival map drives both masks. Each pixel loses its old ink first,
  // exposes the paper underneath the wet edge, then receives the new ink.
  const arrival = new Float32Array(NW * NH);
  let first = Infinity, last = -Infinity;
  for (let i = 0; i < arrival.length; i++) {
    const dx = ((i % NW + 0.5) / NW - ox) * NW / NH;
    const dy = (Math.floor(i / NW) + 0.5) / NH - oy;
    const distance = Math.hypot(dx, dy);
    const roughness = (inkFibres[i] - 0.5) * 0.46 + (inkGrain[i] - 0.5) * 0.10;
    const at = distance + roughness * Math.min(1, distance * 7);
    arrival[i] = at;
    first = Math.min(first, at);
    last = Math.max(last, at);
  }
  const reveal = inkSurface(), erase = outgoing && inkSurface(), edge = inkSurface();
  edge.canvas.className = 'rim';
  edge.canvas.setAttribute('aria-hidden', 'true');
  APP.appendChild(edge.canvas);
  const dryDelay = outgoing ? 0.18 : 0.04;
  const fadeWidth = 0.075;
  function frame(t) {
    const front = first + t * (last - first + dryDelay + fadeWidth);
    for (let i = 0; i < arrival.length; i++) {
      const d = front - arrival[i];
      const alpha = i * 4 + 3;
      const removed = smoothInk(d / 0.055);
      const revealed = smoothInk((d - dryDelay) / fadeWidth);
      if (erase) erase.image.data[alpha] = 255 * (1 - removed);
      reveal.image.data[alpha] = 255 * revealed;
      // A dense leading edge decays into a pale wash before the new letters appear.
      const wet = removed * (1 - smoothInk((d - 0.045) / 0.13));
      edge.image.data[alpha - 3] = 42;
      edge.image.data[alpha - 2] = 34;
      edge.image.data[alpha - 1] = 27;
      edge.image.data[alpha] = 255 * wet * (0.66 + 0.28 * inkGrain[i]) * (1 - revealed);
    }
    if (erase) paintMask(outgoing, erase);
    paintMask(incoming, reveal);
    edge.context.putImageData(edge.image, 0, 0);
  }
  try {
    frame(0);
    await tween(ms, frame, t => t);
  } finally {
    if (outgoing) {
      outgoing.classList.remove('on');
      outgoing.style.maskImage = outgoing.style.webkitMaskImage = '';
    }
    incoming.style.maskImage = incoming.style.webkitMaskImage = '';
    edge.canvas.remove();
  }
}

/* ══════════════════ 屏幕框架 ══════════════════ */
const APP = $('#app');
const S = {};           // id -> screen object
let cur = null, busy = false;
function mkScreen(id, obj) { const el = document.createElement('div'); el.className = 'scr'; el.dataset.id = id; APP.appendChild(el); obj.el = el; obj.id = id; S[id] = obj; return obj; }
function hdr(title, seal, right) { return `<div class="hdr"><div class="ttl"><span class="mini-seal">${seal}</span>${title}</div><div>${right || ''}</div></div>`; }
async function go(id, origin = [.5, .5], ms = 900) {
  if (busy) return; const to = S[id]; if (!to || to === cur) return; busy = true;
  const from = cur;
  to.render && to.render();
  to.el.classList.add('on'); to.el.style.zIndex = 5;
  if (from && from !== to) from.el.style.zIndex = 1;
  const enter = to.enter && to.enter();
  await inkReveal(to.el, from?.el, origin, from ? ms : 650);
  from?.leave?.();
  to.el.style.zIndex = 2; cur = to; busy = false;
  await enter;
}
async function redraw(origin, ms = 700) {
  if (busy || !cur) return;
  busy = true;
  const previous = cur.el;
  // Retain the actual old DOM so its entrance animations do not restart during erasure.
  cur.el = previous.cloneNode(false);
  previous.after(cur.el);
  previous.style.zIndex = 1;
  cur.el.style.zIndex = 5;
  try {
    cur.render();
    await inkReveal(cur.el, previous, origin, ms);
  } finally {
    previous.remove();
    cur.el.style.zIndex = 2;
    busy = false;
  }
  cur.after?.();
}
function centerOf(el) { const a = APP.getBoundingClientRect(), b = el.getBoundingClientRect(); const sc = a.width / 640;
  return [((b.left + b.width / 2) - a.left) / sc / 640, ((b.top + b.height / 2) - a.top) / sc / 480]; }
function press(b) {
  if (busy || !cur) return;
  if (b === 'b' && cur.id === 'welcome') return window.ipc?.postMessage('close');
  if (b === 'b' && cur.id === 'home') return go('welcome');
  cur.key && cur.key(b);
}

/* ══════════════════ 时间 ══════════════════ */
const NOW = new Date();
const hourZhiIdx = h => Math.floor(((h + 1) % 24) / 2);
const fmtTimes = l => l.getTimes().slice(0, 12);

/* ══════════════════ 首页：老黄历 ══════════════════ */
const MOUNTAIN = `<svg class="mountain" width="360" height="130" viewBox="0 0 360 130">
<defs><linearGradient id="mtnG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1a15" stop-opacity=".75"/><stop offset=".55" stop-color="#1e1a15" stop-opacity=".35"/><stop offset="1" stop-color="#1e1a15" stop-opacity="0"/></linearGradient></defs>
<g filter="url(#soft)">
<path d="M10 120 Q30 74 56 80 Q74 44 100 58 Q124 24 156 50 Q178 70 202 62 Q230 54 262 86 Q300 112 340 120Z" fill="url(#mtnG)"/>
<path d="M20 124 Q50 96 80 104 Q110 86 140 100 Q178 84 218 104 Q262 118 320 124Z" fill="url(#mtnG)"/></g></svg>`;
mkScreen('home', {
  day: new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()), focus: 0,
  items: [['命', '四柱八字', 'bazi-in'], ['爻', '六爻', 'liuyao'], ['梅', '梅花易数', 'meihua'], ['遁', '奇门遁甲', 'qimen']],
  render() {
    const d = this.day, s = Solar.fromYmd(d.getFullYear(), d.getMonth() + 1, d.getDate()), l = s.getLunar();
    const pj = l.getPrevJieQi(true), nj = l.getNextJieQi(true);
    const since = Math.round((d - new Date(pj.getSolar().getYear(), pj.getSolar().getMonth() - 1, pj.getSolar().getDay())) / 864e5);
    const nowZ = hourZhiIdx(NOW.getHours()), isToday = d.toDateString() === NOW.toDateString();
    const times = fmtTimes(l).map((t, i) => `<div class="${t.getTianShenLuck() === '吉' ? 'ji' : ''} ${isToday && i === nowZ ? 'now' : ''}"><div class="z">${ZHI[i]}</div><div class="l">${t.getTianShen()}·${t.getTianShenLuck()}</div></div>`).join('');
    this.el.innerHTML = `
      <div class="hdr"><div>${cnYear(s.getYear())}年 ${cnCount(s.getMonth())}月 · 星期${s.getWeekInChinese()}</div>
        <div style="display:flex;align-items:center;gap:8px">${pj.getName()}第${cnCount(since + 1)}日 · ${nj.getName()} ${nj.getSolar().getMonth()}/${nj.getSolar().getDay()}<span class="mini-seal">易</span></div></div>
      <div class="hl-date">${MOUNTAIN}<div class="hl-day halo ink-in" style="--d:.05s">${s.getDay()}</div>
      <div class="hl-gz ink-in" style="--d:.25s">${l.getYearInGanZhiExact()}年 ${l.getMonthInGanZhiExact()}月 ${l.getDayInGanZhiExact()}日<br>属${l.getYearShengXiaoExact()} · ${l.getDayNaYin()}</div>
      <div class="hl-lunar halo ink-in" style="--d:.15s"><small>农历</small>${cnDateText(l.getMonthInChinese())}月${cnDateText(l.getDayInChinese())}</div></div>
      <div class="hl-r">
        <div class="yj ink-in" style="--d:.3s"><div class="s">宜</div><div class="w">${l.getDayYi().slice(0, 12).join(' ')}</div></div>
        <div class="yj ji ink-in" style="--d:.4s"><div class="s">忌</div><div class="w">${l.getDayJi().slice(0, 12).join(' ')}</div></div>
        <div class="hl-info ink-in" style="--d:.5s">
          <div><i>冲煞</i><b>冲${l.getDayChongShengXiao()}</b> ${l.getDayChongGan()}${l.getDayChong()} 煞${l.getDaySha()}</div>
          <div><i>值神</i><b>${l.getDayTianShen()}</b> ${l.getDayTianShenType()}</div>
          <div><i>建除</i><b>${l.getZhiXing()}</b>日</div>
          <div><i>星宿</i><b>${l.getXiu()}${l.getZheng()}${l.getAnimal()}</b> ${l.getXiuLuck()}</div>
          <div><i>九星</i><b>${l.getDayNineStar().getNumber()}${l.getDayNineStar().getColor()}</b> ${l.getDayNineStar().getWuXing()}</div>
          <div><i>吉神方位</i>喜${l.getDayPositionXiDesc()} 财${l.getDayPositionCaiDesc()}</div>
        </div>
        <div class="hl-pz ink-in" style="--d:.6s">彭祖百忌　${l.getPengZuGan()}　${l.getPengZuZhi()}<br>胎神占方　${l.getDayPositionTai()}　福神 ${l.getDayPositionFuDesc()}</div>
      </div>

      <div class="hours ink-in" style="--d:.55s">${times}</div>
      <div class="nav">${this.items.map((it, i) => `<button class="it ${i === this.focus ? 'f' : ''}" data-i="${i}"><span class="sq">${it[0]}</span>${it[1]}</button>`).join('')}</div>`;
  },
  setFocus(i) { this.focus = (i + 4) % 4; this.el.querySelectorAll('.nav .it').forEach((e, k) => e.classList.toggle('f', k === this.focus)); },
  key(b) {
    if (b === 'left') this.setFocus(this.focus - 1);
    else if (b === 'right') this.setFocus(this.focus + 1);
    else if (b === 'up' || b === 'down') { this.day = new Date(this.day.getFullYear(), this.day.getMonth(), this.day.getDate() + (b === 'up' ? -1 : 1)); redraw(b === 'up' ? [0, .45] : [1, .45]); }
    else if (b === 'a') { const it = this.el.querySelector('.nav .it.f .sq'); go(this.items[this.focus][2], centerOf(it)); }
  },
});

/* ══════════════════ 八字 ══════════════════ */
const CITIES = [['北京', 116.4], ['上海', 121.5], ['广州', 113.3], ['成都', 104.1], ['西安', 108.9], ['乌鲁木齐', 87.6], ['哈尔滨', 126.6]];
function trueSolar(dt, lng) {   // 经度差 + 均时差
  const start = new Date(dt.getFullYear(), 0, 0), N = Math.floor((dt - start) / 864e5), B = 2 * Math.PI * (N - 81) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  return new Date(dt.getTime() + ((lng - 120) * 4 + eot) * 60000);
}
const BZ = { y: 1992, m: 8, d: 15, h: 9, mi: 30, sex: 1, city: 0 };
function baziCalc() {
  const raw = new Date(BZ.y, BZ.m - 1, BZ.d, BZ.h, BZ.mi), ts = trueSolar(raw, CITIES[BZ.city][1]);
  const l = Solar.fromYmdHms(ts.getFullYear(), ts.getMonth() + 1, ts.getDate(), ts.getHours(), ts.getMinutes(), 0).getLunar();
  const e = l.getEightChar(), C = ['Year', 'Month', 'Day', 'Time'];
  e.setSect(1);   // 23:00 换日（晚子时日柱算次日），与 tyme4rs 默认一致
  const P = C.map(c => ({ gan: e['get' + c + 'Gan'](), zhi: e['get' + c + 'Zhi'](), ssg: c === 'Day' ? (BZ.sex ? '元男' : '元女') : e['get' + c + 'ShiShenGan'](),
    hide: e['get' + c + 'HideGan'](), ssz: e['get' + c + 'ShiShenZhi'](), nayin: e['get' + c + 'NaYin'](), ds: e['get' + c + 'DiShi'](), kong: e['get' + c + 'XunKong']() }));
  const yun = e.getYun(BZ.sex), dys = yun.getDaYun().slice(1, 9).map(dy => ({ y: dy.getStartYear(), age: dy.getStartAge(), gz: dy.getGanZhi(), ln: dy.getLiuNian().map(x => [x.getYear(), x.getGanZhi()]) }));
  // 五行力量：天干各 1；地支按藏干 本/中/余 = .6/.3/.1（两藏干 .7/.3，一藏干 1）；月支整体 ×2
  const sc = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  P.forEach((p, i) => { sc[WX_G[p.gan]] += 1; const w = p.hide.length === 3 ? [.6, .3, .1] : p.hide.length === 2 ? [.7, .3] : [1];
    p.hide.forEach((h, k) => sc[WX_G[h]] += w[k] * (i === 1 ? 2 : 1)); });
  const me = WX_G[P[2].gan], mother = Object.keys(SHENG).find(k => SHENG[k] === me);
  const tot = Object.values(sc).reduce((a, b) => a + b, 0), ratio = (sc[me] + sc[mother]) / tot;
  const verdict = ratio >= .55 ? '身强' : ratio >= .45 ? '中和' : '身弱';
  return { raw, ts, l, P, yun, dys, sc, me, ratio, verdict, tai: e.getTaiYuan(), ming: e.getMingGong(), shen: e.getShenGong() };
}
mkScreen('bazi-in', {
  f: 0,
  fields: [['年', 'y', 1900, 2100], ['月', 'm', 1, 12], ['日', 'd', 1, 31], ['时', 'h', 0, 23], ['分', 'mi', 0, 59], ['造', 'sex'], ['生地', 'city']],
  render() {
    const R = baziCalc();
    const val = ([, k]) => k === 'sex' ? (BZ.sex ? '乾造' : '坤造') : k === 'city' ? CITIES[BZ.city][0] : k === 'y' ? BZ.y : pad2(BZ[k]);
    this.el.innerHTML = hdr('生辰', '命', '公历') +
      `<div class="bi-cols">${this.fields.map((f, i) => `<div class="bi-col c${i} ${i === this.f ? 'f' : ''} ${i >= 5 ? 'w' : ''}"><i>${f[0]}</i><div class="v">${val(f)}</div></div>`).join('')}</div>
       <div class="bi-prev"><div class="ln">农历 ${cnDateText(R.l.getYearInChinese())}年${cnDateText(R.l.getMonthInChinese())}月${cnDateText(R.l.getDayInChinese())} ${R.l.getTimeZhi()}时 · 真太阳时 ${pad2(R.ts.getHours())}:${pad2(R.ts.getMinutes())}</div>
       <div class="p">${R.P.map((p, i) => `<div><small>${'年月日时'[i]}柱</small><b>${p.gan}${p.zhi}</b></div>`).join('')}</div></div>
       <div class="bi-go">起盘</div>`;
  },
  key(b) {
    const f = this.fields[this.f];
    if (b === 'left' || b === 'right') { this.f = (this.f + (b === 'left' ? -1 : 1) + this.fields.length) % this.fields.length; this.render(); }
    else if (b === 'up' || b === 'down') { const s = b === 'up' ? 1 : -1;
      if (f[1] === 'sex') BZ.sex ^= 1; else if (f[1] === 'city') BZ.city = (BZ.city + s + CITIES.length) % CITIES.length;
      else { const max = f[1] === 'd' ? new Date(BZ.y, BZ.m, 0).getDate() : f[3]; BZ[f[1]] += s; if (BZ[f[1]] > max) BZ[f[1]] = f[2]; if (BZ[f[1]] < f[2]) BZ[f[1]] = max; }
      if (BZ.d > new Date(BZ.y, BZ.m, 0).getDate()) BZ.d = new Date(BZ.y, BZ.m, 0).getDate();
      this.render(); }
    else if (b === 'a') go('bazi-spin', centerOf(this.el.querySelector('.bi-go')));
    else if (b === 'b') go('home', [.5, .9]);
  },
});

const TRI_SYM = { 乾: [1, 1, 1], 兑: [1, 1, 0], 离: [1, 0, 1], 震: [1, 0, 0], 巽: [0, 1, 1], 坎: [0, 1, 0], 艮: [0, 0, 1], 坤: [0, 0, 0] };
function triGlyph(name, x, y, w = 22, gap = 5, h = 3.2, color = '#1e1a15') {  // bottom line at the bottom
  const b = TRI_SYM[name]; let s = '';
  for (let i = 0; i < 3; i++) { const yy = y + (2 - i) * (h + gap);
    s += b[i] ? `<rect x="${x - w / 2}" y="${yy}" width="${w}" height="${h}" fill="${color}"/>` :
      `<rect x="${x - w / 2}" y="${yy}" width="${w * .42}" height="${h}" fill="${color}"/><rect x="${x + w * .08}" y="${yy}" width="${w * .42}" height="${h}" fill="${color}"/>`; }
  return s;
}
mkScreen('bazi-spin', {
  render() {
    this.R = baziCalc(); const cx = 210, cy = 210;
    let outer = '', inner = '', tri = '';
    for (let k = 0; k < 60; k++) { const a = k * 6, g = GAN[k % 10], z = ZHI[k % 12];
      outer += `<g transform="rotate(${a} ${cx} ${cy})"><text x="${cx}" y="${cy - 178}" text-anchor="middle" font-size="13" style="font-family:var(--brush)">${g}</text><text x="${cx}" y="${cy - 164}" text-anchor="middle" font-size="13" style="font-family:var(--brush)">${z}</text></g>`;
      outer += `<line x1="${cx}" y1="${cy - 192}" x2="${cx}" y2="${cy - 187}" stroke="#1e1a15" stroke-opacity=".35" transform="rotate(${a + 3} ${cx} ${cy})"/>`; }
    for (let k = 0; k < 12; k++) inner += `<text x="${cx}" y="${cy - 118}" text-anchor="middle" font-size="22" style="font-family:var(--brush)" transform="rotate(${k * 30} ${cx} ${cy})">${ZHI[k]}</text>`;
    '乾兑离震巽坎艮坤'.split('').forEach((t, k) => tri += `<g transform="rotate(${k * 45} ${cx} ${cy})">${triGlyph(t, cx, cy - 92, 22, 4, 3)}</g>`);
    this.el.innerHTML = hdr('起盘', '命', `${this.R.raw.getFullYear()}-${pad2(BZ.m)}-${pad2(BZ.d)} ${pad2(BZ.h)}:${pad2(BZ.mi)} ${BZ.sex ? '乾造' : '坤造'}`) +
      `<svg class="sp-ring" viewBox="0 0 420 420">
        <circle cx="${cx}" cy="${cy}" r="200" fill="url(#washG)"/>
        <circle cx="${cx}" cy="${cy}" r="196" fill="none" stroke="#1e1a15" stroke-width="2.4" filter="url(#brush)"/>
        <circle cx="${cx}" cy="${cy}" r="152" fill="none" stroke="#1e1a15" stroke-opacity=".5" filter="url(#brush)"/>
        <circle cx="${cx}" cy="${cy}" r="104" fill="none" stroke="#1e1a15" stroke-opacity=".35"/>
        <g id="spO" filter="url(#spinblur)">${outer}</g><g id="spI">${inner}</g><g id="spT">${tri}</g>
        <g id="spC"><circle cx="${cx}" cy="${cy}" r="40" fill="#1e1a15" opacity=".88"/><path d="M${cx} ${cy - 40} a20 20 0 0 1 0 40 a20 20 0 0 0 0 40 a40 40 0 0 1 0 -80" fill="#ecdfbf"/>
          <circle cx="${cx}" cy="${cy - 20}" r="6" fill="#ecdfbf"/><circle cx="${cx}" cy="${cy + 20}" r="6" fill="#1e1a15"/></g>
        <path d="M${cx - 9} ${cy - 214} L${cx + 9} ${cy - 214} L${cx} ${cy - 194}Z" fill="#a8352a"/>
        <rect x="${cx - 17}" y="${cy - 196}" width="34" height="40" rx="6" fill="url(#zhuG)"/>
      </svg>
      <div class="sp-col">${this.R.P.map((p, i) => `<div class="p"><i>${'年月日时'[i]}柱</i><b class="halo">${p.gan}${p.zhi}</b></div>`).join('')}</div>`;
    this.rot = 0; this.skip = false;
  },
  async enter() {
    await wait(250); const O = $('#spO', this.el), I = $('#spI', this.el), T = $('#spT', this.el), blur = $('#spinblurN');
    const cx = 210, cy = 210;
    for (let i = 0; i < 4; i++) {
      if (this.skip || cur !== this && !busy) break;
      const k = gz60(this.R.P[i].gan + this.R.P[i].zhi), target = -k * 6;
      let to = target; while (to > this.rot - 360) to -= 360;   // 至少转一整圈，顺时针
      const from = this.rot; let last = from, lastT = performance.now();
      await tween(this.skip ? 1 : 850, e => {
        const r = from + (to - from) * e, now = performance.now(), v = Math.abs(r - last) / Math.max(1, now - lastT); last = r; lastT = now;
        blur.setAttribute('stdDeviation', Math.min(3.2, v * 1.1).toFixed(2));
        O.setAttribute('transform', `rotate(${r} ${cx} ${cy})`); I.setAttribute('transform', `rotate(${-r * .5} ${cx} ${cy})`); T.setAttribute('transform', `rotate(${r * .25} ${cx} ${cy})`);
      }, ease.outQuart);
      this.rot = to; blur.setAttribute('stdDeviation', 0);
      this.el.querySelectorAll('.sp-col .p')[i].classList.add('show');
      await wait(this.skip ? 0 : 260);
    }
    if (cur === this) { await wait(this.skip ? 0 : 450); go('bazi', [.82, .5]); }
  },
  key(b) { if (b === 'a') { this.skip = true; this.el.querySelectorAll('.sp-col .p').forEach(p => p.classList.add('show')); } else if (b === 'b') go('bazi-in', [.5, .5]); },
});

function wuxingSVG(R) {
  const cx = 114, cy = 118, rad = 78, ORDER = ['火', '土', '金', '水', '木'], ang = [-90, -18, 54, 126, 198];
  const pos = {}; ORDER.forEach((w, i) => pos[w] = [cx + rad * Math.cos(ang[i] * Math.PI / 180), cy + rad * Math.sin(ang[i] * Math.PI / 180)]);
  const max = Math.max(...Object.values(R.sc)); let s = '';
  // 克：五角星淡墨虚线
  ORDER.forEach(w => { const [x1, y1] = pos[w], [x2, y2] = pos[KE[w]]; s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1e1a15" stroke-opacity=".18" stroke-dasharray="3 4"/>`; });
  // 生：外圈弧
  ORDER.forEach(w => { const [x1, y1] = pos[w], [x2, y2] = pos[SHENG[w]];
    s += `<path d="M${x1} ${y1} A${rad} ${rad} 0 0 1 ${x2} ${y2}" fill="none" stroke="#1e1a15" stroke-opacity=".42" stroke-width="1.6" filter="url(#brush)"/>`; });
  const tot = Object.values(R.sc).reduce((a, b) => a + b, 0);
  ORDER.forEach((w, i) => { const [x, y] = pos[w], v = R.sc[w], r = 9 + 19 * Math.sqrt(v / max), col = getComputedStyle(document.documentElement).getPropertyValue({ 木: '--mu', 火: '--huo', 土: '--tu', 金: '--jin', 水: '--shui' }[w]).trim();
    s += `<g class="ink-in" style="--d:${.4 + i * .09}s"><circle cx="${x}" cy="${y}" r="${r + 6}" fill="${col}" opacity=".10"/><circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity=".8" filter="url(#brush)"/>
      ${w === R.me ? `<circle cx="${x}" cy="${y}" r="${r + 4}" fill="none" stroke="#a8352a" stroke-width="2" filter="url(#brush)"/>` : ''}
      <text x="${x}" y="${y + 7}" text-anchor="middle" font-size="20" style="font-family:var(--brush)" fill="#f3ead6">${w}</text>
      <text x="${x}" y="${y + r + 19}" text-anchor="middle" font-size="11" fill="#5d5243">${Math.round(v / tot * 100)}%</text></g>`; });
  s += `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="12" fill="#8a7c66">生 →</text>`;
  return `<svg class="bz-side" viewBox="0 0 228 250">${s}</svg>`;
}
mkScreen('bazi', {
  sel: 0,
  render() {
    const R = this.R = baziCalc(); const P = R.P, yr = NOW.getFullYear();
    if (this.sel === undefined || !this.inited) { this.sel = Math.max(0, R.dys.findIndex((d, i) => yr >= d.y && (i === R.dys.length - 1 || yr < R.dys[i + 1].y))); this.inited = true; }
    const cls = c => WX_CLS[wxOf(c)];
    const td = (f, day) => P.map((p, i) => `<td class="${i === 2 ? 'day' : ''}">${f(p, i)}</td>`).join('');
    const dy = R.dys[this.sel];
    this.el.innerHTML = hdr(`${BZ.sex ? '乾造' : '坤造'} 命盘`, '命', `${R.l.getYearInGanZhi()}年${cnDateText(R.l.getMonthInChinese())}月${cnDateText(R.l.getDayInChinese())} ${R.l.getTimeZhi()}时`) +
      `<table class="bz-t ink-in" style="--d:.1s">
        <tr><th></th>${P.map((p, i) => `<td style="color:#8a7c66;font-size:11px;letter-spacing:.2em">${'年月日时'[i]}柱</td>`).join('')}</tr>
        <tr class="ss"><th>十神</th>${td(p => p.ssg)}</tr>
        <tr class="big"><th>天干</th>${td(p => `<span class="${cls(p.gan)} halo">${p.gan}</span>`)}</tr>
        <tr class="big"><th>地支</th>${td(p => `<span class="${cls(p.zhi)} halo">${p.zhi}</span>`)}</tr>
        <tr class="hd sep"><th>藏干</th>${td(p => p.hide.map((h, k) => `<span><b class="${cls(h)}" style="font-weight:400">${h}</b><em>${p.ssz[k]}</em></span>`).join(''))}</tr>
        <tr class="sep"><th>纳音</th>${td(p => p.nayin)}</tr>
        <tr><th>星运</th>${td(p => p.ds)}</tr>
        <tr><th>空亡</th>${td(p => p.kong)}</tr>
      </table>
      ${wuxingSVG(R)}
      <div class="bz-meta ink-in" style="--d:.6s">日主 <b class="${WX_CLS[R.me]}" style="font:17px var(--brush)">${P[2].gan}${R.me}</b> · 同党 ${Math.round(R.ratio * 100)}% · <b style="font:17px var(--brush);color:var(--zhu)">${R.verdict}</b><br>胎元 ${R.tai} · 命宫 ${R.ming} · 身宫 ${R.shen}</div>

      <div class="dy ink-in" style="--d:.35s">
        <div class="row"><div class="lab">大运 · ${R.yun.isForward() ? '顺' : '逆'}<br>${cnCount(R.yun.getStartYear())}年${cnCount(R.yun.getStartMonth())}月起运</div>
          ${R.dys.map((d, i) => `<div class="c ${i === this.sel ? 'sel' : ''} ${yr >= d.y && yr < d.y + 10 ? 'cur' : ''}"><div class="g">${d.gz}</div><small>${cnCount(d.age)}岁</small><small>${d.y}</small></div>`).join('')}</div>
        <div class="ln-row"><div class="lab">流年</div>${dy.ln.map(([y, g]) => `<span class="${y === yr ? 'now' : ''}" title="${y}">${g}</span>`).join('')}</div>
      </div>`;
  },
  key(b) {
    if (b === 'left' || b === 'right') { this.sel = Math.max(0, Math.min(this.R.dys.length - 1, this.sel + (b === 'left' ? -1 : 1))); this.render(); this.el.querySelectorAll('.ink-in').forEach(e => e.classList.remove('ink-in')); }
    else if (b === 'b') { this.inited = false; go('bazi-in', [.1, .5]); }
  },
});

/* ══════════════════ 六爻 ══════════════════ */
const TRI_ORDER = '乾兑离震巽坎艮坤';
const TRI_WX = { 乾: '金', 兑: '金', 离: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
const NAJIA = { 乾: ['甲子', '甲寅', '甲辰', '壬午', '壬申', '壬戌'], 坤: ['乙未', '乙巳', '乙卯', '癸丑', '癸亥', '癸酉'], 震: ['庚子', '庚寅', '庚辰', '庚午', '庚申', '庚戌'], 巽: ['辛丑', '辛亥', '辛酉', '辛未', '辛巳', '辛卯'],
  坎: ['戊寅', '戊辰', '戊午', '戊申', '戊戌', '戊子'], 离: ['己卯', '己丑', '己亥', '己酉', '己未', '己巳'], 艮: ['丙辰', '丙午', '丙申', '丙戌', '丙子', '丙寅'], 兑: ['丁巳', '丁卯', '丁丑', '丁亥', '丁酉', '丁未'] };
const GUA_NAME = { 乾: '乾为天 天泽履 天火同人 天雷无妄 天风姤 天水讼 天山遁 天地否', 兑: '泽天夬 兑为泽 泽火革 泽雷随 泽风大过 泽水困 泽山咸 泽地萃', 离: '火天大有 火泽睽 离为火 火雷噬嗑 火风鼎 火水未济 火山旅 火地晋',
  震: '雷天大壮 雷泽归妹 雷火丰 震为雷 雷风恒 雷水解 雷山小过 雷地豫', 巽: '风天小畜 风泽中孚 风火家人 风雷益 巽为风 风水涣 风山渐 风地观', 坎: '水天需 水泽节 水火既济 水雷屯 水风井 坎为水 水山蹇 水地比',
  艮: '山天大畜 山泽损 山火贲 山雷颐 山风蛊 山水蒙 艮为山 山地剥', 坤: '地天泰 地泽临 地火明夷 地雷复 地风升 地水师 地山谦 坤为地' };
const triOf = bits => TRI_ORDER.split('').find(t => TRI_SYM[t].join('') === bits.join(''));
const guaName = bits => GUA_NAME[triOf(bits.slice(3))].split(' ')[TRI_ORDER.indexOf(triOf(bits.slice(0, 3)))];
const PALACE = (() => { const m = {};
  for (const p of TRI_ORDER) { const base = [...TRI_SYM[p], ...TRI_SYM[p]], seq = [];
    let b = base.slice(); seq.push([b.slice(), 6, '本宫']);
    for (let i = 0; i < 5; i++) { b[i] ^= 1; seq.push([b.slice(), i + 1, '一二三四五'[i] + '世']); }
    b[3] ^= 1; seq.push([b.slice(), 4, '游魂']);
    b = [...TRI_SYM[p], ...b.slice(3)]; seq.push([b.slice(), 3, '归魂']);
    seq.forEach(([bits, shi, kind]) => m[bits.join('')] = { palace: p, shi, kind }); }
  return m; })();
const LIUSHEN = ['青龙', '朱雀', '勾陈', '螣蛇', '白虎', '玄武'];
const lsStart = g => ({ 甲: 0, 乙: 0, 丙: 1, 丁: 1, 戊: 2, 己: 3, 庚: 4, 辛: 4, 壬: 5, 癸: 5 })[g];
function liuqin(pw, lw) { return pw === lw ? '兄弟' : SHENG[pw] === lw ? '子孙' : KE[pw] === lw ? '妻财' : KE[lw] === pw ? '官鬼' : '父母'; }
function najiaOf(bits) { const lo = triOf(bits.slice(0, 3)), up = triOf(bits.slice(3)); return [...NAJIA[lo].slice(0, 3), ...NAJIA[up].slice(3)]; }
function liuyaoPan(vals, l) {
  const bits = vals.map(v => v % 2), chg = vals.map(v => v === 9 ? 0 : v === 6 ? 1 : v % 2), moving = vals.map(v => v === 6 || v === 9);
  const info = PALACE[bits.join('')], pw = TRI_WX[info.palace], nj = najiaOf(bits), dayGan = l.getDayGanExact();
  const lines = nj.map((gz, i) => ({ gz, wx: WX_Z[gz[1]], lq: liuqin(pw, WX_Z[gz[1]]), ls: LIUSHEN[(lsStart(dayGan) + i) % 6], yang: bits[i], mv: moving[i], v: vals[i] }));
  const have = new Set(lines.map(x => x.lq)), pure = najiaOf([...TRI_SYM[info.palace], ...TRI_SYM[info.palace]]);
  pure.forEach((gz, i) => { const q = liuqin(pw, WX_Z[gz[1]]); if (!have.has(q)) lines[i].fu = q + gz; });
  const anyMv = moving.some(Boolean), bnj = najiaOf(chg);
  if (anyMv) lines.forEach((x, i) => { if (x.mv) x.bian = { gz: bnj[i], lq: liuqin(pw, WX_Z[bnj[i][1]]), yang: chg[i] }; });
  return { info, pw, lines, name: guaName(bits), bname: anyMv ? guaName(chg) : '', binfo: anyMv ? PALACE[chg.join('')] : null };
}
const coinSVG = side => side ? `<svg width="54" height="54" viewBox="0 0 54 54"><circle cx="27" cy="27" r="24" fill="#3b3226" opacity=".9" filter="url(#brush)"/><circle cx="27" cy="27" r="19" fill="none" stroke="#ecdfbf" stroke-opacity=".35"/>
  <rect x="21" y="21" width="12" height="12" fill="#ecdfbf"/><path d="M10 27 q4 -6 8 0 M36 27 q4 -6 8 0" stroke="#ecdfbf" stroke-opacity=".5" fill="none"/></svg>` :
  `<svg width="54" height="54" viewBox="0 0 54 54"><circle cx="27" cy="27" r="24" fill="#5a4a34" opacity=".82" filter="url(#brush)"/><circle cx="27" cy="27" r="19" fill="none" stroke="#ecdfbf" stroke-opacity=".35"/>
  <rect x="21" y="21" width="12" height="12" fill="#ecdfbf"/><g style="font-family:var(--brush)" font-size="10" fill="#f1e6cf" text-anchor="middle"><text x="27" y="17">周</text><text x="27" y="44">易</text><text x="14" y="31">通</text><text x="40" y="31">宝</text></g></svg>`;
function lineSVG(yang, w = 190, h = 16) {
  const body = yang ? `<rect x="0" y="0" width="${w}" height="${h}" rx="3" fill="url(#strokeG)"/>` :
    `<rect x="0" y="0" width="${w * .43}" height="${h}" rx="3" fill="url(#strokeG)"/><rect x="${w * .57}" y="0" width="${w * .43}" height="${h}" rx="3" fill="url(#strokeG)"/>`;
  return `<svg width="${w}" height="${h}" filter="url(#brush)" style="transform-origin:left center;animation:drawX .55s cubic-bezier(.3,.7,.2,1) both">${body}</svg>`;
}
const styleEl = document.createElement('style'); styleEl.textContent = '@keyframes drawX{0%{transform:scaleX(0);opacity:.2;filter:blur(4px)}100%{transform:scaleX(1);opacity:1;filter:blur(0)}}'; document.head.appendChild(styleEl);
mkScreen('liuyao', {
  vals: [], tossing: false, coins: [1, 0, 1],
  lunar() { const n = new Date(); return Solar.fromYmdHms(n.getFullYear(), n.getMonth() + 1, n.getDate(), n.getHours(), n.getMinutes(), 0).getLunar(); },
  render() {
    const l = this.L = this.lunar();
    this.el.classList.toggle('cast-complete', this.vals.length === 6);
    const right = this.vals.length < 6 ? `<div class="ly-ask ink-in"><div class="q halo">心中默念所问之事</div>
        <p style="font-size:13px;margin-top:16px">${l.getYearInGanZhiExact()}年 ${l.getMonthInGanZhiExact()}月 ${l.getDayInGanZhiExact()}日 ${l.getTimeInGanZhi()}时 · 旬空 ${l.getDayXunKongExact()}</p></div>` : this.table();
    this.el.innerHTML = hdr('六爻', '爻', castStage(this.vals.length)) +
      `<div class="coins">${this.coins.map(c => `<div class="coin">${coinSVG(c)}<small>${c ? '背' : '字'}</small></div>`).join('')}</div>
       <div class="lines">${[0, 1, 2, 3, 4, 5].map(i => `<div class="ln" data-i="${i}">${this.vals[i] !== undefined ? lineSVG(this.vals[i] % 2) + `<span class="tag">${this.vals[i] === 9 ? '○' : this.vals[i] === 6 ? '×' : ''}</span>` : `<svg width="190" height="16"><rect width="190" height="16" rx="3" fill="#1e1a15" opacity=".06"/></svg>`}</div>`).join('')}</div>` +
      right;
    this.el.querySelectorAll('.ln svg').forEach(s => { if (!s.dataset.fresh) s.style.animation = 'none'; });
  },
  table() {
    const R = liuyaoPan(this.vals, this.L), rows = R.lines.slice().reverse();
    const ls = (yang, mv) => `<svg width="52" height="10" filter="url(#brushS)">${yang ? '<rect width="52" height="8" y="1" rx="1.5" fill="url(#strokeG)"/>' : '<rect width="22" height="8" y="1" rx="1.5" fill="url(#strokeG)"/><rect x="30" width="22" height="8" y="1" rx="1.5" fill="url(#strokeG)"/>'}</svg>`;
    return `<div class="ly-head ink-in"><span><b>${R.name}</b> · ${R.info.palace}宫${R.info.kind} · 属${R.pw}</span><span>${R.bname ? `之 <b>${R.bname}</b>` : '静卦'}</span></div>
      <table class="ly-tab">
        <tr><th>六神</th><th>伏神</th><th>六亲 纳甲</th><th>卦象</th><th>世应</th><th>${R.bname ? '变卦' : ''}</th></tr>
        ${rows.map((x, k) => { const i = 5 - k; return `<tr class="ink-in" style="--d:${.15 + k * .08}s">
          <td class="ls">${x.ls}</td><td class="fu">${x.fu || ''}</td>
          <td>${x.lq} <b class="${WX_CLS[x.wx]}" style="font:16px var(--brush)">${x.gz}</b><span style="font-size:11px;color:#8a7c66">${x.wx}</span></td>
          <td class="gl">${ls(x.yang)}<span class="dong"> ${x.v === 9 ? '○' : x.v === 6 ? '×' : ''}</span></td>
          <td class="sy">${R.info.shi === i + 1 ? '世' : (R.info.shi + 2) % 6 === i ? '应' : ''}</td>
          <td style="font-size:12px">${x.bian ? `${x.bian.lq} <b class="${WX_CLS[WX_Z[x.bian.gz[1]]]}" style="font:15px var(--brush)">${x.bian.gz}</b>` : ''}</td></tr>`; }).join('')}
      </table>
      <div class="ly-foot ink-in" style="--d:.7s">${this.L.getMonthInGanZhiExact()}月建 · ${this.L.getDayInGanZhiExact()}日辰 · 旬空 ${this.L.getDayXunKongExact()}</div>`;
  },
  async toss() {
    if (this.tossing || this.vals.length >= 6) return; this.tossing = true;
    const res = [0, 1, 2].map(() => Math.random() < .5 ? 1 : 0);   // 1 = 背(3)，0 = 字(2)
    const coins = [...this.el.querySelectorAll('.coin')];
    await tween(850, (e, t) => coins.forEach((c, i) => { const tt = Math.max(0, Math.min(1, t * 1.15 - i * .07));
      const flip = Math.cos(tt * Math.PI * 7), y = -Math.sin(tt * Math.PI) * 52;
      c.style.transform = `translateY(${y}px) scaleX(${Math.abs(flip) < .08 ? .08 : flip})`;
      if (tt > .5) { const want = res[i]; if (c.dataset.s != want) { c.dataset.s = want; c.innerHTML = coinSVG(want) + `<small>${want ? '背' : '字'}</small>`; } } }), t => t);
    coins.forEach(c => c.style.transform = '');
    this.coins = res; const sum = res.reduce((a, b) => a + (b ? 3 : 2), 0); this.vals.push(sum);
    const i = this.vals.length - 1, slot = this.el.querySelector(`.ln[data-i="${i}"]`);
    slot.innerHTML = lineSVG(sum % 2) + `<span class="tag">${sum === 9 ? '○' : sum === 6 ? '×' : ''}</span>`;
    this.el.querySelector('.hdr div:last-child').textContent = castStage(this.vals.length);
    await wait(560); this.tossing = false;
    if (this.vals.length === 6) { await wait(200); if (cur === this && this.vals.length === 6) redraw([.7, .45], 900); }
  },
  key(b) {
    if (b === 'a' && this.vals.length === 6 && !this.tossing) { this.vals = []; redraw([.2, .6]); }
    else if (b === 'a') this.toss();
    else if (b === 'b') go('home', [.5, .9]);
  },
});

/* ══════════════════ 梅花易数 ══════════════════ */
const XT_ANGLE = { 乾: 0, 巽: 45, 坎: 90, 艮: 135, 坤: 180, 震: 225, 离: 270, 兑: 315 };
function meihua(l, hz) {
  const yz = ZHI.indexOf(l.getYearZhiExact()) + 1, m = Math.abs(l.getMonth()), d = l.getDay(), h = hz + 1;
  const s1 = yz + m + d, s2 = s1 + h;
  const up = TRI_ORDER[(s1 % 8 || 8) - 1], lo = TRI_ORDER[(s2 % 8 || 8) - 1], dong = s2 % 6 || 6;
  const bits = [...TRI_SYM[lo], ...TRI_SYM[up]], bb = bits.slice(); bb[dong - 1] ^= 1;
  const hu = [...bits.slice(1, 4), ...bits.slice(2, 5)];
  const tiUp = dong <= 3, ti = tiUp ? up : lo, yong = tiUp ? lo : up, byong = tiUp ? triOf(bb.slice(0, 3)) : triOf(bb.slice(3));
  return { yz, m, d, h, s1, s2, up, lo, dong, bits, bb, hu, ti, yong, byong, tiUp };
}
function judge(ti, other) { const a = TRI_WX[ti], b = TRI_WX[other];
  return a === b ? ['比和', '吉'] : SHENG[b] === a ? ['用生体', '大吉'] : KE[a] === b ? ['体克用', '小吉'] : SHENG[a] === b ? ['体生用', '泄 · 小凶'] : ['用克体', '凶']; }
function hexSVG(bits, mark = -1, w = 84) {
  let s = ''; for (let i = 0; i < 6; i++) { const y = (5 - i) * 15 + 2, col = i === mark ? '#a8352a' : 'url(#strokeG)';
    s += bits[i] ? `<rect x="0" y="${y}" width="${w}" height="9" rx="2" fill="${col}"/>` : `<rect x="0" y="${y}" width="${w * .42}" height="9" rx="2" fill="${col}"/><rect x="${w * .58}" y="${y}" width="${w * .42}" height="9" rx="2" fill="${col}"/>`; }
  return `<svg width="${w}" height="94" filter="url(#brushS)">${s}</svg>`;
}
mkScreen('meihua', {
  hz: hourZhiIdx(NOW.getHours()), rot: 0,
  render() {
    const l = this.L = Solar.fromYmd(NOW.getFullYear(), NOW.getMonth() + 1, NOW.getDate()).getLunar(); const M = this.M = meihua(l, this.hz);
    const cx = 135, cy = 135; let ring = '';
    TRI_ORDER.split('').forEach(t => { const a = XT_ANGLE[t];
      ring += `<g transform="rotate(${a} ${cx} ${cy})">${triGlyph(t, cx, cy - 104, 26, 4, 3.4)}<g class="lbl" data-a="${a}" transform="rotate(${-(this.rot + a)} ${cx} ${cy - 56})"><text x="${cx}" y="${cy - 60}" text-anchor="middle" style="font-family:var(--brush)" font-size="19">${t}</text><text x="${cx}" y="${cy - 44}" text-anchor="middle" font-size="10" fill="#8a7c66">${cnCount(TRI_ORDER.indexOf(t) + 1)}</text></g>
        ${t === M.lo ? `<circle cx="${cx}" cy="${cy - 66}" r="17" fill="url(#washG)" stroke="#1e1a15" stroke-opacity=".35" stroke-dasharray="2 3"/>` : ''}</g>`; });
    const tiTag = (pos) => (pos === 'up') === M.tiUp ? '体' : '用';
    const [j1, v1] = judge(M.ti, M.yong), [j2] = judge(M.ti, M.byong), hj = [triOf(M.hu.slice(3)), triOf(M.hu.slice(0, 3))].map(t => judge(M.ti, t)[0]);
    this.el.innerHTML = hdr('梅花易数', '梅', `${ZHI[this.hz]}时`) +
      `<svg class="mh-ring" viewBox="0 0 270 270"><circle cx="${cx}" cy="${cy}" r="130" fill="url(#washG)"/>
        <circle cx="${cx}" cy="${cy}" r="122" fill="none" stroke="#1e1a15" stroke-width="2" filter="url(#brush)"/><circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="#1e1a15" stroke-opacity=".3"/>
        <g id="mhR" transform="rotate(${this.rot} ${cx} ${cy})">${ring}</g>
        <text x="${cx}" y="${cy + 9}" text-anchor="middle" style="font-family:var(--brush)" font-size="26">先天</text>
        <path d="M${cx - 8} ${cy - 134} L${cx + 8} ${cy - 134} L${cx} ${cy - 120}Z" fill="#a8352a"/></svg>
      <div class="mh-moving ink-in">${['初爻','贰爻','叁爻','肆爻','伍爻','上爻'][M.dong - 1]}动</div>
      <div class="mh-gua">
        <div class="mh-g ink-in" style="--d:.1s"><small>本卦</small>${hexSVG(M.bits, M.dong - 1)}<div class="tu">${M.up}${tiTag('up')} · ${M.lo}${tiTag('lo')}</div><div class="n">${guaName(M.bits)}</div></div>
        <div class="mh-g ink-in" style="--d:.25s"><small>互卦</small>${hexSVG(M.hu)}<div class="tu">${triOf(M.hu.slice(3))} · ${triOf(M.hu.slice(0, 3))}</div><div class="n">${guaName(M.hu)}</div></div>
        <div class="mh-g ink-in" style="--d:.4s"><small>变卦</small>${hexSVG(M.bb, M.dong - 1)}<div class="tu">${triOf(M.bb.slice(3))} · ${triOf(M.bb.slice(0, 3))}</div><div class="n">${guaName(M.bb)}</div></div>
      </div>
      <div class="mh-judge ink-in" style="--d:.55s">
        <div class="r"><span>体卦</span><b>${M.ti}${TRI_WX[M.ti]}</b></div>
        <div class="r"><span>本卦 · 用${M.yong}${TRI_WX[M.yong]}</span><b>${j1}</b></div>
        <div class="r"><span>互卦 · 过程</span><b>${hj.join(' · ')}</b></div>
        <div class="r"><span>变卦 · 用${M.byong}${TRI_WX[M.byong]}</span><b>${j2}</b></div>
        <div class="verdict halo" style="color:${v1.includes('凶') ? '#1e1a15' : '#a8352a'}">${v1}</div>
      </div>`;
  },
  async after() { await this.spin(); },
  async enter() { await wait(150); await this.spin(); },
  async spin() {
    const g = $('#mhR', this.el); if (!g) return; const target = -XT_ANGLE[this.M.up];
    let to = target; while (to > this.rot - 360) to -= 360; const from = this.rot, cx = 135;
    const lbls = [...g.querySelectorAll('.lbl')];
    await tween(1100, e => { const r = from + (to - from) * e; g.setAttribute('transform', `rotate(${r} ${cx} ${cx})`);
      lbls.forEach(L => L.setAttribute('transform', `rotate(${-(r + +L.dataset.a)} ${cx} ${cx - 56})`)); }, ease.outQuart);
    this.rot = ((to % 360) + 360) % 360;
  },
  key(b) {
    if (b === 'left' || b === 'right') { this.hz = (this.hz + (b === 'left' ? 11 : 1)) % 12; redraw([.7, .3], 650); }
    else if (b === 'b') go('home', [.5, .9]);
  },
});

/* ══════════════════ 奇门遁甲（时家转盘 · 拆补法） ══════════════════ */
const RING = [1, 8, 3, 4, 9, 2, 7, 6];           // 顺时针：坎 艮 震 巽 离 坤 兑 乾
const P_ANG = p => (180 + RING.indexOf(p) * 45) % 360;
const P_NAME = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 5: '中', 6: '乾', 7: '兑', 8: '艮', 9: '离' };
const STAR = { 1: '蓬', 2: '芮', 3: '冲', 4: '辅', 5: '禽', 6: '心', 7: '柱', 8: '任', 9: '英' };
const DOOR = { 1: '休', 2: '死', 3: '伤', 4: '杜', 6: '开', 7: '惊', 8: '生', 9: '景' };
const SHEN = ['值符', '螣蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天'];
const QIYI = '戊己庚辛壬癸丁丙乙';
const JU = { 冬至: [1, 7, 4], 小寒: [2, 8, 5], 大寒: [3, 9, 6], 立春: [8, 5, 2], 雨水: [9, 6, 3], 惊蛰: [1, 7, 4], 春分: [3, 9, 6], 清明: [4, 1, 7], 谷雨: [5, 2, 8], 立夏: [4, 1, 7], 小满: [5, 2, 8], 芒种: [6, 3, 9],
  夏至: [9, 3, 6], 小暑: [8, 2, 5], 大暑: [7, 1, 4], 立秋: [2, 5, 8], 处暑: [1, 4, 7], 白露: [9, 3, 6], 秋分: [7, 1, 4], 寒露: [6, 9, 3], 霜降: [5, 8, 2], 立冬: [6, 9, 3], 小雪: [5, 8, 2], 大雪: [4, 7, 1] };
const YANG = '冬至小寒大寒立春雨水惊蛰春分清明谷雨立夏小满芒种';
const JQ_PINYIN = { DONG_ZHI: '冬至', XIAO_HAN: '小寒', DA_HAN: '大寒', LI_CHUN: '立春', YU_SHUI: '雨水', JING_ZHE: '惊蛰', DA_XUE: '大雪' };
const ZHI_PALACE = { 子: 1, 丑: 8, 寅: 8, 卯: 3, 辰: 4, 巳: 4, 午: 9, 未: 2, 申: 2, 酉: 7, 戌: 6, 亥: 6 };
function qimen(date, hz) {
  const hh = hz === 0 ? 0 : hz * 2 - 1;
  const l = Solar.fromYmdHms(date.getFullYear(), date.getMonth() + 1, date.getDate(), hh, 30, 0).getLunar();
  let jq = l.getPrevJieQi(false).getName(); jq = JQ_PINYIN[jq] || jq;
  const day = gz60(l.getDayInGanZhiExact()), fu = day - day % 5, fz = fu % 12;
  const yuan = [0, 3, 6, 9].includes(fz) ? 0 : [2, 5, 8, 11].includes(fz) ? 1 : 2;
  const yang = YANG.includes(jq), ju = JU[jq][yuan];
  const ground = {}; for (let i = 0; i < 9; i++) ground[yang ? (ju - 1 + i) % 9 + 1 : ((ju - 1 - i) % 9 + 9) % 9 + 1] = QIYI[i];
  const hourGz = l.getTimeInGanZhi(), hk = gz60(hourGz), xun = hk - hk % 10, yi = '戊己庚辛壬癸'[xun / 10];
  const palOf = g => +Object.keys(ground).find(p => ground[p] === g);
  const xunP = palOf(yi), starO = xunP === 5 ? 2 : xunP;
  const hg = hourGz[0] === '甲' ? yi : hourGz[0]; let target = palOf(hg); if (target === 5) target = 2;
  const sShift = (RING.indexOf(target) - RING.indexOf(starO) + 8) % 8;
  let dp = xunP; for (let s = 0; s < hk - xun; s++) dp = yang ? dp % 9 + 1 : (dp + 7) % 9 + 1; if (dp === 5) dp = 2;
  const doorO = starO, dShift = (RING.indexOf(dp) - RING.indexOf(doorO) + 8) % 8;
  const kz = [(xun % 12 + 10) % 12, (xun % 12 + 11) % 12].map(i => ZHI[i]);
  const ma = { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' }[hourGz[1]];
  const pal = {}; RING.forEach(p => pal[p] = {});
  RING.forEach(p => { const np = RING[(RING.indexOf(p) + sShift) % 8]; pal[np].star = STAR[p] + (p === 2 ? '禽' : ''); pal[np].tian = ground[p] + (p === 2 ? ground[5] : '');
    pal[RING[(RING.indexOf(p) + dShift) % 8]].door = DOOR[p]; });
  SHEN.forEach((s, k) => pal[RING[((RING.indexOf(target) + (yang ? k : -k)) % 8 + 8) % 8]].shen = s);
  return { l, jq, yuan, yang, ju, ground, hourGz, xunGz: gzName(xun), yi, xunP, zhifu: STAR[xunP], zhishi: DOOR[doorO], target, dp, sShift, dShift, kz, ma, pal };
}
mkScreen('qimen', {
  hz: hourZhiIdx(NOW.getHours()), cur: 9, rS: 0, rD: 0, rG: 0, first: true,
  render() {
    const Q = this.Q = qimen(NOW, this.hz), cx = 220, cy = 214;
    const sector = p => { const a = (P_ANG(p) - 90 - 22.5) * Math.PI / 180, b = (P_ANG(p) - 90 + 22.5) * Math.PI / 180, R1 = 196, R0 = 44;
      return `M${cx + R0 * Math.cos(a)} ${cy + R0 * Math.sin(a)} L${cx + R1 * Math.cos(a)} ${cy + R1 * Math.sin(a)} A${R1} ${R1} 0 0 1 ${cx + R1 * Math.cos(b)} ${cy + R1 * Math.sin(b)} L${cx + R0 * Math.cos(b)} ${cy + R0 * Math.sin(b)} A${R0} ${R0} 0 0 0 ${cx + R0 * Math.cos(a)} ${cy + R0 * Math.sin(a)}Z`; };
    const at = (ang, r) => [cx + r * Math.sin(ang * Math.PI / 180), cy - r * Math.cos(ang * Math.PI / 180)];
    let sectors = '', ground = '', stars = '', doors = '', gods = '', spokes = '';
    RING.forEach(p => { sectors += `<path d="${sector(p)}" data-p="${p}" class="sec" fill="${p === this.cur ? 'rgba(30,26,21,.10)' : 'transparent'}"/>`;
      const a = P_ANG(p) + 22.5, [x1, y1] = at(a, 44), [x2, y2] = at(a, 196); spokes += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1e1a15" stroke-opacity=".22"/>`;
      const [gx, gy] = at(P_ANG(p), 66); ground += `<text x="${gx}" y="${gy + 6}" text-anchor="middle" style="font-family:var(--brush)" font-size="18">${Q.ground[p]}</text>`;
      const [nx, ny] = at(P_ANG(p) - 15, 56); ground += `<text x="${nx}" y="${ny + 4}" text-anchor="middle" font-size="9" fill="#8a7c66">${P_NAME[p]}${cnCount(p)}</text>`;
      // 星与门挂在“原位”，整环旋转
      const [sx, sy] = at(P_ANG(p), 140); stars += `<g class="up" data-x="${sx}" data-y="${sy}"><text x="${sx}" y="${sy - 2}" text-anchor="middle" style="font-family:var(--brush)" font-size="${p === 2 ? 17 : 20}">${STAR[p]}${p === 2 ? '禽' : ''}</text>
        <text x="${sx}" y="${sy + 16}" text-anchor="middle" font-size="13" fill="#a8352a">${Q.ground[p]}${p === 2 ? Q.ground[5] : ''}</text></g>`;
      const [dx, dy] = at(P_ANG(p), 100); doors += `<g class="up" data-x="${dx}" data-y="${dy}"><text x="${dx}" y="${dy + 7}" text-anchor="middle" style="font-family:var(--brush)" font-size="20" fill="#2d4a5e">${DOOR[p]}</text></g>`; });
    SHEN.forEach((s, k) => { const [x, y] = at(180 + (Q.yang ? k : -k) * 45, 178); gods += `<g class="up" data-x="${x}" data-y="${y}"><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="12.5" fill="#5d5243">${s}</text></g>`; });
    const mark = (zz, t) => zz.map(z => { const [x, y] = at(P_ANG(ZHI_PALACE[z]) + (t === '马' ? 14 : -14), 192); return `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="#a8352a">${t}</text>`; }).join('');
    const pc = Q.pal[this.cur] || {};
    this.el.innerHTML = hdr('奇门遁甲', '遁', `${ZHI[this.hz]}时`) +
      `<svg class="qm-plate" viewBox="0 0 440 420">
        <circle cx="${cx}" cy="${cy}" r="204" fill="url(#washG)"/>
        <circle cx="${cx}" cy="${cy}" r="196" fill="none" stroke="#1e1a15" stroke-width="2.4" filter="url(#brush)"/>
        ${sectors}${spokes}
        <circle cx="${cx}" cy="${cy}" r="160" fill="none" stroke="#1e1a15" stroke-opacity=".28"/>
        <circle cx="${cx}" cy="${cy}" r="120" fill="none" stroke="#1e1a15" stroke-opacity=".22"/>
        <circle cx="${cx}" cy="${cy}" r="80" fill="none" stroke="#1e1a15" stroke-opacity=".22"/>
        <circle cx="${cx}" cy="${cy}" r="44" fill="#1e1a15" opacity=".07"/>
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" style="font-family:var(--brush)" font-size="20">${Q.ground[5]}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="10" fill="#8a7c66">中宫</text>
        ${ground}
        <g id="qG">${gods}</g><g id="qS">${stars}</g><g id="qD">${doors}</g>
        ${mark(Q.kz, '空')}${mark([Q.ma], '马')}
      </svg>
      <div class="qm-side">
        <div class="qm-pillars"><div class="k">四柱</div><div class="big">${Q.l.getYearInGanZhiExact()} ${Q.l.getMonthInGanZhiExact()}<br>${Q.l.getDayInGanZhiExact()} ${Q.hourGz}</div></div>
        <div class="box"><div class="row"><span>节气</span><b>${Q.jq} · ${'上中下'[Q.yuan]}元</b></div><div class="row"><span>局</span><b style="color:var(--zhu)">${Q.yang ? '阳' : '阴'}遁${cnCount(Q.ju)}局</b></div>
          <div class="row"><span>旬首</span><b>${Q.xunGz}（${Q.yi}）</b></div><div class="row"><span>值符</span><b>天${Q.zhifu} → ${P_NAME[Q.target]}${cnCount(Q.target)}</b></div>
          <div class="row"><span>值使</span><b>${Q.zhishi}门 → ${P_NAME[Q.dp]}${cnCount(Q.dp)}</b></div><div class="row"><span>空亡 · 马</span><b>${Q.kz.join('')} · ${Q.ma}</b></div></div>
        <div class="box"><div class="k">${P_NAME[this.cur]}${cnCount(this.cur)}宫</div>
          <div class="row"><span>八神</span><b>${pc.shen || ''}</b></div><div class="row"><span>九星</span><b>天${pc.star || ''}</b></div><div class="row"><span>八门</span><b>${pc.door || ''}门</b></div>
          <div class="row"><span>天盘 / 地盘</span><b>${pc.tian || ''} / ${Q.ground[this.cur]}</b></div></div>
      </div>`;
    this.applyRot(this.rS, this.rD, this.rG);
  },
  applyRot(rS, rD, rG) { const cx = 220, cy = 214;
    [['#qS', rS], ['#qD', rD], ['#qG', rG]].forEach(([id, r]) => { const g = $(id, this.el); if (!g) return; g.setAttribute('transform', `rotate(${r} ${cx} ${cy})`);
      g.querySelectorAll('.up').forEach(u => u.setAttribute('transform', `rotate(${-r} ${u.dataset.x} ${u.dataset.y})`)); }); },
  async turn() {
    const Q = this.Q, tS = Q.sShift * 45, tD = Q.dShift * 45, tG = RING.indexOf(Q.target) * 45;
    const near = (from, to) => { let d = ((to - from) % 360 + 540) % 360 - 180; return from + d; };
    const f = [this.rS, this.rD, this.rG], t = [near(this.rS, tS), near(this.rD, tD), near(this.rG, tG)];
    await tween(1500, (e, raw) => { const k = i => ease.inOutCubic(Math.max(0, Math.min(1, (raw * 1.5 - i * .12) / 1.26)));
      this.applyRot(...[0, 1, 2].map(i => f[i] + (t[i] - f[i]) * k(i))); }, t => t);
    [this.rS, this.rD, this.rG] = t;
  },
  async enter() { this.rS = this.rD = this.rG = 0; this.applyRot(0, 0, 0); await wait(500); await this.turn(); },
  async after() { await this.turn(); },
  key(b) {
    if (b === 'left' || b === 'right') {
      this.cur = RING[(RING.indexOf(this.cur) + (b === 'left' ? 7 : 1)) % 8];
      this.render();
    } else if (b === 'up' || b === 'down') {
      this.hz = (this.hz + (b === 'up' ? 11 : 1)) % 12;
      this.render(); this.turn();
    }
    else if (b === 'b') go('home', [.5, .9]);
  },
});


const keys = { ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', a:'a', Enter:'a', ' ':'a', b:'b', Escape:'b', Backspace:'b' };
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    if (event.metaKey && ['q','w'].includes(event.key.toLowerCase())) window.ipc?.postMessage('close');
    return;
  }
  if (event.key === 'Enter' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return;
  const action = keys[event.key] || keys[event.key.toLowerCase()];
  if (action) { event.preventDefault(); if (!event.repeat || ['up','down','left','right'].includes(action)) press(action); }
});
APP.addEventListener('click', event => {
  if (busy || !cur) return;
  const button = event.target.closest('button');
  if (!button) return;
  if (cur.id === 'home' && button.matches('.nav .it')) { cur.setFocus(Number(button.dataset.i)); press('a'); }
});
function fit() { APP.style.setProperty('--scale', Math.min(innerWidth / 640, innerHeight / 480)); }
window.addEventListener('resize', fit);
fit();
APP.style.backgroundImage = `url(${makePaper()})`;
APP.style.backgroundSize = '640px 480px';
// Play pre-rendered paintings: no real-time interpolation on the handheld.
// Change reels only between visits, behind the paper transition.
const welcome = mkScreen('welcome', {
  visits: 0,
  render() {
    this.el.innerHTML = `<button class="visit-cat" aria-label="入座，打开老黄历"><video muted playsinline loop poster="media/cat-idle.jpg"></video></button>`;
    this.el.firstElementChild.onclick = () => press('a');
    this.video = this.el.querySelector('video');
    this.video.muted = true;
    this.video.src = this.visits++ % 2 ? 'media/cat-lick.mp4' : 'media/cat-idle.mp4';
  },
  enter() { this.active = true; this.sync(); },
  leave() { this.active = false; this.video.pause(); },
  sync() {
    if (!this.video) return;
    if (!this.active || document.hidden || reduceCatMotion.matches) this.video.pause();
    else this.video.play().catch(() => {}); // Poster and entry stay usable if playback is blocked.
  },
  key(b) { if (b === 'a') go('home', [.5, .82]); },
});
const reduceCatMotion = matchMedia('(prefers-reduced-motion: reduce)');
reduceCatMotion.addEventListener('change', () => welcome.sync());
document.addEventListener('visibilitychange', () => welcome.sync());
go('welcome');
