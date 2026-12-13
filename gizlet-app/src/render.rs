//! 60fps raylib renderer for all 5 Cat Calendar (喵曆) scenes, adaptive to any screen size.

use crate::app::{
    App, HomeProp, LiuyaoSub, Screen, TarotParticleKind, SIX_REL, SIX_SPIRITS,
    TAROT_BELL_POS, TAROT_BOOK_POS, TAROT_FAN8, TAROT_HOURGLASS_POS, YAO_POS,
};
use crate::catanim::{CatAnimClip, CatAnimPlayer};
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
    pub font_zh_sm: ffi::Font,
    pub font_zh_hero: ffi::Font,
    pub font_en: ffi::Font,
    // Home 2.5D rig + Welcome Splash
    pub bg_paper_pure: ffi::Texture2D,
    pub app_icon: ffi::Texture2D,
    pub bg_paper: ffi::Texture2D,
    pub table_front: ffi::Texture2D,
    pub tassel_blue: ffi::Texture2D,
    pub tassel_red: ffi::Texture2D,
    pub cat_torso: ffi::Texture2D,
    pub cat_torso_both_open: ffi::Texture2D,
    pub cat_paw_left: ffi::Texture2D,
    pub cat_paw_raised: ffi::Texture2D,
    pub cat_ear_left: ffi::Texture2D,
    pub cat_ear_right: ffi::Texture2D,
    pub cat_head: ffi::Texture2D,
    pub expr_eyes: ffi::Texture2D,
    pub prop_compass: ffi::Texture2D,
    pub prop_tarot: ffi::Texture2D,
    // Streaming 48fps HD hand-drawn cat prop-switch clips (1 reusable GPU texture, zero resolution drop!)
    pub anim_div_toss: Option<CatAnimClip>,
    pub anim_div_fetch: Option<CatAnimClip>,
    pub anim_tarot_toss: Option<CatAnimClip>,
    pub anim_tarot_fetch: Option<CatAnimClip>,
    pub anim_pull_blue: Option<CatAnimClip>,
    pub anim_pull_red: Option<CatAnimClip>,
    pub anim_player: CatAnimPlayer,
    // Scrolls
    pub scroll_blue_plain: ffi::Texture2D,
    pub scroll_blue_art: ffi::Texture2D,
    pub paw_today_stamp: ffi::Texture2D,
    pub scroll_red_plain: ffi::Texture2D,
    pub scroll_red_art: ffi::Texture2D,
    pub lucky_cat_sheet: ffi::Texture2D,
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
    pub tarot_wand: ffi::Texture2D,
    // Procedural analytical Gaussian volumetric VFX textures + mottled woodblock-ink Six-Yao bar
    pub tarot_aura_tex: ffi::Texture2D,
    pub glow_orb_tex: ffi::Texture2D,
    pub yao_bar_tex: ffi::Texture2D,
}

fn screen_dims() -> (f32, f32) {
    unsafe {
        if cfg!(target_os = "macos") {
            (ffi::GetRenderWidth().max(1) as f32, ffi::GetRenderHeight().max(1) as f32)
        } else {
            (ffi::GetScreenWidth().max(1) as f32, ffi::GetScreenHeight().max(1) as f32)
        }
    }
}

/// Decode expr-eyes.jpg (2 stacked 272x96 halves: top=mischievous squint, bottom=happy ^_^ smile)
/// and feather the outer edges smoothly to alpha=0 so it blends seamlessly onto cat-head.png!
fn load_expr_eyes_feathered(root: &Path, rel: &str) -> ffi::Texture2D {
    let p = root.join(rel);
    let Ok(bytes) = std::fs::read(&p) else {
        return ffi::Texture2D { id: 0, width: 0, height: 0, mipmaps: 0, format: 0 };
    };
    let mut dec = zune_jpeg::JpegDecoder::new(&bytes);
    let Ok(rgb) = dec.decode() else {
        return ffi::Texture2D { id: 0, width: 0, height: 0, mipmaps: 0, format: 0 };
    };
    let Some(info) = dec.info() else {
        return ffi::Texture2D { id: 0, width: 0, height: 0, mipmaps: 0, format: 0 };
    };
    let w = info.width as usize;
    let h = info.height as usize;
    let half_h = (h / 2).max(1) as f32;
    let mut rgba = vec![0u8; w * h * 4];
    for y in 0..h {
        let local_y = (y % (h / 2).max(1)) as f32;
        let ny = (local_y / half_h - 0.5) * 2.0; // -1..1
        for x in 0..w {
            let nx = (x as f32 / w as f32 - 0.5) * 2.0; // -1..1
            let rx = (1.0 - nx.abs()).clamp(0.0, 1.0);
            let ry = (1.0 - ny.abs()).clamp(0.0, 1.0);
            let ax = (rx / 0.16).clamp(0.0, 1.0);
            let ay = (ry / 0.22).clamp(0.0, 1.0);
            let a = (ax * ax * (3.0 - 2.0 * ax)) * (ay * ay * (3.0 - 2.0 * ay));
            let si = (y * w + x) * 3;
            let di = (y * w + x) * 4;
            rgba[di] = rgb[si];
            rgba[di + 1] = rgb[si + 1];
            rgba[di + 2] = rgb[si + 2];
            rgba[di + 3] = (a * 255.0) as u8;
        }
    }
    let img = ffi::Image {
        data: rgba.as_mut_ptr() as *mut std::ffi::c_void,
        width: w as i32,
        height: h as i32,
        mipmaps: 1,
        format: ffi::PixelFormat::PIXELFORMAT_UNCOMPRESSED_R8G8B8A8 as i32,
    };
    let tex = unsafe { ffi::LoadTextureFromImage(img) };
    if tex.id != 0 {
        unsafe { ffi::SetTextureFilter(tex, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32); }
    }
    tex
}

/// Pre-bake a smooth analytical multi-sigma Gaussian volumetric golden card aura matching Hearthstone's iconic glow!
/// Canvas: 180x260 with the card footprint centered at (72x139) -> generous 54px/60px seamless blur margin on all sides.
fn make_tarot_aura_tex() -> ffi::Texture2D {
    let w: usize = 180;
    let h: usize = 260;
    let cx = w as f32 * 0.5;
    let cy = h as f32 * 0.5;
    let bx = 37.0_f32; // half-width of card inside aura texture
    let by = 70.5_f32; // half-height of card inside aura texture
    let rad = 7.0_f32;
    let mut rgba = vec![0u8; w * h * 4];
    for y in 0..h {
        let py = (y as f32 + 0.5 - cy).abs();
        for x in 0..w {
            let px = (x as f32 + 0.5 - cx).abs();
            // Exact signed distance outside rounded card rectangle
            let qx = (px - (bx - rad)).max(0.0);
            let qy = (py - (by - rad)).max(0.0);
            let d = (qx * qx + qy * qy).sqrt() - rad;
            let dist = d.max(0.0);
            // 3-layer Gaussian bloom matching CSS box-shadow:
            //   0 0 10px #fff4b2, 0 0 20px #ffbe30, 0 0 34px #ff8612
            let g_tight = (-(dist / 7.5).powi(2)).exp();
            let g_mid   = (-(dist / 18.0).powi(2)).exp();
            let g_wide  = (-(dist / 34.0).powi(2)).exp();
            // Smooth radial outer fade so texture bounds never clip
            let edge_x = ((cx - px) / 14.0).clamp(0.0, 1.0);
            let edge_y = ((cy - py) / 14.0).clamp(0.0, 1.0);
            let edge_mask = edge_x * edge_y;

            let r = (255.0 * g_tight * 0.82 + 255.0 * g_mid * 0.68 + 255.0 * g_wide * 0.44).min(255.0);
            let g = (244.0 * g_tight * 0.82 + 188.0 * g_mid * 0.68 + 132.0 * g_wide * 0.44).min(255.0);
            let b = (176.0 * g_tight * 0.82 +  46.0 * g_mid * 0.68 +  18.0 * g_wide * 0.44).min(255.0);
            let a = ((g_tight * 0.72 + g_mid * 0.54 + g_wide * 0.34).min(1.0) * edge_mask * 255.0) as u8;
            let di = (y * w + x) * 4;
            rgba[di] = r as u8;
            rgba[di + 1] = g as u8;
            rgba[di + 2] = b as u8;
            rgba[di + 3] = a;
        }
    }
    let img = ffi::Image {
        data: rgba.as_mut_ptr() as *mut std::ffi::c_void,
        width: w as i32,
        height: h as i32,
        mipmaps: 1,
        format: ffi::PixelFormat::PIXELFORMAT_UNCOMPRESSED_R8G8B8A8 as i32,
    };
    let tex = unsafe { ffi::LoadTextureFromImage(img) };
    if tex.id != 0 {
        unsafe { ffi::SetTextureFilter(tex, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32); }
    }
    tex
}

/// Pre-bake a 32x32 soft radial Gaussian glow orb for rising Hearthstone embers & warm wisps!
fn make_glow_orb_tex() -> ffi::Texture2D {
    let n: usize = 32;
    let c = n as f32 * 0.5;
    let mut rgba = vec![0u8; n * n * 4];
    for y in 0..n {
        for x in 0..n {
            let dx = (x as f32 + 0.5 - c) / c;
            let dy = (y as f32 + 0.5 - c) / c;
            let r2 = dx * dx + dy * dy;
            let a = if r2 >= 1.0 { 0.0 } else { (-r2 * 4.8).exp() * (1.0 - r2) };
            let di = (y * n + x) * 4;
            rgba[di] = 255;
            rgba[di + 1] = 255;
            rgba[di + 2] = 255;
            rgba[di + 3] = (a.clamp(0.0, 1.0) * 255.0) as u8;
        }
    }
    let img = ffi::Image {
        data: rgba.as_mut_ptr() as *mut std::ffi::c_void,
        width: n as i32,
        height: n as i32,
        mipmaps: 1,
        format: ffi::PixelFormat::PIXELFORMAT_UNCOMPRESSED_R8G8B8A8 as i32,
    };
    let tex = unsafe { ffi::LoadTextureFromImage(img) };
    if tex.id != 0 {
        unsafe { ffi::SetTextureFilter(tex, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32); }
    }
    tex
}

