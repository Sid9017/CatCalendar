//! Procedural tactile sound effects (zero external WAV bloat).

use raylib_sys as ffi;
use std::f32::consts::TAU;

#[derive(Clone, Copy)]
pub enum Sfx {
    Tick,
    Rattle,
    Coin,
    Wood,
    Seal,
    Card,
    Bell,
}

pub struct SoundBank {
    enabled: bool,
    tick: Option<ffi::Sound>,
    rattle: Option<ffi::Sound>,
    coin: Option<ffi::Sound>,
    wood: Option<ffi::Sound>,
    seal: Option<ffi::Sound>,
    card: Option<ffi::Sound>,
    bell: Option<ffi::Sound>,
}

fn synth_sound(duration_s: f32, sample_fn: impl Fn(f32, f32) -> f32) -> Option<ffi::Sound> {
    let rate = 22050u32;
    let count = (duration_s * rate as f32).max(64.0) as usize;
    let mut pcm = Vec::<i16>::with_capacity(count);
    for i in 0..count {
        let t = i as f32 / rate as f32;
        let u = i as f32 / count as f32;
        let s = sample_fn(t, u).clamp(-1.0, 1.0);
        pcm.push((s * 24000.0) as i16);
    }
    let wave = ffi::Wave {
        frameCount: count as u32,
        sampleRate: rate,
        sampleSize: 16,
        channels: 1,
        data: pcm.as_mut_ptr() as *mut std::ffi::c_void,
    };
    let sound = unsafe { ffi::LoadSoundFromWave(wave) };
    Some(sound)
}

impl SoundBank {
    pub fn new(audio_ready: bool) -> Self {
        if !audio_ready {
            return Self {
                enabled: false,
                tick: None,
                rattle: None,
                coin: None,
                wood: None,
                seal: None,
                card: None,
                bell: None,
            };
        }
        Self {
            enabled: true,
            tick: synth_sound(0.055, |t, u| {
                let f = 520.0 * (1.0 - u * 0.52);
                (TAU * f * t).sin() * (1.0 - u).powf(2.2) * 0.35
            }),
            rattle: synth_sound(0.055, |t, u| {
                let f = 1750.0 * (1.0 - u * 0.45);
                ((TAU * f * t).sin() + 0.4 * (TAU * f * 1.47 * t).sin())
                    * (1.0 - u).powf(2.0)
                    * 0.28
            }),
            coin: synth_sound(0.16, |t, u| {
                let env = (1.0 - u).powf(2.4);
                ((TAU * 2820.0 * t).sin() * 0.65 + (TAU * 4190.0 * t).sin() * 0.35) * env * 0.36
            }),
            wood: synth_sound(0.11, |t, u| {
                let f = 350.0 * (1.0 - u * 0.6);
                let env = (1.0 - u).powf(2.5);
                ((TAU * f * t).sin() * 0.8 + (TAU * f * 2.15 * t).sin() * 0.2) * env * 0.55
            }),
            seal: synth_sound(0.22, |t, u| {
                let f = 185.0 * (1.0 - u * 0.58);
                (TAU * f * t).sin() * (1.0 - u).powf(2.0) * 0.62
            }),
            card: synth_sound(0.09, |t, u| {
                let f = 640.0 + u * 420.0;
                (TAU * f * t).sin() * (1.0 - u).powf(1.8) * 0.28
            }),
            bell: synth_sound(0.32, |t, u| {
                let env = (1.0 - u).powf(2.8);
                ((TAU * 1320.0 * t).sin() * 0.7 + (TAU * 2640.0 * t).sin() * 0.3) * env * 0.36
            }),
        }
    }

    pub fn play(&self, sfx: Sfx) {
        if !self.enabled {
            return;
        }
        let s = match sfx {
            Sfx::Tick => self.tick,
            Sfx::Rattle => self.rattle,
            Sfx::Coin => self.coin,
            Sfx::Wood => self.wood,
            Sfx::Seal => self.seal,
            Sfx::Card => self.card,
            Sfx::Bell => self.bell,
        };
        if let Some(snd) = s {
            unsafe {
                ffi::PlaySound(snd);
            }
        }
    }

    pub fn unload(&mut self) {
        for slot in [
            &mut self.tick,
            &mut self.rattle,
            &mut self.coin,
            &mut self.wood,
            &mut self.seal,
            &mut self.card,
            &mut self.bell,
        ] {
            if let Some(snd) = slot.take() {
                unsafe {
                    ffi::UnloadSound(snd);
                }
            }
        }
    }
}
