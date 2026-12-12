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
        "/screen.css" => (
            "text/css; charset=utf-8",
            include_bytes!("../ui/screen.css"),
        ),
        "/cat-rig-25d.js" => (
            "text/javascript; charset=utf-8",
            include_bytes!("../ui/cat-rig-25d.js"),
        ),
        "/tarot-hearthstone.js" => (
            "text/javascript; charset=utf-8",
            include_bytes!("../ui/tarot-hearthstone.js"),
        ),
        "/divination.js" => (
            "text/javascript; charset=utf-8",
            include_bytes!("../ui/divination.js"),
        ),
        "/cat-calendar.js" => (
            "text/javascript; charset=utf-8",
            include_bytes!("../ui/cat-calendar.js"),
        ),
        "/vendor/lunar.js" => (
            "text/javascript; charset=utf-8",
            include_bytes!("../ui/vendor/lunar.js"),
        ),

        // Bundled offline fonts (100% Traditional + Simplified Chinese calligraphy + vintage Gothic)
        "/fonts/lxgw-wenkai-tc-bold.woff2" => (
            "font/woff2",
            include_bytes!("../ui/fonts/lxgw-wenkai-tc-bold.woff2"),
        ),
        "/fonts/grenze-gotisch.ttf" => {
            ("font/ttf", include_bytes!("../ui/fonts/grenze-gotisch.ttf"))
        }

        // 1152x864 HD Home masters & zero-occlusion prop-switch videos
        "/media/home-dual-scrolls.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/home-dual-scrolls.jpg"),
        ),
        "/media/home-orb.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/home-orb.jpg"),
        ),
        "/media/home-tarot.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/home-tarot.jpg"),
        ),
        "/media/prop-compass-toss.mp4" => (
            "video/mp4",
            include_bytes!("../ui/media/prop-compass-toss.mp4"),
        ),
        "/media/prop-compass-fetch.mp4" => (
            "video/mp4",
            include_bytes!("../ui/media/prop-compass-fetch.mp4"),
        ),
        "/media/prop-orb-toss.mp4" => {
            ("video/mp4", include_bytes!("../ui/media/prop-orb-toss.mp4"))
        }
        "/media/prop-orb-fetch.mp4" => (
            "video/mp4",
            include_bytes!("../ui/media/prop-orb-fetch.mp4"),
        ),
        "/media/prop-tarot-toss.mp4" => (
            "video/mp4",
            include_bytes!("../ui/media/prop-tarot-toss.mp4"),
        ),
        "/media/prop-tarot-fetch.mp4" => (
            "video/mp4",
            include_bytes!("../ui/media/prop-tarot-fetch.mp4"),
        ),

        // Real-time 60fps 2.5D 34-Joint WebGL Home Cat Rig layers (native 1152x864 HD, zero blur/flicker!)
        "/media/rig/bg-paper.jpg" => ("image/jpeg", include_bytes!("../ui/media/rig/bg-paper.jpg")),
        "/media/rig/tassel-blue.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/tassel-blue.png"),
        ),
        "/media/rig/tassel-red.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/tassel-red.png"),
        ),
        "/media/rig/cat-torso.png" => {
            ("image/png", include_bytes!("../ui/media/rig/cat-torso.png"))
        }
        "/media/rig/cat-torso-right-open.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/cat-torso-right-open.png"),
        ),
        "/media/rig/cat-torso-both-open.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/cat-torso-both-open.png"),
        ),
        "/media/rig/table-front.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/table-front.png"),
        ),
        "/media/rig/roller-blue.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/roller-blue.png"),
        ),
        "/media/rig/roller-red.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/roller-red.png"),
        ),
        "/media/rig/cat-paw-left-rest.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/cat-paw-left-rest.png"),
        ),
        "/media/rig/cat-paw-left-raised.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/cat-paw-left-raised.png"),
        ),
        "/media/rig/cat-ear-left.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/cat-ear-left.png"),
        ),
        "/media/rig/cat-ear-right.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/cat-ear-right.png"),
        ),
        "/media/rig/cat-head.png" => ("image/png", include_bytes!("../ui/media/rig/cat-head.png")),
        "/media/rig/expr-eyes.jpg" => (
            "image/jpeg",
            include_bytes!("../ui/media/rig/expr-eyes.jpg"),
        ),
        "/media/rig/expr-mouth.jpg" => (
            "image/jpeg",
            include_bytes!("../ui/media/rig/expr-mouth.jpg"),
        ),
        "/media/rig/prop-compass.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/prop-compass.png"),
        ),
        "/media/rig/prop-orb.png" => ("image/png", include_bytes!("../ui/media/rig/prop-orb.png")),
        "/media/rig/prop-tarot.png" => (
            "image/png",
            include_bytes!("../ui/media/rig/prop-tarot.png"),
        ),
        "/media/lucky-cat-wave.mp4" => (
            "video/mp4",
            include_bytes!("../ui/media/lucky-cat-wave.mp4"),
        ),

        // LUNA 78-Card Tarot Deck Atlas + Clean Desk + Physical Card Back + Top Cat Paws
        "/media/tarot/luna-deck-atlas.jpg" => (
            "image/jpeg",
            include_bytes!("../ui/media/tarot/luna-deck-atlas.jpg"),
        ),
        "/media/tarot/tarot-desk-clean.jpg" => (
            "image/jpeg",
            include_bytes!("../ui/media/tarot/tarot-desk-clean.jpg"),
        ),
        "/media/tarot/tarot-paws-top.png" => (
            "image/png",
            include_bytes!("../ui/media/tarot/tarot-paws-top.png"),
        ),
        "/media/tarot/tarot-card-back.png" => (
            "image/png",
            include_bytes!("../ui/media/tarot/tarot-card-back.png"),
        ),
        "/media/tarot/tarot-prop-bell.png" => (
            "image/png",
            include_bytes!("../ui/media/tarot/tarot-prop-bell.png"),
        ),
        "/media/tarot/tarot-prop-hourglass.png" => (
            "image/png",
            include_bytes!("../ui/media/tarot/tarot-prop-hourglass.png"),
        ),
        "/media/tarot/tarot-prop-book.png" => (
            "image/png",
            include_bytes!("../ui/media/tarot/tarot-prop-book.png"),
        ),

        // 1152x864 @ 60fps texture-locked Nano Banana scroll animations + HD plain/art masters
        "/media/scroll-blue-pull.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/scroll-blue-pull.mp4"),
        ),
        "/media/scroll-blue-rollup.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/scroll-blue-rollup.mp4"),
        ),
        "/media/scroll-blue-plain.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/scroll-blue-plain.jpg"),
        ),
        "/media/scroll-blue-constellations.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/scroll-blue-constellations.jpg"),
        ),
        "/media/paw-today-stamp.png" => (
            "image/png",
            include_bytes!("../ui/media/paw-today-stamp.png"),
        ),
        "/media/scroll-red-pull.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/scroll-red-pull.mp4"),
        ),
        "/media/scroll-red-rollup.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/scroll-red-rollup.mp4"),
        ),
        "/media/scroll-red-plain.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/scroll-red-plain.jpg"),
        ),
        "/media/scroll-red-pearblossom.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/scroll-red-pearblossom.jpg"),
        ),

        // 1152x864 @ 48fps hand-drawn camera crane arcs & top-down scenes
        "/media/camera-compass-enter.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/camera-compass-enter.mp4"),
        ),
        "/media/camera-compass-leave.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/camera-compass-leave.mp4"),
        ),
        "/media/camera-orb-enter.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/camera-orb-enter.mp4"),
        ),
        "/media/camera-orb-leave.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/camera-orb-leave.mp4"),
        ),
        "/media/camera-tarot-enter.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/camera-tarot-enter.mp4"),
        ),
        "/media/camera-tarot-leave.mp4" => (
            "video/mp4",
            include_bytes!("../design/miaoli/assets/camera-tarot-leave.mp4"),
        ),
        "/media/scene-mingpan.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/scene-mingpan.jpg"),
        ),
        "/media/scene-orb.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/scene-orb.jpg"),
        ),
        "/media/scene-tarot.jpg" => (
            "image/jpeg",
            include_bytes!("../design/miaoli/assets/scene-tarot.jpg"),
        ),

        // Mingpan desk prop silhouette cutouts for true contour glow
        "/media/mp-prop-bazi.png" => (
            "image/png",
            include_bytes!("../design/miaoli/assets/mp-prop-bazi.png"),
        ),
        "/media/mp-prop-liuyao.png" => (
            "image/png",
            include_bytes!("../design/miaoli/assets/mp-prop-liuyao.png"),
        ),
        "/media/mp-prop-meihua.png" => (
            "image/png",
            include_bytes!("../design/miaoli/assets/mp-prop-meihua.png"),
        ),
        "/media/mp-prop-qimen.png" => (
            "image/png",
            include_bytes!("../design/miaoli/assets/mp-prop-qimen.png"),
        ),
        _ => return None,
    })
}

