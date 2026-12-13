use gilrs::{Axis, Button, Gilrs};
use std::time::{Duration, Instant};

#[derive(Copy, Clone, Debug, PartialEq, Eq)]
enum Action {
    Up,
    Down,
    Left,
    Right,
    Confirm,
    Back,
    X,
    Y,
    L1,
    R1,
    L2,
    R2,
}

impl Action {
    fn script(self) -> &'static str {
        match self {
            Self::Up => "press('up');",
            Self::Down => "press('down');",
            Self::Left => "press('left');",
            Self::Right => "press('right');",
            Self::Confirm => "press('a');",
            Self::Back => "press('b');",
            Self::X => "press('x');",
            Self::Y => "press('y');",
            Self::L1 => "press('l1');",
            Self::R1 => "press('r1');",
            Self::L2 => "press('l2');",
            Self::R2 => "press('r2');",
        }
    }
}

const ANALOG_DEADZONE: f32 = 0.14;

fn apply_deadzone(v: f32) -> f32 {
    if v.abs() < ANALOG_DEADZONE {
        0.0
    } else {
        v.clamp(-1.0, 1.0)
    }
}

fn stick(x: f32, y: f32) -> Option<Action> {
    if x.abs().max(y.abs()) < 0.55 {
        return None;
    }
    Some(if x.abs() > y.abs() {
        if x < 0.0 { Action::Left } else { Action::Right }
    } else if y > 0.0 {
        Action::Up
    } else {
        Action::Down
    })
}

#[derive(Default)]
struct Held {
    action: Option<Action>,
    repeat_at: Option<Instant>,
}

impl Held {
    fn update(&mut self, action: Option<Action>, now: Instant) -> Option<Action> {
        if self.action != action {
            self.action = action;
            self.repeat_at = match action {
                None
                | Some(
                    Action::Confirm
                    | Action::Back
                    | Action::X
                    | Action::Y
                    | Action::L1
                    | Action::R1
                    | Action::L2
                    | Action::R2,
                ) => None,
                _ => Some(now + Duration::from_millis(420)),
            };
            return action;
        }
        if self.repeat_at.is_some_and(|t| now >= t) {
            self.repeat_at = Some(now + Duration::from_millis(140));
            return action;
        }
        None
    }
}

const EDGE_BUTTONS: [(Button, &str); 8] = [
    (Button::East, "A"),
    (Button::South, "B"),
    (Button::North, "X"),
    (Button::West, "Y"),
    (Button::LeftTrigger, "L1"),
    (Button::RightTrigger, "R1"),
    (Button::DPadUp, "Up"),
    (Button::DPadDown, "Down"),
];

pub struct Input {
    pads: Gilrs,
    held: Held,
    prev_edges: [bool; 8],
    prev_lx: f32,
    prev_ly: f32,
    axis_active: bool,
    last_poll: Option<Instant>,
}

impl Input {
    pub fn new() -> Option<Self> {
        Some(Self {
            pads: Gilrs::new().ok()?,
            held: Held::default(),
            prev_edges: [false; 8],
            prev_lx: 0.0,
            prev_ly: 0.0,
            axis_active: false,
            last_poll: None,
        })
    }

