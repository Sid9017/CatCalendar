//! Complete state machine and dt-normalized 60fps physics for Cat Calendar (喵曆) on Gizlet OS.

use crate::divination_data::{
    lookup_hex, HexInfo, LUNA_DECK, SHENGBEI_OUTCOMES, TAROT_SPREADS,
};
use crate::input::{Button, Controls};
use crate::lunar::{
    compute_bazi, days_in_solar_month, lunar_to_solar, shichen_from_hour24, solar_to_lunar,
    BaziChart, BRANCHES, DAYS_TC, HOURS_SHORT, HOURS_TC, HOUR_24, MONTHS_TC, STEMS,
};
use crate::sound::{Sfx, SoundBank};

pub const SIX_SPIRITS: [&str; 6] = ["玄武", "白虎", "螣蛇", "勾陳", "朱雀", "青龍"];
pub const SIX_REL: [&str; 6] = [
    "子孫甲子水", "妻財甲寅木", "父母甲辰土", "兄弟己酉金", "父母己未土", "官鬼己巳火",
];
pub const YAO_POS: [&str; 6] = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum HomeProp {
    Divination, // Paper+Brush & Bronze Shell
    Tarot,      // LUNA 78-Card Deck
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Screen {
    Home,
    BlueScroll,
    RedScroll,
    Hub,
    BaziWheel,
    BaziChart,
    Liuyao,
    Tarot,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum LiuyaoSub {
    Turtle,
    Shengbei,
}

#[derive(Clone, Copy, Debug)]
pub struct CoinBody {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub vx: f32,
    pub vy: f32,
    pub vz: f32,
    pub rot: f32,
    pub vrot: f32,
    pub flip: f32,
    pub vflip: f32,
    pub age: f32,
    pub settled: bool,
}

#[derive(Clone, Copy, Debug)]
pub struct YaoThrow {
    pub val: u8, // 6, 7, 8, 9
    pub label: &'static str,
    pub ink_alpha: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct BeiPiece {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub vx: f32,
    pub vy: f32,
    pub vz: f32,
    pub rot: f32,
    pub vrot: f32,
    pub face_red: bool,
    pub target_red: bool,
    pub age: f32,
    pub settled: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum TarotFocus {
    Fan(usize),
    Hourglass,
    Bell,
    Book,
}

/// Shared 8-card arched Tarot fan layout (cx, cy, angle_deg).
pub const TAROT_FAN8: [(f32, f32, f32); 8] = [
    (142.0, 166.0, -25.5),
    (186.0, 146.0, -18.0),
    (234.0, 133.0, -10.5),
    (286.0, 126.0,  -3.2),
    (344.0, 126.0,   3.2),
    (396.0, 133.0,  10.5),
    (444.0, 146.0,  18.0),
    (488.0, 166.0,  25.5),
];

pub const TAROT_HOURGLASS_POS: (f32, f32) = (64.0, 213.0);
pub const TAROT_BELL_POS: (f32, f32) = (68.0, 312.0);
pub const TAROT_BOOK_POS: (f32, f32) = (571.0, 299.0);

#[derive(Clone, Copy, Debug)]
pub struct DrawnTarot {
    pub card_idx: usize,
    pub reversed: bool,
}

#[derive(Clone, Copy, Debug)]
pub struct TarotFlight {
    pub active: bool,
    pub t: f32,
    pub start_x: f32,
    pub start_y: f32,
    pub end_x: f32,
    pub end_y: f32,
    pub slot_idx: usize,
    pub card_idx: usize,
    pub reversed: bool,
    pub slashed: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum TarotParticleKind {
    Ember,
    Star,
    Streak,
    Wisp,
}

#[derive(Clone, Copy, Debug)]
pub struct TarotParticle {
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub drag: f32,
    pub size: f32,
    pub life: f32,
    pub max_life: f32,
    pub kind: TarotParticleKind,
    pub col_idx: u8, // 0=ivory-gold, 1=bright-gold, 2=amber-orange, 3=mystic-violet
}

#[derive(Clone, Copy, Debug)]
pub struct TarotRing {
    pub x: f32,
    pub y: f32,
    pub r: f32,
    pub max_r: f32,
    pub width: f32,
    pub life: f32,
    pub max_life: f32,
    pub major: bool,
}

#[derive(Clone, Copy, Debug)]
pub struct TarotFlash {
    pub x: f32,
    pub y: f32,
    pub r: f32,
    pub life: f32,
    pub max_life: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct TarotSlash {
    pub x: f32,
    pub y: f32,
    pub h: f32,
    pub life: f32,
    pub max_life: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct TarotGodRay {
    pub x: f32,
    pub y: f32,
    pub rot: f32,
    pub rays: u8,
    pub life: f32,
    pub max_life: f32,
    pub major: bool,
}

pub struct SolarDrum {
    pub open: bool,
    pub alpha: f32, // 0..1 smooth fade for drum & background blur
    pub col: usize, // 0=year, 1=month, 2=day, 3=hour
    pub values: Vec<i32>,
    pub labels: Vec<String>,
    pub idx: usize,
    pub display_pos: f32,
    pub idle_s: f32,
    pub step_cd: f32,
}

impl SolarDrum {
    fn new() -> Self {
        Self {
            open: false,
            alpha: 0.0,
            col: 0,
            values: Vec::new(),
            labels: Vec::new(),
            idx: 0,
            display_pos: 0.0,
            idle_s: 0.0,
            step_cd: 0.0,
        }
    }
}

pub struct App {
    pub time: f32,
    pub splash_t: f32, // 0..2.25 welcome splash (watercolor paper + app icon -> fade out icon -> fade in Home)
    pub screen: Screen,
    pub home_prop: HomeProp,
    pub prop_switch_active: bool,
    pub prop_switch_from: HomeProp,
    pub prop_switch_to: HomeProp,
    pub prop_switch_t: f32, // 0..1 4-phase cat prop-switch choreography
    pub prop_switch_batted: bool,
    pub scroll_open_t: f32, // 0..1 blue/red scroll unroll (0..0.54 cat-pull, 0.54..1.0 parchment unroll)
    pub scroll_ink_t: f32,  // 0..1 constellation/pearblossom + UI reveal
    pub scroll_closing: bool,
    pub crane_t: f32,       // 0..1 transition zoom
    pub crane_target: Option<Screen>,

    // Hub
    pub hub_focus_right: bool,
    pub hub_bazi_halo: f32,  // 0..1 silky 0.52s fade
    pub hub_shell_halo: f32, // 0..1 silky 0.52s fade

    // Bazi (Lunar + synced Solar)
    pub bazi_unroll_t: f32,
    pub bazi_chart_t: f32,
    pub bazi_year: i32,
    pub bazi_month: u8,
    pub bazi_is_leap: bool,
    pub bazi_day: u8,
    pub bazi_hour: usize,
    pub bazi_s_year: i32,
    pub bazi_s_month: u8,
    pub bazi_s_day: u8,
    pub bazi_s_hour: u8,
    pub bazi_is_male: bool,
    pub bazi_col: usize,
    pub bazi_editing: bool,
    pub bazi_edit_changed: bool,
    pub bazi_edit_idle_s: f32,
    pub bazi_edit_red_t: [f32; 4],
    pub bazi_fold: usize,
    pub bazi_spread: usize,
    pub bazi_chart_idx: usize,
    pub bazi_popup_open: bool,
    pub bazi_popup_t: f32,
    pub bazi_cached: BaziChart,
    pub bazi_a_hold: bool,
    pub bazi_a_time: f32,
    pub bazi_a_consumed: bool,
    pub bazi_cast_charge: f32,
    pub bazi_enter_guard: f32,
    pub edit_push_dir: i32,
    pub edit_hold_s: f32,
    pub solar_drum: SolarDrum,

    // Liuyao & Shengbei
    pub liuyao_sub: LiuyaoSub,
    pub sub_turtle_alpha: f32,   // 0.34..1.0 smooth fade
    pub sub_shengbei_alpha: f32, // 0.34..1.0 smooth fade
    pub shell_x: f32,
    pub shell_y: f32,
    pub shell_vx: f32,
    pub shell_vy: f32,
    pub shell_angle: f32,
    pub shell_energy: f32,
    pub shell_glow: f32,
    pub shell_cooldown: f32,
    pub shell_rattle_tick: f32,
    pub a_shake_locked: bool,
    pub casting_timer: f32,
    pub throws: Vec<YaoThrow>,
    pub coins: Vec<CoinBody>,
    pub liuyao_done: bool,
    pub liuyao_result_t: f32,
    pub liuyao_hex: Option<(HexInfo, Option<HexInfo>)>,
    pub liuyao_review_idx: usize,

    pub bei_charging: bool,
    pub bei_charge: f32,
    pub bei_angle: f32,
    pub bei_flying_t: f32,
    pub bei_pieces: [BeiPiece; 2],
    pub bei_result_idx: Option<usize>,
    pub bei_result_t: f32,

    // Tarot (LUNA 78-Card)
    pub tarot_spread_idx: usize,
    pub tarot_fan_cursor: usize,
    pub tarot_focus: TarotFocus,
    pub tarot_card_lift: [f32; 8],
    pub tarot_card_part_x: [f32; 8],
    pub tarot_prop_glow: [f32; 3], // [hourglass, bell, book]
    pub tarot_wand_x: f32,
    pub tarot_wand_y: f32,
    pub tarot_wand_vx: f32,
    pub tarot_wand_vy: f32,
    pub tarot_wand_free: bool,
    pub tarot_wand_click_kick: f32,
    pub tarot_fan_used: [bool; 8],
    pub tarot_fan_pool: [usize; 8],
    pub tarot_drawn: Vec<DrawnTarot>,
    pub tarot_flight: TarotFlight,
    pub tarot_diary_open: bool,
    pub tarot_diary_t: f32,
    pub tarot_hourglass_spin: f32,
    pub tarot_bell_shake: f32,
    pub tarot_particles: Vec<TarotParticle>,
    pub tarot_rings: Vec<TarotRing>,
    pub tarot_flashes: Vec<TarotFlash>,
    pub tarot_slashes: Vec<TarotSlash>,
    pub tarot_god_rays: Vec<TarotGodRay>,
    pub tarot_beam_t: f32,
    pub tarot_shake_amp: f32,
    pub tarot_slot_slam: [f32; 3],
    pub tarot_flight_trail: Vec<(f32, f32)>,

    // Element-style pure-fade bottom-right R36S actionable button HUD
    pub hud_hint_alpha: f32,
    pub hud_hint_linger: f32,
    pub hud_a_down: bool,
    pub hud_b_down: bool,
    pub hud_x_down: bool,
    pub hud_y_down: bool,
    pub hud_l1_down: bool,
    pub hud_r1_down: bool,
    pub hud_dpad_dir: Option<u8>, // 0=Up, 1=Down, 2=Left, 3=Right
    pub hud_stick_active: bool,

    // Transient bottom explain bar (auto-fades after 3.4s)
    pub explain_msg: String,
    pub explain_timer: f32, // >0 visible, fades in last 0.85s

    // Sparse random distant wind-chime / faint brass bell ambience across the entire app
    ambient_sfx_timer: f32,
    ambient_sfx_last: usize,

    // Simple deterministic PRNG seed
    rng: u64,
}

impl App {
    pub fn new() -> Self {
        let mut rng = 0x5EED_CA75_1234_9876u64;
        // Mix in current time for varied divination draws
        let (y, m, d, h, min, sec) = crate::lunar::current_local_datetime();
        rng ^= ((y as u64) << 32) ^ ((m as u64) << 24) ^ ((d as u64) << 16) ^ ((h as u64) << 12) ^ ((min as u64) << 6) ^ (sec as u64);

        let bazi_cached = compute_bazi(1997, 7, 1, 0, true);
        let mut app = Self {
            time: 0.0,
            splash_t: 0.0,
            screen: Screen::Home,
            home_prop: HomeProp::Divination,
            prop_switch_active: false,
            prop_switch_from: HomeProp::Divination,
            prop_switch_to: HomeProp::Divination,
            prop_switch_t: 1.0,
            prop_switch_batted: false,
            scroll_open_t: 0.0,
            scroll_ink_t: 0.0,
            scroll_closing: false,
            crane_t: 0.0,
            crane_target: None,

            hub_focus_right: false,
            hub_bazi_halo: 1.0,
            hub_shell_halo: 0.0,

            bazi_unroll_t: 0.0,
            bazi_chart_t: 0.0,
            bazi_year: 1997,
            bazi_month: 5,
            bazi_is_leap: false,
            bazi_day: 27,
            bazi_hour: 0,
            bazi_s_year: 1997,
            bazi_s_month: 7,
            bazi_s_day: 1,
            bazi_s_hour: 0,
            bazi_is_male: true,
            bazi_col: 0,
            bazi_editing: false,
            bazi_edit_changed: false,
            bazi_edit_idle_s: 0.0,
            bazi_edit_red_t: [0.0; 4],
            bazi_fold: 0,
            bazi_spread: 0,
            bazi_chart_idx: 0,
            bazi_popup_open: false,
            bazi_popup_t: 0.0,
            bazi_cached,
            bazi_a_hold: false,
            bazi_a_time: 0.0,
            bazi_a_consumed: false,
            bazi_cast_charge: 0.0,
            bazi_enter_guard: 0.0,
            edit_push_dir: 0,
            edit_hold_s: 0.0,
            solar_drum: SolarDrum::new(),

            liuyao_sub: LiuyaoSub::Turtle,
            sub_turtle_alpha: 1.0,
            sub_shengbei_alpha: 0.34,
            shell_x: 458.0,
            shell_y: 245.0,
            shell_vx: 0.0,
            shell_vy: 0.0,
            shell_angle: 0.0,
            shell_energy: 0.0,
            shell_glow: 0.0,
            shell_cooldown: 0.0,
            shell_rattle_tick: 0.0,
            a_shake_locked: false,
            casting_timer: 0.0,
            throws: Vec::new(),
            coins: Vec::new(),
            liuyao_done: false,
            liuyao_result_t: 0.0,
            liuyao_hex: None,
            liuyao_review_idx: 0,

            bei_charging: false,
            bei_charge: 0.0,
            bei_angle: -0.2,
            bei_flying_t: 0.0,
            bei_pieces: Self::default_bei_pieces(),
            bei_result_idx: None,
            bei_result_t: 0.0,

            tarot_spread_idx: 0,
            tarot_fan_cursor: 3,
            tarot_focus: TarotFocus::Fan(3),
            tarot_card_lift: [0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0],
            tarot_card_part_x: [0.0; 8],
            tarot_prop_glow: [0.0; 3],
            tarot_wand_x: 286.0,
            tarot_wand_y: 126.0,
            tarot_wand_vx: 0.0,
            tarot_wand_vy: 0.0,
            tarot_wand_free: false,
            tarot_wand_click_kick: 0.0,
            tarot_fan_used: [false; 8],
            tarot_fan_pool: [10, 11, 17, 20, 27, 31, 48, 58],
            tarot_drawn: Vec::new(),
            tarot_flight: TarotFlight {
                active: false,
                t: 0.0,
                start_x: 0.0,
                start_y: 0.0,
                end_x: 0.0,
                end_y: 0.0,
                slot_idx: 0,
                card_idx: 0,
                reversed: false,
                slashed: false,
            },
            tarot_diary_open: false,
            tarot_diary_t: 0.0,
            tarot_hourglass_spin: 0.0,
            tarot_bell_shake: 0.0,
            tarot_particles: Vec::with_capacity(160),
            tarot_rings: Vec::new(),
            tarot_flashes: Vec::new(),
            tarot_slashes: Vec::new(),
            tarot_god_rays: Vec::new(),
            tarot_beam_t: 0.0,
            tarot_shake_amp: 0.0,
            tarot_slot_slam: [0.0; 3],
            tarot_flight_trail: Vec::with_capacity(20),
            hud_hint_alpha: 0.0,
            hud_hint_linger: 4.5,
            hud_a_down: false,
            hud_b_down: false,
            hud_x_down: false,
            hud_y_down: false,
            hud_l1_down: false,
            hud_r1_down: false,
            hud_dpad_dir: None,
            hud_stick_active: false,

            explain_msg: String::new(),
            explain_timer: 0.0,
            ambient_sfx_timer: 11.5,
            ambient_sfx_last: 0,
            rng,
        };
        app.reshuffle_tarot();
        app
    }

    fn default_bei_pieces() -> [BeiPiece; 2] {
        [
            BeiPiece {
                x: 432.0, y: 318.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0,
                rot: -0.35, vrot: 0.0, face_red: true, target_red: true, age: 0.0, settled: true,
            },
            BeiPiece {
                x: 504.0, y: 318.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0,
                rot: 0.35, vrot: 0.0, face_red: false, target_red: false, age: 0.0, settled: true,
            },
        ]
    }

    fn rand_u32(&mut self) -> u32 {
        self.rng ^= self.rng << 13;
        self.rng ^= self.rng >> 7;
        self.rng ^= self.rng << 17;
        (self.rng >> 16) as u32
    }

    fn rand_f32(&mut self) -> f32 {
        (self.rand_u32() & 0xFFFF) as f32 / 65535.0
    }

    pub fn show_explain(&mut self, msg: impl Into<String>) {
        self.explain_msg = msg.into();
        self.explain_timer = 4.25; // 3.4s solid + 0.85s smooth fade out
    }

    pub fn hide_explain(&mut self) {
        self.explain_timer = 0.0;
    }

    fn sync_solar_from_lunar(&mut self) {
        let (sy, sm, sd) = lunar_to_solar(self.bazi_year, self.bazi_month, self.bazi_is_leap, self.bazi_day);
        self.bazi_s_year = sy;
        self.bazi_s_month = sm;
        self.bazi_s_day = sd;
        self.bazi_s_hour = HOUR_24[self.bazi_hour % 12];
        self.recompute_bazi();
    }

    fn apply_solar_to_lunar(&mut self, sy: i32, sm: u8, sd: u8, sh: u8) {
        let max_d = days_in_solar_month(sy, sm);
        let c_sd = sd.clamp(1, max_d);
        self.bazi_s_year = sy;
        self.bazi_s_month = sm;
        self.bazi_s_day = c_sd;
        self.bazi_s_hour = sh % 24;
        self.bazi_hour = shichen_from_hour24(self.bazi_s_hour);
        let l = solar_to_lunar(sy, sm, c_sd);
        self.bazi_year = l.year;
        self.bazi_month = l.month;
        self.bazi_is_leap = l.is_leap;
        self.bazi_day = l.day;
        self.recompute_bazi();
    }

    fn recompute_bazi(&mut self) {
        self.bazi_cached = compute_bazi(
            self.bazi_s_year,
            self.bazi_s_month,
            self.bazi_s_day,
            self.bazi_s_hour,
            self.bazi_is_male,
        );
    }

    fn adjust_bazi(&mut self, delta: i32, sfx: &SoundBank) {
        self.bazi_is_leap = false;
        match self.bazi_col {
            0 => self.bazi_year = (self.bazi_year + delta).clamp(1930, 2030),
            1 => self.bazi_month = (((self.bazi_month as i32 - 1 + delta).rem_euclid(12)) + 1) as u8,
            2 => self.bazi_day = (((self.bazi_day as i32 - 1 + delta).rem_euclid(30)) + 1) as u8,
            _ => self.bazi_hour = (self.bazi_hour as i32 + delta).rem_euclid(12) as usize,
        }
        self.sync_solar_from_lunar();
        sfx.play(Sfx::Tick);
    }

    fn open_solar_drum(&mut self, col: usize, sfx: &SoundBank) {
        if self.solar_drum.open {
            return;
        }
        self.sync_solar_from_lunar();
        let mut values = Vec::new();
        let mut labels = Vec::new();
        let cur: i32;
        match col {
            0 => {
                for y in 1930..=2030 {
                    values.push(y);
                    labels.push(format!("{y} 年"));
                }
                cur = self.bazi_s_year.clamp(1930, 2030);
            }
            1 => {
                for m in 1..=12 {
                    values.push(m);
                    labels.push(format!("{m:02} 月"));
                }
                cur = self.bazi_s_month as i32;
            }
            2 => {
                let max_d = days_in_solar_month(self.bazi_s_year, self.bazi_s_month) as i32;
                for d in 1..=max_d {
                    values.push(d);
                    labels.push(format!("{d:02} 日"));
                }
                cur = (self.bazi_s_day as i32).clamp(1, max_d);
            }
            _ => {
                for h in 0..24 {
                    values.push(h);
                    labels.push(format!("{h:02} 時 · {}", HOURS_SHORT[shichen_from_hour24(h as u8)]));
                }
                cur = (self.bazi_s_hour as i32).clamp(0, 23);
            }
        }
        let idx = values.iter().position(|&v| v == cur).unwrap_or(0);
        self.solar_drum.open = true;
        self.solar_drum.col = col;
        self.solar_drum.values = values;
        self.solar_drum.labels = labels;
        self.solar_drum.idx = idx;
        self.solar_drum.display_pos = idx as f32;
        self.solar_drum.idle_s = 0.0;
        self.solar_drum.step_cd = 0.08;
        sfx.play(Sfx::Tick);
    }

    fn close_solar_drum(&mut self, commit: bool, sfx: &SoundBank) {
        if !self.solar_drum.open {
            return;
        }
        if commit && !self.solar_drum.values.is_empty() {
            let (sy, sm, sd, sh) = self.solar_drum_candidate();
            self.apply_solar_to_lunar(sy, sm, sd, sh);
            // Auto-confirm back to black ink after Solar -> Lunar conversion!
            self.bazi_editing = false;
            self.bazi_edit_changed = false;
            self.bazi_edit_idle_s = 0.0;
            sfx.play(Sfx::Tick);
        }
        self.solar_drum.open = false;
        self.solar_drum.idle_s = 0.0;
        self.edit_hold_s = 0.0;
    }

    pub fn solar_drum_candidate(&self) -> (i32, u8, u8, u8) {
        let mut sy = self.bazi_s_year;
        let mut sm = self.bazi_s_month;
        let mut sd = self.bazi_s_day;
        let mut sh = self.bazi_s_hour;
        if let Some(&v) = self.solar_drum.values.get(self.solar_drum.idx) {
            match self.solar_drum.col {
                0 => sy = v,
                1 => sm = v as u8,
                2 => sd = v as u8,
                _ => sh = v as u8,
            }
        }
        sd = sd.clamp(1, days_in_solar_month(sy, sm));
        (sy, sm, sd, sh)
    }

    pub fn solar_drum_lunar_preview(&self) -> String {
        let (sy, sm, sd, sh) = self.solar_drum_candidate();
        let l = solar_to_lunar(sy, sm, sd);
        let b = compute_bazi(sy, sm, sd, sh, self.bazi_is_male);
        let leap = if l.is_leap { "閏" } else { "" };
        format!(
            "農曆 {}年 {}{} {}",
            b.natal_year_gz,
            leap,
            MONTHS_TC[(l.month.clamp(1, 12) - 1) as usize],
            format!("{}{}", DAYS_TC[(l.day.clamp(1, 30) - 1) as usize], HOURS_TC[shichen_from_hour24(sh)])
        )
    }

    fn enter_bazi_wheel(&mut self) {
        self.screen = Screen::BaziWheel;
        self.bazi_unroll_t = 0.0;
        self.bazi_editing = false;
        self.bazi_edit_changed = false;
        self.bazi_edit_idle_s = 0.0;
        self.bazi_edit_red_t = [0.0; 4];
        self.bazi_a_hold = false;
        self.bazi_a_time = 0.0;
        self.bazi_a_consumed = false;
        self.bazi_cast_charge = 0.0;
        self.bazi_enter_guard = 0.16;
        self.edit_push_dir = 0;
        self.edit_hold_s = 0.0;
        self.solar_drum.open = false;
        self.solar_drum.alpha = 0.0;
        self.hide_explain();
    }

    fn trigger_bazi_chart(&mut self, sfx: &SoundBank) {
        self.solar_drum.open = false;
        self.bazi_editing = false;
        self.bazi_a_hold = false;
        self.bazi_cast_charge = 0.0;
        self.screen = Screen::BaziChart;
        self.bazi_fold = 0;
        self.bazi_spread = 0;
        self.bazi_chart_idx = 0;
        self.bazi_chart_t = 0.0;
        self.hide_explain();
        sfx.play(Sfx::Seal);
    }

    fn reset_liuyao(&mut self, announce: bool) {
        self.throws.clear();
        self.coins.clear();
        self.shell_x = 458.0;
        self.shell_y = 245.0;
        self.shell_vx = 0.0;
        self.shell_vy = 0.0;
        self.shell_angle = 0.0;
        self.shell_energy = 0.0;
        self.shell_glow = 0.0;
        self.shell_cooldown = 0.0;
        self.casting_timer = 0.0;
        self.liuyao_done = false;
        self.liuyao_result_t = 0.0;
        self.liuyao_hex = None;
        self.bei_charging = false;
        self.bei_charge = 0.0;
        self.bei_flying_t = 0.0;
        self.bei_pieces = Self::default_bei_pieces();
        self.bei_result_idx = None;
        self.bei_result_t = 0.0;
        if announce {
            self.show_explain("案台已清淨：晃動左搖桿起第一爻。");
        }
    }

    fn spill_coins(&mut self, a_down: bool, sfx: &SoundBank) {
        if self.casting_timer > 0.0 || self.liuyao_done {
            return;
        }
        self.casting_timer = 0.76;
        self.shell_energy = 0.0;
        if a_down {
            self.a_shake_locked = true;
        }
        self.coins.clear();
        for i in 0..3 {
            let fi = i as f32;
            let r1 = self.rand_f32();
            let r2 = self.rand_f32();
            let r3 = self.rand_f32();
            let r4 = self.rand_f32();
            let r5 = self.rand_f32();
            let r6 = self.rand_f32();
            let r7 = self.rand_f32();
            let sx = self.shell_x;
            let sy = self.shell_y;
            self.coins.push(CoinBody {
                x: sx - 12.0 + fi * 16.0,
                y: sy + 40.0,
                z: 32.0 + fi * 8.0,
                vx: -1.4 - r1 * 1.2 + fi * 1.35,
                vy: 1.6 + r2 * 1.6,
                vz: 2.8 + r3 * 1.0,
                rot: r4 * 6.28,
                vrot: (r5 - 0.5) * 0.22,
                flip: r6 * 3.14,
                vflip: 0.34 + r7 * 0.12,
                age: 0.0,
                settled: false,
            });
        }
        sfx.play(Sfx::Coin);
    }

    fn finish_coin_throw(&mut self, sfx: &SoundBank) {
        for c in &mut self.coins {
            c.z = 0.0;
            c.vx = 0.0;
            c.vy = 0.0;
            c.vz = 0.0;
            c.vrot = 0.0;
            c.vflip = 0.0;
            c.flip = 0.0;
            c.settled = true;
        }
        let mut total = 0u8;
        for _ in 0..3 {
            total += if self.rand_f32() < 0.5 { 2 } else { 3 };
        }
        let label = match total {
            6 => "老陰（動）",
            7 => "少陽",
            8 => "少陰",
            _ => "老陽（動）",
        };
        self.throws.push(YaoThrow {
            val: total,
            label,
            ink_alpha: 0.0,
        });
        self.shell_cooldown = 0.42;
        if self.throws.len() >= 6 {
            self.complete_liuyao(sfx);
        } else {
            let n = crate::lunar::cn_num(self.throws.len() as i32);
            self.show_explain(format!("第{n}爻落定「{label}」"));
        }
    }

    fn complete_liuyao(&mut self, sfx: &SoundBank) {
        self.liuyao_done = true;
        self.liuyao_result_t = 0.0;
        self.liuyao_review_idx = 0;
        // Rest coins cleanly on right side separated from left text column
        self.coins = vec![
            CoinBody { x: 494.0, y: 356.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0, rot: -0.28, vrot: 0.0, flip: 0.0, vflip: 0.0, age: 1.0, settled: true },
            CoinBody { x: 544.0, y: 336.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0, rot: 0.42,  vrot: 0.0, flip: 0.0, vflip: 0.0, age: 1.0, settled: true },
            CoinBody { x: 528.0, y: 388.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0, rot: 0.14,  vrot: 0.0, flip: 0.0, vflip: 0.0, age: 1.0, settled: true },
        ];
        let mut orig_bits = 0u8;
        let mut chg_bits = 0u8;
        for (i, t) in self.throws.iter().take(6).enumerate() {
            let orig_yang = t.val == 7 || t.val == 9;
            let chg_yang = match t.val {
                9 => false,
                6 => true,
                7 => true,
                _ => false,
            };
            if orig_yang { orig_bits |= 1 << i; }
            if chg_yang { chg_bits |= 1 << i; }
        }
        let orig = lookup_hex(orig_bits);
        let chg = if orig_bits != chg_bits { Some(lookup_hex(chg_bits)) } else { None };
        let name = orig.name;
        self.liuyao_hex = Some((orig, chg));
        self.show_explain(format!("六爻已成「{name}」"));
        sfx.play(Sfx::Seal);
    }

    fn fling_shengbei(&mut self, power: f32, aim_x: f32, sfx: &SoundBank) {
        if self.bei_flying_t > 0.0 {
            return;
        }
        self.bei_charging = false;
        self.bei_charge = 0.0;
        self.bei_result_idx = None;
        self.bei_result_t = 0.0;
        self.bei_flying_t = 0.90;
        let r = self.rand_f32();
        let chosen = if r < 0.54 { 0 } else if r < 0.78 { 1 } else { 2 };
        let faces = SHENGBEI_OUTCOMES[chosen].faces;
        for i in 0..2 {
            let r1 = self.rand_f32();
            let r2 = self.rand_f32();
            let r3 = self.rand_f32();
            let p = &mut self.bei_pieces[i];
            p.x = 440.0 + (i as f32) * 54.0;
            p.y = 360.0;
            p.z = 12.0;
            p.vx = aim_x * 3.8 + (if i == 0 { -1.2 } else { 1.2 }) + (r1 - 0.5) * 1.1;
            p.vy = -(4.4 + power * 3.4) + (r2 - 0.5) * 0.9;
            p.vz = 5.8 + power * 3.4 + (i as f32) * 0.6;
            p.vrot = (if i == 0 { -1.0 } else { 1.0 }) * (0.24 + r3 * 0.18);
            p.target_red = faces[i];
            p.settled = false;
            p.age = 0.0;
        }
        // Stash chosen outcome index in a subtle way until landing
        self.bei_result_idx = Some(chosen);
        sfx.play(Sfx::Wood);
    }

    fn reshuffle_tarot(&mut self) {
        let mut deck: Vec<usize> = (0..LUNA_DECK.len()).collect();
        for i in (1..deck.len()).rev() {
            let j = (self.rand_u32() as usize) % (i + 1);
            deck.swap(i, j);
        }
        for i in 0..8 {
            self.tarot_fan_pool[i] = deck[i];
            self.tarot_fan_used[i] = false;
        }
        self.tarot_drawn.clear();
        self.tarot_fan_cursor = 3;
        self.tarot_focus = TarotFocus::Fan(3);
        self.tarot_diary_open = false;
        self.tarot_diary_t = 0.0;
        self.tarot_flight.active = false;
    }

    fn tarot_focus_anchor(focus: TarotFocus) -> (f32, f32) {
        match focus {
            TarotFocus::Fan(i) => {
                let (fx, fy, deg) = TAROT_FAN8[i.min(7)];
                let rad = deg.to_radians();
                (fx + rad.sin() * 14.0, fy - rad.cos() * 14.0)
            }
            TarotFocus::Hourglass => TAROT_HOURGLASS_POS,
            TarotFocus::Bell => TAROT_BELL_POS,
            TarotFocus::Book => TAROT_BOOK_POS,
        }
    }

    fn first_unused_fan(&self, from_right: bool) -> Option<usize> {
        if from_right {
            (0..8).rev().find(|&i| !self.tarot_fan_used[i])
        } else {
            (0..8).find(|&i| !self.tarot_fan_used[i])
        }
    }

    fn trigger_tarot_hourglass(&mut self, sfx: &SoundBank) {
        self.tarot_hourglass_spin = 1.0;
        self.emit_tarot_sand_cascade(TAROT_HOURGLASS_POS.0, TAROT_HOURGLASS_POS.1);
        self.reshuffle_tarot();
        self.show_explain("沙漏倒轉：七十八張 LUNA 牌陣已重新洗勻。");
        sfx.play(Sfx::Card);
    }

    fn trigger_tarot_bell(&mut self, sfx: &SoundBank) {
        self.tarot_spread_idx = (self.tarot_spread_idx + 1) % TAROT_SPREADS.len();
        self.tarot_bell_shake = 1.0;
        self.emit_tarot_prop_burst(TAROT_BELL_POS.0, TAROT_BELL_POS.1, 20);
        self.show_explain(format!("牌陣已切換：{}", TAROT_SPREADS[self.tarot_spread_idx].0));
        sfx.play(Sfx::Bell);
    }

    fn trigger_tarot_book(&mut self, sfx: &SoundBank) {
        if !self.tarot_drawn.is_empty() {
            self.tarot_diary_open = !self.tarot_diary_open;
            sfx.play(Sfx::Card);
        } else {
            self.emit_tarot_prop_burst(TAROT_BOOK_POS.0, TAROT_BOOK_POS.1, 14);
            self.show_explain("請先由扇面抽取牌面，再翻閱星諭典籍。");
            sfx.play(Sfx::Tick);
        }
    }

    fn draw_tarot_card(&mut self, sfx: &SoundBank) {
        if self.tarot_flight.active || self.tarot_drawn.len() >= 3 {
            return;
        }
        // Pick focused unused card or nearest unused
        let mut pick = None;
        if !self.tarot_fan_used[self.tarot_fan_cursor] {
            pick = Some(self.tarot_fan_cursor);
        } else {
            for i in 0..8 {
                if !self.tarot_fan_used[i] {
                    pick = Some(i);
                    break;
                }
            }
        }
        let Some(fan_idx) = pick else { return };
        self.tarot_fan_used[fan_idx] = true;
        let card_idx = self.tarot_fan_pool[fan_idx];
        let reversed = self.rand_f32() < 0.30;
        let slot_idx = self.tarot_drawn.len();
        let (fx, fy, fdeg) = TAROT_FAN8[fan_idx.min(7)];
        let frad = fdeg.to_radians();
        let lift = self.tarot_card_lift[fan_idx.min(7)];
        let start_x = fx + self.tarot_card_part_x[fan_idx.min(7)] + frad.sin() * (24.0 * lift);
        let start_y = fy - frad.cos() * (24.0 * lift);
        let end_x = 222.0 + slot_idx as f32 * 98.0;
        let end_y = 286.0;
        self.tarot_flight = TarotFlight {
            active: true,
            t: 0.0,
            start_x,
            start_y,
            end_x,
            end_y,
            slot_idx,
            card_idx,
            reversed,
            slashed: false,
        };
        self.tarot_flight_trail.clear();
        self.tarot_flight_trail.push((start_x, start_y));
        // Launch burst from lifted fan card
        self.emit_tarot_prop_burst(start_x, start_y, 20);
        // Move cursor to next unused card (or guide wand to Book once 3rd card is drawn!)
        if self.tarot_drawn.len() + 1 >= 3 {
            self.tarot_focus = TarotFocus::Book;
            self.tarot_wand_free = false;
        } else {
            for step in 1..=8 {
                let cand = (fan_idx + step) % 8;
                if !self.tarot_fan_used[cand] {
                    self.tarot_fan_cursor = cand;
                    self.tarot_focus = TarotFocus::Fan(cand);
                    break;
                }
            }
        }
        sfx.play(Sfx::Card);
    }

    fn spawn_tarot_particle(&mut self, p: TarotParticle) {
        if self.tarot_particles.len() < 180 {
            self.tarot_particles.push(p);
        }
    }

    fn emit_tarot_edge_embers(&mut self, cx: f32, cy: f32, w: f32, h: f32, count: usize, intensity: f32) {
        let hw = w * 0.5;
        let hh = h * 0.5;
        for _ in 0..count {
            let edge = (self.rand_f32() * 4.0) as u8;
            let t = self.rand_f32() * 2.0 - 1.0;
            let (px, py) = match edge {
                0 => (cx + t * hw, cy - hh),
                1 => (cx + hw, cy + t * hh),
                2 => (cx + t * hw, cy + hh),
                _ => (cx - hw, cy + t * hh),
            };
            let is_wisp = self.rand_f32() < 0.25;
            let r1 = self.rand_f32();
            let r2 = self.rand_f32();
            let r3 = self.rand_f32();
            let col_idx = if r3 < 0.35 { 0 } else if r3 < 0.85 { 1 } else { 2 };
            self.spawn_tarot_particle(TarotParticle {
                x: px,
                y: py,
                vx: (r1 - 0.5) * 20.0,
                vy: -(22.0 + r2 * 44.0) * intensity,
                drag: 0.96,
                size: if is_wisp { 5.0 + r1 * 6.0 } else { 1.4 + r2 * 2.4 },
                life: 0.0,
                max_life: 0.48 + r3 * 0.62,
                kind: if is_wisp {
                    TarotParticleKind::Wisp
                } else if r1 < 0.28 {
                    TarotParticleKind::Star
                } else {
                    TarotParticleKind::Ember
                },
                col_idx,
            });
        }
    }

    fn emit_tarot_prop_burst(&mut self, cx: f32, cy: f32, count: usize) {
        for i in 0..count {
            let ang = (i as f32 / count.max(1) as f32) * std::f32::consts::TAU + self.rand_f32() * 0.35;
            let spd = 48.0 + self.rand_f32() * 125.0;
            let is_streak = i % 3 == 0;
            let r1 = self.rand_f32();
            let r2 = self.rand_f32();
            self.spawn_tarot_particle(TarotParticle {
                x: cx + ang.cos() * 12.0,
                y: cy + ang.sin() * 10.0,
                vx: ang.cos() * spd,
                vy: ang.sin() * spd - 16.0,
                drag: 0.92,
                size: if is_streak { 2.2 + r1 * 2.4 } else { 1.8 + r1 * 2.6 },
                life: 0.0,
                max_life: 0.45 + r2 * 0.55,
                kind: if is_streak {
                    TarotParticleKind::Streak
                } else if i % 4 == 1 {
                    TarotParticleKind::Star
                } else {
                    TarotParticleKind::Ember
                },
                col_idx: if i % 4 == 0 { 0 } else if i % 5 == 0 { 3 } else { 1 },
            });
        }
        self.tarot_rings.push(TarotRing {
            x: cx,
            y: cy,
            r: 12.0,
            max_r: 72.0,
            width: 3.0,
            life: 0.0,
            max_life: 0.52,
            major: false,
        });
    }

    fn emit_tarot_sand_cascade(&mut self, cx: f32, cy: f32) {
        for i in 0..28 {
            let r1 = self.rand_f32();
            let r2 = self.rand_f32();
            let r3 = self.rand_f32();
            self.spawn_tarot_particle(TarotParticle {
                x: cx + (r1 - 0.5) * 18.0,
                y: cy - 22.0 + r2 * 28.0,
                vx: (r3 - 0.5) * 28.0,
                vy: 18.0 + r2 * 46.0,
                drag: 0.96,
                size: 1.5 + r1 * 2.0,
                life: 0.0,
                max_life: 0.45 + r3 * 0.42,
                kind: if i % 4 == 0 { TarotParticleKind::Star } else { TarotParticleKind::Ember },
                col_idx: if i % 2 == 0 { 0 } else { 1 },
            });
        }
    }

    fn emit_tarot_slam_vfx(&mut self, cx: f32, cy: f32, is_major: bool) {
        self.tarot_shake_amp = if is_major { 5.4 } else { 3.0 };
        self.tarot_flashes.push(TarotFlash {
            x: cx,
            y: cy,
            r: if is_major { 112.0 } else { 76.0 },
            life: 0.0,
            max_life: if is_major { 0.52 } else { 0.36 },
        });
        // Double concentric Hearthstone shockwave rings!
        self.tarot_rings.push(TarotRing {
            x: cx,
            y: cy,
            r: 14.0,
            max_r: if is_major { 138.0 } else { 94.0 },
            width: if is_major { 4.6 } else { 3.0 },
            life: 0.0,
            max_life: if is_major { 0.72 } else { 0.52 },
            major: is_major,
        });
        self.tarot_rings.push(TarotRing {
            x: cx,
            y: cy,
            r: 8.0,
            max_r: if is_major { 92.0 } else { 64.0 },
            width: 2.2,
            life: 0.0,
            max_life: 0.44,
            major: true,
        });
        // Volumetric rotating god rays (brighter & wider on Major Arcana Legendary reveals!)
        let rot = self.rand_f32() * 6.28;
        self.tarot_god_rays.push(TarotGodRay {
            x: cx,
            y: cy,
            rot,
            rays: if is_major { 12 } else { 8 },
            life: 0.0,
            max_life: if is_major { 1.35 } else { 0.75 },
            major: is_major,
        });
        self.emit_tarot_prop_burst(cx, cy, if is_major { 42 } else { 24 });
    }

    fn update_tarot_vfx(&mut self, dt: f32) {
        let step60 = dt * 60.0;
        if self.tarot_shake_amp > 0.05 {
            self.tarot_shake_amp *= 0.001_f32.powf(dt);
        } else {
            self.tarot_shake_amp = 0.0;
        }
        if self.tarot_beam_t > 0.0 {
            self.tarot_beam_t = (self.tarot_beam_t - dt / 0.95).max(0.0);
        }
        for s in &mut self.tarot_slot_slam {
            if *s > 0.0 {
                *s = (*s - dt / 0.26).max(0.0);
            }
        }

        // Ambient golden embers around lifted fan card OR hovered prop OR open diary
        if self.tarot_diary_open {
            if self.rand_f32() < 0.65 {
                self.emit_tarot_edge_embers(320.0, 240.0, 520.0, 360.0, 1, 0.72);
            }
        } else {
            if let TarotFocus::Fan(cur) = self.tarot_focus {
                if self.tarot_drawn.len() < 3 && !self.tarot_flight.active && !self.tarot_fan_used[cur] && self.tarot_card_lift[cur] > 0.35 {
                    let (fx, fy, fdeg) = TAROT_FAN8[cur.min(7)];
                    let frad = fdeg.to_radians();
                    let lift = self.tarot_card_lift[cur];
                    let hx = fx + self.tarot_card_part_x[cur] + frad.sin() * (24.0 * lift);
                    let hy = fy - frad.cos() * (24.0 * lift);
                    if self.rand_f32() < 0.85 {
                        self.emit_tarot_edge_embers(hx, hy, 68.0, 130.0, 2, 0.95);
                    }
                }
            }
            // Ambient shimmer on revealed slots
            let drawn_copy: Vec<(usize, bool)> = self.tarot_drawn.iter().enumerate().map(|(i, d)| (i, d.card_idx < 22)).collect();
            for (idx, is_major) in drawn_copy {
                if self.rand_f32() < if is_major { 0.36 } else { 0.16 } {
                    let sx = 222.0 + idx as f32 * 98.0;
                    self.emit_tarot_edge_embers(sx, 286.0, 66.0, 127.0, 1, if is_major { 0.85 } else { 0.55 });
                }
            }
        }

        // Advance particles
        let t_now = self.time;
        for p in &mut self.tarot_particles {
            p.life += dt;
            if p.drag > 0.0 {
                let d = p.drag.powf(step60);
                p.vx *= d;
                p.vy *= d;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if p.kind != TarotParticleKind::Streak {
                p.x += (t_now * 4.5 + p.y * 0.05).sin() * 12.0 * dt;
            }
        }
        self.tarot_particles.retain(|p| p.life < p.max_life);
        for rg in &mut self.tarot_rings { rg.life += dt; }
        self.tarot_rings.retain(|rg| rg.life < rg.max_life);
        for fl in &mut self.tarot_flashes { fl.life += dt; }
        self.tarot_flashes.retain(|fl| fl.life < fl.max_life);
        for sl in &mut self.tarot_slashes { sl.life += dt; }
        self.tarot_slashes.retain(|sl| sl.life < sl.max_life);
        for gr in &mut self.tarot_god_rays { gr.life += dt; }
        self.tarot_god_rays.retain(|gr| gr.life < gr.max_life);
    }

    pub fn update(&mut self, dt: f32, ctrl: &Controls, sfx: &SoundBank) {
        let dt = dt.min(0.05).max(0.001);
        let step60 = dt * 60.0;
        self.time += dt;

        // Occasional sparse distant Tibetan singing bowl strikes (every ~11–24s, soft meditative volume)
        self.ambient_sfx_timer -= dt;
        if self.ambient_sfx_timer <= 0.0 {
            let mut variant = (self.rand_u32() as usize) % 4;
            if variant == self.ambient_sfx_last {
                variant = (variant + 1) % 4;
            }
            self.ambient_sfx_last = variant;
            let pitch = 0.94 + self.rand_f32() * 0.12;
            let volume = 0.16 + self.rand_f32() * 0.10;
            sfx.play_ambient(variant, pitch, volume);
            self.ambient_sfx_timer = 11.0 + self.rand_f32() * 13.0;
        }

        // Track live pressed states & pure-fade linger for element-style bottom-right button HUD
        self.hud_a_down = ctrl.down(Button::A);
        self.hud_b_down = ctrl.down(Button::B);
        self.hud_x_down = ctrl.down(Button::X);
        self.hud_y_down = ctrl.down(Button::Y);
        self.hud_l1_down = ctrl.down(Button::L1);
        self.hud_r1_down = ctrl.down(Button::R1);
        self.hud_dpad_dir = if ctrl.down(Button::Up) {
            Some(0)
        } else if ctrl.down(Button::Down) {
            Some(1)
        } else if ctrl.down(Button::Left) {
            Some(2)
        } else if ctrl.down(Button::Right) {
            Some(3)
        } else {
            None
        };
        let (slx, sly) = ctrl.stick();
        self.hud_stick_active = slx.hypot(sly) > 0.25;
        let any_activity = self.hud_a_down
            || self.hud_b_down
            || self.hud_x_down
            || self.hud_y_down
            || self.hud_l1_down
            || self.hud_r1_down
            || self.hud_dpad_dir.is_some()
            || self.hud_stick_active;
        if any_activity {
            self.hud_hint_linger = 4.2;
        } else if self.hud_hint_linger > 0.0 {
            self.hud_hint_linger = (self.hud_hint_linger - dt).max(0.0);
        }
        let target_hud_a = if self.hud_hint_linger > 0.0 { 1.0 } else { 0.26 };
        let hud_rate = if target_hud_a > self.hud_hint_alpha { dt / 0.20 } else { dt / 0.65 };
        self.hud_hint_alpha += (target_hud_a - self.hud_hint_alpha).clamp(-hud_rate, hud_rate);

        if self.explain_timer > 0.0 {
            self.explain_timer = (self.explain_timer - dt).max(0.0);
        }

        // Smooth camera crane transition
        if let Some(target) = self.crane_target {
            self.crane_t += dt / 0.42;
            if self.crane_t >= 1.0 {
                self.crane_t = 0.0;
                self.crane_target = None;
                self.screen = target;
                self.hud_hint_linger = 4.5;
                if target == Screen::Hub {
                    self.hub_focus_right = false;
                    self.hub_bazi_halo = 1.0;
                    self.hub_shell_halo = 0.0;
                }
            }
            return;
        }

        match self.screen {
            Screen::Home => {
                // Welcome splash choreography: pure watercolor paper + App Icon -> fade out icon -> fade in Home
                if self.splash_t < 2.25 {
                    let prev_s = self.splash_t;
                    self.splash_t = (self.splash_t + dt).min(2.25);
                    if prev_s < 0.28 && self.splash_t >= 0.28 {
                        // Soft welcoming Tibetan singing bowl strike on app open
                        sfx.play_ambient(1, 1.0, 0.22);
                    }
                    if ctrl.pressed(Button::A) && self.splash_t < 1.35 {
                        self.splash_t = 1.35;
                    }
                    if self.splash_t < 2.05 {
                        return;
                    }
                }
                if self.prop_switch_active {
                    // Full 48fps toss (1.104s) + fetch (1.438s) = 2.54s crisp hand-drawn cat animation
                    self.prop_switch_t += dt / 2.25;
                    if !self.prop_switch_batted && self.prop_switch_t >= 0.14 {
                        self.prop_switch_batted = true;
                        sfx.play(Sfx::Card);
                    }
                    if self.prop_switch_t >= 0.4344 {
                        self.home_prop = self.prop_switch_to;
                    }
                    if self.prop_switch_t >= 1.0 {
                        self.prop_switch_t = 1.0;
                        self.prop_switch_active = false;
                        self.home_prop = self.prop_switch_to;
                        sfx.play(Sfx::Tick);
                    }
                    return;
                }
                if ctrl.pressed(Button::L1) || ctrl.pressed(Button::L2) {
                    self.screen = Screen::BlueScroll;
                    self.scroll_open_t = 0.0;
                    self.scroll_ink_t = 0.0;
                    self.scroll_closing = false;
                    sfx.play(Sfx::Card);
                } else if ctrl.pressed(Button::R1) || ctrl.pressed(Button::R2) {
                    self.screen = Screen::RedScroll;
                    self.scroll_open_t = 0.0;
                    self.scroll_ink_t = 0.0;
                    self.scroll_closing = false;
                    sfx.play(Sfx::Card);
                } else if ctrl.pressed(Button::Left) || ctrl.pressed(Button::Right) {
                    let next = match self.home_prop {
                        HomeProp::Divination => HomeProp::Tarot,
                        HomeProp::Tarot => HomeProp::Divination,
                    };
                    self.prop_switch_from = self.home_prop;
                    self.prop_switch_to = next;
                    self.prop_switch_t = 0.0;
                    self.prop_switch_active = true;
                    self.prop_switch_batted = false;
                    sfx.play(Sfx::Tick);
                } else if ctrl.pressed(Button::A) {
                    self.crane_t = 0.0;
                    self.crane_target = Some(match self.home_prop {
                        HomeProp::Divination => Screen::Hub,
                        HomeProp::Tarot => Screen::Tarot,
                    });
                    sfx.play(Sfx::Tick);
                }
            }

            Screen::BlueScroll | Screen::RedScroll => {
                if self.scroll_closing {
                    self.scroll_ink_t = (self.scroll_ink_t - dt / 0.18).max(0.0);
                    self.scroll_open_t = (self.scroll_open_t - dt / 0.72).max(0.0);
                    if self.scroll_open_t <= 0.0 {
                        self.scroll_closing = false;
                        self.screen = Screen::Home;
                    }
                } else {
                    self.scroll_open_t = (self.scroll_open_t + dt / 1.18).min(1.0);
                    if self.scroll_open_t >= 0.88 {
                        self.scroll_ink_t = (self.scroll_ink_t + dt / 0.72).min(1.0);
                    }
                    if ctrl.pressed(Button::B) {
                        self.scroll_closing = true;
                        sfx.play(Sfx::Card);
                    }
                }
            }

            Screen::Hub => {
                let (lx, _) = ctrl.stick();
                if ctrl.pressed(Button::Left) || lx < -0.48 {
                    if self.hub_focus_right {
                        self.hub_focus_right = false;
                        sfx.play(Sfx::Tick);
                    }
                } else if ctrl.pressed(Button::Right) || lx > 0.48 {
                    if !self.hub_focus_right {
                        self.hub_focus_right = true;
                        sfx.play(Sfx::Tick);
                    }
                }
                // Silky 0.52s crossfade of true-silhouette warm golden halos
                let rate = dt / 0.52;
                let tb = if self.hub_focus_right { 0.0 } else { 1.0 };
                let ts = if self.hub_focus_right { 1.0 } else { 0.0 };
                self.hub_bazi_halo += (tb - self.hub_bazi_halo).clamp(-rate, rate);
                self.hub_shell_halo += (ts - self.hub_shell_halo).clamp(-rate, rate);

                if ctrl.pressed(Button::A) {
                    if !self.hub_focus_right {
                        self.enter_bazi_wheel();
                    } else {
                        self.screen = Screen::Liuyao;
                        self.reset_liuyao(false);
                    }
                    sfx.play(Sfx::Tick);
                } else if ctrl.pressed(Button::B) {
                    self.crane_t = 0.0;
                    self.crane_target = Some(Screen::Home);
                    sfx.play(Sfx::Tick);
                }
            }

            Screen::BaziWheel => {
                self.bazi_unroll_t = (self.bazi_unroll_t + dt / 0.52).min(1.0);
                self.bazi_enter_guard = (self.bazi_enter_guard - dt).max(0.0);

                // Smooth Solar drum & background blur fade
                let target_a = if self.solar_drum.open { 1.0 } else { 0.0 };
                self.solar_drum.alpha += (target_a - self.solar_drum.alpha).clamp(-dt / 0.34, dt / 0.34);

                // Smooth 160ms ink transition between bold cinnabar red (editing) and confirmed black ink
                for i in 0..4 {
                    let tgt = if self.bazi_editing && self.bazi_col == i { 1.0 } else { 0.0 };
                    self.bazi_edit_red_t[i] += (tgt - self.bazi_edit_red_t[i]).clamp(-dt / 0.16, dt / 0.16);
                }

                // B button: close drum -> exit edit -> back to hub
                if ctrl.pressed(Button::B) {
                    if self.solar_drum.open {
                        self.close_solar_drum(false, sfx);
                        sfx.play(Sfx::Tick);
                    } else if self.bazi_editing {
                        self.bazi_editing = false;
                        self.bazi_edit_changed = false;
                        self.bazi_edit_idle_s = 0.0;
                        self.edit_push_dir = 0;
                        self.edit_hold_s = 0.0;
                        sfx.play(Sfx::Tick);
                    } else {
                        self.screen = Screen::Hub;
                        sfx.play(Sfx::Tick);
                    }
                    return;
                }

                if ctrl.pressed(Button::X) && !self.solar_drum.open {
                    self.bazi_is_male = !self.bazi_is_male;
                    self.recompute_bazi();
                    sfx.play(Sfx::Tick);
                }
                if ctrl.pressed(Button::Y) {
                    self.close_solar_drum(false, sfx);
                    self.bazi_year = 1997;
                    self.bazi_month = 5;
                    self.bazi_is_leap = false;
                    self.bazi_day = 27;
                    self.bazi_hour = 0;
                    self.bazi_is_male = true;
                    self.sync_solar_from_lunar();
                    sfx.play(Sfx::Tick);
                }

                // A press / long-press (0.55s) to cast, short press to toggle edit
                if ctrl.pressed(Button::A) && self.bazi_enter_guard <= 0.0 {
                    if self.solar_drum.open {
                        self.close_solar_drum(true, sfx);
                        self.bazi_a_consumed = true;
                    } else {
                        self.bazi_a_hold = true;
                        self.bazi_a_time = 0.0;
                        self.bazi_a_consumed = false;
                    }
                }
                if self.bazi_a_hold && ctrl.down(Button::A) && !self.bazi_a_consumed && !self.solar_drum.open {
                    self.bazi_a_time += dt;
                    self.bazi_cast_charge = ((self.bazi_a_time - 0.10) / 0.45).clamp(0.0, 1.0);
                    if self.bazi_a_time >= 0.55 {
                        self.bazi_a_consumed = true;
                        self.bazi_a_hold = false;
                        self.bazi_cast_charge = 0.0;
                        self.trigger_bazi_chart(sfx);
                        return;
                    }
                } else if !ctrl.down(Button::A) && self.bazi_a_hold {
                    let short_tap = !self.bazi_a_consumed && !self.solar_drum.open;
                    self.bazi_a_hold = false;
                    self.bazi_a_time = 0.0;
                    self.bazi_a_consumed = false;
                    self.bazi_cast_charge = 0.0;
                    if short_tap {
                        self.bazi_editing = !self.bazi_editing;
                        self.bazi_edit_changed = false;
                        self.bazi_edit_idle_s = 0.0;
                        self.edit_push_dir = 0;
                        self.edit_hold_s = 0.0;
                        sfx.play(Sfx::Tick);
                    }
                } else if self.bazi_cast_charge > 0.0 && !self.bazi_a_hold {
                    self.bazi_cast_charge = (self.bazi_cast_charge - dt * 5.0).max(0.0);
                }

                let (_, ly) = ctrl.stick();
                let stick_dir = if ly < -0.36 { -1 } else if ly > 0.36 { 1 } else { 0 };
                let btn_dir = if ctrl.down(Button::Up) { -1 } else if ctrl.down(Button::Down) { 1 } else { 0 };
                let active_dir = if stick_dir != 0 { stick_dir } else { btn_dir };

                if self.solar_drum.open {
                    let ease = 1.0 - 0.70_f32.powf(step60);
                    self.solar_drum.display_pos += (self.solar_drum.idx as f32 - self.solar_drum.display_pos) * ease;
                    if active_dir != 0 {
                        self.solar_drum.idle_s = 0.0;
                        self.solar_drum.step_cd -= dt;
                        if self.solar_drum.step_cd <= 0.0 && !self.solar_drum.values.is_empty() {
                            let max_i = self.solar_drum.values.len() - 1;
                            let next = (self.solar_drum.idx as i32 + active_dir).clamp(0, max_i as i32) as usize;
                            if next != self.solar_drum.idx {
                                self.solar_drum.idx = next;
                                sfx.play(Sfx::Tick);
                            }
                            let mag = if stick_dir != 0 { ly.abs() } else { 1.0 };
                            self.solar_drum.step_cd = if mag > 0.82 { 0.075 } else if mag > 0.58 { 0.12 } else { 0.18 };
                        }
                    } else {
                        self.solar_drum.step_cd = 0.0;
                        self.solar_drum.idle_s += dt;
                        // 1.5s dwell auto-exit & Solar -> Lunar conversion!
                        if self.solar_drum.idle_s >= 1.5 {
                            self.close_solar_drum(true, sfx);
                        }
                    }
                } else if self.bazi_editing {
                    // Left/Right while editing immediately confirms & hops to adjacent column!
                    if ctrl.nav(Button::Left) || ctrl.nav(Button::Right) {
                        self.bazi_editing = false;
                        self.bazi_edit_changed = false;
                        self.bazi_edit_idle_s = 0.0;
                        self.edit_push_dir = 0;
                        self.edit_hold_s = 0.0;
                        self.bazi_col = if self.bazi_col < 2 { self.bazi_col + 2 } else { self.bazi_col - 2 };
                        sfx.play(Sfx::Tick);
                    } else if active_dir != 0 {
                        self.bazi_edit_idle_s = 0.0;
                        if self.edit_push_dir != active_dir {
                            self.edit_push_dir = active_dir;
                            self.edit_hold_s = 0.0;
                            self.bazi_edit_changed = true;
                            self.adjust_bazi(active_dir, sfx);
                        } else {
                            self.edit_hold_s += dt;
                            if self.edit_hold_s >= 0.34 {
                                self.bazi_edit_changed = true;
                                self.open_solar_drum(self.bazi_col, sfx);
                            }
                        }
                    } else {
                        self.edit_push_dir = 0;
                        self.edit_hold_s = 0.0;
                        // 800ms idle auto-confirm after any value change (turns back to black automatically!)
                        if self.bazi_edit_changed {
                            self.bazi_edit_idle_s += dt;
                            if self.bazi_edit_idle_s >= 0.80 {
                                self.bazi_editing = false;
                                self.bazi_edit_changed = false;
                                self.bazi_edit_idle_s = 0.0;
                                sfx.play(Sfx::Tick);
                            }
                        }
                    }
                } else {
                    // Browse mode: 2D spatial focus across 4 corner boxes
                    let prev = self.bazi_col;
                    if ctrl.nav(Button::Left) || ctrl.nav(Button::Right) {
                        self.bazi_col = if self.bazi_col < 2 { self.bazi_col + 2 } else { self.bazi_col - 2 };
                    } else if ctrl.nav(Button::Up) || ctrl.nav(Button::Down) {
                        self.bazi_col = if self.bazi_col % 2 == 0 { self.bazi_col + 1 } else { self.bazi_col - 1 };
                    } else if ctrl.pressed(Button::L1) {
                        self.bazi_col = (self.bazi_col + 3) % 4;
                    } else if ctrl.pressed(Button::R1) {
                        self.bazi_col = (self.bazi_col + 1) % 4;
                    }
                    if self.bazi_col != prev {
                        sfx.play(Sfx::Tick);
                    }
                }
            }

            Screen::BaziChart => {
                self.bazi_chart_t = (self.bazi_chart_t + dt / 0.85).min(1.0);
                let pop_target = if self.bazi_popup_open { 1.0 } else { 0.0 };
                self.bazi_popup_t += (pop_target - self.bazi_popup_t).clamp(-dt / 0.22, dt / 0.22);

                if ctrl.pressed(Button::B) {
                    if self.bazi_popup_open {
                        self.bazi_popup_open = false;
                        sfx.play(Sfx::Tick);
                        return;
                    }
                    self.bazi_popup_open = false;
                    self.bazi_popup_t = 0.0;
                    self.enter_bazi_wheel();
                    self.bazi_unroll_t = 1.0;
                    sfx.play(Sfx::Tick);
                    return;
                }
                if ctrl.pressed(Button::A) {
                    self.bazi_popup_open = !self.bazi_popup_open;
                    sfx.play(if self.bazi_popup_open { Sfx::Card } else { Sfx::Tick });
                    return;
                }
                if ctrl.pressed(Button::L1) {
                    self.bazi_popup_open = false;
                    self.bazi_fold = (self.bazi_fold + 2) % 3;
                    self.bazi_chart_idx = 0;
                    self.bazi_chart_t = 0.0;
                    sfx.play(Sfx::Tick);
                } else if ctrl.pressed(Button::R1) {
                    self.bazi_popup_open = false;
                    self.bazi_fold = (self.bazi_fold + 1) % 3;
                    self.bazi_chart_idx = 0;
                    self.bazi_chart_t = 0.0;
                    sfx.play(Sfx::Tick);
                } else if ctrl.pressed(Button::X) {
                    self.bazi_is_male = !self.bazi_is_male;
                    self.recompute_bazi();
                    sfx.play(Sfx::Tick);
                }

                let node_count = match self.bazi_fold {
                    0 => 7usize,
                    1 => 10usize,
                    _ => 13usize,
                };
                let mut moved = false;
                if self.bazi_fold == 1 {
                    let row = if self.bazi_chart_idx < 5 { 0 } else { 1 };
                    let col = self.bazi_chart_idx % 5;
                    if ctrl.nav(Button::Up) || ctrl.nav(Button::Down) {
                        self.bazi_chart_idx = (1 - row) * 5 + col;
                        moved = true;
                    } else if ctrl.nav(Button::Left) {
                        if col == 0 {
                            self.bazi_spread = 1 - self.bazi_spread;
                            self.bazi_chart_idx = row * 5 + 4;
                        } else {
                            self.bazi_chart_idx = row * 5 + col - 1;
                        }
                        moved = true;
                    } else if ctrl.nav(Button::Right) {
                        if col == 4 {
                            self.bazi_spread = 1 - self.bazi_spread;
                            self.bazi_chart_idx = row * 5;
                        } else {
                            self.bazi_chart_idx = row * 5 + col + 1;
                        }
                        moved = true;
                    }
                } else {
                    let step_y = if self.bazi_fold == 2 { 4i32 } else { 1i32 };
                    let mut delta = 0i32;
                    if ctrl.nav(Button::Left) { delta = -1; }
                    else if ctrl.nav(Button::Right) { delta = 1; }
                    else if ctrl.nav(Button::Up) { delta = -step_y; }
                    else if ctrl.nav(Button::Down) { delta = step_y; }
                    if delta != 0 {
                        self.bazi_chart_idx = (self.bazi_chart_idx as i32 + delta).rem_euclid(node_count as i32) as usize;
                        moved = true;
                    }
                }
                if moved {
                    sfx.play(Sfx::Tick);
                }
            }

            Screen::Liuyao => {
                // Smooth top-left icon fade (0.42s, fade only inactive icon!)
                let rate = dt / 0.42;
                let tt = if self.liuyao_sub == LiuyaoSub::Turtle { 1.0 } else { 0.34 };
                let ts = if self.liuyao_sub == LiuyaoSub::Shengbei { 1.0 } else { 0.34 };
                self.sub_turtle_alpha += (tt - self.sub_turtle_alpha).clamp(-rate, rate);
                self.sub_shengbei_alpha += (ts - self.sub_shengbei_alpha).clamp(-rate, rate);

                if ctrl.pressed(Button::B) {
                    self.screen = Screen::Hub;
                    self.hide_explain();
                    sfx.play(Sfx::Tick);
                    return;
                }
                if ctrl.pressed(Button::X) || ctrl.pressed(Button::L1) || ctrl.pressed(Button::R1) {
                    self.liuyao_sub = match self.liuyao_sub {
                        LiuyaoSub::Turtle => LiuyaoSub::Shengbei,
                        LiuyaoSub::Shengbei => LiuyaoSub::Turtle,
                    };
                    self.bei_charging = false;
                    self.bei_charge = 0.0;
                    match self.liuyao_sub {
                        LiuyaoSub::Turtle => self.show_explain("龜殼搖錢：搖動左搖桿或按住 A 搖卦 · L1/R1/X 切聖杯"),
                        LiuyaoSub::Shengbei => self.show_explain("拋擲聖杯：下拉搖桿或按住 A 蓄力鬆開 · L1/R1/X 切龜殼"),
                    }
                    sfx.play(Sfx::Tick);
                }
                if ctrl.pressed(Button::Y) {
                    self.reset_liuyao(true);
                    sfx.play(Sfx::Tick);
                }

                let (lx, ly) = ctrl.stick();
                let speed = ctrl.stick_speed();
                if !ctrl.down(Button::A) {
                    self.a_shake_locked = false;
                }

                if self.liuyao_sub == LiuyaoSub::Turtle {
                    let rest_x = if self.liuyao_done { 532.0 } else { 458.0 };
                    let rest_y = if self.liuyao_done { 216.0 } else { 246.0 };
                    self.shell_cooldown = (self.shell_cooldown - dt).max(0.0);

                    if self.casting_timer > 0.0 {
                        self.casting_timer -= dt;
                        if self.casting_timer <= 0.0 {
                            self.casting_timer = 0.0;
                            self.finish_coin_throw(sfx);
                        }
                    }

                    let active_a = ctrl.down(Button::A) && !self.a_shake_locked;
                    if self.casting_timer <= 0.0 && !self.liuyao_done {
                        if (ctrl.pressed(Button::Left) || ctrl.pressed(Button::Right)) && self.shell_cooldown <= 0.0 {
                            self.shell_energy = (self.shell_energy + 0.34).min(1.0);
                            self.shell_x += if ctrl.pressed(Button::Left) { -18.0 } else { 18.0 };
                            sfx.play(Sfx::Rattle);
                        }
                        let tx = rest_x + lx * 54.0 + if active_a { (self.time * 42.0).sin() * 22.0 } else { 0.0 };
                        let ty = rest_y + ly * 40.0 + if active_a { (self.time * 48.0).cos() * 12.0 } else { 0.0 };
                        let spring_k = 1.0 - 0.72_f32.powf(step60);
                        let damp_k = 0.72_f32.powf(step60);
                        self.shell_vx = (self.shell_vx + (tx - self.shell_x) * 0.28 * step60) * damp_k;
                        self.shell_vy = (self.shell_vy + (ty - self.shell_y) * 0.28 * step60) * damp_k;
                        self.shell_x += self.shell_vx * step60;
                        self.shell_y += self.shell_vy * step60;
                        let target_ang = lx * 0.34 + if active_a { (self.time * 46.0).sin() * 0.24 } else { 0.0 };
                        self.shell_angle += (target_ang - self.shell_angle) * spring_k;

                        let gain = if self.shell_cooldown > 0.0 {
                            0.0
                        } else {
                            (if speed > 2.2 { speed * 0.0085 * step60 } else { 0.0 })
                                + if active_a { dt * 0.92 } else { 0.0 }
                        };
                        if gain > 0.0 {
                            self.shell_energy = (self.shell_energy + gain).min(1.05);
                            self.shell_rattle_tick += dt;
                            if self.shell_rattle_tick > 0.09 {
                                sfx.play(Sfx::Rattle);
                                self.shell_rattle_tick = 0.0;
                            }
                        } else {
                            self.shell_energy = (self.shell_energy - dt * 0.36).max(0.0);
                        }
                        if self.shell_energy >= 1.0 {
                            self.spill_coins(ctrl.down(Button::A), sfx);
                        }
                    } else {
                        let ease = 1.0 - 0.86_f32.powf(step60);
                        self.shell_x += (rest_x - self.shell_x) * ease;
                        self.shell_y += (rest_y - self.shell_y) * ease;
                        self.shell_angle *= 0.84_f32.powf(step60);
                    }

                    // Warm golden shell glow smoothly tracks shake kinetic energy
                    let target_glow = if self.liuyao_done {
                        0.0
                    } else if self.casting_timer > 0.0 {
                        0.55
                    } else {
                        self.shell_energy.min(1.0)
                    };
                    self.shell_glow += (target_glow - self.shell_glow) * (1.0 - 0.82_f32.powf(step60));

                    for t in &mut self.throws {
                        t.ink_alpha = (t.ink_alpha + dt * 2.4).min(1.0);
                    }
                    if self.liuyao_done {
                        self.liuyao_result_t = (self.liuyao_result_t + dt).min(3.0);
                        if ctrl.pressed(Button::L1) || ctrl.pressed(Button::R1) || ctrl.pressed(Button::A) {
                            if let Some((ref orig, _)) = self.liuyao_hex {
                                self.show_explain(format!("{} · 象斷：{}", orig.name, orig.verdict));
                            }
                        }
                    }

                    // Update 3 bouncing bronze coins
                    let n = self.coins.len();
                    for idx in 0..n {
                        if self.coins[idx].settled {
                            continue;
                        }
                        let mut played_bounce = false;
                        {
                            let c = &mut self.coins[idx];
                            c.age += dt;
                            if c.z > 0.0 || c.vz > 0.0 {
                                c.x += c.vx * step60;
                                c.y += c.vy * step60;
                                let air = 0.965_f32.powf(step60);
                                c.vx *= air;
                                c.vy *= air;
                                c.z += c.vz * step60;
                                c.vz -= 0.48 * step60;
                                c.rot += c.vrot * step60;
                                c.flip += c.vflip * step60;
                                if c.z <= 0.0 {
                                    c.z = 0.0;
                                    if c.vz.abs() > 1.35 {
                                        c.vz = -c.vz * 0.36;
                                        c.vx *= 0.64;
                                        c.vy *= 0.64;
                                        c.vrot *= 0.42;
                                        c.vflip *= 0.45;
                                        played_bounce = true;
                                    } else {
                                        c.vz = 0.0;
                                        c.flip = 0.0;
                                        c.vflip = 0.0;
                                        c.vx *= 0.58;
                                        c.vy *= 0.58;
                                        c.vrot *= 0.35;
                                    }
                                }
                            } else {
                                c.x += c.vx * step60;
                                c.y += c.vy * step60;
                                let cloth = 0.72_f32.powf(step60);
                                c.vx *= cloth;
                                c.vy *= cloth;
                                c.rot += c.vrot * step60;
                                c.vrot *= 0.48_f32.powf(step60);
                                if c.vrot.abs() < 0.015 { c.vrot = 0.0; }
                                if (c.vx.hypot(c.vy) < 0.25 && c.vrot == 0.0) || c.age > 0.72 {
                                    c.vx = 0.0; c.vy = 0.0; c.vz = 0.0; c.vrot = 0.0; c.flip = 0.0; c.vflip = 0.0;
                                    c.settled = true;
                                }
                            }
                            c.x = c.x.clamp(380.0, 595.0);
                            c.y = c.y.clamp(255.0, 430.0);
                        }
                        if played_bounce { sfx.play(Sfx::Coin); }
                        for j in 0..idx {
                            let dx = self.coins[idx].x - self.coins[j].x;
                            let dy = self.coins[idx].y - self.coins[j].y;
                            let d = dx.hypot(dy);
                            if d > 0.1 && d < 40.0 {
                                let push = (40.0 - d) * 0.35;
                                self.coins[idx].x = (self.coins[idx].x + (dx / d) * push).clamp(380.0, 595.0);
                                self.coins[idx].y = (self.coins[idx].y + (dy / d) * push).clamp(255.0, 430.0);
                            }
                        }
                    }
                } else {
                    // Shengbei sub-mode
                    if self.bei_flying_t <= 0.0 {
                        if ly > 0.32 || ctrl.down(Button::A) {
                            self.bei_charging = true;
                            self.bei_charge = (self.bei_charge + dt * 1.15).min(1.0);
                            self.bei_angle = lx * 0.55;
                        } else if self.bei_charging && (self.bei_charge > 0.12 || ctrl.released(Button::A)) {
                            let pw = self.bei_charge.max(0.45);
                            let ang = self.bei_angle;
                            self.fling_shengbei(pw, ang, sfx);
                        }
                        if self.bei_result_idx.is_some() {
                            self.bei_result_t = (self.bei_result_t + dt).min(3.0);
                        }
                    } else {
                        self.bei_flying_t -= dt;
                        for p in &mut self.bei_pieces {
                            if p.settled { continue; }
                            p.age += dt;
                            if p.z > 0.0 || p.vz > 0.0 {
                                p.x += p.vx * step60;
                                p.y += p.vy * step60;
                                let air = 0.97_f32.powf(step60);
                                p.vx *= air; p.vy *= air;
                                p.z += p.vz * step60;
                                p.vz -= 0.44 * step60;
                                p.rot += p.vrot * step60;
                                if p.z <= 0.0 {
                                    p.z = 0.0;
                                    if p.vz.abs() > 1.35 {
                                        p.vz = -p.vz * 0.42;
                                        p.vx *= 0.65; p.vy *= 0.65; p.vrot *= 0.5;
                                        sfx.play(Sfx::Wood);
                                    } else {
                                        p.vz = 0.0; p.vx *= 0.55; p.vy *= 0.55; p.vrot *= 0.4;
                                    }
                                }
                            } else {
                                p.x += p.vx * step60;
                                p.y += p.vy * step60;
                                let cloth = 0.74_f32.powf(step60);
                                p.vx *= cloth; p.vy *= cloth;
                                p.rot += p.vrot * step60;
                                p.vrot *= 0.55_f32.powf(step60);
                                if (p.vx.hypot(p.vy) < 0.25 && p.vrot.abs() < 0.02) || p.age > 0.85 {
                                    p.vx = 0.0; p.vy = 0.0; p.vz = 0.0; p.vrot = 0.0; p.settled = true;
                                }
                            }
                            p.x = p.x.clamp(412.0, 585.0);
                            p.y = p.y.clamp(155.0, 415.0);
                        }
                        if self.bei_flying_t <= 0.0 {
                            self.bei_flying_t = 0.0;
                            for p in &mut self.bei_pieces {
                                p.face_red = p.target_red;
                                p.z = 0.0; p.vx = 0.0; p.vy = 0.0; p.vz = 0.0; p.vrot = 0.0; p.settled = true;
                            }
                            self.bei_result_t = 0.0;
                            sfx.play(Sfx::Seal);
                        }
                    }
                }
            }

            Screen::Tarot => {
                self.update_tarot_vfx(dt);
                if self.tarot_hourglass_spin > 0.0 {
                    self.tarot_hourglass_spin = (self.tarot_hourglass_spin - dt * 2.4).max(0.0);
                }
                if self.tarot_bell_shake > 0.0 {
                    self.tarot_bell_shake = (self.tarot_bell_shake - dt * 3.0).max(0.0);
                }
                if self.tarot_wand_click_kick > 0.0 {
                    self.tarot_wand_click_kick = (self.tarot_wand_click_kick - dt * 5.2).max(0.0);
                }
                let td = if self.tarot_diary_open { 1.0 } else { 0.0 };
                self.tarot_diary_t += (td - self.tarot_diary_t).clamp(-dt / 0.32, dt / 0.32);

                // Smooth spring "此消彼长" (rise-and-fall) for all 8 fan cards + neighbor parting + 3 desk props!
                let focused_fan = match self.tarot_focus {
                    TarotFocus::Fan(i) if !self.tarot_diary_open && self.tarot_drawn.len() < 3 && !self.tarot_fan_used[i] => Some(i),
                    _ => None,
                };
                let lift_k = 1.0 - (-14.0 * dt).exp();
                let part_k = 1.0 - (-12.5 * dt).exp();
                for i in 0..8 {
                    let tgt_lift = if focused_fan == Some(i) { 1.0 } else { 0.0 };
                    self.tarot_card_lift[i] += (tgt_lift - self.tarot_card_lift[i]) * lift_k;
                    let tgt_part = if let Some(cur) = focused_fan {
                        let d = i as i32 - cur as i32;
                        if d == 0 {
                            0.0
                        } else if d.abs() == 1 {
                            (d as f32) * 10.5
                        } else if d.abs() == 2 {
                            (d as f32).signum() * 4.5
                        } else {
                            0.0
                        }
                    } else {
                        0.0
                    };
                    self.tarot_card_part_x[i] += (tgt_part - self.tarot_card_part_x[i]) * part_k;
                }
                let prop_targets = [
                    if !self.tarot_diary_open && self.tarot_focus == TarotFocus::Hourglass { 1.0 } else { 0.0 },
                    if !self.tarot_diary_open && self.tarot_focus == TarotFocus::Bell { 1.0 } else { 0.0 },
                    if !self.tarot_diary_open && (self.tarot_focus == TarotFocus::Book || self.tarot_drawn.len() >= 3) { 1.0 } else { 0.0 },
                ];
                let prop_k = 1.0 - (-10.0 * dt).exp();
                for p_i in 0..3 {
                    self.tarot_prop_glow[p_i] += (prop_targets[p_i] - self.tarot_prop_glow[p_i]) * prop_k;
                }

                // Feather Cat-Teaser Wand (逗猫棒) pointer: Left Analog Stick + macOS Mouse + D-pad magnetic glide!
                let prev_wx = self.tarot_wand_x;
                let prev_wy = self.tarot_wand_y;
                let mut mouse_clicked = false;
                if !self.tarot_diary_open {
                    // 1. Left Analog Stick free pointer movement (R36S handheld!)
                    if slx.hypot(sly) > 0.14 {
                        self.tarot_wand_free = true;
                        self.tarot_wand_x = (self.tarot_wand_x + slx * 310.0 * dt).clamp(18.0, 622.0);
                        self.tarot_wand_y = (self.tarot_wand_y + sly * 310.0 * dt).clamp(18.0, 462.0);
                    }
                    // 2. macOS Mouse pointer movement & click (preview window!)
                    #[cfg(not(feature = "gizlet-os"))]
                    unsafe {
                        let md = raylib_sys::GetMouseDelta();
                        if md.x.abs() > 0.1 || md.y.abs() > 0.1 {
                            let mp = raylib_sys::GetMousePosition();
                            let sw = raylib_sys::GetScreenWidth().max(1) as f32;
                            let sh = raylib_sys::GetScreenHeight().max(1) as f32;
                            let sc = (sw / 640.0).min(sh / 480.0);
                            let ox = (sw - 640.0 * sc) * 0.5;
                            let oy = (sh - 480.0 * sc) * 0.5;
                            self.tarot_wand_x = ((mp.x - ox) / sc).clamp(12.0, 628.0);
                            self.tarot_wand_y = ((mp.y - oy) / sc).clamp(12.0, 468.0);
                            self.tarot_wand_free = true;
                        }
                        if raylib_sys::IsMouseButtonPressed(raylib_sys::MouseButton::MOUSE_BUTTON_LEFT as i32) {
                            mouse_clicked = true;
                        }
                    }

                    // 3. When wand is moved freely (stick or mouse), hit-test Hourglass / Bell / Book / 8 Fan Cards!
                    if self.tarot_wand_free {
                        let wx = self.tarot_wand_x;
                        let wy = self.tarot_wand_y;
                        let mut hit: Option<TarotFocus> = None;
                        if (wx - TAROT_HOURGLASS_POS.0).hypot(wy - TAROT_HOURGLASS_POS.1) < 44.0 {
                            hit = Some(TarotFocus::Hourglass);
                        } else if (wx - TAROT_BELL_POS.0).hypot(wy - TAROT_BELL_POS.1) < 42.0 {
                            hit = Some(TarotFocus::Bell);
                        } else if (wx - TAROT_BOOK_POS.0).hypot(wy - TAROT_BOOK_POS.1) < 48.0 {
                            hit = Some(TarotFocus::Book);
                        } else if self.tarot_drawn.len() < 3 {
                            let mut best_d = 56.0_f32;
                            for i in 0..8 {
                                if self.tarot_fan_used[i] {
                                    continue;
                                }
                                let (fx, fy, fdeg) = TAROT_FAN8[i];
                                let frad = fdeg.to_radians();
                                let lift = self.tarot_card_lift[i];
                                let cx = fx + self.tarot_card_part_x[i] + frad.sin() * (24.0 * lift);
                                let cy = fy - frad.cos() * (24.0 * lift);
                                let dx = wx - cx;
                                let dy = wy - cy;
                                // Rotate point into card's local fan frame for accurate tilted card hit-test!
                                let lx_c = dx * frad.cos() + dy * frad.sin();
                                let ly_c = -dx * frad.sin() + dy * frad.cos();
                                if lx_c.abs() <= 38.0 && ly_c.abs() <= 68.0 {
                                    let d = dx.hypot(dy);
                                    if d < best_d {
                                        best_d = d;
                                        hit = Some(TarotFocus::Fan(i));
                                    }
                                }
                            }
                        }
                        if let Some(new_focus) = hit {
                            if new_focus != self.tarot_focus {
                                self.tarot_focus = new_focus;
                                if let TarotFocus::Fan(i) = new_focus {
                                    self.tarot_fan_cursor = i;
                                }
                                sfx.play(Sfx::Tick);
                            }
                        }
                    } else {
                        // D-pad snap mode: smoothly glide the feather wand right onto the focused target!
                        let (tx, ty) = Self::tarot_focus_anchor(self.tarot_focus);
                        let gk = 1.0 - (-13.0 * dt).exp();
                        self.tarot_wand_x += (tx - self.tarot_wand_x) * gk;
                        self.tarot_wand_y += (ty - self.tarot_wand_y) * gk;
                    }
                }
                let raw_vx = (self.tarot_wand_x - prev_wx) / dt.max(0.008);
                let raw_vy = (self.tarot_wand_y - prev_wy) / dt.max(0.008);
                let vk = 1.0 - (-14.0 * dt).exp();
                self.tarot_wand_vx += (raw_vx - self.tarot_wand_vx) * vk;
                self.tarot_wand_vy += (raw_vy - self.tarot_wand_vy) * vk;

                if self.tarot_flight.active {
                    self.tarot_flight.t += dt / 0.58;
                    let u = self.tarot_flight.t.clamp(0.0, 1.0);
                    let ease = 1.0 - (1.0 - u).powi(3);
                    let fx = self.tarot_flight.start_x + (self.tarot_flight.end_x - self.tarot_flight.start_x) * ease;
                    let fy = self.tarot_flight.start_y + (self.tarot_flight.end_y - self.tarot_flight.start_y) * ease - (u * std::f32::consts::PI).sin() * 54.0;
                    // Record smooth 16-point tapered golden comet ribbon trail!
                    self.tarot_flight_trail.push((fx, fy));
                    if self.tarot_flight_trail.len() > 16 {
                        self.tarot_flight_trail.remove(0);
                    }
                    // Continuous shedding sparks & golden embers along parabolic flight path!
                    self.emit_tarot_edge_embers(fx, fy, 26.0, 44.0, 3, 1.25);
                    // Exact 90deg mid-air flip burst: blinding anamorphic sunburst + shockwave + sparks!
                    if !self.tarot_flight.slashed && u >= 0.48 {
                        self.tarot_flight.slashed = true;
                        self.tarot_slashes.push(TarotSlash {
                            x: fx,
                            y: fy,
                            h: 176.0,
                            life: 0.0,
                            max_life: 0.28,
                        });
                        self.tarot_flashes.push(TarotFlash {
                            x: fx,
                            y: fy,
                            r: 86.0,
                            life: 0.0,
                            max_life: 0.28,
                        });
                        self.emit_tarot_prop_burst(fx, fy, 18);
                    }
                    if self.tarot_flight.t >= 1.0 {
                        let f = self.tarot_flight;
                        self.tarot_flight.active = false;
                        self.tarot_flight_trail.clear();
                        self.tarot_drawn.push(DrawnTarot {
                            card_idx: f.card_idx,
                            reversed: f.reversed,
                        });
                        let is_major = f.card_idx < 22;
                        if f.slot_idx < 3 {
                            self.tarot_slot_slam[f.slot_idx] = 1.0;
                        }
                        self.emit_tarot_slam_vfx(f.end_x, f.end_y, is_major);
                        if self.tarot_drawn.len() >= 3 {
                            self.tarot_beam_t = 1.0;
                        }
                        let c = &LUNA_DECK[f.card_idx];
                        let orient = if f.reversed { "逆位" } else { "正位" };
                        let slot = TAROT_SPREADS[self.tarot_spread_idx].1[f.slot_idx];
                        self.show_explain(format!("{slot} · {}（{orient}）：{}", c.name, if f.reversed { c.rev } else { c.up }));
                        sfx.play(Sfx::Seal);
                    }
                    return;
                }

                if ctrl.pressed(Button::B) {
                    if self.tarot_diary_open {
                        self.tarot_diary_open = false;
                        sfx.play(Sfx::Card);
                    } else {
                        self.crane_t = 0.0;
                        self.crane_target = Some(Screen::Home);
                        self.hide_explain();
                        sfx.play(Sfx::Tick);
                    }
                    return;
                }
                if ctrl.pressed(Button::Y) {
                    self.tarot_focus = TarotFocus::Hourglass;
                    self.tarot_wand_free = false;
                    self.tarot_wand_click_kick = 1.0;
                    self.trigger_tarot_hourglass(sfx);
                    return;
                }
                if ctrl.pressed(Button::X) {
                    self.tarot_focus = TarotFocus::Bell;
                    self.tarot_wand_free = false;
                    self.tarot_wand_click_kick = 1.0;
                    self.trigger_tarot_bell(sfx);
                    return;
                }

                if !self.tarot_diary_open {
                    if ctrl.dpad_nav(Button::Left) {
                        self.tarot_wand_free = false;
                        match self.tarot_focus {
                            TarotFocus::Fan(cur) => {
                                if let Some(prev) = (0..cur).rev().find(|&i| !self.tarot_fan_used[i]) {
                                    self.tarot_fan_cursor = prev;
                                    self.tarot_focus = TarotFocus::Fan(prev);
                                } else {
                                    self.tarot_focus = TarotFocus::Hourglass;
                                }
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Book => {
                                if self.tarot_drawn.len() < 3 {
                                    if let Some(r) = self.first_unused_fan(true) {
                                        self.tarot_fan_cursor = r;
                                        self.tarot_focus = TarotFocus::Fan(r);
                                    } else {
                                        self.tarot_focus = TarotFocus::Bell;
                                    }
                                } else {
                                    self.tarot_focus = TarotFocus::Bell;
                                }
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Hourglass | TarotFocus::Bell => {}
                        }
                    } else if ctrl.dpad_nav(Button::Right) {
                        self.tarot_wand_free = false;
                        match self.tarot_focus {
                            TarotFocus::Fan(cur) => {
                                if let Some(nxt) = ((cur + 1)..8).find(|&i| !self.tarot_fan_used[i]) {
                                    self.tarot_fan_cursor = nxt;
                                    self.tarot_focus = TarotFocus::Fan(nxt);
                                } else {
                                    self.tarot_focus = TarotFocus::Book;
                                }
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Hourglass => {
                                if self.tarot_drawn.len() < 3 {
                                    if let Some(l) = self.first_unused_fan(false) {
                                        self.tarot_fan_cursor = l;
                                        self.tarot_focus = TarotFocus::Fan(l);
                                    } else {
                                        self.tarot_focus = TarotFocus::Book;
                                    }
                                } else {
                                    self.tarot_focus = TarotFocus::Book;
                                }
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Bell => {
                                self.tarot_focus = TarotFocus::Book;
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Book => {}
                        }
                    } else if ctrl.dpad_nav(Button::Down) {
                        self.tarot_wand_free = false;
                        match self.tarot_focus {
                            TarotFocus::Fan(cur) => {
                                self.tarot_focus = if cur <= 3 { TarotFocus::Hourglass } else { TarotFocus::Book };
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Hourglass => {
                                self.tarot_focus = TarotFocus::Bell;
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Book => {
                                self.tarot_focus = TarotFocus::Bell;
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Bell => {}
                        }
                    } else if ctrl.dpad_nav(Button::Up) {
                        self.tarot_wand_free = false;
                        match self.tarot_focus {
                            TarotFocus::Bell => {
                                self.tarot_focus = TarotFocus::Hourglass;
                                sfx.play(Sfx::Tick);
                            }
                            TarotFocus::Hourglass => {
                                if self.tarot_drawn.len() < 3 {
                                    if let Some(l) = self.first_unused_fan(false) {
                                        self.tarot_fan_cursor = l;
                                        self.tarot_focus = TarotFocus::Fan(l);
                                        sfx.play(Sfx::Tick);
                                    }
                                }
                            }
                            TarotFocus::Book => {
                                if self.tarot_drawn.len() < 3 {
                                    if let Some(r) = self.first_unused_fan(true) {
                                        self.tarot_fan_cursor = r;
                                        self.tarot_focus = TarotFocus::Fan(r);
                                        sfx.play(Sfx::Tick);
                                    }
                                }
                            }
                            TarotFocus::Fan(_) => {}
                        }
                    } else if ctrl.pressed(Button::A) || mouse_clicked {
                        self.tarot_wand_click_kick = 1.0;
                        self.emit_tarot_edge_embers(self.tarot_wand_x, self.tarot_wand_y, 16.0, 16.0, 6, 1.1);
                        match self.tarot_focus {
                            TarotFocus::Fan(i) => {
                                if self.tarot_drawn.len() < 3 && !self.tarot_fan_used[i] {
                                    self.tarot_fan_cursor = i;
                                    self.draw_tarot_card(sfx);
                                } else if self.tarot_drawn.len() >= 3 {
                                    self.tarot_diary_open = true;
                                    sfx.play(Sfx::Card);
                                }
                            }
                            TarotFocus::Hourglass => self.trigger_tarot_hourglass(sfx),
                            TarotFocus::Bell => self.trigger_tarot_bell(sfx),
                            TarotFocus::Book => self.trigger_tarot_book(sfx),
                        }
                    }
                } else if ctrl.pressed(Button::A) || mouse_clicked {
                    self.tarot_diary_open = false;
                    sfx.play(Sfx::Card);
                }
            }
        }
    }

    pub fn bazi_node_description(&self) -> String {
        let d = &self.bazi_cached;
        match self.bazi_fold {
            0 => match self.bazi_chart_idx {
                0..=3 => {
                    let p = &d.pillars[self.bazi_chart_idx];
                    format!(
                        "{} {}{}：天干{}（{}），地支{}藏「{}」，納音{}。",
                        p.key, STEMS[p.s], BRANCHES[p.b], STEMS[p.s], p.god_full,
                        BRANCHES[p.b], crate::lunar::hidden_stems_str(p.b), p.nayin
                    )
                }
                4 => format!("起運交脫：{}。", d.jiao_line),
                5 => format!("農曆生辰：{}（{}）。", d.lunar_line, d.gender),
                _ => format!("陽曆生辰：{}（{}）。", d.solar_line, d.gender),
            },
            1 => {
                let slice_start = if self.bazi_spread == 0 { 5 } else { 0 };
                if self.bazi_chart_idx < 5 {
                    let c = &d.dayun[slice_start + self.bazi_chart_idx];
                    format!("大運 {}{}（{}起）：天干{}，支藏{}，{}。", STEMS[c.s], BRANCHES[c.b], c.age_label, c.god, c.hid, c.bot_note)
                } else {
                    let c = &d.liunian[slice_start + self.bazi_chart_idx - 5];
                    format!("流年 {}{}（{}）：干見{}，支藏{}，{}。", STEMS[c.s], BRANCHES[c.b], c.age_label, c.god, c.hid, c.bot_note)
                }
            }
            _ => {
                if self.bazi_chart_idx < 12 {
                    let p = &d.palaces[self.bazi_chart_idx];
                    format!("{}宮・{}（{}）：{} {}", p.gz, p.stage, p.age_label, p.stars.join("、"), p.desc)
                } else {
                    format!("中宮本命{}：十神七政對照，壽元水星・祿神羅睺・天馬計都。", d.natal_year_gz)
                }
            }
        }
    }
}
