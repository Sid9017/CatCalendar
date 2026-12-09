"""Render dense, zero-deformation 48 fps prop-switching clips (toss + fetch)
for Yi's three modes:
  - compass (命盘 / 罗盘)
  - orb     (水晶球)
  - tarot   (塔罗牌)

Each mode uses dedicated 12-panel small-step sheets for BOTH toss and fetch
(24 holistic hand-painted keyframes per prop, ~20-35 px per step), interpolated
with occlusion-gated bidirectional DIS optical flow so heads, ears, spectacles,
paws, and props stay rigidly intact with zero warping or tearing.

Every toss clip ends on the exact shared under-table pivot frame (SHARED_PIVOT),
and every fetch clip starts from that same SHARED_PIVOT frame, so pressing L1 or
R1 seamlessly chains any toss-X -> fetch-Y across all 6 switch directions.

Usage: python render_props.py OUT_DIR  (e.g. ui/media)
"""
from pathlib import Path
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
W, H, FPS = 640, 480, 48
Y_GRID, X_GRID = np.mgrid[:H, :W].astype(np.float32)

PROPS = ('compass', 'orb', 'tarot')
TEAL_TOP_Y = 398.0  # Generous headroom above ears + full prop visibility on desk.
TABLE_FLOW_LOCK = np.clip((TEAL_TOP_Y + 22.0 - Y_GRID) / 20.0, 0.0, 1.0)[:, :, None]