    pub fn poll(&mut self, now: Instant, focused: bool) -> Option<String> {
        while self.pads.next_event().is_some() {}
        let dt = self
            .last_poll
            .map(|t| now.saturating_duration_since(t).as_secs_f32().clamp(0.004, 0.05))
            .unwrap_or(0.016);
        self.last_poll = Some(now);

        let mut action = None;
        let mut cur_edges = [false; 8];
        let mut lx = 0.0f32;
        let mut ly = 0.0f32;
        let mut rx = 0.0f32;
        let mut ry = 0.0f32;

        if let Some((_, pad)) = self.pads.gamepads().next() {
            // Physical east/south/north/west match the printed A/B/X/Y positions on the R36S.
            action = [
                (Button::LeftTrigger2, Action::L2),
                (Button::RightTrigger2, Action::R2),
                (Button::LeftTrigger, Action::L1),
                (Button::RightTrigger, Action::R1),
                (Button::South, Action::Back),
                (Button::East, Action::Confirm),
                (Button::North, Action::X),
                (Button::West, Action::Y),
                (Button::DPadLeft, Action::Left),
                (Button::DPadRight, Action::Right),
                (Button::DPadUp, Action::Up),
                (Button::DPadDown, Action::Down),
            ]
            .into_iter()
            .find(|(button, _)| pad.is_pressed(*button))
            .map(|(_, action)| action)
            .or_else(|| stick(pad.value(Axis::LeftStickX), pad.value(Axis::LeftStickY)));

            for (i, (button, _)) in EDGE_BUTTONS.iter().enumerate() {
                cur_edges[i] = pad.is_pressed(*button);
            }

            // Flip Y so canvas/web down is positive (matches slingshot pull-down ly > 0.35).
            lx = apply_deadzone(pad.value(Axis::LeftStickX));
            ly = apply_deadzone(-pad.value(Axis::LeftStickY));
            rx = apply_deadzone(pad.value(Axis::RightStickX));
            ry = apply_deadzone(-pad.value(Axis::RightStickY));
        }

        let mut script = String::new();

        if let Some(act) = self.held.update(action, now).filter(|_| focused) {
            script.push_str(act.script());
        }

        for (i, (_, name)) in EDGE_BUTTONS.iter().enumerate() {
            if cur_edges[i] != self.prev_edges[i] {
                self.prev_edges[i] = cur_edges[i];
                if focused {
                    let pressed = if cur_edges[i] { "true" } else { "false" };
                    script.push_str(&format!(
                        "window.onGamepadButton&&window.onGamepadButton({{name:\"{name}\",pressed:{pressed}}});"
                    ));
                }
            }
        }

        let nonzero = lx != 0.0 || ly != 0.0 || rx != 0.0 || ry != 0.0;
        let speed = (lx - self.prev_lx).hypot(ly - self.prev_ly) / dt.max(0.008);
        self.prev_lx = lx;
        self.prev_ly = ly;

        if focused && (nonzero || self.axis_active) {
            self.axis_active = nonzero;
            script.push_str(&format!(
                "window.onGamepadAxis&&window.onGamepadAxis({{lx:{lx:.3},ly:{ly:.3},rx:{rx:.3},ry:{ry:.3},speed:{speed:.3},dt:{dt:.4}}});"
            ));
        } else if !focused {
            self.axis_active = false;
        }

        (!script.is_empty()).then_some(script)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn analog_direction_and_dead_zone() {
        assert_eq!(stick(0.12, -0.15), None);
        assert_eq!(stick(-0.9, 0.2), Some(Action::Left));
        assert_eq!(stick(0.9, 0.3), Some(Action::Right));
        assert_eq!(stick(0.1, 0.8), Some(Action::Up));
        assert_eq!(stick(0.2, -0.9), Some(Action::Down));
        assert_eq!(apply_deadzone(0.10), 0.0);
        assert_eq!(apply_deadzone(-0.13), 0.0);
        assert_eq!(apply_deadzone(0.5), 0.5);
        assert_eq!(apply_deadzone(1.5), 1.0);
    }

    #[test]
    fn only_directions_repeat() {
        let mut held = Held::default();
        let start = Instant::now();
        for key in [
            Action::Confirm,
            Action::Back,
            Action::X,
            Action::Y,
            Action::L1,
            Action::R1,
            Action::L2,
            Action::R2,
        ] {
            assert_eq!(held.update(Some(key), start), Some(key));
            assert_eq!(held.update(Some(key), start + Duration::from_secs(2)), None);
            held.update(None, start);
        }
        assert_eq!(held.update(Some(Action::Right), start), Some(Action::Right));
        assert_eq!(
            held.update(Some(Action::Right), start + Duration::from_millis(80)),
            None
        );
        assert_eq!(
            held.update(Some(Action::Right), start + Duration::from_millis(500)),
            Some(Action::Right)
        );
    }
}