fn video_response(data: &'static [u8], range: Option<&str>) -> Response<Cow<'static, [u8]>> {
    let len = data.len();
    let mut builder = Response::builder()
        .header("Content-Type", "video/mp4")
        .header("Accept-Ranges", "bytes")
        .header("Access-Control-Allow-Origin", "*");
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

#[test]
fn all_embedded_resources_resolve() {
    for path in [
        "/",
        "/index.html",
        "/screen.css",
        "/cat-rig-25d.js",
        "/tarot-hearthstone.js",
        "/divination.js",
        "/cat-calendar.js",
        "/fonts/lxgw-wenkai-tc-bold.woff2",
        "/fonts/grenze-gotisch.ttf",
        "/media/home-dual-scrolls.jpg",
        "/media/scroll-blue-pull.mp4",
        "/media/scroll-red-pull.mp4",
        "/media/camera-compass-enter.mp4",
        "/media/mp-prop-bazi.png",
        "/media/rig/bg-paper.jpg",
        "/media/rig/tassel-blue.png",
        "/media/rig/tassel-red.png",
        "/media/rig/cat-torso.png",
        "/media/rig/cat-torso-right-open.png",
        "/media/rig/cat-torso-both-open.png",
        "/media/rig/table-front.png",
        "/media/rig/roller-blue.png",
        "/media/rig/roller-red.png",
        "/media/rig/cat-paw-left-rest.png",
        "/media/rig/cat-paw-left-raised.png",
        "/media/rig/cat-ear-left.png",
        "/media/rig/cat-ear-right.png",
        "/media/rig/cat-head.png",
        "/media/rig/expr-eyes.jpg",
        "/media/rig/expr-mouth.jpg",
        "/media/rig/prop-compass.png",
        "/media/rig/prop-orb.png",
        "/media/rig/prop-tarot.png",
        "/media/lucky-cat-wave.mp4",
        "/media/tarot/luna-deck-atlas.jpg",
        "/media/tarot/tarot-desk-clean.jpg",
        "/media/tarot/tarot-paws-top.png",
        "/media/tarot/tarot-card-back.png",
        "/media/tarot/tarot-prop-bell.png",
        "/media/tarot/tarot-prop-hourglass.png",
        "/media/tarot/tarot-prop-book.png",
        "/media/paw-today-stamp.png",
    ] {
        let res = resource(path);
        assert!(res.is_some(), "missing embedded resource: {path}");
        assert!(
            !res.unwrap().1.is_empty(),
            "empty embedded resource: {path}"
        );
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let events = EventLoopBuilder::<()>::with_user_event().build();
    let window = WindowBuilder::new()
        .with_title("喵历 · Cat Calendar")
        .with_inner_size(LogicalSize::new(960.0, 720.0))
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
                .header("Access-Control-Allow-Origin", "*")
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