/// Pre-bake a crisp right-angle woodblock-print ink bar texture (280x48 RGBA)
/// matching Huiwen-mincho's antique letterpress mottling: sharp rectangular silhouette,
/// subtle carved-edge micro-tooth, horizontal dry-brush streaks, ink-squeeze border density,
/// and tiny paper-grain speckles.
fn make_yao_bar_tex() -> ffi::Texture2D {
    let w: usize = 280;
    let h: usize = 48;
    let hash2 = |ix: i32, iy: i32| -> f32 {
        let mut n = (ix.wrapping_mul(374761393))
            .wrapping_add(iy.wrapping_mul(668265263)) as u32;
        n = (n ^ (n >> 13)).wrapping_mul(1274126177);
        ((n ^ (n >> 16)) & 0xFFFF) as f32 / 65535.0
    };
    let smooth_noise = |x: f32, y: f32| -> f32 {
        let ix = x.floor() as i32;
        let iy = y.floor() as i32;
        let fx = x - ix as f32;
        let fy = y - iy as f32;
        let ux = fx * fx * (3.0 - 2.0 * fx);
        let uy = fy * fy * (3.0 - 2.0 * fy);
        let a = hash2(ix, iy);
        let b = hash2(ix + 1, iy);
        let c = hash2(ix, iy + 1);
        let d = hash2(ix + 1, iy + 1);
        (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy
    };
    let mut rgba = vec![0u8; w * h * 4];
    for y in 0..h {
        let fy = y as f32;
        for x in 0..w {
            let fx = x as f32;
            // Sharp right-angle rectangle with delicate ~1.1px hand-carved woodblock edge tooth
            let tooth_t = (smooth_noise(fx * 0.22, 1.3) - 0.5) * 1.9;
            let tooth_b = (smooth_noise(fx * 0.22, 9.7) - 0.5) * 1.9;
            let tooth_l = (smooth_noise(3.1, fy * 0.26) - 0.5) * 1.7;
            let tooth_r = (smooth_noise(17.4, fy * 0.26) - 0.5) * 1.7;

            let d_l = fx - (1.8 + tooth_l);
            let d_r = (w as f32 - 1.8 + tooth_r) - fx;
            let d_t = fy - (1.8 + tooth_t);
            let d_b = (h as f32 - 1.8 + tooth_b) - fy;
            let edge_d = d_l.min(d_r).min(d_t).min(d_b);
            let shape_a = (edge_d / 1.15).clamp(0.0, 1.0);

            if shape_a <= 0.001 {
                continue;
            }
            // Horizontal dry-brush bristle grain + antique letterpress mottled ink absorption
            let streak = smooth_noise(fx * 0.035, fy * 0.42);
            let mottle = smooth_noise(fx * 0.14, fy * 0.18) * 0.65
                + smooth_noise(fx * 0.36, fy * 0.36) * 0.35;
            let speck = hash2(x as i32, y as i32);

            // Slight letterpress ink-squeeze darkening right along the crisp border
            let rim_boost = (1.0 - (edge_d / 5.5).clamp(0.0, 1.0)) * 0.14;
            // Occasional tiny dry-paper fiber micro-voids (exact Huiwen-mincho antique print feel!)
            let pinhole = if mottle < 0.29 && speck < 0.38 {
                0.38
            } else if mottle < 0.36 && speck < 0.18 {
                0.68
            } else {
                1.0
            };
            let ink_density = (0.78 + streak * 0.16 + mottle * 0.14 + rim_boost).clamp(0.55, 1.0) * pinhole;
            let final_a = (shape_a * ink_density).clamp(0.0, 1.0);

            // Warm matte charcoal-black woodblock ink tint (white base modulated by caller tint!)
            let shade = (240.0 + (1.0 - ink_density) * 15.0).clamp(220.0, 255.0) as u8;
            let idx = (y * w + x) * 4;
            rgba[idx] = shade;
            rgba[idx + 1] = shade;
            rgba[idx + 2] = shade;
            rgba[idx + 3] = (final_a * 255.0) as u8;
        }
    }
    let img = ffi::Image {
        data: rgba.as_mut_ptr() as *mut std::ffi::c_void,
        width: w as i32,
        height: h as i32,
        mipmaps: 1,
        format: ffi::PixelFormat::PIXELFORMAT_UNCOMPRESSED_R8G8B8A8 as i32,
    };
    let tex = unsafe { ffi::LoadTextureFromImage(img) };
    if tex.id != 0 {
        unsafe { ffi::SetTextureFilter(tex, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32); }
    }
    tex
}

fn draw_yao_bar(a: &Assets, x: f32, y: f32, w: f32, h: f32, tint: ffi::Color, seed: usize) {
    if a.yao_bar_tex.id == 0 {
        unsafe { ffi::DrawRectangle(x as i32, y as i32, w as i32, h as i32, tint); }
        return;
    }
    let tw = a.yao_bar_tex.width as f32;
    let th = a.yao_bar_tex.height as f32;
    let flip_x = (seed & 1) != 0;
    let flip_y = (seed & 2) != 0;
    let src = ffi::Rectangle {
        x: 0.0,
        y: 0.0,
        width: if flip_x { -tw } else { tw },
        height: if flip_y { -th } else { th },
    };
    let dst = ffi::Rectangle { x, y, width: w, height: h };
    unsafe {
        ffi::DrawTexturePro(a.yao_bar_tex, src, dst, ffi::Vector2 { x: 0.0, y: 0.0 }, 0.0, tint);
    }
}

fn load_tex(root: &Path, rel: &str) -> ffi::Texture2D {
    let p = root.join(rel);
    let is_jpg = p
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("jpg") || e.eq_ignore_ascii_case("jpeg"));

    let tex = if is_jpg {
        if let Ok(bytes) = std::fs::read(&p) {
            let mut dec = zune_jpeg::JpegDecoder::new(&bytes);
            if let Ok(mut pixels) = dec.decode() {
                if let Some(info) = dec.info() {
                    let img = ffi::Image {
                        data: pixels.as_mut_ptr() as *mut std::ffi::c_void,
                        width: info.width as i32,
                        height: info.height as i32,
                        mipmaps: 1,
                        format: ffi::PixelFormat::PIXELFORMAT_UNCOMPRESSED_R8G8B8 as i32,
                    };
                    unsafe { ffi::LoadTextureFromImage(img) }
                } else {
                    ffi::Texture2D { id: 0, width: 0, height: 0, mipmaps: 0, format: 0 }
                }
            } else {
                ffi::Texture2D { id: 0, width: 0, height: 0, mipmaps: 0, format: 0 }
            }
        } else {
            ffi::Texture2D { id: 0, width: 0, height: 0, mipmaps: 0, format: 0 }
        }
    } else {
        let c = CString::new(p.to_string_lossy().as_bytes()).unwrap();
        unsafe { ffi::LoadTexture(c.as_ptr()) }
    };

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
        "塔羅牌陣現況阻力指引過去現在未來心意阻礙走向正位逆位沙漏倒轉七十八張已重新洗勻切換典籍翻閱解讀星請先由扇面取再",
        "宜忌沖煞東南西北鼠牛虎兔龍蛇馬羊猴雞狗豬祭祀祈福求嗣開光出行嫁娶納采訂盟開市立券修造動土栽種納畜安床會親友沐浴裁衣冠笄移徙交易掛匾納財齋醮解除掃舍安葬破土伐木作梁詞訟遠行掘井開倉出貨財置產針灸造橋入宅安門修墳行喪作灶",
        "儀政秘諭音餘納七四次節氣值神喵曆暦歲匱黃道堂刻吉欄編微調呼滾輪退換覽鍵方向短長按停秒留自±拋輯錢住切力蓄鬆開拉翻折式返模閱法器收回進入抽洗",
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
    crate::bazi_explain::collect_explain_chars(&mut set);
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
        let load_zh_size = |px: i32, cps: &mut [i32]| -> ffi::Font {
            unsafe {
                let mut f = ffi::LoadFontEx(zh_c.as_ptr(), px, cps.as_mut_ptr(), cps.len() as i32);
                if f.texture.id != 0 {
                    ffi::GenTextureMipmaps(&mut f.texture);
                    ffi::SetTextureFilter(f.texture, ffi::TextureFilter::TEXTURE_FILTER_TRILINEAR as i32);
                    f
                } else {
                    ffi::GetFontDefault()
                }
            }
        };
        let font_zh = load_zh_size(44, &mut cps);
        let font_zh_sm = load_zh_size(22, &mut cps);
        let mut hero_cps: Vec<i32> = "初十廿卅一二三四五六七八九甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥年聖笑陰杯"
            .chars()
            .map(|c| c as i32)
            .collect();
        let font_zh_hero = load_zh_size(160, &mut hero_cps);

        let mut en_cps: Vec<i32> = (0x20..=0x7E).collect();
        en_cps.extend_from_slice(&[0x00B7, 0x2022, 0x00D7, 0x2014]); // · • × —
        let en_path = root.join("fonts/grenze-gotisch.ttf");
        let en_c = CString::new(en_path.to_string_lossy().as_bytes()).unwrap();
        let font_en = unsafe {
            let mut f = ffi::LoadFontEx(en_c.as_ptr(), 72, en_cps.as_mut_ptr(), en_cps.len() as i32);
            if f.texture.id != 0 {
                ffi::GenTextureMipmaps(&mut f.texture);
                ffi::SetTextureFilter(f.texture, ffi::TextureFilter::TEXTURE_FILTER_TRILINEAR as i32);
                f
            } else {
                font_zh
            }
        };

        Self {
            font_zh,
            font_zh_sm,
            font_zh_hero,
            font_en,
            bg_paper_pure: load_tex(root, "images/rig/bg-paper-pure.jpg"),
            app_icon: load_tex(root, "images/app-icon.png"),
            bg_paper: load_tex(root, "images/rig/bg-paper.jpg"),
            table_front: load_tex(root, "images/rig/table-front.png"),
            tassel_blue: load_tex(root, "images/rig/tassel-blue.png"),
            tassel_red: load_tex(root, "images/rig/tassel-red.png"),
            cat_torso: load_tex(root, "images/rig/cat-torso.png"),
            cat_torso_both_open: load_tex(root, "images/rig/cat-torso-both-open.png"),
            cat_paw_left: load_tex(root, "images/rig/cat-paw-left-rest.png"),
            cat_paw_raised: load_tex(root, "images/rig/cat-paw-left-raised.png"),
            cat_ear_left: load_tex(root, "images/rig/cat-ear-left.png"),
            cat_ear_right: load_tex(root, "images/rig/cat-ear-right.png"),
            cat_head: load_tex(root, "images/rig/cat-head.png"),
            expr_eyes: load_expr_eyes_feathered(root, "images/rig/expr-eyes.jpg"),
            prop_compass: load_tex(root, "images/rig/prop-compass.png"),
            prop_tarot: load_tex(root, "images/rig/prop-tarot.png"),
            anim_div_toss: CatAnimClip::load(&root.join("anims/prop-divination-toss.catanim")),
            anim_div_fetch: CatAnimClip::load(&root.join("anims/prop-divination-fetch.catanim")),
            anim_tarot_toss: CatAnimClip::load(&root.join("anims/prop-tarot-toss.catanim")),
            anim_tarot_fetch: CatAnimClip::load(&root.join("anims/prop-tarot-fetch.catanim")),
            anim_pull_blue: CatAnimClip::load(&root.join("anims/scroll-blue-catpull.catanim")),
            anim_pull_red: CatAnimClip::load(&root.join("anims/scroll-red-catpull.catanim")),
            anim_player: CatAnimPlayer::new(),
            scroll_blue_plain: load_tex(root, "images/scroll-blue-plain.jpg"),
            scroll_blue_art: load_tex(root, "images/scroll-blue-constellations.jpg"),
            paw_today_stamp: load_tex(root, "images/paw-today-stamp.png"),
            scroll_red_plain: load_tex(root, "images/scroll-red-plain.jpg"),
            scroll_red_art: load_tex(root, "images/scroll-red-pearblossom.jpg"),
            lucky_cat_sheet: load_tex(root, "images/lucky-cat-sheet.png"),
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
            tarot_wand: load_tex(root, "images/tarot/tarot-wand.png"),
            tarot_aura_tex: make_tarot_aura_tex(),
            glow_orb_tex: make_glow_orb_tex(),
            yao_bar_tex: make_yao_bar_tex(),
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

/// Draw texture inside virtual rect [x0, y0, x1, y1] (in 1152x864 source coordinates scaled by 1/1.8 to 640x480)
/// rotating smoothly around anatomical pivot [px, py] (also in 1152x864 coordinates).
fn draw_rig_part(
    tex: ffi::Texture2D,
    rect: [f32; 4],
    pivot: [f32; 2],
    dx: f32,
    dy: f32,
    rot_deg: f32,
    tint: ffi::Color,
) {
    if tex.id == 0 {
        return;
    }
    const S: f32 = 1.0 / 1.8; // 1152x864 -> 640x480 exact ratio
    let x = rect[0] * S;
    let y = rect[1] * S;
    let w = (rect[2] - rect[0]) * S;
    let h = (rect[3] - rect[1]) * S;
    let px = pivot[0] * S;
    let py = pivot[1] * S;
    let src = ffi::Rectangle { x: 0.0, y: 0.0, width: tex.width as f32, height: tex.height as f32 };
    let dst = ffi::Rectangle { x: px + dx, y: py + dy, width: w, height: h };
    let origin = ffi::Vector2 { x: px - x, y: py - y };
    unsafe {
        ffi::DrawTexturePro(tex, src, dst, origin, rot_deg, tint);
    }
}

/// Draw true-silhouette warm golden halo behind a transparent RGBA cutout (NO outline ring!)
fn draw_silhouette_halo(tex: ffi::Texture2D, x: f32, y: f32, w: f32, h: f32, intensity: f32, breath: f32) {
    if tex.id == 0 || intensity <= 0.01 {
        return;
    }
    let a = (intensity * breath).clamp(0.0, 1.0);
    // Additive soft volumetric warm-golden outer & inner silhouette aura (zero muddy fringe!)
    unsafe { ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32); }
    let outer_col = col_a(235, 186, 88, 0.11 * a);
    for i in 0..10 {
        let ang = (i as f32) * std::f32::consts::TAU / 10.0;
        draw_tex_fit(tex, x + ang.cos() * 9.0, y + ang.sin() * 9.0, w, h, outer_col);
    }
    let mid_col = col_a(255, 224, 140, 0.18 * a);
    for i in 0..8 {
        let ang = (i as f32) * std::f32::consts::TAU / 8.0 + 0.39;
        draw_tex_fit(tex, x + ang.cos() * 4.0, y + ang.sin() * 4.0, w, h, mid_col);
    }
    unsafe { ffi::EndBlendMode(); }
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

fn draw_woodblock_line_rgb(x1: f32, y1: f32, x2: f32, y2: f32, base_w: f32, alpha: f32, seed: f32, rgb: (u8, u8, u8)) {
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
                ffi::DrawLineEx(p0, p1, base_w + 1.1, col_a(rgb.0, rgb.1, rgb.2, alpha * 0.14));
                // Main mottled letterpress ink segment
                ffi::DrawLineEx(p0, p1, (base_w * press).max(0.65), col_a(rgb.0, rgb.1, rgb.2, alpha * ink_var));
            }
        }
        px0 = px1;
        py0 = py1;
    }
}

fn draw_woodblock_line(x1: f32, y1: f32, x2: f32, y2: f32, base_w: f32, alpha: f32, seed: f32) {
    draw_woodblock_line_rgb(x1, y1, x2, y2, base_w, alpha, seed, (18, 15, 12));
}

fn draw_woodblock_rect_rgb(x: f32, y: f32, w: f32, h: f32, base_w: f32, alpha: f32, seed: f32, rgb: (u8, u8, u8)) {
    let ov = 0.5;
    draw_woodblock_line_rgb(x - ov, y, x + w + ov, y, base_w, alpha, seed + 1.0, rgb);
    draw_woodblock_line_rgb(x + w, y - ov, x + w, y + h + ov, base_w, alpha, seed + 2.0, rgb);
    draw_woodblock_line_rgb(x + w + ov, y + h, x - ov, y + h, base_w, alpha, seed + 3.0, rgb);
    draw_woodblock_line_rgb(x, y + h + ov, x, y - ov, base_w, alpha, seed + 4.0, rgb);
}

fn draw_woodblock_rect(x: f32, y: f32, w: f32, h: f32, base_w: f32, alpha: f32, seed: f32) {
    draw_woodblock_rect_rgb(x, y, w, h, base_w, alpha, seed, (18, 15, 12));
}

fn draw_woodblock_circle_rgb(cx: f32, cy: f32, r: f32, base_w: f32, alpha: f32, seed: f32, rgb: (u8, u8, u8)) {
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
                ffi::DrawLineEx(prev, cur, base_w + 1.1, col_a(rgb.0, rgb.1, rgb.2, alpha * 0.13));
                ffi::DrawLineEx(prev, cur, (base_w * press).max(0.65), col_a(rgb.0, rgb.1, rgb.2, alpha * ink_var));
            }
        }
        prev = cur;
    }
}

fn draw_woodblock_circle(cx: f32, cy: f32, r: f32, base_w: f32, alpha: f32, seed: f32) {
    draw_woodblock_circle_rgb(cx, cy, r, base_w, alpha, seed, (18, 15, 12));
}

pub fn draw_app(app: &App, a: &Assets) {
    let (sw, sh) = screen_dims();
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

    // Transient bottom explain bar (auto-fades; on Tarot lifted cleanly above bottom-right button HUD; omitted on Bazi/Liuyao)
    let allow_explain = !matches!(app.screen, Screen::BaziWheel | Screen::BaziChart | Screen::Liuyao);
    if allow_explain && app.explain_timer > 0.0 && !app.explain_msg.is_empty() {
        let alpha = (app.explain_timer / 0.85).min(1.0);
        let ey = if app.screen == Screen::Tarot { 408 } else { 446 };
        unsafe {
            ffi::DrawRectangle(16, ey, 608, 28, col_a(14, 24, 28, 0.86 * alpha));
        }
        draw_text_center(
            a.font_zh_sm,
            &app.explain_msg,
            320.0,
            ey as f32 + 6.0,
            15.5,
            0.6,
            col_a(243, 230, 202, alpha),
        );
    }

    unsafe {
        ffi::EndMode2D();
        ffi::EndDrawing();
    }
}

