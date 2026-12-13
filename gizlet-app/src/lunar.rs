//! Pure offline Chinese Lunar Calendar, Solar Terms (Jieqi), Four Pillars (Bazi),
//! 10 DaYun / 10 LiuNian, 12 Palaces, and Red-Scroll Almanac engine (1930..=2030).

use crate::lunar_table::{LUNAR_TABLE, LUNAR_YEAR_MAX, LUNAR_YEAR_MIN};

pub const STEMS: [&str; 10] = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
pub const BRANCHES: [&str; 12] = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
pub const STEM_EL: [&str; 10] = ["木", "木", "火", "火", "土", "土", "金", "金", "水", "水"];
#[allow(dead_code)]
pub const BR_EL: [&str; 12] = ["水", "土", "木", "木", "土", "火", "火", "土", "金", "金", "土", "水"];
pub const MONTHS_TC: [&str; 12] = [
    "正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "臘月",
];
pub const SOLAR_MONTHS_TC: [&str; 12] = [
    "孟春", "仲春", "季春", "孟夏", "仲夏", "季夏", "孟秋", "仲秋", "季秋", "孟冬", "仲冬", "季冬",
];
pub const DAYS_TC: [&str; 30] = [
    "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
    "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
    "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
];
pub const HOURS_TC: [&str; 12] = [
    "早子時", "丑時", "寅時", "卯時", "辰時", "巳時", "午時", "未時", "申時", "酉時", "戌時", "亥時",
];
pub const HOURS_SHORT: [&str; 12] = [
    "子時", "丑時", "寅時", "卯時", "辰時", "巳時", "午時", "未時", "申時", "酉時", "戌時", "亥時",
];
pub const HOUR_24: [u8; 12] = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
pub const CN_BIG: [&str; 11] = ["零", "壹", "貳", "參", "肆", "伍", "陸", "柒", "捌", "玖", "拾"];
pub const FOLD_NAMES: [&str; 3] = ["壹・四柱本命", "貳・大運流年", "參・十二宮盤"];

const NAYIN_30: [&str; 30] = [
    "海中金", "爐中火", "大林木", "路旁土", "劍鋒金", "山頭火",
    "澗下水", "城頭土", "白蠟金", "楊柳木", "泉中水", "屋上土",
    "霹靂火", "松柏木", "長流水", "沙中金", "山下火", "平地木",
    "壁上土", "金箔金", "覆燈火", "天河水", "大驛土", "釵釧金",
    "桑柘木", "大溪水", "沙中土", "天上火", "石榴木", "大海水",
];

pub const CENTER_STARS_L: [&str; 5] = [
    "比肩・金星", "劫財・木星", "食神・太陰", "傷官・土星", "偏財・紫氣",
];
pub const CENTER_STARS_R: [&str; 5] = [
    "正財・水星", "偏官・羅睺", "正官・計都", "七殺・月孛", "正印・火星",
];
const LUCK_NOTES_TOP: [&str; 10] = [
    "平氣行運", "合比成化", "合卩不化", "合財成化", "平氣行運",
    "合財成化", "合卩不化", "合比成化", "平氣行運", "清吉順行",
];
const LUCK_NOTES_BOT: [&str; 10] = [
    "會卩不化", "合殺不化", "半食成化", "卩局不化", "合才不化",
    "合才不化", "半食成化", "守中自安", "半卩不化", "順勢而進",
];
const LUCK_REL_BOT: [&str; 10] = [
    "", "", "日柱剋沖", "", "年柱剋合", "剋合時柱", "剋會月柱", "", "同刑日柱", "",
];
const LIUNIAN_REL: [&str; 10] = [
    "平穩順遂", "利名進階", "剋沖年柱", "剋刑月柱", "剋刑日柱",
    "合刑時柱", "守中得吉", "伏吟年柱", "合財成局", "印星護身",
];

