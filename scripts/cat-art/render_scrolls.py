"""Render 1152x864 @ 60 fps ultra-smooth Nano Banana cel animations for pulling
down the top-left starry-blue scroll (L2) and top-right vermilion red scroll (R2),
plus reverse roll-up clips — with strict canvas texture consistency locked to the
final full-bleed `scroll-{color}-plain.jpg` master across every unrolling panel!

Key upgrades:
  1. 60 fps native output (90f pull / 60f rollup) with fine-scale bidirectional
     DIS optical flow and smoothstep easing for silky motion.
  2. Canvas texture lock on Panels 3..7: detects the exact unrolling parchment
     cloth mask inside each Nano Banana cel (strictly excluding cat, paws,
     tassel, and wooden rollers), projects the matching bottom-anchored region
     of `scroll-{color}-plain.jpg` into that cloth region, and transfers only
     the low-frequency hand-painted shading/curl lighting so the watercolor
     clouds never morph or drift as the camera pushes into fullscreen!
  3. Frame 0 == exact 1152x864 `home-dual-scrolls.jpg`, Frame -1 == exact
     1152x864 `scroll-{color}-plain.jpg` (0.0px handoff difference).

Usage: python render_scrolls.py OUT_DIR  (e.g. design/miaoli/assets)
"""
from pathlib import Path
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
W, H, FPS = 1152, 864, 60
Y_GRID, X_GRID = np.mgrid[:H, :W].astype(np.float32)

_DIS = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
_DIS.setFinestScale(1)
_DIS.setGradientDescentIterations(30)
_DIS.setPatchSize(10)
_DIS.setPatchStride(3)