fn smoothstep(edge0: f32, edge1: f32, x: f32) -> f32 {
    let t = ((x - edge0) / (edge1 - edge0)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}

fn draw_rig_part_xform(
    tex: ffi::Texture2D,
    rect: [f32; 4],
    pivot: [f32; 2],
    dx: f32,
    dy: f32,
    sx: f32,
    sy: f32,
    rot_deg: f32,
    flip_x: bool,
    tint: ffi::Color,
) {
    if tex.id == 0 || tint.a == 0 {
        return;
    }
    const S: f32 = 1.0 / 1.8;
    let x = rect[0] * S;
    let y = rect[1] * S;
    let w = (rect[2] - rect[0]) * S * sx;
    let h = (rect[3] - rect[1]) * S * sy;
    let px = pivot[0] * S;
    let py = pivot[1] * S;
    let src_w = if flip_x { -(tex.width as f32) } else { tex.width as f32 };
    let src = ffi::Rectangle { x: 0.0, y: 0.0, width: src_w, height: tex.height as f32 };
    let dst = ffi::Rectangle { x: px + dx, y: py + dy, width: w, height: h };
    let origin = ffi::Vector2 { x: (px - x) * sx, y: (py - y) * sy };
    unsafe {
        ffi::DrawTexturePro(tex, src, dst, origin, rot_deg, tint);
    }
}

/// Draw either top half (half=0: mischievous squint) or bottom half (half=1: happy ^_^ smile) of expr-eyes.jpg
/// aligned cleanly onto cat-head.png's eye region [440, 416, 712, 512].
fn draw_expr_eyes(
    tex: ffi::Texture2D,
    half: usize,
    dx: f32,
    dy: f32,
    rot_deg: f32,
    alpha: f32,
) {
    if tex.id == 0 || alpha <= 0.01 {
        return;
    }
    const S: f32 = 1.0 / 1.8;
    const R_EYES: [f32; 4] = [440.0, 416.0, 712.0, 512.0];
    const P_HEAD: [f32; 2] = [576.0, 480.0];
    let x = R_EYES[0] * S;
    let y = R_EYES[1] * S;
    let w = (R_EYES[2] - R_EYES[0]) * S;
    let h = (R_EYES[3] - R_EYES[1]) * S;
    let px = P_HEAD[0] * S;
    let py = P_HEAD[1] * S;
    let sh = tex.height as f32 * 0.5;
    let src = ffi::Rectangle { x: 0.0, y: if half == 0 { 0.0 } else { sh }, width: tex.width as f32, height: sh };
    let dst = ffi::Rectangle { x: px + dx, y: py + dy, width: w, height: h };
    let origin = ffi::Vector2 { x: px - x, y: py - y };
    unsafe {
        ffi::DrawTexturePro(tex, src, dst, origin, rot_deg, col_a(255, 255, 255, alpha));
    }
}

fn draw_home(app: &App, a: &Assets) {
    // When full-resolution 48fps hand-drawn Nano Banana `.catanim` clips are present, play them seamlessly!
    // Part 1 (0.00..0.44): toss clip (53f @ 48fps -> cat swipes old prop off & ducks whole head under desk)
    // Part 2 (0.44..1.00): fetch clip (69f @ 48fps -> cat rises with ^_^ smile holding new prop & places it on desk)
    if app.prop_switch_active {
        let u = app.prop_switch_t.clamp(0.0, 1.0);
        const SPLIT: f32 = 53.0 / 122.0; // Exact 53f toss + 69f fetch parity (~54.2 fps!)
        let clip_opt = if u < SPLIT {
            let p = (u / SPLIT).clamp(0.0, 0.9999);
            match app.prop_switch_from {
                HomeProp::Divination => a.anim_div_toss.as_ref().map(|c| (0u8, c, p)),
                HomeProp::Tarot => a.anim_tarot_toss.as_ref().map(|c| (2u8, c, p)),
            }
        } else {
            let p = ((u - SPLIT) / (1.0 - SPLIT)).clamp(0.0, 0.9999);
            match app.prop_switch_to {
                HomeProp::Divination => a.anim_div_fetch.as_ref().map(|c| (1u8, c, p)),
                HomeProp::Tarot => a.anim_tarot_fetch.as_ref().map(|c| (3u8, c, p)),
            }
        };
        if let Some((cid, clip, p)) = clip_opt {
            let f_idx = (p * clip.frames.len() as f32) as usize;
            a.anim_player.draw(cid, clip, f_idx, VW, VH);
            let ha = app.hud_hint_alpha;
            if ha > 0.02 {
                let cy_h = 460.0;
                let mut rx = 622.0;
                rx = draw_hud_item_face(a, rx, cy_h, "A", "進入", ha, app.hud_a_down, true);
                rx = draw_hud_item_shoulder(a, rx, cy_h, "R1", "黃曆", ha, app.hud_r1_down, true);
                rx = draw_hud_item_shoulder(a, rx, cy_h, "L1", "公曆", ha, app.hud_l1_down, true);
                let _ = draw_hud_item_dpad(a, rx, cy_h, "換法器", ha, app.hud_dpad_dir, true);
            }
            return;
        }
    }

    // 100% NATIVE 1152x864 HD Rig (idle breathing + natural blink; fallback if .catanim absent)
    // Exact rects & anatomical pivots from ui/cat-rig-25d.js & ui/media/rig/rig-manifest.json
    const S: f32 = 1.0 / 1.8;
    const R_TASSEL_BLUE: [f32; 4] = [264.0, 120.0, 312.0, 220.0];
    const R_TASSEL_RED: [f32; 4]  = [840.0, 120.0, 888.0, 220.0];
    const R_EAR_LEFT: [f32; 4]    = [352.0, 268.0, 504.0, 412.0];
    const R_EAR_RIGHT: [f32; 4]   = [648.0, 264.0, 800.0, 408.0];
    const R_HEAD: [f32; 4]        = [256.0, 260.0, 896.0, 668.0];
    const R_TORSO: [f32; 4]       = [212.0, 540.0, 940.0, 784.0];
    const R_PAW_LEFT: [f32; 4]    = [310.0, 646.0, 514.0, 784.0];
    const R_PAW_RAISED: [f32; 4]  = [300.0, 520.0, 592.0, 760.0];
    const R_PAW_RAISED_R: [f32; 4] = [560.0, 520.0, 852.0, 760.0];
    const R_PROP: [f32; 4]        = [436.0, 590.0, 716.0, 824.0];
    const R_TABLE_FRONT: [f32; 4] = [172.0, 740.0, 980.0, 864.0];

    let prop_tex_of = |p: HomeProp| match p {
        HomeProp::Divination => a.prop_compass, // Paper Scroll + Brush + Bronze Turtle Shell (native HD!)
        HomeProp::Tarot => a.prop_tarot,        // LUNA 78-Card Deck (native HD!)
    };

    let t = app.time;
    let mut breath = (t * 1.65).sin();
    let mut sway_l = (t * 1.25).sin() * 2.8;
    let mut sway_r = -sway_l * 0.9;
    let ear_tw = if (t % 4.6) < 0.22 { ((t % 4.6) * 28.0).sin() * 4.5 } else { 0.0 };

    let mut cat_duck_y = 0.0_f32;
    let mut head_tx = 0.0_f32;
    let mut head_ty = breath * 1.8;
    let mut head_rot = (t * 0.65).sin() * 1.15;
    let mut ear_l_rot = head_rot - ear_tw;
    let mut ear_r_rot = head_rot + ear_tw * 0.5;

    // Subtle idle natural blink every 4.8s
    let blink_phase = t % 4.8;
    let idle_blink = if blink_phase > 4.64 { ((blink_phase - 4.64) / 0.16 * std::f32::consts::PI).sin() } else { 0.0 };
    let mut squint_alpha = 0.0_f32;
    let mut smile_alpha = idle_blink;

    let mut both_open = false;
    let mut rest_alpha = 1.0_f32;
    let mut raised_l_alpha = 0.0_f32;
    let mut raised_r_alpha = 0.0_f32;
    let mut clip_to_table = false;
    let mut prop_behind_table = false;

    let mut prop_tex = prop_tex_of(app.home_prop);
    let mut prop_tx = 0.0_f32;
    let mut prop_ty = 0.0_f32;
    let mut prop_sx = 1.0_f32;
    let mut prop_sy = 1.0_f32;
    let mut prop_rot = 0.0_f32;
    let mut prop_alpha = 1.0_f32;

    // Anatomically shoulder-anchored paw transforms (ZERO floating disconnected hands!)
    let mut paw_l_dx = 0.0_f32;
    let mut paw_l_dy = 0.0_f32;
    let mut paw_l_rot = 0.0_f32;
    let mut paw_r_dx = 0.0_f32;
    let mut paw_r_dy = 0.0_f32;
    let mut paw_r_rot = 0.0_f32;

    if app.prop_switch_active {
        let u = app.prop_switch_t.clamp(0.0, 1.0);
        sway_l = (u * std::f32::consts::PI * 3.0).sin() * 3.6;
        sway_r = -sway_l;
        breath = 0.0;
        smile_alpha = 0.0;

        if u < 0.28 {
            // PHASE 1 (0.00..0.28): Mischievous squint + shoulder-anchored left arm sweeps across desk batting old prop off right edge!
            let p = u / 0.28;
            let env = (p * std::f32::consts::PI).sin();
            let sp = smoothstep(0.08, 0.84, p);
            rest_alpha = 1.0 - smoothstep(0.02, 0.14, p) * (1.0 - smoothstep(0.84, 0.98, p));
            raised_l_alpha = smoothstep(0.04, 0.16, p) * (1.0 - smoothstep(0.82, 0.98, p));
            // Pivots strictly at shoulder [362, 742] inside torso -> arm stays 100% connected to body!
            paw_l_dx = lerp(-4.0, 18.0, sp);
            paw_l_dy = lerp(2.0, 14.0, sp);
            paw_l_rot = lerp(-14.0, 42.0, sp);

            let hit = ((p - 0.36) / 0.64).clamp(0.0, 1.0);
            let hit_ease = hit * hit * (1.6 - 0.6 * hit);
            prop_tex = prop_tex_of(app.prop_switch_from);
            prop_tx = hit_ease * 560.0 * S;
            prop_ty = (-(hit * std::f32::consts::PI).sin() * 48.0 + hit * hit * 105.0) * S;
            prop_rot = hit_ease * 36.0;
            prop_sx = lerp(1.0, 0.82, hit);
            prop_sy = prop_sx;
            prop_alpha = 1.0 - smoothstep(0.70, 1.0, hit);

            squint_alpha = env; // mischievous narrowed eyes!
            head_tx = 8.0 * S * env;
            head_ty = 5.0 * S * env;
            head_rot = 3.2 * env;
            ear_l_rot = head_rot - 2.5 * env;
            ear_r_rot = head_rot + 2.0 * env;
        } else if u < 0.56 {
            // PHASE 2 (0.28..0.56): Whole cat head + body smoothly duck BEHIND clipped teal table rim & rummage under desk!
            let p = (u - 0.28) / 0.28;
            let duck_down = smoothstep(0.0, 0.58, p);
            let rummage = smoothstep(0.46, 1.0, p);
            let wig = ((p - 0.46) * std::f32::consts::PI * 5.0).sin() * rummage;
            cat_duck_y = (duck_down * 392.0 + ((p - 0.46) * std::f32::consts::PI * 7.0).sin() * 10.0 * rummage) * S;
            clip_to_table = true;
            prop_alpha = 0.0;
            rest_alpha = 1.0 - smoothstep(0.04, 0.30, p);
            both_open = p > 0.32;

            squint_alpha = (1.0 - duck_down) * 0.5;
            head_tx = wig * 18.0 * S;
            head_ty = cat_duck_y;
            head_rot = wig * 5.2;
            ear_l_rot = head_rot + 4.0 * duck_down + wig * 4.5;
            ear_r_rot = head_rot + 4.0 * duck_down - wig * 4.5;
        } else if u < 0.86 {
            // PHASE 3 (0.56..0.86): Cat rises triumphantly from behind clipped table rim with ^_^ smile holding NEW prop with BOTH arms!
            let p = (u - 0.56) / 0.30;
            let r_u = (p / 0.62).clamp(0.0, 1.0);
            let rise = 1.0 - (1.0 - r_u).powi(3);
            let present_bob = (((p - 0.50) / 0.50).clamp(0.0, 1.0) * std::f32::consts::PI).sin();
            cat_duck_y = (lerp(392.0, 0.0, rise) - present_bob * 8.0) * S;
            clip_to_table = true;
            both_open = true;
            rest_alpha = 0.0;

            let e_u = (p / 0.68).clamp(0.0, 1.0);
            let prop_emerge = 1.0 - (1.0 - e_u).powi(3);
            let hold_y = (lerp(185.0, -48.0, prop_emerge) - present_bob * 9.0) * S;
            raised_l_alpha = smoothstep(0.18, 0.38, p);
            raised_r_alpha = raised_l_alpha;
            // Shoulder-anchored cradle hugging both sides of the new prop cleanly!
            paw_l_dx = -4.0;
            paw_l_dy = cat_duck_y * 0.35 + hold_y * 0.45 + 16.0;
            paw_l_rot = 22.0;
            paw_r_dx = 4.0;
            paw_r_dy = cat_duck_y * 0.35 + hold_y * 0.45 + 16.0;
            paw_r_rot = -22.0;

            prop_tex = prop_tex_of(app.prop_switch_to);
            prop_tx = 0.0;
            prop_ty = hold_y;
            prop_sx = lerp(0.90, 1.06, prop_emerge) + present_bob * 0.025;
            prop_sy = prop_sx;
            prop_rot = (p * std::f32::consts::PI * 2.0).sin() * 1.5;
            prop_alpha = smoothstep(0.12, 0.30, p);
            prop_behind_table = p < 0.40;

            smile_alpha = smoothstep(0.32, 0.58, p); // proud happy ^_^ smile!
            head_ty = cat_duck_y - present_bob * 5.0 * S;
            head_rot = (p * std::f32::consts::PI * 2.0).sin() * 2.2;
            ear_l_rot = head_rot - 3.0 * smile_alpha;
            ear_r_rot = head_rot + 3.0 * smile_alpha;
        } else {
            // PHASE 4 (0.86..1.00): Gently place new prop onto desk with cushion bounce & open eyes back to alert amber!
            let p = (u - 0.86) / 0.14;
            let place = smoothstep(0.0, 0.78, p);
            let cushion = (((p - 0.62) / 0.38).clamp(0.0, 1.0) * std::f32::consts::PI).sin();
            both_open = p < 0.56;
            rest_alpha = smoothstep(0.42, 0.86, p);

            let hold_y = lerp(-48.0, 2.0, place) * S;
            raised_l_alpha = 1.0 - smoothstep(0.32, 0.72, p);
            raised_r_alpha = raised_l_alpha;
            paw_l_dx = lerp(-4.0, -14.0, place);
            paw_l_dy = hold_y * 0.45 + 16.0;
            paw_l_rot = lerp(22.0, 34.0, place);
            paw_r_dx = lerp(4.0, 14.0, place);
            paw_r_dy = hold_y * 0.45 + 16.0;
            paw_r_rot = lerp(-22.0, -34.0, place);

            prop_tex = prop_tex_of(app.prop_switch_to);
            prop_ty = lerp(-48.0, 0.0, place) * S;
            prop_sx = lerp(1.06, 1.0, place) + cushion * 0.035;
            prop_sy = lerp(1.06, 1.0, place) - cushion * 0.03;
            prop_alpha = 1.0;

            smile_alpha = 1.0 - smoothstep(0.15, 0.85, p);
            head_ty = 0.0;
            head_rot = 0.0;
            ear_l_rot = 0.0;
            ear_r_rot = 0.0;
        }
    }

    // Welcome Splash crossfade: pure Home watercolor paper stays rock-solid while icon fades out & Home fades in!
    let splash_active = app.splash_t < 2.24;
    let home_a = if splash_active { smoothstep(1.40, 2.22, app.splash_t) } else { 1.0 };
    if splash_active {
        draw_tex_fit(a.bg_paper_pure, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    }
    if home_a > 0.005 {
        // 1. Background paper with hanging scrolls & teal tablecloth
        draw_tex_fit(a.bg_paper, 0.0, 0.0, VW, VH, col_a(255, 255, 255, home_a));

        // 2. Twin pendulum scroll tassels
        draw_rig_part(a.tassel_blue, R_TASSEL_BLUE, [287.0, 122.0], 0.0, 0.0, sway_l, col_a(255, 255, 255, home_a));
        draw_rig_part(a.tassel_red,  R_TASSEL_RED,  [864.0, 122.0], 0.0, 0.0, sway_r, col_a(255, 255, 255, home_a));

        // 3. Cat body + ears + head + expressions (clipped strictly to table rim y <= 413px while ducking/rising!)
        let (sw, sh) = screen_dims();
        let sc = (sw / VW).min(sh / VH);
        let oy = (sh - VH * sc) * 0.5;
        if clip_to_table {
            unsafe {
                ffi::BeginScissorMode(0, 0, sw as i32, (oy + 413.0 * sc) as i32);
            }
        }
        let torso_tex = if both_open && a.cat_torso_both_open.id != 0 { a.cat_torso_both_open } else { a.cat_torso };
        draw_rig_part(torso_tex, R_TORSO, [576.0, 686.0], head_tx * 0.4, cat_duck_y + breath * 0.85, 0.0, col_a(255, 255, 255, home_a));
        if rest_alpha > 0.01 {
            draw_rig_part(a.cat_paw_left, R_PAW_LEFT, [436.0, 738.0], 0.0, cat_duck_y + breath * 0.45, 0.0, col_a(255, 255, 255, rest_alpha * home_a));
        }
        draw_rig_part(a.cat_ear_left,  R_EAR_LEFT,  [442.0, 354.0], head_tx, head_ty, ear_l_rot, col_a(255, 255, 255, home_a));
        draw_rig_part(a.cat_ear_right, R_EAR_RIGHT, [712.0, 350.0], head_tx, head_ty, ear_r_rot, col_a(255, 255, 255, home_a));
        draw_rig_part(a.cat_head, R_HEAD, [576.0, 480.0], head_tx, head_ty, head_rot, col_a(255, 255, 255, home_a));
        // Seamless feathered eye expressions (mischievous squint on swipe, happy ^_^ smile on fetch & idle blink!)
        if squint_alpha > 0.01 {
            draw_expr_eyes(a.expr_eyes, 0, head_tx, head_ty, head_rot, squint_alpha * home_a);
        }
        if smile_alpha > 0.01 {
            draw_expr_eyes(a.expr_eyes, 1, head_tx, head_ty, head_rot, smile_alpha * home_a);
        }
        if clip_to_table && prop_behind_table && prop_alpha > 0.01 {
            draw_rig_part_xform(prop_tex, R_PROP, [576.0, 707.0], prop_tx, prop_ty, prop_sx, prop_sy, prop_rot, false, col_a(255, 255, 255, prop_alpha * home_a));
        }
        if clip_to_table {
            unsafe { ffi::EndScissorMode(); }
            // Crisp foreground teal tablecloth rim right across the clip seam!
            draw_rig_part(a.table_front, R_TABLE_FRONT, [576.0, 802.0], 0.0, 0.0, 0.0, col_a(255, 255, 255, home_a));
        }

        // 4. Prop (once clear above table rim) + shoulder-anchored raised paws
        if !prop_behind_table && prop_alpha > 0.01 {
            draw_rig_part_xform(prop_tex, R_PROP, [576.0, 707.0], prop_tx, prop_ty, prop_sx, prop_sy, prop_rot, false, col_a(255, 255, 255, prop_alpha * home_a));
        }
        if raised_l_alpha > 0.01 {
            draw_rig_part_xform(a.cat_paw_raised, R_PAW_RAISED, [362.0, 742.0], paw_l_dx, paw_l_dy, 1.0, 1.0, paw_l_rot, false, col_a(255, 255, 255, raised_l_alpha * home_a));
        }
        if raised_r_alpha > 0.01 {
            draw_rig_part_xform(a.cat_paw_raised, R_PAW_RAISED_R, [790.0, 742.0], paw_r_dx, paw_r_dy, 1.0, 1.0, paw_r_rot, true, col_a(255, 255, 255, raised_r_alpha * home_a));
        }
    }

    // Centered App Icon fading in & gently fading out before Home settles in
    if splash_active {
        let icon_in = smoothstep(0.06, 0.46, app.splash_t);
        let icon_out = 1.0 - smoothstep(1.22, 1.72, app.splash_t);
        let icon_a = icon_in * icon_out;
        if icon_a > 0.005 {
            let sc_icon = 0.96 + 0.04 * icon_in + 0.03 * (1.0 - icon_out);
            let sz = 198.0 * sc_icon;
            draw_tex_centered(a.app_icon, 320.0, 240.0, sz, sz, 0.0, col_a(255, 255, 255, icon_a));
        }
    }

    // Bottom-right element-style fading R36S actionable button HUD
    let ha = app.hud_hint_alpha * smoothstep(1.95, 2.25, app.splash_t);
    if ha > 0.02 {
        let cy_h = 460.0;
        let mut rx = 622.0;
        rx = draw_hud_item_face(a, rx, cy_h, "A", "進入", ha, app.hud_a_down, true);
        rx = draw_hud_item_shoulder(a, rx, cy_h, "R1", "黃曆", ha, app.hud_r1_down, true);
        rx = draw_hud_item_shoulder(a, rx, cy_h, "L1", "公曆", ha, app.hud_l1_down, true);
        let _ = draw_hud_item_dpad(a, rx, cy_h, "換法器", ha, app.hud_dpad_dir, true);
    }
}

fn draw_scroll_catpull_bg(app: &App, a: &Assets, is_red: bool, open: f32) -> f32 {
    const PULL_SPLIT: f32 = 0.54;
    let clip_opt = if is_red {
        a.anim_pull_red.as_ref().map(|c| (5u8, c))
    } else {
        a.anim_pull_blue.as_ref().map(|c| (4u8, c))
    };
    if let Some((cid, clip)) = clip_opt {
        let p = (open / PULL_SPLIT).clamp(0.0, 0.9999);
        let f_idx = (p * clip.frames.len() as f32) as usize;
        a.anim_player.draw(cid, clip, f_idx, VW, VH);
        // Composite the active table prop seamlessly onto the clean teal tablecloth!
        const R_PROP: [f32; 4] = [436.0, 590.0, 716.0, 824.0];
        let prop_tex = match app.home_prop {
            HomeProp::Divination => a.prop_compass,
            HomeProp::Tarot => a.prop_tarot,
        };
        draw_rig_part(prop_tex, R_PROP, [576.0, 707.0], 0.0, 0.0, 0.0, col(255, 255, 255, 255));
        smoothstep(PULL_SPLIT * 0.88, 1.0, open)
    } else {
        draw_tex_fit(a.bg_paper, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
        open
    }
}

fn draw_blue_scroll(app: &App, a: &Assets) {
    let open = app.scroll_open_t;
    let ink = app.scroll_ink_t;
    let unroll = if open < 0.999 {
        draw_scroll_catpull_bg(app, a, false, open)
    } else {
        1.0
    };
    if unroll <= 0.002 {
        return;
    }
    let (sw, sh) = screen_dims();
    let sc = (sw / VW).min(sh / VH);
    let oy = (sh - VH * sc) * 0.5;
    unsafe {
        ffi::BeginScissorMode(0, 0, sw as i32, (oy + VH * sc * unroll) as i32);
    }
    draw_tex_fit(a.scroll_blue_plain, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    draw_tex_fit(a.scroll_blue_art, 0.0, 0.0, VW, VH, col_a(255, 255, 255, ink));

    if ink > 0.05 {
        let (y, m, d, hr, min, sec) = current_local_datetime();
        const MON_EN: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const WDAY_EN: [&str; 7] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const ROMAN_12: [&str; 12] = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
        let silver = col_a(222, 232, 244, ink);
        let silver_muted = col_a(188, 202, 220, ink);
        let navy = col_a(16, 32, 56, 0.94 * ink);

        // Arched Gothic Title following exact quadratic Bezier medieval ribbon M 120.5,90.7 Q 195.5,62.9 270.5,90.7
        let title = format!("{y} · {}", MON_EN[(m.clamp(1, 12) - 1) as usize]);
        let chars: Vec<char> = title.chars().collect();
        let n = chars.len().max(1) as f32;
        let mut buf = [0u8; 4];
        for (idx, ch) in chars.iter().enumerate() {
            let u = 0.14 + 0.72 * ((idx as f32 + 0.5) / n);
            let inv = 1.0 - u;
            let px = inv * inv * 120.5 + 2.0 * inv * u * 195.5 + u * u * 270.5;
            let py = inv * inv * 91.0 + 2.0 * inv * u * 63.0 + u * u * 91.0;
            let dx = 2.0 * inv * (195.5 - 120.5) + 2.0 * u * (270.5 - 195.5);
            let dy = 2.0 * inv * (63.0 - 91.0) + 2.0 * u * (91.0 - 63.0);
            let rot = dy.atan2(dx).to_degrees();
            let s: &str = ch.encode_utf8(&mut buf);
            let Ok(cs) = CString::new(s) else { continue };
            let (tw, th) = measure_text(a.font_en, s, 28.0, 1.0);
            unsafe {
                ffi::DrawTextPro(
                    a.font_en,
                    cs.as_ptr(),
                    ffi::Vector2 { x: px, y: py - 5.0 },
                    ffi::Vector2 { x: tw * 0.5, y: th * 0.5 },
                    rot,
                    28.0,
                    1.0,
                    silver,
                );
            }
        }

        // Left: .blue-left { left: 44px; top: 140px; width: 268px; bottom: 38px } — enlarged crisp Grenze Gotisch!
        let wdays = ["S", "M", "T", "W", "T", "F", "S"];
        let gx0 = 44.0;
        let cw = 268.0 / 7.0; // 38.28px
        for (i, wd) in wdays.iter().enumerate() {
            draw_text_center(a.font_en, wd, gx0 + (i as f32 + 0.5) * cw, 138.0, 20.0, 0.4, silver_muted);
        }
        // Baroque top silver divider with center diamond
        unsafe {
            ffi::DrawLineEx(ffi::Vector2 { x: 48.0, y: 165.0 }, ffi::Vector2 { x: 308.0, y: 165.0 }, 1.4, col_a(216, 226, 238, 0.78 * ink));
            ffi::DrawPoly(ffi::Vector2 { x: 178.0, y: 165.0 }, 4, 4.2, 0.0, silver);
            ffi::DrawCircle(130, 165, 1.6, silver_muted);
            ffi::DrawCircle(226, 165, 1.6, silver_muted);
        }
        let first_wd = weekday_of_solar(y, m, 1) as usize;
        let max_d = days_in_solar_month(y, m) as usize;
        let ch = 39.0;
        for day in 1..=max_d {
            let slot = first_wd + day - 1;
            let r = slot / 7;
            let c = slot % 7;
            let cx = gx0 + (c as f32 + 0.5) * cw;
            let cy = 175.0 + r as f32 * ch;
            if day as u8 == d {
                draw_tex_centered(a.paw_today_stamp, cx, cy + 13.0, 62.0, 62.0, -14.0, col_a(232, 240, 248, ink * 0.94));
                draw_text_center(a.font_en, &day.to_string(), cx, cy + 1.0, 26.0, 0.4, col_a(18, 34, 60, ink));
            } else {
                draw_text_center(a.font_en, &day.to_string(), cx, cy + 1.0, 26.0, 0.4, silver);
            }
        }
        // Bottom baroque divider + emblem footer
        unsafe {
            ffi::DrawLineEx(ffi::Vector2 { x: 54.0, y: 406.0 }, ffi::Vector2 { x: 302.0, y: 406.0 }, 1.3, col_a(216, 226, 238, 0.72 * ink));
            ffi::DrawPoly(ffi::Vector2 { x: 178.0, y: 406.0 }, 4, 3.8, 0.0, silver);
        }
        let today_wd = weekday_of_solar(y, m, d) as usize;
        let month_roman = ROMAN_12[(m as usize) % 12];
        let footer = format!("{}  ·  {}  ·  {:02}:{:02}", month_roman, WDAY_EN[today_wd % 7], hr, min);
        draw_text_center(a.font_en, &footer, 178.0, 412.0, 20.0, 0.8, silver);

        // Right: Full Ornate Astrolabe Clock centered inside Baroque Wreath (cx=446, cy=272, 0.8x of 240x240 SVG)
        let cx = 446.0;
        let cy = 272.0;
        let s = 0.8;
        unsafe {
            // Top fleur-de-lis finial
            ffi::DrawPoly(ffi::Vector2 { x: cx, y: cy - 114.0 * s }, 4, 4.8, 0.0, silver);
            // 5 concentric silver dial rings matching cat-calendar.js
            ffi::DrawCircleLines(cx as i32, cy as i32, 112.0 * s, col_a(220, 230, 242, 0.92 * ink));
            ffi::DrawCircleLines(cx as i32, cy as i32, 106.0 * s, col_a(216, 226, 238, 0.58 * ink));
            ffi::DrawCircleLines(cx as i32, cy as i32, 85.0 * s, col_a(216, 226, 238, 0.52 * ink));
            ffi::DrawCircleLines(cx as i32, cy as i32, 65.0 * s, col_a(220, 230, 242, 0.86 * ink));
            ffi::DrawCircleLines(cx as i32, cy as i32, 60.0 * s, col_a(216, 226, 238, 0.36 * ink));
        }
        // 60 minute/hour ticks + 12 sector dividers + 12 Roman numerals
        for m_i in 0..60 {
            let ta = (m_i as f32 * 6.0 - 90.0).to_radians();
            let is_hr = m_i % 5 == 0;
            let r0 = if is_hr { 99.0 * s } else { 102.5 * s };
            let r1 = 106.0 * s;
            unsafe {
                ffi::DrawLineEx(
                    ffi::Vector2 { x: cx + ta.cos() * r0, y: cy + ta.sin() * r0 },
                    ffi::Vector2 { x: cx + ta.cos() * r1, y: cy + ta.sin() * r1 },
                    if is_hr { 1.7 } else { 0.85 },
                    col_a(220, 230, 242, (if is_hr { 0.92 } else { 0.48 }) * ink),
                );
            }
        }
        for i in 0..12 {
            let b_ang = ((i as f32 * 30.0 - 15.0) - 90.0).to_radians();
            unsafe {
                ffi::DrawLineEx(
                    ffi::Vector2 { x: cx + b_ang.cos() * (85.0 * s), y: cy + b_ang.sin() * (85.0 * s) },
                    ffi::Vector2 { x: cx + b_ang.cos() * (100.0 * s), y: cy + b_ang.sin() * (100.0 * s) },
                    0.8,
                    col_a(216, 226, 238, 0.42 * ink),
                );
            }
            let a_ang = (i as f32 * 30.0 - 90.0).to_radians();
            let rx = cx + a_ang.cos() * (75.0 * s);
            let ry = cy + a_ang.sin() * (75.0 * s);
            let rsz = if i % 3 == 0 { 16.0 } else { 13.5 };
            draw_text_center(a.font_en, ROMAN_12[i], rx, ry - rsz * 0.46, rsz, 0.2, silver);
        }

        // Moon Phase Aperture dome in upper inner dial
        let my = cy - 25.0;
        unsafe {
            ffi::DrawCircleSector(ffi::Vector2 { x: cx, y: cy - 12.0 }, 27.0, 180.0, 360.0, 24, navy);
            ffi::DrawCircleSectorLines(ffi::Vector2 { x: cx, y: cy - 12.0 }, 27.0, 180.0, 360.0, 24, silver);
            ffi::DrawLineEx(ffi::Vector2 { x: cx - 27.0, y: cy - 12.0 }, ffi::Vector2 { x: cx + 27.0, y: cy - 12.0 }, 1.2, silver);
            // Tiny aperture stars
            ffi::DrawCircle((cx - 17.0) as i32, (my + 5.0) as i32, 1.1, silver);
            ffi::DrawCircle((cx - 11.0) as i32, (my - 3.0) as i32, 1.3, silver);
            ffi::DrawCircle((cx + 13.0) as i32, (my - 2.0) as i32, 1.2, silver);
            ffi::DrawCircle((cx + 18.0) as i32, (my + 5.0) as i32, 1.0, silver);
            // Crescent moon disc
            ffi::DrawCircle(cx as i32, my as i32, 8.2, silver);
            ffi::DrawCircle((cx - 3.2) as i32, my as i32, 7.6, col_a(20, 38, 66, ink));
            ffi::DrawCircleLines(cx as i32, my as i32, 8.2, col_a(216, 226, 238, 0.72 * ink));
        }

        // Weekday Cartouche pill inside lower dial
        unsafe {
            ffi::DrawRectangleRounded(ffi::Rectangle { x: cx - 23.0, y: cy + 20.0, width: 46.0, height: 19.0 }, 0.5, 4, navy);
            ffi::DrawRectangleRoundedLinesEx(ffi::Rectangle { x: cx - 23.0, y: cy + 20.0, width: 46.0, height: 19.0 }, 0.5, 4, 1.2, silver);
        }
        draw_text_center(a.font_en, WDAY_EN[today_wd % 7], cx, cy + 21.5, 16.5, 0.8, silver);

        // Ornate live clock hands
        let h_ang = ((hr % 12) as f32 + min as f32 / 60.0) * 30.0_f32.to_radians() - std::f32::consts::FRAC_PI_2;
        let m_ang = (min as f32 + sec as f32 / 60.0) * 6.0_f32.to_radians() - std::f32::consts::FRAC_PI_2;
        let s_ang = (sec as f32) * 6.0_f32.to_radians() - std::f32::consts::FRAC_PI_2;
        let c_pt = ffi::Vector2 { x: cx, y: cy };
        unsafe {
            ffi::DrawLineEx(
                ffi::Vector2 { x: cx - h_ang.cos() * 6.0, y: cy - h_ang.sin() * 6.0 },
                ffi::Vector2 { x: cx + h_ang.cos() * 36.0, y: cy + h_ang.sin() * 36.0 },
                3.4,
                silver,
            );
            ffi::DrawCircle((cx + h_ang.cos() * 26.0) as i32, (cy + h_ang.sin() * 26.0) as i32, 3.0, navy);
            ffi::DrawCircleLines((cx + h_ang.cos() * 26.0) as i32, (cy + h_ang.sin() * 26.0) as i32, 3.0, silver);
            ffi::DrawLineEx(
                ffi::Vector2 { x: cx - m_ang.cos() * 8.0, y: cy - m_ang.sin() * 8.0 },
                ffi::Vector2 { x: cx + m_ang.cos() * 56.0, y: cy + m_ang.sin() * 56.0 },
                2.2,
                silver,
            );
            ffi::DrawLineEx(
                ffi::Vector2 { x: cx - s_ang.cos() * 12.0, y: cy - s_ang.sin() * 12.0 },
                ffi::Vector2 { x: cx + s_ang.cos() * 60.0, y: cy + s_ang.sin() * 60.0 },
                1.1,
                col_a(198, 212, 230, ink),
            );
            ffi::DrawCircle(cx as i32, cy as i32, 4.2, navy);
            ffi::DrawCircleLines(cx as i32, cy as i32, 4.2, silver);
            ffi::DrawCircle(cx as i32, cy as i32, 1.5, silver);
        }
        let _ = c_pt;

        // Bottom-right element-style fading button HUD (B back only)
        let ha = app.hud_hint_alpha * ink;
        if ha > 0.02 {
            let _ = draw_hud_item_face(a, 612.0, 456.0, "B", "返回", ha, app.hud_b_down, false);
        }
    }

    unsafe { ffi::EndScissorMode(); }
}

fn draw_red_scroll(app: &App, a: &Assets) {
    let open = app.scroll_open_t;
    let ink = app.scroll_ink_t;
    let unroll = if open < 0.999 {
        draw_scroll_catpull_bg(app, a, true, open)
    } else {
        1.0
    };
    if unroll <= 0.002 {
        return;
    }
    let (sw, sh) = screen_dims();
    let sc = (sw / VW).min(sh / VH);
    let oy = (sh - VH * sc) * 0.5;
    unsafe {
        ffi::BeginScissorMode(0, 0, sw as i32, (oy + VH * sc * unroll) as i32);
    }
    draw_tex_fit(a.scroll_red_plain, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    draw_tex_fit(a.scroll_red_art, 0.0, 0.0, VW, VH, col_a(255, 255, 255, ink));

    if ink > 0.05 {
        // Bottom-left animated 6-frame hand-drawn Waving Lucky Cat + Offering Fruits (left: 24, bottom: 24 -> y: 272)
        if a.lucky_cat_sheet.id != 0 {
            let frame_idx = ((app.time * 4.0) as usize) % 6;
            let fw = a.lucky_cat_sheet.width as f32 / 6.0;
            let fh = a.lucky_cat_sheet.height as f32;
            let src = ffi::Rectangle { x: frame_idx as f32 * fw, y: 0.0, width: fw, height: fh };
            let dst = ffi::Rectangle { x: 24.0, y: 272.0, width: 184.0, height: 184.0 };
            unsafe {
                ffi::DrawTexturePro(a.lucky_cat_sheet, src, dst, ffi::Vector2 { x: 0.0, y: 0.0 }, 0.0, col_a(255, 255, 255, ink));
            }
        }

        let (y, m, d, hr, min, _) = current_local_datetime();
        let alm = almanac_for_solar(y, m, d, hr);
        let gold = col_a(238, 212, 134, ink);
        let gold_dim = col_a(232, 204, 124, 0.86 * ink);
        let gold_fill = col_a(226, 195, 108, ink);
        let red_ink = col_a(158, 41, 28, ink);

        // Outer double gold frame + 4 corner ticks matching ui/index.html SVG
        unsafe {
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 13.0, y: 13.0, width: 614.0, height: 454.0 }, 2.0, gold_dim);
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 19.0, y: 19.0, width: 602.0, height: 442.0 }, 1.0, col_a(228, 198, 118, 0.52 * ink));
            ffi::DrawLineEx(ffi::Vector2 { x: 13.0, y: 30.0 }, ffi::Vector2 { x: 30.0, y: 30.0 }, 1.8, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: 30.0, y: 30.0 }, ffi::Vector2 { x: 30.0, y: 13.0 }, 1.8, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: 627.0, y: 30.0 }, ffi::Vector2 { x: 610.0, y: 30.0 }, 1.8, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: 610.0, y: 30.0 }, ffi::Vector2 { x: 610.0, y: 13.0 }, 1.8, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: 13.0, y: 450.0 }, ffi::Vector2 { x: 30.0, y: 450.0 }, 1.8, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: 30.0, y: 450.0 }, ffi::Vector2 { x: 30.0, y: 467.0 }, 1.8, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: 627.0, y: 450.0 }, ffi::Vector2 { x: 610.0, y: 450.0 }, 1.8, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: 610.0, y: 450.0 }, ffi::Vector2 { x: 610.0, y: 467.0 }, 1.8, gold_dim);
        }

        // Top-right Ganzhi bar (.red-top-bar: top 28, right 34 -> x <= 606)
        let parts: Vec<&str> = alm.ganzhi_line.split(" · ").collect();
        let yr_gz = parts.first().copied().unwrap_or(&alm.ganzhi_line);
        let md_gz = if parts.len() >= 3 { format!("{} · {}", parts[1], parts[2]) } else { String::new() };
        let seal_w = 88.0;
        unsafe {
            ffi::DrawRectangleRounded(ffi::Rectangle { x: 606.0 - seal_w, y: 29.0, width: seal_w, height: 26.0 }, 0.15, 2, gold_fill);
        }
        draw_text_center(a.font_zh_sm, "金匱黃道", 606.0 - seal_w * 0.5, 33.5, 17.0, 1.5, red_ink);
        let (yw, _) = measure_text(a.font_zh_hero, yr_gz, 26.0, 2.0);
        draw_text(a.font_zh_hero, yr_gz, 606.0 - seal_w - 12.0 - yw, 27.0, 26.0, 2.0, gold);
        let (mdw, _) = measure_text(a.font_zh_sm, &md_gz, 21.0, 2.0);
        draw_text(a.font_zh_sm, &md_gz, 606.0 - mdw, 60.0, 21.0, 2.0, gold);

        // Center-upper Date Hero (.red-date-hero: left 242, top 114, width 242 -> cx = 363)
        let hero_cx = 363.0;
        let chars: Vec<char> = alm.lunar_month_day.chars().collect();
        let split_at = chars.len().saturating_sub(2);
        let l_mon: String = chars[..split_at].iter().collect();
        let l_day: String = chars[split_at..].iter().collect();
        unsafe {
            ffi::DrawRectangleRounded(ffi::Rectangle { x: hero_cx - 56.0, y: 114.0, width: 112.0, height: 23.0 }, 0.15, 2, gold_fill);
        }
        draw_text_center(a.font_zh_sm, &format!("農曆 · {l_mon}"), hero_cx, 117.5, 15.5, 1.2, red_ink);
        draw_text_center(a.font_zh_hero, &l_day, hero_cx, 144.0, 66.0, 4.0, gold);
        draw_text_center(a.font_zh_sm, &format!("公曆 {y} 年 {m} 月 {d} 日"), hero_cx, 217.0, 16.5, 1.0, gold);
        unsafe {
            ffi::DrawLineEx(ffi::Vector2 { x: 242.0, y: 247.0 }, ffi::Vector2 { x: 484.0, y: 247.0 }, 1.6, col_a(232, 204, 124, 0.56 * ink));
        }

        // Bottom-center Almanac Rows (.red-almanac-rows: left 216, crisp 16.5px font_zh_sm)
        let rows_y = [266.0, 306.0, 346.0, 386.0];
        let rows_data = [
            ("宜", true, alm.yi),
            ("忌", true, alm.ji),
            ("煞", false, alm.chong),
            ("時", false, "吉時：丑 · 辰 · 午 · 未"),
        ];
        for (i, &(chip, is_yin, txt)) in rows_data.iter().enumerate() {
            let ry = rows_y[i];
            if is_yin {
                unsafe {
                    ffi::DrawRectangleRounded(ffi::Rectangle { x: 218.0, y: ry, width: 26.0, height: 24.0 }, 0.15, 2, gold_fill);
                }
                draw_text_center(a.font_zh_sm, chip, 231.0, ry + 3.0, 17.5, 0.0, red_ink);
            } else {
                unsafe {
                    ffi::DrawRectangleLinesEx(ffi::Rectangle { x: 218.0, y: ry, width: 26.0, height: 24.0 }, 1.6, gold);
                }
                draw_text_center(a.font_zh_sm, chip, 231.0, ry + 3.0, 17.0, 0.0, gold);
            }
            draw_text(a.font_zh_sm, txt, 252.0, ry + 3.5, 16.5, 0.6, gold);
        }

        // Right Column: Full Ancient Chinese Bronze Water Clock (銅壺滴漏) matching ui/cat-calendar.js!
        // Origin of SVG viewBox(0..118, 0..304) mapped to (ox=498, oy=100)
        let ox = 498.0;
        let oy = 100.0;
        let mins_since_zi = ((hr as i32 + 1) % 24) * 60 + min as i32;
        let shichen_idx = (mins_since_zi / 120) as usize % 12;
        let ke_idx = ((mins_since_zi % 120) / 15).clamp(0, 7) as usize;
        let day_frac = (mins_since_zi as f32 / 1440.0).clamp(0.05, 0.96);
        let cav_top = oy + 104.0;
        let cav_bot = oy + 284.0;
        let cav_h = cav_bot - cav_top;
        let water_y = cav_bot - day_frac * cav_h;
        let water_h = cav_bot - water_y;

        unsafe {
            // 1. Upper bronze drip kettle (lid finial, curved dome, trapezoid body, wave band, spout, twin side brackets)
            ffi::DrawCircle((ox + 44.0) as i32, (oy + 8.5) as i32, 2.8, gold);
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 25.0, y: oy + 16.0 }, ffi::Vector2 { x: ox + 44.0, y: oy + 11.5 }, 1.6, gold_dim);
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 44.0, y: oy + 11.5 }, ffi::Vector2 { x: ox + 63.0, y: oy + 16.0 }, 1.6, gold_dim);
            // Trapezoid kettle fill + outline
            let k_pts = [
                ffi::Vector2 { x: ox + 23.0, y: oy + 18.0 },
                ffi::Vector2 { x: ox + 28.0, y: oy + 49.0 },
                ffi::Vector2 { x: ox + 60.0, y: oy + 49.0 },
                ffi::Vector2 { x: ox + 65.0, y: oy + 18.0 },
            ];
            ffi::DrawTriangleFan(k_pts.as_ptr() as *mut ffi::Vector2, 4, col_a(232, 204, 124, 0.14 * ink));
            for i in 0..4 {
                ffi::DrawLineEx(k_pts[i], k_pts[(i + 1) % 4], 1.6, gold_dim);
            }
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 26.0, y: oy + 28.0 }, ffi::Vector2 { x: ox + 62.0, y: oy + 28.0 }, 1.0, col_a(232, 204, 124, 0.7 * ink));
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 28.0, y: oy + 38.0 }, ffi::Vector2 { x: ox + 60.0, y: oy + 38.0 }, 0.9, col_a(232, 204, 124, 0.52 * ink));
            // Spout nozzle
            ffi::DrawRectangle((ox + 41.5) as i32, (oy + 49.0) as i32, 5, 8, col_a(232, 204, 124, 0.35 * ink));
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: ox + 41.5, y: oy + 49.0, width: 5.0, height: 8.0 }, 1.2, gold_dim);
            // Twin bronze suspension brackets
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 20.0, y: oy + 20.0 }, ffi::Vector2 { x: ox + 13.0, y: oy + 46.0 }, 1.2, col_a(232, 204, 124, 0.58 * ink));
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 13.0, y: oy + 46.0 }, ffi::Vector2 { x: ox + 15.0, y: oy + 96.0 }, 1.2, col_a(232, 204, 124, 0.58 * ink));
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 68.0, y: oy + 20.0 }, ffi::Vector2 { x: ox + 75.0, y: oy + 46.0 }, 1.2, col_a(232, 204, 124, 0.58 * ink));
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 75.0, y: oy + 46.0 }, ffi::Vector2 { x: ox + 73.0, y: oy + 96.0 }, 1.2, col_a(232, 204, 124, 0.58 * ink));

            // 2. Animated falling golden water drop + surface ripple
            let drop_p = (app.time / 2.6).fract();
            if drop_p < 0.62 {
                let dp = drop_p / 0.62;
                let dy = oy + 58.0 + dp * dp * (water_y - (oy + 58.0)).min(44.0);
                ffi::DrawCircle((ox + 44.0) as i32, dy as i32, 3.0, gold);
                ffi::DrawTriangle(
                    ffi::Vector2 { x: ox + 44.0, y: dy - 5.5 },
                    ffi::Vector2 { x: ox + 41.2, y: dy - 0.5 },
                    ffi::Vector2 { x: ox + 46.8, y: dy - 0.5 },
                    gold,
                );
            } else {
                let rp = (drop_p - 0.62) / 0.38;
                ffi::DrawEllipseLines((ox + 44.0) as i32, water_y as i32, 5.0 + rp * 12.0, 2.2, col_a(240, 216, 141, (1.0 - rp) * 0.85 * ink));
            }

            // 3. Water fill inside lower receiving jar + horizontal wave lines + glowing meniscus
            ffi::DrawRectangle((ox + 18.0) as i32, water_y as i32, 52, water_h as i32, col_a(232, 204, 124, 0.28 * ink));
            let mut wy = ((water_y / 16.0).ceil() * 16.0) + 8.0;
            while wy < cav_bot - 4.0 {
                ffi::DrawLineEx(ffi::Vector2 { x: ox + 23.0, y: wy }, ffi::Vector2 { x: ox + 65.0, y: wy }, 0.8, col_a(232, 204, 124, 0.34 * ink));
                wy += 16.0;
            }
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 18.0, y: water_y }, ffi::Vector2 { x: ox + 70.0, y: water_y }, 2.0, col_a(244, 222, 146, ink));

            // 4. Floating indicator arrow rod (浮箭) + spearhead + bobber
            let rod_top = (oy + 70.0).max(water_y - 38.0);
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 44.0, y: rod_top }, ffi::Vector2 { x: ox + 44.0, y: cav_bot - 6.0 }, 1.6, gold);
            ffi::DrawTriangle(
                ffi::Vector2 { x: ox + 44.0, y: rod_top - 7.0 },
                ffi::Vector2 { x: ox + 40.5, y: rod_top + 1.0 },
                ffi::Vector2 { x: ox + 47.5, y: rod_top + 1.0 },
                gold,
            );
            ffi::DrawRectangleRounded(ffi::Rectangle { x: ox + 34.0, y: water_y - 2.5, width: 20.0, height: 5.0 }, 0.4, 2, gold_fill);

            // 5. Lower graduated jar body, rim lip, twin ear rings, and flared pedestal foot
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 14.0, y: oy + 96.0 }, ffi::Vector2 { x: ox + 74.0, y: oy + 96.0 }, 1.8, gold);
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 14.0, y: oy + 96.0 }, ffi::Vector2 { x: ox + 17.0, y: oy + 102.0 }, 1.8, gold);
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 74.0, y: oy + 96.0 }, ffi::Vector2 { x: ox + 71.0, y: oy + 102.0 }, 1.8, gold);
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: ox + 17.0, y: oy + 102.0, width: 54.0, height: 187.0 }, 1.8, gold);
            ffi::DrawCircleLines((ox + 12.5) as i32, (oy + 136.0) as i32, 4.0, gold_dim);
            ffi::DrawCircleLines((ox + 75.5) as i32, (oy + 136.0) as i32, 4.0, gold_dim);
            // Pedestal base
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 21.0, y: oy + 289.0 }, ffi::Vector2 { x: ox + 17.0, y: oy + 298.0 }, 1.6, gold);
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 17.0, y: oy + 298.0 }, ffi::Vector2 { x: ox + 71.0, y: oy + 298.0 }, 1.6, gold);
            ffi::DrawLineEx(ffi::Vector2 { x: ox + 71.0, y: oy + 298.0 }, ffi::Vector2 { x: ox + 67.0, y: oy + 289.0 }, 1.6, gold);

            // 6. Right-side water level pointer triangle
            ffi::DrawTriangle(
                ffi::Vector2 { x: ox + 71.0, y: water_y },
                ffi::Vector2 { x: ox + 79.0, y: water_y + 3.4 },
                ffi::Vector2 { x: ox + 79.0, y: water_y - 3.4 },
                gold,
            );
        }

        // 7. Full 12-Shichen vertical scale (子..亥) with current Shichen inverted gold pill!
        for i in 0..12 {
            let cy_s = cav_bot - (i as f32 + 0.5) * (cav_h / 12.0);
            let is_now = i == shichen_idx;
            unsafe {
                ffi::DrawLineEx(
                    ffi::Vector2 { x: ox + 65.0, y: cy_s },
                    ffi::Vector2 { x: ox + 71.0, y: cy_s },
                    if is_now { 1.8 } else { 1.0 },
                    col_a(232, 204, 124, (if is_now { 1.0 } else { 0.62 }) * ink),
                );
            }
            if is_now {
                unsafe {
                    ffi::DrawRectangleRounded(ffi::Rectangle { x: ox + 83.0, y: cy_s - 7.5, width: 24.0, height: 15.0 }, 0.2, 2, gold_fill);
                }
                draw_text_center(a.font_zh_sm, BRANCHES[i], ox + 95.0, cy_s - 7.0, 14.0, 0.0, red_ink);
            } else {
                draw_text_center(a.font_zh_sm, BRANCHES[i], ox + 95.0, cy_s - 6.5, 13.0, 0.0, col_a(232, 204, 124, 0.82 * ink));
            }
        }

        // 8. Bottom Shichen readout pill + caption (nudged slightly up so bottom-right HUD fits cleanly above gold frame)
        const KE_NAMES: [&str; 8] = ["初刻", "一刻", "二刻", "三刻", "四刻", "五刻", "六刻", "七刻"];
        let pill_cx = ox + 56.0;
        unsafe {
            ffi::DrawRectangleRounded(ffi::Rectangle { x: pill_cx - 44.0, y: 396.0, width: 88.0, height: 22.0 }, 0.15, 2, gold_fill);
        }
        draw_text_center(a.font_zh_sm, &format!("{}時{}", BRANCHES[shichen_idx], KE_NAMES[ke_idx]), pill_cx, 399.5, 16.0, 1.0, red_ink);
        draw_text_center(a.font_zh_sm, "明堂吉時", pill_cx, 421.0, 13.5, 1.2, gold_dim);

        // Bottom-right element-style fading button HUD cleanly inside gold frame (B back only)
        let ha = app.hud_hint_alpha * ink;
        if ha > 0.02 {
            let _ = draw_hud_item_face(a, 610.0, 447.0, "B", "返回", ha, app.hud_b_down, false);
        }
    }

    unsafe { ffi::EndScissorMode(); }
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

    // Bottom-right element-style fading R36S button HUD
    let ha = app.hud_hint_alpha;
    if ha > 0.02 {
        let cy_h = 458.0;
        let mut rx = 620.0;
        rx = draw_hud_item_face(a, rx, cy_h, "B", "返回", ha, app.hud_b_down, false);
        rx = draw_hud_item_face(a, rx, cy_h, "A", "進入", ha, app.hud_a_down, false);
        let _ = draw_hud_item_dpad(a, rx, cy_h, "選法器", ha, app.hud_dpad_dir, false);
    }
}

