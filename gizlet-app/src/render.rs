//! 60fps raylib renderer for all 5 Cat Calendar (喵曆) scenes, adaptive to any screen size.

use crate::app::{App, HomeProp, LiuyaoSub, Screen, SIX_REL, SIX_SPIRITS, YAO_POS};
use crate::divination_data::{LUNA_DECK, SHENGBEI_OUTCOMES, TAROT_SPREADS};
use crate::lunar::{
    almanac_for_solar, cn_num, current_local_datetime, days_in_solar_month, hidden_gods_str,
    weekday_of_solar, BRANCHES, CENTER_STARS_L, CENTER_STARS_R, DAYS_TC, FOLD_NAMES,
    HOURS_TC, MONTHS_TC, PALACE_META, STEMS, STEM_EL,
};
use raylib_sys as ffi;
use std::collections::BTreeSet;
use std::ffi::CString;
use std::path::{Path, PathBuf};

const VW: f32 = 640.0;
const VH: f32 = 480.0;

pub struct Assets {
    pub font_zh: ffi::Font,
    pub font_en: ffi::Font,
    // Home 2.5D rig
    pub bg_paper: ffi::Texture2D,
    pub table_front: ffi::Texture2D,
    pub tassel_blue: ffi::Texture2D,
    pub tassel_red: ffi::Texture2D,
    pub cat_torso: ffi::Texture2D,
    pub cat_paw_left: ffi::Texture2D,
    pub cat_ear_left: ffi::Texture2D,
    pub cat_ear_right: ffi::Texture2D,
    pub cat_head: ffi::Texture2D,
    pub prop_compass: ffi::Texture2D,
    pub prop_tarot: ffi::Texture2D,
    pub roller_blue: ffi::Texture2D,
    pub roller_red: ffi::Texture2D,
    // Scrolls
    pub scroll_blue_plain: ffi::Texture2D,
    pub scroll_blue_art: ffi::Texture2D,
    pub paw_today_stamp: ffi::Texture2D,
    pub scroll_red_plain: ffi::Texture2D,
    pub scroll_red_art: ffi::Texture2D,
    // Chinese Divination
    pub hub_bg: ffi::Texture2D,
    pub hub_prop_bazi: ffi::Texture2D,
    pub hub_prop_shell: ffi::Texture2D,
    pub xuan_bazi: ffi::Texture2D,
    pub liuyao_desk: ffi::Texture2D,
    pub prop_shell: ffi::Texture2D,
    pub prop_coin: ffi::Texture2D,
    pub prop_bei_red: ffi::Texture2D,
    pub prop_bei_wood: ffi::Texture2D,
    // LUNA Tarot
    pub tarot_desk: ffi::Texture2D,
    pub tarot_paws: ffi::Texture2D,
    pub tarot_back: ffi::Texture2D,
    pub tarot_atlas: ffi::Texture2D,
    pub tarot_bell: ffi::Texture2D,
    pub tarot_hourglass: ffi::Texture2D,
    pub tarot_book: ffi::Texture2D,
}

fn load_tex(root: &Path, rel: &str) -> ffi::Texture2D {
    let p = root.join(rel);
    let c = CString::new(p.to_string_lossy().as_bytes()).unwrap();
    let tex = unsafe { ffi::LoadTexture(c.as_ptr()) };
    if tex.id != 0 {
        unsafe {
            ffi::SetTextureFilter(tex, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32);
        }
    }
    tex
}

fn collect_codepoints() -> Vec<i32> {
    let mut set = BTreeSet::<i32>::new();
    for cp in 0x20..=0x7E {
        set.insert(cp);
    }
    let add_str = |s: &str, set: &mut BTreeSet<i32>| {
        for ch in s.chars() {
            set.insert(ch as i32);
        }
    };
    let static_corpus = concat!(
        "零一二三四五六七八九十廿卅百壹貳參肆伍陸柒捌玖拾",
        "甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥",
        "木火土金水比劫食傷才財殺官卩印正偏七肩神弱",
        "正月二月三月四月五月六月七月八月九月十月冬月臘月閏",
        "孟仲季春夏秋冬早晚時初歲農陽曆乾坤造交脫起運生後年天",
        "四柱八字生辰撥輪干支月份日期出生時辰落印起盤本命提綱月令祖蔭歸宿晚運日元",
        "大運流年十二宮盤前五後五上五下五宮中壽元水星祿神羅睺天馬計都紫氣太陰月孛",
        "絕胎養長生沐浴冠帶臨官帝旺衰病死墓平氣行運合比成化不化合財會殺半食局才守中自安順勢而進清吉順行平穩順遂利名進階剋沖刑伏吟印星護身",
        "海中金爐中火大林木路旁土劍鋒金山頭火澗下水城頭土白蠟金楊柳木泉中水屋上土霹靂火松柏木長流水沙中金山下火平地木壁上土金箔金覆燈火天河水大驛土釵釧金桑柘木大溪水沙中土天上火石榴木大海水",
        "六爻聖杯笑陰一仰一俯神明允准兩面皆平含笑再叩凸暫宜緩行搖動龜殼起初二三四五上少老動靜變象斷卦辭案台已清淨晃左搖桿已成第尚餘",
        "玄武白虎螣蛇勾陳朱雀青龍子孫妻財父母兄弟官鬼世應",
        "公曆選擇年份月份日期時辰",
        "塔羅牌陣現況阻力指引過去現在未來心意阻礙走向正位逆位沙漏倒轉七十八張已重新洗勻切換典籍翻閱解讀",
        "宜忌沖煞東南西北鼠牛虎兔龍蛇馬羊猴雞狗豬祭祀祈福求嗣開光出行嫁娶納采訂盟開市立券修造動土栽種納畜安床會親友沐浴裁衣冠笄移徙交易掛匾納財齋醮解除掃舍安葬破土伐木作梁詞訟遠行掘井開倉出貨財置產針灸造橋入宅安門修墳行喪作灶",
        "儀政秘諭音餘納七四次節氣值神喵曆暦歲",
        "·・，。：；！？「」（）《》○×／—…　ＡＢＸＹＬＲ１２"
    );
    add_str(static_corpus, &mut set);
    for p in PALACE_META {
        add_str(p.stage, &mut set);
        add_str(p.desc, &mut set);
        for st in p.stars {
            add_str(st, &mut set);
        }
    }
    for bits in 0..64u8 {
        let h = crate::divination_data::lookup_hex(bits);
        add_str(h.name, &mut set);
        add_str(h.palace, &mut set);
        add_str(h.oracle, &mut set);
        add_str(h.verdict, &mut set);
    }
    for c in LUNA_DECK {
        add_str(c.num, &mut set);
        add_str(c.name, &mut set);
        add_str(c.elem, &mut set);
        add_str(c.kw, &mut set);
        add_str(c.up, &mut set);
        add_str(c.rev, &mut set);
    }
    for sb in SHENGBEI_OUTCOMES {
        add_str(sb.title, &mut set);
        add_str(sb.sub, &mut set);
        add_str(sb.poem, &mut set);
    }
    set.into_iter().collect()
}