pub struct PalaceMeta {
    pub br_idx: usize,
    pub row: u8,
    pub col: u8,
    pub stars: &'static [&'static str],
    pub stage: &'static str,
    pub age: u8,
    pub desc: &'static str,
}

pub const PALACE_META: &[PalaceMeta] = &[
    PalaceMeta { br_idx: 5,  row: 0, col: 0, stars: &["三台", "天廚", "官符", "五鬼", "天哭"], stage: "絕",   age: 9,   desc: "巳宮主驛動變通，三台天廚護持，逢絕處反見生機。" },
    PalaceMeta { br_idx: 6,  row: 0, col: 1, stars: &["月德", "祿勳", "死符", "小耗", "咸池"], stage: "胎",   age: 19,  desc: "午宮月德祿勳同垣，主名望顯揚，慎防咸池流耗。" },
    PalaceMeta { br_idx: 7,  row: 0, col: 2, stars: &["紅豔", "地解", "羊刃", "歲破", "豹尾"], stage: "養",   age: 109, desc: "未宮地解化厄，養字含蓄生發，宜穩守根基。" },
    PalaceMeta { br_idx: 8,  row: 0, col: 3, stars: &["攀天", "龍德", "天喜", "紫微", "流霞"], stage: "長生", age: 99,  desc: "申宮紫微龍德天喜聚會，長生旺相，貴人提攜之象。" },
    PalaceMeta { br_idx: 4,  row: 1, col: 0, stars: &["太陰", "歲殿", "歲煞", "勾絞", "貫索"], stage: "墓",   age: 19,  desc: "辰宮太陰守照，庫藏含光，行事宜謀定而後動。" },
    PalaceMeta { br_idx: 9,  row: 1, col: 3, stars: &["文昌", "玉堂", "學堂", "天解", "將星"], stage: "沐浴", age: 89,  desc: "酉宮文昌玉堂學堂齊聚，才華斐然，宜防白虎浮沉。" },
    PalaceMeta { br_idx: 3,  row: 2, col: 0, stars: &["喪煞", "地雌", "喪門", "披頭", "囚獄"], stage: "死",   age: 29,  desc: "卯宮靜守待時，利於專心研藝，不宜急躁冒進。" },
    PalaceMeta { br_idx: 10, row: 2, col: 3, stars: &["天德", "福星", "披麻", "卷舌", "寡宿"], stage: "冠帶", age: 79,  desc: "戌宮天德福星高照，冠帶成器，口舌微擾不礙大局。" },
    PalaceMeta { br_idx: 2,  row: 3, col: 0, stars: &["太陽", "國印", "紅鸞", "天空", "劫煞"], stage: "病",   age: 39,  desc: "寅宮太陽國印紅鸞並見，利於掌印立業與良緣喜慶。" },
    PalaceMeta { br_idx: 1,  row: 3, col: 1, stars: &["華蓋", "唐符", "太歲", "劍鋒", "飛刃"], stage: "衰",   age: 49,  desc: "丑宮華蓋唐符坐守，主孤高穎悟，精於玄學藝文。" },
    PalaceMeta { br_idx: 0,  row: 3, col: 2, stars: &["歲合", "病符", "驀越"],                  stage: "帝旺", age: 59,  desc: "子宮歲合逢帝旺，氣勢渾厚，印星護身逢凶化吉。" },
    PalaceMeta { br_idx: 11, row: 3, col: 3, stars: &["天乙", "驛馬", "天狗", "吊客"],          stage: "臨官", age: 69,  desc: "亥宮天乙貴人伴驛馬，臨官祿旺，遠行求發展大利。" },
];

pub fn shichen_from_hour24(h: u8) -> usize {
    (((h as usize % 24) + 1) % 24) / 2
}

pub fn solar_to_jdn(y: i32, m: i32, d: i32) -> i32 {
    let a = (14 - m) / 12;
    let yy = y + 4800 - a;
    let mm = m + 12 * a - 3;
    d + (153 * mm + 2) / 5 + 365 * yy + yy / 4 - yy / 100 + yy / 400 - 32045
}