fn draw_bazi_wheel(app: &App, a: &Assets) {
    draw_tex_fit(a.hub_bg, 0.0, 0.0, VW, VH, col(255, 255, 255, 255));
    let u = app.bazi_unroll_t;
    let (sw, sh) = screen_dims();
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

    // Concentric mottled woodblock rings (active ring blushes bold cinnabar red while editing!)
    let rings = [(122.0, 0usize, 31.0), (94.0, 1, 47.0), (67.0, 2, 61.0), (41.0, 3, 79.0)];
    for (r, idx, seed) in rings {
        let act = app.bazi_col == idx;
        let rt = app.bazi_edit_red_t[idx];
        let ring_rgb = (
            lerp(18.0, 174.0, rt) as u8,
            lerp(15.0, 32.0, rt) as u8,
            lerp(12.0, 24.0, rt) as u8,
        );
        let bw = if act { lerp(2.6, 3.4, rt) } else { 1.15 };
        draw_woodblock_circle_rgb(cx, cy, r, bw, (if act { 0.94 } else { 0.46 }) * bg_alpha, seed, ring_rgb);
        if act {
            draw_woodblock_circle_rgb(cx, cy, r - 3.2, lerp(0.9, 1.35, rt), lerp(0.36, 0.56, rt) * bg_alpha, seed + 5.0, ring_rgb);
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
        let rt = app.bazi_edit_red_t[idx];
        let dim = app.bazi_editing && !act;
        let box_a = bg_alpha * if dim { 0.45 } else { 1.0 };

        // Smoothly interpolate charcoal black ink (18,15,12) -> rich cinnabar seal-ink red (178,30,22) while editing!
        let border_rgb = (
            lerp(18.0, 178.0, rt) as u8,
            lerp(15.0, 30.0, rt) as u8,
            lerp(12.0, 22.0, rt) as u8,
        );
        let lbl_rgb = (
            lerp(43.0, 166.0, rt) as u8,
            lerp(36.0, 32.0, rt) as u8,
            lerp(29.0, 24.0, rt) as u8,
        );
        let val_rgb = (
            lerp(17.0, 178.0, rt) as u8,
            lerp(14.0, 26.0, rt) as u8,
            lerp(11.0, 20.0, rt) as u8,
        );

        if act || rt > 0.01 {
            unsafe {
                let wash_rgb = (
                    lerp(20.0, 178.0, rt) as u8,
                    lerp(17.0, 32.0, rt) as u8,
                    lerp(14.0, 24.0, rt) as u8,
                );
                let wash_a = if act { lerp(0.085, 0.125, rt) } else { 0.085 * rt };
                ffi::DrawRectangle(
                    (x - 60.0) as i32,
                    (y - 34.0) as i32,
                    120,
                    68,
                    col_a(wash_rgb.0, wash_rgb.1, wash_rgb.2, wash_a * bg_alpha),
                );
            }
        }
        let outer_w = if act { lerp(2.2, 3.6, rt) } else { lerp(1.15, 3.6, rt) };
        let outer_a = if act { lerp(0.88, 0.98, rt) } else { lerp(0.48, 0.98, rt) };
        draw_woodblock_rect_rgb(x - 60.0, y - 34.0, 120.0, 68.0, outer_w, outer_a * box_a, seed, border_rgb);
        if act || rt > 0.02 {
            draw_woodblock_rect_rgb(
                x - 56.5, y - 30.5, 113.0, 61.0,
                lerp(0.75, 1.75, rt),
                lerp(0.34, 0.78, rt) * box_a,
                seed + 7.0,
                border_rgb,
            );
        }

        // Bold + Cinnabar Red text while editing (crisp faux-bold multi-pass stroke + subtle size lift!)
        let lbl_sz = lerp(15.0, 16.0, rt);
        let val_sz = lerp(22.0, 24.2, rt);
        let lbl_col = col_a(lbl_rgb.0, lbl_rgb.1, lbl_rgb.2, box_a);
        let val_col = col_a(val_rgb.0, val_rgb.1, val_rgb.2, box_a);
        if rt > 0.15 {
            let bold_a = box_a * (rt * 0.72);
            let lbl_bold = col_a(lbl_rgb.0, lbl_rgb.1, lbl_rgb.2, bold_a);
            let val_bold = col_a(val_rgb.0, val_rgb.1, val_rgb.2, bold_a);
            draw_text_center(a.font_zh, lbl, x - 0.55, y - 22.5, lbl_sz, 0.6, lbl_bold);
            draw_text_center(a.font_zh, lbl, x + 0.55, y - 22.5, lbl_sz, 0.6, lbl_bold);
            draw_text_center(a.font_zh, val, x - 0.75, y + 2.0, val_sz, 1.0, val_bold);
            draw_text_center(a.font_zh, val, x + 0.75, y + 2.0, val_sz, 1.0, val_bold);
            draw_text_center(a.font_zh, val, x, y + 2.0 - 0.5, val_sz, 1.0, val_bold);
        }
        draw_text_center(a.font_zh, lbl, x, y - 22.5, lbl_sz, 0.6, lbl_col);
        draw_text_center(a.font_zh, val, x, y + 2.0, val_sz, 1.0, val_col);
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
        draw_text_center(a.font_zh_sm, &preview, 320.0, 368.0, 18.0, 1.4, col_a(30, 24, 18, drum_a));
    }

    // Bottom info bar (y = 446..476): concise left state explanation + element-style flat fading R36S button hints on right!
    let left_desc = if drum_a > 0.4 {
        "公曆滾輪 · 停1.5秒自動換算"
    } else if app.bazi_editing {
        "微調模式 · 長推搖桿呼出公曆"
    } else {
        "生辰撥輪 · 農曆四柱"
    };
    draw_text(a.font_zh_sm, left_desc, 22.0, 450.0, 15.0, 0.5, col_a(34, 28, 22, 0.88));

    let ha = app.hud_hint_alpha;
    if ha > 0.02 {
        let cy_h = 458.0;
        let mut rx = 620.0;
        if drum_a > 0.4 {
            rx = draw_hud_item_face(a, rx, cy_h, "B", "退出", ha, app.hud_b_down, true);
            let _ = draw_hud_item_dpad(a, rx, cy_h, "選公曆", ha, app.hud_dpad_dir, true);
        } else if app.bazi_editing {
            rx = draw_hud_item_face(a, rx, cy_h, "B", "退出", ha, app.hud_b_down, true);
            rx = draw_hud_item_stick(a, rx, cy_h, "長推公曆", ha, app.hud_stick_active, true);
            let _ = draw_hud_item_dpad(a, rx, cy_h, "±1", ha, app.hud_dpad_dir, true);
        } else {
            rx = draw_hud_item_face(a, rx, cy_h, "B", "返回", ha, app.hud_b_down, true);
            rx = draw_hud_item_hold(a, rx, cy_h, "A", "起盤", ha, app.hud_a_down, app.bazi_cast_charge, app.time, true);
            rx = draw_hud_item_face(a, rx, cy_h, "X", "乾坤", ha, app.hud_x_down, true);
            rx = draw_hud_item_face(a, rx, cy_h, "A", "編輯", ha, app.hud_a_down && app.bazi_cast_charge < 0.05, true);
            let _ = draw_hud_item_dpad(a, rx, cy_h, "選欄", ha, app.hud_dpad_dir, true);
        }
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
                draw_text_center(a.font_zh_hero, STEMS[p.s], x + pw * 0.5, by + 64.0, 48.0, 0.0, ink);
                draw_text_center(a.font_zh, p.code, x + pw * 0.5, by + 148.0, 14.0, 0.4, col_a(33, 28, 23, w2));
                draw_text_center(a.font_zh_hero, BRANCHES[p.b], x + pw * 0.44, by + 206.0, 48.0, 0.0, ink);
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
            draw_text_center(a.font_zh_sm, "壽元水星 · 祿神羅睺 · 天馬計都", cx + cw, cy + ch * 2.0 - 22.0, 13.5, 0.6, col_a(28, 23, 19, w2));
        }
    }

    // Bottom info bar (y = 446..476): concise left summary + element-style fading R36S button hints on right!
    let info = crate::bazi_explain::explain_bazi_cell(d, app.bazi_fold, app.bazi_spread, app.bazi_chart_idx);
    let short_desc: String = format!("{} · {}", info.title, info.role).chars().take(23).collect();
    draw_text(a.font_zh_sm, &short_desc, 22.0, 450.0, 14.5, 0.4, col_a(28, 23, 18, 0.92 * w2));

    // Plain-language woodblock Xuan-paper explanation popup (press A on any cell across all 3 folds!)
    if app.bazi_popup_t > 0.01 {
        let pa = app.bazi_popup_t;
        let px = 42.0_f32;
        let py = 46.0_f32;
        let pw = 556.0_f32;
        let ph = 382.0_f32;
        unsafe {
            ffi::DrawRectangle(0, 0, VW as i32, VH as i32, col_a(18, 14, 10, 0.48 * pa));
            // Aged Xuan-paper card + crisp double woodblock ink border
            ffi::DrawRectangle(px as i32, py as i32, pw as i32, ph as i32, col_a(236, 223, 194, pa));
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: px, y: py, width: pw, height: ph }, 2.2, col_a(24, 19, 15, pa));
            ffi::DrawRectangleLinesEx(ffi::Rectangle { x: px + 4.0, y: py + 4.0, width: pw - 8.0, height: ph - 8.0 }, 1.0, col_a(24, 19, 15, 0.55 * pa));
        }
        // Header: Cell title + subtitle
        draw_text(a.font_zh, &info.title, px + 22.0, py + 18.0, 22.0, 1.0, col_a(18, 14, 10, pa));
        draw_text(a.font_zh_sm, &info.subtitle, px + 22.0, py + 46.0, 15.0, 0.6, col_a(118, 42, 24, pa));
        unsafe {
            ffi::DrawLineEx(
                ffi::Vector2 { x: px + 20.0, y: py + 70.0 },
                ffi::Vector2 { x: px + pw - 20.0, y: py + 70.0 },
                1.2,
                col_a(24, 19, 15, 0.45 * pa),
            );
        }

        let mut cy = py + 82.0;
        let body_w = pw - 44.0;
        let sections = [
            ("這格看什麼", true, info.role.as_str()),
            ("白話釋義", true, info.meaning.as_str()),
            ("行事建議", false, info.advice.as_str()),
        ];
        for (tag, filled, body) in sections {
            let tag_w = if tag.chars().count() > 4 { 88.0 } else { 74.0 };
            unsafe {
                if filled {
                    ffi::DrawRectangle(px as i32 + 22, cy as i32, tag_w as i32, 21, col_a(26, 21, 16, pa));
                } else {
                    ffi::DrawRectangleLinesEx(ffi::Rectangle { x: px + 22.0, y: cy, width: tag_w, height: 21.0 }, 1.3, col_a(118, 42, 24, pa));
                }
            }
            let tag_col = if filled { col_a(238, 224, 194, pa) } else { col_a(118, 42, 24, pa) };
            draw_text_center(a.font_zh_sm, tag, px + 22.0 + tag_w * 0.5, cy + 3.0, 14.0, 0.6, tag_col);
            cy += 27.0;
            cy = draw_text_wrapped(a.font_zh_sm, body, px + 22.0, cy, body_w, 16.0, 0.5, 23.0, col_a(24, 19, 15, pa));
            cy += 12.0;
        }
        // Subtle footer inside popup card
        draw_text_center(a.font_zh_sm, "方向鍵 切換鄰格  ·  A / B 關閉詳解", px + pw * 0.5, py + ph - 26.0, 13.5, 0.6, col_a(74, 62, 48, 0.85 * pa));
    }

    let ha = app.hud_hint_alpha * w2;
    if ha > 0.02 && app.bazi_popup_t < 0.25 {
        let cy_h = 458.0;
        let mut rx = 620.0;
        rx = draw_hud_item_face(a, rx, cy_h, "B", "撥輪", ha, app.hud_b_down, true);
        if app.bazi_fold == 1 {
            rx = draw_hud_item_face(a, rx, cy_h, "X", "換五柱", ha, app.hud_x_down, true);
        }
        rx = draw_hud_item_shoulder_pair(a, rx, cy_h, "翻折", ha, app.hud_l1_down, app.hud_r1_down, true);
        rx = draw_hud_item_face(a, rx, cy_h, "A", "釋義", ha, app.hud_a_down, true);
        let _ = draw_hud_item_dpad(a, rx, cy_h, "閱覽", ha, app.hud_dpad_dir, true);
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
                if is_yang {
                    draw_yao_bar(a, 88.0, y - 9.0, 140.0, 19.0, c, idx);
                } else {
                    draw_yao_bar(a, 88.0, y - 9.0, 61.0, 19.0, c, idx * 2);
                    draw_yao_bar(a, 167.0, y - 9.0, 61.0, 19.0, c, idx * 2 + 1);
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
                if is_yang {
                    draw_yao_bar(a, 80.0, ry + 3.0, 78.0, 15.0, c, idx);
                } else {
                    draw_yao_bar(a, 80.0, ry + 3.0, 33.0, 15.0, c, idx * 2);
                    draw_yao_bar(a, 125.0, ry + 3.0, 33.0, 15.0, c, idx * 2 + 1);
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
                draw_text(a.font_zh_sm, res.sub, 24.0, 158.0 + (1.0 - w2) * 4.0, 21.0, 1.5, col_a(22, 18, 14, w2));
                draw_text_wrapped(a.font_zh_sm, res.poem, 24.0, 198.0 + (1.0 - w3) * 4.0, 316.0, 19.0, 0.8, 30.0, col_a(18, 15, 12, w3));
            }
        }
    }

    // Bottom-right element-style flat fading R36S actionable button HUD (pure opacity fade, zero borders!)
    let ha = app.hud_hint_alpha;
    if ha > 0.02 {
        let cy_h = 458.0;
        let mut rx = 620.0;
        rx = draw_hud_item_face(a, rx, cy_h, "B", "返回", ha, app.hud_b_down, false);
        rx = draw_hud_item_face(a, rx, cy_h, "Y", "重起", ha, app.hud_y_down, false);
        let sw_lbl = if app.liuyao_sub == LiuyaoSub::Turtle { "聖杯" } else { "龜殼" };
        rx = draw_hud_item_shoulder_pair(a, rx, cy_h, sw_lbl, ha, app.hud_l1_down || app.hud_x_down, app.hud_r1_down || app.hud_x_down, false);
        if app.liuyao_sub == LiuyaoSub::Turtle && !app.liuyao_done {
            rx = draw_hud_item_hold(a, rx, cy_h, "A", "搖卦", ha, app.hud_a_down, app.shell_energy, app.time, false);
            let _ = draw_hud_item_stick(a, rx, cy_h, "搖動", ha, app.hud_stick_active, false);
        } else if app.liuyao_sub == LiuyaoSub::Shengbei {
            rx = draw_hud_item_hold(a, rx, cy_h, "A", "拋杯", ha, app.hud_a_down, app.bei_charge, app.time, false);
            let _ = draw_hud_item_stick(a, rx, cy_h, "下拉", ha, app.hud_stick_active, false);
        }
    }
}

