"""Render 1152x864 @ 48 fps hand-drawn Nano Banana camera crane-up & tilt-down
animations transitioning from the front-facing home masters to the 90-degree
top-down workbenches (compass / orb / tarot), replacing CSS scale + black fade.

Usage: python render_cameras.py OUT_DIR  (e.g. design/miaoli/assets)
"""
from pathlib import Path
import os
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
HD_CAM_DIR = Path(os.environ['CAM_HD_SHEETS_DIR']) if os.environ.get('CAM_HD_SHEETS_DIR') else None
W, H, FPS = 1152, 864, 48
Y_GRID, X_GRID = np.mgrid[:H, :W].astype(np.float32)

_DIS = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
_DIS.setFinestScale(1)
_DIS.setGradientDescentIterations(28)
_DIS.setPatchSize(12)
_DIS.setPatchStride(4)

MODES = (
    ('compass', 'home-dual-scrolls.jpg', 'scene-mingpan.jpg', 'cam-compass-nb-6f.jpg'),
    ('orb',     'home-orb.jpg',          'scene-orb.jpg',     'cam-orb-nb-6f.jpg'),
    ('tarot',   'home-tarot.jpg',        'scene-tarot.jpg',   'cam-tarot-nb-6f.jpg'),
)


def smooth(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t * (3.0 - 2.0 * t)


def extract_6_panels_4x3(path):
    """Extract 3x2 panels from 4:3 sheet; gently trim top/bottom margin so intermediate
    panels stay near-natural aspect ratio without horizontally squashing the cat or props."""
    img = cv.imread(str(path))
    if img is None:
        raise FileNotFoundError(path)
    ih, iw = img.shape[:2]
    cw, ch = iw / 3.0, ih / 2.0
    mx = int(round(cw * 0.018))
    my = int(round(ch * 0.065))  # trims white gutter + slight excess vertical margin -> ~1.04 aspect
    panels = []
    for r in range(2):
        for c in range(3):
            y0 = int(round(r * ch)) + my
            y1 = int(round((r + 1) * ch)) - my
            x0 = int(round(c * cw)) + mx
            x1 = int(round((c + 1) * cw)) - mx
            cell = img[y0:y1, x0:x1]
            interp = cv.INTER_AREA if cell.shape[1] >= W else cv.INTER_LANCZOS4
            up = cv.resize(cell, (W, H), interpolation=interp)
            blur = cv.GaussianBlur(up, (0, 0), 1.0)
            usm = 1.10 if cell.shape[1] >= W else 1.28
            sharp = cv.addWeighted(up, usm, blur, -(usm - 1.0), 0)
            panels.append(sharp)
    return panels


def pair_flow(a, b):
    ga = cv.cvtColor(a, cv.COLOR_BGR2GRAY)
    gb = cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    fab = cv.GaussianBlur(_DIS.calc(ga, gb, None), (0, 0), 3.2)
    fba = cv.GaussianBlur(_DIS.calc(gb, ga, None), (0, 0), 3.2)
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
    conf = np.clip((48.0 - err) / 24.0, 0.0, 1.0).astype(np.float32)
    conf = cv.GaussianBlur(conf, (0, 0), 4.5)[:, :, None]
    u_to_a = cv.GaussianBlur(u_to_a, (0, 0), 2.2)
    u_to_b = cv.GaussianBlur(u_to_b, (0, 0), 2.2)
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
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        str(out_path),
    ]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as p:
        for fr in frames:
            p.stdin.write(fr.tobytes())
        p.stdin.close()
        assert p.wait() == 0


def build_camera(name, home_file, scene_file, sheet_file, out_dir):
    home = cv.imread(str(out_dir / home_file))
    scene = cv.imread(str(out_dir / scene_file))
    assert home is not None and scene is not None
    sheet_path = ROOT / 'poses' / sheet_file
    if HD_CAM_DIR:
        hd_cand = HD_CAM_DIR / (Path(sheet_file).stem + '.png')
        if hd_cand.exists():
            sheet_path = hd_cand
    panels = extract_6_panels_4x3(sheet_path)
    # Lock endpoints 1:1 to the exact 1152x864 home & top-down masters (0px jump!)
    seq = [home.copy(), panels[1], panels[2], panels[3], panels[4], scene.copy()]

    frames = [home.copy()]
    frames += play_arc(seq, [1.0, 1.0, 1.0, 1.0, 1.0], 46)  # ~0.98s smooth crane-up arc
    assert np.array_equal(frames[0], home)
    assert np.array_equal(frames[-1], scene)

    write_mp4(frames, out_dir / f'camera-{name}-enter.mp4')
    rev_idx = np.linspace(len(frames) - 1, 0, 42).round().astype(int)
    write_mp4([frames[i] for i in rev_idx], out_dir / f'camera-{name}-leave.mp4')
    print(f'camera {name}: {W}x{H} enter={len(frames)}f ({len(frames)/FPS:.2f}s), leave={len(rev_idx)}f ({len(rev_idx)/FPS:.2f}s), 0px diff!', flush=True)


if __name__ == '__main__':
    cv.setNumThreads(4)
    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    for args in MODES:
        build_camera(*args, out_dir)
    # Update gallery scene-camera.jpg to show the new 6-panel compass camera arc
    cv.imwrite(str(out_dir / 'scene-camera.jpg'), cv.imread(str(ROOT / 'poses/cam-compass-nb-6f.jpg')), [cv.IMWRITE_JPEG_QUALITY, 94])