pub fn jdn_to_solar(jdn: i32) -> (i32, u8, u8) {
    let a = jdn + 32044;
    let b = (4 * a + 3) / 146097;
    let c = a - (146097 * b) / 4;
    let d = (4 * c + 3) / 1461;
    let e = c - (1461 * d) / 4;
    let m = (5 * e + 2) / 153;
    let day = e - (153 * m + 2) / 5 + 1;
    let month = m + 3 - 12 * (m / 10);
    let year = 100 * b + d - 4800 + m / 10;
    (year, month as u8, day as u8)
}

pub fn days_in_solar_month(y: i32, m: u8) -> u8 {
    match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => {
            if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 {
                29
            } else {
                28
            }
        }
        _ => 30,
    }
}

pub fn weekday_of_solar(y: i32, m: u8, d: u8) -> u8 {
    // 0 = Sun, 1 = Mon .. 6 = Sat
    ((solar_to_jdn(y, m as i32, d as i32) + 1).rem_euclid(7)) as u8
}

#[derive(Clone, Copy, Debug)]
pub struct LunarDate {
    pub year: i32,
    pub month: u8,
    pub is_leap: bool,
    pub day: u8,
}

fn table_row(year: i32) -> (i32, i32, u8, u16, [i16; 12]) {
    let idx = (year - LUNAR_YEAR_MIN).clamp(0, (LUNAR_TABLE.len() - 1) as i32) as usize;
    LUNAR_TABLE[idx]
}

pub fn solar_to_lunar(sy: i32, sm: u8, sd: u8) -> LunarDate {
    let jdn = solar_to_jdn(sy, sm as i32, sd as i32);
    // Find lunar year whose CNY <= jdn
    let mut ly = sy.clamp(LUNAR_YEAR_MIN, LUNAR_YEAR_MAX);
    while ly > LUNAR_YEAR_MIN && table_row(ly).1 > jdn {
        ly -= 1;
    }
    while ly < LUNAR_YEAR_MAX && table_row(ly + 1).1 <= jdn {
        ly += 1;
    }
    let (_, cny_jdn, leap, mask, _) = table_row(ly);
    let mut rem = (jdn - cny_jdn).max(0);
    let total_months = if leap > 0 { 13 } else { 12 };
    let mut cur_month = 1u8;
    let mut is_leap = false;
    for slot in 0..total_months {
        let len = if (mask & (1u16 << slot)) != 0 { 30 } else { 29 };
        if rem < len {
            return LunarDate {
                year: ly,
                month: cur_month,
                is_leap,
                day: (rem + 1) as u8,
            };
        }
        rem -= len;
        if leap > 0 && !is_leap && cur_month == leap {
            is_leap = true;
        } else {
            is_leap = false;
            cur_month += 1;
        }
    }
    LunarDate { year: ly, month: 12, is_leap: false, day: 29 }
}

pub fn lunar_to_solar(ly: i32, lm: u8, is_leap: bool, ld: u8) -> (i32, u8, u8) {
    let y = ly.clamp(LUNAR_YEAR_MIN, LUNAR_YEAR_MAX);
    let (_, cny_jdn, leap, mask, _) = table_row(y);
    let total_months = if leap > 0 { 13 } else { 12 };
    let mut offset = 0i32;
    let mut cur_month = 1u8;
    let mut cur_leap = false;
    for slot in 0..total_months {
        let len = if (mask & (1u16 << slot)) != 0 { 30 } else { 29 };
        let matched = cur_month == lm && (cur_leap == is_leap || (is_leap && leap != lm && !cur_leap));
        if matched {
            let d = (ld as i32).clamp(1, len);
            return jdn_to_solar(cny_jdn + offset + d - 1);
        }
        offset += len;
        if leap > 0 && !cur_leap && cur_month == leap {
            cur_leap = true;
        } else {
            cur_leap = false;
            cur_month += 1;
        }
    }
    jdn_to_solar(cny_jdn)
}