def smooth(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t * (3.0 - 2.0 * t)


def ease_in(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t


def ease_out(t):
    t = float(np.clip(t, 0.0, 1.0))
    return 1.0 - (1.0 - t) * (1.0 - t)


def extract_sheet(path):
    """Extract 12 panels (4x3) and align every panel to the teal tablecloth flanks."""
    img = cv.imread(str(path))
    if img is None:
        raise FileNotFoundError(path)
    ih, iw = img.shape[:2]
    cw, ch = iw / 4.0, ih / 3.0
    panels = []
    for r in range(3):
        for c in range(4):
            cell = img[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)]
            b = cell[:, :, 0].astype(np.int32)
            g = cell[:, :, 1].astype(np.int32)
            rr = cell[:, :, 2].astype(np.int32)
            teal = (b > rr + 12) & (g > rr + 8) & (rr < 110)
            ys, xs = np.where(teal)
            cx = 0.5 * (np.percentile(xs, 1) + np.percentile(xs, 99))
            ty = np.percentile(ys, 2)
            tw = np.percentile(xs, 99) - np.percentile(xs, 1)

            crop_w = tw * (358.0 / 325.0)
            crop_h = crop_w * 0.75
            xa = cx - crop_w / 2.0
            ya = ty - crop_h * (TEAL_TOP_Y / 480.0)
            sx, sy = W / crop_w, H / crop_h
            mat = np.array([[sx, 0.0, -xa * sx], [0.0, sy, -ya * sy]], dtype=np.float32)
            crop = cv.warpAffine(cell, mat, (W, H), flags=cv.INTER_LANCZOS4, borderMode=cv.BORDER_REPLICATE)
            panels.append(crop)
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
            out.append(cv.warpAffine(
                p, warp, (W, H),
                flags=cv.INTER_LINEAR + cv.WARP_INVERSE_MAP,
                borderMode=cv.BORDER_REPLICATE,
            ))
        except cv.error:
            out.append(p)
    return out


def load_all_dense_props():
    flank_mask = np.zeros((H, W), np.uint8)
    y_t = int(TEAL_TOP_Y) - 10
    flank_mask[y_t:475, 15:180] = 255
    flank_mask[y_t:475, 460:625] = 255

    # Canonical reference frame for tablecloth coordinates across all 6 sheets
    tarot_toss_raw = extract_sheet(ROOT / 'poses/prop-tarot-toss-sheet.jpg')
    canonical_table_ref = tarot_toss_raw[11]  # Clean empty under-table pivot!

    toss = {}
    fetch = {}
    for name in PROPS:
        t_raw = tarot_toss_raw if name == 'tarot' else extract_sheet(ROOT / f'poses/prop-{name}-toss-sheet.jpg')
        f_raw = extract_sheet(ROOT / f'poses/prop-{name}-fetch-sheet.jpg')
        toss[name] = align_panels_to(t_raw, canonical_table_ref, flank_mask)
        fetch[name] = align_panels_to(f_raw, canonical_table_ref, flank_mask)

    shared_pivot = toss['tarot'][11]
    return toss, fetch, shared_pivot


_DIS = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
_DIS.setFinestScale(0)
_DIS.setGradientDescentIterations(30)
_DIS.setPatchSize(8)
_DIS.setPatchStride(3)


def pair_flow(a, b, lock_table=True):
    ga = cv.cvtColor(a, cv.COLOR_BGR2GRAY)
    gb = cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    fab = cv.GaussianBlur(_DIS.calc(ga, gb, None), (0, 0), 2.5)
    fba = cv.GaussianBlur(_DIS.calc(gb, ga, None), (0, 0), 2.5)
    if lock_table:
        fab *= TABLE_FLOW_LOCK
        fba *= TABLE_FLOW_LOCK
    return fab, fba


def interp_flow_safe(a, b, fab, fba, t):
    """Occlusion-gated bidirectional DIS optical-flow interpolation.
    Coherent regions (rigid head, ears, glasses, paws) get full geometric flow;
    disoccluded regions (flying prop edge or emerging prop behind cloth) smoothly
    attenuate unreliable flow so nothing stretches, tears, or doubles.
    """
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

    # Forward-backward consistency error detects extreme disocclusions while keeping
    # clean vertical ear/head silhouettes fully flow-interpolated (no faint ghosting).
    err = np.linalg.norm(f_ab_s + f_ba_s, axis=2)
    conf = np.clip((34.0 - err) / 18.0, 0.0, 1.0).astype(np.float32)
    conf = cv.GaussianBlur(conf, (0, 0), 3.0)[:, :, None]

    u_to_a = cv.GaussianBlur(u_to_a, (0, 0), 1.5)
    u_to_b = cv.GaussianBlur(u_to_b, (0, 0), 1.5)
    wa = cv.remap(a, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    wb = cv.remap(b, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)

    flow_blend = wa.astype(np.float32) * (1.0 - t) + wb.astype(np.float32) * t
    clean_blend = a.astype(np.float32) * (1.0 - t) + b.astype(np.float32) * t
    out = flow_blend * conf + clean_blend * (1.0 - conf)
    return np.rint(out).astype(np.uint8)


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
    """58 frames (~1.21s @ 48fps): Small-step swipe prop off desk -> smooth step-by-step duck under desk."""
    t = toss_map[name]
    duck_tail = toss_map['tarot'][7:12]  # Clean monotonic 5-step empty-table descent ending at shared_pivot

    yield t[0]
    if name == 'compass':
        # Panels 0..4 swipe compass smoothly off right edge with left paw; skip panel 5's swapped paw -> 6 empty upright
        swipe_seq = [t[0], t[1], t[2], t[3], t[4], t[6]]
        swipe_w = [0.9, 0.85, 0.85, 0.85, 1.0]
        duck_seq = [t[6]] + duck_tail
    elif name == 'orb':
        swipe_seq = [t[0], t[1], t[2], t[3], t[4], t[5], t[6]]
        swipe_w = [0.85, 0.85, 0.8, 0.8, 0.8, 0.9]
        duck_seq = [t[6], t[7], t[8], t[9], t[10], shared_pivot]
    else:  # tarot
        swipe_seq = [t[0], t[1], t[2], t[3], t[4], t[5], t[6]]
        swipe_w = [0.85, 0.85, 0.8, 0.8, 0.8, 0.9]
        duck_seq = [t[6], t[7], t[8], t[9], t[10], shared_pivot]

    # Phase 1: Mischievous swipe & prop flying off desk (31f = 0.65s)
    yield from play_arc(swipe_seq, swipe_w, 31, curve='inout', lock_table=False)
    # Phase 2: Smooth 5-step elevator duck down behind empty table (26f = 0.54s)
    yield from play_arc(duck_seq, [1.0, 1.0, 1.0, 1.0, 1.0], 26, curve='inout', lock_table=True)


def build_fetch_frames(name, toss_map, fetch_map, shared_pivot):
    """76 frames (~1.58s @ 48fps): Smooth step-by-step rise from shared pivot -> proud present -> place on desk."""
    f = fetch_map[name]
    neutral_end = toss_map[name][0]  # Exact resting frame so end-of-fetch == start-of-toss!

    yield shared_pivot
    if name == 'compass':
        # All 12 panels are textbook monotonic small steps!
        rise_seq = [shared_pivot, f[1], f[2], f[3], f[4], f[5], f[6]]
        rise_w = [0.9, 1.0, 1.0, 1.0, 0.9, 0.9]
        place_seq = [f[6], f[7], f[8], f[9], f[10], neutral_end]
        place_w = [0.9, 0.9, 0.9, 0.9, 1.0]
        present_frame = f[6]
    elif name == 'orb':
        # Monotonic sequence (skipping panel 8 which dipped before panel 9)
        rise_seq = [shared_pivot, f[1], f[2], f[3], f[4], f[5], f[6]]
        rise_w = [0.9, 1.0, 1.2, 0.85, 0.85, 0.9]
        place_seq = [f[6], f[7], f[9], f[10], neutral_end]
        place_w = [1.0, 1.0, 0.9, 1.0]
        present_frame = f[6]
    else:  # tarot
        # Monotonic sequence (skipping brief mid-squint open blinks on 4 & 7)
        rise_seq = [shared_pivot, f[1], f[2], f[3], f[5], f[6]]
        rise_w = [0.9, 1.0, 1.2, 0.95, 0.9]
        place_seq = [f[6], f[8], f[9], f[10], neutral_end]
        place_w = [1.0, 1.0, 0.9, 1.0]
        present_frame = f[6]

    # Phase 1: Smooth step-by-step rise from under table (38f = 0.79s)
    yield from play_arc(rise_seq, rise_w, 38, curve='inout', lock_table=True)
    # Brief proud smile beat holding the newly fetched prop (7f = 0.15s)
    for _ in range(7):
        yield present_frame
    # Phase 2: Smoothly set prop onto desk & settle paws back to neutral (30f = 0.625s)
    yield from play_arc(place_seq, place_w, 30, curve='inout', lock_table=False)


def write_mp4(frames, out_path):
    args = [
        'ffmpeg', '-loglevel', 'error', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
        '-i', 'pipe:0', '-an',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '15',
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
    cv.setNumThreads(2)
    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    toss_map, fetch_map, shared_pivot = load_all_dense_props()
    for name in PROPS:
        cv.imwrite(str(out_dir / f'prop-{name}.jpg'), toss_map[name][0], [cv.IMWRITE_JPEG_QUALITY, 94])
        n_toss = write_mp4(build_toss_frames(name, toss_map, shared_pivot), out_dir / f'prop-{name}-toss.mp4')
        n_fetch = write_mp4(build_fetch_frames(name, toss_map, fetch_map, shared_pivot), out_dir / f'prop-{name}-fetch.mp4')
        print(f'{name}: poster saved, toss={n_toss}f ({n_toss/FPS:.2f}s), fetch={n_fetch}f ({n_fetch/FPS:.2f}s)', flush=True)
