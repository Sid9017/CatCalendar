"""Bake the offline cat welcome loop from holistically painted 12-panel sheets.
Uses continuous arc pacing and smoothed bidirectional DIS optical flow between
adjacent closely-spaced hand-drawn panels for silky 48 fps motion—no separate
eyelid cutouts, no mouth patches, no head-tilt watch segment, and no slideshow
stop-and-go holds on in-between poses.
Usage: python render.py OUTPUT.mp4  (numpy, opencv-python-headless, ffmpeg)
"""
from pathlib import Path
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
W, H, FPS = 640, 480, 48
Y_GRID, X_GRID = np.mgrid[:H, :W].astype(np.float32)
TABLE_FLOW_LOCK = np.clip((438.0 - Y_GRID) / 24.0, 0.0, 1.0)[:, :, None]

_lick_sheet = cv.imread(str(ROOT / 'poses/lick-sheet.jpg'))
# Canonical framing from the approved lick sheet's first drawing.
REF_FRAME = cv.resize(_lick_sheet[33:291, 32:376], (W, H), interpolation=cv.INTER_LANCZOS4)


def smooth(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t * (3.0 - 2.0 * t)


def ease_in(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t


def ease_out(t):
    t = float(np.clip(t, 0.0, 1.0))
    return 1.0 - (1.0 - t) * (1.0 - t)


def extract_sheet(path, ref_img=REF_FRAME):
    """Extract 12 panels (4x3) and sub-pixel align each to the tablecloth."""
    img = cv.imread(str(path))
    if img is None:
        raise FileNotFoundError(path)
    ih, iw = img.shape[:2]
    cw, ch = iw / 4.0, ih / 3.0
    ref_gray = cv.cvtColor(ref_img, cv.COLOR_BGR2GRAY)
    mask = np.zeros((H, W), np.uint8)
    mask[380:475, 20:620] = 255  # Static tablecloth & paw anchor strip.
    criteria = (cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 60, 1e-4)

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

            # Match REF_FRAME: teal top at y=426/480, width ratio 344/325.
            crop_w = tw * (344.0 / 325.0)
            crop_h = crop_w * 0.75
            xa = cx - crop_w / 2.0
            ya = ty - crop_h * (426.0 / 480.0)
            sx, sy = W / crop_w, H / crop_h
            mat = np.array([[sx, 0.0, -xa * sx], [0.0, sy, -ya * sy]], dtype=np.float32)
            rough = cv.warpAffine(cell, mat, (W, H), flags=cv.INTER_LANCZOS4, borderMode=cv.BORDER_REPLICATE)

            warp = np.eye(2, 3, dtype=np.float32)
            try:
                _, warp = cv.findTransformECC(
                    ref_gray, cv.cvtColor(rough, cv.COLOR_BGR2GRAY),
                    warp, cv.MOTION_TRANSLATION, criteria, inputMask=mask,
                )
                aligned = cv.warpAffine(
                    rough, warp, (W, H),
                    flags=cv.INTER_LINEAR + cv.WARP_INVERSE_MAP,
                    borderMode=cv.BORDER_REPLICATE,
                )
            except cv.error:
                aligned = rough
            panels.append(aligned)
    return panels


DOZE = extract_sheet(ROOT / 'poses/doze-sheet.jpg')
YAWN = extract_sheet(ROOT / 'poses/yawn-sheet.jpg')

_DIS = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
_DIS.setFinestScale(0)
_DIS.setGradientDescentIterations(30)
_DIS.setPatchSize(8)
_DIS.setPatchStride(3)
_FLOW_CACHE = {}


def pair_flow(a, b):
    """Compute and cache smoothed bidirectional dense optical flow between a and b."""
    key = (id(a), id(b))
    cached = _FLOW_CACHE.get(key)
    if cached is not None:
        return cached
    ga = cv.cvtColor(a, cv.COLOR_BGR2GRAY)
    gb = cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    fab = cv.GaussianBlur(_DIS.calc(ga, gb, None), (0, 0), 2.5) * TABLE_FLOW_LOCK
    fba = cv.GaussianBlur(_DIS.calc(gb, ga, None), (0, 0), 2.5) * TABLE_FLOW_LOCK
    _FLOW_CACHE[key] = (fab, fba)
    return fab, fba


def interp_flow(a, b, t):
    """Synthesize a motion-compensated intermediate frame at t in [0, 1]."""
    if t <= 0.001:
        return a
    if t >= 0.999:
        return b
    fab, fba = pair_flow(a, b)
    u_to_a = -t * fab
    u_to_b = -(1.0 - t) * fba
    for _ in range(4):
        f_ab_s = cv.remap(fab, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        f_ba_s = cv.remap(fba, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        vel = 0.5 * (f_ab_s - f_ba_s)
        u_to_a = -t * vel
        u_to_b = (1.0 - t) * vel
    u_to_a = cv.GaussianBlur(u_to_a, (0, 0), 1.5)
    u_to_b = cv.GaussianBlur(u_to_b, (0, 0), 1.5)
    wa = cv.remap(a, X_GRID + u_to_a[:, :, 0], Y_GRID + u_to_a[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    wb = cv.remap(b, X_GRID + u_to_b[:, :, 0], Y_GRID + u_to_b[:, :, 1], cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    return np.rint(wa.astype(np.float32) * (1.0 - t) + wb.astype(np.float32) * t).astype(np.uint8)


def hold_frames(frame, n):
    for _ in range(n):
        yield frame


def play_arc(keyframes, span_weights, total_frames, curve='inout'):
    """Play a continuous multi-keyframe motion arc with zero intermediate pauses.
    keyframes: [K0, K1, ..., Km]
    span_weights: relative duration weights for each span (len == m)
    total_frames: exact number of frames yielded (excluding K0, ending on Km)
    curve: 'inout' (smoothstep), 'in', 'out', or 'linear'
    """
    assert len(keyframes) == len(span_weights) + 1
    cum = np.cumsum([0.0] + list(span_weights), dtype=np.float64)
    cum /= cum[-1]
    ease_fn = {'inout': smooth, 'in': ease_in, 'out': ease_out, 'linear': lambda x: x}[curve]
    for i in range(1, total_frames + 1):
        u = ease_fn(i / total_frames)
        idx = int(np.searchsorted(cum, u, side='right')) - 1
        idx = max(0, min(len(span_weights) - 1, idx))
        local_t = (u - cum[idx]) / (cum[idx + 1] - cum[idx])
        yield interp_flow(keyframes[idx], keyframes[idx + 1], float(np.clip(local_t, 0.0, 1.0)))


# Timeline segments: (id, label, frame_count, generator_fn)
# Calm real-app companion pacing (~26.5s loop): long quiet rests between gestures
# so the cat feels relaxed and unhurried on the home screen.
def seg_idle():
    yield from hold_frames(DOZE[0], 120)   # 2.50s quiet neutral
    yield from play_arc([DOZE[0], DOZE[10], DOZE[9]], [1.0, 1.0], 20, curve='inout')
    yield from hold_frames(DOZE[9], 8)
    yield from play_arc([DOZE[9], DOZE[10], DOZE[0]], [1.0, 1.0], 20, curve='inout')
    yield from hold_frames(DOZE[0], 160)   # 3.33s quiet neutral before dozing


def seg_doze():
    # Continuous drowsy descent: heavy lids -> fighting sleep -> chin-drop -> deepest doze
    yield from play_arc(
        [DOZE[0], DOZE[1], DOZE[2], DOZE[3], DOZE[4], DOZE[5]],
        [0.85, 0.9, 1.0, 1.15, 1.3],
        108,
        curve='inout',
    )
    # Cozy deepest doze + slow continuous dreamy drift
    yield from hold_frames(DOZE[5], 12)
    yield from play_arc([DOZE[5], DOZE[6]], [1.0], 34, curve='inout')
    yield from hold_frames(DOZE[6], 16)
    # Brisk wake-jerk catch!
    yield from play_arc([DOZE[6], DOZE[7]], [1.0], 12, curve='out')
    yield from hold_frames(DOZE[7], 16)
    # Continuous groggy recovery & calm slow-blink back to neutral
    yield from play_arc(
        [DOZE[7], DOZE[8], DOZE[9], DOZE[10], DOZE[0]],
        [1.0, 1.1, 1.15, 1.0],
        70,
        curve='inout',
    )
    yield from hold_frames(DOZE[0], 12)


def seg_rest():
    # Calm companion rest (~5.25s) with one natural holistic slow-blink between doze and yawn
    yield from hold_frames(DOZE[0], 84)
    yield from play_arc([DOZE[0], DOZE[10], DOZE[9]], [1.0, 1.0], 20, curve='inout')
    yield from hold_frames(DOZE[9], 8)
    yield from play_arc([DOZE[9], DOZE[10], DOZE[0]], [1.0, 1.0], 20, curve='inout')
    yield from hold_frames(DOZE[0], 56)
    yield from play_arc([DOZE[0], YAWN[0]], [1.0], 12, curve='inout')
    yield from hold_frames(YAWN[0], 52)


def seg_yawn():
    # Continuous yawn buildup: nose crinkle -> progressive jaw opening -> peak stretch
    yield from play_arc(
        [YAWN[0], YAWN[1], YAWN[2], YAWN[3], YAWN[4], YAWN[5]],
        [0.95, 0.85, 0.85, 1.0, 1.35],
        72,
        curve='inout',
    )
    # Held peak stretch & subtle exhale shift
    yield from hold_frames(YAWN[5], 12)
    yield from play_arc([YAWN[5], YAWN[6]], [1.0], 24, curve='inout')
    # Asymmetric fast snap-close through brief canine peek into post-yawn lip-lick
    yield from play_arc([YAWN[6], YAWN[7], YAWN[8]], [0.8, 1.0], 18, curve='out')
    yield from hold_frames(YAWN[8], 12)
    # Satisfied settle & calm reopen back to neutral
    yield from play_arc(
        [YAWN[8], YAWN[9], YAWN[10], YAWN[0]],
        [1.0, 1.15, 1.0],
        50,
        curve='inout',
    )
    yield from hold_frames(YAWN[0], 12)


def seg_loop():
    # Calm unhurried tail rest (~3.75s) before seamless loop
    yield from play_arc([YAWN[0], DOZE[0]], [1.0], 12, curve='inout')
    yield from hold_frames(DOZE[0], 168)


SEGMENTS = [
    ('idle', '1. 静息与慢眨眼', 328, seg_idle),
    ('doze', '2. 打盹与惊醒',   280, seg_doze),
    ('rest', '3. 静息伴随眨眼', 252, seg_rest),
    ('yawn', '4. 打哈欠',       200, seg_yawn),
    ('loop', '5. 舒缓回环',     180, seg_loop),
]


def movie():
    for _, _, expected_n, fn in SEGMENTS:
        count = 0
        for frame in fn():
            yield frame
            count += 1
        assert count == expected_n, f'segment frame count mismatch: {count} != {expected_n}'


if __name__ == '__main__':
    cv.setNumThreads(2)
    args = [
        'ffmpeg', '-loglevel', 'error', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
        '-i', 'pipe:0', '-an',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '15',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        sys.argv[1],
    ]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as p:
        for frame in movie():
            p.stdin.write(frame.tobytes())
        p.stdin.close()
        assert p.wait() == 0