// ── Element-Style Flat Minimalist Translucent-Grey + Pure-White R36S Button HUD (Zero Borders!) ──
fn hud_flat_grey(alpha: f32, active: bool, light_bg: bool) -> ffi::Color {
    if light_bg {
        // Warm ink-slate neutral on Xuan paper
        col_a(76, 72, 66, alpha * if active { 0.94 } else { 0.66 })
    } else {
        // Neutral translucent grey on teal desk (matches element/src/combo_hud.rs!)
        col_a(106, 114, 126, alpha * if active { 0.94 } else { 0.68 })
    }
}

fn hud_label_col(alpha: f32, light_bg: bool) -> ffi::Color {
    if light_bg {
        col_a(44, 38, 32, alpha * 0.88)
    } else {
        col_a(236, 238, 242, alpha * 0.86)
    }
}

fn draw_hud_item_face(
    a: &Assets,
    right_x: f32,
    cy: f32,
    key: &str,
    label: &str,
    alpha: f32,
    active: bool,
    light_bg: bool,
) -> f32 {
    let (lw, _) = measure_text(a.font_zh_sm, label, 13.5, 0.4);
    let lx = right_x - lw;
    let cx = lx - 14.0;
    unsafe {
        ffi::DrawCircle(cx as i32, cy as i32, 9.2, hud_flat_grey(alpha, active, light_bg));
    }
    draw_text_center(a.font_zh_sm, key, cx, cy - 6.8, 13.0, 0.0, col_a(255, 255, 255, alpha * 0.98));
    draw_text(a.font_zh_sm, label, lx, cy - 7.0, 13.5, 0.4, hud_label_col(alpha, light_bg));
    cx - 19.0
}

