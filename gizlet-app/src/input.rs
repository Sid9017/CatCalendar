//! Keyboard and handheld controller input strictly through `gizlet-device-input`.

use gizlet_device_input::{self as device, Frame, InputConfig};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[allow(dead_code)]
pub enum Button {
    Up,
    Down,
    Left,
    Right,
    A,
    B,
    X,
    Y,
    L1,
    R1,
    L2,
    R2,
    Select,
    Start,
    L3,
    R3,
}

pub const BUTTONS: usize = device::BUTTONS;
const DIRS: [Button; 4] = [Button::Up, Button::Down, Button::Left, Button::Right];
const STEER: f32 = 0.55;

fn repeat(held: f32, down: bool, dt: f32) -> (f32, bool) {
    const FIRST: f32 = 0.36;
    const EVERY: f32 = 0.12;
    if !down {
        return (0.0, false);
    }
    let now = held + dt;
    let fires =
        held >= FIRST && ((held - FIRST) / EVERY).floor() != ((now - FIRST) / EVERY).floor();
    (now, fires)
}

pub struct Controls {
    input: device::Input,
    cur: [bool; BUTTONS],
    prev: [bool; BUTTONS],
    taps: [bool; BUTTONS],
    held: [f32; 4],
    repeat: [bool; 4],
    dpad_cur: [bool; 4],
    dpad_prev: [bool; 4],
    dpad_held: [f32; 4],
    dpad_repeat: [bool; 4],
    stick: (f32, f32),
    prev_stick: (f32, f32),
    stick_speed: f32,
    #[cfg(all(target_os = "linux", feature = "gizlet-os"))]
    evdev_mtime: Option<std::time::SystemTime>,
    #[cfg(all(target_os = "linux", feature = "gizlet-os"))]
    evdev_checked: f64,
    #[cfg(all(target_os = "linux", feature = "gizlet-os"))]
    evdev_scan_time: f64,
}

impl Controls {
    pub fn new() -> Self {
        let swap = std::env::var("GIZLET_SWAP_AB").is_ok_and(|v| v == "1");
        let mut config = InputConfig::load_mapping();
        config.swap_ab(swap);
        Self {
            input: device::Input::new(config),
            cur: [false; BUTTONS],
            prev: [false; BUTTONS],
            taps: [false; BUTTONS],
            held: [0.0; 4],
            repeat: [false; 4],
            dpad_cur: [false; 4],
            dpad_prev: [false; 4],
            dpad_held: [0.0; 4],
            dpad_repeat: [false; 4],
            stick: (0.0, 0.0),
            prev_stick: (0.0, 0.0),
            stick_speed: 0.0,
            #[cfg(all(target_os = "linux", feature = "gizlet-os"))]
            evdev_mtime: None,
            #[cfg(all(target_os = "linux", feature = "gizlet-os"))]
            evdev_checked: -10.0,
            #[cfg(all(target_os = "linux", feature = "gizlet-os"))]
            evdev_scan_time: 0.0,
        }
    }

    pub fn poll(&mut self, dt: f32, time: f64) {
        #[cfg(all(target_os = "linux", feature = "gizlet-os"))]
        let read_time = {
            if time - self.evdev_checked >= 2.0 {
                self.evdev_checked = time;
                let mtime = std::fs::metadata("/dev/input")
                    .and_then(|m| m.modified())
                    .ok();
                if self.evdev_mtime.is_none() {
                    self.evdev_mtime = mtime;
                } else if mtime != self.evdev_mtime {
                    self.evdev_mtime = mtime;
                    self.evdev_scan_time += 3.0;
                }
            }
            self.evdev_scan_time
        };
        #[cfg(not(all(target_os = "linux", feature = "gizlet-os")))]
        let read_time = time;
        let frame = self.input.read(read_time, false);
        self.update(&frame, dt);
    }

    fn update(&mut self, frame: &Frame, dt: f32) {
        let mut buttons = frame.mapped.buttons;
        self.dpad_prev = self.dpad_cur;
        for (i, d) in DIRS.iter().enumerate() {
            self.dpad_cur[i] = buttons[*d as usize];
            (self.dpad_held[i], self.dpad_repeat[i]) = repeat(self.dpad_held[i], self.dpad_cur[i], dt);
        }
        self.prev_stick = self.stick;
        self.stick = frame.mapped.sticks[0];
        let dx = self.stick.0 - self.prev_stick.0;
        let dy = self.stick.1 - self.prev_stick.1;
        self.stick_speed = (dx * dx + dy * dy).sqrt() / dt.max(0.012);

        let steer = STEER.max(self.input.config.deadzone[0]);
        let raw = frame.mapped.raw[0];
        for (b, on) in [
            (Button::Up, raw.1 < -steer),
            (Button::Down, raw.1 > steer),
            (Button::Left, raw.0 < -steer),
            (Button::Right, raw.0 > steer),
        ] {
            buttons[b as usize] |= on;
        }
        self.prev = self.cur;
        self.cur = buttons;
        self.taps = frame.presses;
        for (i, d) in DIRS.iter().enumerate() {
            (self.held[i], self.repeat[i]) = repeat(self.held[i], self.cur[*d as usize], dt);
        }
    }

    pub fn down(&self, b: Button) -> bool {
        self.cur[b as usize]
    }

    pub fn pressed(&self, b: Button) -> bool {
        (self.cur[b as usize] && !self.prev[b as usize]) || self.taps[b as usize]
    }

    pub fn released(&self, b: Button) -> bool {
        !self.cur[b as usize] && self.prev[b as usize]
    }

    pub fn nav(&self, b: Button) -> bool {
        self.pressed(b)
            || DIRS
                .iter()
                .position(|d| *d == b)
                .is_some_and(|i| self.repeat[i])
    }

    /// Pure D-pad / arrow-key navigation (excluding analog stick steering so stick can move pointer freely).
    pub fn dpad_nav(&self, b: Button) -> bool {
        DIRS.iter().position(|d| *d == b).is_some_and(|i| {
            (self.dpad_cur[i] && !self.dpad_prev[i]) || self.taps[b as usize] || self.dpad_repeat[i]
        })
    }

    pub fn stick(&self) -> (f32, f32) {
        self.stick
    }

    pub fn stick_speed(&self) -> f32 {
        self.stick_speed
    }
}