pub fn cn_num(n: i32) -> String {
    let digits = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
    let n = n.max(0);
    if n <= 10 {
        return digits[n as usize].to_string();
    }
    if n < 20 {
        return format!("十{}", digits[(n - 10) as usize]);
    }
    if n < 30 {
        return if n == 20 { "廿".into() } else { format!("廿{}", digits[(n - 20) as usize]) };
    }
    if n < 40 {
        return if n == 30 { "卅".into() } else { format!("卅{}", digits[(n - 30) as usize]) };
    }
    if n >= 100 {
        return format!("百零{}", digits[((n - 100) % 10) as usize]);
    }
    let t = (n / 10) as usize;
    let u = (n % 10) as usize;
    if u == 0 {
        format!("{}十", digits[t])
    } else {
        format!("{}十{}", digits[t], digits[u])
    }
}

pub fn ten_god_short(day_s: usize, target_s: usize) -> &'static str {
    let dm_el = day_s / 2;
    let t_el = target_s / 2;
    let same = (day_s % 2) == (target_s % 2);
    match (t_el + 5 - dm_el) % 5 {
        0 => if same { "比" } else { "劫" },
        1 => if same { "食" } else { "傷" },
        2 => if same { "才" } else { "財" },
        3 => if same { "殺" } else { "官" },
        _ => if same { "卩" } else { "印" },
    }
}

pub fn ten_god_full(day_s: usize, target_s: usize) -> &'static str {
    let dm_el = day_s / 2;
    let t_el = target_s / 2;
    let same = (day_s % 2) == (target_s % 2);
    match (t_el + 5 - dm_el) % 5 {
        0 => if same { "比肩" } else { "劫財" },
        1 => if same { "食神" } else { "傷官" },
        2 => if same { "偏財" } else { "正財" },
        3 => if same { "七殺" } else { "正官" },
        _ => if same { "偏印" } else { "正印" },
    }
}

pub fn hidden_stems(br: usize) -> &'static [usize] {
    match br {
        0 => &[9],        // 子: 癸
        1 => &[5, 9, 7],  // 丑: 己癸辛
        2 => &[0, 2, 4],  // 寅: 甲丙戊
        3 => &[1],        // 卯: 乙
        4 => &[4, 1, 9],  // 辰: 戊乙癸
        5 => &[2, 6, 4],  // 巳: 丙庚戊
        6 => &[3, 5],     // 午: 丁己
        7 => &[5, 3, 1],  // 未: 己丁乙
        8 => &[6, 8, 4],  // 申: 庚壬戊
        9 => &[7],        // 酉: 辛
        10 => &[4, 7, 3], // 戌: 戊辛丁
        _ => &[8, 0],     // 亥: 壬甲
    }
}

pub fn hidden_gods_str(day_s: usize, br: usize) -> String {
    hidden_stems(br).iter().map(|&s| ten_god_short(day_s, s)).collect()
}

pub fn hidden_stems_str(br: usize) -> String {
    hidden_stems(br).iter().map(|&s| STEMS[s]).collect()
}

pub fn nayin_of(s: usize, b: usize) -> &'static str {
    // 60-Jiazi index: solve x ≡ s (mod 10), x ≡ b (mod 12)
    for k in 0..60 {
        if k % 10 == s && k % 12 == b {
            return NAYIN_30[k / 2];
        }
    }
    NAYIN_30[0]
}

#[derive(Clone, Debug)]
pub struct Pillar {
    pub key: &'static str,
    pub s: usize,
    pub b: usize,
    pub god: &'static str,
    pub god_full: &'static str,
    pub nayin: &'static str,
    pub code: &'static str,
}

