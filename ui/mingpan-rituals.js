/* ═══════════════════════════════════════════════════════════════════════════
 * Cat Calendar (喵曆) — Chinese Divination Ritual Engine
 * - Hub: Clean 2-Prop Top-Down Desk (Left Paper+Brush Bazi | Right Bronze Shell)
 * - Bazi: Aged Yellowed Xuan Paper Birth Wheel -> 3-Fold Accordion Chart (lunar.js)
 *   - Fold 1: 四柱本命 | Fold 2: 大運流年 (5x2 spreads) | Fold 3: 十二宮盤
 *   - 100% Pure Black Qiji Woodblock Ink, R36S 640x480 >= 13px, Zero Arabic Numerals
 * - Liuyao & Shengbei: Real-Time dt-Normalized Physics, Warm Golden Shell Glow
 *   (No Progress Ring), 64-Hexagram Lookup, Desktop Pure-Black-Ink GPU Bloom
 * ═══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  // ── Traditional Chinese Normalization & Classical Tables ──
  const SC_TO_TC = {
    '伤':'傷','财':'財','杀':'殺','涧':'澗','灯':'燈','炉':'爐','剑':'劍','锋':'鋒',
    '驿':'驛','马':'馬','华':'華','盖':'蓋','罗':'羅','网':'網','阴':'陰','阳':'陽',
    '节':'節','气':'氣','岁':'歲','历':'曆','腊':'臘','闰':'閏','冲':'沖','运':'運',
    '盘':'盤','宫':'宮','临':'臨','绝':'絕','养':'養','长':'長','衰':'衰','病':'病',
    '龙':'龍','凤':'鳳','龟':'龜','壳':'殼','钱':'錢','圣':'聖','杯':'杯','动':'動',
    '变':'變','卦':'卦','辞':'辭','断':'斷','象':'象','归':'歸','离':'離','兑':'兌',
    '震':'震','巽':'巽','坎':'坎','艮':'艮','坤':'坤','乾':'乾','宝':'寶','泽':'澤',
    '风':'風','雷':'雷','山':'山','水':'水','火':'火','地':'地','天':'天','杨':'楊',
    '柳':'柳','松':'松','柏':'柏','墙':'牆','钏':'釧','钗':'釵','桑':'桑','柘':'柘',
    '溪':'溪','涧':'澗','雳':'靂','霹':'霹','长':'長','覆':'覆','泉':'泉','屋':'屋',
    '驿':'驛','沙':'沙','路':'路','旁':'旁','大':'大','海':'海','中':'中','金':'金',
    '木':'木','土':'土','平':'平','头':'頭','腊':'臘','白':'白','蜡':'蠟','剑':'劍',
    '城':'城','石':'石','榴':'榴','天':'天','河':'河','井':'井','涧':'澗','山':'山'
  };
  function toTC(str) {
    if (!str) return '';
    return String(str).replace(/[\u4e00-\u9fff]/g, ch => SC_TO_TC[ch] || ch);
  }

  const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const STEM_EL = ['木','木','火','火','土','土','金','金','水','水'];
  const BR_EL   = ['水','土','木','木','土','火','火','土','金','金','土','水'];
  const BR_HID  = {
    '子':['癸'], '丑':['己','癸','辛'], '寅':['甲','丙','戊'], '卯':['乙'],
    '辰':['戊','乙','癸'], '巳':['丙','庚','戊'], '午':['丁','己'], '未':['己','丁','乙'],
    '申':['庚','壬','戊'], '酉':['辛'], '戌':['戊','辛','丁'], '亥':['壬','甲']
  };
  const MONTHS_TC = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','臘月'];
  const SOLAR_MONTHS_TC = ['孟春','仲春','季春','孟夏','仲夏','季夏','孟秋','仲秋','季秋','孟冬','仲冬','季冬'];
  const DAYS_TC = [
    '初一','初二','初三','初四','初五','初六','初七','初八','初九','初十',
    '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
    '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'
  ];
  const HOURS_TC = ['早子時','丑時','寅時','卯時','辰時','巳時','午時','未時','申時','酉時','戌時','亥時'];
  const HOURS_SHORT = ['子時','丑時','寅時','卯時','辰時','巳時','午時','未時','申時','酉時','戌時','亥時'];
  const HOUR_24  = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
  function shichenFromHour24(h) {
    return Math.floor((((h % 24) + 24) % 24 + 1) % 24 / 2);
  }
  function daysInSolarMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }
  const CN_BIG   = ['零','壹','貳','參','肆','伍','陸','柒','捌','玖','拾'];
  const FOLD_NAMES = ['壹・四柱本命', '貳・大運流年', '參・十二宮盤'];

  function cnNum(n) {
    n = Math.max(0, Math.round(n));
    if (n <= 10) return ['零','一','二','三','四','五','六','七','八','九','十'][n] || '十';
    if (n < 20) return '十' + ['','一','二','三','四','五','六','七','八','九'][n - 10];
    if (n < 30) return '廿' + (n === 20 ? '' : ['','一','二','三','四','五','六','七','八','九'][n - 20]);
    if (n < 40) return '卅' + (n === 30 ? '' : ['','一','二','三','四','五','六','七','八','九'][n - 30]);
    if (n >= 100) return '百零' + (['','一','二','三','四','五','六','七','八','九'][n - 100] || '');
    const t = Math.floor(n / 10), u = n % 10;
    return ['','','二','三','四','五','六','七','八','九'][t] + '十' + (u ? ['','一','二','三','四','五','六','七','八','九'][u] : '');
  }

  function tenGodShort(dayStemIdx, targetStemIdx) {
    const dmEl = Math.floor(dayStemIdx / 2), tEl = Math.floor(targetStemIdx / 2);
    const samePol = (dayStemIdx % 2) === (targetStemIdx % 2);
    const diff = (tEl - dmEl + 5) % 5;
    if (diff === 0) return samePol ? '比' : '劫';
    if (diff === 1) return samePol ? '食' : '傷';
    if (diff === 2) return samePol ? '才' : '財';
    if (diff === 3) return samePol ? '殺' : '官';
    return samePol ? '卩' : '印';
  }

  function tenGodFull(dayStemIdx, targetStemIdx) {
    const dmEl = Math.floor(dayStemIdx / 2), tEl = Math.floor(targetStemIdx / 2);
    const samePol = (dayStemIdx % 2) === (targetStemIdx % 2);
    const diff = (tEl - dmEl + 5) % 5;
    if (diff === 0) return samePol ? '比肩' : '劫財';
    if (diff === 1) return samePol ? '食神' : '傷官';
    if (diff === 2) return samePol ? '偏財' : '正財';
    if (diff === 3) return samePol ? '七殺' : '正官';
    return samePol ? '偏印' : '正印';
  }

  function hiddenGodsStr(dayStemIdx, br) {
    return (BR_HID[br] || []).map(s => tenGodShort(dayStemIdx, STEMS.indexOf(s))).join('');
  }

  const PALACE_META = [
    { br:'巳', row:1, col:1, stTop:['三台','天廚'], stMid:['官符','五鬼','天哭','指背'], stage:'絕', age:9,  desc:'巳宮主驛動變通，三台天廚護持，逢絕處反見生機。' },
    { br:'午', row:1, col:2, stTop:['月德','祿勳'], stMid:['死符','小耗','咸池','六害'], stage:'胎', age:19, desc:'午宮月德祿勳同垣，主名望顯揚，慎防咸池流耗。' },
    { br:'未', row:1, col:3, stTop:['紅豔','地解','羊刃','歲破'], stMid:['豹尾','欄干','大耗'], stage:'養', age:109, desc:'未宮地解化厄，養字含蓄生發，宜穩守根基。' },
    { br:'申', row:1, col:4, stTop:['攀天','龍德','天喜','紫微'], stMid:['流霞','暴敗','天厄','亡神'], stage:'長生', age:99, desc:'申宮紫微龍德天喜聚會，長生旺相，貴人提攜之象。' },
    { br:'辰', row:2, col:1, stTop:['太陰','歲殿','歲煞'], stMid:['勾絞','貫索','卒暴'], stage:'墓', age:19, desc:'辰宮太陰守照，庫藏含光，行事宜謀定而後動。' },
    { br:'酉', row:2, col:4, stTop:['文昌','玉堂','學堂','天解','將星','八座','大煞'], stMid:['白虎','血刃','空亡','浮沉'], stage:'沐浴', age:89, desc:'酉宮文昌玉堂學堂齊聚，才華斐然，宜防白虎浮沉。' },
    { br:'卯', row:3, col:1, stTop:['喪煞'], stMid:['地雌','喪門','披頭','囚獄','孤虛'], stage:'死', age:29, desc:'卯宮靜守待時，利於專心研藝，不宜急躁冒進。' },
    { br:'戌', row:3, col:4, stTop:['天德','福星'], stMid:['披麻','卷舌','寡宿','三刑','攀鞍','陰煞'], stage:'冠帶', age:79, desc:'戌宮天德福星高照，冠帶成器，口舌微擾不礙大局。' },
    { br:'寅', row:4, col:1, stTop:['太陽','國印','紅鸞','天空','劫煞'], stMid:['孤辰','晦氣','遊奕','吞陷'], stage:'病', age:39, desc:'寅宮太陽國印紅鸞並見，利於掌印立業與良緣喜慶。' },
    { br:'丑', row:4, col:2, stTop:['華蓋','唐符','太歲'], stMid:['劍鋒','飛刃','黃幡','伏屍','破碎'], stage:'衰', age:49, desc:'丑宮華蓋唐符坐守，主孤高穎悟，精於玄學藝文。' },
    { br:'子', row:4, col:3, stTop:['歲合'], stMid:['病符','驀越'], stage:'帝旺', age:59, desc:'子宮歲合逢帝旺，氣勢渾厚，印星護身逢凶化吉。' },
    { br:'亥', row:4, col:4, stTop:['天乙','驛馬'], stMid:['天狗','吊客'], stage:'臨官', age:69, desc:'亥宮天乙貴人伴驛馬，臨官祿旺，遠行求發展大利。' },
  ];

  const CENTER_STARS_L = ['比肩・金星','劫財・木星','食神・太陰','傷官・土星','偏財・紫氣'];
  const CENTER_STARS_R = ['正財・水星','偏官・羅睺','正官・計都','七殺・月孛','正印・火星'];
  const LUCK_NOTES_TOP = ['平氣行運','合比成化','合卩不化','合財成化','平氣行運','合財成化','合卩不化','合比成化','平氣行運','清吉順行'];
  const LUCK_NOTES_BOT = ['會卩不化','合殺不化','半食成化','卩局不化','合才不化','合才不化','半食成化','守中自安','半卩不化','順勢而進'];
  const LUCK_REL_BOT   = ['','','日柱剋沖','','年柱剋合','剋合時柱','剋會月柱','','同刑日柱',''];
  const LIUNIAN_REL    = ['平穩順遂','利名進階','剋沖年柱','剋刑月柱','剋刑日柱','合刑時柱','守中得吉','伏吟年柱','合財成局','印星護身'];

  // ── Real lunar.js Bazi Calculation Engine (Zero Arabic Numerals, Pure Traditional Chinese) ──
  function computeBaziData(state) {
    let yS = 3, yB = 1, mS = 2, mB = 6, dS = 0, dB = 4, hS = 0, hB = 0;
    let nayin = ['海中金','覆燈火','天河水','澗下水'];
    let lunarLine = '';
    let solarLine = '';
    let jiaoLine = '';
    let dayun = [];
    let liunian = [];

    let usedLunarJs = false;
    try {
      if (global.Lunar && typeof global.Lunar.fromYmdHms === 'function') {
        let lunar = null;
        let tryDay = state.day;
        let tryMonth = state.isLeapMonth ? -state.month : state.month;
        while (tryDay >= 1 && !lunar) {
          try {
            lunar = global.Lunar.fromYmdHms(state.year, tryMonth, tryDay, HOUR_24[state.hour] || 0, 30, 0);
          } catch (_) {
            if (tryMonth < 0) {
              tryMonth = Math.abs(tryMonth);
            } else {
              tryDay--;
            }
          }
        }
        if (lunar) {
          const solar = lunar.getSolar();
          const ec = lunar.getEightChar();
          yS = Math.max(0, STEMS.indexOf(ec.getYearGan()));
          yB = Math.max(0, BRANCHES.indexOf(ec.getYearZhi()));
          mS = Math.max(0, STEMS.indexOf(ec.getMonthGan()));
          mB = Math.max(0, BRANCHES.indexOf(ec.getMonthZhi()));
          dS = Math.max(0, STEMS.indexOf(ec.getDayGan()));
          dB = Math.max(0, BRANCHES.indexOf(ec.getDayZhi()));
          hS = Math.max(0, STEMS.indexOf(ec.getTimeGan()));
          hB = Math.max(0, BRANCHES.indexOf(ec.getTimeZhi()));
          nayin = [
            toTC(ec.getTimeNaYin()),
            toTC(ec.getDayNaYin()),
            toTC(ec.getMonthNaYin()),
            toTC(ec.getYearNaYin()),
          ];

          const leapPrefix = lunar.getMonth() < 0 ? '閏' : '';
          lunarLine = `農曆${STEMS[yS]}${BRANCHES[yB]}年${leapPrefix}${MONTHS_TC[Math.abs(lunar.getMonth()) - 1]}${DAYS_TC[tryDay - 1]}${HOURS_TC[state.hour]}`;
          const sMonth = solar.getMonth();
          const sDay = Math.min(30, solar.getDay());
          solarLine = `陽曆${STEMS[yS]}${BRANCHES[yB]}歲${SOLAR_MONTHS_TC[(sMonth - 1 + 12) % 12]}${DAYS_TC[sDay - 1]}${HOURS_TC[state.hour]}`;

          const genderNum = state.gender === '乾造' ? 1 : 0;
          const yun = ec.getYun(genderNum);
          const sy = yun.getStartYear();
          const sm = yun.getStartMonth();
          const sd = yun.getStartDay();
          jiaoLine = `生後${cnNum(sy)}年${cnNum(sm)}月${cnNum(sd)}天起運`;

          const dys = yun.getDaYun(11);
          // Collect 10 real DaYun (indices 1..10), reversed left-to-right (oldest -> youngest) for classical R-to-L reading
          const dyRaw = [];
          for (let i = 1; i <= 10; i++) {
            const dy = dys[i];
            if (!dy) continue;
            const gz = dy.getGanZhi() || '';
            const sIdx = STEMS.indexOf(gz[0]);
            const bIdx = BRANCHES.indexOf(gz[1]);
            const s = sIdx >= 0 ? sIdx : ((mS + i) % 10);
            const b = bIdx >= 0 ? bIdx : ((mB + i) % 12);
            dyRaw.push({
              age: dy.getStartAge(),
              ageLabel: cnNum(dy.getStartAge()),
              s, b,
              god: tenGodShort(dS, s),
              hid: hiddenGodsStr(dS, BRANCHES[b]),
              topNote: LUCK_NOTES_TOP[i - 1] || '平氣行運',
              botNote: LUCK_NOTES_BOT[i - 1] || '守中自安',
              relNote: LUCK_REL_BOT[i - 1] || ''
            });
          }
          dayun = dyRaw.slice().reverse();

          // Collect 10 real LiuNian from the first DaYun cycle (or birth decade), reversed for classical R-to-L reading
          const lnSource = (dys[1] && dys[1].getLiuNian && dys[1].getLiuNian()) || [];
          const lnRaw = [];
          for (let i = 0; i < 10; i++) {
            const ln = lnSource[i];
            const gz = ln ? (ln.getGanZhi() || '') : '';
            const sIdx = STEMS.indexOf(gz[0]);
            const bIdx = BRANCHES.indexOf(gz[1]);
            const s = sIdx >= 0 ? sIdx : ((yS + i) % 10);
            const b = bIdx >= 0 ? bIdx : ((yB + i) % 12);
            const ageVal = ln ? ln.getAge() : (i + 1);
            lnRaw.push({
              ageLabel: ageVal === 1 ? '初歲' : cnNum(ageVal) + '歲',
              s, b,
              god: tenGodShort(dS, s),
              hid: hiddenGodsStr(dS, BRANCHES[b]),
              topNote: i % 3 === 1 ? '合財成化' : (i % 3 === 2 ? '合卩不化' : '平氣行歲'),
              botNote: i % 2 === 0 ? '半食成化' : '會卩不化',
              relNote: LIUNIAN_REL[i] || ''
            });
          }
          liunian = lnRaw.slice().reverse();
          usedLunarJs = true;
        }
      }
    } catch (_) {}

    if (!usedLunarJs) {
      yS = ((state.year - 4) % 10 + 10) % 10;
      yB = ((state.year - 4) % 12 + 12) % 12;
      mB = (state.month + 1) % 12;
      mS = ((yS % 5) * 2 + 2 + (state.month - 1)) % 10;
      const seed = state.year * 37 + state.month * 31 + state.day * 7;
      dS = ((seed % 10) + 10) % 10;
      dB = ((seed % 12) + 12) % 12;
      hB = state.hour % 12;
      hS = ((dS % 5) * 2 + hB) % 10;
      lunarLine = `農曆${STEMS[yS]}${BRANCHES[yB]}年${MONTHS_TC[state.month - 1]}${DAYS_TC[state.day - 1]}${HOURS_TC[state.hour]}`;
      solarLine = `陽曆${STEMS[yS]}${BRANCHES[yB]}歲${SOLAR_MONTHS_TC[(state.month + 1) % 12]}${DAYS_TC[(state.day + 3) % 30]}${HOURS_TC[state.hour]}`;
      jiaoLine  = `逢${STEMS[(yS + 8) % 10]}年白露後拾捌天交脫`;
      const forward = ((yS % 2 === 0) && state.gender === '乾造') || ((yS % 2 === 1) && state.gender === '坤造');
      const dir = forward ? 1 : -1;
      for (let i = 10; i >= 1; i--) {
        const s = ((mS + dir * i) % 10 + 10) % 10;
        const b = ((mB + dir * i) % 12 + 12) % 12;
        dayun.push({
          ageLabel: cnNum((i - 1) * 10 + 9), s, b,
          god: tenGodShort(dS, s), hid: hiddenGodsStr(dS, BRANCHES[b]),
          topNote: LUCK_NOTES_TOP[10 - i] || '平氣行運',
          botNote: LUCK_NOTES_BOT[10 - i] || '守中自安',
          relNote: LUCK_REL_BOT[10 - i] || ''
        });
      }
      for (let i = 9; i >= 0; i--) {
        const s = (yS + i) % 10, b = (yB + i) % 12;
        liunian.push({
          ageLabel: i === 0 ? '初歲' : cnNum(i + 1) + '歲', s, b,
          god: tenGodShort(dS, s), hid: hiddenGodsStr(dS, BRANCHES[b]),
          topNote: i % 3 === 1 ? '合財成化' : '平氣行歲',
          botNote: i % 2 === 0 ? '半食成化' : '會卩不化',
          relNote: LIUNIAN_REL[9 - i] || ''
        });
      }
    }

    const pillars = [
      { key:'時柱', s:hS, b:hB, god: tenGodShort(dS, hS), godFull: tenGodFull(dS, hS), rel: nayin[0], code: '歸宿晚運' },
      { key:'日柱', s:dS, b:dB, god: '日元',               godFull: '日元本命',         rel: nayin[1], code: '日元本命' },
      { key:'月柱', s:mS, b:mB, god: tenGodShort(dS, mS), godFull: tenGodFull(dS, mS), rel: nayin[2], code: '提綱月令' },
      { key:'年柱', s:yS, b:yB, god: tenGodShort(dS, yS), godFull: tenGodFull(dS, yS), rel: nayin[3], code: '祖蔭年柱' },
    ];

    const elCount = { '木':0, '火':0, '土':0, '金':0, '水':0 };
    pillars.forEach(p => { elCount[STEM_EL[p.s]]++; elCount[BR_EL[p.b]]++; });
    const wuxingStr = `木${CN_BIG[elCount['木']]}火${CN_BIG[elCount['火']]}土${CN_BIG[elCount['土']]}金${CN_BIG[elCount['金']]}水${CN_BIG[elCount['水']]}`;

    // 12 Palaces classical 五虎遁 stem alignment
    const REF_PAL_STEM = { '巳':1, '午':2, '未':3, '申':2, '酉':3, '戌':4, '亥':5, '子':6, '丑':7, '寅':8, '卯':9, '辰':0 };
    const shift = (yS - 3 + 10) % 10;
    const palaces = PALACE_META.map(pm => {
      const st = STEMS[(REF_PAL_STEM[pm.br] + shift) % 10];
      return { ...pm, gz: st + pm.br };
    });

    return {
      natalYearGZ: STEMS[yS] + BRANCHES[yB],
      pillars, wuxingStr, dayun, liunian, palaces,
      lunarLine, solarLine, jiaoLine,
      gender: state.gender
    };
  }

  // ── Complete 64-Hexagram I-Ching Database (Indexed by 6-bit binary: bit0=初爻 .. bit5=上爻, 1=陽 0=陰) ──
  const HEX64 = {
    '111111':['乾為天','乾宮本卦','元亨，利貞。天行健，君子以自強不息。','龍德正中、剛健明達，宜奮發立業、守正致遠。'],
    '000000':['坤為地','坤宮本卦','元亨，利牝馬之貞。厚德載物，先迷後得主。','柔順載物、厚積薄發，宜順勢輔佐、穩固根基。'],
    '100010':['水雷屯','坎宮二世','元亨利貞，勿用有攸往，利建侯。','草創初開之象，宜紮實佈局、尋賢協力，莫急躁冒進。'],
    '010001':['山水蒙','離宮四世','亨。匪我求童蒙，童蒙求我。','啟蒙明理之時，宜虛心問道、釐清章法而後行。'],
    '111010':['水天需','坤宮遊魂','有孚，光亨，貞吉，利涉大川。','待時而動之象，此刻宜養精蓄銳，時機成熟必有所成。'],
    '010111':['天水訟','離宮遊魂','有孚窒惕，中吉，終凶，利見大人。','事易生爭執，宜退一步以和為貴，借公允長者調停。'],
    '010000':['地水師','坎宮歸魂','貞，丈人吉，無咎。容民畜眾。','需統籌紀律與團隊協作，得資深主事者領軍方吉。'],
    '000010':['水地比','坤宮歸魂','吉。原筮元永貞，無咎。','親附協和之象，人緣佳、合作順，宜早決莫遲疑。'],
    '111011':['風天小畜','巽宮一世','亨。密雲不雨，自我西郊。','小有積蓄而大勢未全開，宜精耕細節、靜候甘霖。'],
    '110111':['天澤履','艮宮五世','履虎尾，不咥人，亨。','險中求穩，只要依禮守分、步步留心，終能化險為亨。'],
    '111000':['地天泰','坤宮三世','小往大來，吉亨。天地交而萬物通也。','陰陽和暢、萬事通達，前路阻力已化，宜果決推進新計。'],
    '000111':['天地否','乾宮三世','否之匪人，不利君子貞，大往小來。','外勢暫塞，宜收斂鋒芒、固本清源，靜待否極泰來。'],
    '101111':['天火同人','離宮歸魂','同人於野，亨，利涉大川，利君子貞。','志同道合之象，開誠布公攜手同盟，大事可成。'],
    '111101':['火天大有','乾宮歸魂','大有，元亨。柔得尊位，大中而上下應之。','離火麗天、萬象昭明；此刻得勢順遂，宜守中履信忌自滿。'],
    '001000':['地山謙','兌宮五世','亨，君子有終。裒多益寡，稱物平施。','謙遜受益之吉卦，低調務實反能贏得長久聲望與助成。'],
    '000100':['雷地豫','震宮一世','利建侯行師。順以動，豫。','和樂順暢之機，宜順時起勢、鼓舞人心，切忌安逸忘備。'],
    '100110':['澤雷隨','震宮歸魂','元亨利貞，無咎。隨時之義大矣哉。','靈活應變、順勢而為，聽從善意回饋微調方案最省力。'],
    '011001':['山風蠱','巽宮歸魂','元亨，利涉大川。先甲三日，後甲三日。','革除積弊之象，正視舊患並徹底整頓，反能開出新局。'],
    '110000':['地澤臨','坤宮二世','元亨利貞。君子以教思無窮。','陽氣漸長、生機勃發，宜主動親近現場、把握上升視窗。'],
    '000011':['風地觀','乾宮四世','盥而不薦，有孚顒若。','靜觀審察之時，宜多看多聽、洞悉全局，切忌倉促表態。'],
    '100101':['火雷噬嗑','巽宮五世','亨，利用獄。剛柔分，動而明。','須果斷咬碎眼前障礙，明辨是非並立下規則即可通達。'],
    '101001':['山火賁','艮宮一世','亨，小利有攸往。觀乎人文。','重在文飾審美與質感呈現，小事順遂，大事仍須重實質。'],
    '000001':['山地剝','乾宮五世','不利有攸往。順而止之，觀象也。','宜守不宜攻，保全核心資源、暫避鋒芒方為上策。'],
    '100000':['地雷復','坤宮一世','亨。出入無疾，朋來無咎。七日來復。','一陽來復、轉機已現，舊事重啟或良友相訪皆吉。'],
    '100111':['天雷無妄','巽宮四世','元亨利貞。其匪正有眚，不利有攸往。','秉持初心不存妄念，順應自然規律行事則無往不利。'],
    '111001':['山天大畜','艮宮二世','利貞，不家食吉，利涉大川。','厚積有成之象，才學與資源已蓄足，宜大步向外施展。'],
    '100001':['山雷頤','巽宮遊魂','貞吉。觀頤，自求口實。','慎言語、節飲食、養元氣，先安頓自身節奏再圖遠功。'],
    '011110':['澤風大過','震宮遊魂','棟橈，利有攸往，亨。','承壓頗重之際，宜非常之法果決破局，不可優柔寡斷。'],
    '010010':['坎為水','坎宮本卦','習坎，有孚，維心亨，行有尚。','重險在前，貴在誠信定心、循序渡險，切忌心慌失據。'],
    '101101':['離為火','離宮本卦','利貞，亨。畜牝牛，吉。','光明昭著而須有所依附，宜守中柔和、借勢明理。'],
    '001110':['澤山咸','兌宮三世','亨，利貞，取女吉。二氣感應以相與。','心意相通、感而遂通，極利情感交流、合作共鳴與口碑。'],
    '011100':['雷風恆','震宮三世','亨，無咎，利貞，利有攸往。','持之以恆之吉卦，守住已驗證的節奏長期深耕必成大器。'],
    '001111':['天山遯','乾宮二世','亨，小利貞。與時行也。','見好就收、適時抽身退守，保留實力乃明智之舉。'],
    '111100':['雷天大壯','坤宮四世','利貞。大者壯也，剛以動。','氣勢正盛，宜以禮節剛、切戒蠻衝，守正用壯則大吉。'],
    '000101':['火地晉','乾宮遊魂','康侯用錫馬蕃庶，晝日三接。','旭日東升、步步高昇之象，才華得賞識，宜主動進取。'],
    '101000':['地火明夷','坎宮遊魂','利艱貞。內文明而外柔順。','明珠暫晦之時，宜內守智慧、外顯低調，靜待天明。'],
    '101011':['風火家人','巽宮二世','利女貞。正家而天下定矣。','內明外順、根基穩固，宜先理順內部秩序，近安則遠興。'],
    '110101':['火澤睽','艮宮四世','小事吉。天地睽而其事同也。','立場有異見，宜求同存異、先從小處協作化解隔閡。'],
    '001010':['水山蹇','兌宮四世','利西南，不利東北，利見大人，貞吉。','前路暫遇險阻，宜暫停反思、借重貴人指點另闢蹊徑。'],
    '010100':['雷水解','震宮二世','利西南，無所往，其來復吉。','冰消雪融、困頓將解，宜速清手尾、輕裝前行。'],
    '110001':['山澤損','艮宮三世','有孚，元吉，無咎，可貞，利有攸往。','先捨後得之象，精簡繁冗、讓利於人反能贏得長遠大益。'],
    '100011':['風雷益','巽宮三世','利有攸往，利涉大川。見善則遷。','順風增益之吉卦，宜果斷投入成長與創新，收穫倍增。'],
    '111110':['澤天夬','坤宮五世','揚於王庭，孚號有厲，利有攸往。','當斷則斷之時，公開明理決裂舊弊，忌私下動氣。'],
    '011111':['天風姤','乾宮一世','女壯，勿用取女。天地相遇。','不期而遇之象，偶發機會或變數臨門，宜審慎甄別。'],
    '000110':['澤地萃','兌宮二世','亨。王假有廟，利見大人，亨，利貞。','群賢聚會、資源匯聚之象，宜凝聚共識並備好預案。'],
    '011000':['地風升','震宮四世','元亨，用見大人，勿恤，南征吉。','如木漸升、穩健攀高，循序積累兼得貴人提攜，前程看漲。'],
    '010110':['澤水困','兌宮一世','亨，貞，大人吉，無咎。有言不信。','困頓考驗心志，多言無益，唯有沉心實幹方能破困而出。'],
    '011010':['水風井','震宮五世','改邑不改井，無喪無得。','深耕本業如鑿井得泉，服務與基礎打牢自來源源不絕。'],
    '101110':['澤火革','坎宮四世','巳日乃孚，元亨利貞，悔亡。','破舊立新之時，舊法難續而新局已開，當機立斷反得長利。'],
    '011101':['火風鼎','離宮二世','元吉，亨。以木巽火，亨飪也。','革故鼎新、穩立根基之大吉卦，利定案、立業與合作共贏。'],
    '100100':['震為雷','震宮本卦','亨。震來虩虩，笑言啞啞。','突發動靜雖驚心，只要鎮定應對、檢視疏漏，終轉為喜。'],
    '001001':['艮為山','艮宮本卦','艮其背，不獲其身，行其庭，不見其人。','當止則止之象，此刻宜定心靜守、暫緩擴張，莫被外物牽動。'],
    '001011':['風山漸','艮宮歸魂','女歸吉，利貞。進得位，往有功也。','循序漸進、水到渠成，忌求速成，按部就班最穩妥。'],
    '110100':['雷澤歸妹','兌宮歸魂','征凶，無攸利。永終知敝。','名實未正或節奏失序，宜先釐清權責與本末，莫盲目投入。'],
    '101100':['雷火豐','坎宮五世','亨，王假之，勿憂，宜日中。','光明盛大、勢頭最足之時，宜趁勝落實要務，忌盛極生懈。'],
    '001101':['火山旅','離宮一世','小亨，旅貞吉。','行旅變動之象，利短期試水與外出交流，忌戀棧固執。'],
    '011011':['巽為風','巽宮本卦','小亨，利有攸往，利見大人。','柔順滲透、反覆溝通最見效，宜借順風之力細水長流。'],
    '110110':['兌為澤','兌宮本卦','亨，利貞。麗澤兌，君子以朋友講習。','喜悅和談之吉象，利溝通、洽談、聚會與分享成果。'],
    '010011':['風水渙','離宮五世','亨。王假有廟，利涉大川，利貞。','風行水上、疑慮渙散，宜借勢破冰、重新凝聚分散人心。'],
    '110010':['水澤節','坎宮一世','亨。苦節不可貞。','貴在節度適中，定好邊界與節奏既不過度消耗亦不僵化。'],
    '110011':['風澤中孚','艮宮遊魂','豚魚吉，利涉大川，利貞。','誠信感物之大吉卦，以真誠待人處事，必得深層信任。'],
    '001100':['雷山小過','兌宮遊魂','亨，利貞。可小事，不可大事。','宜微調修補、戒驕戒躁，小處務實得利，大舉暫緩。'],
    '101010':['水火既濟','坎宮三世','亨小，利貞，初吉終亂。','功成在望之象，越近完成越須防微杜漸、守成保泰。'],
    '010101':['火水未濟','離宮三世','亨。小狐汔濟，濡其尾，無攸利。','尚差臨門一腳，慎終如始、細心核對關鍵環節方能圓滿。']
  };

  const SIX_SPIRITS = ['玄武','白虎','螣蛇','勾陳','朱雀','青龍'];
  const SIX_REL = ['子孫甲子水','妻財甲寅木','父母甲辰土','兄弟己酉金','父母己未土','官鬼己巳火'];
  const YAO_POS = ['初爻','二爻','三爻','四爻','五爻','上爻'];

  // ── WebAudio Tactile SFX ──
  let actx = null;
  function sfx(type) {
    try {
      if (!actx) actx = new (global.AudioContext || global.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const now = actx.currentTime;
      const g = actx.createGain();
      g.connect(actx.destination);
      if (type === 'tick') {
        const o = actx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(520, now); o.frequency.exponentialRampToValueAtTime(240, now + 0.045);
        g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
        o.connect(g); o.start(now); o.stop(now + 0.055);
      } else if (type === 'rattle') {
        const o = actx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(1600 + Math.random() * 700, now);
        o.frequency.exponentialRampToValueAtTime(860, now + 0.045);
        g.gain.setValueAtTime(0.045, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
        o.connect(g); o.start(now); o.stop(now + 0.055);
      } else if (type === 'coin') {
        const o = actx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(2700 + Math.random() * 420, now);
        o.frequency.exponentialRampToValueAtTime(1920, now + 0.14);
        g.gain.setValueAtTime(0.055, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
        o.connect(g); o.start(now); o.stop(now + 0.16);
      } else if (type === 'wood') {
        const o = actx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(340 + Math.random() * 70, now);
        o.frequency.exponentialRampToValueAtTime(135, now + 0.09);
        g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
        o.connect(g); o.start(now); o.stop(now + 0.11);
      } else if (type === 'seal') {
        const o = actx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(190, now); o.frequency.exponentialRampToValueAtTime(72, now + 0.18);
        g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
        o.connect(g); o.start(now); o.stop(now + 0.21);
      }
    } catch (_) {}
  }

  // ── Controller Factory ──
  function initMingpanRituals() {
    const stageBgImg     = document.getElementById('mpStageBg');
    const canvas         = document.getElementById('mpStageCanvas');
    const hubOverlay     = document.getElementById('mpHubOverlay');
    const hubBaziBtn     = document.getElementById('mpHubBaziBtn');
    const hubShellBtn    = document.getElementById('mpHubShellBtn');
    const baziPaperLayer = document.getElementById('mpBaziLayer');
    const baziWheelCanvas= document.getElementById('mpBaziWheelCanvas');
    const solarDrumEl    = document.getElementById('mpSolarDrum');
    const sdHeadEl       = document.getElementById('sdHead');
    const sdTrackEl      = document.getElementById('sdTrack');
    const sdLunarPreview = document.getElementById('sdLunarPreview');
    const sdDwellFill    = document.getElementById('sdDwellFill');
    const baziPaperChart = document.getElementById('mpBaziChart');
    const liveBaziSheet  = document.getElementById('mpBaziSheet');
    const liveLiuyaoRes  = document.getElementById('mpLiuyaoResult');
    const liuyaoSubEl    = document.getElementById('mpLiuyaoSub');
    const explainEl      = document.getElementById('mpExplainBar');

    if (!canvas || !baziWheelCanvas) return null;
    const ctx   = canvas.getContext('2d');
    const bwCtx = baziWheelCanvas.getContext('2d');

    const sprites = {};
    const spriteSrcs = {
      shell:    'media/mingpan/prop-shell.png',
      coin:     'media/mingpan/prop-coin.png',
      bei_red:  'media/mingpan/prop-bei-red.png',
      bei_wood: 'media/mingpan/prop-bei-wood.png'
    };
    for (const [k, src] of Object.entries(spriteSrcs)) {
      const im = new Image();
      im.src = src;
      sprites[k] = im;
    }
    // Preload scene backgrounds & hub silhouette halo overlays
    [
      'media/mingpan/scene-divination-hub.jpg',
      'media/mingpan/xuan-paper-bazi.jpg',
      'media/mingpan/liuyao-desk.jpg',
      'media/mingpan/hub-prop-bazi.png',
      'media/mingpan/hub-prop-shell.png'
    ].forEach(src => {
      const im = new Image(); im.src = src;
    });

    let active = false;
    let rafId = null;
    let stageMode = 'hub';       // 'hub' | 'bazi' | 'liuyao'
    let baziPhase = 'wheel';     // 'wheel' | 'chart'
    let hubFocus  = 'bazi';      // 'bazi' | 'liuyao'
    let liuyaoSub = 'turtle';    // 'turtle' | 'shengbei'
    let ls = { x: 0, y: 0, px: 0, py: 0, extSpeed: 0 };
    let aHeld = false;
    let aShakeLocked = false;
    let baziWheelDirty = true;
    let baziAnimToken = 0;
    let canvasCleared = true;
    let lastT = performance.now();

    const bazi = {
      year: 1997, month: 5, isLeapMonth: false, day: 27, hour: 0,
      sYear: 1997, sMonth: 7, sDay: 1, sHour: 0,
      gender: '乾造', col: 0, editing: false, fold: 0, spread: 0, chartIdx: 0
    };
    let baziEnteredAt = 0;
    let baziAHold = false;
    let baziAHoldTime = 0;
    let baziAConsumed = false;
    let baziCastCharge = 0;
    let dpadHoldDir = 0; // -1 up, +1 down, 0 neutral
    let editPushDir = 0;
    let editHoldTime = 0;
    let lastEditStepAt = 0;

    // ── Solar Roller Drum State (600ms dwell auto-exit & Solar->Lunar conversion) ──
    const SOLAR_DRUM_TITLES = ['公 曆 年 份', '公 曆 月 份', '公 曆 日 期', '公 曆 時 辰'];
    const solarDrum = {
      open: false,
      col: 0,
      values: [],
      labels: [],
      idx: 0,
      displayPos: 0,
      idleMs: 0,
      stepCooldown: 0,
      lastPreviewIdx: -1,
      slotEls: []
    };
    if (sdTrackEl) {
      sdTrackEl.innerHTML = '';
      for (let i = -3; i <= 3; i++) {
        const el = document.createElement('div');
        el.className = 'sd-item';
        sdTrackEl.appendChild(el);
        solarDrum.slotEls.push({ offset: i, el });
      }
    }

    function syncSolarFromLunar() {
      try {
        if (global.Lunar && typeof global.Lunar.fromYmdHms === 'function') {
          let tryDay = bazi.day;
          let tryMonth = bazi.isLeapMonth ? -bazi.month : bazi.month;
          let lunar = null;
          while (tryDay >= 1 && !lunar) {
            try {
              lunar = global.Lunar.fromYmdHms(bazi.year, tryMonth, tryDay, HOUR_24[bazi.hour] || 0, 30, 0);
            } catch (_) {
              if (tryMonth < 0) tryMonth = Math.abs(tryMonth);
              else tryDay--;
            }
          }
          if (lunar) {
            const s = lunar.getSolar();
            bazi.sYear = s.getYear();
            bazi.sMonth = s.getMonth();
            bazi.sDay = s.getDay();
            bazi.sHour = HOUR_24[bazi.hour] || 0;
            return;
          }
        }
      } catch (_) {}
      bazi.sYear = bazi.year;
      bazi.sMonth = bazi.month;
      bazi.sDay = Math.min(bazi.day, daysInSolarMonth(bazi.year, bazi.month));
      bazi.sHour = HOUR_24[bazi.hour] || 0;
    }

    function applySolarToLunar(sy, sm, sd, sh) {
      const clampedDay = Math.max(1, Math.min(daysInSolarMonth(sy, sm), sd));
      bazi.sYear = sy;
      bazi.sMonth = sm;
      bazi.sDay = clampedDay;
      bazi.sHour = ((sh % 24) + 24) % 24;
      bazi.hour = shichenFromHour24(bazi.sHour);
      try {
        if (global.Solar && typeof global.Solar.fromYmdHms === 'function') {
          const solar = global.Solar.fromYmdHms(bazi.sYear, bazi.sMonth, bazi.sDay, bazi.sHour, 30, 0);
          const lunar = solar.getLunar();
          const lm = lunar.getMonth();
          bazi.year = lunar.getYear();
          bazi.month = Math.abs(lm);
          bazi.isLeapMonth = lm < 0;
          bazi.day = lunar.getDay();
          return;
        }
      } catch (_) {}
      bazi.year = bazi.sYear;
      bazi.month = bazi.sMonth;
      bazi.isLeapMonth = false;
      bazi.day = Math.min(30, bazi.sDay);
    }

    function buildSolarDrumItems(col) {
      const values = [], labels = [];
      let curVal = 0;
      if (col === 0) {
        for (let y = 1930; y <= 2030; y++) { values.push(y); labels.push(`${y} 年`); }
        curVal = Math.max(1930, Math.min(2030, bazi.sYear));
      } else if (col === 1) {
        for (let m = 1; m <= 12; m++) { values.push(m); labels.push(`${String(m).padStart(2, '0')} 月`); }
        curVal = Math.max(1, Math.min(12, bazi.sMonth));
      } else if (col === 2) {
        const maxD = daysInSolarMonth(bazi.sYear, bazi.sMonth);
        for (let d = 1; d <= maxD; d++) { values.push(d); labels.push(`${String(d).padStart(2, '0')} 日`); }
        curVal = Math.max(1, Math.min(maxD, bazi.sDay));
      } else {
        for (let h = 0; h < 24; h++) {
          values.push(h);
          labels.push(`${String(h).padStart(2, '0')} 時 · ${HOURS_SHORT[shichenFromHour24(h)]}`);
        }
        curVal = Math.max(0, Math.min(23, bazi.sHour));
      }
      const idx = Math.max(0, values.indexOf(curVal));
      return { values, labels, idx };
    }

    function getSolarCandidateFromDrum() {
      const val = solarDrum.values[solarDrum.idx];
      let sy = bazi.sYear, sm = bazi.sMonth, sd = bazi.sDay, sh = bazi.sHour;
      if (solarDrum.col === 0) sy = val;
      else if (solarDrum.col === 1) sm = val;
      else if (solarDrum.col === 2) sd = val;
      else sh = val;
      sd = Math.max(1, Math.min(daysInSolarMonth(sy, sm), sd));
      return { sy, sm, sd, sh };
    }

    function updateSolarDrumLunarPreview() {
      if (!sdLunarPreview || !solarDrum.values.length) return;
      const { sy, sm, sd, sh } = getSolarCandidateFromDrum();
      const shIdx = shichenFromHour24(sh);
      try {
        if (global.Solar && typeof global.Solar.fromYmdHms === 'function') {
          const lunar = global.Solar.fromYmdHms(sy, sm, sd, sh, 30, 0).getLunar();
          const ec = lunar.getEightChar();
          const lm = lunar.getMonth();
          const leap = lm < 0 ? '閏' : '';
          sdLunarPreview.textContent = `農曆 ${ec.getYearGan()}${ec.getYearZhi()}年 ${leap}${MONTHS_TC[Math.abs(lm) - 1]}${DAYS_TC[lunar.getDay() - 1]} ${HOURS_TC[shIdx]}`;
          return;
        }
      } catch (_) {}
      sdLunarPreview.textContent = `公曆 ${sy}年${sm}月${sd}日 ${HOURS_TC[shIdx]}`;
    }

    function renderSolarDrumVisuals() {
      if (!solarDrum.open || !solarDrum.slotEls.length) return;
      const baseIdx = Math.round(solarDrum.displayPos);
      const len = solarDrum.values.length;
      for (const slot of solarDrum.slotEls) {
        const i = baseIdx + slot.offset;
        if (i < 0 || i >= len) {
          slot.el.style.opacity = '0';
          slot.el.textContent = '';
          continue;
        }
        const d = i - solarDrum.displayPos;
        const absD = Math.abs(d);
        const sc = Math.max(0.56, 1 - Math.min(1, absD) * 0.16 - Math.max(0, absD - 1) * 0.12);
        const op = Math.max(0, 1 - absD * 0.34);
        slot.el.textContent = solarDrum.labels[i];
        slot.el.style.opacity = op.toFixed(3);
        slot.el.style.transform = `translateY(${(d * 44).toFixed(2)}px) scale(${sc.toFixed(3)})`;
      }
      if (solarDrum.lastPreviewIdx !== solarDrum.idx) {
        solarDrum.lastPreviewIdx = solarDrum.idx;
        updateSolarDrumLunarPreview();
      }
      if (sdDwellFill) {
        const ratio = Math.max(0, Math.min(1, solarDrum.idleMs / 600));
        sdDwellFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
      }
    }

    function openSolarDrum(col, initialDir) {
      if (solarDrum.open) return;
      syncSolarFromLunar();
      const built = buildSolarDrumItems(col);
      solarDrum.open = true;
      solarDrum.col = col;
      solarDrum.values = built.values;
      solarDrum.labels = built.labels;
      solarDrum.idx = built.idx;
      solarDrum.displayPos = built.idx;
      solarDrum.idleMs = 0;
      solarDrum.stepCooldown = initialDir ? 0.08 : 0;
      solarDrum.lastPreviewIdx = -1;
      if (sdHeadEl) sdHeadEl.textContent = SOLAR_DRUM_TITLES[col] || '公 曆 選 擇';
      baziWheelCanvas.classList.add('drum-blur');
      if (solarDrumEl) {
        solarDrumEl.classList.add('open');
        solarDrumEl.setAttribute('aria-hidden', 'false');
      }
      renderSolarDrumVisuals();
      sfx('tick');
    }

    function closeSolarDrum(commit) {
      if (!solarDrum.open) return;
      if (commit && solarDrum.values.length) {
        const { sy, sm, sd, sh } = getSolarCandidateFromDrum();
        applySolarToLunar(sy, sm, sd, sh);
        sfx('tick');
      }
      solarDrum.open = false;
      solarDrum.idleMs = 0;
      solarDrum.stepCooldown = 0;
      editHoldTime = 0;
      baziWheelCanvas.classList.remove('drum-blur');
      if (solarDrumEl) {
        solarDrumEl.classList.remove('open');
        solarDrumEl.setAttribute('aria-hidden', 'true');
      }
      if (sdDwellFill) sdDwellFill.style.transform = 'scaleX(0)';
      baziWheelDirty = true;
    }

    function stepSolarDrum(delta) {
      if (!solarDrum.open || !solarDrum.values.length) return;
      const next = Math.max(0, Math.min(solarDrum.values.length - 1, solarDrum.idx + delta));
      solarDrum.idleMs = 0;
      if (next !== solarDrum.idx) {
        solarDrum.idx = next;
        sfx('tick');
      }
    }

    syncSolarFromLunar();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { baziWheelDirty = true; });
    }

    const turtle = {
      x: 458, y: 245, vx: 0, vy: 0, angle: 0, energy: 0, glow: 0, cooldown: 0,
      throws: [], coins: [], casting: false, done: false, hex: null, reviewIdx: 0, rattleTick: 0, castTimer: null
    };
    const bei = {
      charging: false, charge: 0, angle: -0.25, flyTimer: null,
      pieces: [
        { x: 424, y: 318, z: 0, vx: 0, vy: 0, vz: 0, rot: -0.35, vrot: 0, face: 'red', settled: true },
        { x: 496, y: 318, z: 0, vx: 0, vy: 0, vz: 0, rot: 0.35,  vrot: 0, face: 'wood', settled: true }
      ],
      flying: false, result: null
    };

    // ── Transient Explain Bar (3.4s Auto Blur & Fade Out) ──
    let explainT1 = null, explainT2 = null;
    function showTransientExplain(msg) {
      clearTimeout(explainT1); clearTimeout(explainT2);
      explainEl.textContent = msg;
      explainEl.classList.remove('fading');
      explainEl.classList.add('show');
      explainT1 = setTimeout(() => {
        explainEl.classList.add('fading');
        explainT2 = setTimeout(() => explainEl.classList.remove('show', 'fading'), 920);
      }, 3400);
    }

    function hideExplainImmediate() {
      clearTimeout(explainT1); clearTimeout(explainT2);
      explainEl.classList.remove('show', 'fading');
    }

    // ── Smooth GPU Staggered Ink-Bloom Reveal (Zero Shared-Filter Replay!) ──
    function runInkBloom(containerEl) {
      if (!containerEl) return;
      if (containerEl._seepTimers) containerEl._seepTimers.forEach(t => clearTimeout(t));
      containerEl._seepTimers = [];
      const waves = Array.from(containerEl.querySelectorAll('.desk-ink-wave'));
      waves.forEach(w => {
        w.style.transition = 'none';
        w.classList.remove('revealed');
      });
      void containerEl.offsetWidth;
      waves.forEach((w, idx) => {
        w.style.transition = '';
        const t = setTimeout(() => w.classList.add('revealed'), 60 + idx * 180);
        containerEl._seepTimers.push(t);
      });
    }

    function clearLiuyaoTimers() {
      if (turtle.castTimer) { clearTimeout(turtle.castTimer); turtle.castTimer = null; }
      if (bei.flyTimer) { clearTimeout(bei.flyTimer); bei.flyTimer = null; }
      if (liveLiuyaoRes._seepTimers) {
        liveLiuyaoRes._seepTimers.forEach(t => clearTimeout(t));
        liveLiuyaoRes._seepTimers = [];
      }
    }

    // ── 3-Fold Accordion Pure-Black-Ink Bazi Renderer ──
    function renderXuanBaziSheet(data) {
      const fold = bazi.fold;
      const spread = bazi.spread;

      const tabsHtml = FOLD_NAMES.map((name, i) =>
        `<button class="xb-fold-tab${fold === i ? ' active' : ''}" data-fold-tab="${i}">${name}</button>`
      ).join('');
      const spreadBtnHtml = fold === 1
        ? `<button class="xb-spread-btn" data-spread-toggle="1">${spread === 0 ? '翻後五步' : '翻前五步'}</button>`
        : '';

      const headHtml = `
        <div class="xb-fold-head xb-wave xb-w1">
          <div class="xb-fold-tabs">${tabsHtml}</div>
          <div class="xb-fold-meta">${data.gender} · ${data.natalYearGZ}本命${spreadBtnHtml}</div>
        </div>`;

      let bodyHtml = '';
      if (fold === 0) {
        const pillarsHtml = data.pillars.map((p, i) => `
          <div class="xb-pillar" data-bz-idx="${i}" data-bz-title="${p.key} · ${STEMS[p.s]}${BRANCHES[p.b]}" data-bz-desc="${p.key}天干${STEMS[p.s]}（${p.godFull}）屬${STEM_EL[p.s]}，地支${BRANCHES[p.b]}屬${BR_EL[p.b]}，藏干「${(BR_HID[BRANCHES[p.b]]||[]).join('')}」，納音${p.rel}。">
            <div class="xb-p-head"><span>${p.key}</span><span>${p.god}</span></div>
            <div class="xb-p-top">
              <span class="xb-p-char">${STEMS[p.s]}</span>
              <span class="xb-p-code">${p.code}</span>
            </div>
            <div class="xb-p-bot">
              <span class="xb-p-char">${BRANCHES[p.b]}</span>
              <span class="xb-p-hid">${hiddenGodsStr(data.pillars[1].s, BRANCHES[p.b])}</span>
              <span class="xb-p-rel">${p.rel}</span>
            </div>
          </div>`).join('');

        const wuxingSpaced = data.wuxingStr.replace(/([木火土金水][零壹貳參肆伍陸柒捌玖拾])/g, '$1　').trim();
        bodyHtml = `
          <div class="xb-fold-body">
            <div class="xb-f1-main xb-wave xb-w2">
              <div class="xb-pillars">${pillarsHtml}</div>
              <div class="xb-birth-cols">
                <div class="xb-bcol" data-bz-idx="4" data-bz-title="起運交脫" data-bz-desc="${data.jiaoLine}。">${data.jiaoLine}</div>
                <div class="xb-bcol" data-bz-idx="5" data-bz-title="農曆生辰" data-bz-desc="${data.lunarLine}（${data.gender}）。">${data.lunarLine}</div>
                <div class="xb-bcol" data-bz-idx="6" data-bz-title="陽曆生辰" data-bz-desc="${data.solarLine}（${data.gender}）。"><span>${data.solarLine}</span><span>${data.gender}</span></div>
              </div>
            </div>
            <div class="xb-f1-foot xb-wave xb-w3">
              <div class="xb-wuxing-bar">${wuxingSpaced}</div>
              <div class="xb-natal-summary">日元${STEMS[data.pillars[1].s]}${STEM_EL[data.pillars[1].s]} · ${data.pillars[1].rel}</div>
            </div>
          </div>`;
      } else if (fold === 1) {
        const dySlice = spread === 0 ? data.dayun.slice(5, 10) : data.dayun.slice(0, 5);
        const lnSlice = spread === 0 ? data.liunian.slice(5, 10) : data.liunian.slice(0, 5);

        const dayunHtml = dySlice.map((d, i) => `
          <div class="xb-luck-col" data-bz-idx="${i}" data-bz-title="大運 ${STEMS[d.s]}${BRANCHES[d.b]}（${d.ageLabel}歲起）" data-bz-desc="行運${STEMS[d.s]}${BRANCHES[d.b]}，天干${d.god}，地支藏${d.hid}；${d.relNote || d.botNote || '平順行運，守中自安'}。">
            <div class="xb-l-head">${d.ageLabel}歲</div>
            <div class="xb-l-stem">
              <span class="xb-l-ch">${STEMS[d.s]}</span>
              <span class="xb-l-god">${d.god}</span>
              <span class="xb-l-note">${d.topNote || '平氣行運'}</span>
            </div>
            <div class="xb-l-branch">
              <span class="xb-l-ch">${BRANCHES[d.b]}</span>
              <span class="xb-l-hid">${d.hid}</span>
              <span class="xb-l-botnote">${d.relNote || d.botNote || '守中自安'}</span>
            </div>
          </div>`).join('');

        const liunianHtml = lnSlice.map((d, i) => `
          <div class="xb-luck-col" data-bz-idx="${5 + i}" data-bz-title="流年 ${STEMS[d.s]}${BRANCHES[d.b]}（${d.ageLabel}）" data-bz-desc="歲逢${STEMS[d.s]}${BRANCHES[d.b]}，干見${d.god}、支藏${d.hid}；${d.relNote || d.botNote || '流年平穩'}。">
            <div class="xb-l-head">${d.ageLabel}</div>
            <div class="xb-l-stem">
              <span class="xb-l-ch">${STEMS[d.s]}</span>
              <span class="xb-l-god">${d.god}</span>
              <span class="xb-l-note">${d.topNote}</span>
            </div>
            <div class="xb-l-branch">
              <span class="xb-l-ch">${BRANCHES[d.b]}</span>
              <span class="xb-l-hid">${d.hid}</span>
              <span class="xb-l-botnote">${d.relNote || d.botNote}</span>
            </div>
          </div>`).join('');

        bodyHtml = `
          <div class="xb-f2-wrap">
            <div class="xb-luck-row xb-wave xb-w2">
              <div class="xb-luck-side" data-spread-toggle="1">${spread === 0 ? '大運・前五' : '大運・後五'}</div>
              <div class="xb-luck-band">${dayunHtml}</div>
            </div>
            <div class="xb-luck-row xb-wave xb-w3">
              <div class="xb-luck-side" data-spread-toggle="1">${spread === 0 ? '流年・上五' : '流年・下五'}</div>
              <div class="xb-luck-band">${liunianHtml}</div>
            </div>
          </div>`;
      } else {
        const palHtml = data.palaces.map((p, idx) => {
          const allStars = [...p.stTop, ...p.stMid];
          const shownStars = allStars.slice(0, 5);
          return `
          <div class="xb-cell${p.col === 4 ? ' no-r' : ''}${p.row === 4 ? ' no-b' : ''}" style="grid-row:${p.row};grid-column:${p.col}" data-bz-idx="${idx}" data-bz-title="${p.gz}宮 · ${p.stage}（${cnNum(p.age)}歲）" data-bz-desc="全星：${allStars.join('、')}。${p.desc}">
            <div class="xb-stars-row">${shownStars.map(s => `<span class="xb-vstar">${s}</span>`).join('')}</div>
            <div class="xb-foot">
              <span class="xb-gz">${p.gz}</span>
              <span class="xb-age">${cnNum(p.age)}歲</span>
              <span class="xb-stage">${p.stage}</span>
            </div>
          </div>`;
        }).join('');

        const centerHtml = `
          <div class="xb-center" data-bz-idx="12" data-bz-title="中宮 · 本命${data.natalYearGZ}" data-bz-desc="中宮立本命年柱干支「${data.natalYearGZ}」，附十神七政星曜對照，並定壽元水星、祿神羅睺、天馬計都。">
            <div class="xb-natal-big">${data.natalYearGZ[0]} ${data.natalYearGZ[1]}</div>
            <div class="xb-star-cols">
              <div>${CENTER_STARS_L.join('<br>')}</div>
              <div>${CENTER_STARS_R.join('<br>')}</div>
            </div>
            <div class="xb-center-foot">壽元水星 · 祿神羅睺 · 天馬計都</div>
          </div>`;

        bodyHtml = `<div class="xb-left xb-wave xb-w2">${palHtml}${centerHtml}</div>`;
      }

      liveBaziSheet.innerHTML = headHtml + bodyHtml;

      liveBaziSheet.querySelectorAll('[data-fold-tab]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          switchBaziFold(Number(btn.dataset.foldTab), true);
        });
      });
      liveBaziSheet.querySelectorAll('[data-spread-toggle]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          bazi.spread = 1 - bazi.spread;
          sfx('tick');
          renderLiveBaziFold(false);
          selectBaziChartNode(bazi.chartIdx, false);
          showTransientExplain(bazi.spread === 0 ? '切換至大運前五步與流年上五歲。' : '切換至大運後五步與流年下五歲。');
        });
      });
      liveBaziSheet.querySelectorAll('[data-bz-idx]').forEach(el => {
        el.style.cursor = 'pointer';
        el.addEventListener('click', e => {
          e.stopPropagation();
          selectBaziChartNode(Number(el.dataset.bzIdx), true);
        });
      });
    }

    function renderLiveBaziFold(animateWave) {
      const token = ++baziAnimToken;
      renderXuanBaziSheet(computeBaziData(bazi));
      if (animateWave) {
        baziPaperChart.classList.remove('ink-on');
        requestAnimationFrame(() => {
          if (token !== baziAnimToken) return;
          requestAnimationFrame(() => {
            if (token !== baziAnimToken) return;
            baziPaperChart.classList.add('ink-on');
          });
        });
      } else {
        baziPaperChart.classList.add('ink-on');
      }
    }

    function switchBaziFold(nextFold) {
      bazi.fold = ((nextFold % 3) + 3) % 3;
      bazi.chartIdx = 0;
      sfx('tick');
      renderLiveBaziFold(true);
      selectBaziChartNode(0, false);
    }

    function selectBaziChartNode(idx, announce) {
      const nodes = liveBaziSheet.querySelectorAll('[data-bz-idx]');
      if (!nodes.length) return;
      bazi.chartIdx = ((idx % nodes.length) + nodes.length) % nodes.length;
      nodes.forEach(n => n.classList.toggle('bz-focus', Number(n.dataset.bzIdx) === bazi.chartIdx));
      const cur = liveBaziSheet.querySelector(`[data-bz-idx="${bazi.chartIdx}"]`);
      if (cur && announce) {
        sfx('tick');
        showTransientExplain(`${cur.dataset.bzTitle}：${cur.dataset.bzDesc}`);
      }
    }

    function openBaziWheelPhase() {
      closeSolarDrum(false);
      baziPhase = 'wheel';
      bazi.editing = false;
      baziAHold = false;
      baziAHoldTime = 0;
      baziAConsumed = false;
      baziCastCharge = 0;
      dpadHoldDir = 0;
      editPushDir = 0;
      editHoldTime = 0;
      baziEnteredAt = performance.now();
      baziWheelDirty = true;
      hideExplainImmediate();
      baziWheelCanvas.classList.remove('dissolved', 'drum-blur');
      baziPaperChart.classList.remove('active', 'ink-on');
    }

    function triggerBaziChartOnPaper() {
      closeSolarDrum(false);
      sfx('seal');
      baziPhase = 'chart';
      bazi.editing = false;
      baziAHold = false;
      baziCastCharge = 0;
      bazi.fold = 0;
      bazi.spread = 0;
      bazi.chartIdx = 0;
      hideExplainImmediate();
      baziWheelCanvas.classList.add('dissolved');
      baziPaperChart.classList.add('active');
      renderLiveBaziFold(true);
      selectBaziChartNode(0, false);
    }

    // ── Deterministic Vintage Letterpress / Woodblock Mottled Ink Stroke Engine ──
    // Matches Huiwen-mincho's organic carved edges & paper-grain ink wear (100% deterministic, zero flicker!)
    let wheelStrokeCanvas = null;
    let inkMottleCanvas = null;

    function hash01(n) {
      let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
      return x - Math.floor(x);
    }

    function smoothNoise1D(t, seed) {
      const i = Math.floor(t);
      const f = t - i;
      const u = f * f * (3 - 2 * f);
      return hash01(i + seed * 97.3) * (1 - u) + hash01(i + 1 + seed * 97.3) * u;
    }

    function ensureWoodblockLayers() {
      if (!wheelStrokeCanvas) {
        wheelStrokeCanvas = document.createElement('canvas');
        wheelStrokeCanvas.width = 640;
        wheelStrokeCanvas.height = 480;
      }
      if (!inkMottleCanvas) {
        inkMottleCanvas = document.createElement('canvas');
        inkMottleCanvas.width = 640;
        inkMottleCanvas.height = 480;
        const mctx = inkMottleCanvas.getContext('2d');
        // Multi-scale deterministic paper-grain voids punched out of ink via destination-out
        // 1) Medium dry-press wear patches (soft organic ink starvation)
        for (let i = 0; i < 420; i++) {
          const x = hash01(i * 3.1 + 11) * 640;
          const y = hash01(i * 5.7 + 23) * 480;
          const rx = 2.0 + hash01(i * 7.3 + 37) * 5.5;
          const ry = 1.4 + hash01(i * 9.1 + 53) * 4.2;
          const ang = hash01(i * 11.3 + 71) * Math.PI;
          const a = 0.14 + hash01(i * 13.7 + 89) * 0.24;
          mctx.save();
          mctx.translate(x, y);
          mctx.rotate(ang);
          mctx.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
          mctx.beginPath();
          mctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          mctx.fill();
          mctx.restore();
        }
        // 2) Fine letterpress stipple / Xuan-paper fiber pores (matches Huiwen-mincho texture!)
        for (let i = 0; i < 5200; i++) {
          const x = hash01(i * 1.73 + 101) * 640;
          const y = hash01(i * 2.91 + 211) * 480;
          const r = 0.45 + hash01(i * 4.19 + 307) * 1.15;
          const a = 0.22 + hash01(i * 6.31 + 409) * 0.52;
          mctx.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
          mctx.fillRect(x, y, r, r * (0.7 + hash01(i * 8.1) * 0.8));
        }
      }
    }

    function drawWoodblockLine(g, x1, y1, x2, y2, baseW, rgb, alpha, seed) {
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;
      const nx = -dy / len, ny = dx / len;
      const step = 3.2;
      const segs = Math.max(3, Math.ceil(len / step));
      g.lineCap = 'round';
      g.lineJoin = 'round';

      // Subtle paper ink-bleed under-pass
      g.beginPath();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const wob = (smoothNoise1D(i * 0.34, seed) - 0.5) * 0.85
                  + (hash01(i * 1.9 + seed * 41) - 0.5) * 0.32;
        const px = x1 + dx * t + nx * wob;
        const py = y1 + dy * t + ny * wob;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokeStyle = `rgba(${rgb},${(alpha * 0.16).toFixed(3)})`;
      g.lineWidth = baseW + 1.15;
      g.stroke();

      // Main variable-pressure woodblock letterpress segments
      let px0 = x1, py0 = y1;
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const wob = (smoothNoise1D(i * 0.34, seed) - 0.5) * 0.82
                  + (hash01(i * 2.3 + seed * 59) - 0.5) * 0.34;
        const px1 = x1 + dx * t + nx * wob;
        const py1 = y1 + dy * t + ny * wob;
        const press = 0.72 + smoothNoise1D(i * 0.42, seed + 17) * 0.52;
        const inkVar = 0.76 + hash01(i * 3.7 + seed * 83) * 0.28;
        // Occasional micro dry-press gap on thin/long rules
        const skip = hash01(i * 5.3 + seed * 131) < 0.045;
        if (!skip) {
          g.beginPath();
          g.moveTo(px0, py0);
          g.lineTo(px1, py1);
          g.strokeStyle = `rgba(${rgb},${Math.min(1, alpha * inkVar).toFixed(3)})`;
          g.lineWidth = Math.max(0.55, baseW * press);
          g.stroke();
        }
        px0 = px1; py0 = py1;
      }
    }

    function drawWoodblockRect(g, x, y, w, h, baseW, rgb, alpha, seed) {
      const ov = 0.45; // tiny lead-type corner overlap
      drawWoodblockLine(g, x - ov, y, x + w + ov, y, baseW, rgb, alpha, seed + 1);
      drawWoodblockLine(g, x + w, y - ov, x + w, y + h + ov, baseW, rgb, alpha, seed + 2);
      drawWoodblockLine(g, x + w + ov, y + h, x - ov, y + h, baseW, rgb, alpha, seed + 3);
      drawWoodblockLine(g, x, y + h + ov, x, y - ov, baseW, rgb, alpha, seed + 4);
    }

    function drawWoodblockCircle(g, cx, cy, r, baseW, rgb, alpha, seed) {
      const circ = 2 * Math.PI * r;
      const segs = Math.max(48, Math.round(circ / 3.0));
      g.lineCap = 'round';
      g.lineJoin = 'round';

      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        // Periodic smooth carving drift so seam at 0/2π closes cleanly
        const drift = Math.sin(a * 3 + seed) * 0.36
                    + Math.cos(a * 7 - seed * 1.7) * 0.22
                    + Math.sin(a * 13 + seed * 2.3) * 0.14
                    + (hash01((i % segs) * 2.1 + seed * 67) - 0.5) * 0.34;
        const rr = r + drift;
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }

      // Soft ink-bleed under-pass
      g.beginPath();
      pts.forEach((p, idx) => idx === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]));
      g.strokeStyle = `rgba(${rgb},${(alpha * 0.15).toFixed(3)})`;
      g.lineWidth = baseW + 1.2;
      g.stroke();

      // Main variable-pressure carved woodblock segments
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const press = 0.72 + (0.5 + 0.5 * Math.sin(a * 5 + seed * 1.9)) * 0.44
                    + (hash01(i * 3.1 + seed * 43) - 0.5) * 0.22;
        const inkVar = 0.74 + hash01(i * 4.7 + seed * 91) * 0.3;
        if (hash01(i * 6.1 + seed * 149) < 0.038) continue;
        g.beginPath();
        g.moveTo(pts[i][0], pts[i][1]);
        g.lineTo(pts[i + 1][0], pts[i + 1][1]);
        g.strokeStyle = `rgba(${rgb},${Math.min(1, alpha * inkVar).toFixed(3)})`;
        g.lineWidth = Math.max(0.55, baseW * press);
        g.stroke();
      }
    }

    // ── Bazi Woodblock Birth Wheel on Same Aged Yellowed Xuan Paper ──
    function drawBaziWheelOnPaper() {
      bwCtx.clearRect(0, 0, 640, 480);
      if (stageMode !== 'bazi' || baziPhase !== 'wheel') return;
      ensureWoodblockLayers();
      const wsCtx = wheelStrokeCanvas.getContext('2d');
      wsCtx.clearRect(0, 0, 640, 480);
      wsCtx.globalCompositeOperation = 'source-over';

      const cx = 320, cy = 228;
      const data = computeBaziData(bazi);
      const INK_RGB = '18, 15, 12';

      // Double woodblock frame sitting strictly above the transient bottom explain safe zone (y <= 440)
      drawWoodblockRect(wsCtx, 18, 12, 604, 428, 2.2, INK_RGB, 0.84, 11);
      drawWoodblockRect(wsCtx, 24, 18, 592, 416, 1.0, INK_RGB, 0.74, 23);

      // Concentric mottled woodblock rotary Gan-Zhi rings
      const rings = [
        { r: 122, active: bazi.col === 0, seed: 31 },
        { r: 94,  active: bazi.col === 1, seed: 47 },
        { r: 67,  active: bazi.col === 2, seed: 61 },
        { r: 41,  active: bazi.col === 3, seed: 79 },
      ];
      rings.forEach(rg => {
        drawWoodblockCircle(
          wsCtx, cx, cy, rg.r,
          rg.active ? 2.6 : 1.15,
          INK_RGB,
          rg.active ? 0.92 : 0.46,
          rg.seed
        );
        if (rg.active) {
          drawWoodblockCircle(wsCtx, cx, cy, rg.r - 3.2, 0.9, INK_RGB, 0.36, rg.seed + 5);
        }
      });

      // 12 Earthly Branch radial woodblock tick marks
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + i * (Math.PI / 6);
        drawWoodblockLine(
          wsCtx,
          cx + Math.cos(a) * 122, cy + Math.sin(a) * 122,
          cx + Math.cos(a) * 130, cy + Math.sin(a) * 130,
          1.45, INK_RGB, 0.72, 100 + i
        );
      }

      // 4 Corner selectable woodblock boxes (focused vs active editing state — ZERO key-hint text!)
      const monthLabel = (bazi.isLeapMonth ? '閏' : '') + MONTHS_TC[bazi.month - 1];
      const cols = [
        { label: '生年干支', val: data.natalYearGZ + '年', x: 94,  y: 174, seed: 201 },
        { label: '農曆月份', val: monthLabel,              x: 94,  y: 270, seed: 211 },
        { label: '農曆日期', val: DAYS_TC[bazi.day - 1],   x: 546, y: 174, seed: 223 },
        { label: '出生時辰', val: HOURS_TC[bazi.hour],     x: 546, y: 270, seed: 233 },
      ];
      cols.forEach((c, idx) => {
        const act = bazi.col === idx;
        const isEditingThis = act && bazi.editing;
        const dimOthers = bazi.editing && !act;
        if (act) {
          wsCtx.fillStyle = isEditingThis ? 'rgba(20, 17, 14, 0.145)' : 'rgba(20, 17, 14, 0.085)';
          wsCtx.fillRect(c.x - 60, c.y - 34, 120, 68);
        }
        drawWoodblockRect(
          wsCtx, c.x - 60, c.y - 34, 120, 68,
          isEditingThis ? 2.8 : (act ? 2.2 : 1.15),
          INK_RGB,
          isEditingThis ? 0.96 : (act ? 0.88 : (dimOthers ? 0.28 : 0.48)),
          c.seed
        );
        if (act) {
          drawWoodblockRect(
            wsCtx, c.x - 56.5, c.y - 30.5, 113, 61,
            isEditingThis ? 1.15 : 0.75,
            INK_RGB,
            isEditingThis ? 0.62 : 0.34,
            c.seed + 7
          );
        }
        // Subtle carved ink chevrons above & below active editing box (pure visual affordance, ZERO text!)
        if (isEditingThis) {
          const ax = c.x, ayTop = c.y - 44, ayBot = c.y + 44;
          drawWoodblockLine(wsCtx, ax - 7, ayTop + 4, ax, ayTop - 2, 1.8, INK_RGB, 0.88, c.seed + 41);
          drawWoodblockLine(wsCtx, ax, ayTop - 2, ax + 7, ayTop + 4, 1.8, INK_RGB, 0.88, c.seed + 42);
          drawWoodblockLine(wsCtx, ax - 7, ayBot - 4, ax, ayBot + 2, 1.8, INK_RGB, 0.88, c.seed + 43);
          drawWoodblockLine(wsCtx, ax, ayBot + 2, ax + 7, ayBot - 4, 1.8, INK_RGB, 0.88, c.seed + 44);
        }
      });

      // Center seal circle with mottled ink wash + woodblock ring + long-press A ink-press charge
      wsCtx.beginPath();
      wsCtx.arc(cx, cy, 38, 0, Math.PI * 2);
      wsCtx.fillStyle = `rgba(20, 17, 14, ${(0.09 + baziCastCharge * 0.16).toFixed(3)})`;
      wsCtx.fill();
      drawWoodblockCircle(wsCtx, cx, cy, 38, 2.0 + baziCastCharge * 1.1, INK_RGB, 0.88 + baziCastCharge * 0.12, 307);
      if (baziCastCharge > 0.02) {
        // Organic expanding ink-press halo ring while holding A to cast (pure visual, zero text)
        const chargeR = 38 + baziCastCharge * 12;
        wsCtx.beginPath();
        wsCtx.arc(cx, cy, 38, -Math.PI / 2, -Math.PI / 2 + baziCastCharge * Math.PI * 2);
        wsCtx.strokeStyle = 'rgba(18, 14, 10, 0.92)';
        wsCtx.lineWidth = 3.2;
        wsCtx.stroke();
        drawWoodblockCircle(wsCtx, cx, cy, chargeR, 1.3, INK_RGB, 0.55 * (1 - baziCastCharge * 0.4), 319);
      }

      // Punch authentic Xuan-paper grain & dry-press pores out of all rings/borders/boxes
      wsCtx.globalCompositeOperation = 'destination-out';
      wsCtx.drawImage(inkMottleCanvas, 0, 0);
      wsCtx.globalCompositeOperation = 'source-over';

      // Composite mottled woodblock frame & rings onto the Xuan paper canvas
      bwCtx.drawImage(wheelStrokeCanvas, 0, 0);

      // Crisp Huiwen-mincho typography drawn cleanly over the mottled ink framework
      bwCtx.fillStyle = '#120f0c';
      bwCtx.font = '700 22px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
      bwCtx.textAlign = 'center';
      bwCtx.textBaseline = 'alphabetic';
      bwCtx.fillText('四 柱 八 字 · 生 辰 撥 輪', cx, 44);
      bwCtx.font = '600 15px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
      bwCtx.fillStyle = '#2b241d';
      bwCtx.fillText(`${data.lunarLine} · ${bazi.gender}`, cx, 66);

      bwCtx.fillStyle = '#16120e';
      bwCtx.font = '700 15px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
      bwCtx.textAlign = 'center';
      bwCtx.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + i * (Math.PI / 6);
        bwCtx.fillText(BRANCHES[i], cx + Math.cos(a) * 143, cy + Math.sin(a) * 143);
      }

      cols.forEach((c, idx) => {
        const dim = bazi.editing && bazi.col !== idx;
        bwCtx.save();
        if (dim) bwCtx.globalAlpha = 0.45;
        bwCtx.fillStyle = '#2b241d';
        bwCtx.font = '700 14px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
        bwCtx.fillText(c.label, c.x, c.y - 13);
        bwCtx.fillStyle = '#110e0b';
        bwCtx.font = '800 20px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
        bwCtx.fillText(c.val, c.x, c.y + 14);
        bwCtx.restore();
      });

      bwCtx.fillStyle = '#110e0b';
      bwCtx.font = '800 17px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
      bwCtx.fillText('落 印', cx, cy - 10);
      bwCtx.font = '700 15px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
      bwCtx.fillText('起 盤', cx, cy + 12);

      bwCtx.fillStyle = '#15120f';
      bwCtx.font = '700 15.5px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
      const pLine = data.pillars.slice().reverse().map(p => `${p.key}${STEMS[p.s]}${BRANCHES[p.b]}`).join(' · ');
      bwCtx.fillText(`${pLine} · ${bazi.gender}`, cx, 412);
    }

    function adjustBazi(delta) {
      bazi.isLeapMonth = false;
      if (bazi.col === 0) bazi.year = Math.max(1930, Math.min(2030, bazi.year + delta));
      else if (bazi.col === 1) bazi.month = ((bazi.month - 1 + delta + 12) % 12) + 1;
      else if (bazi.col === 2) bazi.day = ((bazi.day - 1 + delta + 30) % 30) + 1;
      else bazi.hour = (bazi.hour + delta + 12) % 12;
      syncSolarFromLunar();
      baziWheelDirty = true;
      sfx('tick');
    }

    // ── Liuyao 64-Hexagram Result & Shengbei Desktop Result ──
    function resetLiuyaoDesk(announce) {
      clearLiuyaoTimers();
      turtle.throws = []; turtle.coins = []; turtle.energy = 0; turtle.glow = 0; turtle.cooldown = 0;
      turtle.casting = false; turtle.done = false; turtle.hex = null;
      turtle.x = 458; turtle.y = 245; turtle.vx = 0; turtle.vy = 0; turtle.angle = 0;
      bei.result = null; bei.flying = false; bei.charging = false; bei.charge = 0;
      bei.pieces[0] = { x: 424, y: 318, z: 0, vx: 0, vy: 0, vz: 0, rot: -0.35, vrot: 0, face: 'red', settled: true };
      bei.pieces[1] = { x: 496, y: 318, z: 0, vx: 0, vy: 0, vz: 0, rot: 0.35,  vrot: 0, face: 'wood', settled: true };
      liveLiuyaoRes.style.display = 'none';
      liveLiuyaoRes.innerHTML = '';
      if (announce) showTransientExplain('案台已清淨：晃動左搖桿（或長按 A／空白鍵）搖龜殼起第一爻。');
    }

    function showDesktopLiuyaoResult() {
      clearLiuyaoTimers();
      turtle.done = true;
      turtle.casting = false;
      turtle.reviewIdx = 0;
      // Gently place settled coins in right-hand safe zone so they never overlap left-side text
      turtle.coins = [
        { x: 494, y: 356, z: 0, vx:0, vy:0, vz:0, rot: -0.28, vrot:0, flip:0, vflip:0, heads:true, settled:true },
        { x: 544, y: 336, z: 0, vx:0, vy:0, vz:0, rot: 0.42, vrot:0, flip:0, vflip:0, heads:false, settled:true },
        { x: 528, y: 388, z: 0, vx:0, vy:0, vz:0, rot: 0.14, vrot:0, flip:0, vflip:0, heads:true, settled:true },
      ];

      const origBits = turtle.throws.map(t => (t.val === 7 || t.val === 9) ? '1' : '0').join('');
      const chgBits  = turtle.throws.map(t => {
        if (t.val === 9) return '0';
        if (t.val === 6) return '1';
        return t.val === 7 ? '1' : '0';
      }).join('');
      const origHex = HEX64[origBits] || HEX64['111101'];
      const chgHex  = HEX64[chgBits];
      const hasMove = origBits !== chgBits;
      const subText = hasMove && chgHex ? `${origHex[1]}・變「${chgHex[0]}」` : `${origHex[1]}・六爻安靜`;
      turtle.hex = { name: origHex[0], sub: subText, oracle: origHex[2], verdict: '象斷：' + origHex[3] };

      const rowsHtml = turtle.throws.slice().reverse().map((t, revIdx) => {
        const idx = 5 - revIdx;
        const isYang = t.val === 7 || t.val === 9;
        const mark = t.val === 9 ? '○' : (t.val === 6 ? '×' : '');
        const sy = idx === 5 ? '應　' : (idx === 2 ? '世　' : '　　');
        return `<div class="ly-res-row">
          <span>${YAO_POS[idx]}</span>
          <span class="ly-brush-bar ${isYang ? 'yang' : 'yin'}"></span>
          <span>${mark}</span>
          <span>${sy}${SIX_REL[idx]}　${SIX_SPIRITS[idx]}${mark ? '動' : ''}</span>
        </div>`;
      }).join('');

      liveLiuyaoRes.innerHTML = `
        <div class="ly-res-stage">
          <div class="ly-res-head desk-ink-wave" data-w="1">
            <span class="ly-res-title">${turtle.hex.name}</span>
            <span class="ly-res-sub">${turtle.hex.sub}</span>
          </div>
          <div class="ly-res-lines desk-ink-wave" data-w="2">${rowsHtml}</div>
          <div class="ly-res-notes">
            <div class="ly-res-oracle desk-ink-wave" data-w="3">${turtle.hex.oracle}</div>
            <div class="ly-res-verdict desk-ink-wave" data-w="4">${turtle.hex.verdict}</div>
          </div>
        </div>`;
      liveLiuyaoRes.style.display = 'block';
      runInkBloom(liveLiuyaoRes);
      sfx('seal');
      showTransientExplain(`六爻已成「${turtle.hex.name}」：純黑墨跡已於桌面顯現，按 Y 清桌重起。`);
    }

    function showDesktopShengbeiResult(res) {
      bei.result = res;
      liveLiuyaoRes.innerHTML = `
        <div class="shengbei-desk-result">
          <div class="sb-big desk-ink-wave" data-w="1">${res.title}</div>
          <div class="sb-sub desk-ink-wave" data-w="2">${res.sub}</div>
          <div class="sb-poem desk-ink-wave" data-w="3">${res.poem}</div>
        </div>`;
      liveLiuyaoRes.style.display = 'block';
      runInkBloom(liveLiuyaoRes);
      sfx('seal');
      showTransientExplain(`${res.title}：${res.sub}（長按 A 或下拉左搖桿可再擲）。`);
    }

    function spillCoinsFromShell() {
      if (turtle.casting || turtle.done) return;
      if (turtle.castTimer) { clearTimeout(turtle.castTimer); turtle.castTimer = null; }
      turtle.casting = true;
      turtle.energy = 0;
      if (aHeld) aShakeLocked = true;
      const vals = [0, 1, 2].map(() => Math.random() < 0.5 ? 2 : 3);
      const total = vals[0] + vals[1] + vals[2];
      const labels = { 6: '老陰（動）', 7: '少陽', 8: '少陰', 9: '老陽（動）' };
      turtle.coins = vals.map((v, i) => ({
        x: turtle.x - 12 + i * 16, y: turtle.y + 40,
        vx: -1.4 - Math.random() * 1.2 + i * 1.35, vy: 1.6 + Math.random() * 1.6,
        z: 32 + i * 8, vz: 2.8 + Math.random() * 1.0,
        rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 0.22,
        flip: Math.random() * 3.14, vflip: 0.34 + Math.random() * 0.12,
        age: 0, heads: v === 3, settled: false
      }));
      sfx('coin');
      turtle.castTimer = setTimeout(() => {
        turtle.castTimer = null;
        if (!active || stageMode !== 'liuyao' || liuyaoSub !== 'turtle' || turtle.done) {
          turtle.casting = false;
          return;
        }
        turtle.coins.forEach(c => {
          c.z = 0; c.vx = 0; c.vy = 0; c.vz = 0; c.vrot = 0; c.vflip = 0; c.flip = 0; c.settled = true;
        });
        turtle.throws.push({ val: total, label: labels[total], inkAlpha: 0 });
        turtle.casting = false;
        turtle.cooldown = 0.42;
        if (turtle.throws.length >= 6) {
          showDesktopLiuyaoResult();
        } else {
          showTransientExplain(`第${cnNum(turtle.throws.length)}爻落定「${labels[total]}」：繼續晃動起下一爻。`);
        }
      }, 760);
    }

    function flingShengbei(power, aimX) {
      if (bei.flying) return;
      if (bei.flyTimer) { clearTimeout(bei.flyTimer); bei.flyTimer = null; }
      bei.flying = true; bei.charging = false; bei.charge = 0; bei.result = null;
      liveLiuyaoRes.style.display = 'none';
      const outcomes = [
        { title: '聖 　 杯', sub: '一仰一俯 · 神明允准', faces: ['red','wood'], poem: '所問之事清朗可期，順勢而為自有貴人相助，宜定心前行，莫再狐疑。' },
        { title: '笑 　 杯', sub: '兩面皆平 · 含笑再叩', faces: ['wood','wood'], poem: '事理尚有未明之處，或心念未專，宜釐清所求再誠心擲問一次。' },
        { title: '陰 　 杯', sub: '兩面皆凸 · 暫宜緩行', faces: ['red','red'], poem: '此時機緣未熟、外勢多阻，切忌急躁強求，靜待轉機方為上策。' }
      ];
      const r = Math.random();
      const chosen = r < 0.54 ? outcomes[0] : (r < 0.78 ? outcomes[1] : outcomes[2]);
      bei.pieces.forEach((p, i) => {
        p.x = 440 + i * 54; p.y = 360; p.z = 12;
        p.vx = aimX * 3.8 + (i === 0 ? -1.2 : 1.2) + (Math.random() - 0.5) * 1.1;
        p.vy = -(4.4 + power * 3.4) + (Math.random() - 0.5) * 0.9;
        p.vz = 5.8 + power * 3.4 + i * 0.6;
        p.vrot = (i === 0 ? -1 : 1) * (0.24 + Math.random() * 0.18);
        p.targetFace = chosen.faces[i];
        p.settled = false;
        p.age = 0;
      });
      sfx('wood');
      bei.flyTimer = setTimeout(() => {
        bei.flyTimer = null;
        bei.flying = false;
        bei.pieces.forEach(p => { p.face = p.targetFace; p.z = 0; p.vx = 0; p.vy = 0; p.vz = 0; p.vrot = 0; p.settled = true; });
        if (active && stageMode === 'liuyao' && liuyaoSub === 'shengbei') {
          showDesktopShengbeiResult(chosen);
        }
      }, 900);
    }

    // ── Stage Transitions ──
    function setHubFocus(side, announce) {
      if (hubFocus === side) return;
      hubFocus = side;
      sfx('tick');
      hubBaziBtn.classList.toggle('focused', side === 'bazi');
      hubShellBtn.classList.toggle('focused', side === 'liuyao');
      if (announce) {
        showTransientExplain(side === 'bazi'
          ? '選中「紙筆」：按 A 攤開泛黃宣紙，起四柱八字三折命盤。'
          : '選中「龜殼」：按 A 進入桌面搖龜殼六爻，按 X 可切換拋聖杯。');
      }
    }

    function setSubStage(mode, announce) {
      if (stageMode === 'liuyao' && mode !== 'liuyao') {
        clearLiuyaoTimers();
        aHeld = false; aShakeLocked = false;
        turtle.casting = false; bei.flying = false; bei.charging = false; bei.charge = 0;
      }
      stageMode = mode;
      hubOverlay.classList.toggle('hidden', mode !== 'hub');
      baziPaperLayer.classList.toggle('open', mode === 'bazi');
      liuyaoSubEl.classList.toggle('show', mode === 'liuyao');
      liveLiuyaoRes.style.display = (mode === 'liuyao' && ((liuyaoSub === 'turtle' && turtle.done) || (liuyaoSub === 'shengbei' && bei.result))) ? 'block' : 'none';

      if (mode === 'hub') {
        closeSolarDrum(false);
        stageBgImg.src = 'media/mingpan/scene-divination-hub.jpg';
        hideExplainImmediate();
      } else if (mode === 'bazi') {
        stageBgImg.src = 'media/mingpan/scene-divination-hub.jpg';
        openBaziWheelPhase();
      } else if (mode === 'liuyao') {
        closeSolarDrum(false);
        stageBgImg.src = 'media/mingpan/liuyao-desk.jpg';
        if (announce) {
          showTransientExplain(liuyaoSub === 'turtle'
            ? '來回晃動左搖桿／拖動龜殼（或長按 A）起六爻，按 X 切換聖杯。'
            : '向下拉動左搖桿（或長按 A）蓄力鬆開拋擲聖杯，按 X 切回龜殼。');
        }
      }
    }

    function switchLiuyaoSub(sub) {
      clearLiuyaoTimers();
      aHeld = false; aShakeLocked = false;
      turtle.casting = false; bei.flying = false; bei.charging = false; bei.charge = 0;
      liuyaoSub = sub;
      liuyaoSubEl.querySelectorAll('.mp-sub-btn').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
      liveLiuyaoRes.style.display = 'none';
      if (sub === 'turtle' && turtle.done) showDesktopLiuyaoResult();
      if (sub === 'shengbei' && bei.result) showDesktopShengbeiResult(bei.result);
      showTransientExplain(sub === 'turtle'
        ? '切換至「龜殼搖錢」：晃動左搖桿或長按 A 起六爻。'
        : '切換至「拋擲聖杯」：下拉左搖桿或長按 A 蓄力鬆開拋擲。');
    }

    // ── Main 60fps dt-Normalized Loop (Only Active When Inside Divination Scene!) ──
    function tick(now) {
      if (!active) { rafId = null; return; }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      const step60 = dt * 60;
      lastT = now;

      const localSpeed = Math.hypot(ls.x - ls.px, ls.y - ls.py) / Math.max(0.016, dt);
      const speed = Math.max(localSpeed, ls.extSpeed || 0);
      ls.px = ls.x; ls.py = ls.y;
      ls.extSpeed *= Math.pow(0.7, step60);

      // Bazi Wheel: Long-press A to cast + Edit-mode analog long-push -> Solar Roller Drum + 600ms dwell auto-convert!
      if (stageMode === 'bazi' && baziPhase === 'wheel') {
        // 1) Long-press A (~0.55s) charges center seal ink halo and casts 3-fold chart
        if (baziAHold && !baziAConsumed && !solarDrum.open) {
          baziAHoldTime += dt;
          const nextCharge = Math.max(0, Math.min(1, (baziAHoldTime - 0.10) / 0.45));
          if (Math.abs(nextCharge - baziCastCharge) > 0.005) {
            baziCastCharge = nextCharge;
            baziWheelDirty = true;
          }
          if (baziAHoldTime >= 0.55) {
            baziAConsumed = true;
            baziAHold = false;
            baziCastCharge = 0;
            triggerBaziChartOnPaper();
          }
        } else if (baziCastCharge > 0) {
          baziCastCharge = Math.max(0, baziCastCharge - dt * 5);
          baziWheelDirty = true;
        }

        // 2) Vertical stick / D-pad hold detection while editing
        const stickDirY = Math.abs(ls.y) > 0.36 ? (ls.y > 0 ? 1 : -1) : 0;
        const activeDir = stickDirY !== 0 ? stickDirY : dpadHoldDir;

        if (solarDrum.open) {
          // Smooth spring interpolation on drum display position
          solarDrum.displayPos += (solarDrum.idx - solarDrum.displayPos) * (1 - Math.pow(0.70, step60));
          if (activeDir !== 0) {
            solarDrum.idleMs = 0;
            solarDrum.stepCooldown -= dt;
            if (solarDrum.stepCooldown <= 0) {
              stepSolarDrum(activeDir);
              const mag = stickDirY !== 0 ? Math.abs(ls.y) : 1.0;
              solarDrum.stepCooldown = mag > 0.82 ? 0.075 : (mag > 0.58 ? 0.12 : 0.18);
            }
          } else {
            solarDrum.stepCooldown = 0;
            solarDrum.idleMs += dt * 1000;
            if (solarDrum.idleMs >= 600) {
              closeSolarDrum(true);
            }
          }
          renderSolarDrumVisuals();
        } else if (bazi.editing) {
          if (activeDir !== 0) {
            if (editPushDir !== activeDir) {
              editPushDir = activeDir;
              editHoldTime = 0;
              if (now - lastEditStepAt > 110) {
                lastEditStepAt = now;
                adjustBazi(activeDir);
              }
            } else {
              editHoldTime += dt;
              if (editHoldTime >= 0.34) {
                openSolarDrum(bazi.col, activeDir);
              }
            }
          } else {
            editPushDir = 0;
            editHoldTime = 0;
          }
        } else {
          editPushDir = 0;
          editHoldTime = 0;
        }

        if (baziWheelDirty) {
          drawBaziWheelOnPaper();
          baziWheelDirty = false;
        }
      }

      // Stage Canvas (ONLY in Liuyao / Shengbei mode)
      if (stageMode !== 'liuyao') {
        if (!canvasCleared) {
          ctx.clearRect(0, 0, 640, 480);
          canvasCleared = true;
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      canvasCleared = false;
      ctx.clearRect(0, 0, 640, 480);

      if (liuyaoSub === 'turtle') {
        const restX = turtle.done ? 532 : 458;
        const restY = turtle.done ? 216 : 246;
        turtle.cooldown = Math.max(0, (turtle.cooldown || 0) - dt);
        const activeA = aHeld && !aShakeLocked;
        if (!turtle.casting && !turtle.done) {
          const tx = restX + ls.x * 54 + (activeA ? Math.sin(now * 0.042) * 22 : 0);
          const ty = restY + ls.y * 40 + (activeA ? Math.cos(now * 0.048) * 12 : 0);
          const springK = 1 - Math.pow(0.72, step60);
          const dampK = Math.pow(0.72, step60);
          turtle.vx = (turtle.vx + (tx - turtle.x) * 0.28 * step60) * dampK;
          turtle.vy = (turtle.vy + (ty - turtle.y) * 0.28 * step60) * dampK;
          turtle.x += turtle.vx * step60;
          turtle.y += turtle.vy * step60;
          const targetAng = ls.x * 0.34 + (activeA ? Math.sin(now * 0.046) * 0.24 : 0);
          turtle.angle += (targetAng - turtle.angle) * springK;
          const gain = turtle.cooldown > 0 ? 0 : ((speed > 2.2 ? speed * 0.0085 * step60 : 0) + (activeA ? dt * 0.92 : 0));
          if (gain > 0) {
            turtle.energy = Math.min(1.05, turtle.energy + gain);
            turtle.rattleTick += dt;
            if (turtle.rattleTick > 0.09) { sfx('rattle'); turtle.rattleTick = 0; }
          } else {
            turtle.energy = Math.max(0, turtle.energy - dt * 0.36);
          }
          if (turtle.energy >= 1.0) spillCoinsFromShell();
        } else {
          const ease = 1 - Math.pow(0.86, step60);
          turtle.x += (restX - turtle.x) * ease;
          turtle.y += (restY - turtle.y) * ease;
          turtle.angle *= Math.pow(0.84, step60);
        }

        // In-progress large pure-black-ink Yao lines on left desktop (20-22px, ZERO progress ring!)
        if (!turtle.done) {
          ctx.fillStyle = '#0f0c09';
          ctx.font = '800 22px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(turtle.throws.length === 0 ? '搖動龜殼 · 起六爻' : `已成第${cnNum(turtle.throws.length)}爻（尚餘${cnNum(6 - turtle.throws.length)}爻）`, 28, 124);
          turtle.throws.forEach((t, idx) => {
            t.inkAlpha = Math.min(1, (t.inkAlpha || 0) + dt * 2.4);
            const y = 398 - idx * 46;
            const isYang = t.val === 7 || t.val === 9;
            ctx.save();
            ctx.globalAlpha = t.inkAlpha;
            ctx.fillStyle = '#0e0b09';
            ctx.font = '700 20px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
            ctx.fillText(YAO_POS[idx], 28, y + 7);
            ctx.beginPath();
            if (isYang) {
              ctx.roundRect(88, y - 5, 140, 11, 4);
            } else {
              ctx.roundRect(88, y - 5, 57, 11, 4);
              ctx.roundRect(171, y - 5, 57, 11, 4);
            }
            ctx.fill();
            ctx.font = '700 20px "MiaoliBrush", "MiaoliFallback", "Songti TC", serif';
            ctx.fillText(t.label, 242, y + 7);
            ctx.restore();
          });
        }

        // 3 Bronze Coins (dt-normalized velvet-cloth bounce & dead-stop)
        turtle.coins.forEach((c, idx) => {
          if (!c.settled) {
            c.age = (c.age || 0) + dt;
            if (c.z > 0 || c.vz > 0) {
              c.x += c.vx * step60; c.y += c.vy * step60;
              const airDamp = Math.pow(0.965, step60);
              c.vx *= airDamp; c.vy *= airDamp;
              c.z += c.vz * step60; c.vz -= 0.48 * step60;
              c.rot += c.vrot * step60;
              c.flip = (c.flip || 0) + (c.vflip || 0) * step60;
              if (c.z <= 0) {
                c.z = 0;
                if (Math.abs(c.vz) > 1.35) {
                  c.vz = -c.vz * 0.36;
                  c.vx *= 0.64; c.vy *= 0.64;
                  c.vrot *= 0.42; c.vflip *= 0.45;
                  sfx('coin');
                } else {
                  c.vz = 0; c.flip = 0; c.vflip = 0;
                  c.vx *= 0.58; c.vy *= 0.58; c.vrot *= 0.35;
                }
              }
            } else {
              c.x += c.vx * step60; c.y += c.vy * step60;
              const clothDamp = Math.pow(0.72, step60);
              c.vx *= clothDamp; c.vy *= clothDamp;
              c.rot += c.vrot * step60;
              c.vrot *= Math.pow(0.48, step60);
              if (Math.abs(c.vrot) < 0.015) c.vrot = 0;
              if ((Math.hypot(c.vx, c.vy) < 0.25 && c.vrot === 0) || c.age > 0.72) {
                c.vx = 0; c.vy = 0; c.vz = 0; c.vrot = 0; c.flip = 0; c.vflip = 0; c.settled = true;
              }
            }
            for (let j = 0; j < idx; j++) {
              const o = turtle.coins[j];
              const dx = c.x - o.x, dy = c.y - o.y;
              const d = Math.hypot(dx, dy);
              if (d > 0.1 && d < 40) {
                const push = (40 - d) * 0.35;
                c.x += (dx / d) * push; c.y += (dy / d) * push;
              }
            }
            c.x = Math.max(380, Math.min(595, c.x));
            c.y = Math.max(255, Math.min(430, c.y));
          }
          ctx.save();
          ctx.translate(c.x, c.y - c.z);
          ctx.rotate(c.rot);
          if (!c.settled && c.z > 0) {
            ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(c.flip || 0))));
          }
          ctx.shadowColor = 'rgba(8, 20, 24, 0.42)';
          ctx.shadowBlur = 5 + c.z * 0.25;
          ctx.shadowOffsetY = 3 + c.z * 0.4;
          const s = 38;
          if (sprites.coin.complete) ctx.drawImage(sprites.coin, -s/2, -s/2, s, s);
          ctx.restore();
        });

        // Hand-painted bronze tortoise shell with warm golden glow (ZERO progress bar/ring!)
        const targetGlow = turtle.done ? 0 : (turtle.casting ? 0.55 : Math.min(1, turtle.energy));
        turtle.glow += (targetGlow - (turtle.glow || 0)) * (1 - Math.pow(0.82, step60));
        const g = turtle.glow;
        const sw = turtle.done ? 132 : 158, sh = turtle.done ? 132 : 158;
        ctx.save();
        ctx.translate(turtle.x, turtle.y);
        ctx.rotate(turtle.angle);
        if (sprites.shell.complete) {
          ctx.shadowColor = 'rgba(8, 22, 26, 0.45)';
          ctx.shadowBlur = 12; ctx.shadowOffsetY = 8;
          ctx.drawImage(sprites.shell, -sw/2, -sh/2, sw, sh);

          if (g > 0.015) {
            const pulse = 0.92 + 0.08 * Math.sin(now * 0.018);
            const ga = Math.min(1, g * pulse);
            ctx.save();
            ctx.shadowColor = `rgba(255, 224, 146, ${(0.92 * ga).toFixed(3)})`;
            ctx.shadowBlur = 10 + 28 * ga;
            ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
            ctx.globalAlpha = 0.85 * ga;
            ctx.drawImage(sprites.shell, -sw/2, -sh/2, sw, sh);
            ctx.restore();

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.26 * ga;
            ctx.drawImage(sprites.shell, -sw/2, -sh/2, sw, sh);
            ctx.restore();
          }
        }
        ctx.restore();
      } else {
        // Shengbei mode on same desktop
        if (!bei.flying) {
          if (ls.y > 0.32 || aHeld) {
            bei.charging = true;
            bei.charge = Math.min(1, bei.charge + dt * 1.15);
            bei.angle = ls.x * 0.55;
          } else if (bei.charging && bei.charge > 0.15) {
            flingShengbei(bei.charge, bei.angle);
          }
        } else {
          bei.pieces.forEach(p => {
            if (p.settled) return;
            p.age = (p.age || 0) + dt;
            if (p.z > 0 || p.vz > 0) {
              p.x += p.vx * step60; p.y += p.vy * step60;
              const dAir = Math.pow(0.97, step60);
              p.vx *= dAir; p.vy *= dAir;
              p.z += p.vz * step60; p.vz -= 0.44 * step60;
              p.rot += p.vrot * step60;
              if (p.z <= 0) {
                p.z = 0;
                if (Math.abs(p.vz) > 1.35) {
                  p.vz = -p.vz * 0.42;
                  p.vx *= 0.65; p.vy *= 0.65; p.vrot *= 0.5;
                  sfx('wood');
                } else {
                  p.vz = 0; p.vx *= 0.55; p.vy *= 0.55; p.vrot *= 0.4;
                }
              }
            } else {
              p.x += p.vx * step60; p.y += p.vy * step60;
              const dCloth = Math.pow(0.74, step60);
              p.vx *= dCloth; p.vy *= dCloth;
              p.rot += p.vrot * step60;
              p.vrot *= Math.pow(0.55, step60);
              if ((Math.hypot(p.vx, p.vy) < 0.25 && Math.abs(p.vrot) < 0.02) || p.age > 0.85) {
                p.vx = 0; p.vy = 0; p.vz = 0; p.vrot = 0; p.settled = true;
              }
            }
            p.x = Math.max(412, Math.min(585, p.x));
            p.y = Math.max(155, Math.min(415, p.y));
          });
        }
        if (bei.charging && !bei.flying) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(462, 330);
          ctx.lineTo(462 - bei.angle * 70, 330 - 30 - bei.charge * 115);
          ctx.strokeStyle = 'rgba(16, 13, 10, 0.72)';
          ctx.lineWidth = 2.6; ctx.setLineDash([6, 5]); ctx.stroke();
          ctx.restore();
        }
        bei.pieces.forEach(p => {
          ctx.save();
          ctx.translate(p.x, p.y - p.z + (bei.charging ? bei.charge * 22 : 0));
          ctx.rotate(p.rot);
          ctx.shadowColor = 'rgba(8, 22, 26, 0.44)';
          ctx.shadowBlur = 7 + p.z * 0.25; ctx.shadowOffsetY = 4 + p.z * 0.4;
          const img = p.face === 'red' ? sprites.bei_red : sprites.bei_wood;
          if (img && img.complete) ctx.drawImage(img, -36, -54, 72, 108);
          ctx.restore();
        });
      }

      rafId = requestAnimationFrame(tick);
    }

    // ── Direct Pointer Interactions ──
    hubBaziBtn.addEventListener('mouseenter', () => { if (active && stageMode === 'hub') setHubFocus('bazi', false); });
    hubShellBtn.addEventListener('mouseenter', () => { if (active && stageMode === 'hub') setHubFocus('liuyao', false); });
    hubBaziBtn.addEventListener('click', () => { if (active && stageMode === 'hub') setSubStage('bazi', true); });
    hubShellBtn.addEventListener('click', () => { if (active && stageMode === 'hub') setSubStage('liuyao', true); });

    liuyaoSubEl.querySelectorAll('.mp-sub-btn').forEach(b => {
      b.addEventListener('click', () => { if (active && stageMode === 'liuyao') switchLiuyaoSub(b.dataset.sub); });
    });

    baziWheelCanvas.addEventListener('click', e => {
      if (!active || stageMode !== 'bazi' || baziPhase !== 'wheel' || solarDrum.open) return;
      const rect = baziWheelCanvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (640 / rect.width);
      const y = (e.clientY - rect.top) * (480 / rect.height);
      if (Math.hypot(x - 320, y - 228) < 42) { triggerBaziChartOnPaper(); return; }
      let clickedCol = -1;
      if (x < 160 && y < 222) clickedCol = 0;
      else if (x < 160 && y >= 222) clickedCol = 1;
      else if (x > 480 && y < 222) clickedCol = 2;
      else if (x > 480 && y >= 222) clickedCol = 3;
      if (clickedCol >= 0) {
        if (bazi.col === clickedCol && bazi.editing) {
          openSolarDrum(clickedCol, 0);
        } else {
          bazi.col = clickedCol;
          bazi.editing = true;
          baziWheelDirty = true;
          sfx('tick');
        }
      }
    });

    if (solarDrumEl) {
      solarDrumEl.addEventListener('wheel', e => {
        if (!active || !solarDrum.open) return;
        e.preventDefault();
        stepSolarDrum(e.deltaY > 0 ? 1 : -1);
      }, { passive: false });
      solarDrumEl.addEventListener('click', e => {
        if (!active || !solarDrum.open) return;
        const r = solarDrumEl.getBoundingClientRect();
        const ry = (e.clientY - r.top) / r.height;
        if (ry < 0.36) stepSolarDrum(-1);
        else if (ry > 0.64) stepSolarDrum(1);
        else closeSolarDrum(true);
      });
    }

    let draggingShell = false;
    canvas.addEventListener('pointerdown', e => {
      if (!active || stageMode !== 'liuyao') return;
      draggingShell = true;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!draggingShell || !active || stageMode !== 'liuyao') return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (640 / r.width);
      const y = (e.clientY - r.top) * (480 / r.height);
      ls.x = Math.max(-1, Math.min(1, (x - 458) / 110));
      ls.y = Math.max(-1, Math.min(1, (y - 246) / 110));
    });
    canvas.addEventListener('pointerup', () => {
      if (!draggingShell) return;
      draggingShell = false;
      if (stageMode === 'liuyao' && liuyaoSub === 'shengbei' && bei.charging) {
        flingShengbei(Math.max(0.45, bei.charge), bei.angle);
      }
      ls.x = 0; ls.y = 0;
    });

    // ── Public API Called by cat-calendar.js & Native Gamepad Bridge ──
    return {
      enter() {
        active = true;
        ls = { x: 0, y: 0, px: 0, py: 0, extSpeed: 0 };
        aHeld = false; aShakeLocked = false;
        hubFocus = 'bazi';
        hubBaziBtn.classList.add('focused');
        hubShellBtn.classList.remove('focused');
        resetLiuyaoDesk(false);
        setSubStage('hub', true);
        lastT = performance.now();
        if (!rafId) rafId = requestAnimationFrame(tick);
      },

      leave() {
        active = false;
        closeSolarDrum(false);
        clearLiuyaoTimers();
        hideExplainImmediate();
        aHeld = false; aShakeLocked = false;
        baziAHold = false; baziCastCharge = 0; dpadHoldDir = 0; editPushDir = 0; editHoldTime = 0;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      },

      isAtTopLevel() {
        return stageMode === 'hub';
      },

      handleAction(action) {
        if (!active) return false;
        if (action === 'a') {
          if (stageMode === 'hub') { setSubStage(hubFocus, true); return true; }
          if (stageMode === 'bazi') {
            if (baziPhase === 'wheel') {
              // Handled via press/release edge in handleButtonEdge (short A = edit, long A = cast!)
              return true;
            }
            selectBaziChartNode(bazi.chartIdx, true);
            return true;
          }
          if (stageMode === 'liuyao') {
            if (liuyaoSub === 'turtle' && turtle.done && turtle.hex) {
              showTransientExplain(`${turtle.hex.name} · ${turtle.hex.verdict}`);
              return true;
            }
            return true;
          }
        } else if (action === 'b') {
          if (stageMode === 'bazi' && baziPhase === 'wheel') {
            if (solarDrum.open) { closeSolarDrum(false); sfx('tick'); return true; }
            if (bazi.editing) {
              bazi.editing = false;
              editPushDir = 0; editHoldTime = 0; dpadHoldDir = 0;
              baziWheelDirty = true;
              sfx('tick');
              return true;
            }
            setSubStage('hub', false);
            return true;
          }
          if (stageMode === 'bazi' && baziPhase === 'chart') { openBaziWheelPhase(); return true; }
          if (stageMode !== 'hub') { setSubStage('hub', false); return true; }
          return false; // Let cat-calendar.js return to Home
        } else if (action === 'x') {
          if (stageMode === 'bazi') {
            if (solarDrum.open) return true;
            bazi.gender = bazi.gender === '乾造' ? '坤造' : '乾造';
            baziWheelDirty = true;
            sfx('tick');
            if (baziPhase === 'chart') {
              renderLiveBaziFold(false);
              selectBaziChartNode(bazi.chartIdx, false);
            }
            return true;
          }
          if (stageMode === 'liuyao') {
            switchLiuyaoSub(liuyaoSub === 'turtle' ? 'shengbei' : 'turtle');
            return true;
          }
        } else if (action === 'y') {
          if (stageMode === 'bazi') {
            closeSolarDrum(false);
            Object.assign(bazi, { year: 1997, month: 5, isLeapMonth: false, day: 27, hour: 0, gender: '乾造' });
            syncSolarFromLunar();
            baziWheelDirty = true;
            sfx('tick');
            if (baziPhase === 'chart') {
              renderLiveBaziFold(false);
              selectBaziChartNode(bazi.chartIdx, false);
            }
            return true;
          }
          if (stageMode === 'liuyao') {
            resetLiuyaoDesk(true);
            return true;
          }
        } else if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
          if (stageMode === 'hub') {
            if (action === 'left') setHubFocus('bazi', false);
            if (action === 'right') setHubFocus('liuyao', false);
            return true;
          }
          if (stageMode === 'bazi' && baziPhase === 'wheel') {
            if (solarDrum.open) {
              // Continuous analog / held D-pad already drives drum in tick(); single tap fallback only when neutral
              if (Math.abs(ls.y) <= 0.36 && dpadHoldDir === 0) {
                if (action === 'up') stepSolarDrum(-1);
                else if (action === 'down') stepSolarDrum(1);
              }
              return true;
            }
            if (bazi.editing) {
              // While editing, Up/Down adjusts -1/+1 (debounced against tick() analog trigger); Left/Right stays locked on field
              if (action === 'up' || action === 'down') {
                const nowMs = performance.now();
                if (nowMs - lastEditStepAt > 110) {
                  lastEditStepAt = nowMs;
                  adjustBazi(action === 'up' ? -1 : 1);
                }
              }
              return true;
            }
            // Browse mode: 2D spatial focus across the 4 corner fields (0=TL年, 1=BL月, 2=TR日, 3=BR時)
            const prevCol = bazi.col;
            if (action === 'left' || action === 'right') {
              bazi.col = bazi.col < 2 ? bazi.col + 2 : bazi.col - 2;
            } else if (action === 'up' || action === 'down') {
              bazi.col = (bazi.col % 2 === 0) ? bazi.col + 1 : bazi.col - 1;
            }
            if (bazi.col !== prevCol) {
              baziWheelDirty = true;
              sfx('tick');
            }
            return true;
          }
          if (stageMode === 'bazi' && baziPhase === 'chart') {
            if (bazi.fold === 1) {
              const row = bazi.chartIdx < 5 ? 0 : 1;
              const col = bazi.chartIdx % 5;
              if (action === 'up' || action === 'down') {
                selectBaziChartNode((1 - row) * 5 + col, true);
              } else if (action === 'left') {
                if (col === 0) {
                  bazi.spread = 1 - bazi.spread;
                  renderLiveBaziFold(false);
                  selectBaziChartNode(row * 5 + 4, true);
                } else selectBaziChartNode(row * 5 + col - 1, true);
              } else if (action === 'right') {
                if (col === 4) {
                  bazi.spread = 1 - bazi.spread;
                  renderLiveBaziFold(false);
                  selectBaziChartNode(row * 5 + 0, true);
                } else selectBaziChartNode(row * 5 + col + 1, true);
              }
            } else {
              const stepY = bazi.fold === 2 ? 4 : 1;
              const delta = action === 'left' ? -1 : action === 'right' ? 1 : action === 'up' ? -stepY : stepY;
              selectBaziChartNode(bazi.chartIdx + delta, true);
            }
            return true;
          }
          if (stageMode === 'liuyao' && liuyaoSub === 'turtle' && !turtle.done && !turtle.casting && turtle.cooldown <= 0) {
            turtle.energy = Math.min(1, turtle.energy + 0.34);
            turtle.x += action === 'left' ? -18 : 18;
            sfx('rattle');
            if (turtle.energy >= 1) spillCoinsFromShell();
            return true;
          }
        } else if (action === 'l1' || action === 'r1') {
          if (stageMode === 'bazi' && baziPhase === 'chart') {
            switchBaziFold(bazi.fold + (action === 'l1' ? -1 : 1));
            return true;
          }
          if (stageMode === 'bazi' && baziPhase === 'wheel' && !bazi.editing && !solarDrum.open) {
            bazi.col = (bazi.col + (action === 'l1' ? 3 : 1)) % 4;
            baziWheelDirty = true;
            sfx('tick');
            return true;
          }
          if (stageMode === 'liuyao' && liuyaoSub === 'turtle' && turtle.done && turtle.hex) {
            const items = [
              `${turtle.hex.name} · ${turtle.hex.verdict}`,
              `${turtle.hex.name}卦辭：${turtle.hex.oracle}`,
              ...turtle.throws.map((t, idx) => `${YAO_POS[idx]}「${t.label}」：${SIX_REL[idx]}，${SIX_SPIRITS[idx]}臨爻。`)
            ];
            turtle.reviewIdx = (turtle.reviewIdx + (action === 'l1' ? items.length - 1 : 1)) % items.length;
            sfx('tick');
            showTransientExplain(items[turtle.reviewIdx]);
            return true;
          }
        }
        return false;
      },

      handleButtonEdge(ev) {
        if (!active || !ev) return;
        if (ev.name === 'Up' || ev.name === 'Down') {
          const dir = ev.name === 'Up' ? -1 : 1;
          if (ev.pressed) {
            dpadHoldDir = dir;
          } else if (dpadHoldDir === dir) {
            dpadHoldDir = 0;
          }
          return;
        }
        if (ev.name === 'A') {
          if (stageMode === 'bazi' && baziPhase === 'wheel') {
            if (ev.pressed) {
              if (performance.now() - baziEnteredAt < 140) return;
              if (solarDrum.open) {
                closeSolarDrum(true);
                baziAConsumed = true;
                return;
              }
              baziAHold = true;
              baziAHoldTime = 0;
              baziAConsumed = false;
            } else {
              const wasHolding = baziAHold;
              const wasConsumed = baziAConsumed;
              baziAHold = false;
              baziAHoldTime = 0;
              baziAConsumed = false;
              if (baziCastCharge > 0) {
                baziCastCharge = 0;
                baziWheelDirty = true;
              }
              if (wasHolding && !wasConsumed && !solarDrum.open) {
                // Short press A: enter edit mode for focused field (or confirm & exit if already editing)
                bazi.editing = !bazi.editing;
                editPushDir = 0;
                editHoldTime = 0;
                baziWheelDirty = true;
                sfx('tick');
              }
            }
            return;
          }
          if (ev.pressed) {
            if (stageMode === 'liuyao' && liuyaoSub === 'turtle' && !turtle.done) {
              aHeld = true;
            } else if (stageMode === 'liuyao' && liuyaoSub === 'shengbei' && !bei.flying) {
              aHeld = true;
              bei.charging = true;
            }
          } else {
            aShakeLocked = false;
            if (aHeld) {
              aHeld = false;
              if (stageMode === 'liuyao' && liuyaoSub === 'shengbei' && bei.charging) {
                flingShengbei(Math.max(0.45, bei.charge), ls.x * 0.55);
              }
            }
          }
        }
      },

      handleAxis(ev) {
        if (!active || !ev) return;
        ls.x = ev.lx || 0;
        ls.y = ev.ly || 0;
        ls.extSpeed = ev.speed || 0;
        if (stageMode === 'hub') {
          if (ls.x < -0.45) setHubFocus('bazi', false);
          else if (ls.x > 0.45) setHubFocus('liuyao', false);
        } else if (stageMode === 'liuyao' && liuyaoSub === 'shengbei' && bei.charging && Math.abs(ls.y) < 0.16 && !aHeld) {
          flingShengbei(Math.max(0.45, bei.charge), bei.angle);
        }
      }
    };
  }

  global.MingpanRituals = initMingpanRituals();
})(window);
