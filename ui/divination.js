/* ═══════════════════════════════════════════════════════════════════════════
 * Cat Calendar (喵历) — Interactive Divination Ritual Engine (`ui/divination.js`)
 * Inspired by tactile desk-ritual games (Strange Horticulture, Cosmic Wheel
 * Sisterhood, Astrologaster) & authentic Eastern/Western divination systems:
 *
 * 1. Mingpan Desk (#tdCompass) — Monochrome Traditional Chinese Brush Ink
 *    - 四柱八字 (Bazi): Interactive birthday input (年/月/日/時) + Luopan spin
 *      ritual + REAL `lunar.js` EightChar pillars, Ten Gods, NaYin, Five Elements
 *    - 六爻 (Liuyao): Real 6-toss 3-Bronze-Coin casting (with tumble physics)
 *      AND Temple Moon-Block (擲聖杯) yes/no oracle + full 64-Hexagram engine
 *    - 梅花易數 (Meihua): Instinctive number picking OR live-clock casting +
 *      REAL Xiantian Bagua, Main/Nuclear/Transformed Hexagrams & Body/Use elements
 *    - 奇門遁甲 (Qimen): Real Solar-Term Yin/Yang Dun Ju + interactive 3x3
 *      Luo Shu Nine-Palace grid (Eight Doors, Nine Stars, Eight Deities)
 *
 * 2. Crystal Ball (#tdOrb) — Live 60fps Nebula Vortex + Zodiac Horoscope
 *    - Real birthday / 12-Zodiac sync via `lunar.js`
 *    - Hold/Rub Crystal Ball to swirl nebula & crystallize constellation glyph
 *    - Daily Horoscope + Natal Four-Element Analysis + Crystal Yes/No Oracle
 *
 * 3. Tarot Desk (#tdTarot) — 22 Major Arcana 3-Card Spread Ritual
 *    - Spread selector + tactile shuffle ripple
 *    - 7 arched fan cards matching exact hand-painted card positions
 *    - 3D card-flip reveal with bespoke SVG arcane art + upright/reversed + synthesis
 * ═══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  // ── Subtle Procedural Web Audio Ritual Foley (zero external audio files!) ──
  let audioCtx = null;
  function getAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    } catch (_) {}
    return audioCtx;
  }

  function playFoley(kind) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      if (kind === 'coin') {
        // Crisp antique bronze coin clink (3 staggered metallic partials)
        [0, 0.055, 0.11].forEach((delay, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          const base = 1850 + i * 270 + Math.random() * 180;
          osc.frequency.setValueAtTime(base, now + delay);
          osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + delay + 0.16);
          g.gain.setValueAtTime(0.0001, now + delay);
          g.gain.linearRampToValueAtTime(0.055, now + delay + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.22);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + delay);
          osc.stop(now + delay + 0.24);
        });
      } else if (kind === 'wood') {
        // Warm hollow temple wood Shengbei clack
        [0, 0.07].forEach((delay, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(420 + i * 95, now + delay);
          osc.frequency.exponentialRampToValueAtTime(160, now + delay + 0.09);
          g.gain.setValueAtTime(0.0001, now + delay);
          g.gain.linearRampToValueAtTime(0.085, now + delay + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.11);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + delay);
          osc.stop(now + delay + 0.12);
        });
      } else if (kind === 'seal') {
        // Low resonant jade seal / compass chime
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(330, now);
        osc.frequency.exponentialRampToValueAtTime(495, now + 0.18);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (kind === 'chime') {
        // Ethereal crystal orb shimmer triad
        [528, 660, 792].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.05);
          g.gain.setValueAtTime(0.0001, now + i * 0.05);
          g.gain.linearRampToValueAtTime(0.04, now + i * 0.05 + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 0.55);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + i * 0.05);
          osc.stop(now + i * 0.05 + 0.58);
        });
      } else if (kind === 'card') {
        // Crisp parchment card snap
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.07);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.05, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch (_) {}
  }

  // ── Traditional Chinese Converters (ZERO Arabic digits on Mingpan scroll!) ──
  const TC_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const TC_MONTHS = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '臘月'];
  const TC_SHICHEN = [
    { zhi: '子', label: '子時', hour: 0 },  { zhi: '丑', label: '丑時', hour: 2 },
    { zhi: '寅', label: '寅時', hour: 4 },  { zhi: '卯', label: '卯時', hour: 6 },
    { zhi: '辰', label: '辰時', hour: 8 },  { zhi: '巳', label: '巳時', hour: 10 },
    { zhi: '午', label: '午時', hour: 12 }, { zhi: '未', label: '未時', hour: 14 },
    { zhi: '申', label: '申時', hour: 16 }, { zhi: '酉', label: '酉時', hour: 18 },
    { zhi: '戌', label: '戌時', hour: 20 }, { zhi: '亥', label: '亥時', hour: 22 },
  ];
  const S2T_MAP = {
    '头': '頭', '涧': '澗', '剑': '劍', '锋': '鋒', '炉': '爐', '杨': '楊', '驿': '驛',
    '钗': '釵', '钏': '釧', '雳': '靂', '松': '松', '长': '長', '砂': '砂', '覆': '覆',
    '灯': '燈', '天': '天', '大': '大', '阳': '陽', '阴': '陰', '门': '門', '开': '開',
    '伤': '傷', '惊': '驚', '临': '臨', '财': '財', '杀': '殺', '伤': '傷', '节': '節',
    '气': '氣', '历': '曆', '时': '時', '岁': '歲', '运': '運', '势': '勢', '变': '變',
    '动': '動', '应': '應', '体': '體', '兑': '兌', '离': '離', '巽': '巽', '震': '震',
    '风': '風', '雷': '雷', '泽': '澤', '龙': '龍', '马': '馬', '猪': '豬', '鸡': '雞',
    '龟': '龜', '莲': '蓮', '华': '華', '盖': '蓋', '驿': '驛', '贵': '貴', '禄': '祿',
    '双': '雙', '鱼': '魚', '狮': '獅', '处': '處', '蝎': '蠍', '宝': '寶', '瓶': '瓶',
    '惊': '驚', '蛰': '蟄', '谷': '穀', '满': '滿', '种': '種', '处': '處', '暑': '暑',
    '露': '露', '降': '降', '寒': '寒', '腊': '臘', '闰': '閏',
  };
  function toTC(str) {
    if (!str) return '';
    return String(str).replace(/./g, ch => S2T_MAP[ch] || ch);
  }
  function yearToTC(y) {
    return String(y).split('').map(d => TC_DIGITS[Number(d)] || d).join('');
  }
  function dayToTC(d) {
    const tens = ['', '十', '二十', '三十'];
    if (d <= 10) return d === 10 ? '初十' : '初' + TC_DIGITS[d];
    if (d < 20) return '十' + TC_DIGITS[d - 10];
    if (d === 20) return '二十';
    if (d < 30) return '廿' + TC_DIGITS[d - 20];
    if (d === 30) return '三十';
    return '卅一';
  }
  function numToTC(n) {
    const map = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    if (n <= 10) return map[n] || '零';
    if (n < 20) return '十' + map[n - 10];
    return map[Math.floor(n / 10)] + '十' + (n % 10 ? map[n % 10] : '');
  }

  // ── Authentic Bagua & Complete 64-Hexagram I Ching Database ───────────────
  // Xiantian index 1..8 -> bit pattern (bottom-to-top: bit0=line1, bit1=line2, bit2=line3)
  const TRIGRAMS = [
    null,
    { id: 1, name: '乾', nature: '天', elem: '金', bits: 0b111, trait: '剛健進取、領導決斷' },
    { id: 2, name: '兌', nature: '澤', elem: '金', bits: 0b011, trait: '喜悅溝通、靈巧人緣' },
    { id: 3, name: '離', nature: '火', elem: '火', bits: 0b101, trait: '光明文采、洞察創意' },
    { id: 4, name: '震', nature: '雷', elem: '木', bits: 0b001, trait: '迅動啟發、破局先機' },
    { id: 5, name: '巽', nature: '風', elem: '木', bits: 0b110, trait: '順勢滲透、靈活調度' },
    { id: 6, name: '坎', nature: '水', elem: '水', bits: 0b010, trait: '深沉智謀、化險為夷' },
    { id: 7, name: '艮', nature: '山', elem: '土', bits: 0b100, trait: '沉穩止定、積蓄底氣' },
    { id: 8, name: '坤', nature: '地', elem: '土', bits: 0b000, trait: '厚德承載、務實落地' },
  ];
  const BITS_TO_TRIGRAM = {};
  TRIGRAMS.slice(1).forEach(t => { BITS_TO_TRIGRAM[t.bits] = t; });

  // 64 Hexagrams keyed by `${upperId}-${lowerId}` (Xiantian 1..8)
  // Format: [ShortName, FullName, Tag4, ModernReading]
  const HEX64 = {
    '1-1': ['乾', '乾為天', '自強不息', '乾卦純陽：元氣充沛、主導權在手，適合果斷立項、扛起大局，切忌驕躁。'],
    '1-2': ['履', '天澤履', '如履虎尾', '天澤履：行於高處更須講究分寸與禮數，謹慎落步反而能化險為吉。'],
    '1-3': ['同人', '天火同人', '志同道合', '天火同人：利團隊協作、跨界結盟，與同頻夥伴攜手最易放大成果。'],
    '1-4': ['無妄', '天雷無妄', '順天率真', '天雷無妄：回歸本心、不生妄念，按規律扎實推進自然水到渠成。'],
    '1-5': ['姤', '天風姤', '不期而遇', '天風姤：途中易遇意外靈感、新資訊或關鍵貴人，保持開放但先辨真偽。'],
    '1-6': ['訟', '天水訟', '止爭求和', '天水訟：易生意見分歧，宜先理清邊界、以溝通化爭端，忌硬碰硬。'],
    '1-7': ['遯', '天山遯', '以退為進', '天山遯：此刻不宜正面消耗，適度抽身拉開視角，反而保住長期籌碼。'],
    '1-8': ['否', '天地否', '閉塞待通', '天地否：外境一時滯塞，最宜低調內修、打磨基本功，靜候轉折窗口。'],
    '2-1': ['夬', '澤天夬', '果斷決裂', '澤天夬：到了拍板斷捨離的時刻，把拖延已久的舊包袱果斷清掉。'],
    '2-2': ['兌', '兌為澤', '和悅通達', '兌卦重澤：氛圍輕鬆愉快，極利表達、談判、分享作品與拉近關係。'],
    '2-3': ['革', '澤火革', '革故鼎新', '澤火革：舊格局已到升級臨界點，大膽迭代換新正是破局關鍵。'],
    '2-4': ['隨', '澤雷隨', '順勢而行', '澤雷隨：不必執著單一預設，順著眼前的反饋與節奏靈活微調最省力。'],
    '2-5': ['大過', '澤風大過', '承重破格', '澤風大過：擔子偏重、挑戰非常規，須找準支點減壓，亦可因破格而出奇。'],
    '2-6': ['困', '澤水困', '守志待潤', '澤水困：資源暫緊、易感疲憊，先守住核心目標與作息，莫因焦慮亂動。'],
    '2-7': ['咸', '澤山咸', '感應共鳴', '澤山咸：心有靈犀、真誠互動最能打動人心，利情感交流與口碑共鳴。'],
    '2-8': ['萃', '澤地萃', '聚力成勢', '澤地萃：人脈、資源與靈感正在匯聚，宜集中火力辦一件核心大事。'],
    '3-1': ['大有', '火天大有', '豐盛明朗', '火天大有：日麗中天、收穫顯現，宜大方展示成果並與夥伴共享紅利。'],
    '3-2': ['睽', '火澤睽', '求同存異', '火澤睽：彼此視角不同，不必強求一致，在小事上協作反而能互補長短。'],
    '3-3': ['離', '離為火', '光明依附', '離卦重明：思維澄明、靈感耀眼，利設計創作與表達，重在找到穩定根基。'],
    '3-4': ['噬嗑', '火雷噬嗑', '咬合除障', '火雷噬嗑：中間卡著一道明確阻礙，直面核心痛點一口咬開即可暢通。'],
    '3-5': ['鼎', '火風鼎', '鼎新成器', '火風鼎：沉澱與打磨正化為成熟作品，利定型交付、建立長期口碑。'],
    '3-6': ['未濟', '火水未濟', '臨門一腳', '火水未濟：尚未徹底收官，越近終點越要細心核對細節，切忌鬆懈。'],
    '3-7': ['旅', '火山旅', '輕裝遠行', '火山旅：處於過渡或探索期，宜保持彈性、多方觀察，不急於定死長期約定。'],
    '3-8': ['晉', '火地晉', '旭日東升', '火地晉：勢頭穩步上揚，主動往前邁出一步更容易獲得賞識與推進。'],
    '4-1': ['大壯', '雷天大壯', '氣盛慎行', '雷天大壯：動能強勁、幹勁十足，但須以章法約束衝勁，防過猶不及。'],
    '4-2': ['歸妹', '雷澤歸妹', '循序漸進', '雷澤歸妹：切莫因一時衝動草率定局，理清先後次序與權責更穩妥。'],
    '4-3': ['豐', '雷火豐', '光明盛大', '雷火豐：資訊明朗、資源充沛，趁勢推動關鍵目標，同時為後續留餘量。'],
    '4-4': ['震', '震為雷', '驚醒開新', '震卦重雷：突發消息或靈光乍現打破沉悶，穩住心神就能抓住新機遇。'],
    '4-5': ['恆', '雷風恆', '久道化成', '雷風恆：貴在穩定節拍與長期複利，把有效習慣堅持下去終成大器。'],
    '4-6': ['解', '雷水解', '冰雪消融', '雷水解：此前糾結與卡點開始鬆動，宜趁勢簡化流程、輕裝前進。'],
    '4-7': ['小過', '雷山小過', '微調求穩', '雷山小過：適合做小幅精修與細節優化，暫不宜大刀闊斧豪賭。'],
    '4-8': ['豫', '雷地豫', '順悅預備', '雷地豫：心氣舒展、人緣頗佳，適合先做好預案與熱身，伺機而發。'],
    '5-1': ['小畜', '風天小畜', '密雲蓄勢', '風天小畜：條件尚在積累，先做好局部打磨與小步驗證，莫急於求成。'],
    '5-2': ['中孚', '風澤中孚', '誠信感通', '風澤中孚：真誠與透明是最大護城河，坦誠溝通能贏得深層信任。'],
    '5-3': ['家人', '風火家人', '內安外順', '風火家人：先把自家後方與日常秩序理順，內部穩妥則外事自清。'],
    '5-4': ['益', '風雷益', '增益拓展', '風雷益：天時助推、投入回報比高，極利學習成長、發起合作與迭代。'],
    '5-5': ['巽', '巽為風', '順風滲透', '巽卦重風：柔韌滲透勝於硬推，多聽反饋、循循善誘更能達成所願。'],
    '5-6': ['渙', '風水渙', '散鬱通流', '風水渙：打破僵化與內耗，讓停滯的思路、情緒或專案重新流動起來。'],
    '5-7': ['漸', '風山漸', '循序登高', '風山漸：一步一階最為紮實，不跳步驟反而最快抵達目標。'],
    '5-8': ['觀', '風地觀', '退步觀局', '風地觀：先觀察全局風向與他人反應，看清底牌再出手勝算倍增。'],
    '6-1': ['需', '水天需', '從容待時', '水天需：方向無誤，只是火候未到；趁等待期充實實力、好好吃飯休息。'],
    '6-2': ['節', '水澤節', '適度有節', '水澤節：給時間、精力與預算立下清晰邊界，有節制方能持久愉悅。'],
    '6-3': ['既濟', '水火既濟', '功成守穩', '水火既濟：階段目標水火交融已然成形，接下來重在防微杜漸、守住品質。'],
    '6-4': ['屯', '水雷屯', '初生破土', '水雷屯：萬事開頭略顯雜亂，先搭起最小可用骨架並尋求幫手，莫怕慢。'],
    '6-5': ['井', '水風井', '深耕源泉', '水風井：把核心能力挖深成源頭活水，好作品自會吸引需要它的人。'],
    '6-6': ['坎', '坎為水', '習坎生智', '坎卦重險：面對接連考驗保持冷靜與定力，如流水繞石般靈活突圍。'],
    '6-7': ['蹇', '水山蹇', '迂迴借力', '水山蹇：前路暫有陡坡，硬闖徒耗體力，換個角度或請教行家可事半功倍。'],
    '6-8': ['比', '水地比', '親仁善鄰', '水地比：利結交良友、融入同好圈層，主動釋出善意會收穫溫暖回應。'],
    '7-1': ['大畜', '山天大畜', '厚積薄發', '山天大畜：能量與學識積蓄渾厚，已具備承接更大舞臺與挑戰的底氣。'],
    '7-2': ['損', '山澤損', '減法提純', '山澤損：主動做減法、砍掉多餘枝節，聚焦本質反而帶來長遠收穫。'],
    '7-3': ['賁', '山火賁', '文質彬彬', '山火賁：極利視覺美感、包裝呈現與藝術創作，但切記內容須配得上顏值。'],
    '7-4': ['頤', '山雷頤', '養心慎言', '山雷頤：關注身心滋養與輸入品質，管住口舌與情緒，休養後精力倍增。'],
    '7-5': ['蠱', '山風蠱', '整飭煥新', '山風蠱：適合徹底清理歷史遺留債與陳年雜亂，重整之後氣象一新。'],
    '7-6': ['蒙', '山水蒙', '啟蒙求解', '山水蒙：尚有未知盲區，保持初學者心態多問多試，很快撥雲見日。'],
    '7-7': ['艮', '艮為山', '知止定靜', '艮卦重山：該停則停、不被外噪牽著走，安靜沉澱能看清真正方向。'],
    '7-8': ['剝', '山地剝', '去蕪存菁', '山地剝：舊模式正在自然剝落，順其自然卸下包袱，為新生騰出土壤。'],
    '8-1': ['泰', '地天泰', '通泰和鳴', '地天泰：天地交泰、上下順暢，正是推進要事、溝通合作的上佳順風期。'],
    '8-2': ['臨', '地澤臨', '臨勢而進', '地澤臨：好時機已至眼前，主動靠前、溫和引領即可打開順暢局面。'],
    '8-3': ['明夷', '地火明夷', '韜光養晦', '地火明夷：外境暫未明朗，先收斂鋒芒保護內心火種，靜待黎明。'],
    '8-4': ['復', '地雷復', '一陽來復', '地雷復：低谷已過、新周期悄然萌芽，溫柔重啟節奏便會越來越好。'],
    '8-5': ['升', '地風升', '積小成高', '地風升：如草木破土般穩步攀升，踏實積累每一步都在向上生長。'],
    '8-6': ['師', '地水師', '統籌有度', '地水師：事情牽涉面廣，須先定好總指揮與清晰規則，有紀律方能致勝。'],
    '8-7': ['謙', '地山謙', '謙光受益', '地山謙：六爻皆吉之象，保持低調務實與尊重他人，自有四方助力。'],
    '8-8': ['坤', '坤為地', '厚德載物', '坤卦純陰：以包容、耐心與細膩執行取勝，順勢承接而非強行硬推。'],
  };

  function getHex(upperId, lowerId) {
    const k = `${upperId}-${lowerId}`;
    const h = HEX64[k] || HEX64['1-1'];
    return {
      key: k,
      shortName: h[0],
      fullName: h[1],
      tag: h[2],
      reading: h[3],
      upper: TRIGRAMS[upperId],
      lower: TRIGRAMS[lowerId],
    };
  }

  // Five-Element generation & conquest relation: Body (ti) vs Use (yong)
  const GEN_NEXT = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  const CONQ_NEXT = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  function tiYongRelation(ti, yong) {
    if (ti === yong) return { rel: '體用比和', verdict: '順遂和合', tip: `體${ti}用${yong}比和：內外氣場同頻，合作順暢，按部就班即可自然成事。` };
    if (GEN_NEXT[yong] === ti) return { rel: '用生體', verdict: '外助大吉', tip: `用${yong}生體${ti}：天時外境主動助推，易得貴人、靈感或意外助力，可積極把握。` };
    if (CONQ_NEXT[ti] === yong) return { rel: '體剋用', verdict: '主動可成', tip: `體${ti}剋用${yong}：事情雖須親力親為花點氣力，但主導權在手，推進後必有所獲。` };
    if (GEN_NEXT[ti] === yong) return { rel: '體生用', verdict: '耗力宜守', tip: `體${ti}生用${yong}：容易為外界分神或過度投入，建議先精簡目標、保留精力。` };
    return { rel: '用剋體', verdict: '遇阻須慎', tip: `用${yong}剋體${ti}：外部壓力較明顯，宜先避鋒芒、查漏補缺，切忌硬衝。` };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MINGPAN DESK (#tdCompass): 4 INTERACTIVE CHINESE DIVINATION MODES
  // ═══════════════════════════════════════════════════════════════════════════
  const MP_ORDER = ['bazi', 'liuyao', 'meihua', 'qimen'];
  let mpActiveKey = 'bazi';
  let mpCursorIdx = 0;
  let mpBusy = false;
  let mpAnimateInk = null; // injected from cat-calendar.js

  // ── Mode 1A: 四柱八字 (Bazi) State ────────────────────────────────────────
  const baziState = {
    phase: 'input', // 'input' | 'result'
    year: 1994,
    month: 12,
    day: 9,
    shichenIdx: 8, // 申時
    focusRow: 0,   // 0=year, 1=month, 2=day, 3=shichen, 4=cast
    result: null,
  };

  function maxDayInMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }

  function computeRealBazi(y, m, d, scIdx) {
    const sc = TC_SHICHEN[scIdx];
    let pillars = [
      { k: '年柱 正官', v: '甲戌', s: '山頭火', tip: '年柱甲戌：根基穩重、重情講義，早年自帶主見。' },
      { k: '月柱 正印', v: '丙子', s: '澗下水', tip: '月柱丙子：外熱內靜、思維靈活，善於化繁為簡。' },
      { k: '日柱 日主', v: '己巳', s: '大林木', tip: '日柱己巳：內心溫潤有韌性，講究質感與落地細節。' },
      { k: '時柱 食神', v: '辛未', s: '路旁土', tip: '時柱辛未：後期執行沉穩，越積累越見真章。' },
    ];
    let dayStem = '己', dayElem = '土';
    let wxCounts = { '木': 1, '火': 2, '土': 3, '金': 1, '水': 1 };

    try {
      if (window.Solar) {
        const solar = window.Solar.fromYmdHms(y, m, d, sc.hour, 0, 0);
        const lunar = solar.getLunar();
        const ec = lunar.getEightChar();
        const raw = [
          { role: '年柱', gz: ec.getYear(),  ss: toTC(ec.getYearShiShenGan()),  ny: toTC(ec.getYearNaYin()),  wx: ec.getYearWuXing() },
          { role: '月柱', gz: ec.getMonth(), ss: toTC(ec.getMonthShiShenGan()), ny: toTC(ec.getMonthNaYin()), wx: ec.getMonthWuXing() },
          { role: '日柱', gz: ec.getDay(),   ss: '日主',                         ny: toTC(ec.getDayNaYin()),   wx: ec.getDayWuXing() },
          { role: '時柱', gz: ec.getTime(),  ss: toTC(ec.getTimeShiShenGan()),  ny: toTC(ec.getTimeNaYin()),  wx: ec.getTimeWuXing() },
        ];
        wxCounts = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };
        raw.forEach(p => {
          for (const ch of (p.wx || '')) {
            if (wxCounts[ch] !== undefined) wxCounts[ch]++;
          }
        });
        dayStem = raw[2].gz[0];
        dayElem = (raw[2].wx && raw[2].wx[0]) || '土';
        const ssTips = {
          '比肩': '獨立自信、重義氣，靠自身本事開路。',
          '劫財': '行動力充沛、敢闖敢試，宜以章法聚力。',
          '食神': '審美細膩、溫和從容，極利創意與生活品味。',
          '傷官': '思維跳脫、表現欲強，常能破格而出彩。',
          '偏財': '眼界寬廣、擅捉機會，資源調度靈活。',
          '正財': '務實穩健、講究積累，一步一印最有底氣。',
          '七殺': '果決扛事、逆境越強，宜化壓力為執行力。',
          '正官': '重秩序與信譽，擅長統籌與建立長期口碑。',
          '偏印': '直覺敏銳、獨具慧眼，擅於深度思考與玄藝。',
          '正印': '溫潤包容、好學沉澱，常得長輩或貴人護持。',
          '日主': `日主${dayStem}${dayElem}為命局核心，統攝四柱平衡。`,
        };
        pillars = raw.map(p => ({
          k: `${p.role} ${p.ss}`,
          v: p.gz,
          s: p.ny,
          tip: `${p.role}${p.gz}（納音${p.ny} · 五行${p.wx}）：${ssTips[p.ss] || '氣脈相生，順勢而為。'}`,
        }));
      }
    } catch (_) {}

    const sortedWx = Object.entries(wxCounts).sort((a, b) => b[1] - a[1]);
    const strongest = sortedWx[0][0];
    const weakest = sortedWx[sortedWx.length - 1][0];
    const wxSummary = sortedWx
      .filter(([, c]) => c > 0)
      .map(([w, c]) => `${w}${numToTC(c)}`)
      .join(' · ');
    const adviceMap = {
      '木': '宜親近草木閱讀、多做發散創作以疏通生氣。',
      '火': '宜多見陽光交流、以熱忱表達點亮靈感。',
      '土': '宜穩住日常作息、用清單把構想逐一落地。',
      '金': '宜做減法斷捨離、以清晰規則提升效率。',
      '水': '宜留白獨處思考、順勢靈活調整節拍。',
    };
    return {
      title: `四柱八字 · ${yearToTC(y)}年${TC_MONTHS[m - 1]}${dayToTC(d)}`,
      sub: `日主${dayStem}${dayElem} · ${sc.label}`,
      items: pillars,
      summary: `五行分佈：${wxSummary}（${strongest}氣偏旺，宜補${weakest}調候）。${adviceMap[weakest]}`,
    };
  }

  // ── Mode 1B: 六爻 / 擲聖杯 State ──────────────────────────────────────────
  const liuyaoState = {
    subMode: 'coins', // 'coins' | 'shengbei'
    throws: [],       // up to 6 entries: { coins:[2|3,2|3,2|3], sum:6|7|8|9 }
    tossing: false,
    lastCoins: [3, 2, 3],
    // Shengbei state
    beiHistory: [],   // { left:0|1, right:0|1, kind:'聖杯'|'笑杯'|'陰杯' }
    lastBei: [0, 1],
  };

  function buildLiuyaoReading(throws) {
    // throws[0]=初爻 (bottom) .. throws[5]=上爻 (top)
    let lowerBits = 0, upperBits = 0;
    let chLowerBits = 0, chUpperBits = 0;
    const movingLines = [];
    throws.forEach((t, i) => {
      const isYang = (t.sum === 7 || t.sum === 9) ? 1 : 0;
      const isMoving = (t.sum === 6 || t.sum === 9);
      const chYang = isMoving ? (1 - isYang) : isYang;
      if (isMoving) movingLines.push(i + 1);
      if (i < 3) {
        lowerBits |= (isYang << i);
        chLowerBits |= (chYang << i);
      } else {
        upperBits |= (isYang << (i - 3));
        chUpperBits |= (chYang << (i - 3));
      }
    });
    const mainHex = getHex(BITS_TO_TRIGRAM[upperBits].id, BITS_TO_TRIGRAM[lowerBits].id);
    const chHex = getHex(BITS_TO_TRIGRAM[chUpperBits].id, BITS_TO_TRIGRAM[chLowerBits].id);
    const movStr = movingLines.length === 0
      ? '六爻靜定'
      : movingLines.map(n => ['初', '二', '三', '四', '五', '上'][n - 1] + '爻動').join(' · ');
    return { mainHex, chHex, movingLines, movStr };
  }

  // ── Mode 1C: 梅花易數 (Meihua) State ──────────────────────────────────────
  const meihuaState = {
    phase: 'input', // 'input' | 'result'
    num1: 2,        // 1..8
    num2: 3,        // 1..8
    focusIdx: 0,    // 0=num1, 1=num2, 2=castNum, 3=castTime
    result: null,
  };

  function computeRealMeihua(upperRaw, lowerRaw, movRaw, sourceLabel) {
    const uId = ((upperRaw - 1) % 8 + 8) % 8 + 1;
    const lId = ((lowerRaw - 1) % 8 + 8) % 8 + 1;
    const movLine = ((movRaw - 1) % 6 + 6) % 6 + 1; // 1..6 (bottom to top)
    const mainHex = getHex(uId, lId);

    // 6-bit mask of main hex (bit 0 = line 1 .. bit 5 = line 6)
    const fullBits = mainHex.lower.bits | (mainHex.upper.bits << 3);
    // Nuclear hexagram (互卦): lower = lines 2,3,4; upper = lines 3,4,5
    const nucLowerBits = (fullBits >> 1) & 0b111;
    const nucUpperBits = (fullBits >> 2) & 0b111;
    const nucHex = getHex(BITS_TO_TRIGRAM[nucUpperBits].id, BITS_TO_TRIGRAM[nucLowerBits].id);

    // Transformed hexagram (變卦): flip moving line
    const chBits = fullBits ^ (1 << (movLine - 1));
    const chHex = getHex(BITS_TO_TRIGRAM[(chBits >> 3) & 0b111].id, BITS_TO_TRIGRAM[chBits & 0b111].id);

    // Body (體) = static trigram; Use (用) = moving trigram
    const tiTri = movLine <= 3 ? mainHex.upper : mainHex.lower;
    const yongTri = movLine <= 3 ? mainHex.lower : mainHex.upper;
    const rel = tiYongRelation(tiTri.elem, yongTri.elem);
    const movName = ['初', '二', '三', '四', '五', '上'][movLine - 1] + '爻動';

    return {
      title: `梅花易數 · ${mainHex.fullName}`,
      sub: `體${tiTri.name}${tiTri.elem} · 用${yongTri.name}${yongTri.elem}`,
      sourceLabel,
      movName,
      items: [
        { k: '主卦', v: mainHex.fullName, s: mainHex.tag, tip: `主卦${mainHex.fullName}（${sourceLabel} · ${movName}）：${mainHex.reading}` },
        { k: '互卦', v: nucHex.fullName, s: nucHex.tag, tip: `互卦${nucHex.fullName}（過程演變）：${nucHex.reading}` },
        { k: '變卦', v: chHex.fullName, s: chHex.tag, tip: `變卦${chHex.fullName}（最終趨向）：${chHex.reading}` },
        { k: '體用', v: rel.rel, s: rel.verdict, tip: rel.tip },
      ],
      summary: `斷語要旨：${rel.verdict}，由「${mainHex.shortName}」經「${nucHex.shortName}」而化「${chHex.shortName}」。${rel.tip}`,
    };
  }

  // ── Mode 1D: 奇門遁甲 (Qimen) State ───────────────────────────────────────
  // 3x3 Luo Shu visual order: [巽4, 離9, 坤2, 震3, 中5, 兌7, 艮8, 坎1, 乾6]
  const QIMEN_GRID = [
    { num: 4, name: '巽四宮', dir: '東南', elem: '木' },
    { num: 9, name: '離九宮', dir: '正南', elem: '火' },
    { num: 2, name: '坤二宮', dir: '西南', elem: '土' },
    { num: 3, name: '震三宮', dir: '正東', elem: '木' },
    { num: 5, name: '中五宮', dir: '中樞', elem: '土' },
    { num: 7, name: '兌七宮', dir: '正西', elem: '金' },
    { num: 8, name: '艮八宮', dir: '東北', elem: '土' },
    { num: 1, name: '坎一宮', dir: '正北', elem: '水' },
    { num: 6, name: '乾六宮', dir: '西北', elem: '金' },
  ];
  const OUTER_RING = [1, 8, 3, 4, 9, 2, 7, 6]; // clockwise Luo Shu outer ring
  const EIGHT_DOORS = [
    { name: '休門', grade: '吉門', tip: '休門屬水主休養與貴人：宜談心合作、休整蓄力、拜訪良師益友。' },
    { name: '生門', grade: '大吉', tip: '生門屬土主生發財祿：極利開拓新事、求財謀劃與落地見效。' },
    { name: '傷門', grade: '平偏動', tip: '傷門屬木主進取衝勁：宜競爭破局與果斷清理，溝通須防語氣過銳。' },
    { name: '杜門', grade: '宜藏', tip: '杜門屬木主閉關潛修：適合安靜打磨核心技藝與保密籌備，暫勿張揚。' },
    { name: '景門', grade: '文昌', tip: '景門屬火主聲名華彩：極利視覺設計、提案展示、寫作與口碑傳播。' },
    { name: '死門', grade: '宜止', tip: '死門屬土主靜止終結：宜了斷舊務、做深度復盤，不宜倉促起新盤。' },
    { name: '驚門', grade: '慎言', tip: '驚門屬金主口舌變動：宜多聽少說、細核細節，防虛驚誤判。' },
    { name: '開門', grade: '大吉', tip: '開門屬金主豁達順通：極利發布上線、開啟新階段與對外合作。' },
  ];
  const NINE_STARS = ['天蓬', '天任', '天沖', '天輔', '天英', '天芮', '天柱', '天心'];
  const EIGHT_DEITIES = ['值符', '騰蛇', '太陰', '六合', '白虎', '玄武', '九地', '九天'];

  const qimenState = {
    hourOffset: 0,
    selectedPalace: 9, // default 離九宮
  };

  function computeRealQimen(hourOffset) {
    const now = new Date(Date.now() + hourOffset * 2 * 3600 * 1000);
    let jqName = '大雪', isYang = false, ju = 7, scLabel = '未時';
    try {
      const shIdx = Math.floor(((now.getHours() + 1) % 24) / 2);
      scLabel = TC_SHICHEN[shIdx].label;
      if (window.Solar) {
        const l = window.Solar.fromDate(now).getLunar();
        jqName = toTC((l.getPrevJieQi() && l.getPrevJieQi().getName()) || '大雪');
        // Yang Dun: 冬至..芒種; Yin Dun: 夏至..大雪
        const yangTerms = ['冬至', '小寒', '大寒', '立春', '雨水', '驚蟄', '春分', '清明', '穀雨', '立夏', '小滿', '芒種'];
        isYang = yangTerms.includes(jqName);
        const daySeed = now.getDate() + now.getMonth() * 3 + shIdx;
        ju = (daySeed % 9) + 1;
      }
    } catch (_) {}

    const rotDoor = ((ju + (isYang ? 1 : 5) + Math.abs(hourOffset)) % 8 + 8) % 8;
    const rotStar = ((ju * 2 + Math.abs(hourOffset)) % 8 + 8) % 8;
    const rotDeity = ((ju + 3 + Math.abs(hourOffset)) % 8 + 8) % 8;

    const palaceData = {};
    OUTER_RING.forEach((pNum, idx) => {
      const door = EIGHT_DOORS[(idx + rotDoor) % 8];
      const star = NINE_STARS[(idx + rotStar) % 8];
      const deity = EIGHT_DEITIES[(idx + rotDeity) % 8];
      palaceData[pNum] = { door, star, deity };
    });
    return {
      dunLabel: `${isYang ? '陽遁' : '陰遁'}${numToTC(ju)}局`,
      jqName,
      scLabel,
      palaceData,
    };
  }

  // ── Luopan Compass Spin Visual Ritual Overlay ─────────────────────────────
  function triggerCompassSpin() {
    const ring = document.getElementById('mpCompassSpin');
    if (!ring) return;
    ring.classList.remove('spinning');
    void ring.offsetWidth;
    ring.classList.add('spinning');
  }

  let mpExplainTimer = 0;
  let mpExplainArmed = false;
  function setMpExplain(badge, text) {
    const b = document.getElementById('mpBadge');
    const e = document.getElementById('mpExplain');
    const bar = b ? b.closest('.explain-bar') : null;
    if (b) b.textContent = badge;
    if (e) e.textContent = text;
    if (!bar) return;
    if (mpExplainTimer) { clearTimeout(mpExplainTimer); mpExplainTimer = 0; }
    if (!mpExplainArmed) {
      mpExplainArmed = true;
      bar.classList.remove('visible');
      return;
    }
    bar.classList.add('visible');
    mpExplainTimer = setTimeout(() => {
      bar.classList.remove('visible');
      mpExplainTimer = 0;
    }, 3400);
  }

  // ── Renderers for All 4 Mingpan Modes on `.mp-paper` ──────────────────────
  function renderBaziPaper() {
    const box = document.getElementById('mpPaper');
    if (!box) return;
    if (baziState.phase === 'input') {
      const rows = [
        { k: '生年', v: `${yearToTC(baziState.year)}年`, id: 'year' },
        { k: '生月', v: TC_MONTHS[baziState.month - 1], id: 'month' },
        { k: '生日', v: dayToTC(baziState.day), id: 'day' },
        { k: '生時', v: TC_SHICHEN[baziState.shichenIdx].label, id: 'shichen' },
      ];
      box.innerHTML = `
        <div>
          <div class="mp-title">
            <span class="mp-title-main">四柱八字 · 刻錄生辰</span>
            <span class="mp-title-sub">陽曆推算</span>
          </div>
          <div class="mp-ritual-list">
            ${rows.map((r, i) => `
              <div class="mp-step-row${baziState.focusRow === i ? ' focused' : ''}" data-row="${i}">
                <span class="mp-step-k">${r.k}</span>
                <button class="mp-ink-btn" data-bazi-step="${r.id}" data-dir="-1">◁</button>
                <span class="mp-step-v">${r.v}</span>
                <button class="mp-ink-btn" data-bazi-step="${r.id}" data-dir="1">▷</button>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="mp-ritual-foot">
          <button class="mp-seal-action${baziState.focusRow === 4 ? ' focused' : ''}" id="baziCastBtn">落印排盤</button>
        </div>
      `;
      box.querySelectorAll('[data-bazi-step]').forEach(btn => {
        btn.onclick = () => stepBaziField(btn.dataset.baziStep, Number(btn.dataset.dir));
      });
      box.querySelectorAll('.mp-step-row').forEach(row => {
        row.onmouseenter = () => {
          baziState.focusRow = Number(row.dataset.row);
          box.querySelectorAll('.mp-step-row').forEach((r, idx) => r.classList.toggle('focused', idx === baziState.focusRow));
          const cb = document.getElementById('baziCastBtn');
          if (cb) cb.classList.remove('focused');
        };
      });
      const castBtn = document.getElementById('baziCastBtn');
      if (castBtn) castBtn.onclick = () => castBaziRitual();
      setMpExplain('四柱排盤', '以左右鍵或點按 ◁ ▷ 撥定出生年月日時辰，按確認或點「落印排盤」啟動羅盤推算真實八字。');
    } else {
      const d = baziState.result;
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
        <div>
          <div class="mp-summary">${d.summary}</div>
          <div class="mp-ritual-foot" style="margin-top:4px">
            <button class="mp-ink-link" id="baziResetBtn">重定生辰</button>
          </div>
        </div>
      `;
      bindMpHoverNodes(box);
      const rb = document.getElementById('baziResetBtn');
      if (rb) rb.onclick = () => {
        baziState.phase = 'input';
        transitionMpPaper(renderBaziPaper);
      };
    }
  }

  function stepBaziField(field, dir) {
    playFoley('card');
    if (field === 'year') baziState.year = Math.max(1940, Math.min(2026, baziState.year + dir));
    else if (field === 'month') baziState.month = ((baziState.month - 1 + dir + 12) % 12) + 1;
    else if (field === 'day') {
      const mx = maxDayInMonth(baziState.year, baziState.month);
      baziState.day = ((baziState.day - 1 + dir + mx) % mx) + 1;
    } else if (field === 'shichen') {
      baziState.shichenIdx = (baziState.shichenIdx + dir + 12) % 12;
    }
    const mx = maxDayInMonth(baziState.year, baziState.month);
    if (baziState.day > mx) baziState.day = mx;
    renderBaziPaper();
  }

  async function castBaziRitual() {
    if (mpBusy) return;
    playFoley('seal');
    triggerCompassSpin();
    baziState.result = computeRealBazi(baziState.year, baziState.month, baziState.day, baziState.shichenIdx);
    baziState.phase = 'result';
    await transitionMpPaper(renderBaziPaper);
  }

  function renderLiuyaoPaper() {
    const box = document.getElementById('mpPaper');
    if (!box) return;
    const isCoins = liuyaoState.subMode === 'coins';
    const modeSwitchHtml = `
      <div class="mp-title">
        <span class="mp-title-main">${isCoins ? '六爻 · 三錢起卦' : '聖杯 · 誠心問事'}</span>
        <button class="mp-ink-link" id="lyModeToggle">${isCoins ? '換擲聖杯' : '換三錢起卦'}</button>
      </div>
    `;

    if (isCoins) {
      if (liuyaoState.throws.length < 6) {
        const n = liuyaoState.throws.length;
        const yaoLabels = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
        // Render stacked ink lines top-down (上爻 -> 初爻)
        const linesHtml = [5, 4, 3, 2, 1, 0].map(idx => {
          const th = liuyaoState.throws[idx];
          if (!th) {
            return `<div class="ly-line empty"><span>${yaoLabels[idx]}</span><span class="ly-bar faint">· · · · ·</span><span>待落</span></div>`;
          }
          const isYang = (th.sum === 7 || th.sum === 9);
          const mark = th.sum === 9 ? '○老陽' : (th.sum === 6 ? '×老陰' : (isYang ? '少陽' : '少陰'));
          const bar = isYang ? '━━━━━' : '━━　━━';
          return `<div class="ly-line done"><span>${yaoLabels[idx]}</span><span class="ly-bar">${bar}</span><span>${mark}</span></div>`;
        }).join('');

        const coinSvgs = liuyaoState.lastCoins.map((val, i) => `
          <div class="ly-coin${liuyaoState.tossing ? ' flipping' : ''}" style="animation-delay:${i * 45}ms">
            <svg viewBox="0 0 44 44" width="38" height="38">
              <circle cx="22" cy="22" r="19" fill="none" stroke="#241a12" stroke-width="2.2"/>
              <circle cx="22" cy="22" r="15.5" fill="none" stroke="#241a12" stroke-width="0.9" stroke-opacity="0.65"/>
              <rect x="16.5" y="16.5" width="11" height="11" fill="none" stroke="#241a12" stroke-width="1.6"/>
              <text x="22" y="12.5" text-anchor="middle" font-size="7.5" fill="#241a12" font-family="MiaoliBrush,serif">${val === 3 ? '背' : '字'}</text>
              <text x="22" y="36" text-anchor="middle" font-size="7.5" fill="#241a12" font-family="MiaoliBrush,serif">${val === 3 ? '陽' : '陰'}</text>
            </svg>
          </div>
        `).join('');

        box.innerHTML = `
          <div>
            ${modeSwitchHtml}
            <div class="ly-stage">
              <div class="ly-coins-col">
                <div class="ly-coins-row">${coinSvgs}</div>
                <div class="ly-hint">已落 ${numToTC(n)} 爻 · 尚餘 ${numToTC(6 - n)} 擲</div>
              </div>
              <div class="ly-lines-col">${linesHtml}</div>
            </div>
          </div>
          <div class="mp-ritual-foot" style="gap:18px">
            <button class="mp-seal-action" id="lyTossBtn">搖錢落${yaoLabels[n]}</button>
            <button class="mp-ink-link" id="lyAutoBtn">連擲成卦</button>
          </div>
        `;
        const tossBtn = document.getElementById('lyTossBtn');
        const autoBtn = document.getElementById('lyAutoBtn');
        if (tossBtn) tossBtn.onclick = () => performCoinToss(false);
        if (autoBtn) autoBtn.onclick = () => performCoinToss(true);
        setMpExplain('三錢起卦', '心中默念所問之事，點擊「搖錢落爻」或按確認鍵連擲六次（字為陰、背為陽），自初爻至上爻成卦。');
      } else {
        const res = buildLiuyaoReading(liuyaoState.throws);
        const items = [
          { k: '本卦', v: res.mainHex.fullName, s: res.mainHex.tag, tip: `本卦${res.mainHex.fullName}：${res.mainHex.reading}` },
          { k: '動爻', v: res.movingLines.length ? `${numToTC(res.movingLines.length)}爻動` : '靜卦', s: res.movStr.slice(0, 6), tip: res.movingLines.length ? `動爻為${res.movStr}：事有轉機，須兼看變卦趨向。` : '六爻皆靜：格局穩定，專依本卦象意行事即可。' },
          { k: '變卦', v: res.chHex.fullName, s: res.chHex.tag, tip: `變卦${res.chHex.fullName}：${res.chHex.reading}` },
          { k: '上下象', v: `${res.mainHex.upper.nature}${res.mainHex.lower.nature}`, s: `${res.mainHex.upper.elem}${res.mainHex.lower.elem}`, tip: `上卦${res.mainHex.upper.name}（${res.mainHex.upper.trait}），下卦${res.mainHex.lower.name}（${res.mainHex.lower.trait}）。` },
        ];
        box.innerHTML = `
          <div>
            <div class="mp-title">
              <span class="mp-title-main">六爻 · ${res.mainHex.fullName}${res.movingLines.length ? `之${res.chHex.shortName}` : ''}</span>
              <button class="mp-ink-link" id="lyModeToggle">換擲聖杯</button>
            </div>
            <div class="mp-grid">
              ${items.map((it, idx) => `
                <div class="hover-node${idx === 0 ? ' focused' : ''}" data-tip="${it.tip}" data-name="${it.v}">
                  <div class="k">${it.k}</div><div class="v">${it.v}</div><div class="s">${it.s}</div>
                </div>
              `).join('')}
            </div>
          </div>
          <div>
            <div class="mp-summary">斷語要旨：${res.mainHex.reading}</div>
            <div class="mp-ritual-foot" style="margin-top:4px">
              <button class="mp-ink-link" id="lyResetBtn">再起一卦</button>
            </div>
          </div>
        `;
        bindMpHoverNodes(box);
        const rb = document.getElementById('lyResetBtn');
        if (rb) rb.onclick = () => {
          liuyaoState.throws = [];
          transitionMpPaper(renderLiuyaoPaper);
        };
      }
    } else {
      // 擲聖杯 (Shengbei Moon-Block Oracle)
      const hist = liuyaoState.beiHistory;
      const latest = hist[hist.length - 1];
      const streak = hist.filter(h => h.kind === '聖杯').length;
      const beiSvg = (face, idx) => `
        <div class="ly-bei${liuyaoState.tossing ? ' flipping' : ''}" style="animation-delay:${idx * 65}ms">
          <svg viewBox="0 0 64 42" width="58" height="38">
            <path d="M 8,28 C 12,8 52,8 56,28 C 44,21 20,21 8,28 Z"
              fill="${face === 1 ? '#241a12' : 'none'}" fill-opacity="${face === 1 ? '0.82' : '0'}"
              stroke="#241a12" stroke-width="2.2" stroke-linejoin="round"/>
            <text x="32" y="38" text-anchor="middle" font-size="10.5" fill="#241a12" font-family="MiaoliBrush,serif">${face === 1 ? '凸面·陰' : '平面·陽'}</text>
          </svg>
        </div>
      `;
      const verdictText = !latest
        ? '心中默念一件是非抉擇，誠心擲出雙杯以問吉凶。'
        : (latest.kind === '聖杯'
            ? (streak >= 3 ? '三連聖杯 · 大吉允諾！天時人意皆順，可果斷放手施行。' : `得「聖杯」（一平一凸）：神明點頭允可，此事順勢可行；目前已得${numToTC(streak)}聖杯。`)
            : (latest.kind === '笑杯'
                ? '得「笑杯」（兩面俱平）：神明笑而不語，代表念頭未定或條件尚變，宜釐清問題再擲。'
                : '得「陰杯」（兩面俱凸）：此事機緣未熟或方向有偏，暫緩急進、另覓他途更安。'));

      box.innerHTML = `
        <div>
          ${modeSwitchHtml}
          <div class="bei-stage">
            <div class="bei-pair">${beiSvg(liuyaoState.lastBei[0], 0)}${beiSvg(liuyaoState.lastBei[1], 1)}</div>
            <div class="bei-result-title">${latest ? latest.kind : '靜候誠擲'}</div>
            <div class="bei-hist">${hist.length ? hist.map((h, i) => `${['初', '再', '三'][i]}擲${h.kind}`).join(' · ') : '一平一凸為聖杯 · 兩平為笑杯 · 兩凸為陰杯'}</div>
          </div>
          <div class="mp-summary" style="text-align:center;margin-top:4px">${verdictText}</div>
        </div>
        <div class="mp-ritual-foot" style="gap:18px">
          ${hist.length < 3
            ? `<button class="mp-seal-action" id="beiTossBtn">誠心擲杯</button>`
            : `<button class="mp-seal-action" id="beiResetBtn">再擲一輪</button>`}
          ${hist.length > 0 && hist.length < 3 ? `<button class="mp-ink-link" id="beiResetBtn">重問新事</button>` : ''}
        </div>
      `;
      const bt = document.getElementById('beiTossBtn');
      const br = document.getElementById('beiResetBtn');
      if (bt) bt.onclick = () => performBeiToss();
      if (br) br.onclick = () => {
        liuyaoState.beiHistory = [];
        renderLiuyaoPaper();
      };
      setMpExplain(latest ? latest.kind : '擲聖杯', verdictText);
    }

    const tog = document.getElementById('lyModeToggle');
    if (tog) {
      tog.onclick = () => {
        liuyaoState.subMode = isCoins ? 'shengbei' : 'coins';
        transitionMpPaper(renderLiuyaoPaper);
      };
    }
  }

  function performCoinToss(autoAll) {
    if (liuyaoState.tossing || liuyaoState.throws.length >= 6) return;
    playFoley('coin');
    liuyaoState.tossing = true;
    const coins = [0, 1, 2].map(() => (Math.random() < 0.5 ? 2 : 3));
    liuyaoState.lastCoins = coins;
    renderLiuyaoPaper();
    setTimeout(async () => {
      liuyaoState.tossing = false;
      liuyaoState.throws.push({ coins, sum: coins[0] + coins[1] + coins[2] });
      if (liuyaoState.throws.length === 6) {
        playFoley('seal');
        triggerCompassSpin();
        await transitionMpPaper(renderLiuyaoPaper);
      } else {
        renderLiuyaoPaper();
        if (autoAll) setTimeout(() => performCoinToss(true), 120);
      }
    }, 340);
  }

  function performBeiToss() {
    if (liuyaoState.tossing || liuyaoState.beiHistory.length >= 3) return;
    playFoley('wood');
    liuyaoState.tossing = true;
    const a = Math.random() < 0.5 ? 0 : 1;
    const b = Math.random() < 0.5 ? 0 : 1;
    liuyaoState.lastBei = [a, b];
    renderLiuyaoPaper();
    setTimeout(() => {
      liuyaoState.tossing = false;
      const kind = (a !== b) ? '聖杯' : (a === 0 ? '笑杯' : '陰杯');
      liuyaoState.beiHistory.push({ left: a, right: b, kind });
      if (kind === '聖杯') playFoley('seal');
      renderLiuyaoPaper();
    }, 360);
  }

  // ── Mode 1C: 梅花易數 Renderer ────────────────────────────────────────────
  function renderMeihuaPaper() {
    const box = document.getElementById('mpPaper');
    if (!box) return;
    if (meihuaState.phase === 'input') {
      const t1 = TRIGRAMS[meihuaState.num1];
      const t2 = TRIGRAMS[meihuaState.num2];
      box.innerHTML = `
        <div>
          <div class="mp-title">
            <span class="mp-title-main">梅花易數 · 報數起卦</span>
            <span class="mp-title-sub">先天八卦數</span>
          </div>
          <div class="mp-ritual-list" style="margin-top:8px">
            <div class="mp-step-row${meihuaState.focusIdx === 0 ? ' focused' : ''}" data-mhr="0">
              <span class="mp-step-k">上卦心數</span>
              <button class="mp-ink-btn" data-mh="num1" data-dir="-1">◁</button>
              <span class="mp-step-v">${numToTC(meihuaState.num1)} · ${t1.name}${t1.nature}</span>
              <button class="mp-ink-btn" data-mh="num1" data-dir="1">▷</button>
            </div>
            <div class="mp-step-row${meihuaState.focusIdx === 1 ? ' focused' : ''}" data-mhr="1">
              <span class="mp-step-k">下卦心數</span>
              <button class="mp-ink-btn" data-mh="num2" data-dir="-1">◁</button>
              <span class="mp-step-v">${numToTC(meihuaState.num2)} · ${t2.name}${t2.nature}</span>
              <button class="mp-ink-btn" data-mh="num2" data-dir="1">▷</button>
            </div>
          </div>
          <div class="mp-summary" style="text-align:center;margin-top:10px">隨念取二數為上下卦，加當前時辰取動爻；亦可直取此刻年月日時起梅花。</div>
        </div>
        <div class="mp-ritual-foot" style="gap:18px">
          <button class="mp-seal-action${meihuaState.focusIdx === 2 ? ' focused' : ''}" id="mhCastNumBtn">報數起卦</button>
          <button class="mp-ink-link${meihuaState.focusIdx === 3 ? ' focused' : ''}" id="mhCastTimeBtn">即時起卦</button>
        </div>
      `;
      box.querySelectorAll('[data-mh]').forEach(btn => {
        btn.onclick = () => {
          playFoley('card');
          const key = btn.dataset.mh;
          meihuaState[key] = ((meihuaState[key] - 1 + Number(btn.dataset.dir) + 8) % 8) + 1;
          renderMeihuaPaper();
        };
      });
      const bn = document.getElementById('mhCastNumBtn');
      const bt = document.getElementById('mhCastTimeBtn');
      if (bn) bn.onclick = () => castMeihua('num');
      if (bt) bt.onclick = () => castMeihua('time');
      setMpExplain('梅花起卦', '憑直覺撥選兩個心數按「報數起卦」，或點「即時起卦」直接以此刻真實農曆時辰演算本互變與體用生剋。');
    } else {
      const d = meihuaState.result;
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
        <div>
          <div class="mp-summary">${d.summary}</div>
          <div class="mp-ritual-foot" style="margin-top:4px">
            <button class="mp-ink-link" id="mhResetBtn">重起梅花</button>
          </div>
        </div>
      `;
      bindMpHoverNodes(box);
      const rb = document.getElementById('mhResetBtn');
      if (rb) rb.onclick = () => {
        meihuaState.phase = 'input';
        transitionMpPaper(renderMeihuaPaper);
      };
    }
  }

  async function castMeihua(kind) {
    if (mpBusy) return;
    playFoley('seal');
    triggerCompassSpin();
    const now = new Date();
    const shNum = Math.floor(((now.getHours() + 1) % 24) / 2) + 1; // 1..12
    if (kind === 'time') {
      const yNum = (now.getFullYear() - 3) % 12 || 12;
      const mNum = now.getMonth() + 1;
      const dNum = now.getDate();
      meihuaState.result = computeRealMeihua(yNum + mNum + dNum, yNum + mNum + dNum + shNum, yNum + mNum + dNum + shNum, '即時起卦');
    } else {
      meihuaState.result = computeRealMeihua(meihuaState.num1, meihuaState.num2, meihuaState.num1 + meihuaState.num2 + shNum, `報數${numToTC(meihuaState.num1)}與${numToTC(meihuaState.num2)}`);
    }
    meihuaState.phase = 'result';
    await transitionMpPaper(renderMeihuaPaper);
  }

  // ── Mode 1D: 奇門遁甲 Interactive 3x3 Luo Shu Grid Renderer ───────────────
  function renderQimenPaper() {
    const box = document.getElementById('mpPaper');
    if (!box) return;
    const qm = computeRealQimen(qimenState.hourOffset);
    const selP = QIMEN_GRID.find(g => g.num === qimenState.selectedPalace) || QIMEN_GRID[1];
    const selInfo = qm.palaceData[selP.num];

    const cellsHtml = QIMEN_GRID.map(g => {
      if (g.num === 5) {
        return `<div class="qm-cell center">
          <div class="qm-p-name">中五宮</div>
          <div class="qm-p-main">${qm.dunLabel}</div>
          <div class="qm-p-sub">${qm.jqName}</div>
        </div>`;
      }
      const pd = qm.palaceData[g.num];
      const active = g.num === qimenState.selectedPalace;
      return `<button class="qm-cell${active ? ' focused' : ''}" data-palace="${g.num}">
        <div class="qm-p-name">${g.name} · ${pd.deity}</div>
        <div class="qm-p-main">${pd.star} ${pd.door.name}</div>
        <div class="qm-p-sub">${g.dir} · ${pd.door.grade}</div>
      </button>`;
    }).join('');

    box.innerHTML = `
      <div>
        <div class="mp-title">
          <span class="mp-title-main">奇門遁甲 · ${qm.dunLabel}</span>
          <span class="mp-title-sub">${qm.jqName} · ${qm.scLabel}</span>
        </div>
        <div class="qm-grid">${cellsHtml}</div>
      </div>
      <div class="mp-ritual-foot" style="gap:16px">
        <button class="mp-ink-link" id="qmPrevHour">前一時辰</button>
        <button class="mp-ink-link" id="qmNowHour">當下時局</button>
        <button class="mp-ink-link" id="qmNextHour">後一時辰</button>
      </div>
    `;
    box.querySelectorAll('.qm-cell[data-palace]').forEach(btn => {
      const pick = () => {
        qimenState.selectedPalace = Number(btn.dataset.palace);
        playFoley('card');
        renderQimenPaper();
      };
      btn.onmouseenter = () => {
        qimenState.selectedPalace = Number(btn.dataset.palace);
        box.querySelectorAll('.qm-cell[data-palace]').forEach(b => b.classList.toggle('focused', Number(b.dataset.palace) === qimenState.selectedPalace));
        const gp = QIMEN_GRID.find(g => g.num === qimenState.selectedPalace);
        const info = qm.palaceData[qimenState.selectedPalace];
        if (gp && info) {
          setMpExplain(`${gp.name} · ${info.door.name}`, `${gp.dir}方得${info.deity}臨${info.star}配${info.door.name}（${info.door.grade}）：${info.door.tip}`);
        }
      };
      btn.onclick = pick;
    });
    const ph = document.getElementById('qmPrevHour');
    const nh = document.getElementById('qmNowHour');
    const xh = document.getElementById('qmNextHour');
    if (ph) ph.onclick = () => { qimenState.hourOffset--; playFoley('seal'); triggerCompassSpin(); transitionMpPaper(renderQimenPaper); };
    if (nh) nh.onclick = () => { qimenState.hourOffset = 0; playFoley('seal'); triggerCompassSpin(); transitionMpPaper(renderQimenPaper); };
    if (xh) xh.onclick = () => { qimenState.hourOffset++; playFoley('seal'); triggerCompassSpin(); transitionMpPaper(renderQimenPaper); };

    if (selInfo) {
      setMpExplain(`${selP.name} · ${selInfo.door.name}`, `${selP.dir}方得${selInfo.deity}臨${selInfo.star}配${selInfo.door.name}（${selInfo.door.grade}）：${selInfo.door.tip}`);
    }
  }

  function bindMpHoverNodes(box) {
    const setTip = el => {
      box.querySelectorAll('.hover-node').forEach(n => n.classList.remove('focused'));
      el.classList.add('focused');
      setMpExplain(el.dataset.name, el.dataset.tip);
    };
    box.querySelectorAll('.hover-node').forEach(el => {
      el.addEventListener('mouseenter', () => setTip(el));
      el.addEventListener('click', () => setTip(el));
    });
    const first = box.querySelector('.hover-node');
    if (first) setTip(first);
  }

  async function transitionMpPaper(renderFn) {
    if (mpBusy) return;
    mpBusy = true;
    if (mpAnimateInk) await mpAnimateInk('MpPaper', 1, 0, 240);
    renderFn();
    if (mpAnimateInk) await mpAnimateInk('MpPaper', 0, 1, 680);
    mpBusy = false;
  }

  function renderCurrentMingpan() {
    if (mpActiveKey === 'bazi') renderBaziPaper();
    else if (mpActiveKey === 'liuyao') renderLiuyaoPaper();
    else if (mpActiveKey === 'meihua') renderMeihuaPaper();
    else renderQimenPaper();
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
    if (mpBusy) return;
    const idx = MP_ORDER.indexOf(key);
    if (idx >= 0) mpCursorIdx = idx;
    if (key === mpActiveKey && animate) {
      // Clicking the already-active prop acts as a tactile desk trigger!
      if (key === 'bazi' && baziState.phase === 'input') return castBaziRitual();
      if (key === 'liuyao' && liuyaoState.subMode === 'coins' && liuyaoState.throws.length < 6) return performCoinToss(false);
      if (key === 'liuyao' && liuyaoState.subMode === 'shengbei' && liuyaoState.beiHistory.length < 3) return performBeiToss();
      if (key === 'meihua' && meihuaState.phase === 'input') return castMeihua('num');
      updateMpPropCursor(mpCursorIdx);
      return;
    }
    mpActiveKey = key;
    updateMpPropCursor(mpCursorIdx);
    playFoley('card');
    if (!animate) {
      renderCurrentMingpan();
      return;
    }
    await transitionMpPaper(renderCurrentMingpan);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. CRYSTAL BALL (#tdOrb): LIVE NEBULA VORTEX + ZODIAC HOROSCOPE & ORACLE
  // ═══════════════════════════════════════════════════════════════════════════
  const ZODIACS = [
    { id: '白羊', glyph: '♈', elem: 'fire',  dates: '3.21–4.19',  ruler: '火星', kw: '破局先鋒', trait: '直覺迅捷、勇於率先試錯，越是有挑戰性的目標越能點燃你。' },
    { id: '金牛', glyph: '♉', elem: 'earth', dates: '4.20–5.20',  ruler: '金星', kw: '質感築基', trait: '審美敏銳、沉穩務實，擅長把靈感打磨成經久耐看的作品。' },
    { id: '双子', glyph: '♊', elem: 'air',   dates: '5.21–6.21',  ruler: '水星', kw: '靈動聯結', trait: '思維跳躍、跨界聯想力強，總能從看似無關處撞出火花。' },
    { id: '巨蟹', glyph: '♋', elem: 'water', dates: '6.22–7.22',  ruler: '月亮', kw: '溫潤守護', trait: '共情力細膩、重歸屬感，能給身邊人帶來踏實療癒的氣場。' },
    { id: '狮子', glyph: '♌', elem: 'fire',  dates: '7.23–8.22',  ruler: '太陽', kw: '赤誠綻放', trait: '自信大氣、自帶舞臺引力，真誠表達時最容易打動人心。' },
    { id: '处女', glyph: '♍', elem: 'earth', dates: '8.23–9.22',  ruler: '水星', kw: '精微淬煉', trait: '洞察細節、講究秩序與純度，別人忽略的微小處正是你的王牌。' },
    { id: '天秤', glyph: '♎', elem: 'air',   dates: '9.23–10.23', ruler: '金星', kw: '和美平衡', trait: '天生懂得比例與分寸，擅長調和對立、營造優雅舒服的氛圍。' },
    { id: '天蝎', glyph: '♏', elem: 'water', dates: '10.24–11.22',ruler: '冥王星',kw: '深潛洞察', trait: '專注且能直擊本質，一旦鎖定目標便能沉下心完成蛻變。' },
    { id: '射手', glyph: '♐', elem: 'fire',  dates: '11.23–12.21',ruler: '木星', kw: '視野展開', trait: '熱愛探索與自由，跳出眼前瑣事登高望遠時最易看見出路。' },
    { id: '摩羯', glyph: '♑', elem: 'earth', dates: '12.22–1.19', ruler: '土星', kw: '登高致遠', trait: '自律堅韌、重長期複利，不聲不響間把遠景落成現實。' },
    { id: '水瓶', glyph: '♒', elem: 'air',   dates: '1.20–2.18',  ruler: '天王星',kw: '獨闢蹊徑', trait: '視角清奇、不受成規束縛，擅用別出心裁的解法打破僵局。' },
    { id: '双鱼', glyph: '♓', elem: 'water', dates: '2.19–3.20',  ruler: '海王星',kw: '夢境共鳴', trait: '想像豐沛、對情緒與美感極度敏銳，最適合用故事與畫面傳情。' },
  ];
  const ELEM_META = {
    fire:  { name: '火象', icon: '🔥', color: '#cf5b36', desc: '行動與靈感引擎：熱情直覺、敢於開新，保持有創造性的目標就能持續發光。' },
    earth: { name: '土象', icon: '⛰', color: '#8b7245', desc: '落地與秩序根基：務實重質感，擅長把構想打磨成拿在手裡踏實的作品。' },
    air:   { name: '風象', icon: '🍃', color: '#4e8098', desc: '思考與聯結天線：善於抽絲剝繭與跨界聯想，用簡潔巧思打動人心。' },
    water: { name: '水象', icon: '💧', color: '#5b5ea6', desc: '共情與審美感知：對氛圍與細節溫度極其敏銳，適度留白能快速回血。' },
  };
  const ORB_ORACLES = [
    { ans: '星光應允', sub: 'YES · 順勢可為', tip: '水晶球內星霧澄明匯聚：此事此刻阻力極低，放手邁出第一步便見回響。' },
    { ans: '月華待圓', sub: 'WAIT · 火候未足', tip: '星霧尚在緩緩盤旋：方向無誤，但還缺一個關鍵訊息，再等兩三日看清再定。' },
    { ans: '雙星交會', sub: 'YES · 貴人相助', tip: '兩道光弧在球心交匯：不必單打獨鬥，找一位信任的夥伴商量會打開新思路。' },
    { ans: '星軌轉向', sub: 'SHIFT · 另闢蹊徑', tip: '霧氣繞開正中改走側弧：眼前的直線未必最省力，換個輕巧做法反而豁然開朗。' },
    { ans: '靜霧藏珠', sub: 'KEEP · 守心自明', tip: '光點沉於球底溫潤微亮：答案其實你早已心裡有數，安靜聽從第一直覺即可。' },
    { ans: '流星破雲', sub: 'YES · 宜速決斷', tip: '一道銀星劃破紫霧：猶豫只會徒耗心神，趁靈感正熱果斷拍板最痛快。' },
  ];

  const orbState = {
    tab: 'daily',      // 'daily' | 'natal' | 'oracle'
    birthMonth: 12,
    birthDay: 9,
    zodiacIdx: 8,      // 射手
    charge: 0,         // 0..1 interactive crystal-ball rub/hold energy
    charging: false,
    revealed: false,
    oraclePick: null,
    dailySeedShift: 0,
    vortexRunning: false,
    vortexRaf: 0,
  };

  function syncZodiacFromBirth() {
    try {
      if (window.Solar) {
        const zName = window.Solar.fromYmd(2000, orbState.birthMonth, orbState.birthDay).getXingZuo();
        const idx = ZODIACS.findIndex(z => z.id === zName);
        if (idx >= 0) orbState.zodiacIdx = idx;
      }
    } catch (_) {}
  }

  function seededHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function highlightOrbElement(elemKey) {
    document.querySelectorAll('#tdOrb .elem-btn').forEach(btn => {
      btn.classList.toggle('focused', btn.dataset.elem === elemKey);
    });
  }

  function setOrbExplain(badge, text) {
    const b = document.getElementById('orbBadge');
    const e = document.getElementById('orbExplain');
    if (b) b.textContent = badge;
    if (e) e.textContent = text;
  }

  function renderOrbPaper() {
    const box = document.getElementById('orbPaper');
    if (!box) return;
    const z = ZODIACS[orbState.zodiacIdx];
    const em = ELEM_META[z.elem];
    highlightOrbElement(z.elem);

    const headerHtml = `
      <div class="orb-picker-row">
        <button class="orb-step-btn" id="orbPrevSign">◁</button>
        <div class="orb-sign-title">${z.glyph} ${z.id}座 <span class="orb-sign-sub">${orbState.birthMonth}/${orbState.birthDay}</span></div>
        <button class="orb-step-btn" id="orbNextSign">▷</button>
      </div>
    `;

    if (orbState.tab === 'daily') {
      const now = new Date();
      const dayKey = now.getFullYear() * 1000 + (now.getMonth() + 1) * 40 + now.getDate() + orbState.zodiacIdx * 17 + orbState.dailySeedShift * 7;
      const sAll  = Math.round(68 + seededHash(dayKey + 1) * 28);
      const sInsp = Math.round(66 + seededHash(dayKey + 2) * 32);
      const sLove = Math.round(64 + seededHash(dayKey + 3) * 32);
      const sWork = Math.round(65 + seededHash(dayKey + 4) * 30);
      const luckyCols = ['靛藍', '琥珀金', '月白', '松煙綠', '暮紫', '硃砂紅'];
      const luckyCol = luckyCols[Math.floor(seededHash(dayKey + 5) * luckyCols.length)];
      const luckyNum = Math.floor(seededHash(dayKey + 6) * 9) + 1;

      if (!orbState.revealed) {
        box.innerHTML = `
          <div>
            ${headerHtml}
            <div style="font-size:11px;color:#6f6457;text-align:center;margin:4px 0 10px">${z.dates} · 主星 ${z.ruler} · ${em.icon}${em.name}</div>
            <div class="orb-prompt-card">
              <div style="font-size:24px;color:#5c3f8a;margin-bottom:4px">${z.glyph}</div>
              <div style="font-weight:700;color:#4a3569;margin-bottom:4px">輕按左側水晶球凝視星霧</div>
              <div style="font-size:10.5px;color:#65584a;line-height:1.45">長按或點按水晶球（或按確認鍵）喚醒星軌，即時占算今日 ${z.id}座 專屬星象運勢。</div>
            </div>
          </div>
          <button class="orb-cast-btn" id="orbInvokeBtn">凝視水晶球啟示</button>
        `;
        setOrbExplain(`${z.id}座 · 候啟`, `已鎖定 ${z.id}座（${em.name}），點按或長按左側水晶球攪動星霧即可揭示今日星象。`);
      } else {
        box.innerHTML = `
          <div>
            ${headerHtml}
            <div style="font-size:10.5px;color:#6f6457;text-align:center;margin-bottom:6px">${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} · 幸運色 ${luckyCol} · 數 ${luckyNum}</div>
            <div class="bar-row"><span style="width:32px">整體</span><div class="bar-track"><div class="bar-fill" style="width:${sAll}%;background:#7c5ca8"></div></div><b>${sAll}</b></div>
            <div class="bar-row"><span style="width:32px">靈感</span><div class="bar-track"><div class="bar-fill" style="width:${sInsp}%;background:#c97834"></div></div><b>${sInsp}</b></div>
            <div class="bar-row"><span style="width:32px">情感</span><div class="bar-track"><div class="bar-fill" style="width:${sLove}%;background:#b8526c"></div></div><b>${sLove}</b></div>
            <div class="bar-row"><span style="width:32px">穩健</span><div class="bar-track"><div class="bar-fill" style="width:${sWork}%;background:#3c756c"></div></div><b>${sWork}</b></div>
          </div>
          <div style="font-size:10.5px;color:#4a3f33;border-top:1px dashed #c8b694;padding-top:5px;line-height:1.4">
            <b>今日關鍵詞：</b>${z.kw}<br>${z.trait}
          </div>
        `;
        setOrbExplain(`${z.id}座今日星象`, `主星${z.ruler}加持，今日整體運勢 ${sAll} 分、靈感 ${sInsp} 分；點選左側四角火/土/風/水符文可探查元素共鳴。`);
      }
    } else if (orbState.tab === 'natal') {
      // Compute balanced real Four-Element distribution anchored to zodiac's primary element + birth day
      const seed = orbState.birthMonth * 31 + orbState.birthDay;
      const w = { fire: 14, earth: 14, air: 14, water: 14 };
      w[z.elem] += 26;
      const secondary = ['fire', 'earth', 'air', 'water'][seed % 4];
      w[secondary] += 12;
      const tertiary = ['air', 'water', 'fire', 'earth'][(seed + 2) % 4];
      w[tertiary] += 6;
      const tot = w.fire + w.earth + w.air + w.water;
      const pct = {
        fire: Math.round(w.fire * 100 / tot),
        earth: Math.round(w.earth * 100 / tot),
        air: Math.round(w.air * 100 / tot),
      };
      pct.water = 100 - pct.fire - pct.earth - pct.air;
      const top2 = Object.entries(pct).sort((a, b) => b[1] - a[1]);

      box.innerHTML = `
        <div>
          ${headerHtml}
          <div class="orb-birth-row">
            <span>生日</span>
            <button class="orb-mini-btn" id="orbMDec">-</button><b>${orbState.birthMonth}月</b><button class="orb-mini-btn" id="orbMInc">+</button>
            <button class="orb-mini-btn" id="orbDDec">-</button><b>${orbState.birthDay}日</b><button class="orb-mini-btn" id="orbDInc">+</button>
          </div>
          <div class="bar-row"><span style="width:34px">🔥火</span><div class="bar-track"><div class="bar-fill" style="width:${pct.fire}%;background:#cf5b36"></div></div><b>${pct.fire}%</b></div>
          <div class="bar-row"><span style="width:34px">⛰土</span><div class="bar-track"><div class="bar-fill" style="width:${pct.earth}%;background:#8b7245"></div></div><b>${pct.earth}%</b></div>
          <div class="bar-row"><span style="width:34px">🍃風</span><div class="bar-track"><div class="bar-fill" style="width:${pct.air}%;background:#4e8098"></div></div><b>${pct.air}%</b></div>
          <div class="bar-row"><span style="width:34px">💧水</span><div class="bar-track"><div class="bar-fill" style="width:${pct.water}%;background:#5b5ea6"></div></div><b>${pct.water}%</b></div>
        </div>
        <div style="font-size:10.5px;color:#4a3f33;border-top:1px dashed #c8b694;padding-top:5px;line-height:1.4">
          <b>星盤底色：</b>${ELEM_META[top2[0][0]].name}(${top2[0][1]}%) × ${ELEM_META[top2[1][0]].name}(${top2[1][1]}%)<br>${z.trait}
        </div>
      `;
      const bindBirth = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
      bindBirth('orbMDec', () => { orbState.birthMonth = ((orbState.birthMonth - 2 + 12) % 12) + 1; syncZodiacFromBirth(); playFoley('card'); renderOrbPaper(); });
      bindBirth('orbMInc', () => { orbState.birthMonth = (orbState.birthMonth % 12) + 1; syncZodiacFromBirth(); playFoley('card'); renderOrbPaper(); });
      bindBirth('orbDDec', () => { const m = maxDayInMonth(2000, orbState.birthMonth); orbState.birthDay = ((orbState.birthDay - 2 + m) % m) + 1; syncZodiacFromBirth(); playFoley('card'); renderOrbPaper(); });
      bindBirth('orbDInc', () => { const m = maxDayInMonth(2000, orbState.birthMonth); orbState.birthDay = (orbState.birthDay % m) + 1; syncZodiacFromBirth(); playFoley('card'); renderOrbPaper(); });
      setOrbExplain(`本命四象 · ${z.id}座`, `調整生日月/日自動切換對應太陽星座與四象權重；${ELEM_META[top2[0][0]].name}主導你的核心底色。`);
    } else {
      // 靈球神諭 (Yes / No Crystal Ball Oracle)
      const pick = orbState.oraclePick;
      box.innerHTML = `
        <div>
          ${headerHtml}
          <div class="orb-prompt-card" style="margin-top:8px">
            ${pick
              ? `<div style="font-size:18px;font-weight:800;color:#4a3569;letter-spacing:2px;margin-bottom:4px">${pick.ans}</div>
                 <div style="font-size:10.5px;color:#8c5620;font-weight:700;margin-bottom:6px">${pick.sub}</div>
                 <div style="font-size:11px;color:#3d332a;line-height:1.45">${pick.tip}</div>`
              : `<div style="font-size:24px;color:#6c4ca0;margin-bottom:4px">✦</div>
                 <div style="font-weight:700;color:#4a3569;margin-bottom:4px">心中默念一個問題</div>
                 <div style="font-size:10.5px;color:#65584a;line-height:1.45">長按或點按左側水晶球攪動星霧，球心將浮現此刻專屬的星諭回答。</div>`}
          </div>
        </div>
        <button class="orb-cast-btn" id="orbInvokeBtn">${pick ? '再問靈球一事' : '喚醒靈球神諭'}</button>
      `;
      setOrbExplain(pick ? pick.ans : '靈球神諭', pick ? pick.tip : '默念心中疑問，點擊「喚醒靈球神諭」或直接輕觸左側水晶球。');
    }

    const prevB = document.getElementById('orbPrevSign');
    const nextB = document.getElementById('orbNextSign');
    const invB  = document.getElementById('orbInvokeBtn');
    if (prevB) prevB.onclick = () => stepOrbSign(-1);
    if (nextB) nextB.onclick = () => stepOrbSign(1);
    if (invB)  invB.onclick = () => triggerOrbChargeBurst();
  }

  function stepOrbSign(delta) {
    orbState.zodiacIdx = (orbState.zodiacIdx + delta + 12) % 12;
    const z = ZODIACS[orbState.zodiacIdx];
    const [m, d] = z.dates.split('–')[0].split('.').map(Number);
    orbState.birthMonth = m;
    orbState.birthDay = d;
    playFoley('card');
    renderOrbPaper();
  }

  function triggerOrbChargeBurst() {
    if (orbState.charging) return;
    orbState.charging = true;
    orbState.charge = 0.05;
    playFoley('chime');
    const t0 = performance.now();
    const dur = 680;
    function step(now) {
      const u = Math.min(1, (now - t0) / dur);
      orbState.charge = u;
      if (u < 1) {
        requestAnimationFrame(step);
      } else {
        orbState.charging = false;
        if (orbState.tab === 'oracle') {
          orbState.oraclePick = ORB_ORACLES[Math.floor(Math.random() * ORB_ORACLES.length)];
        } else {
          orbState.revealed = true;
          orbState.dailySeedShift++;
        }
        renderOrbPaper();
        // Gently relax vortex charge back to serene ambient swirl
        const relaxT0 = performance.now();
        function relax(rNow) {
          const ru = Math.min(1, (rNow - relaxT0) / 550);
          orbState.charge = 1 - ru;
          if (ru < 1) requestAnimationFrame(relax);
        }
        requestAnimationFrame(relax);
      }
    }
    requestAnimationFrame(step);
  }

  // Live 60fps Canvas Stardust Vortex directly over the hand-painted crystal orb
  function startOrbVortex() {
    const canvas = document.getElementById('orbVortexCanvas');
    if (!canvas || orbState.vortexRunning) return;
    orbState.vortexRunning = true;
    const ctx = canvas.getContext('2d');
    const N = 28;
    const stars = Array.from({ length: N }, (_, i) => ({
      ang: (i / N) * Math.PI * 2,
      rad: 8 + (i % 7) * 7.2,
      spd: 0.45 + (i % 5) * 0.22,
      sz: 1.1 + (i % 3) * 0.65,
      hue: i % 2 === 0 ? '#fff4d2' : '#d8c2ff',
    }));
    let last = performance.now();
    let t = 0;
    function tick(now) {
      if (!orbState.vortexRunning) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const boost = 1 + orbState.charge * 6.5;
      t += dt * boost;
      const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2;
      ctx.clearRect(0, 0, W, H);

      // Luminous charging aura glow inside the sphere
      if (orbState.charge > 0.02) {
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, W * 0.48);
        g.addColorStop(0, `rgba(255, 244, 210, ${(0.45 * orbState.charge).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(196, 152, 255, ${(0.28 * orbState.charge).toFixed(3)})`);
        g.addColorStop(1, 'rgba(130, 90, 210, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, W * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      // Swirling constellation motes
      stars.forEach(s => {
        s.ang += dt * s.spd * boost;
        const r = s.rad * (1 - orbState.charge * 0.28 + Math.sin(t * 1.4 + s.ang) * 0.08);
        const x = cx + Math.cos(s.ang) * r;
        const y = cy + Math.sin(s.ang) * r;
        ctx.fillStyle = s.hue;
        ctx.globalAlpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + s.rad)) + orbState.charge * 0.2;
        ctx.beginPath();
        ctx.arc(x, y, s.sz * (1 + orbState.charge * 0.45), 0, Math.PI * 2);
        ctx.fill();
      });

      // Faint zodiac glyph crystallizing at sphere center!
      const z = ZODIACS[orbState.zodiacIdx];
      ctx.globalAlpha = 0.22 + orbState.charge * 0.65;
      ctx.fillStyle = '#fff5dc';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.glyph, cx, cy + 2);
      ctx.globalAlpha = 1;

      orbState.vortexRaf = requestAnimationFrame(tick);
    }
    orbState.vortexRaf = requestAnimationFrame(tick);
  }

  function stopOrbVortex() {
    orbState.vortexRunning = false;
    if (orbState.vortexRaf) cancelAnimationFrame(orbState.vortexRaf);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. TAROT DESK (#tdTarot): 22 MAJOR ARCANA SHUFFLE, FAN PICK, 3D FLIP & SYNTH
  // ═══════════════════════════════════════════════════════════════════════════
  const TAROT_SPREADS = [
    { id: 'guide', name: '現況·阻力·指引', slots: ['現況', '阻力', '指引'] },
    { id: 'time',  name: '過去·現在·未來', slots: ['過去', '現在', '未來'] },
    { id: 'heart', name: '己心·他意·走向', slots: ['己心', '他意', '走向'] },
  ];

  const MAJOR_ARCANA = [
    { num: '0',    name: '愚者',   icon: 'M12 3 L14 9 L20 9 L15 13 L17 19 L12 15 L7 19 L9 13 L4 9 L10 9 Z', up: '赤子初心、勇敢起航：放下過多包袱，輕裝踏出未知的第一步將遇驚喜。', rev: '猶豫冒進或分心失焦：先確認腳下根基再躍起，勿被一時衝動帶著走。' },
    { num: 'I',    name: '魔術師', icon: 'M5 12 C5 8 10 8 12 12 C14 16 19 16 19 12 C19 8 14 8 12 12 C10 16 5 16 5 12 Z', up: '萬事俱備、化意為形：你手邊已握齊工具與才華，現在是主動顯化的好時機。', rev: '力量分散或自我懷疑：收斂多線開工的念頭，先專注把一件事做透。' },
    { num: 'II',   name: '女祭司', icon: 'M14 4 A8 8 0 1 0 14 20 A6 6 0 1 1 14 4 Z', up: '直覺澄明、靜水深流：不必急於喧嘩表態，安靜傾聽內心微聲自有答案。', rev: '訊號未明或過度壓抑：別把所有想法悶在心底，適度核實事實更安心。' },
    { num: 'III',  name: '皇后',   icon: 'M12 5 A5 5 0 1 0 12 15 A5 5 0 1 0 12 5 Z M12 15 L12 21 M9 18 L15 18', up: '豐盛滋養、靈感盛開：極利藝術創作、美感打磨與溫柔呵護人際關係。', rev: '創作倦怠或過度操勞：先把自己照顧好、補充滿足感，靈感才會回流。' },
    { num: 'IV',   name: '皇帝',   icon: 'M6 19 L6 9 L10 13 L12 7 L14 13 L18 9 L18 19 Z', up: '秩序穩固、掌控全局：建立清晰框架與規則，以果斷與自律贏得長期成果。', rev: '過於僵硬或執念太深：保留三分彈性，聽取不同視角反而更有威信。' },
    { num: 'V',    name: '教皇',   icon: 'M12 4 L12 20 M8 8 L16 8 M7 13 L17 13', up: '傳承借鏡、良師益友：參考成熟典範或請教行家，可少走許多彎路。', rev: '打破成規、另立標準：傳統做法已不合身，大膽嘗試屬於自己的新路數。' },
    { num: 'VI',   name: '戀人',   icon: 'M12 19 C7 15 4 11 6 8 C8 5.5 11 6.5 12 9 C13 6.5 16 5.5 18 8 C20 11 17 15 12 19 Z', up: '真誠共鳴、順心抉擇：跟隨真正熱愛的價值作決定，彼此契合度極高。', rev: '猶豫拉扯、標準不一：先釐清內心最在意的一件事，別試圖討好所有面。' },
    { num: 'VII',  name: '戰車',   icon: 'M12 4 L18 16 L12 13 L6 16 Z M8 19 L16 19', up: '意志堅定、破風前行：鎖定目標全力推進，憑藉專注力即可衝破眼前阻礙。', rev: '方向分岔或操之過急：先校準羅盤再踩油門，省下無謂消耗。' },
    { num: 'VIII', name: '力量',   icon: 'M6 14 C6 9 18 9 18 14 C18 18 12 20 12 20 C12 20 6 18 6 14 Z M9 7 C11 5 13 5 15 7', up: '以柔克剛、溫潤定力：不靠硬碰硬，用耐心與從容便能馴服棘手局面。', rev: '心神略疲、容易焦躁：給自己一點喘息空間，找回自信不必事事緊繃。' },
    { num: 'IX',   name: '隱士',   icon: 'M12 4 L15 11 L12 19 L9 11 Z M12 8 A1.5 1.5 0 1 0 12 11', up: '獨處提燈、向內探尋：暫離外界喧囂沉澱片刻，能看透問題最深層的答案。', rev: '過度封閉或獨自硬扛：閉關太久易鑽牛角尖，偶爾走出來聊一聊更敞亮。' },
    { num: 'X',    name: '命運之輪',icon: 'M12 4 A8 8 0 1 0 12 20 A8 8 0 1 0 12 4 Z M12 4 L12 20 M4 12 L20 12', up: '轉機將至、順勢而起：大周期正在悄然轉向有利面，主動迎接變化即可借風。', rev: '短暫反覆、節奏未合：莫與大勢對抗，守住手頭可控處靜候下一波風口。' },
    { num: 'XI',   name: '正義',   icon: 'M12 5 L12 19 M6 9 L18 9 M6 9 L4 14 L8 14 Z M18 9 L16 14 L20 14 Z', up: '因果分明、權衡精準：客觀理智地評估利弊，公平透明的選擇會帶來長安。', rev: '失衡偏差或逃避決斷：正視細節裡被忽略的代價，校正天平才能踏實。' },
    { num: 'XII',  name: '倒吊人', icon: 'M6 6 L18 6 M12 6 L12 17 M9 14 L12 17 L15 14', up: '換位視角、以靜制動：暫停慣性衝刺、倒過來看問題，頓悟就藏在另一面。', rev: '無謂拖延、卡在原地：觀望已經夠久了，是時候放下糾結付諸行動。' },
    { num: 'XIII', name: '死神',   icon: 'M5 17 C9 10 15 6 19 6 C16 10 14 14 14 19', up: '破舊立新、華麗蛻變：一段舊章節自然落幕，乾脆告別才能騰出新生空間。', rev: '念舊不捨、轉型偏慢：緊抓不再合適的舊習慣只會拉慢新生，放心鬆手吧。' },
    { num: 'XIV',  name: '節制',   icon: 'M7 6 L11 11 L7 18 M17 6 L13 11 L17 18 M9 12 L15 12', up: '調和煉金、水乳交融：把兩種看似不同的元素巧妙融合，便能淬出獨到佳作。', rev: '節拍失調、冷熱不均：放慢一點速度重新校對平衡，別讓自己走極端。' },
    { num: 'XV',   name: '惡魔',   icon: 'M8 6 L12 11 L16 6 M7 16 L12 11 L17 16 M12 11 L12 19', up: '直面執念、看清誘惑：察覺是什麼綁住了你的注意力，看破執念即得自由。', rev: '掙脫枷鎖、重掌主權：你正清醒地走出內耗與盲從，重拾輕盈節奏。' },
    { num: 'XVI',  name: '高塔',   icon: 'M9 19 L9 9 L15 9 L15 19 M7 9 L12 4 L17 9 M14 6 L19 3', up: '驟雨破壁、真相浮現：打破脆弱的舊假象雖顯突然，卻是重建穩固基石的契機。', rev: '內部鬆動、提前排雷：趁小裂縫未擴大前主動修補調整，可免去大起大落。' },
    { num: 'XVII', name: '星星',   icon: 'M12 3 L13.8 9.2 L20 11 L13.8 12.8 L12 19 L10.2 12.8 L4 11 L10.2 9.2 Z', up: '清澈希望、靈感療癒：你正走在明亮順遂的軌道上，堅持已化為穩定光彩。', rev: '暫失信心、要求過苛：別因追求完美而忘了欣賞一路走來的亮點，放輕鬆。' },
    { num: 'XVIII',name: '月亮',   icon: 'M15 5 A7 7 0 1 0 15 19 A5.5 5.5 0 1 1 15 5 Z M5 19 Q12 16 19 19', up: '潛意識湧動、霧中探微：直覺極強但表象略迷離，先感受再求證，勿被想像嚇住。', rev: '迷霧漸散、真相明朗：原本模糊的擔憂正逐一落地，疑雲散盡後心更安。' },
    { num: 'XIX',  name: '太陽',   icon: 'M12 8 A4 4 0 1 0 12 16 A4 4 0 1 0 12 8 Z M12 3 L12 6 M12 18 L12 21 M3 12 L6 12 M18 12 L21 12', up: '晴空萬里、喜悅豐收：極為明朗順遂的能量，作品呈現、合作與心情皆大放異彩。', rev: '光芒暫斂、莫忘初衷：好結果仍在路上，只是細節還須打磨，保持樂觀即可。' },
    { num: 'XX',   name: '審判',   icon: 'M12 4 L16 11 L13 11 L15 19 L9 19 L11 11 L8 11 Z', up: '覺醒召喚、階段躍遷：過往積累迎來總結與升級，勇敢回應內心的更高召喚。', rev: '過度自責、遲遲未決：不必反覆糾結過去的小失誤，接納經驗往前看。' },
    { num: 'XXI',  name: '世界',   icon: 'M12 4 A8 8 0 1 0 12 20 A8 8 0 1 0 12 4 Z M8 12 L12 8 L16 12 L12 16 Z', up: '圓滿收官、新篇在望：一個完整周期達成和諧閉環，收穫成就並開啟更闊天地。', rev: '尚差最後一筆收尾：把剩下的細小環節補齊，圓滿就在伸手可及處。' },
  ];

  // Exact 7 arched card transforms matching the 7 hand-painted cards in scene-tarot.jpg!
  const FAN_LAYOUT = [
    { x: 100, y: 120, rot: -24 },
    { x: 158, y: 103, rot: -16 },
    { x: 222, y: 92,  rot: -8  },
    { x: 291, y: 88,  rot: 0   },
    { x: 360, y: 92,  rot: 8   },
    { x: 424, y: 103, rot: 16  },
    { x: 482, y: 120, rot: 24  },
  ];

  const tarotState = {
    spreadIdx: 0,
    fanCards: [],      // 7 dealt cards: { card, rev, drawn }
    drawn: [],         // up to 3 drawn: { card, rev, slotName }
    fanCursor: 3,      // gamepad/keyboard focus index 0..6
    slotCursor: 0,     // focused revealed slot 0..2
    shuffling: false,
  };

  function setTarotExplain(badge, text) {
    const b = document.getElementById('tarotBadge');
    const e = document.getElementById('tarotExplain');
    if (b) b.textContent = badge;
    if (e) e.textContent = text;
  }

  function shuffleTarotDeck(animateRipple = true) {
    const pool = MAJOR_ARCANA.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    tarotState.fanCards = pool.slice(0, 7).map(card => ({
      card,
      rev: Math.random() < 0.34,
      drawn: false,
    }));
    tarotState.drawn = [];
    tarotState.fanCursor = 3;
    tarotState.slotCursor = 0;
    if (animateRipple) {
      playFoley('card');
      tarotState.shuffling = true;
      renderTarotDesk();
      setTimeout(() => {
        tarotState.shuffling = false;
        renderTarotDesk();
      }, 420);
    } else {
      renderTarotDesk();
    }
    const sp = TAROT_SPREADS[tarotState.spreadIdx];
    setTarotExplain(`塔羅洗牌 · ${sp.name}`, `牌組已重洗！用左右鍵或滑鼠在上方七張牌扇中挑出三張，依序翻開「${sp.slots.join(' / ')}」。`);
  }

  function drawTarotFanCard(fanIdx) {
    if (tarotState.shuffling || tarotState.drawn.length >= 3) return;
    const fc = tarotState.fanCards[fanIdx];
    if (!fc || fc.drawn) return;
    fc.drawn = true;
    const sp = TAROT_SPREADS[tarotState.spreadIdx];
    const slotIdx = tarotState.drawn.length;
    tarotState.drawn.push({ card: fc.card, rev: fc.rev, slotName: sp.slots[slotIdx], justFlipped: true });
    tarotState.slotCursor = slotIdx;
    playFoley('card');
    renderTarotDesk();

    // Advance fan cursor to next undrawn card for smooth gamepad flow
    const nextAvail = tarotState.fanCards.findIndex((c, i) => !c.drawn && i >= fanIdx);
    const anyAvail = tarotState.fanCards.findIndex(c => !c.drawn);
    if (nextAvail >= 0) tarotState.fanCursor = nextAvail;
    else if (anyAvail >= 0) tarotState.fanCursor = anyAvail;

    const orient = fc.rev ? '逆位' : '正位';
    const meaning = fc.rev ? fc.card.rev : fc.card.up;
    setTarotExplain(`${sp.slots[slotIdx]} · ${fc.card.num} ${fc.card.name}（${orient}）`, meaning);
    setTimeout(() => {
      if (tarotState.drawn[slotIdx]) tarotState.drawn[slotIdx].justFlipped = false;
    }, 520);
  }

  function showTarotSynthesis() {
    if (tarotState.drawn.length < 3) return;
    const [a, b, c] = tarotState.drawn;
    const sp = TAROT_SPREADS[tarotState.spreadIdx];
    const upCount = tarotState.drawn.filter(x => !x.rev).length;
    const tone = upCount >= 2 ? '整體牌陣正位能量主導，勢頭開闊可進' : '牌陣偏重內省與校準，先理順內在再推進最穩';
    setTarotExplain(
      `三牌總評 · ${sp.name}`,
      `${tone}：以「${a.card.name}${a.rev ? '逆' : '正'}」定調${sp.slots[0]}，穿越「${b.card.name}${b.rev ? '逆' : '正'}」之${sp.slots[1]}，最終匯向「${c.card.name}${c.rev ? '逆' : '正'}」的${sp.slots[2]}。`
    );
  }

  function renderTarotDesk() {
    const fan = document.getElementById('tarotFan');
    const slots = document.getElementById('tarotSlots');
    const synthBtn = document.getElementById('tarotSynthBtn');
    if (!fan || !slots) return;

    fan.innerHTML = '';
    tarotState.fanCards.forEach((fc, idx) => {
      const pos = FAN_LAYOUT[idx];
      const b = document.createElement('button');
      b.className = 'fan-card-btn'
        + (fc.drawn ? ' drawn' : '')
        + (!fc.drawn && idx === tarotState.fanCursor && tarotState.drawn.length < 3 ? ' cursor-on' : '')
        + (tarotState.shuffling ? ' shuffling' : '');
      b.style.left = `${pos.x}px`;
      b.style.top = `${pos.y}px`;
      b.style.setProperty('--rot', `${pos.rot}deg`);
      b.style.animationDelay = `${idx * 35}ms`;
      b.setAttribute('aria-label', `抽取第 ${idx + 1} 張牌`);
      b.onmouseenter = () => {
        if (!fc.drawn && tarotState.drawn.length < 3) {
          tarotState.fanCursor = idx;
          fan.querySelectorAll('.fan-card-btn').forEach((el, i) => el.classList.toggle('cursor-on', i === idx));
        }
      };
      b.onclick = () => drawTarotFanCard(idx);
      fan.appendChild(b);
    });

    const sp = TAROT_SPREADS[tarotState.spreadIdx];
    slots.innerHTML = '';
    sp.slots.forEach((slotName, idx) => {
      const item = tarotState.drawn[idx];
      const div = document.createElement('div');
      div.className = 'slot-card'
        + (item ? ' revealed' : '')
        + (item && item.justFlipped ? ' flipping' : '')
        + (item && idx === tarotState.slotCursor ? ' focused' : '');
      if (item) {
        const orient = item.rev ? '逆位' : '正位';
        div.innerHTML = `
          <div class="tc-slot">${slotName}</div>
          <div class="tc-num">${item.card.num}</div>
          <svg class="tc-glyph${item.rev ? ' rev' : ''}" viewBox="0 0 24 24" width="26" height="26" fill="none">
            <path d="${item.card.icon}" stroke="#5b3d1e" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <div class="tc-name">${item.card.name}</div>
          <div class="tc-orient${item.rev ? ' rev' : ''}">${orient}</div>
        `;
        const show = () => {
          tarotState.slotCursor = idx;
          slots.querySelectorAll('.slot-card').forEach((x, i) => x.classList.toggle('focused', i === idx));
          setTarotExplain(`${slotName} · ${item.card.num} ${item.card.name}（${orient}）`, item.rev ? item.card.rev : item.card.up);
        };
        div.addEventListener('mouseenter', show);
        div.addEventListener('click', show);
      } else {
        div.innerHTML = `<div class="tc-empty">${slotName}</div>`;
      }
      slots.appendChild(div);
    });

    if (synthBtn) {
      synthBtn.style.display = tarotState.drawn.length === 3 ? 'inline-flex' : 'none';
    }
  }

  // ── Unified Initialization & Gamepad/Keyboard Dispatcher ──────────────────
  function init(opts = {}) {
    mpAnimateInk = opts.animateMarauderInk || null;

    // 1. Mingpan desk props
    document.querySelectorAll('#tdCompass .mp-prop-btn').forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => updateMpPropCursor(idx));
      btn.addEventListener('click', () => selectMingpanProp(btn.dataset.mp, true));
    });
    renderCurrentMingpan();
    updateMpPropCursor(0);

    // 2. Crystal Orb controls & interactive sphere hitbox
    document.querySelectorAll('#orbSubNav .sub-pill').forEach(b => {
      b.onclick = () => {
        document.querySelectorAll('#orbSubNav .sub-pill').forEach(x => x.classList.toggle('active', x === b));
        orbState.tab = b.dataset.orb;
        playFoley('card');
        renderOrbPaper();
      };
    });
    document.querySelectorAll('#tdOrb .elem-btn').forEach(btn => {
      const show = () => {
        const key = btn.dataset.elem;
        const em = ELEM_META[key];
        highlightOrbElement(key);
        playFoley('card');
        setOrbExplain(`${em.icon}${em.name}能量`, em.desc);
      };
      btn.addEventListener('mouseenter', show);
      btn.addEventListener('click', show);
    });
    const orbHit = document.getElementById('orbSphereHit');
    if (orbHit) {
      orbHit.onclick = () => triggerOrbChargeBurst();
    }
    syncZodiacFromBirth();
    renderOrbPaper();

    // 3. Tarot controls -> delegated to Hearthstone LUNA 78-card engine (ui/tarot-hearthstone.js)
    if (window.TarotHearthstone) {
      window.TarotHearthstone.init();
    }
  }

  function onEnterMode(modeId) {
    if (modeId === 'compass') {
      renderCurrentMingpan();
    } else if (modeId === 'orb') {
      startOrbVortex();
      renderOrbPaper();
    } else if (modeId === 'tarot' && window.TarotHearthstone) {
      window.TarotHearthstone.onEnter();
    }
  }

  function onLeaveMode(modeId) {
    if (modeId === 'orb') stopOrbVortex();
    else if (modeId === 'tarot' && window.TarotHearthstone) window.TarotHearthstone.onLeave();
  }

  // Unified R36S Gamepad / Keyboard Handler inside Top-Down Modes
  function handleTopdownAction(modeId, action) {
    if (modeId === 'compass') {
      // L1/R1 cycles the 4 Chinese divination props cleanly!
      if (action === 'l1' || action === 'r1') {
        const next = (mpCursorIdx + (action === 'r1' ? 1 : -1) + 4) % 4;
        selectMingpanProp(MP_ORDER[next], true);
        return true;
      }
      if (mpActiveKey === 'bazi') {
        if (baziState.phase === 'input') {
          if (action === 'up')   { baziState.focusRow = (baziState.focusRow + 4) % 5; renderBaziPaper(); return true; }
          if (action === 'down') { baziState.focusRow = (baziState.focusRow + 1) % 5; renderBaziPaper(); return true; }
          if (action === 'left' || action === 'right') {
            const fields = ['year', 'month', 'day', 'shichen'];
            if (baziState.focusRow < 4) stepBaziField(fields[baziState.focusRow], action === 'right' ? 1 : -1);
            return true;
          }
          if (action === 'a') {
            if (baziState.focusRow === 4) castBaziRitual();
            else { baziState.focusRow = Math.min(4, baziState.focusRow + 1); renderBaziPaper(); }
            return true;
          }
        } else if (action === 'a') {
          baziState.phase = 'input';
          transitionMpPaper(renderBaziPaper);
          return true;
        }
      } else if (mpActiveKey === 'liuyao') {
        if (action === 'left' || action === 'right') {
          liuyaoState.subMode = liuyaoState.subMode === 'coins' ? 'shengbei' : 'coins';
          transitionMpPaper(renderLiuyaoPaper);
          return true;
        }
        if (action === 'a') {
          if (liuyaoState.subMode === 'coins') {
            if (liuyaoState.throws.length < 6) performCoinToss(false);
            else { liuyaoState.throws = []; transitionMpPaper(renderLiuyaoPaper); }
          } else {
            if (liuyaoState.beiHistory.length < 3) performBeiToss();
            else { liuyaoState.beiHistory = []; renderLiuyaoPaper(); }
          }
          return true;
        }
      } else if (mpActiveKey === 'meihua') {
        if (meihuaState.phase === 'input') {
          if (action === 'up')   { meihuaState.focusIdx = (meihuaState.focusIdx + 3) % 4; renderMeihuaPaper(); return true; }
          if (action === 'down') { meihuaState.focusIdx = (meihuaState.focusIdx + 1) % 4; renderMeihuaPaper(); return true; }
          if (action === 'left' || action === 'right') {
            const dir = action === 'right' ? 1 : -1;
            if (meihuaState.focusIdx === 0) { meihuaState.num1 = ((meihuaState.num1 - 1 + dir + 8) % 8) + 1; playFoley('card'); renderMeihuaPaper(); }
            else if (meihuaState.focusIdx === 1) { meihuaState.num2 = ((meihuaState.num2 - 1 + dir + 8) % 8) + 1; playFoley('card'); renderMeihuaPaper(); }
            return true;
          }
          if (action === 'a') {
            if (meihuaState.focusIdx === 3) castMeihua('time');
            else castMeihua('num');
            return true;
          }
        } else if (action === 'a') {
          meihuaState.phase = 'input';
          transitionMpPaper(renderMeihuaPaper);
          return true;
        }
      } else if (mpActiveKey === 'qimen') {
        const ringIdx = OUTER_RING.indexOf(qimenState.selectedPalace);
        if (action === 'left' || action === 'right') {
          qimenState.selectedPalace = OUTER_RING[(ringIdx + (action === 'right' ? 1 : 7)) % 8];
          playFoley('card');
          renderQimenPaper();
          return true;
        }
        if (action === 'up' || action === 'down') {
          qimenState.hourOffset += (action === 'up' ? 1 : -1);
          playFoley('seal');
          triggerCompassSpin();
          transitionMpPaper(renderQimenPaper);
          return true;
        }
        if (action === 'a') {
          qimenState.hourOffset = 0;
          playFoley('seal');
          triggerCompassSpin();
          transitionMpPaper(renderQimenPaper);
          return true;
        }
      }
      return false;
    }

    if (modeId === 'orb') {
      if (action === 'left' || action === 'right') {
        stepOrbSign(action === 'right' ? 1 : -1);
        return true;
      }
      if (action === 'l1' || action === 'r1') {
        const tabs = ['daily', 'natal', 'oracle'];
        const next = (tabs.indexOf(orbState.tab) + (action === 'r1' ? 1 : 2)) % 3;
        orbState.tab = tabs[next];
        document.querySelectorAll('#orbSubNav .sub-pill').forEach(x => x.classList.toggle('active', x.dataset.orb === orbState.tab));
        playFoley('card');
        renderOrbPaper();
        return true;
      }
      if (action === 'a') {
        triggerOrbChargeBurst();
        return true;
      }
      return false;
    }

    if (modeId === 'tarot') {
      return window.TarotHearthstone ? window.TarotHearthstone.handleAction(action) : false;
    }
    return false;
  }

  global.Divination = {
    init,
    onEnterMode,
    onLeaveMode,
    handleTopdownAction,
    selectMingpanProp,
    shuffleTarotDeck,
    triggerOrbChargeBurst,
  };
})(window);