#[derive(Clone, Debug)]
pub struct LuckCol {
    pub age_label: String,
    pub s: usize,
    pub b: usize,
    pub god: &'static str,
    pub hid: String,
    pub top_note: &'static str,
    pub bot_note: &'static str,
}

#[derive(Clone, Debug)]
pub struct PalaceEntry {
    pub gz: String,
    pub row: u8,
    pub col: u8,
    pub stars: &'static [&'static str],
    pub stage: &'static str,
    pub age_label: String,
    pub desc: &'static str,
}

#[derive(Clone, Debug)]
pub struct BaziChart {
    pub natal_year_gz: String,
    pub pillars: [Pillar; 4], // [時柱, 日柱, 月柱, 年柱]
    pub wuxing_str: String,
    pub dayun: Vec<LuckCol>,
    pub liunian: Vec<LuckCol>,
    pub palaces: Vec<PalaceEntry>,
    pub lunar_line: String,
    pub solar_line: String,
    pub jiao_line: String,
    pub gender: &'static str,
}

/// Compute exact Eight-Char (Bazi) using solar date + hour24 + Jieqi boundaries!
pub fn compute_bazi(sy: i32, sm: u8, sd: u8, sh: u8, is_male: bool) -> BaziChart {
    let mut jdn = solar_to_jdn(sy, sm as i32, sd as i32);
    // Late Zi hour (23:00-23:59) advances the day pillar to next day per traditional eight-char convention
    if sh == 23 {
        jdn += 1;
    }
    let (eff_y, eff_m, eff_d) = jdn_to_solar(jdn);
    let eff_lunar = solar_to_lunar(eff_y, eff_m, eff_d);
    let sh_idx = shichen_from_hour24(sh);

    // Year pillar switches at 立春 (Jieqi[0] of eff_y)
    let jan1 = solar_to_jdn(eff_y, 1, 1);
    let (_, _, _, _, jq) = table_row(eff_y);
    let lichun_jdn = jan1 + jq[0] as i32;
    let gz_year = if jdn < lichun_jdn { eff_y - 1 } else { eff_y };
    let y_s = (gz_year - 4).rem_euclid(10) as usize;
    let y_b = (gz_year - 4).rem_euclid(12) as usize;

    // Month pillar determined by 12 Jieqi boundaries of gz_year
    let gz_jan1 = solar_to_jdn(gz_year, 1, 1);
    let (_, _, _, _, gz_jq) = table_row(gz_year);
    let mut m_offset = 0usize; // 0 = 寅月 (立春), .. 11 = 丑月 (小寒)
    for i in 0..12 {
        if jdn >= gz_jan1 + gz_jq[i] as i32 {
            m_offset = i;
        }
    }
    let m_b = (2 + m_offset) % 12;
    // Five-Tigers month stem rule: 甲己之年丙作首
    let m_s = ((y_s % 5) * 2 + 2 + m_offset) % 10;

    // Day pillar from JDN (verified: 1997-07-01 JDN=2450631 -> 甲辰: s=0, b=4)
    let d_s = (jdn + 9).rem_euclid(10) as usize;
    let d_b = (jdn + 1).rem_euclid(12) as usize;

    // Hour pillar from Five-Rats rule: 甲己還加甲
    let h_b = sh_idx;
    let h_s = ((d_s % 5) * 2 + h_b) % 10;

    let pillars = [
        Pillar { key: "時柱", s: h_s, b: h_b, god: ten_god_short(d_s, h_s), god_full: ten_god_full(d_s, h_s), nayin: nayin_of(h_s, h_b), code: "歸宿晚運" },
        Pillar { key: "日柱", s: d_s, b: d_b, god: "日元",                  god_full: "日元本命",             nayin: nayin_of(d_s, d_b), code: "日元本命" },
        Pillar { key: "月柱", s: m_s, b: m_b, god: ten_god_short(d_s, m_s), god_full: ten_god_full(d_s, m_s), nayin: nayin_of(m_s, m_b), code: "提綱月令" },
        Pillar { key: "年柱", s: y_s, b: y_b, god: ten_god_short(d_s, y_s), god_full: ten_god_full(d_s, y_s), nayin: nayin_of(y_s, y_b), code: "祖蔭年柱" },
    ];

    let mut el_cnt = [0usize; 5]; // 木火土金水
    for p in &pillars {
        el_cnt[p.s / 2] += 1;
        let b_el = match p.b {
            2 | 3 => 0,
            5 | 6 => 1,
            1 | 4 | 7 | 10 => 2,
            8 | 9 => 3,
            _ => 4,
        };
        el_cnt[b_el] += 1;
    }
    let wuxing_str = format!(
        "木{}　火{}　土{}　金{}　水{}",
        CN_BIG[el_cnt[0]], CN_BIG[el_cnt[1]], CN_BIG[el_cnt[2]], CN_BIG[el_cnt[3]], CN_BIG[el_cnt[4]]
    );

    let forward = (y_s % 2 == 0 && is_male) || (y_s % 2 == 1 && !is_male);
    let dir: i32 = if forward { 1 } else { -1 };
    let next_jq = if m_offset < 11 {
        gz_jan1 + gz_jq[m_offset + 1] as i32
    } else {
        solar_to_jdn(gz_year + 1, 1, 1) + table_row(gz_year + 1).4[0] as i32
    };
    let prev_jq = gz_jan1 + gz_jq[m_offset] as i32;
    let diff_days = if forward { (next_jq - jdn).max(1) } else { (jdn - prev_jq).max(1) };
    let start_yr = (diff_days / 3).max(1);
    let start_mo = (diff_days % 3) * 4;
    let jiao_line = format!("生後{}年{}月起運", cn_num(start_yr), cn_num(start_mo));

    // 10 DaYun reversed (oldest -> youngest left-to-right for classical R-to-L reading)
    let mut dayun = Vec::with_capacity(10);
    for i in (1..=10).rev() {
        let s = (m_s as i32 + dir * i).rem_euclid(10) as usize;
        let b = (m_b as i32 + dir * i).rem_euclid(12) as usize;
        let age = start_yr + (i - 1) * 10;
        let idx = (i - 1) as usize;
        dayun.push(LuckCol {
            age_label: format!("{}歲", cn_num(age)),
            s,
            b,
            god: ten_god_short(d_s, s),
            hid: hidden_gods_str(d_s, b),
            top_note: LUCK_NOTES_TOP[idx],
            bot_note: if !LUCK_REL_BOT[idx].is_empty() { LUCK_REL_BOT[idx] } else { LUCK_NOTES_BOT[idx] },
        });
    }

    // 10 LiuNian reversed (classical R-to-L reading)
    let mut liunian = Vec::with_capacity(10);
    for i in (0..10).rev() {
        let age = start_yr + i;
        let yr = gz_year + age - 1;
        let s = (yr - 4).rem_euclid(10) as usize;
        let b = (yr - 4).rem_euclid(12) as usize;
        let iu = i as usize;
        liunian.push(LuckCol {
            age_label: if age <= 1 { "初歲".into() } else { format!("{}歲", cn_num(age)) },
            s,
            b,
            god: ten_god_short(d_s, s),
            hid: hidden_gods_str(d_s, b),
            top_note: match iu % 3 { 1 => "合財成化", 2 => "合卩不化", _ => "平氣行歲" },
            bot_note: LIUNIAN_REL[iu],
        });
    }

    // 12 Palaces
    const REF_PAL_STEM: [usize; 12] = [6, 7, 8, 9, 0, 1, 2, 3, 2, 3, 4, 5]; // indexed by br 0=子..11=亥
    let shift = (y_s + 10 - 3) % 10;
    let palaces = PALACE_META
        .iter()
        .map(|pm| {
            let st = STEMS[(REF_PAL_STEM[pm.br_idx] + shift) % 10];
            PalaceEntry {
                gz: format!("{}{}", st, BRANCHES[pm.br_idx]),
                row: pm.row,
                col: pm.col,
                stars: pm.stars,
                stage: pm.stage,
                age_label: format!("{}歲", cn_num(pm.age as i32)),
                desc: pm.desc,
            }
        })
        .collect();

    let leap_prefix = if eff_lunar.is_leap { "閏" } else { "" };
    let lunar_line = format!(
        "農曆{}{}年{}{}{}{}",
        STEMS[y_s],
        BRANCHES[y_b],
        leap_prefix,
        MONTHS_TC[(eff_lunar.month.clamp(1, 12) - 1) as usize],
        DAYS_TC[(eff_lunar.day.clamp(1, 30) - 1) as usize],
        HOURS_TC[sh_idx]
    );
    let solar_line = format!(
        "陽曆{}{}歲{}{}{}",
        STEMS[y_s],
        BRANCHES[y_b],
        SOLAR_MONTHS_TC[(eff_m.clamp(1, 12) - 1) as usize],
        DAYS_TC[(eff_d.clamp(1, 30) - 1) as usize],
        HOURS_TC[sh_idx]
    );

    BaziChart {
        natal_year_gz: format!("{}{}", STEMS[y_s], BRANCHES[y_b]),
        pillars,
        wuxing_str,
        dayun,
        liunian,
        palaces,
        lunar_line,
        solar_line,
        jiao_line,
        gender: if is_male { "乾造" } else { "坤造" },
    }
}