#[allow(clippy::too_many_arguments)]
fn draw_hud_item_hold(
    a: &Assets,
    right_x: f32,
    cy: f32,
    key: &str,
    label: &str,
    alpha: f32,
    held: bool,
    progress: f32,
    time: f32,
    light_bg: bool,
) -> f32 {
    let (lw, _) = measure_text(a.font_zh_sm, label, 13.5, 0.4);
    let lx = right_x - lw;
    let cx = lx - 16.0;
    unsafe {
        // Pure flat circular hold arc around button (zero outer track frame, matching element!)
        let arc_col = hud_flat_grey(alpha, true, light_bg);
        if progress > 0.01 {
            ffi::DrawRing(
                ffi::Vector2 { x: cx, y: cy },
                10.4,
                12.6,
                -90.0,
                -90.0 + progress.clamp(0.0, 1.0) * 360.0,
                28,
                arc_col,
            );
        } else {
            let s0 = -90.0 + (time * 120.0) % 360.0;
            ffi::DrawRing(
                ffi::Vector2 { x: cx, y: cy },
                10.5,
                12.4,
                s0,
                s0 + 112.0,
                18,
                col_a(arc_col.r, arc_col.g, arc_col.b, alpha * 0.65),
            );
        }
        ffi::DrawCircle(cx as i32, cy as i32, 9.0, hud_flat_grey(alpha, held, light_bg));
    }
    draw_text_center(a.font_zh_sm, key, cx, cy - 6.8, 13.0, 0.0, col_a(255, 255, 255, alpha * 0.98));
    draw_text(a.font_zh_sm, label, lx, cy - 7.0, 13.5, 0.4, hud_label_col(alpha, light_bg));
    cx - 21.0
}

