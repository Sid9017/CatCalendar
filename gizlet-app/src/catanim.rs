//! Streaming 48fps+ HD `.catanim` frame-pack player (one reusable GPU Texture2D, on-the-fly zune-jpeg decode).
//! Binary layout:
//!   [0..8]   magic: b"CATANIM1"
//!   [8..10]  width: u16 LE
//!   [10..12] height: u16 LE
//!   [12..14] fps: u16 LE
//!   [14..16] frame_count: u16 LE
//!   [16..]   frame_count * (offset: u32 LE, len: u32 LE), followed by raw RGB JPEG blobs.

use raylib_sys as ffi;
use std::cell::RefCell;
use std::path::Path;

pub struct CatAnimClip {
    pub width: u16,
    pub height: u16,
    pub fps: u16,
    pub frames: Vec<(usize, usize)>,
    data: Vec<u8>,
}

impl CatAnimClip {
    pub fn load(path: &Path) -> Option<Self> {
        let data = std::fs::read(path).ok()?;
        if data.len() < 16 || &data[0..8] != b"CATANIM1" {
            return None;
        }
        let width = u16::from_le_bytes([data[8], data[9]]);
        let height = u16::from_le_bytes([data[10], data[11]]);
        let fps = u16::from_le_bytes([data[12], data[13]]).max(1);
        let count = u16::from_le_bytes([data[14], data[15]]) as usize;
        if data.len() < 16 + count * 8 || count == 0 {
            return None;
        }
        let mut frames = Vec::with_capacity(count);
        for i in 0..count {
            let base = 16 + i * 8;
            let off = u32::from_le_bytes([data[base], data[base + 1], data[base + 2], data[base + 3]]) as usize;
            let len = u32::from_le_bytes([data[base + 4], data[base + 5], data[base + 6], data[base + 7]]) as usize;
            if off + len > data.len() {
                return None;
            }
            frames.push((off, len));
        }
        Some(Self { width, height, fps, frames, data })
    }

    pub fn duration(&self) -> f32 {
        self.frames.len() as f32 / self.fps as f32
    }

    pub fn frame_bytes(&self, idx: usize) -> &[u8] {
        let (off, len) = self.frames[idx.min(self.frames.len() - 1)];
        &self.data[off..off + len]
    }
}

struct PlayerInner {
    tex: ffi::Texture2D,
    tex_w: u16,
    tex_h: u16,
    last_clip_id: u8,
    last_frame: usize,
    rgb_buf: Vec<u8>,
}

/// Reusable single-texture GPU frame uploader (only ~2 MB VRAM even for 120+ HD 48fps frames!).
pub struct CatAnimPlayer {
    inner: RefCell<PlayerInner>,
}

impl CatAnimPlayer {
    pub fn new() -> Self {
        Self {
            inner: RefCell::new(PlayerInner {
                tex: ffi::Texture2D { id: 0, width: 0, height: 0, mipmaps: 0, format: 0 },
                tex_w: 0,
                tex_h: 0,
                last_clip_id: 255,
                last_frame: usize::MAX,
                rgb_buf: Vec::new(),
            }),
        }
    }

    /// Decode `frame_idx` of `clip` on demand (cached if unchanged) and draw fullscreen into (0, 0, vw, vh).
    pub fn draw(&self, clip_id: u8, clip: &CatAnimClip, frame_idx: usize, vw: f32, vh: f32) {
        let f_idx = frame_idx.min(clip.frames.len().saturating_sub(1));
        let mut st = self.inner.borrow_mut();

        if st.last_clip_id != clip_id || st.last_frame != f_idx || st.tex.id == 0 {
            let jpeg = clip.frame_bytes(f_idx);
            let mut dec = zune_jpeg::JpegDecoder::new(jpeg);
            if let Ok(pixels) = dec.decode() {
                if let Some(info) = dec.info() {
                    let w = info.width;
                    let h = info.height;
                    if st.tex.id == 0 || st.tex_w != w || st.tex_h != h {
                        if st.tex.id != 0 {
                            unsafe { ffi::UnloadTexture(st.tex); }
                        }
                        st.rgb_buf = pixels;
                        let img = ffi::Image {
                            data: st.rgb_buf.as_mut_ptr() as *mut std::ffi::c_void,
                            width: w as i32,
                            height: h as i32,
                            mipmaps: 1,
                            format: ffi::PixelFormat::PIXELFORMAT_UNCOMPRESSED_R8G8B8 as i32,
                        };
                        st.tex = unsafe { ffi::LoadTextureFromImage(img) };
                        if st.tex.id != 0 {
                            unsafe {
                                ffi::SetTextureFilter(st.tex, ffi::TextureFilter::TEXTURE_FILTER_BILINEAR as i32);
                            }
                        }
                        st.tex_w = w;
                        st.tex_h = h;
                    } else {
                        st.rgb_buf = pixels;
                        unsafe {
                            ffi::UpdateTexture(st.tex, st.rgb_buf.as_ptr() as *const std::ffi::c_void);
                        }
                    }
                    st.last_clip_id = clip_id;
                    st.last_frame = f_idx;
                }
            }
        }

        if st.tex.id != 0 {
            let src = ffi::Rectangle {
                x: 0.0,
                y: 0.0,
                width: st.tex.width as f32,
                height: st.tex.height as f32,
            };
            let dst = ffi::Rectangle { x: 0.0, y: 0.0, width: vw, height: vh };
            unsafe {
                ffi::DrawTexturePro(
                    st.tex,
                    src,
                    dst,
                    ffi::Vector2 { x: 0.0, y: 0.0 },
                    0.0,
                    ffi::Color { r: 255, g: 255, b: 255, a: 255 },
                );
            }
        }
    }
}