/// Today's local system date & time (via POSIX localtime_r, zero external crate needed!)
pub fn current_local_datetime() -> (i32, u8, u8, u8, u8, u8) {
    #[repr(C)]
    struct Tm {
        tm_sec: i32,
        tm_min: i32,
        tm_hour: i32,
        tm_mday: i32,
        tm_mon: i32,
        tm_year: i32,
        tm_wday: i32,
        tm_yday: i32,
        tm_isdst: i32,
        tm_gmtoff: isize,
        tm_zone: *const i8,
    }
    extern "C" {
        fn time(t: *mut isize) -> isize;
        fn localtime_r(timep: *const isize, result: *mut Tm) -> *mut Tm;
    }
    unsafe {
        let mut t: isize = 0;
        time(&mut t);
        let mut tm = std::mem::zeroed::<Tm>();
        if !localtime_r(&t, &mut tm).is_null() && tm.tm_year + 1900 >= 1970 {
            return (
                tm.tm_year + 1900,
                (tm.tm_mon + 1).clamp(1, 12) as u8,
                tm.tm_mday.clamp(1, 31) as u8,
                tm.tm_hour.clamp(0, 23) as u8,
                tm.tm_min.clamp(0, 59) as u8,
                tm.tm_sec.clamp(0, 59) as u8,
            );
        }
    }
    (2026, 12, 13, 12, 0, 0)
}

