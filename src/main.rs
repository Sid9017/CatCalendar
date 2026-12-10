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
        "/media/cat-idle.mp4" => ("video/mp4", include_bytes!("../ui/media/cat-idle.mp4")),
        "/media/cat-lick.mp4" => ("video/mp4", include_bytes!("../ui/media/cat-lick.mp4")),
        "/media/cat-idle.jpg" => ("image/jpeg", include_bytes!("../ui/media/cat-idle.jpg")),
        "/cat-calendar.js" => ("text/javascript", include_bytes!("../ui/cat-calendar.js")),
        "/vendor/lunar.js" => ("text/javascript", include_bytes!("../ui/vendor/lunar.js")),
        "/fonts/brush.ttf" => ("font/ttf", include_bytes!("../ui/fonts/brush.ttf")),
        "/fonts/body.ttf" => ("font/ttf", include_bytes!("../ui/fonts/body.ttf")),
        "/fonts/courier-prime.ttf" => ("font/ttf", include_bytes!("../ui/fonts/courier-prime.ttf")),
        _ => return None,
    })
}

fn video_response(data: &'static [u8], range: Option<&str>) -> Response<Cow<'static, [u8]>> {
    let len = data.len();
    let mut builder = Response::builder()
        .header("Content-Type", "video/mp4")
        .header("Accept-Ranges", "bytes");
    let body = if let Some(r) = range {
        let bounds = r
            .strip_prefix("bytes=")
            .and_then(|v| v.split_once('-'))
            .and_then(|(lo, hi)| {
                if len == 0 {
                    return None;
                }
                if lo.is_empty() {
                    let count = hi.parse::<usize>().ok()?;
                    return (count > 0).then_some((len.saturating_sub(count), len - 1));
                }
                let start = lo.parse::<usize>().ok()?;
                let end = if hi.is_empty() {
                    len - 1
                } else {
                    hi.parse::<usize>().ok()?.min(len - 1)
                };
                (start <= end).then_some((start, end))
            });
        if let Some((lo, hi)) = bounds {
            builder = builder
                .status(206)
                .header("Content-Range", format!("bytes {lo}-{hi}/{len}"));
            &data[lo..=hi]
        } else {
            builder = builder
                .status(416)
                .header("Content-Range", format!("bytes */{len}"));
            &data[..0]
        }
    } else {
        data
    };
    builder
        .header("Content-Length", body.len())
        .body(Cow::Borrowed(body))
        .unwrap()
}

#[test]
fn webkit_media_ranges() {
    let data = b"012345";
    for (range, status, body) in [
        (None, 200, &data[..]),
        (Some("bytes=0-1"), 206, &data[..2]),
        (Some("bytes=3-"), 206, &data[3..]),
        (Some("bytes=-2"), 206, &data[4..]),
        (Some("bytes=4-20"), 206, &data[4..]),
        (Some("bytes=7-"), 416, &data[..0]),
    ] {
        let res = video_response(data, range);
        assert_eq!(res.status().as_u16(), status);
        assert_eq!(res.body().as_ref(), body);
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let events = EventLoopBuilder::<()>::with_user_event().build();
    let window = WindowBuilder::new()
        .with_title("喵历 · Cat Calendar")
        .with_inner_size(LogicalSize::new(896.0, 672.0))
        .with_min_inner_size(LogicalSize::new(640.0, 480.0))
        .build(&events)?;
    let proxy = events.create_proxy();
    let webview = WebViewBuilder::new()
        .with_custom_protocol("catcalendar".into(), |_, request| {
            let (status, mime, bytes) = match resource(request.uri().path()) {
                Some((mime, data)) => (200, mime, data),
                None => (404, "text/plain", &b"Missing resource"[..]),
            };
            if mime == "video/mp4" {
                // WebKit probes local media with byte-range requests before playing.
                let range = request.headers().get("Range").and_then(|r| r.to_str().ok());
                return video_response(bytes, range);
            }
            Response::builder()
                .status(status)
                .header("Content-Type", mime)
                .body(Cow::Borrowed(bytes))
                .unwrap()
        })
        .with_navigation_handler(|url| {
            url == "catcalendar://localhost/" || url == "catcalendar://localhost/index.html"
        })
        .with_ipc_handler(move |request| {
            if request.body() == "close" {
                let _ = proxy.send_event(());
            }
        })
        .with_url("catcalendar://localhost/index.html")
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
