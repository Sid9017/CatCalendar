"""Render 1152x864 @ 48 fps zero-scale-jump, zero-occlusion prop-switching clips
(toss + fetch) for Cat Calendar's three modes:
  - compass (命盘 / 罗盘)
  - orb     (水晶球)
  - tarot   (塔罗牌)

Every panel is aligned 1:1 to the exact teal tablecloth width (66.3%) and top Y
(y=751 / 864) of the 1152x864 HD home masters (`home-dual-scrolls.jpg`,
`home-orb.jpg`, `home-tarot.jpg`), leaving full headroom above the cat's ears
(ear top ~y=274) so the top dual hanging scrolls (y<216) NEVER occlude the cat
and switching props produces ZERO cat scale jump!

Usage: python render_props.py OUT_DIR  (e.g. ui/media)
"""
from pathlib import Path
import os
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT.parent.parent / 'design/miaoli/assets'
HD_SHEETS_DIR = Path(os.environ['PROP_HD_SHEETS_DIR']) if os.environ.get('PROP_HD_SHEETS_DIR') else None
W, H, FPS = 1152, 864, 48
Y_GRID, X_GRID = np.mgrid[:H, :W].astype(np.float32)

PROPS = ('compass', 'orb', 'tarot')
# Exact tablecloth geometry from 1152x864 home-dual-scrolls.jpg
DESK_TOP_Y = 751.0
DESK_WIDTH = 764.0
DESK_CX = 573.0
TABLE_FLOW_LOCK = np.clip((DESK_TOP_Y + 24.0 - Y_GRID) / 24.0, 0.0, 1.0)[:, :, None]

_DIS = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
_DIS.setFinestScale(0)
_DIS.setGradientDescentIterations(32)
_DIS.setPatchSize(12)
_DIS.setPatchStride(3)
_DIS.setUseSpatialPropagation(True)
_DIS.setVariationalRefinementIterations(5)