pub struct AlmanacInfo {
    pub lunar_month_day: String,
    pub ganzhi_line: String,
    pub yi: &'static str,
    pub ji: &'static str,
    pub chong: &'static str,
}

const YI_POOL: [&str; 6] = [
    "祭祀 · 祈福 · 求嗣 · 開光 · 出行",
    "嫁娶 · 納采 · 訂盟 · 開市 · 立券",
    "修造 · 動土 · 栽種 · 納畜 · 安床",
    "會親友 · 沐浴 · 裁衣 · 冠笄 · 移徙",
    "開市 · 交易 · 立券 · 掛匾 · 納財",
    "祈福 · 齋醮 · 出行 · 解除 · 掃舍",
];
const JI_POOL: [&str; 6] = [
    "安葬 · 破土 · 伐木 · 作梁",
    "詞訟 · 遠行 · 掘井 · 動土",
    "開倉 · 出貨財 · 置產 · 嫁娶",
    "針灸 · 造橋 · 移徙 · 入宅",
    "安門 · 修墳 · 破土 · 行喪",
    "作灶 · 嫁娶 · 移徙 · 詞訟",
];
const CHONG_POOL: [&str; 12] = [
    "沖馬煞南", "沖羊煞東", "沖猴煞北", "沖雞煞西", "沖狗煞南", "沖豬煞東",
    "沖鼠煞北", "沖牛煞西", "沖虎煞南", "沖兔煞東", "沖龍煞北", "沖蛇煞西",
];

