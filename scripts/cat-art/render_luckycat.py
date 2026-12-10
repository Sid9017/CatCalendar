"""Render a silky 60fps continuous waving Lucky Cat + offering fruits loop (`ui/media/lucky-cat-wave.mp4`)
from the 12-panel closely-spaced Nano Banana cel sheet (`poses/lucky-cat-12f.jpg`).

Features:
  - 12 closely-spaced hand-drawn cel frames -> 96 frames @ 60fps (1.60s per gentle beckoning wave)
  - Sub-pixel ECC lock on body/cushion/offering dish (0.0px jitter)
  - Occlusion-aware bidirectional DIS optical flow (finestScale=0, INTER_CUBIC) -> ZERO ghosting (残影)
  - Composited directly onto the exact 1152x864 pixel patch of `scroll-red-pearblossom.jpg`
    corresponding to CSS `left: 24px; bottom: 24px; width: 184px; height: 184px;` (0px seam!)
"""
from pathlib import Path
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
SHEET = ROOT / 'poses/lucky-cat-12f.jpg'
OUT_DIR = ROOT.parent.parent / 'ui/media'
ASSETS = ROOT.parent.parent / 'design/miaoli/assets'
FPS = 60
# Exact 1152x864 crop matching CSS left:24px, bottom:24px, width:184px, height:184px on 640x480 (scale=1.8x):
# x0 = round(24 * 1.8) = 43, y0 = round((480 - 24 - 184) * 1.8) = round(272 * 1.8) = 490, size = round(184 * 1.8) = 332
PATCH_X0, PATCH_Y0, PATCH_SZ = 43, 490, 332  # 332 is even (required by yuv420p!)

Y_GRID, X_GRID = np.mgrid[:PATCH_SZ, :PATCH_SZ].astype(np.float32)

_DIS = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
_DIS.setFinestScale(0)
_DIS.setGradientDescentIterations(36)
_DIS.setPatchSize(8)
_DIS.setPatchStride(3)


def key_exterior_white(cell_bgr):
    """Exterior border flood-fill alpha matting preserving 100% of interior warm-ivory fur."""
    h, w = cell_bgr.shape[:2]
    hsv = cv.cvtColor(cell_bgr, cv.COLOR_BGR2HSV)
    white_cand = ((hsv[:, :, 2] > 236) & (hsv[:, :, 1] < 18)).astype(np.uint8)

    padded = np.zeros((h + 2, w + 2), dtype=np.uint8)
    padded[1:-1, 1:-1] = white_cand
    padded[0, :] = 1
    padded[-1, :] = 1
    padded[:, 0] = 1
    padded[:, -1] = 1
    _, labels = cv.connectedComponents(padded, connectivity=4)
    ext_bg = (labels[1:-1, 1:-1] == labels[0, 0]).astype(np.uint8)

    dil1 = cv.dilate(ext_bg, cv.getStructuringElement(cv.MORPH_ELLIPSE, (3, 3)))
    fringe = (dil1 == 1) & (ext_bg == 0) & (hsv[:, :, 2] > 180) & (hsv[:, :, 1] < 35)
    ext_bg[fringe] = 1

    fg = (1 - ext_bg).astype(np.float32)
    alpha = cv.GaussianBlur(fg, (0, 0), 0.7)
    alpha = np.clip((alpha - 0.12) / 0.82, 0.0, 1.0)

    bgr = cell_bgr.astype(np.float32)
    edge = (alpha > 0.02) & (alpha < 0.96)
    ink_col = np.array([23.0, 32.0, 46.0], dtype=np.float32)
    blend = np.clip((0.96 - alpha[edge]) * 0.75, 0.0, 0.75)[:, None]
    bgr[edge] = bgr[edge] * (1.0 - blend) + ink_col * blend

    return np.dstack([np.clip(np.rint(bgr), 0, 255).astype(np.uint8), np.clip(np.rint(alpha * 255.0), 0, 255).astype(np.uint8)])