pub fn resolve_asset_root() -> PathBuf {
    if let Ok(dir) = std::env::var("GIZLET_APP_DIR") {
        let p = PathBuf::from(dir).join("assets");
        if p.is_dir() {
            return p;
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(p) = exe.parent().and_then(|d| d.parent()).map(|d| d.join("assets")) {
            if p.is_dir() {
                return p;
            }
        }
    }
    PathBuf::from("assets")
}

impl Assets {
    pub fn load(root: &Path) -> Self {
        let mut cps = collect_codepoints();
        let zh_path = root.join("fonts/huiwen-mincho.ttf");
        let zh_c = CString::new(zh_path.to_string_lossy().as_bytes()).unwrap();
        let font_zh = unsafe {
            let f = ffi::LoadFontEx(zh_c.as_ptr(), 36, cps.as_mut_ptr(), cps.len() as i32);
            if f.texture.id != 0 {
                ffi::SetTextureFilter(f.texture, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32);
                f
            } else {
                ffi::GetFontDefault()
            }
        };

        let en_path = root.join("fonts/grenze-gotisch.ttf");
        let en_c = CString::new(en_path.to_string_lossy().as_bytes()).unwrap();
        let font_en = unsafe {
            let f = ffi::LoadFontEx(en_c.as_ptr(), 36, std::ptr::null_mut(), 95);
            if f.texture.id != 0 {
                ffi::SetTextureFilter(f.texture, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32);
                f
            } else {
                font_zh
            }
        };

        Self {
            font_zh,
            font_en,
            bg_paper: load_tex(root, "images/rig/bg-paper.jpg"),
            table_front: load_tex(root, "images/rig/table-front.png"),
            tassel_blue: load_tex(root, "images/rig/tassel-blue.png"),
            tassel_red: load_tex(root, "images/rig/tassel-red.png"),
            cat_torso: load_tex(root, "images/rig/cat-torso.png"),
            cat_paw_left: load_tex(root, "images/rig/cat-paw-left-rest.png"),
            cat_ear_left: load_tex(root, "images/rig/cat-ear-left.png"),
            cat_ear_right: load_tex(root, "images/rig/cat-ear-right.png"),
            cat_head: load_tex(root, "images/rig/cat-head.png"),
            prop_compass: load_tex(root, "images/rig/prop-compass.png"),
            prop_tarot: load_tex(root, "images/rig/prop-tarot.png"),
            roller_blue: load_tex(root, "images/rig/roller-blue.png"),
            roller_red: load_tex(root, "images/rig/roller-red.png"),
            scroll_blue_plain: load_tex(root, "images/scroll-blue-plain.jpg"),
            scroll_blue_art: load_tex(root, "images/scroll-blue-constellations.jpg"),
            paw_today_stamp: load_tex(root, "images/paw-today-stamp.png"),
            scroll_red_plain: load_tex(root, "images/scroll-red-plain.jpg"),
            scroll_red_art: load_tex(root, "images/scroll-red-pearblossom.jpg"),
            hub_bg: load_tex(root, "images/mingpan/scene-divination-hub.jpg"),
            hub_prop_bazi: load_tex(root, "images/mingpan/hub-prop-bazi.png"),
            hub_prop_shell: load_tex(root, "images/mingpan/hub-prop-shell.png"),
            xuan_bazi: load_tex(root, "images/mingpan/xuan-paper-bazi.jpg"),
            liuyao_desk: load_tex(root, "images/mingpan/liuyao-desk.jpg"),
            prop_shell: load_tex(root, "images/mingpan/prop-shell.png"),
            prop_coin: load_tex(root, "images/mingpan/prop-coin.png"),
            prop_bei_red: load_tex(root, "images/mingpan/prop-bei-red.png"),
            prop_bei_wood: load_tex(root, "images/mingpan/prop-bei-wood.png"),
            tarot_desk: load_tex(root, "images/tarot/tarot-desk-clean.jpg"),
            tarot_paws: load_tex(root, "images/tarot/tarot-paws-top.png"),
            tarot_back: load_tex(root, "images/tarot/tarot-card-back.png"),
            tarot_atlas: load_tex(root, "images/tarot/luna-deck-atlas.jpg"),
            tarot_bell: load_tex(root, "images/tarot/tarot-prop-bell.png"),
            tarot_hourglass: load_tex(root, "images/tarot/tarot-prop-hourglass.png"),
            tarot_book: load_tex(root, "images/tarot/tarot-prop-book.png"),
        }
    }
}

fn col(r: u8, g: u8, b: u8, a: u8) -> ffi::Color {
    ffi::Color { r, g, b, a }
}

fn col_a(r: u8, g: u8, b: u8, alpha: f32) -> ffi::Color {
    col(r, g, b, (alpha.clamp(0.0, 1.0) * 255.0) as u8)
}

fn draw_tex_fit(tex: ffi::Texture2D, x: f32, y: f32, w: f32, h: f32, tint: ffi::Color) {
    if tex.id == 0 {
        return;
    }
    let src = ffi::Rectangle { x: 0.0, y: 0.0, width: tex.width as f32, height: tex.height as f32 };
    let dst = ffi::Rectangle { x, y, width: w, height: h };
    unsafe {
        ffi::DrawTexturePro(tex, src, dst, ffi::Vector2 { x: 0.0, y: 0.0 }, 0.0, tint);
    }
}

fn draw_tex_centered(tex: ffi::Texture2D, cx: f32, cy: f32, w: f32, h: f32, rot_deg: f32, tint: ffi::Color) {
    if tex.id == 0 {
        return;
    }
    let src = ffi::Rectangle { x: 0.0, y: 0.0, width: tex.width as f32, height: tex.height as f32 };
    let dst = ffi::Rectangle { x: cx, y: cy, width: w, height: h };
    unsafe {
        ffi::DrawTexturePro(tex, src, dst, ffi::Vector2 { x: w * 0.5, y: h * 0.5 }, rot_deg, tint);
    }
}

/// Draw true-silhouette warm golden halo behind a transparent RGBA cutout (NO outline ring!)
fn draw_silhouette_halo(tex: ffi::Texture2D, x: f32, y: f32, w: f32, h: f32, intensity: f32, breath: f32) {
    if tex.id == 0 || intensity <= 0.01 {
        return;
    }
    let a = (intensity * breath).clamp(0.0, 1.0);
    // Outer soft amber-gold halo
    let outer_col = col_a(238, 192, 96, 0.14 * a);
    for i in 0..8 {
        let ang = (i as f32) * std::f32::consts::TAU / 8.0;
        draw_tex_fit(tex, x + ang.cos() * 8.0, y + ang.sin() * 8.0, w, h, outer_col);
    }
    // Mid warm golden silhouette halo
    let mid_col = col_a(255, 228, 152, 0.24 * a);
    for i in 0..8 {
        let ang = (i as f32) * std::f32::consts::TAU / 8.0 + 0.39;
        draw_tex_fit(tex, x + ang.cos() * 3.8, y + ang.sin() * 3.8, w, h, mid_col);
    }
    // Crisp illuminated prop overlay
    draw_tex_fit(tex, x, y, w, h, col_a(255, 248, 232, a));
}

fn measure_text(font: ffi::Font, text: &str, size: f32, spacing: f32) -> (f32, f32) {
    let Ok(c) = CString::new(text) else { return (0.0, size) };
    let v = unsafe { ffi::MeasureTextEx(font, c.as_ptr(), size, spacing) };
    (v.x, v.y)
}

fn draw_text(font: ffi::Font, text: &str, x: f32, y: f32, size: f32, spacing: f32, color: ffi::Color) {
    let Ok(c) = CString::new(text) else { return };
    unsafe {
        ffi::DrawTextEx(font, c.as_ptr(), ffi::Vector2 { x, y }, size, spacing, color);
    }
}

fn draw_text_center(font: ffi::Font, text: &str, cx: f32, y: f32, size: f32, spacing: f32, color: ffi::Color) {
    let (tw, _) = measure_text(font, text, size, spacing);
    draw_text(font, text, cx - tw * 0.5, y, size, spacing, color);
}

fn draw_text_wrapped(
    font: ffi::Font,
    text: &str,
    x: f32,
    y: f32,
    max_w: f32,
    size: f32,
    spacing: f32,
    line_h: f32,
    color: ffi::Color,
) -> f32 {
    let mut line = String::new();
    let mut cy = y;
    for ch in text.chars() {
        if ch == '\n' {
            draw_text(font, &line, x, cy, size, spacing, color);
            line.clear();
            cy += line_h;
            continue;
        }
        let mut test = line.clone();
        test.push(ch);
        let (w, _) = measure_text(font, &test, size, spacing);
        if w > max_w && !line.is_empty() {
            draw_text(font, &line, x, cy, size, spacing, color);
            line.clear();
            line.push(ch);
            cy += line_h;
        } else {
            line.push(ch);
        }
    }
    if !line.is_empty() {
        draw_text(font, &line, x, cy, size, spacing, color);
        cy += line_h;
    }
    cy
}

/// Draw vertical column of CJK characters top-to-bottom
fn draw_text_vertical(font: ffi::Font, text: &str, cx: f32, y: f32, size: f32, step_y: f32, color: ffi::Color) {
    let mut cy = y;
    let mut buf = [0u8; 4];
    for ch in text.chars() {
        let s = ch.encode_utf8(&mut buf);
        draw_text_center(font, s, cx, cy, size, 0.0, color);
        cy += step_y;
    }
}

// ── Deterministic Woodblock / Letterpress Mottled Ink Primitives ──
fn hash01(n: f32) -> f32 {
    let x = (n * 127.1 + 311.7).sin() * 43758.5453;
    x - x.floor()
}

fn smooth_noise(t: f32, seed: f32) -> f32 {
    let i = t.floor();
    let f = t - i;
    let u = f * f * (3.0 - 2.0 * f);
    hash01(i + seed * 97.3) * (1.0 - u) + hash01(i + 1.0 + seed * 97.3) * u
}

fn draw_woodblock_line(x1: f32, y1: f32, x2: f32, y2: f32, base_w: f32, alpha: f32, seed: f32) {
    let dx = x2 - x1;
    let dy = y2 - y1;
    let len = dx.hypot(dy);
    if len < 1.0 || alpha <= 0.01 {
        return;
    }
    let nx = -dy / len;
    let ny = dx / len;
    let segs = ((len / 4.2).ceil() as i32).max(3);
    let mut px0 = x1;
    let mut py0 = y1;
    for i in 1..=segs {
        let fi = i as f32;
        let t = fi / segs as f32;
        let wob = (smooth_noise(fi * 0.36, seed) - 0.5) * 0.85 + (hash01(fi * 2.3 + seed * 59.0) - 0.5) * 0.32;
        let px1 = x1 + dx * t + nx * wob;
        let py1 = y1 + dy * t + ny * wob;
        let press = 0.72 + smooth_noise(fi * 0.44, seed + 17.0) * 0.50;
        let ink_var = 0.72 + hash01(fi * 3.7 + seed * 83.0) * 0.32;
        if hash01(fi * 5.3 + seed * 131.0) >= 0.055 {
            let p0 = ffi::Vector2 { x: px0, y: py0 };
            let p1 = ffi::Vector2 { x: px1, y: py1 };
            unsafe {
                // Faint ink bleed halo
                ffi::DrawLineEx(p0, p1, base_w + 1.1, col_a(18, 15, 12, alpha * 0.14));
                // Main mottled letterpress ink segment
                ffi::DrawLineEx(p0, p1, (base_w * press).max(0.65), col_a(18, 15, 12, alpha * ink_var));
            }
        }
        px0 = px1;
        py0 = py1;
    }
}

fn draw_woodblock_rect(x: f32, y: f32, w: f32, h: f32, base_w: f32, alpha: f32, seed: f32) {
    let ov = 0.5;
    draw_woodblock_line(x - ov, y, x + w + ov, y, base_w, alpha, seed + 1.0);
    draw_woodblock_line(x + w, y - ov, x + w, y + h + ov, base_w, alpha, seed + 2.0);
    draw_woodblock_line(x + w + ov, y + h, x - ov, y + h, base_w, alpha, seed + 3.0);
    draw_woodblock_line(x, y + h + ov, x, y - ov, base_w, alpha, seed + 4.0);
}

fn draw_woodblock_circle(cx: f32, cy: f32, r: f32, base_w: f32, alpha: f32, seed: f32) {
    if alpha <= 0.01 {
        return;
    }
    let segs = ((std::f32::consts::TAU * r / 3.8).round() as usize).max(40);
    let mut prev = ffi::Vector2 { x: 0.0, y: 0.0 };
    for i in 0..=segs {
        let a = (i as f32 / segs as f32) * std::f32::consts::TAU;
        let drift = (a * 3.0 + seed).sin() * 0.36
            + (a * 7.0 - seed * 1.7).cos() * 0.22
            + (a * 13.0 + seed * 2.3).sin() * 0.14
            + (hash01((i % segs) as f32 * 2.1 + seed * 67.0) - 0.5) * 0.32;
        let rr = r + drift;
        let cur = ffi::Vector2 { x: cx + a.cos() * rr, y: cy + a.sin() * rr };
        if i > 0 && hash01(i as f32 * 6.1 + seed * 149.0) >= 0.048 {
            let press = 0.72 + (0.5 + 0.5 * (a * 5.0 + seed * 1.9).sin()) * 0.44;
            let ink_var = 0.72 + hash01(i as f32 * 4.7 + seed * 91.0) * 0.32;
            unsafe {
                ffi::DrawLineEx(prev, cur, base_w + 1.1, col_a(18, 15, 12, alpha * 0.13));
                ffi::DrawLineEx(prev, cur, (base_w * press).max(0.65), col_a(18, 15, 12, alpha * ink_var));
            }
        }
        prev = cur;
    }
}

pub fn draw_app(app: &App, a: &Assets) {
    let sw = unsafe { ffi::GetScreenWidth() } as f32;
    let sh = unsafe { ffi::GetScreenHeight() } as f32;
    let scale = (sw / VW).min(sh / VH);
    let ox = (sw - VW * scale) * 0.5;
    let oy = (sh - VH * scale) * 0.5;

    let cam = ffi::Camera2D {
        offset: ffi::Vector2 { x: ox, y: oy },
        target: ffi::Vector2 { x: 0.0, y: 0.0 },
        rotation: 0.0,
        zoom: scale,
    };

    unsafe {
        ffi::BeginDrawing();
        ffi::ClearBackground(col(16, 18, 20, 255));
        ffi::BeginMode2D(cam);
    }

    match app.screen {
        Screen::Home => draw_home(app, a),
        Screen::BlueScroll => draw_blue_scroll(app, a),
        Screen::RedScroll => draw_red_scroll(app, a),
        Screen::Hub => draw_hub(app, a),
        Screen::BaziWheel => draw_bazi_wheel(app, a),
        Screen::BaziChart => draw_bazi_chart(app, a),
        Screen::Liuyao => draw_liuyao(app, a),
        Screen::Tarot => draw_tarot(app, a),
    }

    // Smooth camera zoom crane overlay during transitions
    if let Some(target) = app.crane_target {
        let u = app.crane_t.clamp(0.0, 1.0);
        let ease = if u < 0.5 { 2.0 * u * u } else { 1.0 - (-2.0 * u + 2.0).powi(2) * 0.5 };
        let dst_tex = match target {
            Screen::Hub => a.hub_bg,
            Screen::Tarot => a.tarot_desk,
            _ => a.bg_paper,
        };
        draw_tex_fit(dst_tex, 0.0, 0.0, VW, VH, col_a(255, 255, 255, ease));
    }

    // Transient bottom explain bar (auto-fades out smoothly in final 0.85s)
    if app.explain_timer > 0.0 && !app.explain_msg.is_empty() {
        let alpha = (app.explain_timer / 0.85).min(1.0);
        unsafe {
            ffi::DrawRectangle(16, 446, 608, 28, col_a(14, 24, 28, 0.88 * alpha));
        }
        draw_text_center(
            a.font_zh,
            &app.explain_msg,
            320.0,
            453.0,
            14.0,
            0.6,
            col_a(243, 230, 202, alpha),
        );
    }

    unsafe {
        ffi::EndMode2D();
        ffi::EndDrawing();
    }
}

fn draw_home(app: &App, a: &Assets) {
    let t = app.time;
    let breath = (t * 1.9).sin();
    let sway = (t * 1.35).sin() * 2.4;

    draw_tex_fit(a.bg_paper, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    // Left blue & right red hanging scroll tassels
    draw_tex_centered(a.tassel_blue, 74.0, 155.0, 96.0, 276.0, sway, col(255, 255, 255, 255));
    draw_tex_centered(a.tassel_red, 566.0, 155.0, 96.0, 276.0, -sway * 0.9, col(255, 255, 255, 255));

    // Orange cat torso + ears + breathing head
    draw_tex_fit(a.cat_torso, 118.0, 146.0 + breath * 1.5, 404.0, 286.0, col(255, 255, 255, 255));
    let ear_tw = if (t % 4.6) < 0.18 { ((t % 4.6) * 18.0).sin() * 6.0 } else { 0.0 };
    draw_tex_centered(a.cat_ear_left, 245.0, 118.0 + breath * 2.0, 94.0, 94.0, -ear_tw, col(255, 255, 255, 255));
    draw_tex_centered(a.cat_ear_right, 395.0, 118.0 + breath * 2.0, 94.0, 94.0, ear_tw * 0.6, col(255, 255, 255, 255));
    draw_tex_centered(a.cat_head, 320.0, 168.0 + breath * 2.2, 232.0, 200.0, (t * 0.7).sin() * 1.1, col(255, 255, 255, 255));

    // Table front + resting paws
    draw_tex_fit(a.table_front, 0.0, 316.0, VW, 164.0, col(255, 255, 255, 255));
    draw_tex_fit(a.cat_paw_left, 174.0, 328.0, 118.0, 108.0, col(255, 255, 255, 255));

    // Active desk prop with smooth slide/fade switch
    let u = app.prop_switch_t;
    let slide_y = (1.0 - u) * 32.0;
    let prop_tex = match app.home_prop {
        HomeProp::Divination => a.prop_compass,
        HomeProp::Tarot => a.prop_tarot,
    };
    draw_tex_centered(
        prop_tex,
        320.0,
        398.0 + slide_y,
        196.0,
        164.0,
        0.0,
        col_a(255, 255, 255, u.clamp(0.15, 1.0)),
    );
}

fn draw_blue_scroll(app: &App, a: &Assets) {
    let open = app.scroll_open_t;
    let ink = app.scroll_ink_t;
    let h = VH * open;
    draw_tex_fit(a.bg_paper, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    unsafe {
        ffi::BeginScissorMode(0, 0, ffi::GetScreenWidth(), (ffi::GetScreenHeight() as f32 * open) as i32);
    }
    draw_tex_fit(a.scroll_blue_plain, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    draw_tex_fit(a.scroll_blue_art, 0.0, 0.0, VW, VH, col_a(255, 255, 255, ink));

    if ink > 0.05 {
        let (y, m, d, hr, min, sec) = current_local_datetime();
        const MON_EN: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        let silver = col_a(228, 236, 248, ink);
        let title = format!("{y} · {}", MON_EN[(m.clamp(1, 12) - 1) as usize]);
        draw_text_center(a.font_en, &title, 206.0, 46.0, 28.0, 1.5, silver);

        // 7-column Gregorian month grid
        let wdays = ["S", "M", "T", "W", "T", "F", "S"];
        let gx0 = 56.0;
        let gy0 = 122.0;
        let cw = 44.0;
        let ch = 46.0;
        for (i, wd) in wdays.iter().enumerate() {
            draw_text_center(a.font_en, wd, gx0 + i as f32 * cw + 20.0, gy0, 18.0, 1.0, col_a(186, 204, 228, ink));
        }
        let first_wd = weekday_of_solar(y, m, 1) as usize;
        let max_d = days_in_solar_month(y, m) as usize;
        for day in 1..=max_d {
            let slot = first_wd + day - 1;
            let r = slot / 7;
            let c = slot % 7;
            let cx = gx0 + c as f32 * cw + 20.0;
            let cy = gy0 + 34.0 + r as f32 * ch;
            if day as u8 == d {
                draw_tex_centered(a.paw_today_stamp, cx, cy + 10.0, 48.0, 48.0, -20.0, col_a(245, 232, 208, ink * 0.92));
                draw_text_center(a.font_en, &day.to_string(), cx, cy + 1.0, 20.0, 0.5, col_a(28, 42, 68, ink));
            } else {
                draw_text_center(a.font_en, &day.to_string(), cx, cy + 1.0, 20.0, 0.5, silver);
            }
        }

        // Right-side live astrolabe clock hands
        let cx = 486.0;
        let cy = 248.0;
        unsafe {
            ffi::DrawCircleLines(cx as i32, cy as i32, 96.0, col_a(210, 224, 244, ink * 0.75));
            ffi::DrawCircleLines(cx as i32, cy as i32, 74.0, col_a(210, 224, 244, ink * 0.45));
        }
        let h_ang = ((hr % 12) as f32 + min as f32 / 60.0) * 30.0_f32.to_radians() - std::f32::consts::FRAC_PI_2;
        let m_ang = (min as f32 + sec as f32 / 60.0) * 6.0_f32.to_radians() - std::f32::consts::FRAC_PI_2;
        let s_ang = (sec as f32) * 6.0_f32.to_radians() - std::f32::consts::FRAC_PI_2;
        let c_pt = ffi::Vector2 { x: cx, y: cy };
        unsafe {
            ffi::DrawLineEx(c_pt, ffi::Vector2 { x: cx + h_ang.cos() * 48.0, y: cy + h_ang.sin() * 48.0 }, 3.8, silver);
            ffi::DrawLineEx(c_pt, ffi::Vector2 { x: cx + m_ang.cos() * 72.0, y: cy + m_ang.sin() * 72.0 }, 2.6, silver);
            ffi::DrawLineEx(c_pt, ffi::Vector2 { x: cx + s_ang.cos() * 82.0, y: cy + s_ang.sin() * 82.0 }, 1.4, col_a(246, 214, 134, ink));
            ffi::DrawCircle(cx as i32, cy as i32, 4.5, silver);
        }
        draw_text_center(a.font_en, &format!("{hr:02}:{min:02}:{sec:02}"), cx, 368.0, 22.0, 1.5, silver);
    }

    unsafe { ffi::EndScissorMode(); }
    if open < 0.99 {
        draw_tex_fit(a.roller_blue, 0.0, (h - 28.0).max(0.0), VW, 38.0, col(255, 255, 255, 255));
    }
}

fn draw_red_scroll(app: &App, a: &Assets) {
    let open = app.scroll_open_t;
    let ink = app.scroll_ink_t;
    let h = VH * open;
    draw_tex_fit(a.bg_paper, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    unsafe {
        ffi::BeginScissorMode(0, 0, ffi::GetScreenWidth(), (ffi::GetScreenHeight() as f32 * open) as i32);
    }
    draw_tex_fit(a.scroll_red_plain, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    draw_tex_fit(a.scroll_red_art, 0.0, 0.0, VW, VH, col_a(255, 255, 255, ink));

    if ink > 0.05 {
        let (y, m, d, hr, _, _) = current_local_datetime();
        let alm = almanac_for_solar(y, m, d, hr);
        let gold = col_a(244, 214, 146, ink);
        let gold_soft = col_a(234, 198, 126, ink * 0.9);
        unsafe {
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 24.0, y: 20.0, width: 592.0, height: 440.0 }, 2.0, col_a(236, 198, 124, ink * 0.65));
        }
        draw_text_center(a.font_zh, &format!("公曆 {y} 年 {m} 月 {d} 日"), 320.0, 44.0, 20.0, 1.8, gold_soft);
        draw_text_center(a.font_zh, &alm.lunar_month_day, 320.0, 92.0, 56.0, 6.0, gold);
        draw_text_center(a.font_zh, &alm.ganzhi_line, 320.0, 174.0, 22.0, 2.0, gold);
        draw_text_center(a.font_zh, alm.chong, 320.0, 212.0, 18.0, 2.0, gold_soft);
        draw_text(a.font_zh, &format!("宜　{}", alm.yi), 78.0, 276.0, 22.0, 1.2, gold);
        draw_text(a.font_zh, &format!("忌　{}", alm.ji), 78.0, 326.0, 22.0, 1.2, gold_soft);
    }

    unsafe { ffi::EndScissorMode(); }
    if open < 0.99 {
        draw_tex_fit(a.roller_red, 0.0, (h - 28.0).max(0.0), VW, 38.0, col(255, 255, 255, 255));
    }
}

fn draw_hub(app: &App, a: &Assets) {
    draw_tex_fit(a.hub_bg, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    let breath = 0.88 + 0.12 * (app.time * 2.24).sin();

    // Left: Paper+Brush true-silhouette warm golden halo + label "四柱八字"
    draw_silhouette_halo(a.hub_prop_bazi, 16.0, 112.0, 224.0, 320.0, app.hub_bazi_halo, breath);
    if app.hub_bazi_halo > 0.02 {
        let ty = 414.0 + (1.0 - app.hub_bazi_halo) * 4.0;
        draw_text_center(a.font_zh, "四柱八字", 128.0, ty + 1.5, 19.0, 2.5, col_a(5, 16, 20, 0.9 * app.hub_bazi_halo));
        draw_text_center(a.font_zh, "四柱八字", 128.0, ty, 19.0, 2.5, col_a(246, 231, 196, app.hub_bazi_halo));
    }

    // Right: Bronze Shell + Coins + Shengbei true-silhouette halo + label "六爻 · 聖杯"
    draw_silhouette_halo(a.hub_prop_shell, 352.0, 112.0, 256.0, 320.0, app.hub_shell_halo, breath);
    if app.hub_shell_halo > 0.02 {
        let ty = 414.0 + (1.0 - app.hub_shell_halo) * 4.0;
        draw_text_center(a.font_zh, "六爻 · 聖杯", 480.0, ty + 1.5, 19.0, 2.5, col_a(5, 16, 20, 0.9 * app.hub_shell_halo));
        draw_text_center(a.font_zh, "六爻 · 聖杯", 480.0, ty, 19.0, 2.5, col_a(246, 231, 196, app.hub_shell_halo));
    }
}

fn draw_bazi_wheel(app: &App, a: &Assets) {
    draw_tex_fit(a.hub_bg, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    let u = app.bazi_unroll_t;
    let sw = unsafe { ffi::GetScreenWidth() } as f32;
    let sh = unsafe { ffi::GetScreenHeight() } as f32;
    if u < 0.999 {
        unsafe { ffi::BeginScissorMode(0, 0, (sw * u) as i32, sh as i32); }
    }

    draw_tex_fit(a.xuan_bazi, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));

    let drum_a = app.solar_drum.alpha;
    let bg_alpha = 1.0 - drum_a * 0.76; // smoothly fades background when Solar drum opens
    let cx = 320.0;
    let cy = 228.0;
    let data = &app.bazi_cached;

    // Double woodblock mottled border (clears bottom safe zone y <= 440)
    draw_woodblock_rect(18.0, 12.0, 604.0, 428.0, 2.2, 0.84 * bg_alpha, 11.0);
    draw_woodblock_rect(24.0, 18.0, 592.0, 416.0, 1.0, 0.74 * bg_alpha, 23.0);

    // Concentric mottled woodblock rings
    let rings = [(122.0, 0usize, 31.0), (94.0, 1, 47.0), (67.0, 2, 61.0), (41.0, 3, 79.0)];
    for (r, idx, seed) in rings {
        let act = app.bazi_col == idx;
        draw_woodblock_circle(cx, cy, r, if act { 2.6 } else { 1.15 }, (if act { 0.92 } else { 0.46 }) * bg_alpha, seed);
        if act {
            draw_woodblock_circle(cx, cy, r - 3.2, 0.9, 0.36 * bg_alpha, seed + 5.0);
        }
    }

    // 12 Earthly Branch radial ticks & calligraphy
    for i in 0..12 {
        let ang = -std::f32::consts::FRAC_PI_2 + i as f32 * (std::f32::consts::TAU / 12.0);
        draw_woodblock_line(
            cx + ang.cos() * 122.0, cy + ang.sin() * 122.0,
            cx + ang.cos() * 130.0, cy + ang.sin() * 130.0,
            1.45, 0.72 * bg_alpha, 100.0 + i as f32,
        );
        draw_text_center(
            a.font_zh,
            BRANCHES[i],
            cx + ang.cos() * 143.0,
            cy + ang.sin() * 143.0 - 8.0,
            16.0,
            0.0,
            col_a(22, 18, 14, bg_alpha),
        );
    }

    // 4 Corner boxes (NO up/down arrows, NO key-hint text!)
    let month_val = format!(
        "{}{}",
        if app.bazi_is_leap { "閏" } else { "" },
        MONTHS_TC[(app.bazi_month.clamp(1, 12) - 1) as usize]
    );
    let year_val = format!("{}年", data.natal_year_gz);
    let cols = [
        ("生年干支", year_val.as_str(), 94.0, 174.0, 201.0),
        ("農曆月份", month_val.as_str(), 94.0, 270.0, 211.0),
        ("農曆日期", DAYS_TC[(app.bazi_day.clamp(1, 30) - 1) as usize], 546.0, 174.0, 223.0),
        ("出生時辰", HOURS_TC[app.bazi_hour % 12], 546.0, 270.0, 233.0),
    ];
    for (idx, &(lbl, val, x, y, seed)) in cols.iter().enumerate() {
        let act = app.bazi_col == idx;
        let editing_this = act && app.bazi_editing;
        let dim = app.bazi_editing && !act;
        let box_a = bg_alpha * if dim { 0.42 } else { 1.0 };
        if act {
            unsafe {
                ffi::DrawRectangle(
                    (x - 60.0) as i32,
                    (y - 34.0) as i32,
                    120,
                    68,
                    col_a(20, 17, 14, (if editing_this { 0.145 } else { 0.085 }) * bg_alpha),
                );
            }
        }
        draw_woodblock_rect(
            x - 60.0, y - 34.0, 120.0, 68.0,
            if editing_this { 2.8 } else if act { 2.2 } else { 1.15 },
            (if editing_this { 0.96 } else if act { 0.88 } else { 0.48 }) * box_a,
            seed,
        );
        if act {
            draw_woodblock_rect(
                x - 56.5, y - 30.5, 113.0, 61.0,
                if editing_this { 1.15 } else { 0.75 },
                (if editing_this { 0.62 } else { 0.34 }) * bg_alpha,
                seed + 7.0,
            );
        }
        draw_text_center(a.font_zh, lbl, x, y - 22.0, 15.0, 0.6, col_a(43, 36, 29, box_a));
        draw_text_center(a.font_zh, val, x, y + 3.0, 22.0, 1.0, col_a(17, 14, 11, box_a));
    }

    // Center seal ("落 印 / 起 盤", NO key hint! Charges smoothly on long-press A)
    let charge = app.bazi_cast_charge;
    unsafe {
        ffi::DrawCircle(cx as i32, cy as i32, 38.0, col_a(20, 17, 14, (0.09 + charge * 0.16) * bg_alpha));
    }
    draw_woodblock_circle(cx, cy, 38.0, 2.0 + charge * 1.1, (0.88 + charge * 0.12) * bg_alpha, 307.0);
    if charge > 0.02 {
        draw_woodblock_circle(cx, cy, 38.0 + charge * 12.0, 1.4, 0.55 * (1.0 - charge * 0.4) * bg_alpha, 319.0);
        unsafe {
            ffi::DrawRing(
                ffi::Vector2 { x: cx, y: cy },
                36.5,
                39.8,
                -90.0,
                -90.0 + charge * 360.0,
                40,
                col_a(18, 14, 10, 0.92 * bg_alpha),
            );
        }
    }
    draw_text_center(a.font_zh, "落 印", cx, cy - 20.0, 18.0, 1.0, col_a(17, 14, 11, bg_alpha));
    draw_text_center(a.font_zh, "起 盤", cx, cy + 3.0, 16.0, 1.0, col_a(17, 14, 11, bg_alpha));

    // Title, subtitle, and bottom 4-pillar summary (NO key-hint text!)
    draw_text_center(a.font_zh, "四 柱 八 字 · 生 辰 撥 輪", cx, 26.0, 24.0, 1.5, col_a(18, 15, 12, bg_alpha));
    draw_text_center(a.font_zh, &format!("{} · {}", data.lunar_line, data.gender), cx, 54.0, 16.0, 0.8, col_a(43, 36, 29, bg_alpha));
    let p_line = format!(
        "年柱{}{} · 月柱{}{} · 日柱{}{} · 時柱{}{} · {}",
        STEMS[data.pillars[3].s], BRANCHES[data.pillars[3].b],
        STEMS[data.pillars[2].s], BRANCHES[data.pillars[2].b],
        STEMS[data.pillars[1].s], BRANCHES[data.pillars[1].b],
        STEMS[data.pillars[0].s], BRANCHES[data.pillars[0].b],
        data.gender
    );
    draw_text_center(a.font_zh, &p_line, cx, 398.0, 16.5, 0.6, col_a(21, 18, 15, bg_alpha));

    // Floating Solar Roller Drum (smooth background paper-veil soften + cylindrical drum, NO dwell progress bar!)
    if drum_a > 0.01 {
        draw_tex_fit(a.xuan_bazi, 0.0, 0.0, VW, VH, col_a(255, 255, 255, drum_a * 0.72));
        const DRUM_TITLES: [&str; 4] = ["公 曆 年 份", "公 曆 月 份", "公 曆 日 期", "公 曆 時 辰"];
        draw_text_center(a.font_zh, DRUM_TITLES[app.solar_drum.col % 4], 320.0, 96.0, 20.0, 4.0, col_a(26, 21, 16, drum_a));

        // Center selection horizontal mottled rules
        unsafe {
            ffi::DrawRectangle(184, 214, 272, 52, col_a(20, 16, 12, 0.06 * drum_a));
        }
        draw_woodblock_line(184.0, 214.0, 456.0, 214.0, 1.8, 0.78 * drum_a, 401.0);
        draw_woodblock_line(184.0, 266.0, 456.0, 266.0, 1.8, 0.78 * drum_a, 402.0);

        let base = app.solar_drum.display_pos.round() as i32;
        let len = app.solar_drum.labels.len() as i32;
        for off in -2..=2 {
            let idx = base + off;
            if idx < 0 || idx >= len {
                continue;
            }
            let d = idx as f32 - app.solar_drum.display_pos;
            let abs_d = d.abs();
            let op = (1.0 - abs_d * 0.36).clamp(0.0, 1.0) * drum_a;
            let sz = (32.0 * (1.0 - abs_d.min(1.0) * 0.16 - (abs_d - 1.0).max(0.0) * 0.12)).max(18.0);
            let iy = 240.0 + d * 46.0 - sz * 0.5;
            draw_text_center(a.font_zh, &app.solar_drum.labels[idx as usize], 320.0, iy, sz, 2.0, col_a(17, 14, 11, op));
        }

        // Real-time Lunar conversion preview underneath (NO progress bar!)
        let preview = app.solar_drum_lunar_preview();
        draw_text_center(a.font_zh, &preview, 320.0, 368.0, 18.0, 1.4, col_a(30, 24, 18, drum_a));
    }

    if u < 0.999 {
        unsafe { ffi::EndScissorMode(); }
    }
}

fn draw_bazi_chart(app: &App, a: &Assets) {
    draw_tex_fit(a.xuan_bazi, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    let d = &app.bazi_cached;
    let w1 = (app.bazi_chart_t * 2.5).clamp(0.0, 1.0);
    let w2 = ((app.bazi_chart_t - 0.14) * 2.2).clamp(0.0, 1.0);
    let w3 = ((app.bazi_chart_t - 0.28) * 2.2).clamp(0.0, 1.0);
    let ink = col_a(18, 15, 12, w2);

    // Outer sheet border (clears bottom explain safe zone y <= 440)
    unsafe {
        ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 16.0, y: 12.0, width: 608.0, height: 428.0 }, 2.0, col(23, 19, 16, 255));
        ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 19.0, y: 15.0, width: 602.0, height: 422.0 }, 1.0, col(23, 19, 16, 110));
    }

    // Fold Tabs Header (w1)
    let mut tx = 26.0;
    for (i, name) in FOLD_NAMES.iter().enumerate() {
        let act = app.bazi_fold == i;
        let tw = 104.0;
        if act {
            unsafe { ffi::DrawRectangle(tx as i32, 22, tw as i32, 24, col_a(22, 19, 16, w1)); }
            draw_text_center(a.font_zh, name, tx + tw * 0.5, 26.0, 15.0, 0.6, col_a(239, 225, 190, w1));
        } else {
            unsafe { ffi::DrawRectangleLinesEx(ffi::Rectangle { x: tx, y: 22.0, width: tw, height: 24.0 }, 1.0, col_a(23, 19, 16, 0.45 * w1)); }
            draw_text_center(a.font_zh, name, tx + tw * 0.5, 26.0, 15.0, 0.6, col_a(26, 22, 18, w1));
        }
        tx += tw + 8.0;
    }
    let meta = format!("{} · {}本命", d.gender, d.natal_year_gz);
    draw_text(a.font_zh, &meta, 476.0, 26.0, 15.0, 0.6, col_a(27, 23, 19, w1));
    unsafe {
        ffi::DrawLineEx(ffi::Vector2 { x: 24.0, y: 52.0 }, ffi::Vector2 { x: 616.0, y: 52.0 }, 1.5, col_a(23, 19, 16, w1));
    }

    match app.bazi_fold {
        0 => {
            // FOLD 1: Four Pillars + 3 Vertical Birth Columns + Bottom Wuxing Strip
            let bx = 24.0;
            let by = 60.0;
            let bh = 324.0;
            let pw = 100.0;
            unsafe {
                ffi::DrawRectangleLinesEx(ffi::Rectangle { x: bx, y: by, width: 592.0, height: bh }, 1.6, ink);
            }
            for (i, p) in d.pillars.iter().enumerate() {
                let x = bx + i as f32 * pw;
                if app.bazi_chart_idx == i {
                    unsafe {
                        ffi::DrawRectangle(x as i32, by as i32, pw as i32, bh as i32, col_a(20, 17, 14, 0.13 * w2));
                        ffi::DrawRectangleLinesEx(ffi::Rectangle { x, y: by, width: pw, height: bh }, 2.0, ink);
                    }
                }
                unsafe {
                    ffi::DrawLineEx(ffi::Vector2 { x: x + pw, y: by }, ffi::Vector2 { x: x + pw, y: by + bh }, 1.0, col_a(23, 19, 16, 0.85 * w2));
                    ffi::DrawLineEx(ffi::Vector2 { x, y: by + 36.0 }, ffi::Vector2 { x: x + pw, y: by + 36.0 }, 1.0, col_a(23, 19, 16, 0.75 * w2));
                    ffi::DrawLineEx(ffi::Vector2 { x, y: by + 174.0 }, ffi::Vector2 { x: x + pw, y: by + 174.0 }, 1.0, col_a(23, 19, 16, 0.72 * w2));
                }
                draw_text(a.font_zh, p.key, x + 8.0, by + 10.0, 15.0, 0.4, ink);
                draw_text(a.font_zh, p.god, x + pw - 36.0, by + 10.0, 15.0, 0.4, ink);
                draw_text_center(a.font_zh, STEMS[p.s], x + pw * 0.5, by + 64.0, 48.0, 0.0, ink);
                draw_text_center(a.font_zh, p.code, x + pw * 0.5, by + 148.0, 14.0, 0.4, col_a(33, 28, 23, w2));
                draw_text_center(a.font_zh, BRANCHES[p.b], x + pw * 0.44, by + 206.0, 48.0, 0.0, ink);
                let hid = hidden_gods_str(d.pillars[1].s, p.b);
                draw_text_vertical(a.font_zh, &hid, x + pw - 16.0, by + 190.0, 14.5, 17.0, ink);
                draw_text_center(a.font_zh, p.nayin, x + pw * 0.5, by + 296.0, 14.5, 0.4, col_a(31, 26, 21, w2));
            }
            // 3 Vertical Birth Columns on Right (x = 424..616)
            let vcols = [d.jiao_line.as_str(), d.lunar_line.as_str(), d.solar_line.as_str()];
            let vw = 192.0 / 3.0;
            for (k, text) in vcols.iter().enumerate() {
                let x = 424.0 + k as f32 * vw;
                if app.bazi_chart_idx == 4 + k {
                    unsafe {
                        ffi::DrawRectangle(x as i32, by as i32, vw as i32, bh as i32, col_a(20, 17, 14, 0.13 * w2));
                    }
                }
                if k < 2 {
                    unsafe {
                        ffi::DrawLineEx(ffi::Vector2 { x: x + vw, y: by }, ffi::Vector2 { x: x + vw, y: by + bh }, 1.0, col_a(23, 19, 16, 0.78 * w2));
                    }
                }
                draw_text_vertical(a.font_zh, text, x + vw * 0.5, by + 14.0, 16.0, 21.0, ink);
            }
            // Bottom Wuxing Strip (w3, NO key hint!)
            unsafe {
                ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 24.0, y: 392.0, width: 592.0, height: 38.0 }, 1.5, col_a(23, 19, 16, w3));
            }
            draw_text(a.font_zh, &d.wuxing_str, 38.0, 402.0, 18.0, 1.4, col_a(17, 14, 11, w3));
            let sum = format!("日元{}{} · {}", STEMS[d.pillars[1].s], STEM_EL[d.pillars[1].s], d.pillars[1].nayin);
            draw_text(a.font_zh, &sum, 412.0, 403.0, 15.5, 0.6, col_a(30, 25, 21, w3));
        }

        1 => {
            // FOLD 2: 5x2 DaYun & LiuNian Spreads
            let slice_start = if app.bazi_spread == 0 { 5 } else { 0 };
            let rows = [
                (if app.bazi_spread == 0 { "大運・前五" } else { "大運・後五" }, &d.dayun[slice_start..slice_start + 5], 60.0, 0usize),
                (if app.bazi_spread == 0 { "流年・上五" } else { "流年・下五" }, &d.liunian[slice_start..slice_start + 5], 250.0, 5usize),
            ];
            for (label, cols, ry, base_idx) in rows {
                let rh = 180.0;
                unsafe {
                    ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 24.0, y: ry, width: 592.0, height: rh }, 1.6, ink);
                    ffi::DrawRectangle(24, ry as i32, 36, rh as i32, col_a(20, 17, 14, 0.06 * w2));
                    ffi::DrawLineEx(ffi::Vector2 { x: 60.0, y: ry }, ffi::Vector2 { x: 60.0, y: ry + rh }, 1.5, ink);
                }
                draw_text_vertical(a.font_zh, label, 42.0, ry + 34.0, 15.5, 22.0, ink);
                let cw = 556.0 / 5.0;
                for (i, c) in cols.iter().enumerate() {
                    let x = 60.0 + i as f32 * cw;
                    if app.bazi_chart_idx == base_idx + i {
                        unsafe {
                            ffi::DrawRectangle(x as i32, ry as i32, cw as i32, rh as i32, col_a(20, 17, 14, 0.13 * w2));
                            ffi::DrawRectangleLinesEx(ffi::Rectangle { x, y: ry, width: cw, height: rh }, 2.0, ink);
                        }
                    }
                    if i < 4 {
                        unsafe {
                            ffi::DrawLineEx(ffi::Vector2 { x: x + cw, y: ry }, ffi::Vector2 { x: x + cw, y: ry + rh }, 1.0, col_a(23, 19, 16, 0.8 * w2));
                        }
                    }
                    unsafe {
                        ffi::DrawLineEx(ffi::Vector2 { x, y: ry + 30.0 }, ffi::Vector2 { x: x + cw, y: ry + 30.0 }, 1.0, col_a(23, 19, 16, 0.72 * w2));
                        ffi::DrawLineEx(ffi::Vector2 { x, y: ry + 102.0 }, ffi::Vector2 { x: x + cw, y: ry + 102.0 }, 1.0, col_a(23, 19, 16, 0.55 * w2));
                    }
                    draw_text_center(a.font_zh, &c.age_label, x + cw * 0.5, ry + 7.0, 15.0, 0.4, ink);
                    draw_text_center(a.font_zh, STEMS[c.s], x + cw * 0.48, ry + 42.0, 30.0, 0.0, ink);
                    draw_text(a.font_zh, c.god, x + cw - 22.0, ry + 36.0, 14.5, 0.0, ink);
                    draw_text_center(a.font_zh, c.top_note, x + cw * 0.5, ry + 82.0, 13.5, 0.2, col_a(33, 28, 23, w2));
                    draw_text_center(a.font_zh, BRANCHES[c.b], x + cw * 0.44, ry + 114.0, 30.0, 0.0, ink);
                    draw_text_vertical(a.font_zh, &c.hid, x + cw - 15.0, ry + 108.0, 13.5, 15.0, ink);
                    draw_text_center(a.font_zh, c.bot_note, x + cw * 0.5, ry + 158.0, 13.5, 0.2, col_a(33, 28, 23, w2));
                }
            }
        }

        _ => {
            // FOLD 3: 4x4 Twelve Earthly-Branch Palaces + 2x2 Center Courtyard
            let gx = 24.0;
            let gy = 60.0;
            let cw = 592.0 / 4.0;
            let ch = 370.0 / 4.0;
            unsafe {
                ffi::DrawRectangleLinesEx(ffi::Rectangle { x: gx, y: gy, width: 592.0, height: 370.0 }, 1.8, ink);
            }
            for (idx, p) in d.palaces.iter().enumerate() {
                let x = gx + p.col as f32 * cw;
                let y = gy + p.row as f32 * ch;
                if app.bazi_chart_idx == idx {
                    unsafe {
                        ffi::DrawRectangle(x as i32, y as i32, cw as i32, ch as i32, col_a(20, 17, 14, 0.13 * w2));
                        ffi::DrawRectangleLinesEx(ffi::Rectangle { x, y, width: cw, height: ch }, 2.0, ink);
                    }
                } else {
                    unsafe {
                        ffi::DrawRectangleLinesEx(ffi::Rectangle { x, y, width: cw, height: ch }, 1.0, col_a(23, 19, 16, 0.8 * w2));
                    }
                }
                // Vertical star columns from right to left (top area)
                for (si, st) in p.stars.iter().take(5).enumerate() {
                    let sx = x + cw - 16.0 - si as f32 * 24.0;
                    draw_text_vertical(a.font_zh, st, sx, y + 6.0, 13.5, 14.5, ink);
                }
                // Bottom row: GanZhi, Age, 12-Stage
                draw_text(a.font_zh, &p.gz, x + 7.0, y + ch - 23.0, 18.0, 0.5, ink);
                draw_text_center(a.font_zh, &p.age_label, x + cw * 0.52, y + ch - 20.0, 13.5, 0.2, col_a(29, 24, 20, w2));
                let (sw_st, _) = measure_text(a.font_zh, p.stage, 16.5, 0.2);
                draw_text(a.font_zh, p.stage, x + cw - sw_st - 7.0, y + ch - 22.0, 16.5, 0.2, ink);
            }
            // Center 2x2 Courtyard
            let cx = gx + cw;
            let cy = gy + ch;
            if app.bazi_chart_idx == 12 {
                unsafe {
                    ffi::DrawRectangle(cx as i32, cy as i32, (cw * 2.0) as i32, (ch * 2.0) as i32, col_a(20, 17, 14, 0.12 * w2));
                }
            }
            let big = format!("{}  {}", &d.natal_year_gz[..3], &d.natal_year_gz[3..]);
            draw_text_center(a.font_zh, &big, cx + cw, cy + 12.0, 38.0, 2.0, ink);
            for i in 0..5 {
                let ly = cy + 62.0 + i as f32 * 19.0;
                draw_text(a.font_zh, CENTER_STARS_L[i], cx + 22.0, ly, 14.0, 0.4, ink);
                draw_text(a.font_zh, CENTER_STARS_R[i], cx + cw + 14.0, ly, 14.0, 0.4, ink);
            }
            draw_text_center(a.font_zh, "壽元水星 · 祿神羅睺 · 天馬計都", cx + cw, cy + ch * 2.0 - 22.0, 13.5, 0.6, col_a(28, 23, 19, w2));
        }
    }
}