fn draw_hud_item_shoulder(
    a: &Assets,
    right_x: f32,
    cy: f32,
    key: &str,
    label: &str,
    alpha: f32,
    active: bool,
    light_bg: bool,
) -> f32 {
    let (lw, _) = measure_text(a.font_zh_sm, label, 13.5, 0.4);
    let lx = right_x - lw;
    let cx = lx - 16.0;
    unsafe {
        ffi::DrawRectangleRounded(
            ffi::Rectangle { x: cx - 11.5, y: cy - 7.5, width: 23.0, height: 15.0 },
            0.45,
            4,
            hud_flat_grey(alpha, active, light_bg),
        );
    }
    draw_text_center(a.font_zh_sm, key, cx, cy - 6.2, 11.5, 0.0, col_a(255, 255, 255, alpha * 0.98));
    draw_text(a.font_zh_sm, label, lx, cy - 7.0, 13.5, 0.4, hud_label_col(alpha, light_bg));
    cx - 21.0
}

fn draw_hud_item_shoulder_pair(
    a: &Assets,
    right_x: f32,
    cy: f32,
    label: &str,
    alpha: f32,
    l_active: bool,
    r_active: bool,
    light_bg: bool,
) -> f32 {
    let (lw, _) = measure_text(a.font_zh_sm, label, 13.5, 0.4);
    let lx = right_x - lw;
    let rx_btn = lx - 16.0;
    let lx_btn = rx_btn - 26.0;
    unsafe {
        ffi::DrawRectangleRounded(ffi::Rectangle { x: lx_btn - 11.0, y: cy - 7.5, width: 22.0, height: 15.0 }, 0.45, 4, hud_flat_grey(alpha, l_active, light_bg));
        ffi::DrawRectangleRounded(ffi::Rectangle { x: rx_btn - 11.0, y: cy - 7.5, width: 22.0, height: 15.0 }, 0.45, 4, hud_flat_grey(alpha, r_active, light_bg));
    }
    draw_text_center(a.font_zh_sm, "L1", lx_btn, cy - 6.2, 11.5, 0.0, col_a(255, 255, 255, alpha * 0.98));
    draw_text_center(a.font_zh_sm, "R1", rx_btn, cy - 6.2, 11.5, 0.0, col_a(255, 255, 255, alpha * 0.98));
    draw_text(a.font_zh_sm, label, lx, cy - 7.0, 13.5, 0.4, hud_label_col(alpha, light_bg));
    lx_btn - 21.0
}

fn draw_hud_item_dpad(
    a: &Assets,
    right_x: f32,
    cy: f32,
    label: &str,
    alpha: f32,
    dir: Option<u8>,
    light_bg: bool,
) -> f32 {
    let (lw, _) = measure_text(a.font_zh_sm, label, 13.5, 0.4);
    let lx = right_x - lw;
    let cx = lx - 15.0;
    let c = hud_flat_grey(alpha, dir.is_some(), light_bg);
    unsafe {
        ffi::DrawRectangleRounded(ffi::Rectangle { x: cx - 10.0, y: cy - 3.4, width: 20.0, height: 6.8 }, 0.4, 2, c);
        ffi::DrawRectangleRounded(ffi::Rectangle { x: cx - 3.4, y: cy - 10.0, width: 6.8, height: 20.0 }, 0.4, 2, c);
        ffi::DrawCircle(cx as i32, cy as i32, 1.8, col_a(255, 255, 255, alpha * 0.72));
    }
    draw_text(a.font_zh_sm, label, lx, cy - 7.0, 13.5, 0.4, hud_label_col(alpha, light_bg));
    cx - 20.0
}