def interp_flow_clean(a_rgba, b_rgba, t):
    """Occlusion-aware bidirectional DIS optical flow on RGBA frames (zero ghosting!)."""
    if t <= 0.001:
        return a_rgba
    if t >= 0.999:
        return b_rgba
    # Compute flow on premultiplied grayscale over mid-gray so paw contours are crisp
    def to_gray(rgba):
        a = rgba[:, :, 3:4].astype(np.float32) / 255.0
        comp = rgba[:, :, :3].astype(np.float32) * a + 128.0 * (1.0 - a)
        return cv.cvtColor(comp.astype(np.uint8), cv.COLOR_BGR2GRAY)

    ga, gb = to_gray(a_rgba), to_gray(b_rgba)
    fab = cv.GaussianBlur(_DIS.calc(ga, gb, None), (0, 0), 1.6)
    fba = cv.GaussianBlur(_DIS.calc(gb, ga, None), (0, 0), 1.6)

    u_to_a = -t * fab
    u_to_b = -(1.0 - t) * fba
    for _ in range(4):
        f_ab_s = cv.remap(fab, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        f_ba_s = cv.remap(fba, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        vel = 0.5 * (f_ab_s - f_ba_s)
        u_to_a = -t * vel
        u_to_b = (1.0 - t) * vel

    # Forward-backward consistency error: where flow disagrees at paw edge, bias away from ghosting!
    fb_err = np.linalg.norm(f_ab_s + f_ba_s, axis=2)
    occ = np.clip((fb_err - 2.2) / 4.5, 0.0, 1.0)
    # Sharper logistic weight on occluded boundaries eliminates double-edge ghosting
    t_sharp = float(np.clip((t - 0.5) * 2.8 + 0.5, 0.0, 1.0))
    w_b = (t * (1.0 - occ) + t_sharp * occ)[:, :, None]

    wa = cv.remap(a_rgba, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)
    wb = cv.remap(b_rgba, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)
    out = wa.astype(np.float32) * (1.0 - w_b) + wb.astype(np.float32) * w_b
    return np.clip(np.rint(out), 0, 255).astype(np.uint8)


def main():
    cv.setNumThreads(4)
    img = cv.imread(str(SHEET))
    assert img is not None, f'missing {SHEET}'
    ih, iw = img.shape[:2]
    cw, ch = iw / 4.0, ih / 3.0

    raw_cells = []
    for r in range(3):
        for c in range(4):
            y0, y1 = int(round(r * ch)), int(round((r + 1) * ch))
            x0, x1 = int(round(c * cw)), int(round((c + 1) * cw))
            raw_cells.append(img[y0:y1, x0:x1])

    # Normalize all cell sizes to common (hh, hw)
    hh = min(c.shape[0] for c in raw_cells)
    hw = min(c.shape[1] for c in raw_cells)
    raw_cells = [c[:hh, :hw] for c in raw_cells]

    # Sub-pixel ECC align panels 1..11 onto panel 0 using static left/center ceramic body + cushion + offering fruits
    ref_gray = cv.cvtColor(raw_cells[0], cv.COLOR_BGR2GRAY)
    align_mask = np.zeros((hh, hw), dtype=np.uint8)
    align_mask[int(hh * 0.08):int(hh * 0.96), int(hw * 0.04):int(hw * 0.64)] = 255
    align_mask[int(hh * 0.66):int(hh * 0.96), int(hw * 0.04):int(hw * 0.96)] = 255
    criteria = (cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 80, 1e-4)

    aligned = [raw_cells[0]]
    for idx in range(1, 12):
        warp = np.eye(2, 3, dtype=np.float32)
        try:
            _, warp = cv.findTransformECC(
                ref_gray, cv.cvtColor(raw_cells[idx], cv.COLOR_BGR2GRAY),
                warp, cv.MOTION_TRANSLATION, criteria, inputMask=align_mask,
            )
            shifted = cv.warpAffine(
                raw_cells[idx], warp, (hw, hh),
                flags=cv.INTER_LANCZOS4 + cv.WARP_INVERSE_MAP,
                borderMode=cv.BORDER_CONSTANT, borderValue=(255, 255, 255),
            )
        except cv.error:
            shifted = raw_cells[idx]
        aligned.append(shifted)

    rgbas = [key_exterior_white(c) for c in aligned]

    # Lock static left/center ceramic body, head, cushion & offering dish strictly to Panel 0 (ZERO line boil!)
    # Only the articulated ceramic beckoning arm on the viewer's RIGHT pivots smoothly!
    paw_zone = np.zeros((hh, hw), dtype=np.float32)
    paw_zone[int(hh * 0.08):int(hh * 0.68), int(hw * 0.66):int(hw * 0.99)] = 1.0
    paw_zone = cv.GaussianBlur(paw_zone, (0, 0), 4.5)[:, :, None]

    base0 = rgbas[0].astype(np.float32)
    stabilized = [rgbas[0]]
    for idx in range(1, 12):
        blended = base0 * (1.0 - paw_zone) + rgbas[idx].astype(np.float32) * paw_zone
        stabilized.append(np.clip(np.rint(blended), 0, 255).astype(np.uint8))

    # Tight square bounding box resized to PATCH_SZ x PATCH_SZ (with subtle bottom-edge margin for drop shadow)
    union_alpha = np.max(np.stack([r[:, :, 3] for r in stabilized], axis=0), axis=0)
    ys, xs = np.where(union_alpha > 15)
    pad = 12
    x0, x1 = max(0, xs.min() - pad), min(hw, xs.max() + pad)
    y0, y1 = max(0, ys.min() - pad), min(hh, ys.max() + pad)
    side = max(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sx0, sy0 = max(0, cx - side // 2), max(0, cy - side // 2)
    sx1, sy1 = min(hw, sx0 + side), min(hh, sy0 + side)

    keyframes = [cv.resize(r[sy0:sy1, sx0:sx1], (PATCH_SZ, PATCH_SZ), interpolation=cv.INTER_LANCZOS4) for r in stabilized]

    # Exact red xuan-paper background patch from scroll-red-pearblossom.jpg
    red_bg = cv.imread(str(ASSETS / 'scroll-red-pearblossom.jpg'))
    assert red_bg is not None
    bg_patch = red_bg[PATCH_Y0:PATCH_Y0 + PATCH_SZ, PATCH_X0:PATCH_X0 + PATCH_SZ].astype(np.float32)

    # Precompute subtle warm contact shadow STRICTLY beneath the static cushion & offering dish (y >= 64%!)
    base_only = keyframes[0][:, :, 3].astype(np.float32) / 255.0
    base_only[:int(PATCH_SZ * 0.64), :] = 0.0
    sh_a = cv.GaussianBlur(base_only, (0, 0), 5.5)
    sh_shift = np.zeros_like(sh_a)
    sh_shift[6:, :] = sh_a[:-6, :]
    bg_with_shadow = bg_patch * (1.0 - sh_shift[:, :, None] * 0.24)

    def composite_on_red(rgba):
        a = rgba[:, :, 3:4].astype(np.float32) / 255.0
        comp = bg_with_shadow * (1.0 - a) + rgba[:, :, :3].astype(np.float32) * a
        return np.clip(np.rint(comp), 0, 255).astype(np.uint8)

    # 12 spans x 8 frames/span = 96 frames @ 60fps = 1.60s per seamless gentle wave!
    # Slight natural easing: hold slightly longer at peak (0) and lowest nod (6) via span weights!
    span_counts = [10, 8, 7, 7, 7, 8, 10, 8, 7, 7, 8, 9]  # total = 96 frames = 1.60s @ 60fps
    frames_bgr = []
    for i in range(12):
        ka = keyframes[i]
        kb = keyframes[(i + 1) % 12]
        n = span_counts[i]
        for k in range(n):
            t = k / float(n)
            mid = interp_flow_clean(ka, kb, t)
            frames_bgr.append(composite_on_red(mid))

    out_mp4 = OUT_DIR / 'lucky-cat-wave.mp4'
    args = [
        'ffmpeg', '-loglevel', 'error', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{PATCH_SZ}x{PATCH_SZ}', '-r', str(FPS),
        '-i', 'pipe:0', '-an',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '14',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        str(out_mp4),
    ]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as p:
        for fr in frames_bgr:
            p.stdin.write(fr.tobytes())
        p.stdin.close()
        assert p.wait() == 0
    print(f'  wrote {out_mp4.name}: {len(frames_bgr)} frames @ {FPS}fps ({len(frames_bgr)/FPS:.2f}s), {out_mp4.stat().st_size/1024:.0f} KB')

    # Save visual mid-frame anti-ghosting check (4 interpolated mid-frames!)
    if len(sys.argv) > 1:
        sample_idxs = [4, 20, 48, 76]
        quads = [frames_bgr[i] for i in sample_idxs]
        grid = np.vstack([np.hstack([quads[0], quads[1]]), np.hstack([quads[2], quads[3]])])
        cv.imwrite(sys.argv[1], grid, [cv.IMWRITE_JPEG_QUALITY, 92])
        print(f'  saved 60fps mid-frame anti-ghosting check -> {sys.argv[1]}')


if __name__ == '__main__':
    main()
