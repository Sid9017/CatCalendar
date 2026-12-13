//! Cat Calendar (喵曆) — Native Rust + raylib 6.0 Gizlet OS Application.

mod app;
mod bazi_explain;
mod catanim;
mod divination_data;
mod input;
mod lunar;
mod lunar_table;
mod render;
mod sound;

use app::App;
use input::Controls;
use raylib_sys::{self as ffi, ConfigFlags as F};
use render::{draw_app, resolve_asset_root, Assets};
use sound::SoundBank;

const KMS: bool = cfg!(feature = "gizlet-os");

fn main() {
    match std::env::args().nth(1).as_deref() {
        Some("--version") => {
            let v = option_env!("GIZLET_APP_VERSION").unwrap_or(env!("CARGO_PKG_VERSION"));
            println!("cat-calendar {v}");
            return;
        }
        Some("--check-install") => {
            let l = lunar::solar_to_lunar(1997, 7, 1);
            assert_eq!((l.year, l.month, l.day), (1997, 5, 27));
            let b = lunar::compute_bazi(1997, 7, 1, 0, true);
            assert_eq!(b.natal_year_gz, "丁丑");
            assert_eq!(divination_data::LUNA_DECK.len(), 78);
            let h = divination_data::lookup_hex(0b111111);
            assert_eq!(h.name, "乾為天");
            println!("cat-calendar check passed: {} + 78 LUNA cards + 64 hexagrams.", b.lunar_line);
            return;
        }
        _ => {}
    }

    let mut flags = F::FLAG_VSYNC_HINT as u32;
    if !KMS {
        flags |= F::FLAG_MSAA_4X_HINT as u32
            | F::FLAG_WINDOW_RESIZABLE as u32
            | F::FLAG_WINDOW_HIGHDPI as u32;
    }

    let _batch = unsafe {
        ffi::SetTraceLogLevel(if KMS {
            ffi::TraceLogLevel::LOG_INFO
        } else {
            ffi::TraceLogLevel::LOG_WARNING
        } as i32);
        ffi::SetConfigFlags(flags);
        let (w, h) = if KMS { (0, 0) } else { (960, 720) };
        ffi::InitWindow(w, h, c"Cat Calendar".as_ptr());
        if !ffi::IsWindowReady() || ffi::rlGetShaderIdDefault() == 0 {
            eprintln!("cat-calendar: failed to open graphics window");
            std::process::exit(1);
        }
        let mut batch = Box::new(ffi::rlLoadRenderBatch(32, 2048));
        ffi::rlSetRenderBatchActive(batch.as_mut());
        ffi::SetExitKey(0);
        ffi::SetTargetFPS(60);
        if !KMS {
            ffi::SetWindowMinSize(640, 480);
        }
        batch
    };

    let audio_ready = unsafe {
        ffi::InitAudioDevice();
        ffi::IsAudioDeviceReady()
    };
    let mut sfx = SoundBank::new(audio_ready);

    let asset_root = resolve_asset_root();
    let assets = Assets::load(&asset_root);
    let mut controls = Controls::new();
    let mut app = App::new();

    let start = unsafe { ffi::GetTime() };
    #[cfg(not(feature = "gizlet-os"))]
    let mut cursor_hidden = false;
    while !unsafe { ffi::WindowShouldClose() } {
        let dt = unsafe { ffi::GetFrameTime() }.clamp(0.001, 0.05);
        let now = unsafe { ffi::GetTime() } - start;
        controls.poll(dt, now);
        app.update(dt, &controls, &sfx);
        #[cfg(not(feature = "gizlet-os"))]
        {
            let want_hide = app.screen == app::Screen::Tarot && !app.tarot_diary_open;
            if want_hide != cursor_hidden {
                unsafe {
                    if want_hide {
                        ffi::HideCursor();
                    } else {
                        ffi::ShowCursor();
                    }
                }
                cursor_hidden = want_hide;
            }
        }
        draw_app(&app, &assets);
    }

    sfx.unload();
    if audio_ready {
        unsafe { ffi::CloseAudioDevice(); }
    }
    unsafe { ffi::CloseWindow(); }
}