fn draw_hud_item_stick(
    a: &Assets,
    right_x: f32,
    cy: f32,
    label: &str,
    alpha: f32,
    active: bool,
    light_bg: bool,
) -> f32 {
    let (lw, _) = measure_text(a.font_zh_sm, label, 13.5, 0.4);
    let lx = right_x - lw;
    let cx = lx - 15.0;
    unsafe {
        ffi::DrawCircle(cx as i32, cy as i32, 8.8, hud_flat_grey(alpha, active, light_bg));
        // Subtle 4-direction micro-dots around flat stick cap
        let dot_c = hud_flat_grey(alpha, active, light_bg);
        ffi::DrawCircle(cx as i32, (cy - 11.4) as i32, 1.4, dot_c);
        ffi::DrawCircle(cx as i32, (cy + 11.4) as i32, 1.4, dot_c);
        ffi::DrawCircle((cx - 11.4) as i32, cy as i32, 1.4, dot_c);
        ffi::DrawCircle((cx + 11.4) as i32, cy as i32, 1.4, dot_c);
    }
    draw_text_center(a.font_zh_sm, "L", cx, cy - 6.6, 12.5, 0.0, col_a(255, 255, 255, alpha * 0.98));
    draw_text(a.font_zh_sm, label, lx, cy - 7.0, 13.5, 0.4, hud_label_col(alpha, light_bg));
    cx - 21.0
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
    const SLOTS3: [(f32, f32); 3] = [(222.0, 286.0), (320.0, 286.0), (418.0, 286.0)];
    const SLOT_W: f32 = 66.0;
    const SLOT_H: f32 = 127.0;

    // Subtle Hearthstone camera micro-shake on slam impact
    let shx = if app.tarot_shake_amp > 0.08 { (app.time * 93.0).sin() * app.tarot_shake_amp } else { 0.0 };
    let shy = if app.tarot_shake_amp > 0.08 { (app.time * 117.0).cos() * app.tarot_shake_amp } else { 0.0 };

    draw_tex_fit(a.tarot_desk, shx, shy, VW, VH, col(255, 255, 255, 255));

    // Diegetic Desk Props (overhead perspective + soft golden silhouette halo when hovered by Cat-Teaser Wand!)
    let hg_g = app.tarot_prop_glow[0];
    let hg_rot = app.tarot_hourglass_spin * 180.0;
    let hg_aspect = if a.tarot_hourglass.width > 0 {
        a.tarot_hourglass.height as f32 / a.tarot_hourglass.width as f32
    } else {
        1.48
    };
    let hg_w = 56.0 * (1.0 + 0.06 * hg_g);
    let hg_h = hg_w * hg_aspect;
    let (hgx, hgy) = (TAROT_HOURGLASS_POS.0 + shx, TAROT_HOURGLASS_POS.1 + shy);
    if hg_g > 0.02 {
        unsafe {
            ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
            draw_tex_centered(a.glow_orb_tex, hgx, hgy, hg_w * 2.0, hg_h * 1.65, 0.0, col_a(255, 210, 92, 0.42 * hg_g));
            ffi::EndBlendMode();
        }
    }
    draw_tex_centered(a.tarot_hourglass, hgx, hgy, hg_w, hg_h, hg_rot, col(255, 255, 255, 255));
    if hg_g > 0.05 {
        draw_text_center(a.font_zh_sm, "洗牌", hgx, hgy + hg_h * 0.5 + 4.0, 13.5, 1.5, col_a(252, 232, 168, hg_g));
    }

    let bell_g = app.tarot_prop_glow[1];
    let bell_rot = (app.tarot_bell_shake * 28.0).sin() * app.tarot_bell_shake * 14.0;
    let bell_sz = 68.0 * (1.0 + 0.06 * bell_g);
    let (bx, by) = (TAROT_BELL_POS.0 + shx, TAROT_BELL_POS.1 + shy);
    if bell_g > 0.02 {
        unsafe {
            ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
            draw_tex_centered(a.glow_orb_tex, bx, by, bell_sz * 1.9, bell_sz * 1.9, 0.0, col_a(255, 210, 92, 0.44 * bell_g));
            ffi::EndBlendMode();
        }
    }
    draw_tex_centered(a.tarot_bell, bx, by, bell_sz, bell_sz, bell_rot, col(255, 255, 255, 255));
    if bell_g > 0.05 {
        draw_text_center(a.font_zh_sm, "牌陣", bx, by + bell_sz * 0.5 + 3.0, 13.5, 1.5, col_a(252, 232, 168, bell_g));
    }

    let book_g = app.tarot_prop_glow[2].max(if app.tarot_drawn.len() >= 3 { 0.65 + 0.30 * (app.time * 3.2).sin() } else { 0.0 });
    let bw = 70.0 * (1.0 + 0.05 * app.tarot_prop_glow[2]);
    let bh = 86.0 * (1.0 + 0.05 * app.tarot_prop_glow[2]);
    let (bkx, bky) = (TAROT_BOOK_POS.0 + shx, TAROT_BOOK_POS.1 + shy);
    if book_g > 0.03 {
        draw_silhouette_halo(a.tarot_book, bkx - bw * 0.5, bky - bh * 0.5, bw, bh, book_g, 1.0);
    } else {
        draw_tex_fit(a.tarot_book, bkx - bw * 0.5, bky - bh * 0.5, bw, bh, col(255, 255, 255, 255));
    }
    if app.tarot_prop_glow[2] > 0.05 {
        draw_text_center(a.font_zh_sm, "典籍", bkx, bky + bh * 0.5 + 4.0, 13.5, 1.5, col_a(252, 232, 168, app.tarot_prop_glow[2]));
    }

    // 8 Physical LUNA Fan Cards — ALWAYS preserve arched fan angle & smooth "此消彼长" spring rise/fall!
    let draw_fan_card = |i: usize| {
        if app.tarot_fan_used[i] {
            return;
        }
        let (fx, fy, frot) = TAROT_FAN8[i];
        let lift = app.tarot_card_lift[i].clamp(0.0, 1.0);
        let rad = frot.to_radians();
        let sin_r = rad.sin();
        let cos_r = rad.cos();
        let levitate = (app.time * 2.6 + i as f32 * 0.6).sin() * 2.4 * lift;
        let pull = 24.0 * lift + levitate;
        // Slide strictly along the card's radial fan spoke (sin_r, -cos_r) while keeping fan angle `frot`!
        let x = fx + app.tarot_card_part_x[i] + sin_r * pull + shx;
        let y = fy - cos_r * pull + shy;
        let rot = frot;
        let cw = 58.0 * (1.0 + 0.22 * lift);
        let ch = 112.0 * (1.0 + 0.22 * lift);

        if lift > 0.02 {
            // 1. Fan-aligned elevated drop shadow
            draw_tex_centered(a.tarot_back, x + 2.0 * lift, y + 14.0 * lift, cw * 1.03, ch * 1.03, rot, col_a(3, 9, 13, 0.65 * lift));
            let t_now = app.time;
            let breath_wave = 0.5 + 0.5 * (t_now * 3.8).sin();
            let aura_sc = (0.94 + 0.06 * lift) * (1.0 + 0.035 * breath_wave);
            unsafe {
                ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
                // 2. Rotated volumetric golden Gaussian halo matching the tilted fan card!
                draw_tex_centered(
                    a.tarot_aura_tex,
                    x,
                    y,
                    178.0 * aura_sc,
                    256.0 * aura_sc,
                    rot,
                    col_a(255, 212, 92, (0.66 + 0.14 * breath_wave) * lift),
                );
                // 3. 20 animated counter-scrolling turbulent plasma-flame lobes rotated to hug the tilted card!
                let perim = 2.0 * (cw + ch);
                let hw = cw * 0.5;
                let hh = ch * 0.5;
                let sample_perim_rot = |s_in: f32| -> (f32, f32, f32, f32) {
                    let s = s_in.rem_euclid(perim);
                    let (lx, ly, lnx, lny) = if s < cw {
                        (-hw + s, -hh, 0.0, -1.0)
                    } else if s < cw + ch {
                        (hw, -hh + (s - cw), 1.0, 0.0)
                    } else if s < 2.0 * cw + ch {
                        (hw - (s - cw - ch), hh, 0.0, 1.0)
                    } else {
                        (-hw, hh - (s - 2.0 * cw - ch), -1.0, 0.0)
                    };
                    let wx = x + lx * cos_r - ly * sin_r;
                    let wy = y + lx * sin_r + ly * cos_r;
                    let wnx = lnx * cos_r - lny * sin_r;
                    let wny = lnx * sin_r + lny * cos_r;
                    (wx, wy, wnx, wny)
                };
                for k in 0..20 {
                    let fk = k as f32;
                    let dir = if k % 2 == 0 { 1.0 } else { -1.0 };
                    let speed = if k % 2 == 0 { 42.0 } else { 29.0 };
                    let s = (fk / 20.0) * perim + dir * t_now * speed;
                    let (px, py, nx, ny) = sample_perim_rot(s);
                    let turb = 0.5 + 0.5 * (t_now * 6.2 + fk * 1.73).sin() * (t_now * 3.9 - fk * 2.31).cos();
                    let push = 2.0 + turb * 7.2;
                    let sz = (15.0 + turb * 17.0) * (0.75 + 0.25 * lift);
                    draw_tex_centered(
                        a.glow_orb_tex,
                        px + nx * push,
                        py + ny * push - turb * 3.2,
                        sz * 1.32,
                        sz * 1.32,
                        0.0,
                        col_a(255, 146, 26, (0.24 + turb * 0.22) * lift),
                    );
                    draw_tex_centered(
                        a.glow_orb_tex,
                        px + nx * (push * 0.35),
                        py + ny * (push * 0.35),
                        sz * 0.70,
                        sz * 0.70,
                        0.0,
                        col_a(255, 236, 152, (0.26 + turb * 0.26) * lift),
                    );
                }
                // 4. Twin racing golden specular glints orbiting the rotated card perimeter
                for g_i in 0..2 {
                    let s = ((t_now * 0.55 + g_i as f32 * 0.5).fract()) * perim;
                    let (gx, gy, _, _) = sample_perim_rot(s);
                    draw_tex_centered(a.glow_orb_tex, gx, gy, 22.0, 22.0, 0.0, col_a(255, 250, 210, 0.72 * lift));
                }
                ffi::EndBlendMode();
            }
        }
        draw_tex_centered(a.tarot_back, x, y, cw, ch, rot, col(255, 255, 255, 255));
    };

    // Sort cards by lift so rising/falling "此消彼长" transitions layer cleanly under/over top cat paws!
    let mut order: [usize; 8] = [0, 1, 2, 3, 4, 5, 6, 7];
    order.sort_by(|&a_i, &b_i| {
        app.tarot_card_lift[a_i]
            .partial_cmp(&app.tarot_card_lift[b_i])
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    for &i in &order {
        if app.tarot_card_lift[i] < 0.35 {
            draw_fan_card(i);
        }
    }
    draw_tex_fit(a.tarot_paws, 183.3 + shx, shy, 275.6, 113.3, col(255, 255, 255, 255));
    for &i in &order {
        if app.tarot_card_lift[i] >= 0.35 {
            draw_fan_card(i);
        }
    }

    // 3 Exact 70:135 Gold Card Slots + Slam Bounce + Major Arcana Golden Foil Sweep!
    let spread = &TAROT_SPREADS[app.tarot_spread_idx];
    for s in 0..3 {
        let (sx, sy) = (SLOTS3[s].0 + shx, SLOTS3[s].1 + shy);
        if let Some(drawn) = app.tarot_drawn.get(s) {
            let card = &LUNA_DECK[drawn.card_idx];
            let slam_u = app.tarot_slot_slam[s];
            let slam_sc = if slam_u > 0.0 { 1.0 + (slam_u * std::f32::consts::PI).sin() * 0.08 } else { 1.0 };
            let cw = SLOT_W * slam_sc;
            let ch = SLOT_H * slam_sc;
            let is_major = drawn.card_idx < 22;
            if is_major {
                // Soft golden outer shimmer around Major Arcana
                let pulse = 0.72 + 0.28 * (app.time * 2.6 + s as f32).sin();
                unsafe {
                    ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
                    ffi::DrawRectangleRoundedLinesEx(
                        ffi::Rectangle { x: sx - cw * 0.5 - 2.5, y: sy - ch * 0.5 - 2.5, width: cw + 5.0, height: ch + 5.0 },
                        0.1,
                        4,
                        2.2,
                        col_a(255, 220, 116, 0.65 * pulse),
                    );
                    ffi::EndBlendMode();
                }
            }
            draw_luna_card_face(a, card.atlas_idx, sx, sy, cw, ch, drawn.reversed, 1.0);
            if is_major {
                // Periodic diagonal golden foil shimmer sweep across Major Arcana face
                let sweep = ((app.time * 0.22 + s as f32 * 0.31).fract() * 3.2) - 0.6;
                if (0.0..=1.0).contains(&sweep) {
                    let fx = sx - cw * 0.5 + sweep * cw;
                    unsafe {
                        ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
                        ffi::DrawLineEx(
                            ffi::Vector2 { x: fx - 8.0, y: sy - ch * 0.5 },
                            ffi::Vector2 { x: fx + 8.0, y: sy + ch * 0.5 },
                            12.0,
                            col_a(255, 242, 186, 0.24 * (sweep * std::f32::consts::PI).sin()),
                        );
                        ffi::EndBlendMode();
                    }
                }
            }
        } else {
            draw_text_center(a.font_zh_sm, spread.1[s], sx, sy - 7.0, 14.0, 2.0, col(242, 214, 144, 145));
        }
    }

    draw_text_center(a.font_zh_sm, spread.0, 320.0 + shx, 382.0 + shy, 14.0, 3.0, col(242, 218, 156, 220));

    // Parabolic 3D-flip flight animation with continuous tapered Hearthstone golden comet ribbon trail!
    if app.tarot_flight.active {
        let f = app.tarot_flight;
        let u = f.t.clamp(0.0, 1.0);
        let ease = 1.0 - (1.0 - u).powi(3);
        let x = f.start_x + (f.end_x - f.start_x) * ease;
        let y = f.start_y + (f.end_y - f.start_y) * ease - (u * std::f32::consts::PI).sin() * 54.0;
        let flip_cos = (u * std::f32::consts::PI).cos();
        let w = (SLOT_W * flip_cos.abs()).max(4.0);
        let h = SLOT_H;
        // 1. Tapered golden comet ribbon trail behind flying card
        if app.tarot_flight_trail.len() >= 2 {
            let n = app.tarot_flight_trail.len();
            unsafe {
                ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
                for i in 1..n {
                    let frac = i as f32 / n as f32;
                    let p0 = ffi::Vector2 { x: app.tarot_flight_trail[i - 1].0, y: app.tarot_flight_trail[i - 1].1 };
                    let p1 = ffi::Vector2 { x: app.tarot_flight_trail[i].0, y: app.tarot_flight_trail[i].1 };
                    ffi::DrawLineEx(p0, p1, frac * 22.0, col_a(255, 152, 28, frac * frac * 0.34));
                    ffi::DrawLineEx(p0, p1, frac * 9.0, col_a(255, 232, 138, frac * frac * 0.62));
                }
                ffi::EndBlendMode();
            }
        }
        // 2. Blazing golden charge core peaking as card reaches 90deg edge-on flip!
        let edge_peak = 1.0 - flip_cos.abs();
        unsafe {
            ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
            let core_r = 66.0 + edge_peak * 44.0;
            draw_tex_centered(a.glow_orb_tex, x, y, core_r * 2.0, core_r * 2.0, 0.0, col_a(255, 212, 92, 0.45 + edge_peak * 0.48));
            ffi::EndBlendMode();
        }
        if u < 0.5 {
            draw_tex_centered(a.tarot_back, x, y, w, h, 0.0, col(255, 255, 255, 255));
        } else {
            let card = &LUNA_DECK[f.card_idx];
            draw_luna_card_face(a, card.atlas_idx, x, y, w, h, f.reversed, 1.0);
        }
    }

    // ── FULL HEARTHSTONE GOLDEN VFX PASS (Additive Blend: God Rays, Shockwaves, Flashes, Slashes, Synthesis Beam, Embers!) ──
    unsafe {
        ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);

        // 1. Rotating Volumetric Golden God Rays (Major Arcana Pack-Opening Reveal!)
        for gr in &app.tarot_god_rays {
            let u = (gr.life / gr.max_life).clamp(0.0, 1.0);
            let env = ((u * 3.2).min(1.0) * std::f32::consts::FRAC_PI_2).sin() * (1.0 - u).powf(1.35);
            let max_len = 165.0 + u * 85.0;
            let base_rot = gr.rot + u * 0.55;
            for r in 0..gr.rays {
                let ang = base_rot + (r as f32 / gr.rays as f32) * std::f32::consts::TAU;
                let half_w = if r % 2 == 0 { 0.095 } else { 0.052 };
                let len = max_len * if r % 2 == 0 { 1.0 } else { 0.74 };
                let p0 = ffi::Vector2 { x: gr.x, y: gr.y };
                // Outer warm amber beam
                let o1 = ffi::Vector2 { x: gr.x + (ang - half_w * 1.35).cos() * len, y: gr.y + (ang - half_w * 1.35).sin() * len };
                let o2 = ffi::Vector2 { x: gr.x + (ang + half_w * 1.35).cos() * len, y: gr.y + (ang + half_w * 1.35).sin() * len };
                let outer_col = if gr.major { col_a(255, 168, 36, env * 0.16) } else { col_a(255, 160, 42, env * 0.12) };
                ffi::DrawTriangle(p0, o2, o1, outer_col);
                // Inner golden core beam
                let p1 = ffi::Vector2 { x: gr.x + (ang - half_w * 0.58).cos() * (len * 0.88), y: gr.y + (ang - half_w * 0.58).sin() * (len * 0.88) };
                let p2 = ffi::Vector2 { x: gr.x + (ang + half_w * 0.58).cos() * (len * 0.88), y: gr.y + (ang + half_w * 0.58).sin() * (len * 0.88) };
                let core_col = if gr.major { col_a(255, 240, 162, env * 0.30) } else { col_a(255, 224, 118, env * 0.22) };
                ffi::DrawTriangle(p0, p2, p1, core_col);
            }
        }

        // 2. Expanding Golden Shockwave Rings
        for rg in &app.tarot_rings {
            let u = (rg.life / rg.max_life).clamp(0.0, 1.0);
            let ease = 1.0 - (1.0 - u).powi(3);
            let rad = rg.r + (rg.max_r - rg.r) * ease;
            let a_r = (1.0 - u) * (1.0 - u) * 0.92;
            let w = rg.width * (1.0 - u * 0.6);
            let c = if rg.major { col_a(255, 240, 168, a_r) } else { col_a(255, 206, 86, a_r) };
            ffi::DrawRing(ffi::Vector2 { x: rg.x, y: rg.y }, (rad - w).max(0.0), rad, 0.0, 360.0, 36, c);
        }

        // 3. Additive Radial Impact Flashes
        for fl in &app.tarot_flashes {
            let u = (fl.life / fl.max_life).clamp(0.0, 1.0);
            let a_f = (1.0 - u) * (1.0 - u) * 0.85;
            let rad = fl.r * (0.7 + u * 0.6);
            ffi::DrawCircleGradient(ffi::Vector2 { x: fl.x, y: fl.y }, rad, col_a(255, 250, 218, a_f), col(255, 160, 24, 0));
        }

        // 4. Blinding 90deg Mid-Flip Anamorphic Cross-Flare Starburst (vertical + horizontal light blades!)
        for sl in &app.tarot_slashes {
            let u = (sl.life / sl.max_life).clamp(0.0, 1.0);
            let a_s = (u * std::f32::consts::PI).sin() * 0.96;
            let hw = 5.0 * (1.0 - u * 0.45);
            // Vertical golden light blade
            ffi::DrawRectangleGradientV(
                (sl.x - hw) as i32,
                (sl.y - sl.h * 0.5) as i32,
                (hw * 2.0) as i32,
                (sl.h * 0.5) as i32,
                col(255, 220, 120, 0),
                col_a(255, 252, 232, a_s),
            );
            ffi::DrawRectangleGradientV(
                (sl.x - hw) as i32,
                sl.y as i32,
                (hw * 2.0) as i32,
                (sl.h * 0.5) as i32,
                col_a(255, 252, 232, a_s),
                col(255, 220, 120, 0),
            );
            // Horizontal anamorphic lens-flare blade (classic Hearthstone pack-rip flash!)
            let bw = 118.0 * (0.45 + u * 0.65);
            let bh = 3.2 * (1.0 - u * 0.4);
            ffi::DrawRectangleGradientH(
                (sl.x - bw) as i32,
                (sl.y - bh) as i32,
                bw as i32,
                (bh * 2.0) as i32,
                col(255, 210, 96, 0),
                col_a(255, 252, 230, a_s * 0.85),
            );
            ffi::DrawRectangleGradientH(
                sl.x as i32,
                (sl.y - bh) as i32,
                bw as i32,
                (bh * 2.0) as i32,
                col_a(255, 252, 230, a_s * 0.85),
                col(255, 210, 96, 0),
            );
            draw_tex_centered(a.glow_orb_tex, sl.x, sl.y, 76.0, 76.0, 0.0, col_a(255, 250, 216, a_s));
        }

        // 5. Twin-Strand Crackling Golden Synthesis Arc Linking Slot 1 -> Slot 2 -> Slot 3!
        if app.tarot_beam_t > 0.01 {
            let u = 1.0 - app.tarot_beam_t;
            let a_b = (u * std::f32::consts::PI).sin() * 0.92;
            let beam_col = col_a(255, 244, 192, a_b);
            let glow_col = col_a(255, 168, 40, a_b * 0.48);
            for seg_pair in [(222.0_f32, 271.0_f32, 320.0_f32), (320.0, 369.0, 418.0)] {
                let (x0, cx_b, x2) = seg_pair;
                let mut prev = ffi::Vector2 { x: x0, y: 286.0 };
                let mut prev2 = prev;
                for k in 1..=14 {
                    let t = k as f32 / 14.0;
                    let inv = 1.0 - t;
                    let bx = inv * inv * x0 + 2.0 * inv * t * cx_b + t * t * x2;
                    let by = inv * inv * 286.0 + 2.0 * inv * t * 250.0 + t * t * 286.0;
                    let jit = (app.time * 26.0 + k as f32 * 2.1).sin() * 5.0 * (t * std::f32::consts::PI).sin();
                    let pt = ffi::Vector2 { x: bx, y: by + jit };
                    let pt2 = ffi::Vector2 { x: bx, y: by - jit * 0.75 };
                    ffi::DrawLineEx(prev, pt, 8.0, glow_col);
                    ffi::DrawLineEx(prev, pt, 2.6, beam_col);
                    ffi::DrawLineEx(prev2, pt2, 1.6, col_a(255, 216, 108, a_b * 0.72));
                    prev = pt;
                    prev2 = pt2;
                }
            }
            for &(sx, sy) in &SLOTS3 {
                draw_tex_centered(a.glow_orb_tex, sx, sy, 84.0, 84.0, 0.0, col_a(255, 230, 136, a_b * 0.65));
            }
        }

        // 6. Rising Soft Golden Embers, Tapered 4-Point Glints, Kinetic Streaks & Volumetric Wisps (using Gaussian glow_orb_tex!)
        for p in &app.tarot_particles {
            let u = (p.life / p.max_life).clamp(0.0, 1.0);
            let a_p = ((u * 4.0).min(1.0) * std::f32::consts::FRAC_PI_2).sin() * (1.0 - u);
            let rgb = match p.col_idx {
                0 => (255u8, 244u8, 190u8),
                1 => (255, 196, 62),
                2 => (255, 138, 24),
                _ => (226, 184, 255),
            };
            match p.kind {
                TarotParticleKind::Wisp => {
                    let wr = p.size * (2.2 + u * 2.4);
                    draw_tex_centered(a.glow_orb_tex, p.x, p.y, wr, wr, 0.0, col_a(255, 186, 56, a_p * 0.44));
                }
                TarotParticleKind::Star => {
                    // Soft radial halo + delicate tapered golden diamond glint (NO harsh white + crosshairs!)
                    let sz = p.size * 3.8;
                    draw_tex_centered(a.glow_orb_tex, p.x, p.y, sz, sz, 0.0, col_a(rgb.0, rgb.1, rgb.2, a_p * 0.72));
                    let r = p.size * 1.45;
                    let w = p.size * 0.34;
                    let gc = col_a(255, 246, 206, a_p * 0.85);
                    ffi::DrawTriangle(ffi::Vector2 { x: p.x, y: p.y - r }, ffi::Vector2 { x: p.x - w, y: p.y }, ffi::Vector2 { x: p.x + w, y: p.y }, gc);
                    ffi::DrawTriangle(ffi::Vector2 { x: p.x, y: p.y + r }, ffi::Vector2 { x: p.x + w, y: p.y }, ffi::Vector2 { x: p.x - w, y: p.y }, gc);
                    ffi::DrawTriangle(ffi::Vector2 { x: p.x - r, y: p.y }, ffi::Vector2 { x: p.x, y: p.y + w }, ffi::Vector2 { x: p.x, y: p.y - w }, gc);
                    ffi::DrawTriangle(ffi::Vector2 { x: p.x + r, y: p.y }, ffi::Vector2 { x: p.x, y: p.y - w }, ffi::Vector2 { x: p.x, y: p.y + w }, gc);
                }
                TarotParticleKind::Streak => {
                    ffi::DrawLineEx(
                        ffi::Vector2 { x: p.x, y: p.y },
                        ffi::Vector2 { x: p.x - p.vx * 0.045, y: p.y - p.vy * 0.045 },
                        (p.size * 0.65).max(1.2),
                        col_a(rgb.0, rgb.1, rgb.2, a_p * 0.9),
                    );
                }
                TarotParticleKind::Ember => {
                    let sz = p.size * 3.6;
                    draw_tex_centered(a.glow_orb_tex, p.x, p.y, sz, sz, 0.0, col_a(rgb.0, rgb.1, rgb.2, a_p * 0.92));
                }
            }
        }

        ffi::EndBlendMode();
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
            draw_text(a.font_zh_sm, &head, 68.0, cy, 17.5, 0.8, col_a(120, 44, 24, da));
            cy += 24.0;
            let body = if drawn.reversed { c.rev } else { c.up };
            cy = draw_text_wrapped(a.font_zh_sm, body, 68.0, cy, 504.0, 15.5, 0.4, 22.0, col_a(28, 22, 16, da));
            cy += 14.0;
        }
    }

    // Feather Cat-Teaser Wand (逗猫棒) pointer cursor — floats naturally over cards & Hourglass/Bell/Book!
    if !app.tarot_diary_open && a.tarot_wand.id != 0 {
        let w_aspect = a.tarot_wand.height as f32 / a.tarot_wand.width.max(1) as f32;
        let ww = 78.0_f32;
        let wh = ww * w_aspect;
        let kick = app.tarot_wand_click_kick;
        let rot = (app.tarot_wand_vx * 0.032).clamp(-15.0, 15.0)
            + (app.time * 3.1).sin() * 2.2
            - kick * 14.0;
        let wx = app.tarot_wand_x + kick * 2.5;
        let wy = app.tarot_wand_y + kick * 4.0;
        let src = ffi::Rectangle {
            x: 0.0,
            y: 0.0,
            width: a.tarot_wand.width as f32,
            height: a.tarot_wand.height as f32,
        };
        // Pivot directly at the top-left feather tip hotspot (0.09*ww, 0.09*wh)
        let origin = ffi::Vector2 { x: ww * 0.09, y: wh * 0.09 };
        unsafe {
            // Soft warm ambient tip glow
            ffi::BeginBlendMode(ffi::BlendMode::BLEND_ADDITIVE as i32);
            draw_tex_centered(a.glow_orb_tex, wx + 4.0, wy + 4.0, 34.0, 34.0, 0.0, col_a(255, 224, 134, 0.36));
            ffi::EndBlendMode();
            // Subtle floating drop shadow on velvet table
            ffi::DrawTexturePro(
                a.tarot_wand,
                src,
                ffi::Rectangle { x: wx + 5.0, y: wy + 8.0, width: ww, height: wh },
                origin,
                rot,
                col(4, 10, 14, 115),
            );
            // Crisp watercolor feather cat-teaser wand with fading short handle
            ffi::DrawTexturePro(
                a.tarot_wand,
                src,
                ffi::Rectangle { x: wx, y: wy, width: ww, height: wh },
                origin,
                rot,
                col(255, 255, 255, 255),
            );
        }
    }
}