def smooth(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t * (3.0 - 2.0 * t)


def ease_in(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t


def ease_out(t):
    t = float(np.clip(t, 0.0, 1.0))
    return 1.0 - (1.0 - t) * (1.0 - t)


def load_home_masters():
    masters = {
        'compass': cv.imread(str(ASSETS / 'home-dual-scrolls.jpg')),
        'orb':     cv.imread(str(ASSETS / 'home-orb.jpg')),
        'tarot':   cv.imread(str(ASSETS / 'home-tarot.jpg')),
    }
    for k, v in masters.items():
        assert v is not None and v.shape[:2] == (H, W), f'missing/wrong size home master for {k}'
    return masters


def build_cream_and_scrolls_backdrop(home_compass):
    """Build a 100% seamless 1152x864 textured warm-parchment backdrop + crisp top dual
    scrolls directly from home_compass with ZERO vertical brightness seam."""
    bg = home_compass.copy()
    # Smoothly interpolate row-by-row between the clean left margin (x=10..125) and
    # right margin (x=1027..1142), then add back subtle zero-mean watercolor paper grain
    # sampled from the margins so there is ZERO step or brightness seam anywhere!
    y0 = 246
    left_band = home_compass[y0:H, 10:126].astype(np.float32)
    right_band = home_compass[y0:H, 1026:1142].astype(np.float32)
    left_edge = left_band[:, -18:, :].mean(axis=1, keepdims=True)    # (H-y0, 1, 3)
    right_edge = right_band[:, :18, :].mean(axis=1, keepdims=True)   # (H-y0, 1, 3)
    span_x0, span_x1 = 120, 1032
    span_w = span_x1 - span_x0
    t_x = np.linspace(0.0, 1.0, span_w, dtype=np.float32)[None, :, None]
    base_grad = left_edge * (1.0 - t_x) + right_edge * t_x

    # Extract zero-mean organic watercolor grain from left+right margins (no DC brightness offset!)
    grain_src = np.concatenate([left_band - cv.GaussianBlur(left_band, (0, 0), 18.0),
                                (left_band - cv.GaussianBlur(left_band, (0, 0), 18.0))[:, ::-1]], axis=1)
    reps = (span_w // grain_src.shape[1]) + 2
    grain_tile = np.tile(grain_src, (1, reps, 1))[:, :span_w]
    filled = np.clip(base_grad + grain_tile * 0.85, 0, 255)

    # Feather top boundary y0..y0+24 seamlessly into home_compass's upper cream wall
    by = np.ones((H - y0, 1, 1), dtype=np.float32)
    by[:24, :, :] = np.linspace(0.0, 1.0, 24, dtype=np.float32)[:, None, None]
    bx = np.ones((1, span_w, 1), dtype=np.float32)
    bx[:, :24, :] = np.linspace(0.0, 1.0, 24, dtype=np.float32)[None, :, None]
    bx[:, -24:, :] = np.linspace(1.0, 0.0, 24, dtype=np.float32)[None, :, None]
    m = by * bx
    roi = bg[y0:H, span_x0:span_x1].astype(np.float32)
    bg[y0:H, span_x0:span_x1] = np.clip(np.rint(roi * (1.0 - m) + filled * m), 0, 255).astype(np.uint8)
    cream_color = home_compass[200:245, 420:730].mean(axis=(0, 1)).astype(np.uint8)
    return bg, cream_color


def extract_sheet_aligned(path, backdrop, cream_color):
    """Extract 12 panels (4x3), align each panel 1:1 to the exact desk width (764px)
    and desk top Y (751px) of home_compass, and key out ONLY the exterior connected
    pure-white background via flood-fill so the cat's white fur/paws stay 100% solid
    while 100% of the background matches the warm parchment texture of home_compass."""
    img = cv.imread(str(path))
    if img is None:
        raise FileNotFoundError(path)
    ih, iw = img.shape[:2]
    cw, ch = iw / 4.0, ih / 3.0
    scroll_mask = np.zeros((H, W), dtype=np.float32)
    scroll_mask[:224, :] = 1.0
    scroll_mask = cv.GaussianBlur(scroll_mask, (0, 0), 6.0)[:, :, None]

    panels = []
    pad_x = max(10, int(round(cw * 0.032)))
    pad_y = max(10, int(round(ch * 0.036)))
    for r in range(3):
        for c in range(4):
            y0 = int(round(r * ch)) + pad_y
            y1 = int(round((r + 1) * ch)) - pad_y
            x0 = int(round(c * cw)) + pad_x
            x1 = int(round((c + 1) * cw)) - pad_x
            cell = img[y0:y1, x0:x1]
            ch_c, cw_c = cell.shape[:2]

            b = cell[:, :, 0].astype(np.int32)
            g = cell[:, :, 1].astype(np.int32)
            rr = cell[:, :, 2].astype(np.int32)
            teal = (b > rr + 12) & (g > rr + 8) & (rr < 110)
            ys, xs = np.where(teal)
            cx = 0.5 * (np.percentile(xs, 1) + np.percentile(xs, 99))
            ty = np.percentile(ys, 2)
            tw = max(40.0, np.percentile(xs, 99) - np.percentile(xs, 1))

            scale = DESK_WIDTH / tw
            tx = DESK_CX - cx * scale
            ty_off = DESK_TOP_Y - ty * scale
            mat = np.array([[scale, 0.0, tx], [0.0, scale, ty_off]], dtype=np.float32)

            # 1. Measure this cell's own paper-white color from its top corners (resolution-scaled!)
            bh_s = max(12, int(round(ch_c * 0.045)))
            bw_s = max(20, int(round(cw_c * 0.07)))
            cell_bg_rgb = np.median(
                np.concatenate([cell[:bh_s, :bw_s].reshape(-1, 3), cell[:bh_s, -bw_s:].reshape(-1, 3)], axis=0),
                axis=0
            ).astype(np.float32)

            # 2. Connected exterior background matte (flood-fill strictly from top/left/right borders!)
            dist_bg = np.linalg.norm(cell.astype(np.float32) - cell_bg_rgb[None, None, :], axis=2)
            hsv_s = cv.cvtColor(cell, cv.COLOR_BGR2HSV)[:, :, 1]
            cand_bg = ((dist_bg < 30.0) & (hsv_s < 32)).astype(np.uint8)
            ty_pad = max(6, int(round(ch_c * 0.022)))
            cand_bg[int(ty) + ty_pad:, :] = 0
            padded = np.zeros((ch_c + 2, cw_c + 2), dtype=np.uint8)
            padded[1:-1, 1:-1] = cand_bg
            padded[0, :] = 1
            padded[:int(ty) + max(4, ty_pad - 2), 0] = 1
            padded[:int(ty) + max(4, ty_pad - 2), -1] = 1
            n_lbl, labels = cv.connectedComponents(padded, connectivity=4)
            ext_bg = (labels[1:-1, 1:-1] == labels[0, 0]).astype(np.float32)

            fg_cell = 1.0 - ext_bg
            ks = max(3, int(round(cw_c / 100.0)) | 1)
            k_morph = cv.getStructuringElement(cv.MORPH_ELLIPSE, (ks, ks))
            fg_cell = cv.morphologyEx(fg_cell, cv.MORPH_CLOSE, k_morph)
            fg_cell = cv.GaussianBlur(fg_cell, (0, 0), max(1.1, cw_c / 280.0))
            edge_trim = max(5, int(round(cw_c * 0.018)))
            fg_cell[:edge_trim, :] = 0.0
            fg_cell[:, :edge_trim] = 0.0
            fg_cell[:, -edge_trim:] = 0.0

            interp_flag = cv.INTER_AREA if scale < 1.0 else cv.INTER_LANCZOS4
            warped = cv.warpAffine(
                cell, mat, (W, H),
                flags=interp_flag,
                borderMode=cv.BORDER_REPLICATE,
            )
            fg_mask = cv.warpAffine(
                fg_cell, mat, (W, H),
                flags=cv.INTER_LINEAR,
                borderMode=cv.BORDER_CONSTANT,
                borderValue=0.0,
            )
            fg_mask = np.clip(fg_mask, 0.0, 1.0)[:, :, None]

            # Match native 1152x864 ink line crispness cleanly (lighter when input is already 4x HD!)
            blur = cv.GaussianBlur(warped, (0, 0), 1.0)
            usm = 1.12 if scale < 1.1 else 1.28
            sharp = cv.addWeighted(warped, usm, blur, -(usm - 1.0), 0)

            # Composite cleanly onto native 1152x864 warm parchment + crisp top dual scrolls
            comp = backdrop.astype(np.float32) * (1.0 - fg_mask) + sharp.astype(np.float32) * fg_mask
            comp = comp * (1.0 - scroll_mask) + backdrop.astype(np.float32) * scroll_mask
            panels.append(np.clip(np.rint(comp), 0, 255).astype(np.uint8))
    return panels


def align_panels_to(panels, ref_img, mask):
    ref_gray = cv.cvtColor(ref_img, cv.COLOR_BGR2GRAY)
    criteria = (cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 60, 1e-4)
    out = []
    for p in panels:
        warp = np.eye(2, 3, dtype=np.float32)
        try:
            _, warp = cv.findTransformECC(
                ref_gray, cv.cvtColor(p, cv.COLOR_BGR2GRAY),
                warp, cv.MOTION_TRANSLATION, criteria, inputMask=mask,
            )
            # Only allow small translation refinements (< 18px)
            if abs(warp[0, 2]) < 18.0 and abs(warp[1, 2]) < 18.0:
                p = cv.warpAffine(
                    p, warp, (W, H),
                    flags=cv.INTER_LINEAR + cv.WARP_INVERSE_MAP,
                    borderMode=cv.BORDER_REPLICATE,
                )
        except cv.error:
            pass
        out.append(p)
    return out


def load_all_dense_props():
    masters = load_home_masters()
    backdrop, cream_color = build_cream_and_scrolls_backdrop(masters['compass'])

    flank_mask = np.zeros((H, W), np.uint8)
    flank_mask[int(DESK_TOP_Y) - 10:H - 6, 195:390] = 255
    flank_mask[int(DESK_TOP_Y) - 10:H - 6, 760:950] = 255

    def sheet_path(name, kind):
        if HD_SHEETS_DIR:
            cand = HD_SHEETS_DIR / f'prop-{name}-{kind}-sheet.png'
            if cand.exists():
                return cand
        return ROOT / f'poses/prop-{name}-{kind}-sheet.jpg'

    # Lock all panels directly to the exact teal desk flanks of our 1152x864 HD home master!
    toss = {}
    fetch = {}
    for name in PROPS:
        t_raw = extract_sheet_aligned(sheet_path(name, 'toss'), backdrop, cream_color)
        f_raw = extract_sheet_aligned(sheet_path(name, 'fetch'), backdrop, cream_color)
        toss[name] = align_panels_to(t_raw, masters[name], flank_mask)
        fetch[name] = align_panels_to(f_raw, masters[name], flank_mask)
        # Guarantee exact 1152x864 HD home master as frame 0 of toss (0px scale/position jump!)
        toss[name][0] = masters[name].copy()

    shared_pivot = toss['tarot'][11]
    return toss, fetch, shared_pivot, masters


def pair_flow(a, b, lock_table=True):
    ga = cv.cvtColor(a, cv.COLOR_BGR2GRAY)
    gb = cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    fab = cv.GaussianBlur(_DIS.calc(ga, gb, None), (0, 0), 3.0)
    fba = cv.GaussianBlur(_DIS.calc(gb, ga, None), (0, 0), 3.0)
    if lock_table:
        fab *= TABLE_FLOW_LOCK
        fba *= TABLE_FLOW_LOCK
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
    conf = np.clip((110.0 - err) / 48.0, 0.0, 1.0).astype(np.float32)
    conf = cv.GaussianBlur(conf, (0, 0), 3.0)[:, :, None]
    u_to_a = cv.GaussianBlur(u_to_a, (0, 0), 1.6)
    u_to_b = cv.GaussianBlur(u_to_b, (0, 0), 1.6)
    wa = cv.remap(a, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    wb = cv.remap(b, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    flow_blend = wa.astype(np.float32) * (1.0 - t) + wb.astype(np.float32) * t
    clean_blend = a.astype(np.float32) * (1.0 - t) + b.astype(np.float32) * t
    return np.rint(flow_blend * conf + clean_blend * (1.0 - conf)).astype(np.uint8)


def play_arc(keyframes, span_weights, total_frames, curve='inout', lock_table=True):
    assert len(keyframes) == len(span_weights) + 1
    flows = [pair_flow(keyframes[k], keyframes[k + 1], lock_table=lock_table) for k in range(len(span_weights))]
    cum = np.cumsum([0.0] + list(span_weights), dtype=np.float64)
    cum /= cum[-1]
    ease_fn = {'inout': smooth, 'in': ease_in, 'out': ease_out, 'linear': lambda x: x}[curve]
    for i in range(1, total_frames + 1):
        u = ease_fn(i / total_frames)
        idx = int(np.searchsorted(cum, u, side='right')) - 1
        idx = max(0, min(len(span_weights) - 1, idx))
        local_t = (u - cum[idx]) / (cum[idx + 1] - cum[idx])
        fab, fba = flows[idx]
        yield interp_flow_safe(keyframes[idx], keyframes[idx + 1], fab, fba, float(np.clip(local_t, 0.0, 1.0)))


def build_toss_frames(name, toss_map, shared_pivot):
    t = toss_map[name]
    yield t[0]
    if name == 'compass':
        swipe_seq = [t[0], t[1], t[2], t[3], t[4], t[5], t[6]]
        swipe_w = [0.85, 0.85, 0.8, 0.8, 0.8, 0.9]
        duck_seq = [t[6], t[7], t[8], t[9], t[10], shared_pivot]
    else:
        swipe_seq = [t[0], t[1], t[2], t[3], t[4], t[5], t[6]]
        swipe_w = [0.85, 0.85, 0.8, 0.8, 0.8, 0.9]
        duck_seq = [t[6], t[7], t[8], t[9], t[10], shared_pivot]
    yield from play_arc(swipe_seq, swipe_w, 28, curve='inout', lock_table=False)
    yield from play_arc(duck_seq, [1.0, 1.0, 1.0, 1.0, 1.0], 24, curve='inout', lock_table=True)


def build_fetch_frames(name, toss_map, fetch_map, shared_pivot, hd_end):
    f = fetch_map[name]
    yield shared_pivot
    if name == 'compass':
        rise_seq = [shared_pivot, f[1], f[2], f[3], f[4], f[5], f[6]]
        rise_w = [0.9, 1.0, 1.0, 1.0, 0.9, 0.9]
        place_seq = [f[6], f[7], f[8], f[9], f[10], hd_end]
        place_w = [0.9, 0.9, 0.9, 0.9, 1.0]
        present_frame = f[6]
    elif name == 'orb':
        rise_seq = [shared_pivot, f[1], f[2], f[3], f[4], f[5], f[6]]
        rise_w = [0.9, 1.0, 1.2, 0.85, 0.85, 0.9]
        place_seq = [f[6], f[7], f[9], f[10], hd_end]
        place_w = [1.0, 1.0, 0.9, 1.0]
        present_frame = f[6]
    else:
        rise_seq = [shared_pivot, f[1], f[2], f[4], f[5], f[6]]
        rise_w = [0.9, 1.0, 1.15, 0.95, 0.9]
        place_seq = [f[6], f[8], f[9], f[10], hd_end]
        place_w = [1.0, 1.0, 0.9, 1.0]
        present_frame = f[6]
    yield from play_arc(rise_seq, rise_w, 34, curve='inout', lock_table=True)
    for _ in range(6):
        yield present_frame
    yield from play_arc(place_seq, place_w, 28, curve='inout', lock_table=False)


def write_mp4(frames, out_path):
    args = [
        'ffmpeg', '-loglevel', 'error', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
        '-i', 'pipe:0', '-an',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        str(out_path),
    ]
    n = 0
    with subprocess.Popen(args, stdin=subprocess.PIPE) as p:
        for fr in frames:
            p.stdin.write(fr.tobytes())
            n += 1
        p.stdin.close()
        assert p.wait() == 0
    return n


if __name__ == '__main__':
    cv.setNumThreads(4)
    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    toss_map, fetch_map, shared_pivot, masters = load_all_dense_props()
    for name in PROPS:
        cv.imwrite(str(out_dir / f'prop-{name}.jpg'), masters[name], [cv.IMWRITE_JPEG_QUALITY, 95])
        n_toss = write_mp4(build_toss_frames(name, toss_map, shared_pivot), out_dir / f'prop-{name}-toss.mp4')
        n_fetch = write_mp4(build_fetch_frames(name, toss_map, fetch_map, shared_pivot, masters[name]), out_dir / f'prop-{name}-fetch.mp4')
        print(f'{name}: {W}x{H} aligned, toss={n_toss}f ({n_toss/FPS:.2f}s), fetch={n_fetch}f ({n_fetch/FPS:.2f}s)', flush=True)