fn draw_liuyao(app: &App, a: &Assets) {
    draw_tex_fit(a.liuyao_desk, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));

    // Top-left diegetic prop icon switch (NO underline, NO glow — ONLY smooth fade on inactive!)
    draw_tex_centered(a.prop_shell, 40.0, 36.0, 42.0, 42.0, 0.0, col_a(255, 255, 255, app.sub_turtle_alpha));
    draw_tex_centered(a.prop_bei_red, 86.0, 36.0, 24.0, 36.0, -18.0, col_a(255, 255, 255, app.sub_shengbei_alpha));
    draw_tex_centered(a.prop_bei_wood, 108.0, 36.0, 24.0, 36.0, 20.0, col_a(255, 255, 255, app.sub_shengbei_alpha));

    if app.liuyao_sub == LiuyaoSub::Turtle {
        if !app.liuyao_done {
            // In-progress large pure-black-ink Yao lines on left desktop (20-22px, ZERO progress bar/ring!)
            let heading = if app.throws.is_empty() {
                "搖動龜殼 · 起六爻".to_string()
            } else {
                format!("已成第{}爻（尚餘{}爻）", cn_num(app.throws.len() as i32), cn_num((6 - app.throws.len()) as i32))
            };
            draw_text(a.font_zh, &heading, 28.0, 104.0, 22.0, 1.0, col(15, 12, 9, 255));
            for (idx, t) in app.throws.iter().enumerate() {
                let y = 398.0 - idx as f32 * 46.0;
                let is_yang = t.val == 7 || t.val == 9;
                let c = col_a(14, 11, 9, t.ink_alpha);
                draw_text(a.font_zh, YAO_POS[idx], 28.0, y - 10.0, 20.0, 0.6, c);
                unsafe {
                    if is_yang {
                        ffi::DrawRectangleRounded(ffi::Rectangle { x: 88.0, y: y - 5.0, width: 140.0, height: 11.0 }, 0.6, 4, c);
                    } else {
                        ffi::DrawRectangleRounded(ffi::Rectangle { x: 88.0, y: y - 5.0, width: 57.0, height: 11.0 }, 0.6, 4, c);
                        ffi::DrawRectangleRounded(ffi::Rectangle { x: 171.0, y: y - 5.0, width: 57.0, height: 11.0 }, 0.6, 4, c);
                    }
                }
                draw_text(a.font_zh, t.label, 242.0, y - 10.0, 20.0, 0.6, c);
            }
        } else if let Some((ref orig, ref chg)) = app.liuyao_hex {
            // Completed 64-Hexagram pure-black-ink desktop layout (4-wave staggered ink bloom, enlarged balanced typography!)
            let w1 = (app.liuyao_result_t / 0.65).clamp(0.0, 1.0);
            let w2 = ((app.liuyao_result_t - 0.18) / 0.65).clamp(0.0, 1.0);
            let w3 = ((app.liuyao_result_t - 0.36) / 0.65).clamp(0.0, 1.0);
            let w4 = ((app.liuyao_result_t - 0.54) / 0.65).clamp(0.0, 1.0);

            let sub = if let Some(ch) = chg {
                format!("{}・變「{}」", orig.palace, ch.name)
            } else {
                format!("{}・六爻安靜", orig.palace)
            };
            draw_text(a.font_zh, orig.name, 24.0, 88.0 + (1.0 - w1) * 4.0, 36.0, 3.0, col_a(12, 10, 8, w1));
            let (tw, _) = measure_text(a.font_zh, orig.name, 36.0, 3.0);
            draw_text(a.font_zh, &sub, 24.0 + tw + 12.0, 103.0 + (1.0 - w1) * 4.0, 19.5, 0.5, col_a(23, 19, 16, w1));

            for rev_i in 0..app.throws.len().min(6) {
                let idx = 5 - rev_i;
                let t = app.throws[idx];
                let ry = 142.0 + rev_i as f32 * 30.0 + (1.0 - w2) * 4.0;
                let is_yang = t.val == 7 || t.val == 9;
                let mark = if t.val == 9 { "○" } else if t.val == 6 { "×" } else { "" };
                let sy = if idx == 5 { "應　" } else if idx == 2 { "世　" } else { "　　" };
                let c = col_a(14, 11, 9, w2);
                draw_text(a.font_zh, YAO_POS[idx], 24.0, ry, 20.5, 0.5, c);
                unsafe {
                    if is_yang {
                        ffi::DrawRectangleRounded(ffi::Rectangle { x: 82.0, y: ry + 7.0, width: 74.0, height: 9.0 }, 0.6, 4, c);
                    } else {
                        ffi::DrawRectangleRounded(ffi::Rectangle { x: 82.0, y: ry + 7.0, width: 31.0, height: 9.0 }, 0.6, 4, c);
                        ffi::DrawRectangleRounded(ffi::Rectangle { x: 125.0, y: ry + 7.0, width: 31.0, height: 9.0 }, 0.6, 4, c);
                    }
                }
                if !mark.is_empty() {
                    draw_text(a.font_zh, mark, 164.0, ry, 20.0, 0.0, c);
                }
                let detail = format!("{sy}{}　{}{}", SIX_REL[idx], SIX_SPIRITS[idx], if !mark.is_empty() { "動" } else { "" });
                draw_text(a.font_zh, &detail, 190.0, ry, 20.5, 0.5, c);
            }

            // Subtle divider hairline + balanced oracle & verdict (clears bottom explain safe zone!)
            unsafe {
                ffi::DrawLineEx(ffi::Vector2 { x: 24.0, y: 332.0 }, ffi::Vector2 { x: 452.0, y: 332.0 }, 1.0, col_a(18, 14, 10, 0.28 * w3));
            }
            let next_y = draw_text_wrapped(
                a.font_zh, orig.oracle, 24.0, 342.0 + (1.0 - w3) * 4.0, 428.0, 19.5, 0.5, 25.0, col_a(14, 11, 9, w3),
            );
            draw_text_wrapped(
                a.font_zh,
                &format!("象斷：{}", orig.verdict),
                24.0,
                next_y + 4.0 + (1.0 - w4) * 4.0,
                428.0,
                19.0,
                0.5,
                24.0,
                col_a(23, 19, 15, w4),
            );
        }

        // Render 3 bouncing bronze coins
        for c in &app.coins {
            let sy = if !c.settled && c.z > 0.0 { c.flip.cos().abs().max(0.28) } else { 1.0 };
            // Grounded shadow
            draw_tex_centered(a.prop_coin, c.x, c.y + 4.0, 38.0, 38.0 * sy, c.rot.to_degrees(), col(8, 20, 24, 90));
            draw_tex_centered(a.prop_coin, c.x, c.y - c.z, 38.0, 38.0 * sy, c.rot.to_degrees(), col(255, 255, 255, 255));
        }

        // Render hand-painted bronze tortoise shell with smooth warm golden glow (ZERO progress bar/ring!)
        let sw = if app.liuyao_done { 132.0 } else { 158.0 };
        let rot = app.shell_angle.to_degrees();
        // Grounded table shadow
        draw_tex_centered(a.prop_shell, app.shell_x, app.shell_y + 8.0, sw, sw, rot, col(8, 22, 26, 95));
        // Warm golden-amber silhouette glow scaled smoothly by shake energy
        if app.shell_glow > 0.015 {
            let pulse = 0.92 + 0.08 * (app.time * 18.0).sin();
            let ga = (app.shell_glow * pulse).min(1.0);
            let glow_col = col_a(255, 224, 146, 0.28 * ga);
            for i in 0..8 {
                let ang = i as f32 * std::f32::consts::TAU / 8.0;
                let r = 4.0 + ga * 8.0;
                draw_tex_centered(a.prop_shell, app.shell_x + ang.cos() * r, app.shell_y + ang.sin() * r, sw, sw, rot, glow_col);
            }
        }
        draw_tex_centered(a.prop_shell, app.shell_x, app.shell_y, sw, sw, rot, col(255, 255, 255, 255));
        if app.shell_glow > 0.015 {
            unsafe { ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32); }
            draw_tex_centered(a.prop_shell, app.shell_x, app.shell_y, sw, sw, rot, col_a(255, 232, 168, 0.26 * app.shell_glow));
            unsafe { ffi::EndBlendMode(); }
        }
    } else {
        // Shengbei sub-mode
        if app.bei_charging && app.bei_flying_t <= 0.0 {
            let x0 = 462.0;
            let y0 = 330.0;
            let x1 = 462.0 - app.bei_angle * 70.0;
            let y1 = 330.0 - 30.0 - app.bei_charge * 115.0;
            for i in 0..10 {
                if i % 2 == 0 {
                    let t0 = i as f32 / 10.0;
                    let t1 = (i + 1) as f32 / 10.0;
                    unsafe {
                        ffi::DrawLineEx(
                            ffi::Vector2 { x: x0 + (x1 - x0) * t0, y: y0 + (y1 - y0) * t0 },
                            ffi::Vector2 { x: x0 + (x1 - x0) * t1, y: y0 + (y1 - y0) * t1 },
                            2.5,
                            col(16, 13, 10, 185),
                        );
                    }
                }
            }
        }
        for p in &app.bei_pieces {
            let tex = if p.face_red { a.prop_bei_red } else { a.prop_bei_wood };
            let pull_y = if app.bei_charging { app.bei_charge * 22.0 } else { 0.0 };
            draw_tex_centered(tex, p.x, p.y + 5.0 + pull_y, 72.0, 108.0, p.rot.to_degrees(), col(8, 22, 26, 95));
            draw_tex_centered(tex, p.x, p.y - p.z + pull_y, 72.0, 108.0, p.rot.to_degrees(), col(255, 255, 255, 255));
        }
        if app.bei_flying_t <= 0.0 {
            if let Some(res_idx) = app.bei_result_idx {
                let res = &SHENGBEI_OUTCOMES[res_idx];
                let w1 = (app.bei_result_t / 0.6).clamp(0.0, 1.0);
                let w2 = ((app.bei_result_t - 0.16) / 0.6).clamp(0.0, 1.0);
                let w3 = ((app.bei_result_t - 0.34) / 0.6).clamp(0.0, 1.0);
                draw_text(a.font_zh, res.title, 24.0, 104.0 + (1.0 - w1) * 4.0, 42.0, 4.0, col_a(11, 9, 7, w1));
                draw_text(a.font_zh, res.sub, 24.0, 158.0 + (1.0 - w2) * 4.0, 21.0, 1.5, col_a(22, 18, 14, w2));
                draw_text_wrapped(a.font_zh, res.poem, 24.0, 198.0 + (1.0 - w3) * 4.0, 316.0, 19.0, 0.8, 30.0, col_a(18, 15, 12, w3));
            }
        }
    }
}

