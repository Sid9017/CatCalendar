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
    L1,
    R1,
    L2,
    R2,
}

impl Action {
    fn script(self) -> &'static str {
        match self {
            Self::Up => "press('up')",
            Self::Down => "press('down')",
            Self::Left => "press('left')",
            Self::Right => "press('right')",
            Self::Confirm => "press('a')",
            Self::Back => "press('b')",
            Self::L1 => "press('l1')",
            Self::R1 => "press('r1')",
            Self::L2 => "press('l2')",
            Self::R2 => "press('r2')",
        }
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

pub struct Input {
    pads: Gilrs,
    held: Held,
}
impl Input {
    pub fn new() -> Option<Self> {
        Some(Self {
            pads: Gilrs::new().ok()?,
            held: Held::default(),
        })
    }

    pub fn poll(&mut self, now: Instant, focused: bool) -> Option<&'static str> {
        while self.pads.next_event().is_some() {}
        let action = self.pads.gamepads().find_map(|(_, pad)| {
            // Physical east/south match the printed A/B positions on the R36S.
            [
                (Button::LeftTrigger2, Action::L2),
                (Button::RightTrigger2, Action::R2),
                (Button::LeftTrigger, Action::L1),
                (Button::RightTrigger, Action::R1),
                (Button::South, Action::Back),
                (Button::East, Action::Confirm),
                (Button::DPadLeft, Action::Left),
                (Button::DPadRight, Action::Right),
                (Button::DPadUp, Action::Up),
                (Button::DPadDown, Action::Down),
            ]
            .into_iter()
            .find(|(button, _)| pad.is_pressed(*button))
            .map(|(_, action)| action)
            .or_else(|| stick(pad.value(Axis::LeftStickX), pad.value(Axis::LeftStickY)))
        });
        self.held
            .update(action, now)
            .filter(|_| focused)
            .map(Action::script)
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
    }
    #[test]
    fn only_directions_repeat() {
        let mut held = Held::default();
        let start = Instant::now();
        for key in [
            Action::Confirm,
            Action::Back,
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
