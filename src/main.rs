mod gamepad;
use std::borrow::Cow;
use std::time::{Duration, Instant};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use wry::{WebViewBuilder, http::Response};

fn resource(path: &str) -> Option<(&'static str, &'static [u8])> {
    Some(match path {
        "/" | "/index.html" => (
            "text/html; charset=utf-8",
            include_bytes!("../ui/index.html"),
        ),
        "/screen.css" => ("text/css", include_bytes!("../ui/screen.css")),
        "/yi.js" => ("text/javascript", include_bytes!("../ui/yi.js")),
        "/vendor/lunar.js" => ("text/javascript", include_bytes!("../ui/vendor/lunar.js")),
        "/fonts/brush.ttf" => ("font/ttf", include_bytes!("../ui/fonts/brush.ttf")),
        "/fonts/body.ttf" => ("font/ttf", include_bytes!("../ui/fonts/body.ttf")),
        "/fonts/courier-prime.ttf" => ("font/ttf", include_bytes!("../ui/fonts/courier-prime.ttf")),
        _ => return None,
    })
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let events = EventLoopBuilder::<()>::with_user_event().build();
    let window = WindowBuilder::new()
        .with_title("易 · 老黄历与排盘")
        .with_inner_size(LogicalSize::new(896.0, 672.0))
        .with_min_inner_size(LogicalSize::new(640.0, 480.0))
        .build(&events)?;
    let proxy = events.create_proxy();
    let webview = WebViewBuilder::new()
        .with_custom_protocol("yi".into(), |_, request| {
            let (status, mime, bytes) = match resource(request.uri().path()) {
                Some((mime, data)) => (200, mime, data),
                None => (404, "text/plain", &b"Missing resource"[..]),
            };
            Response::builder()
                .status(status)
                .header("Content-Type", mime)
                .body(Cow::Borrowed(bytes))
                .unwrap()
        })
        .with_navigation_handler(|url| {
            url == "yi://localhost/" || url == "yi://localhost/index.html"
        })
        .with_ipc_handler(move |request| {
            if request.body() == "close" {
                let _ = proxy.send_event(());
            }
        })
        .with_url("yi://localhost/index.html")
        .build(&window)?;
    webview.focus()?;
    let mut input = gamepad::Input::new();
    let mut focused = true;
    let mut next_poll = Instant::now();
    events.run(move |event, _, flow| {
        let _ = &window;
        match event {
            Event::UserEvent(())
            | Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                *flow = ControlFlow::Exit;
                return;
            }
            Event::WindowEvent {
                event: WindowEvent::Focused(active),
                ..
            } => focused = active,
            Event::MainEventsCleared if Instant::now() >= next_poll => {
                let now = Instant::now();
                if let Some(action) = input.as_mut().and_then(|i| i.poll(now, focused)) {
                    let _ = webview.evaluate_script(action);
                }
                next_poll = now + Duration::from_millis(if focused { 16 } else { 250 });
            }
            _ => {}
        }
        *flow = if input.is_some() {
            ControlFlow::WaitUntil(next_poll)
        } else {
            ControlFlow::Wait
        };
    });
}
