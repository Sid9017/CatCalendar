/* ═══════════════════════════════════════════════════════════════════════════
 * Cat Calendar (喵历) — LUNA 78-Card Tarot & Hearthstone Golden Particle VFX
 *
 * - All 78 untouched original card faces from LUNA塔罗牌-2025-10-27.pdf
 *   (10x8 offline sprite atlas `media/tarot/luna-deck-atlas.jpg`, 180x334/card)
 * - 8 physical hand-painted fan cards lifting cleanly beneath/above cat paws
 * - Authentic Hearthstone 3-phase Golden Particle VFX (60fps additive canvas):
 *     1. Hover/Select: spring levitation, card straighten, neighbor parting,
 *        breathing multi-layer amber-gold rim halo + rising golden embers
 *     2. Draw/Flip: parabolic flight with golden comet ribbon -> 180deg 3D
 *        rotateY flip -> blinding golden vertical light slash at 90deg swap
 *     3. Slam/Placement: heavy drop scale bounce, micro screen shake, dual
 *        expanding golden shockwave rings, 44-particle radial shard burst,
 *        additive flash bloom, and synchronized thud + golden chord audio
 * - Diegetic animated desk props (ZERO modern HTML pills!):
 *     - Brass Service Bell (left): ring to switch spread OR summon 3-card synthesis
 *     - Leather Grimoire Book (right): animated illustrated 78-card meaning compendium
 *     - Brass Hourglass (top-left): flip 180deg with golden sand burst to reshuffle
 * ═══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  const ATLAS_COLS = 10;
  const ATLAS_ROWS = 8;

  // ── Complete 78-Card LUNA Tarot Deck (exact page order P2..P79 -> atlas index 0..77!) ──
  const MAJOR_DATA = [
    ['0',    '愚者',     'The Fool',          '風', '赤子起航', '放下顧慮與成見，以純粹好奇心踏出全新旅程，驚喜正藏在未知處。', '衝動跳躍或猶豫不前：先檢視腳下踏腳石，別讓焦慮遮住初心。'],
    ['I',    '魔術師',   'The Magician',      '風', '化意為形', '你手邊已備齊才華、工具與資源，此刻主動出手最容易將構想顯化。', '注意力分散或自信不足：收起多頭試探，先把最核心的一件事做精。'],
    ['II',   '女祭司',   'The High Priestess','水', '靜水直覺', '真相藏在喧囂之下，安靜觀察並信任第一直覺，答案自然浮現。', '過度壓抑或資訊未明：別急著做猜測，留點時間讓線索慢慢沉澱。'],
    ['III',  '皇后',     'The Empress',       '土', '豐盛創造', '靈感與美感如春草滋長，極利創作、打磨作品與溫柔滋養關係。', '付出過多導致疲憊：先好好照顧自己、補充生活質感，靈感便會回流。'],
    ['IV',   '皇帝',     'The Emperor',       '火', '秩序掌控', '以清晰的結構、邊界與自律穩住大局，果斷決策能建立長期根基。', '過於緊繃或固守成見：保留三分柔軟與彈性，局面會更順暢。'],
    ['V',    '教皇',     'The Hierophant',    '土', '典範借鏡', '向成熟經驗、體系或可信賴的良師取經，能幫你避開無謂彎路。', '跳出陳規自闢新徑：舊方法已不再合身，大膽嘗試屬於你的表達。'],
    ['VI',   '戀人',     'The Lovers',        '風', '真心契合', '依循真正熱愛的價值作抉擇，真誠共鳴會為合作與關係注入光彩。', '標準搖擺或內心拉扯：問自己最看重哪一項，別想面面俱到。'],
    ['VII',  '戰車',     'The Chariot',       '水', '破風前行', '目標明確、意志集中，駕馭好對立力量便能一路披荊斬棘抵達終點。', '節奏過急或方向發散：先校準航向再加速，能省下一半力氣。'],
    ['VIII', '力量',     'Strength',          '火', '以柔克剛', '真正強大源於從容與耐心，溫和而堅定地引導就能馴服棘手難題。', '心神略疲、易生急躁：放慢呼吸找回底氣，不必靠硬撐證明自己。'],
    ['IX',   '隱士',     'The Hermit',        '土', '提燈內省', '暫時抽離喧鬧獨處片刻，內心那盞微光會照清你最深層的方向。', '閉門造車或過度孤立：思考夠久了，適時走出門聊一聊更敞亮。'],
    ['X',    '命運之輪', 'Wheel of Fortune',  '火', '轉機順勢', '周期正悄然轉向順風區，靈活接住眼前出現的新契機即可乘勢而起。', '短暫反覆與小插曲：別跟節奏較勁，穩住可控細節靜候下一波風口。'],
    ['XI',   '正義',     'Justice',           '風', '明鏡權衡', '客觀梳理因果與利弊，公平透明的選擇會帶來長久踏實的回報。', '天平微偏或逃避面對：誠實核對被忽略的代價，校正後心自然安。'],
    ['XII',  '倒吊人',   'The Hanged Man',    '水', '換位頓悟', '暫停慣性推進、倒過來看眼前的難題，破局的妙招就在另一側視角。', '無謂拖延與停滯：等待已經足夠，是時候放下糾結付諸行動。'],
    ['XIII', '死神',     'Death',             '水', '蛻變新生', '一段舊章節自然收尾，乾脆告別不合時宜的執念才能迎接新生。', '念舊不捨、轉型偏慢：緊抓過去只會拖慢腳步，放心翻開新頁吧。'],
    ['XIV',  '節制',     'Temperance',        '火', '調和煉金', '將不同特質巧妙融合、拿捏恰到好處的分寸，終能淬出獨到佳作。', '冷熱失衡或節奏偏急：微調作息與投入比例，重回舒展節拍。'],
    ['XV',   '惡魔',     'The Devil',         '土', '看破執念', '覺察是什麼慾望或慣性牽住了你，看清鎖鏈其實本就沒有上鎖。', '清醒抽離、重獲自由：你正在擺脫內耗與束縛，找回輕盈主導權。'],
    ['XVI',  '高塔',     'The Tower',         '火', '破壁明真', '突如其來的打破雖顯劇烈，卻清除了脆弱假象，為穩固重建騰出空地。', '提前察覺隱患：趁裂縫還小時主動修補調整，就能化解大起大落。'],
    ['XVII', '星星',     'The Star',          '風', '清澈希望', '星光溫柔照亮前路，過往堅持已凝聚成清透的靈感與治癒力量。', '暫失信心或自我要求過苛：抬頭看看已經走出的風景，你比想像中更亮。'],
    ['XVIII','月亮',     'The Moon',          '水', '霧中探微', '直覺與想像力極為豐富，在迷霧散盡前先溫柔感受、莫被假想嚇住。', '雲霧漸開、疑惑落地：原本模糊的不安正逐一清晰，真相並不可怕。'],
    ['XIX',  '太陽',     'The Sun',           '火', '晴朗豐收', '陽光普照般明朗暢快的能量，創意呈現、合作與心情皆大放異彩。', '光芒暫被薄雲遮掩：好結果依然在路上，補齊最後細節便會綻放。'],
    ['XX',   '審判',     'Judgement',         '火', '覺醒躍遷', '過往點滴匯成清晰召喚，勇敢回應內心的升級渴望、邁入新階。', '過度回頭自責：接納已發生的經驗作為養分，輕裝向前回應新局。'],
    ['XXI',  '世界',     'The World',         '土', '圓滿閉環', '一個完整周期達成和諧收官，盡情收穫成果並眺望更遼闊的天地。', '距離圓滿只差最後一筆：把收尾細節補齊，就能安心開啟下一程。'],
  ];

  const SUIT_META = {
    swords:    { zh: '寶劍', en: 'Swords',    elem: '風', theme: '思維、決斷與清晰邊界' },
    wands:     { zh: '權杖', en: 'Wands',     elem: '火', theme: '行動、熱情與創意開拓' },
    cups:      { zh: '聖杯', en: 'Cups',      elem: '水', theme: '情感、直覺與靈感共鳴' },
    pentacles: { zh: '星幣', en: 'Pentacles', elem: '土', theme: '落地、工藝與踏實積累' },
  };

  const PIP_INFO = [
    ['王牌', 'Ace',   '新芽初啟', '純粹嶄新的能量種子落在眼前，最適合立刻開啟新嘗試。', '時機未熟或猶豫起步：先理清初衷再出手更穩。'],
    ['二',   'Two',   '平衡抉擇', '面對兩股選項保持冷靜權衡，找到兼顧雙方的支點。', '陷入拉扯或迴避選擇：挑出最核心的一項先定案。'],
    ['三',   'Three', '協作擴展', '三方合力或初見成果，開放交流能把格局再推高一階。', '節奏未對齊：先統一期待與分工，避免各自使力。'],
    ['四',   'Four',  '安穩築基', '暫時收攏步伐守住既有成果，在安穩節奏中儲備能量。', '略顯封閉停滯：適度透氣與更新，莫讓安逸變僵化。'],
    ['五',   'Five',  '磨礪試煉', '遇到小波折或競爭摩擦，把它當作校準實力的磨刀石。', '風波漸息：放下勝負執念，轉向建設性解法更划算。'],
    ['六',   'Six',   '順流過渡', '穿越顛簸迎來平順回報，帶著經驗輕裝邁向下一站。', '尚有未了牽掛：清理完手邊小尾單就能真正輕裝前行。'],
    ['七',   'Seven', '巧思堅守', '以策略與耐力守住陣地，換個巧妙切角更能勝出。', '思慮過多反增負擔：化繁為簡，回歸直白有效的做法。'],
    ['八',   'Eight', '專注提速', '全心投入打磨或迅速推進，很快便見扎實進度。', '求快易出疏漏或暫時受限：放慢半拍檢查細節即可鬆綁。'],
    ['九',   'Nine',  '獨立豐盈', '靠自身耕耘走到收穫前夜，保持最後一程的從容底氣。', '別讓隱憂消耗睡眠：其實底牌比你以為的更牢靠。'],
    ['十',   'Ten',   '圓滿承載', '階段積累達到高峰，享受豐盛成果並規劃下一輪輕裝。', '擔子背得太滿：學會分享或卸下多餘責任，身心更輕鬆。'],
  ];

  const COURT_INFO = [
    ['國王', 'King',   '成熟駕馭', '以全局視野與沉穩掌控力引領事務，游刃有餘。', '防範過度主觀：多聽身邊一線回饋會更圓融。'],
    ['皇后', 'Queen',  '溫潤洞察', '兼具敏銳感知與優雅自信，以魅力與深度贏得認可。', '先安頓好自身情緒界線，不必替所有人兜底。'],
    ['騎士', 'Knight', '迅捷奔赴', '帶著鮮明熱情與執行力全速前進，快速打開局面。', '衝勁十足但須看路標，別因急於抵達而跳過關鍵步驟。'],
    ['侍從', 'Page',   '好奇探索', '收到新鮮消息或萌生靈感火花，以初學者心態大膽嘗試。', '想法多而落地少：挑最有趣的一個點子先做出原型。'],
  ];

  // Build exact 78-card array matching atlas indices 0..77 (PDF Pages 2..79)
  const LUNA_DECK = [];
  function pushSuitPips(suitKey, startIdx) {
    const sm = SUIT_META[suitKey];
    PIP_INFO.forEach((p, i) => {
      LUNA_DECK.push({
        atlasIdx: startIdx + i,
        isMajor: false,
        num: `${sm.zh}${p[0]}`,
        name: `${sm.zh}${p[0]}`,
        en: `${p[1]} of ${sm.en}`,
        elem: sm.elem,
        kw: p[2],
        up: `${sm.zh}${p[0]}（${sm.theme}）正位：${p[3]}`,
        rev: `${sm.zh}${p[0]}（${sm.theme}）逆位：${p[4]}`,
      });
    });
  }
  function pushSuitCourt(suitKey, startIdx) {
    const sm = SUIT_META[suitKey];
    COURT_INFO.forEach((c, i) => {
      LUNA_DECK.push({
        atlasIdx: startIdx + i,
        isMajor: false,
        num: `${sm.zh}${c[0]}`,
        name: `${sm.zh}${c[0]}`,
        en: `${c[1]} of ${sm.en}`,
        elem: sm.elem,
        kw: c[2],
        up: `${sm.zh}${c[0]}（${sm.theme}）正位：${c[3]}`,
        rev: `${sm.zh}${c[0]}（${sm.theme}）逆位：${c[4]}`,
      });
    });
  }

  // Exact PDF Page mapping:
  // 0..9   (P2..P11)  : Swords Ace..Ten
  pushSuitPips('swords', 0);
  // 10..31 (P12..P33) : 22 Major Arcana (0 Fool .. XXI World)
  MAJOR_DATA.forEach((m, i) => {
    LUNA_DECK.push({
      atlasIdx: 10 + i,
      isMajor: true,
      num: m[0],
      name: m[1],
      en: m[2],
      elem: m[3],
      kw: m[4],
      up: `${m[0]} ${m[1]}正位：${m[5]}`,
      rev: `${m[0]} ${m[1]}逆位：${m[6]}`,
    });
  });
  // 32..35 (P34..P37) : Court of Swords
  pushSuitCourt('swords', 32);
  // 36..39 (P38..P41) : Court of Wands
  pushSuitCourt('wands', 36);
  // 40..43 (P42..P45) : Court of Cups
  pushSuitCourt('cups', 40);
  // 44..47 (P46..P49) : Court of Pentacles
  pushSuitCourt('pentacles', 44);
  // 48..57 (P50..P59) : Wands Ace..Ten
  pushSuitPips('wands', 48);
  // 58..67 (P60..P69) : Cups Ace..Ten
  pushSuitPips('cups', 58);
  // 68..77 (P70..P79) : Pentacles Ace..Ten
  pushSuitPips('pentacles', 68);

  const TAROT_SPREADS = [
    { id: 'guide', name: '現況 · 阻力 · 指引', slots: ['現況', '阻力', '指引'] },
    { id: 'time',  name: '過去 · 現在 · 未來', slots: ['過去', '現在', '未來'] },
    { id: 'heart', name: '己心 · 他意 · 走向', slots: ['己心', '他意', '走向'] },
  ];

  // Exact 8-card arched fan layout — unified 70:135 LUNA card proportion (58w x 112h)!
  const FAN8 = [
    { cx: 142, cy: 166, rot: -25.5 },
    { cx: 186, cy: 146, rot: -18.0 },
    { cx: 234, cy: 133, rot: -10.5 },
    { cx: 286, cy: 126, rot: -3.2  },
    { cx: 344, cy: 126, rot:  3.2  },
    { cx: 396, cy: 133, rot:  10.5 },
    { cx: 444, cy: 146, rot:  18.0 },
    { cx: 488, cy: 166, rot:  25.5 },
  ];
  const FAN_W = 58;
  const FAN_H = 112;

  // Exact 3 gold slot centers matching re-aligned 70:135 double-gold frames on tarot-desk-clean.jpg!
  // LUNA card size: 66w x 127h px (0.5197 exact!) -> crisp 4px uniform breathing margin on all 4 sides!
  const SLOTS3 = [
    { cx: 222, cy: 286, w: 66, h: 127 },
    { cx: 320, cy: 286, w: 66, h: 127 },
    { cx: 418, cy: 286, w: 66, h: 127 },
  ];

  function formatCardTitle(card) {
    return card.isMajor ? `${card.num} ${card.name}` : card.name;
  }

  // ── Procedural Hearthstone-Style Web Audio SFX ────────────────────────────
  let actx = null;
  function getAudio() {
    try {
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) actx = new AC();
      }
      if (actx && actx.state === 'suspended') actx.resume();
    } catch (_) {}
    return actx;
  }

  function playTarotSfx(kind, idx = 0) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      if (kind === 'hover') {
        // Classic Hearthstone musical rising card-sweep whisper (pentatonic pitch across cards 0..7)
        const scale = [493.88, 554.37, 622.25, 659.25, 739.99, 830.61, 932.33, 987.77];
        const f = scale[Math.max(0, Math.min(7, idx))] || 622.25;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f * 0.92, now);
        o.frequency.exponentialRampToValueAtTime(f * 1.06, now + 0.09);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.024, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        o.connect(g).connect(ctx.destination);
        o.start(now); o.stop(now + 0.14);
      } else if (kind === 'whoosh') {
        // Card lift & spin whoosh
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(240, now);
        o.frequency.exponentialRampToValueAtTime(640, now + 0.18);
        o.frequency.exponentialRampToValueAtTime(320, now + 0.34);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.07);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        o.connect(g).connect(ctx.destination);
        o.start(now); o.stop(now + 0.38);
      } else if (kind === 'slam' || kind === 'slamMajor') {
        // Weighty Hearthstone wooden table THUD + radiant Golden Legendary harmonic chord!
        const thud = ctx.createOscillator(), tg = ctx.createGain();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(145, now);
        thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        tg.gain.setValueAtTime(0.14, now);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        thud.connect(tg).connect(ctx.destination);
        thud.start(now); thud.stop(now + 0.20);

        const notes = kind === 'slamMajor' ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
        notes.forEach((f, i) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, now + 0.02 + i * 0.025);
          g.gain.setValueAtTime(0.0001, now + 0.02 + i * 0.025);
          g.gain.linearRampToValueAtTime(kind === 'slamMajor' ? 0.042 : 0.03, now + 0.04 + i * 0.025);
          g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'slamMajor' ? 0.92 : 0.56));
          o.connect(g).connect(ctx.destination);
          o.start(now + 0.02 + i * 0.025);
          o.stop(now + 0.98);
        });
      } else if (kind === 'bell') {
        // Crisp antique brass service bell "DING!" with warm overtones
        [1318.5, 2637.0, 3951.1].forEach((f, i) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.06 / (i + 1), now + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85 / (i * 0.5 + 1));
          o.connect(g).connect(ctx.destination);
          o.start(now); o.stop(now + 0.9);
        });
      } else if (kind === 'sand') {
        // Gentle golden hourglass shimmer
        [680, 820, 960, 1140].forEach((f, i) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f, now + i * 0.045);
          g.gain.setValueAtTime(0.0001, now + i * 0.045);
          g.gain.linearRampToValueAtTime(0.026, now + i * 0.045 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.35);
          o.connect(g).connect(ctx.destination);
          o.start(now + i * 0.045); o.stop(now + i * 0.045 + 0.38);
        });
      } else if (kind === 'book') {
        // Soft leather diary cover thud / close
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(220, now);
        o.frequency.exponentialRampToValueAtTime(86, now + 0.12);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.055, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        o.connect(g).connect(ctx.destination);
        o.start(now); o.stop(now + 0.16);
      } else if (kind === 'packOpen') {
        // Hearthstone card-pack opening luminous swelling magical chord!
        const notes = [293.66, 440.0, 554.37, 659.25, 880.0];
        notes.forEach((f, i) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = i % 2 === 0 ? 'triangle' : 'sine';
          o.frequency.setValueAtTime(f * 0.96, now + i * 0.035);
          o.frequency.exponentialRampToValueAtTime(f, now + i * 0.035 + 0.18);
          g.gain.setValueAtTime(0.0001, now + i * 0.035);
          g.gain.linearRampToValueAtTime(0.038, now + i * 0.035 + 0.09);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
          o.connect(g).connect(ctx.destination);
          o.start(now + i * 0.035); o.stop(now + 1.1);
        });
      } else if (kind === 'inkWhisper') {
        // Subtle organic liquid-ink soak / quill whisper for Tom Riddle's Diary lines
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(520 + (idx % 5) * 42, now);
        o.frequency.exponentialRampToValueAtTime(310, now + 0.14);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.012, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        o.connect(g).connect(ctx.destination);
        o.start(now); o.stop(now + 0.17);
      }
    } catch (_) {}
  }

  // ── Hearthstone 60fps Additive Golden Particle & Shockwave Engine ─────────
  // NOTE: Soft golden card-edge aura lives directly inside the card DOM transform (0.00px drift!);
  // this canvas renders PURE organic rising golden wisps, embers, star shards, comet trails,
  // 90deg flip slashes, and slam shockwaves sampled from LIVE screen coordinates!
  const fx = {
    canvas: null,
    ctx: null,
    running: false,
    raf: 0,
    lastTs: 0,
    t: 0,
    particles: [],
    rings: [],
    slashes: [],
    beams: [],
    flashes: [],
    godRays: [],         // Hearthstone pack-opening rotating volumetric golden light rays!
    hoverEl: null,       // live DOM element of hovered card -> exact getBoundingClientRect()!
    diaryFloat: false,   // ambient golden sparks rising around the floating open Tom Riddle diary
    slotGlows: [],       // active golden settling embers on revealed slots
    shakeAmp: 0,
  };

  function getLiveElementBox(el) {
    if (!el || !fx.canvas) return null;
    const cRect = fx.canvas.getBoundingClientRect();
    if (!cRect.width || !cRect.height) return null;
    const r = el.getBoundingClientRect();
    const sx = 640 / cRect.width;
    const sy = 480 / cRect.height;
    return {
      cx: (r.left + r.width * 0.5 - cRect.left) * sx,
      cy: (r.top + r.height * 0.5 - cRect.top) * sy,
      w: r.width * sx,
      h: r.height * sy,
    };
  }

  function spawnParticle(p) {
    if (fx.particles.length > 320) fx.particles.shift();
    fx.particles.push(p);
  }

  function emitRectEdgeEmbers(cx, cy, w, h, rotDeg, count, speedScale = 1.0) {
    const rad = rotDeg * Math.PI / 180;
    const ca = Math.cos(rad), sa = Math.sin(rad);
    for (let i = 0; i < count; i++) {
      const edge = Math.floor(Math.random() * 4);
      let lx, ly;
      if (edge === 0) { lx = (Math.random() - 0.5) * w; ly = -h * 0.5; }
      else if (edge === 1) { lx = (Math.random() - 0.5) * w; ly = h * 0.5; }
      else if (edge === 2) { lx = -w * 0.5; ly = (Math.random() - 0.5) * h; }
      else { lx = w * 0.5; ly = (Math.random() - 0.5) * h; }
      const wx = cx + lx * ca - ly * sa;
      const wy = cy + lx * sa + ly * ca;
      const outAng = Math.atan2(wy - cy, wx - cx) + (Math.random() - 0.5) * 0.55;
      const spd = (8 + Math.random() * 20) * speedScale;
      const roll = Math.random();
      spawnParticle({
        x: wx, y: wy,
        vx: Math.cos(outAng) * spd * 0.55 + (Math.random() - 0.5) * 8,
        vy: -18 - Math.random() * 28 * speedScale,
        size: roll < 0.22 ? (6.5 + Math.random() * 6.0) : (1.3 + Math.random() * 2.2),
        life: 0,
        maxLife: roll < 0.22 ? (0.55 + Math.random() * 0.45) : (0.45 + Math.random() * 0.55),
        kind: roll < 0.22 ? 'wisp' : (roll < 0.50 ? 'star' : 'ember'),
        hue: roll < 0.22 ? '#ffae30' : (roll < 0.60 ? '#fff4be' : '#ffba38'),
      });
    }
  }

  function emitSlamExplosion(cx, cy, w, h, isMajor) {
    // 1. Camera trauma micro-shake!
    fx.shakeAmp = isMajor ? 4.2 : 2.8;
    // 2. Dual Hearthstone golden shockwave rings
    fx.rings.push({ x: cx, y: cy, r: 22, maxR: isMajor ? 118 : 92, life: 0, maxLife: 0.44, width: 3.4, col: '#ffe89c' });
    fx.rings.push({ x: cx, y: cy, r: 16, maxR: isMajor ? 88 : 68, life: 0, maxLife: 0.34, width: 2.0, col: '#ffaa33' });
    // 3. Additive flash bloom over slot
    fx.flashes.push({ x: cx, y: cy, r: isMajor ? 92 : 74, life: 0, maxLife: 0.24, col: '#fff5c8' });
    // 4. Radial explosion of golden shards, sparks & warm smoke embers
    const total = isMajor ? 52 : 36;
    for (let i = 0; i < total; i++) {
      const ang = (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = (55 + Math.random() * 145) * (isMajor ? 1.15 : 0.95);
      const isStreak = i % 3 === 0;
      spawnParticle({
        x: cx + Math.cos(ang) * (w * 0.28),
        y: cy + Math.sin(ang) * (h * 0.22),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 18,
        drag: 0.92,
        size: isStreak ? (2.2 + Math.random() * 2.4) : (1.6 + Math.random() * 2.8),
        life: 0,
        maxLife: 0.42 + Math.random() * 0.52,
        kind: isStreak ? 'streak' : (i % 4 === 1 ? 'star' : 'ember'),
        hue: i % 3 === 0 ? '#fff9d6' : (i % 2 === 0 ? '#ffc444' : '#ff8c28'),
      });
    }
  }

  function emitFlipSlash(cx, cy, h) {
    fx.slashes.push({ x: cx, y: cy, h: h * 1.45, life: 0, maxLife: 0.24 });
    fx.flashes.push({ x: cx, y: cy, r: 64, life: 0, maxLife: 0.20, col: '#fff8dc' });
    emitRectEdgeEmbers(cx, cy, 18, h, 0, 18, 2.2);
  }

  function emitPropBurst(cx, cy, color = '#ffd978') {
    fx.rings.push({ x: cx, y: cy, r: 10, maxR: 58, life: 0, maxLife: 0.46, width: 2.2, col: color });
    fx.rings.push({ x: cx, y: cy, r: 6, maxR: 38, life: 0, maxLife: 0.34, width: 1.4, col: '#fff5cc' });
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 24 + Math.random() * 68;
      spawnParticle({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        drag: 0.93,
        size: 1.5 + Math.random() * 2.2,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.45,
        kind: i % 3 === 0 ? 'star' : 'ember',
        hue: i % 2 === 0 ? '#fff4c4' : color,
      });
    }
  }

  function emitPackOpenBurst(cx, cy, isLegendary) {
    fx.shakeAmp = isLegendary ? 3.8 : 2.4;
    fx.godRays.push({
      x: cx, y: cy,
      life: 0, maxLife: 1.05,
      rot: Math.random() * Math.PI,
      rays: 14,
      hue: isLegendary ? '#ffd978' : '#e6c2ff',
    });
    fx.flashes.push({ x: cx, y: cy, r: 165, life: 0, maxLife: 0.42, col: '#fff7d4' });
    fx.rings.push({ x: cx, y: cy, r: 18, maxR: 225, life: 0, maxLife: 0.62, width: 3.6, col: '#ffe89c' });
    fx.rings.push({ x: cx, y: cy, r: 12, maxR: 165, life: 0, maxLife: 0.48, width: 2.2, col: isLegendary ? '#ffaa30' : '#d8a6ff' });
    for (let i = 0; i < 56; i++) {
      const ang = (i / 56) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 48 + Math.random() * 175;
      const isStreak = i % 3 === 0;
      spawnParticle({
        x: cx + Math.cos(ang) * 18,
        y: cy + Math.sin(ang) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        drag: 0.93,
        size: isStreak ? (2.2 + Math.random() * 2.4) : (1.7 + Math.random() * 2.8),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.65,
        kind: isStreak ? 'streak' : (i % 4 === 1 ? 'star' : 'ember'),
        hue: i % 4 === 0 ? '#fff9d8' : (i % 3 === 0 ? '#e2b8ff' : '#ffbf40'),
      });
    }
  }

  function emitSandCascade(cx, cy) {
    for (let i = 0; i < 26; i++) {
      spawnParticle({
        x: cx + (Math.random() - 0.5) * 18,
        y: cy - 22 + Math.random() * 28,
        vx: (Math.random() - 0.5) * 28,
        vy: 18 + Math.random() * 44,
        drag: 0.96,
        size: 1.4 + Math.random() * 2.0,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.42,
        kind: i % 4 === 0 ? 'star' : 'ember',
        hue: i % 2 === 0 ? '#fff2bc' : '#f2bd52',
      });
    }
  }

  function emitSynthesisArc() {
    fx.beams.push({ life: 0, maxLife: 0.95 });
    SLOTS3.forEach((s, i) => {
      setTimeout(() => emitPropBurst(s.cx, s.cy, '#ffca4b'), i * 110);
    });
  }

  function drawStar(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.8);
    ctx.quadraticCurveTo(x, y, x + r * 1.8, y);
    ctx.quadraticCurveTo(x, y, x, y + r * 1.8);
    ctx.quadraticCurveTo(x, y, x - r * 1.8, y);
    ctx.quadraticCurveTo(x, y, x, y - r * 1.8);
    ctx.fill();
  }

  function startFxLoop() {
    if (fx.running || !fx.canvas) return;
    fx.running = true;
    fx.lastTs = performance.now();

    function tick(now) {
      if (!fx.running) return;
      const dt = Math.min(0.05, (now - fx.lastTs) / 1000);
      fx.lastTs = now;
      fx.t += dt;

      const ctx = fx.ctx;
      const W = 640, H = 480;
      ctx.setTransform(2, 0, 0, 2, 0, 0); // 2x Retina 1280x960 backing store
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      // Camera micro-shake on tdTarot during Hearthstone slam impact
      const tdEl = document.getElementById('tdTarot');
      if (tdEl) {
        if (fx.shakeAmp > 0.08) {
          const sx = (Math.random() - 0.5) * 2 * fx.shakeAmp;
          const sy = (Math.random() - 0.5) * 2 * fx.shakeAmp;
          tdEl.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`;
          fx.shakeAmp *= Math.pow(0.001, dt);
        } else if (fx.shakeAmp > 0) {
          fx.shakeAmp = 0;
          tdEl.style.transform = '';
        }
      }

      // 1. Live Contour-Locked Hearthstone Golden Embers & Wisps from exact hovered card box!
      if (fx.hoverEl) {
        const box = getLiveElementBox(fx.hoverEl);
        if (box) {
          if (Math.random() < 0.85) {
            emitRectEdgeEmbers(box.cx, box.cy, box.w * 0.96, box.h * 0.96, 0, 2, 0.92);
          }
        }
      }

      // 2. Ambient Hearthstone Golden Fountain on revealed slots OR floating open diary!
      if (fx.diaryFloat) {
        if (Math.random() < 0.65) {
          emitRectEdgeEmbers(320, 232, 466, 308, 0, 1, 0.72);
        }
      } else {
        fx.slotGlows.forEach(sg => {
          if (Math.random() < (sg.isMajor ? 0.34 : 0.14)) {
            emitRectEdgeEmbers(sg.cx, sg.cy, sg.w, sg.h, 0, 1, sg.isMajor ? 0.8 : 0.55);
          }
        });
      }

      // 2b. Hearthstone Pack-Opening Rotating Volumetric God Rays
      for (let i = fx.godRays.length - 1; i >= 0; i--) {
        const gr = fx.godRays[i];
        gr.life += dt;
        const u = gr.life / gr.maxLife;
        if (u >= 1) { fx.godRays.splice(i, 1); continue; }
        const env = Math.sin(Math.min(1, u * 3.2) * Math.PI * 0.5) * Math.pow(1 - u, 1.35);
        const maxLen = 195 + u * 95;
        ctx.save();
        ctx.translate(gr.x, gr.y);
        ctx.rotate(gr.rot + u * 0.55);
        ctx.globalAlpha = env * 0.58;
        for (let r = 0; r < gr.rays; r++) {
          const ang = (r / gr.rays) * Math.PI * 2;
          const halfW = (r % 2 === 0) ? 0.085 : 0.045;
          const len = maxLen * (r % 2 === 0 ? 1.0 : 0.72);
          const g = ctx.createRadialGradient(0, 0, 8, 0, 0, len);
          g.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
          g.addColorStop(0.45, gr.hue);
          g.addColorStop(1, 'rgba(255, 180, 40, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, len, ang - halfW, ang + halfW);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Expanding Golden Shockwave Rings
      for (let i = fx.rings.length - 1; i >= 0; i--) {
        const rg = fx.rings[i];
        rg.life += dt;
        const u = rg.life / rg.maxLife;
        if (u >= 1) { fx.rings.splice(i, 1); continue; }
        const ease = 1 - Math.pow(1 - u, 3);
        const rad = rg.r + (rg.maxR - rg.r) * ease;
        ctx.save();
        ctx.globalAlpha = (1 - u) * (1 - u) * 0.9;
        ctx.strokeStyle = rg.col;
        ctx.shadowColor = '#ffaa28';
        ctx.shadowBlur = 12;
        ctx.lineWidth = rg.width * (1 - u * 0.6);
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Additive Impact Flashes
      for (let i = fx.flashes.length - 1; i >= 0; i--) {
        const fl = fx.flashes[i];
        fl.life += dt;
        const u = fl.life / fl.maxLife;
        if (u >= 1) { fx.flashes.splice(i, 1); continue; }
        const alpha = (1 - u) * (1 - u) * 0.85;
        const g = ctx.createRadialGradient(fl.x, fl.y, 2, fl.x, fl.y, fl.r * (0.7 + u * 0.6));
        g.addColorStop(0, `rgba(255, 252, 224, ${alpha.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(255, 196, 72, ${(alpha * 0.6).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 150, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r * (0.7 + u * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Blinding 90deg Flip Vertical Light Slashes
      for (let i = fx.slashes.length - 1; i >= 0; i--) {
        const sl = fx.slashes[i];
        sl.life += dt;
        const u = sl.life / sl.maxLife;
        if (u >= 1) { fx.slashes.splice(i, 1); continue; }
        const a = Math.sin(u * Math.PI);
        ctx.save();
        ctx.globalAlpha = a * 0.95;
        const g = ctx.createLinearGradient(sl.x, sl.y - sl.h * 0.5, sl.x, sl.y + sl.h * 0.5);
        g.addColorStop(0, 'rgba(255,220,120,0)');
        g.addColorStop(0.5, 'rgba(255,252,230,1)');
        g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g;
        ctx.shadowColor = '#ffbe38';
        ctx.shadowBlur = 18;
        ctx.fillRect(sl.x - 4 * (1 - u * 0.4), sl.y - sl.h * 0.5, 8 * (1 - u * 0.4), sl.h);
        ctx.restore();
      }

      // 6. Golden Synthesis Beam Linking Slot 1 -> Slot 2 -> Slot 3
      for (let i = fx.beams.length - 1; i >= 0; i--) {
        const bm = fx.beams[i];
        bm.life += dt;
        const u = bm.life / bm.maxLife;
        if (u >= 1) { fx.beams.splice(i, 1); continue; }
        const a = Math.sin(u * Math.PI);
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = '#ffe594';
        ctx.shadowColor = '#ffa828';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(SLOTS3[0].cx, SLOTS3[0].cy);
        ctx.quadraticCurveTo(271, 256, SLOTS3[1].cx, SLOTS3[1].cy);
        ctx.quadraticCurveTo(369, 256, SLOTS3[2].cx, SLOTS3[2].cy);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Rising Embers, Star Shards & Kinetic Streaks
      for (let i = fx.particles.length - 1; i >= 0; i--) {
        const p = fx.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { fx.particles.splice(i, 1); continue; }
        const u = p.life / p.maxLife;
        if (p.drag) {
          p.vx *= Math.pow(p.drag, dt * 60);
          p.vy *= Math.pow(p.drag, dt * 60);
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        // Soft curl sway on rising embers
        if (p.kind !== 'streak') {
          p.x += Math.sin(fx.t * 4.5 + p.y * 0.05) * 12 * dt;
        }
        const alpha = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (1 - u);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.hue;
        ctx.strokeStyle = p.hue;
        ctx.shadowColor = '#ffa624';
        ctx.shadowBlur = 8;
        if (p.kind === 'wisp') {
          const wr = p.size * (0.7 + u * 0.9);
          const wg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, wr);
          wg.addColorStop(0, 'rgba(255, 224, 128, 0.42)');
          wg.addColorStop(0.55, 'rgba(255, 160, 38, 0.18)');
          wg.addColorStop(1, 'rgba(255, 120, 20, 0)');
          ctx.shadowBlur = 0;
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, wr, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'star') {
          drawStar(ctx, p.x, p.y, p.size * (1 - u * 0.35));
        } else if (p.kind === 'streak') {
          ctx.lineWidth = p.size * 0.75;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - u * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      fx.raf = requestAnimationFrame(tick);
    }
    fx.raf = requestAnimationFrame(tick);
  }

  function stopFxLoop() {
    fx.running = false;
    if (fx.raf) cancelAnimationFrame(fx.raf);
    fx.hoverEl = null;
  }

  // ── Helper: CSS background style for any untouched LUNA card face from atlas ──
  function lunaCardBgStyle(atlasIdx) {
    const c = atlasIdx % ATLAS_COLS;
    const r = Math.floor(atlasIdx / ATLAS_COLS);
    const xPct = (c / (ATLAS_COLS - 1)) * 100;
    const yPct = (r / (ATLAS_ROWS - 1)) * 100;
    return `background-image:url('media/tarot/luna-deck-atlas.jpg');background-size:${ATLAS_COLS * 100}% ${ATLAS_ROWS * 100}%;background-position:${xPct.toFixed(4)}% ${yPct.toFixed(4)}%;`;
  }

  // ── Main Tarot State Machine ──────────────────────────────────────────────
  const state = {
    spreadIdx: 0,
    fanCards: [],       // 8 dealt cards from full 78-card LUNA deck
    fanEls: [],         // PERSISTENT 8 DOM elements (never destroyed on hover -> silky Hearthstone spring!)
    drawn: [],          // up to 3 placed cards
    fanCursor: -1,      // -1 = serene resting fan; 0..7 = actively hovered/selected card
    slotCursor: 0,      // 0..2
    animating: false,
    shuffling: false,
    switchingSpread: false,
    diaryOpen: false,
    diaryTransitioning: false,
    diaryTimers: [],
  };

  let explainFadeTimer = 0;
  function setExplain(badge, text, show = true) {
    const b = document.getElementById('tarotBadge');
    const e = document.getElementById('tarotExplain');
    const bar = b ? b.closest('.explain-bar') : null;
    if (b) b.textContent = badge;
    if (e) e.textContent = text;
    if (!bar) return;
    if (explainFadeTimer) { clearTimeout(explainFadeTimer); explainFadeTimer = 0; }
    if (!show) {
      bar.classList.remove('visible');
      return;
    }
    bar.classList.add('visible');
    explainFadeTimer = setTimeout(() => {
      bar.classList.remove('visible');
      explainFadeTimer = 0;
    }, 3400);
  }

  function updateSpreadInscription() {
    const el = document.getElementById('tarotSpreadCaption');
    if (el) el.textContent = TAROT_SPREADS[state.spreadIdx].name;
    const book = document.getElementById('tarotBookProp');
    if (book) book.classList.toggle('ready-read', state.drawn.length === 3 && !state.diaryOpen);
  }

  // ── Harry Potter Marauder's Map (活点地图) Fractal Ink Vanish & Capillary Bloom ──
  function setTarotMarauderInk(u) {
    const t = Math.max(0, Math.min(1, u));
    const cm = document.getElementById('cmTarotMap');
    const dm = document.getElementById('dmTarotMap');
    const gb = document.getElementById('gbTarotMap');
    if (!cm || !dm || !gb) return;
    // Offset sweeps from -2.75 (completely dissolved into velvet) -> +1.55 (crisp solid gold calligraphy)
    const offset = -2.75 + t * 4.30;
    cm.setAttribute('values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.4 0 0 0 ${offset.toFixed(3)}`);
    // Organic fiber bleed displacement + wet-ink capillary feathering Peak during vanish/emerge!
    const disp = Math.pow(1 - t, 1.35) * 9.5;
    const blur = Math.pow(1 - t, 1.2) * 1.75;
    dm.setAttribute('scale', disp.toFixed(2));
    gb.setAttribute('stdDeviation', blur.toFixed(2));
  }

  function animateTarotMarauderInk(fromU, toU, durationMs) {
    return new Promise(res => {
      const t0 = performance.now();
      function step(now) {
        const raw = Math.min(1, (now - t0) / durationMs);
        const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        setTarotMarauderInk(fromU + (toU - fromU) * eased);
        if (raw < 1) requestAnimationFrame(step);
        else res();
      }
      requestAnimationFrame(step);
    });
  }

  // Smoothly update ONLY transforms & classes on persistent fan cards (zero DOM teardown -> true Hearthstone spring!)
  function updateFanVisuals() {
    const activeIdx = (state.drawn.length < 3 && !state.animating && !state.diaryOpen) ? state.fanCursor : -1;
    let hoveredDom = null;

    state.fanEls.forEach((b, idx) => {
      const fc = state.fanCards[idx];
      if (!fc) return;
      const pos = FAN8[idx];
      const isHovered = !fc.drawn && idx === activeIdx;

      // Hearthstone neighbor parting: adjacent cards smoothly fan outward & tilt away to cradle the floating card!
      let partX = 0, partRot = 0;
      if (activeIdx >= 0 && !fc.drawn && idx !== activeIdx) {
        const diff = idx - activeIdx;
        if (Math.abs(diff) === 1) { partX = Math.sign(diff) * 14; partRot = Math.sign(diff) * 3.5; }
        else if (Math.abs(diff) === 2) { partX = Math.sign(diff) * 7; partRot = Math.sign(diff) * 1.5; }
      }

      b.classList.toggle('drawn', fc.drawn);
      b.classList.toggle('hovered', isHovered);
      b.classList.toggle('shuffling', state.shuffling);
      b.style.setProperty('--rot', `${(pos.rot + partRot).toFixed(2)}deg`);
      b.style.setProperty('--part-x', `${partX}px`);
      if (!isHovered) {
        b.style.setProperty('--tilt-x', '0deg');
        b.style.setProperty('--tilt-y', '0deg');
      }
      b.style.zIndex = isHovered ? '15' : String(2 + (idx < 4 ? idx : 7 - idx));
      if (isHovered) hoveredDom = b.querySelector('.hs-card-lift') || b;
    });

    if (hoveredDom) {
      fx.hoverEl = hoveredDom;
    } else if (state.drawn.length === 3 && !state.diaryOpen && !state.animating) {
      const slotEl = document.querySelectorAll('#tarotSlots .hs-slot-wrap')[state.slotCursor];
      fx.hoverEl = slotEl || null;
    } else {
      fx.hoverEl = null;
    }
  }

  function syncHoverFx() {
    updateFanVisuals();
  }

  function syncSlotGlows() {
    fx.slotGlows = state.drawn.map((item, idx) => ({
      cx: SLOTS3[idx].cx,
      cy: SLOTS3[idx].cy,
      w: SLOTS3[idx].w,
      h: SLOTS3[idx].h,
      isMajor: item.card.isMajor,
    }));
  }

  function shuffleDeck(animate = true) {
    if (state.animating) return;
    if (state.diaryOpen) closeDiary(true);
    const pool = LUNA_DECK.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.fanCards = pool.slice(0, 8).map(card => ({
      card,
      rev: Math.random() < 0.32,
      drawn: false,
    }));
    state.drawn = [];
    state.fanCursor = -1;
    state.slotCursor = 0;
    syncSlotGlows();

    buildPersistentFan();
    renderSlots();

    if (animate) {
      playTarotSfx('sand');
      state.shuffling = true;
      updateFanVisuals();
      FAN8.forEach((p, i) => {
        setTimeout(() => emitRectEdgeEmbers(p.cx, p.cy, FAN_W, FAN_H, p.rot, 4, 1.0), i * 35);
      });
      setTimeout(() => {
        state.shuffling = false;
        updateFanVisuals();
      }, 420);
    } else {
      updateFanVisuals();
    }
    const sp = TAROT_SPREADS[state.spreadIdx];
    setExplain(`LUNA 78 牌陣 · ${sp.name}`, `牌扇已重洗！擇取三牌依序翻開「${sp.slots.join(' / ')}」；拍左桌銅鈴換牌陣，翻右桌典籍聆聽墨跡解讀。`, animate);
  }

  // ── Full Hearthstone Animated Card Draw -> Parabolic Flight -> 180deg Flip -> Slam! ──
  function drawFanCard(fanIdx) {
    if (state.animating || state.shuffling || state.diaryOpen || state.drawn.length >= 3) return;
    const fc = state.fanCards[fanIdx];
    if (!fc || fc.drawn) return;

    state.animating = true;
    fx.hoverEl = null;
    fc.drawn = true;

    const slotIdx = state.drawn.length;
    const from = FAN8[fanIdx];
    const to = SLOTS3[slotIdx];
    const sp = TAROT_SPREADS[state.spreadIdx];

    playTarotSfx('whoosh');
    emitRectEdgeEmbers(from.cx, from.cy - 28, FAN_W * 1.24, FAN_H * 1.24, 0, 22, 1.65);
    updateFanVisuals();

    // Launch real flying 3D card sprite!
    const flight = document.getElementById('tarotFlightCard');
    const fBack = document.getElementById('tarotFlightBack');
    const fFront = document.getElementById('tarotFlightFront');
    if (!flight || !fBack || !fFront) {
      finishCardPlacement(fanIdx, slotIdx, fc, sp);
      return;
    }

    fFront.setAttribute('style', lunaCardBgStyle(fc.card.atlasIdx) + (fc.rev ? 'transform:rotateY(180deg) rotate(180deg);' : 'transform:rotateY(180deg);'));
    flight.style.display = 'block';

    const t0 = performance.now();
    const T_FLY = 340;   // parabolic arc from fan -> hover apex above slot
    const T_FLIP = 320;  // 180deg Hearthstone Y-axis flip + golden vertical slash at 90deg!
    const T_SLAM = 150;  // heavy drop slam onto slot!
    const T_TOTAL = T_FLY + T_FLIP + T_SLAM;
    let slashFired = false;

    function animStep(now) {
      const el = now - t0;
      let cx, cy, scale, rotZ, rotY;

      if (el < T_FLY) {
        const u = el / T_FLY;
        const ease = 1 - Math.pow(1 - u, 3);
        cx = from.cx + (to.cx - from.cx) * ease;
        // High parabolic arc toward camera, starting seamlessly from exact hovered lift (cy-28, scale 1.24)!
        cy = (from.cy - 28) + (to.cy - 34 - (from.cy - 28)) * ease - Math.sin(u * Math.PI) * 32;
        scale = 1.24 + 0.14 * ease;
        rotZ = 0;
        rotY = 0;
        // Golden comet trail during flight!
        if (Math.random() < 0.85) {
          spawnParticle({
            x: cx + (Math.random() - 0.5) * 18,
            y: cy + (Math.random() - 0.5) * 24,
            vx: (from.cx - to.cx) * 0.2 + (Math.random() - 0.5) * 26,
            vy: -12 + (Math.random() - 0.5) * 22,
            drag: 0.94,
            size: 1.8 + Math.random() * 2.4,
            life: 0, maxLife: 0.34 + Math.random() * 0.25,
            kind: Math.random() < 0.35 ? 'star' : 'ember',
            hue: Math.random() < 0.5 ? '#fff5c2' : '#ffbe3d',
          });
        }
      } else if (el < T_FLY + T_FLIP) {
        const u = (el - T_FLY) / T_FLIP;
        // Snappy Hearthstone S-curve 180deg flip
        const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        cx = to.cx;
        cy = to.cy - 34 + Math.sin(u * Math.PI) * -6;
        scale = 1.34 + Math.sin(u * Math.PI) * 0.08;
        rotZ = 0;
        rotY = ease * 180;
        if (!slashFired && u >= 0.48) {
          slashFired = true;
          emitFlipSlash(to.cx, to.cy - 30, to.h * 1.25);
        }
      } else if (el < T_TOTAL) {
        const u = (el - T_FLY - T_FLIP) / T_SLAM;
        // Accelerating slam drop onto velvet table!
        const drop = u * u * u;
        cx = to.cx;
        cy = (to.cy - 34) + 34 * drop;
        scale = 1.34 - 0.38 * drop; // drops down to 0.96 squash right before settle!
        rotZ = 0;
        rotY = 180;
      } else {
        flight.style.display = 'none';
        finishCardPlacement(fanIdx, slotIdx, fc, sp);
        return;
      }

      flight.style.transform = `translate3d(${(cx - to.w * 0.5).toFixed(1)}px, ${(cy - to.h * 0.5).toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotateZ(${rotZ.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
      requestAnimationFrame(animStep);
    }
    requestAnimationFrame(animStep);
  }

  function finishCardPlacement(fanIdx, slotIdx, fc, sp) {
    const to = SLOTS3[slotIdx];
    state.drawn.push({ card: fc.card, rev: fc.rev, slotName: sp.slots[slotIdx], slammed: true });
    state.slotCursor = slotIdx;
    state.animating = false;

    // HEARTHSTONE IMPACT FRAME: camera shake + shockwave rings + 44 golden shards + thud & chord!
    playTarotSfx(fc.card.isMajor ? 'slamMajor' : 'slam');
    emitSlamExplosion(to.cx, to.cy, to.w, to.h, fc.card.isMajor);
    syncSlotGlows();

    // Clear hover after mouse click (gamepad moves cursor cleanly on next D-pad)
    state.fanCursor = -1;

    renderSlots();
    updateFanVisuals();

    const orient = fc.rev ? '逆位' : '正位';
    const title = formatCardTitle(fc.card);
    setExplain(`${sp.slots[slotIdx]} · ${title}（${orient}）`, fc.rev ? fc.card.rev : fc.card.up);

    setTimeout(() => {
      if (state.drawn[slotIdx]) state.drawn[slotIdx].slammed = false;
    }, 260);
  }

  // ── Diegetic Prop 1 (Bell): Switch Spread Mode with Harry Potter Marauder's Map Ink Vanish & Bloom! ──
  async function ringBrassBell() {
    if (state.animating || state.switchingSpread || state.diaryOpen) return;
    state.switchingSpread = true;
    playTarotSfx('bell');

    const bell = document.getElementById('tarotBellProp');
    if (bell) {
      bell.classList.remove('ringing');
      void bell.offsetWidth;
      bell.classList.add('ringing');
    }
    emitPropBurst(68, 312, '#ffcf54');

    const nextSpreadIdx = (state.spreadIdx + 1) % TAROT_SPREADS.length;
    const nextSp = TAROT_SPREADS[nextSpreadIdx];

    // Collect all Marauder's Map gold-ink targets: empty slot labels + bottom spread caption!
    const captionEl = document.getElementById('tarotSpreadCaption');
    const getInkTargets = () => {
      const list = Array.from(document.querySelectorAll('#tarotSlots .hs-slot-label'));
      if (captionEl) list.push(captionEl);
      return list;
    };

    // Phase 1: Marauder's Map ink-bleed absorption vanish ("Mischief Managed")!
    const targetsOut = getInkTargets();
    setTarotMarauderInk(1);
    targetsOut.forEach(el => el.classList.add('marauder-ink-active'));
    await animateTarotMarauderInk(1, 0, 500);

    // Swap spread mode & update text invisibly at u=0!
    state.spreadIdx = nextSpreadIdx;
    state.drawn.forEach((d, i) => { d.slotName = nextSp.slots[i]; });
    if (captionEl) captionEl.textContent = nextSp.name;
    const slotWraps = document.querySelectorAll('#tarotSlots .hs-slot-wrap');
    slotWraps.forEach((sw, i) => {
      const lbl = sw.querySelector('.hs-slot-label');
      if (lbl) lbl.textContent = nextSp.slots[i];
    });

    // Subtle gold stardust wisps across the 3 frames as the new ink begins to bleed through!
    SLOTS3.forEach((s, i) => {
      if (!state.drawn[i]) emitRectEdgeEmbers(s.cx, s.cy, s.w * 0.65, s.h * 0.35, 0, 4, 0.7);
    });
    playTarotSfx('inkWhisper', nextSpreadIdx);

    // Phase 2: Marauder's Map organic capillary ink-bloom reveal!
    const targetsIn = getInkTargets();
    targetsIn.forEach(el => el.classList.add('marauder-ink-active'));
    await animateTarotMarauderInk(0, 1, 660);
    targetsIn.forEach(el => el.classList.remove('marauder-ink-active'));

    setExplain(`切換牌陣 · ${nextSp.name}`, `已切換為「${nextSp.slots.join(' / ')}」牌陣；點擊右側典籍即可浮空翻卷，逐行浮現墨跡解讀。`);
    state.switchingSpread = false;
  }

  // ── Diegetic Prop 2 (Upright Hourglass): Lift, Turn Upside-Down with Golden Sand Cascade & Reshuffle ──
  function flipHourglass() {
    if (state.animating || state.switchingSpread) return;
    if (state.diaryOpen) closeDiary(true);
    const hg = document.getElementById('tarotHourglassProp');
    if (hg) {
      hg.classList.remove('flipping');
      void hg.offsetWidth;
      hg.classList.add('flipping');
    }
    emitPropBurst(64, 212, '#ffd978');
    setTimeout(() => emitSandCascade(64, 212), 260);
    shuffleDeck(true);
  }

  // ── Diegetic Prop 3 (Diary): Hearthstone Pack-Open Burst + Floating 3D Tom Riddle's Diary Ink Reading! ──
  function clearDiaryTimers() {
    while (state.diaryTimers.length) clearTimeout(state.diaryTimers.pop());
  }

  function buildDiaryReadingPages() {
    const leftEl = document.getElementById('diaryLeftPage');
    const rightEl = document.getElementById('diaryRightPage');
    if (!leftEl || !rightEl) return [];

    const sp = TAROT_SPREADS[state.spreadIdx];
    const leftLines = [];
    const rightLines = [];

    leftLines.push({ cls: 'diary-heading', text: `星諭日記 · ${sp.name}` });

    if (state.drawn.length === 0) {
      leftLines.push({ cls: 'is-title', text: '案頭牌面尚空……' });
      leftLines.push({ cls: '', text: '請先自上方牌扇擇取三張 LUNA 塔羅，讓命運的牌面落於絨布金框之中。' });
      leftLines.push({ cls: '', text: '待牌陣揭曉後再啟此卷，墨跡便會為你逐行寫下今日指引。' });
      rightLines.push({ cls: 'diary-heading', text: '占卜札記' });
      rightLines.push({ cls: '', text: '・輕拍左桌黃銅鈴，可令牌陣墨跡隱現、切換「現況 / 過去 / 己心」三種局勢。' });
      rightLines.push({ cls: '', text: '・倒轉立式銅星沙漏，金砂流轉間可重洗七十八張完整牌組。' });
      rightLines.push({ cls: 'is-hint', text: '輕點書頁闔卷歸位 ✦' });
    } else {
      // Left page: each drawn card's ink reading
      state.drawn.forEach((d, idx) => {
        const orient = d.rev ? '逆位' : '正位';
        const title = formatCardTitle(d.card);
        leftLines.push({ cls: 'is-title', text: `${sp.slots[idx]} · ${title}（${orient}）` });
        leftLines.push({ cls: '', text: d.rev ? d.card.rev : d.card.up });
      });

      // Right page: Tom Riddle's Diary synthesis & holistic advice
      rightLines.push({ cls: 'diary-heading', text: state.drawn.length === 3 ? '三牌總評 · 墨諭' : '階段星諭' });
      if (state.drawn.length === 3) {
        const [a, b, c] = state.drawn;
        const upCount = state.drawn.filter(x => !x.rev).length;
        const majorCount = state.drawn.filter(x => x.card.isMajor).length;
        const flowTone = upCount >= 2
          ? '此局正位星流充盈，順勢而進阻力甚輕，宜把握當下亮光直行。'
          : '此局多見內省與逆流微調，先釐清心緒節奏、收斂鋒芒再動更穩。';
        const majorTone = majorCount >= 2
          ? '牌陣中大阿卡納連現，意味此事牽動深層階段轉折，值得鄭重以待。'
          : '牌面貼近日常實作之境，把眼前一步步踏實做好便見分曉。';

        rightLines.push({
          cls: '',
          text: `以「${a.card.name}${a.rev ? '逆位' : '正位'}」映照${sp.slots[0]}之象（${a.card.kw}），穿越「${b.card.name}${b.rev ? '逆位' : '正位'}」所示之${sp.slots[1]}（${b.card.kw}）。`,
        });
        rightLines.push({
          cls: '',
          text: `最終匯向「${c.card.name}${c.rev ? '逆位' : '正位'}」揭示的${sp.slots[2]}（${c.card.kw}）。`,
        });
        rightLines.push({ cls: '', text: flowTone });
        rightLines.push({ cls: '', text: majorTone });
      } else {
        const rem = 3 - state.drawn.length;
        rightLines.push({ cls: '', text: `目前已揭開 ${state.drawn.length} 枚星牌，其餘 ${rem} 處金框尚待落子。` });
        rightLines.push({ cls: '', text: '闔上此卷繼續自牌扇抽齊三張後，右側書頁將為你凝聚完整的三牌總評與行動建言。' });
      }
      rightLines.push({ cls: 'is-hint', text: '輕點書本闔上典籍 ✦' });
    }

    const renderPage = (container, items) => {
      container.innerHTML = '';
      return items.map(item => {
        const div = document.createElement('div');
        div.className = 'diary-ink-line' + (item.cls ? ` ${item.cls}` : '');
        div.textContent = item.text;
        container.appendChild(div);
        return div;
      });
    };

    const domLeft = renderPage(leftEl, leftLines);
    const domRight = renderPage(rightEl, rightLines);
    return [...domLeft, ...domRight];
  }

  function openDiary() {
    if (state.animating || state.switchingSpread || state.diaryTransitioning || state.diaryOpen) return;
    state.diaryOpen = true;
    state.diaryTransitioning = true;
    fx.hoverEl = null;
    clearDiaryTimers();

    const overlay = document.getElementById('tarotDiaryOverlay');
    const bookProp = document.getElementById('tarotBookProp');
    if (!overlay) return;

    const lines = buildDiaryReadingPages();
    const hasMajor = state.drawn.some(d => d.card.isMajor);

    // 1. Lift resting right-desk book cleanly & launch Hearthstone Pack-Open burst!
    if (bookProp) {
      bookProp.classList.remove('ready-read');
      bookProp.classList.add('lifted-away');
    }
    emitPropBurst(571, 299, '#e2b6ff');
    playTarotSfx('packOpen');

    overlay.classList.remove('closing', 'absorbing', 'floating', 'cover-open');
    void overlay.offsetWidth;
    overlay.classList.add('open');

    // 2. Hearthstone Pack-Opening golden god rays + shockwave burst as cover swings open!
    state.diaryTimers.push(setTimeout(() => {
      if (!state.diaryOpen) return;
      overlay.classList.add('cover-open');
      emitPackOpenBurst(320, 232, hasMajor || state.drawn.length === 3);
      if (state.drawn.length === 3) emitSynthesisArc();
    }, 220));

    // 3. Enter gentle Hearthstone sinusoidal mid-air levitation float + ambient embers!
    state.diaryTimers.push(setTimeout(() => {
      if (!state.diaryOpen) return;
      overlay.classList.add('floating');
      fx.diaryFloat = true;
      state.diaryTransitioning = false;
    }, 560));

    // 4. Tom Riddle's Diary line-by-line liquid sepia ink reveal!
    lines.forEach((lineEl, idx) => {
      const delay = 520 + idx * 360;
      state.diaryTimers.push(setTimeout(() => {
        if (!state.diaryOpen) return;
        lineEl.classList.add('ink-writing');
        if (idx % 2 === 0) playTarotSfx('inkWhisper', idx);
      }, delay));
    });

    setExplain('秘儀星諭典籍', '典籍浮空翻卷，墨跡正逐行顯現抽牌解讀；再次輕點書本即可闔卷歸位。');
  }

  function closeDiary(instant = false) {
    if (!state.diaryOpen && !state.diaryTransitioning) return;
    clearDiaryTimers();
    const overlay = document.getElementById('tarotDiaryOverlay');
    const bookProp = document.getElementById('tarotBookProp');
    fx.diaryFloat = false;

    if (instant || !overlay) {
      state.diaryOpen = false;
      state.diaryTransitioning = false;
      if (overlay) overlay.classList.remove('open', 'cover-open', 'floating', 'absorbing', 'closing');
      if (bookProp) bookProp.classList.remove('lifted-away');
      updateSpreadInscription();
      syncHoverFx();
      return;
    }

    if (state.diaryTransitioning) return;
    state.diaryTransitioning = true;

    // 1. Tom Riddle's Diary ink absorption back into parchment!
    overlay.classList.add('absorbing');
    playTarotSfx('inkWhisper', 2);

    // 2. Swing 3D leather cover shut & glide book smoothly back to right desk!
    state.diaryTimers.push(setTimeout(() => {
      overlay.classList.remove('floating', 'cover-open');
      playTarotSfx('book');
    }, 280));

    state.diaryTimers.push(setTimeout(() => {
      overlay.classList.add('closing');
      overlay.classList.remove('open');
    }, 520));

    // 3. Rest back on the velvet desk with a gentle stardust puff!
    state.diaryTimers.push(setTimeout(() => {
      overlay.classList.remove('closing', 'absorbing');
      if (bookProp) bookProp.classList.remove('lifted-away');
      emitPropBurst(571, 299, '#ffd978');
      state.diaryOpen = false;
      state.diaryTransitioning = false;
      updateSpreadInscription();
      syncHoverFx();
    }, 920));
  }

  // ── Build Persistent 8-Card Fan ONCE per shuffle (silky Hearthstone spring hover!) ──
  function buildPersistentFan() {
    const fan = document.getElementById('tarotFan');
    if (!fan) return;
    fan.innerHTML = '';
    state.fanEls = [];

    state.fanCards.forEach((fc, idx) => {
      const pos = FAN8[idx];
      const b = document.createElement('button');
      b.className = 'hs-fan-card';
      b.style.left = `${(pos.cx - FAN_W * 0.5).toFixed(1)}px`;
      b.style.top  = `${(pos.cy - FAN_H * 0.5).toFixed(1)}px`;
      b.style.setProperty('--rot', `${pos.rot}deg`);
      b.style.setProperty('--part-x', '0px');
      b.style.setProperty('--tilt-x', '0deg');
      b.style.setProperty('--tilt-y', '0deg');
      b.style.zIndex = String(2 + (idx < 4 ? idx : 7 - idx));
      b.style.animationDelay = '';
      b.setAttribute('aria-label', `抽取第 ${idx + 1} 張牌`);
      b.innerHTML = `
        <span class="hs-card-lift" style="animation-delay:${idx * 32}ms">
          <span class="hs-card-inner">
            <span class="hs-card-aura" aria-hidden="true"></span>
            <img src="media/tarot/tarot-card-back.png" alt="" draggable="false">
            <span class="hs-card-rim" aria-hidden="true"></span>
          </span>
        </span>
      `;

      b.onmouseenter = () => {
        if (!fc.drawn && state.drawn.length < 3 && !state.animating && !state.diaryOpen) {
          if (state.fanCursor !== idx) {
            state.fanCursor = idx;
            playTarotSfx('hover', idx);
            updateFanVisuals();
            // Subtle golden sparkle whisper on card lift!
            const liftEl = b.querySelector('.hs-card-lift') || b;
            const box = getLiveElementBox(liftEl);
            if (box) emitRectEdgeEmbers(box.cx, box.cy, box.w, box.h, 0, 6, 1.05);
          }
        }
      };
      b.onmousemove = e => {
        if (state.fanCursor !== idx || fc.drawn || state.animating || state.diaryOpen) return;
        const liftEl = b.querySelector('.hs-card-lift') || b;
        const r = liftEl.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
        b.style.setProperty('--tilt-y', `${(nx * 10).toFixed(2)}deg`);
        b.style.setProperty('--tilt-x', `${(-ny * 9).toFixed(2)}deg`);
      };
      b.onmouseleave = () => {
        b.style.setProperty('--tilt-x', '0deg');
        b.style.setProperty('--tilt-y', '0deg');
        if (state.fanCursor === idx) {
          state.fanCursor = -1;
          updateFanVisuals();
        }
      };
      b.onclick = () => drawFanCard(idx);
      fan.appendChild(b);
      state.fanEls.push(b);
    });
  }

  function renderSlots() {
    const slots = document.getElementById('tarotSlots');
    if (!slots) return;
    updateSpreadInscription();

    const sp = TAROT_SPREADS[state.spreadIdx];
    slots.innerHTML = '';
    SLOTS3.forEach((sl, idx) => {
      const item = state.drawn[idx];
      const slotWrap = document.createElement('div');
      slotWrap.className = 'hs-slot-wrap' + (item ? ' revealed' : '') + (item && item.slammed ? ' slammed' : '') + (item && idx === state.slotCursor ? ' focused' : '');
      slotWrap.style.left = `${sl.cx - sl.w * 0.5}px`;
      slotWrap.style.top  = `${sl.cy - sl.h * 0.5}px`;
      slotWrap.style.width = `${sl.w}px`;
      slotWrap.style.height = `${sl.h}px`;

      if (item) {
        // 100% UNTOUCHED ORIGINAL LUNA CARD FACE (zero text overlaid on the card art!)
        const face = document.createElement('div');
        face.className = 'luna-card-face' + (item.rev ? ' reversed' : '') + (item.card.isMajor ? ' major-foil' : '');
        face.setAttribute('style', lunaCardBgStyle(item.card.atlasIdx));
        slotWrap.appendChild(face);

        const orient = item.rev ? '逆位' : '正位';
        const title = formatCardTitle(item.card);
        slotWrap.onmouseenter = () => {
          state.slotCursor = idx;
          slots.querySelectorAll('.hs-slot-wrap').forEach((el, i) => el.classList.toggle('focused', i === idx));
          updateFanVisuals();
          setExplain(`${sp.slots[idx]} · ${title}（${orient}）`, item.rev ? item.card.rev : item.card.up);
        };
        slotWrap.onclick = () => {
          state.slotCursor = idx;
          openDiary();
        };
      } else {
        slotWrap.innerHTML = `<div class="hs-slot-label">${sp.slots[idx]}</div>`;
      }
      slots.appendChild(slotWrap);
    });
  }

  function renderDesk() {
    updateFanVisuals();
    renderSlots();
  }

  // ── Lifecycle & Gamepad Hooks ─────────────────────────────────────────────
  function init() {
    fx.canvas = document.getElementById('tarotFxCanvas');
    if (fx.canvas) {
      fx.canvas.width = 1280;
      fx.canvas.height = 960;
      fx.ctx = fx.canvas.getContext('2d');
    }
    const bell = document.getElementById('tarotBellProp');
    const book = document.getElementById('tarotBookProp');
    const hg   = document.getElementById('tarotHourglassProp');
    const diaryOverlay = document.getElementById('tarotDiaryOverlay');
    const diaryStage   = document.getElementById('diaryStage');

    if (bell) {
      bell.onmouseenter = () => {
        playTarotSfx('hover');
        setExplain('黃銅桌鈴', '輕拍桌鈴以活點地圖墨跡顯隱切換牌陣（現況·阻力·指引 / 過去·現在·未來 / 己心·他意·走向）。');
      };
      bell.onclick = () => ringBrassBell();
    }
    if (book) {
      book.onmouseenter = () => {
        playTarotSfx('hover');
        setExplain('秘儀星諭典籍', '點擊翻開浮空典籍，以墨跡逐行浮現抽牌解讀與三牌總評；再點書本即可闔上歸位。');
      };
      book.onclick = () => openDiary();
    }
    if (hg) {
      hg.onmouseenter = () => {
        playTarotSfx('hover');
        setExplain('銅星沙漏', '輕點倒轉立式沙漏，以金色星砂重洗七十八張 LUNA 原版塔羅牌組。');
      };
      hg.onclick = () => flipHourglass();
    }
    if (diaryStage) {
      diaryStage.onclick = e => {
        e.stopPropagation();
        closeDiary();
      };
    }
    if (diaryOverlay) {
      diaryOverlay.onclick = () => closeDiary();
    }

    shuffleDeck(false);
  }

  function onEnter() {
    renderDesk();
    startFxLoop();
    syncHoverFx();
  }

  function onLeave() {
    closeDiary(true);
    stopFxLoop();
  }

  function handleAction(action) {
    if (state.diaryOpen) {
      if (action === 'b' || action === 'a' || action === 'r1') {
        closeDiary();
        return true;
      }
      return true;
    }

    if (action === 'l1') { ringBrassBell(); return true; }
    if (action === 'r1') { openDiary(); return true; }
    if (action === 'up') { flipHourglass(); return true; }

    if (state.drawn.length < 3) {
      if (action === 'left' || action === 'right') {
        const step = action === 'right' ? 1 : -1;
        const start = state.fanCursor < 0 ? (step > 0 ? -1 : 8) : state.fanCursor;
        for (let tries = 1; tries <= 8; tries++) {
          const cand = (start + step * tries + 8) % 8;
          if (!state.fanCards[cand].drawn) {
            state.fanCursor = cand;
            playTarotSfx('hover', cand);
            updateFanVisuals();
            break;
          }
        }
        return true;
      }
      if (action === 'a') {
        const pick = state.fanCursor >= 0 ? state.fanCursor : state.fanCards.findIndex(c => !c.drawn);
        if (pick >= 0) drawFanCard(pick);
        return true;
      }
    } else {
      if (action === 'left' || action === 'right') {
        state.slotCursor = (state.slotCursor + (action === 'right' ? 1 : 2)) % 3;
        renderSlots();
        updateFanVisuals();
        const item = state.drawn[state.slotCursor];
        const sp = TAROT_SPREADS[state.spreadIdx];
        if (item) {
          const orient = item.rev ? '逆位' : '正位';
          setExplain(`${sp.slots[state.slotCursor]} · ${formatCardTitle(item.card)}（${orient}）`, item.rev ? item.card.rev : item.card.up);
        }
        return true;
      }
      if (action === 'a') {
        openDiary();
        return true;
      }
    }
    return false;
  }

  global.TarotHearthstone = {
    init,
    onEnter,
    onLeave,
    handleAction,
    isModalOpen: () => !!(state.diaryOpen || state.diaryTransitioning),
    closeModal: () => closeDiary(),
    ringBrassBell,
    openGrimoire: openDiary,
    openDiary,
    closeDiary,
    flipHourglass,
  };
})(window);
