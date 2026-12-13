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
    // Subtle distant ambient wind chimes & faint brass bells (triggered sparsely at random intervals)
    ambient: [Option<ffi::Sound>; 4],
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

/// Physical-modeling hand-hammered bronze Tibetan singing bowl strike (颂钵):
/// - Soft felt-mallet strike envelope (zero harsh click)
/// - Classic Himalayan singing bowl overtone ratios (1.0x fundamental, ~2.76x main rim tone, ~5.28x upper shimmer)
/// - Authentic asymmetric-rim doublet beating ("嗡—嗯—嗡" breathing shimmer) & long serene sustain
fn singing_bowl_strike(t: f32, u: f32, f0: f32, beat_hz: f32, decay: f32) -> f32 {
    let tail = (1.0 - ((u - 0.84) / 0.16).clamp(0.0, 1.0)).powi(2);
    // Soft felt mallet bloom (smooth ~35ms rise + subtle warm felt body tap)
    let bloom = 1.0 - (-t * 28.0).exp();
    let felt_thud = (TAU * (f0 * 0.55) * t).sin() * (-t * 48.0).exp() * 0.16;

    // 1. Fundamental hum doublet (slow warm breathing beat)
    let hum_a = (TAU * f0 * t).sin();
    let hum_b = (TAU * (f0 + beat_hz) * t).sin();
    let hum = (hum_a * 0.58 + hum_b * 0.42) * (-t * (decay * 0.62)).exp() * 0.54;

    // 2. Primary singing-bowl rim overtone (~2.76x with slightly livelier asymmetric rim beat)
    let f1 = f0 * 2.765;
    let rim_a = (TAU * f1 * t).sin();
    let rim_b = (TAU * (f1 + beat_hz * 1.85) * t).sin();
    let rim = (rim_a * 0.55 + rim_b * 0.45) * (-t * (decay * 0.92)).exp() * 0.30;

    // 3. Upper bronze shimmer partial (~5.26x, fades earlier leaving pure warm hum)
    let f2 = f0 * 5.26;
    let shim_a = (TAU * f2 * t).sin();
    let shim_b = (TAU * (f2 + beat_hz * 2.6) * t).sin();
    let shim = (shim_a * 0.55 + shim_b * 0.45) * (-t * (decay * 1.85)).exp() * 0.11;

    // 4. Brief airy upper bloom on initial mallet contact (~8.12x)
    let air = (TAU * (f0 * 8.12) * t).sin() * (-t * (decay * 4.5)).exp() * 0.04;

    (felt_thud + (hum + rim + shim + air) * bloom) * tail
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
                ambient: [None, None, None, None],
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
            ambient: [
                // 0. Deep Root Singing Bowl (F3 174.6 Hz, slow meditative hum)
                synth_sound(6.0, |t, u| singing_bowl_strike(t, u, 174.61, 1.05, 0.78)),
                // 1. Warm Heart Singing Bowl (A3 220.0 Hz, classic golden bronze resonance)
                synth_sound(5.6, |t, u| singing_bowl_strike(t, u, 220.00, 1.35, 0.86)),
                // 2. Luminous Mid Singing Bowl (C4 261.6 Hz, gentle breathing shimmer)
                synth_sound(5.2, |t, u| singing_bowl_strike(t, u, 261.63, 1.65, 0.92)),
                // 3. Delicate Small Singing Bowl (D4 293.7 Hz, clear serene bronze rim)
                synth_sound(4.8, |t, u| singing_bowl_strike(t, u, 293.66, 1.90, 1.02)),
            ],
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

    pub fn play_ambient(&self, variant: usize, pitch: f32, volume: f32) {
        if !self.enabled {
            return;
        }
        if let Some(snd) = self.ambient[variant % self.ambient.len()] {
            unsafe {
                ffi::SetSoundPitch(snd, pitch.clamp(0.75, 1.25));
                ffi::SetSoundVolume(snd, volume.clamp(0.04, 0.45));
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
        for slot in &mut self.ambient {
            if let Some(snd) = slot.take() {
                unsafe {
                    ffi::UnloadSound(snd);
                }
            }
        }
    }
}