fn draw_luna_card_face(a: &Assets, atlas_idx: u8, cx: f32, cy: f32, w: f32, h: f32, reversed: bool, alpha: f32) {
    if a.tarot_atlas.id == 0 {
        return;
    }
    let col_i = (atlas_idx % 10) as f32;
    let row_i = (atlas_idx / 10) as f32;
    let cw = a.tarot_atlas.width as f32 / 10.0;
    let ch = a.tarot_atlas.height as f32 / 8.0;
    let src = ffi::Rectangle { x: col_i * cw, y: row_i * ch, width: cw, height: ch };
    let dst = ffi::Rectangle { x: cx, y: cy, width: w, height: h };
    unsafe {
        ffi::DrawTexturePro(
            a.tarot_atlas,
            src,
            dst,
            ffi::Vector2 { x: w * 0.5, y: h * 0.5 },
            if reversed { 180.0 } else { 0.0 },
            col_a(255, 255, 255, alpha),
        );
    }
}

fn draw_tarot(app: &App, a: &Assets) {
    draw_tex_fit(a.tarot_desk, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));

    // Diegetic Desk Props (Top-Left Hourglass, Left Brass Bell, Right Leather Diary Book)
    let hg_rot = app.tarot_hourglass_spin * 180.0;
    draw_tex_centered(a.tarot_hourglass, 64.0, 74.0, 62.0, 96.0, hg_rot, col(255, 255, 255, 255));
    let bell_rot = (app.tarot_bell_shake * 28.0).sin() * app.tarot_bell_shake * 14.0;
    draw_tex_centered(a.tarot_bell, 62.0, 266.0, 74.0, 74.0, bell_rot, col(255, 255, 255, 255));
    let book_glow = if app.tarot_drawn.len() >= 3 { 0.65 + 0.35 * (app.time * 3.0).sin() } else { 0.0 };
    if book_glow > 0.05 {
        draw_silhouette_halo(a.tarot_book, 536.0, 224.0, 88.0, 108.0, book_glow, 1.0);
    } else {
        draw_tex_fit(a.tarot_book, 536.0, 224.0, 88.0, 108.0, col(255, 255, 255, 255));
    }

    // 8 Physical LUNA P80 Fan Cards (non-focused sit UNDER top cat paws!)
    let draw_fan_card = |i: usize, lifted: bool| {
        if app.tarot_fan_used[i] {
            return;
        }
        let fi = i as f32 - 3.5;
        let x = 320.0 + fi * 38.0;
        let y = 78.0 + fi.abs() * 3.2 - if lifted { 18.0 } else { 0.0 };
        let rot = if lifted { 0.0 } else { fi * 4.2 };
        let cw = if lifted { 62.0 } else { 54.0 };
        let ch = cw * (135.0 / 70.0);
        if lifted {
            // Golden hover rim halo
            for k in 0..6 {
                let ang = k as f32 * std::f32::consts::TAU / 6.0;
                draw_tex_centered(a.tarot_back, x + ang.cos() * 4.0, y + ang.sin() * 4.0, cw, ch, rot, col(255, 218, 128, 80));
            }
        }
        draw_tex_centered(a.tarot_back, x, y, cw, ch, rot, col(255, 255, 255, 255));
    };
    for i in 0..8 {
        if i != app.tarot_fan_cursor || app.tarot_drawn.len() >= 3 {
            draw_fan_card(i, false);
        }
    }
    // Cat paws resting over upper fan edge
    draw_tex_fit(a.tarot_paws, 183.0, 0.0, 276.0, 113.0, col(255, 255, 255, 255));
    // Hovered card lifts cleanly ABOVE paws!
    if app.tarot_drawn.len() < 3 && !app.tarot_fan_used[app.tarot_fan_cursor] {
        draw_fan_card(app.tarot_fan_cursor, true);
    }

    // 3 Exact 70:135 Gold Card Slots displaying 100% original LUNA art
    let spread = &TAROT_SPREADS[app.tarot_spread_idx];
    let slot_w = 88.0;
    let slot_h = slot_w * (135.0 / 70.0); // 169.7px
    for s in 0..3 {
        let sx = 184.0 + s as f32 * 136.0;
        let sy = 276.0;
        unsafe {
            ffi::DrawRectangleLinesEx(
                ffi::Rectangle { x: sx - slot_w * 0.5, y: sy - slot_h * 0.5, width: slot_w, height: slot_h },
                1.5,
                col(236, 200, 124, 145),
            );
        }
        if let Some(drawn) = app.tarot_drawn.get(s) {
            let card = &LUNA_DECK[drawn.card_idx];
            draw_luna_card_face(a, card.atlas_idx, sx, sy, slot_w, slot_h, drawn.reversed, 1.0);
            let lbl = format!("{} · {}", spread.1[s], card.name);
            draw_text_center(a.font_zh, &lbl, sx, sy + slot_h * 0.5 + 8.0, 14.0, 0.5, col(246, 224, 174, 240));
        } else {
            draw_text_center(a.font_zh, spread.1[s], sx, sy - 8.0, 16.0, 1.5, col(236, 200, 124, 165));
        }
    }

    // Spread caption below slots
    draw_text_center(a.font_zh, spread.0, 320.0, 412.0, 17.0, 2.0, col(244, 218, 158, 225));

    // Parabolic 3D-flip flight animation
    if app.tarot_flight.active {
        let f = app.tarot_flight;
        let u = f.t.clamp(0.0, 1.0);
        let ease = 1.0 - (1.0 - u).powi(3);
        let x = f.start_x + (f.end_x - f.start_x) * ease;
        let y = f.start_y + (f.end_y - f.start_y) * ease - (u * std::f32::consts::PI).sin() * 52.0;
        let flip_cos = (u * std::f32::consts::PI).cos();
        let w = (slot_w * flip_cos.abs()).max(4.0);
        let h = slot_h;
        if u < 0.5 {
            draw_tex_centered(a.tarot_back, x, y, w, h, 0.0, col(255, 255, 255, 255));
        } else {
            let card = &LUNA_DECK[f.card_idx];
            draw_luna_card_face(a, card.atlas_idx, x, y, w, h, f.reversed, 1.0);
        }
    }

    // Floating Reading Diary Overlay (when 3 cards drawn and A pressed)
    if app.tarot_diary_t > 0.01 {
        let da = app.tarot_diary_t;
        unsafe {
            ffi::DrawRectangle(0, 0, VW as i32, VH as i32, col_a(10, 12, 16, 0.65 * da));
            ffi::DrawRectangle(44, 42, 552, 396, col_a(240, 228, 202, da));
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 48.0, y: 46.0, width: 544.0, height: 388.0 }, 2.0, col_a(54, 38, 24, da));
        }
        draw_text_center(a.font_zh, &format!("秘儀星諭典籍 · {}", spread.0), 320.0, 62.0, 21.0, 2.0, col_a(28, 20, 14, da));
        let mut cy = 104.0;
        for (i, drawn) in app.tarot_drawn.iter().enumerate() {
            let c = &LUNA_DECK[drawn.card_idx];
            let orient = if drawn.reversed { "逆位" } else { "正位" };
            let head = format!("{} · {}（{} · {}）", spread.1[i], c.name, orient, c.kw);
            draw_text(a.font_zh, &head, 68.0, cy, 17.5, 0.8, col_a(120, 44, 24, da));
            cy += 24.0;
            let body = if drawn.reversed { c.rev } else { c.up };
            cy = draw_text_wrapped(a.font_zh, body, 68.0, cy, 504.0, 15.5, 0.4, 22.0, col_a(28, 22, 16, da));
            cy += 14.0;
        }
    }
}