def smooth(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t * (3.0 - 2.0 * t)


def extract_9_panels(path):
    """Extract 3x3 exact 4:3 panels, trimming clean white gutters."""
    img = cv.imread(str(path))
    if img is None:
        raise FileNotFoundError(path)
    ih, iw = img.shape[:2]
    cw, ch = iw / 3.0, ih / 3.0
    mx = int(round(cw * 0.018))
    my = int(round(ch * 0.018))
    panels = []
    for r in range(3):
        for c in range(3):
            y0 = int(round(r * ch)) + my
            y1 = int(round((r + 1) * ch)) - my
            x0 = int(round(c * cw)) + mx
            x1 = int(round((c + 1) * cw)) - mx
            up = cv.resize(img[y0:y1, x0:x1], (W, H), interpolation=cv.INTER_LANCZOS4)
            blur = cv.GaussianBlur(up, (0, 0), 1.15)
            sharp = cv.addWeighted(up, 1.30, blur, -0.30, 0)
            panels.append(sharp)
    return panels


def align_early_panels_to_home(panels, home_master, color):
    ref_gray = cv.cvtColor(home_master, cv.COLOR_BGR2GRAY)
    mask = np.zeros((H, W), np.uint8)
    mask[735:855, 220:930] = 255
    if color == 'blue':
        mask[30:170, 610:1110] = 255
    else:
        mask[30:170, 40:540] = 255
    criteria = (cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 100, 1e-4)

    out = list(panels)
    out[0] = home_master.copy()
    for idx in (1, 2, 3):
        warp = np.eye(2, 3, dtype=np.float32)
        try:
            _, warp = cv.findTransformECC(
                ref_gray, cv.cvtColor(panels[idx], cv.COLOR_BGR2GRAY),
                warp, cv.MOTION_AFFINE, criteria, inputMask=mask,
            )
            out[idx] = cv.warpAffine(
                panels[idx], warp, (W, H),
                flags=cv.INTER_LANCZOS4 + cv.WARP_INVERSE_MAP,
                borderMode=cv.BORDER_REPLICATE,
            )
        except cv.error:
            pass
    return out


def lock_scroll_cloth_texture(panel, plain_master, color, panel_idx):
    """Replace the interior watercolor paper texture of the unrolling scroll in
    Panels 3..7 with the exact bottom-anchored `plain_master` texture while
    preserving Nano Banana's hand-drawn rollers, cat, tassel, and curl shading!"""
    b = panel[:, :, 0].astype(np.float32)
    g = panel[:, :, 1].astype(np.float32)
    r = panel[:, :, 2].astype(np.float32)

    if color == 'blue':
        # Deep indigo scroll fabric (distinct from teal tablecloth at bottom y>730 in early panels)
        cloth = (b > r + 14.0) & (b > g + 4.0) & (r < 95.0) & (b > 35.0)
        if panel_idx <= 5:
            # Exclude bottom teal tablecloth in early panels where desk is visible
            cloth[int(H * 0.78):, :] = False
    else:
        # Vermilion red xuan-paper scroll fabric (distinct from ginger cat fur via strong R-G & R-B!)
        cloth = (r - b > 68.0) & (r - g > 48.0) & (r > 135.0) & (g < 125.0)
        if panel_idx <= 5:
            # Exclude top-left untouched area
            cloth[:, :int(W * 0.42)] = False

    # Keep the single largest connected component = the unrolling scroll sheet!
    cloth_u8 = cloth.astype(np.uint8)
    # Open slightly to detach any thin tassel cord or border overlap
    cloth_u8 = cv.morphologyEx(cloth_u8, cv.MORPH_OPEN, cv.getStructuringElement(cv.MORPH_ELLIPSE, (9, 9)))
    cloth_u8 = cv.morphologyEx(cloth_u8, cv.MORPH_CLOSE, cv.getStructuringElement(cv.MORPH_ELLIPSE, (15, 15)))
    n_lbl, labels, stats, _ = cv.connectedComponentsWithStats(cloth_u8, connectivity=8)
    if n_lbl <= 1:
        return panel
    areas = [(stats[lid, cv.CC_STAT_AREA], lid) for lid in range(1, n_lbl)]
    best_area, best_lid = max(areas)
    if best_area < 8000:
        return panel

    mask = (labels == best_lid).astype(np.float32)
    # Trim 4px inward so the hand-drawn wooden roller edges & black ink borders stay 100% crisp!
    mask = cv.erode(mask, cv.getStructuringElement(cv.MORPH_ELLIPSE, (9, 9)))
    ys, xs = np.where(mask > 0.5)
    if len(ys) < 100:
        return panel

    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    cw = max(16, x1 - x0 + 1)
    ch = max(16, y1 - y0 + 1)

    # Bottom-anchored crop from exact plain_master matching the scroll's current aspect ratio!
    # As cw -> W and ch -> H (Panel 7 -> Panel 8), this converges 1:1 to exact plain_master!
    scale = cw / float(W)
    src_h = min(float(H), ch / max(0.28, scale))
    src_y0 = int(round(max(0.0, float(H) - src_h)))
    src_slice = plain_master[src_y0:H, 0:W]
    tex_patch = cv.resize(src_slice, (cw, ch), interpolation=cv.INTER_AREA).astype(np.float32)

    # Preserve ONLY the very-low-frequency roll-edge curl shading from Nano Banana (fades to 0 by panel 7)
    orig_roi = panel[y0:y1 + 1, x0:x1 + 1].astype(np.float32)
    orig_lum = cv.GaussianBlur(cv.cvtColor(orig_roi.astype(np.uint8), cv.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 28.0)
    tex_lum  = cv.GaussianBlur(cv.cvtColor(tex_patch.astype(np.uint8), cv.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 28.0)
    shade_ratio = np.clip(orig_lum / np.maximum(18.0, tex_lum), 0.78, 1.18)
    # Attenuate shading ratio as we approach full-bleed (panel 7 is nearly flat 1.0)
    shade_weight = max(0.0, 0.45 * (7 - panel_idx) / 4.0)
    shade = 1.0 * (1.0 - shade_weight) + shade_ratio * shade_weight
    lit_tex = np.clip(tex_patch * shade[:, :, None], 0, 255)

    # Softly feather mask edges (6px) so hand-painted scroll edges blend seamlessly into locked texture
    feathered = cv.GaussianBlur(mask[y0:y1 + 1, x0:x1 + 1], (0, 0), 5.0)[:, :, None]
    out = panel.copy()
    blended = orig_roi * (1.0 - feathered) + lit_tex * feathered
    out[y0:y1 + 1, x0:x1 + 1] = np.clip(np.rint(blended), 0, 255).astype(np.uint8)
    return out


def pair_flow(a, b):
    ga = cv.cvtColor(a, cv.COLOR_BGR2GRAY)
    gb = cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    fab = cv.GaussianBlur(_DIS.calc(ga, gb, None), (0, 0), 3.0)
    fba = cv.GaussianBlur(_DIS.calc(gb, ga, None), (0, 0), 3.0)
    return fab, fba


def interp_flow_safe(a, b, fab, fba, t):
    if t <= 0.001:
        return a
    if t >= 0.999:
        return b
    u_to_a = -t * fab
    u_to_b = -(1.0 - t) * fba
    for _ in range(4):
        f_ab_s = cv.remap(fab, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        f_ba_s = cv.remap(fba, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        vel = 0.5 * (f_ab_s - f_ba_s)
        u_to_a = -t * vel
        u_to_b = (1.0 - t) * vel
    err = np.linalg.norm(f_ab_s + f_ba_s, axis=2)
    conf = np.clip((48.0 - err) / 22.0, 0.0, 1.0).astype(np.float32)
    conf = cv.GaussianBlur(conf, (0, 0), 4.0)[:, :, None]
    u_to_a = cv.GaussianBlur(u_to_a, (0, 0), 2.0)
    u_to_b = cv.GaussianBlur(u_to_b, (0, 0), 2.0)
    wa = cv.remap(a, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    wb = cv.remap(b, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    flow_blend = wa.astype(np.float32) * (1.0 - t) + wb.astype(np.float32) * t
    clean_blend = a.astype(np.float32) * (1.0 - t) + b.astype(np.float32) * t
    return np.rint(flow_blend * conf + clean_blend * (1.0 - conf)).astype(np.uint8)


def play_arc(keyframes, weights, total_frames):
    flows = [pair_flow(keyframes[i], keyframes[i + 1]) for i in range(len(weights))]
    cum = np.cumsum([0.0] + list(weights), dtype=np.float64)
    cum /= cum[-1]
    out = []
    for i in range(1, total_frames + 1):
        u = smooth(i / total_frames)
        idx = int(np.searchsorted(cum, u, side='right')) - 1
        idx = max(0, min(len(weights) - 1, idx))
        lt = (u - cum[idx]) / (cum[idx + 1] - cum[idx])
        fab, fba = flows[idx]
        out.append(interp_flow_safe(keyframes[idx], keyframes[idx + 1], fab, fba, float(np.clip(lt, 0.0, 1.0))))
    return out


def write_mp4(frames, out_path):
    args = [
        'ffmpeg', '-loglevel', 'error', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
        '-i', 'pipe:0', '-an',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '15',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        str(out_path),
    ]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as p:
        for fr in frames:
            p.stdin.write(fr.tobytes())
        p.stdin.close()
        assert p.wait() == 0


def build_scroll(color, out_dir):
    home_master = cv.imread(str(out_dir / 'home-dual-scrolls.jpg'))
    plain_master = cv.imread(str(out_dir / f'scroll-{color}-plain.jpg'))
    assert home_master is not None and plain_master is not None

    sheet_path = ROOT / f'poses/scroll-{color}-nb-9f.jpg'
    panels = extract_9_panels(sheet_path)
    panels = align_early_panels_to_home(panels, home_master, color)
    # Lock unrolling scroll parchment texture in Panels 3..7 directly to plain_master!
    for idx in (3, 4, 5, 6, 7):
        panels[idx] = lock_scroll_cloth_texture(panels[idx], plain_master, color, idx)
    panels[8] = plain_master.copy()

    frames = [home_master.copy()]
    # Phase 1: Cat lifts paw & grips tassel (24f @ 60fps = 0.40s)
    frames += play_arc(panels[0:3], [1.0, 1.0], 24)
    # Phase 2: Cat pulls tassel -> texture-locked scroll unrolls & camera pushes in (66f @ 60fps = 1.10s)
    frames += play_arc(panels[2:9], [1.0, 1.0, 1.0, 1.0, 0.95, 0.9], 66)

    assert np.array_equal(frames[0], home_master), "start frame must equal home_master"
    assert np.array_equal(frames[-1], plain_master), "end frame must equal plain_master"

    write_mp4(frames, out_dir / f'scroll-{color}-pull.mp4')
    rev_idx = np.linspace(len(frames) - 1, 0, 64).round().astype(int)
    write_mp4([frames[i] for i in rev_idx], out_dir / f'scroll-{color}-rollup.mp4')

    # Save texture-locked 3x3 preview sheet for the gallery!
    tw, th, pad = 384, 288, 6
    grid = np.full((3 * th + 4 * pad, 3 * tw + 4 * pad, 3), 248, dtype=np.uint8)
    for k in range(9):
        r, c = divmod(k, 3)
        y0, x0 = pad + r * (th + pad), pad + c * (tw + pad)
        grid[y0:y0 + th, x0:x0 + tw] = cv.resize(panels[k], (tw, th), interpolation=cv.INTER_AREA)
    cv.imwrite(str(out_dir / f'scroll-{color}-pull-preview.jpg'), grid, [cv.IMWRITE_JPEG_QUALITY, 94])
    print(f'{color}: 60fps texture-locked {W}x{H} pull={len(frames)}f ({len(frames)/FPS:.2f}s), rollup={len(rev_idx)}f ({len(rev_idx)/FPS:.2f}s), 0px diff!', flush=True)


if __name__ == '__main__':
    cv.setNumThreads(4)
    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    build_scroll('blue', out_dir)
    build_scroll('red', out_dir)