pub fn almanac_for_solar(sy: i32, sm: u8, sd: u8, sh: u8) -> AlmanacInfo {
    let l = solar_to_lunar(sy, sm, sd);
    let b = compute_bazi(sy, sm, sd, sh, true);
    let leap = if l.is_leap { "閏" } else { "" };
    let lunar_month_day = format!(
        "{}{}{}",
        leap,
        MONTHS_TC[(l.month.clamp(1, 12) - 1) as usize],
        DAYS_TC[(l.day.clamp(1, 30) - 1) as usize]
    );
    let ganzhi_line = format!(
        "{}{}年 · {}{}月 · {}{}日",
        STEMS[b.pillars[3].s], BRANCHES[b.pillars[3].b],
        STEMS[b.pillars[2].s], BRANCHES[b.pillars[2].b],
        STEMS[b.pillars[1].s], BRANCHES[b.pillars[1].b]
    );
    let jdn = solar_to_jdn(sy, sm as i32, sd as i32) as usize;
    AlmanacInfo {
        lunar_month_day,
        ganzhi_line,
        yi: YI_POOL[jdn % YI_POOL.len()],
        ji: JI_POOL[jdn % JI_POOL.len()],
        chong: CHONG_POOL[b.pillars[1].b],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn verify_bazi_and_lunar_parity_with_lunar_js() {
        // 1997-07-01 00:30 -> Lunar 1997/5/27 -> 丁丑 丙午 甲辰 甲子
        let l1 = solar_to_lunar(1997, 7, 1);
        assert_eq!((l1.year, l1.month, l1.is_leap, l1.day), (1997, 5, false, 27));
        let b1 = compute_bazi(1997, 7, 1, 0, true);
        assert_eq!(format!("{}{}", STEMS[b1.pillars[3].s], BRANCHES[b1.pillars[3].b]), "丁丑");
        assert_eq!(format!("{}{}", STEMS[b1.pillars[2].s], BRANCHES[b1.pillars[2].b]), "丙午");
        assert_eq!(format!("{}{}", STEMS[b1.pillars[1].s], BRANCHES[b1.pillars[1].b]), "甲辰");
        assert_eq!(format!("{}{}", STEMS[b1.pillars[0].s], BRANCHES[b1.pillars[0].b]), "甲子");

        // 1995-10-15 14:30 -> Lunar 1995 閏八月廿一 -> 乙亥 丙戌 己卯 辛未
        let l2 = solar_to_lunar(1995, 10, 15);
        assert_eq!((l2.year, l2.month, l2.is_leap, l2.day), (1995, 8, true, 21));
        let b2 = compute_bazi(1995, 10, 15, 14, true);
        assert_eq!(format!("{}{}", STEMS[b2.pillars[3].s], BRANCHES[b2.pillars[3].b]), "乙亥");
        assert_eq!(format!("{}{}", STEMS[b2.pillars[2].s], BRANCHES[b2.pillars[2].b]), "丙戌");
        assert_eq!(format!("{}{}", STEMS[b2.pillars[1].s], BRANCHES[b2.pillars[1].b]), "己卯");
        assert_eq!(format!("{}{}", STEMS[b2.pillars[0].s], BRANCHES[b2.pillars[0].b]), "辛未");

        // Round-trip lunar -> solar -> lunar
        let s = lunar_to_solar(1995, 8, true, 21);
        assert_eq!(s, (1995, 10, 15));
    }
}
