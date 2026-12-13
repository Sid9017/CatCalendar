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

/// Physical-modeling wind-chime / delicate bell note with soft attack, natural inharmonic partials & breeze shimmer.
fn chime_note(t: f32, t0: f32, freq: f32, decay: f32, amp: f32) -> f32 {
    if t < t0 {
        return 0.0;
    }
    let dt = t - t0;
    let attack = 1.0 - (-dt * 42.0).exp();
    let shimmer = 0.88 + 0.12 * (TAU * 2.7 * dt).sin();
    let p1 = (TAU * freq * dt).sin() * (-dt * decay).exp();
    let p2 = (TAU * (freq * 2.003) * dt).sin() * (-dt * (decay * 1.45)).exp() * 0.34;
    let p3 = (TAU * (freq * 2.756) * dt).sin() * (-dt * (decay * 2.4)).exp() * 0.18;
    let p4 = (TAU * (freq * 4.07) * dt).sin() * (-dt * (decay * 4.2)).exp() * 0.07;
    (p1 + p2 + p3 + p4) * attack * shimmer * amp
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
                // 0. Distant 3-note pentatonic glass/brass wind-chime flutter (C6 -> E6 -> G6)
                synth_sound(2.8, |t, u| {
                    let tail = (1.0 - ((u - 0.85) / 0.15).clamp(0.0, 1.0)).powi(2);
                    (chime_note(t, 0.02, 1046.5, 1.85, 0.42)
                        + chime_note(t, 0.34, 1318.5, 2.05, 0.34)
                        + chime_note(t, 0.78, 1568.0, 2.25, 0.28))
                        * tail
                }),
                // 1. Soft breeze 2-note descending wind chime (D6 -> A5)
                synth_sound(3.0, |t, u| {
                    let tail = (1.0 - ((u - 0.85) / 0.15).clamp(0.0, 1.0)).powi(2);
                    (chime_note(t, 0.02, 1174.7, 1.75, 0.40)
                        + chime_note(t, 0.52, 880.0, 1.55, 0.44))
                        * tail
                }),
                // 2. Faint delicate brass cat-collar bell double tinkle
                synth_sound(2.1, |t, u| {
                    let tail = (1.0 - ((u - 0.82) / 0.18).clamp(0.0, 1.0)).powi(2);
                    (chime_note(t, 0.01, 2093.0, 2.8, 0.28)
                        + chime_note(t, 0.15, 2637.0, 3.1, 0.22)
                        + chime_note(t, 0.16, 1568.0, 2.4, 0.16))
                        * tail
                }),
                // 3. Distant warm bronze eave-bell resonance (D5 with gentle warm beating)
                synth_sound(3.5, |t, u| {
                    let tail = (1.0 - ((u - 0.85) / 0.15).clamp(0.0, 1.0)).powi(2);
                    let attack = 1.0 - (-t * 20.0).exp();
                    let beat = 0.85 + 0.15 * (TAU * 1.65 * t).sin();
                    let s = (TAU * 587.33 * t).sin() * (-t * 1.15).exp() * 0.50
                        + (TAU * 1175.8 * t).sin() * (-t * 1.55).exp() * 0.22
                        + (TAU * 1762.0 * t).sin() * (-t * 2.40).exp() * 0.10;
                    s * attack * beat * tail
                }),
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
