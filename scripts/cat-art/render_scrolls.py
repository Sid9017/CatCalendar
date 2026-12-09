"""Render 48 fps occlusion-gated optical-flow animations of the cat reaching up
and pulling down the top-left starry-blue scroll (L2) and top-right vermilion
red scroll (R2) to full screen, plus reverse roll-up clips and clean full-bleed
plain paper bases.

Usage: python render_scrolls.py OUT_DIR  (e.g. design/miaoli/assets)
"""
from pathlib import Path
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
W, H, FPS = 640, 480, 48
Y_GRID, X_GRID = np.mgrid[:H, :W].astype(np.float32)

_DIS = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
_DIS.setFinestScale(0)
_DIS.setGradientDescentIterations(30)
_DIS.setPatchSize(8)
_DIS.setPatchStride(3)


def smooth(t):
    t = float(np.clip(t, 0.0, 1.0))
    return t * t * (3.0 - 2.0 * t)


def extract_12_panels(path):
    img = cv.imread(str(path))
    if img is None:
        raise FileNotFoundError(path)
    ih, iw = img.shape[:2]
    cw, ch = iw / 4.0, ih / 3.0
    mx = int(round(cw * 0.032))
    my = int(round(ch * 0.032))
    panels = []
    for r in range(3):
        for c in range(4):
            y0 = int(round(r * ch)) + my
            y1 = int(round((r + 1) * ch)) - my
            x0 = int(round(c * cw)) + mx
            x1 = int(round((c + 1) * cw)) - mx
            panels.append(cv.resize(img[y0:y1, x0:x1], (W, H), interpolation=cv.INTER_LANCZOS4))
    return panels


def crop_fullbleed_paper(panel11):
    sx = int(round(W * 0.075))
    ex = W - sx
    sy = int(round(H * 0.02))
    ey = H - int(round(H * 0.01))
    return cv.resize(panel11[sy:ey, sx:ex], (W, H), interpolation=cv.INTER_LANCZOS4)


def pair_flow(a, b):
    ga = cv.cvtColor(a, cv.COLOR_BGR2GRAY)
    gb = cv.cvtColor(b, cv.COLOR_BGR2GRAY)
    fab = cv.GaussianBlur(_DIS.calc(ga, gb, None), (0, 0), 2.5)
    fba = cv.GaussianBlur(_DIS.calc(gb, ga, None), (0, 0), 2.5)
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
    conf = np.clip((26.0 - err) / 14.0, 0.0, 1.0).astype(np.float32)
    conf = cv.GaussianBlur(conf, (0, 0), 3.0)[:, :, None]
    u_to_a = cv.GaussianBlur(u_to_a, (0, 0), 1.5)
    u_to_b = cv.GaussianBlur(u_to_b, (0, 0), 1.5)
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
    panels = extract_12_panels(ROOT / f'poses/scroll-{color}-pull-sheet.jpg')
    plain_full = crop_fullbleed_paper(panels[11])
    cv.imwrite(str(out_dir / f'scroll-{color}-plain.jpg'), plain_full, [cv.IMWRITE_JPEG_QUALITY, 94])
    if color == 'blue':
        cv.imwrite(str(out_dir / 'home-dual-scrolls.jpg'), panels[0], [cv.IMWRITE_JPEG_QUALITY, 94])

    frames = [panels[0]]
    frames += play_arc(panels[0:4], [0.9, 1.0, 1.0], 20)
    frames += play_arc(panels[3:12], [1.0, 1.0, 0.95, 0.95, 0.95, 0.9, 0.9, 0.9], 36)
    frames += play_arc([panels[11], plain_full], [1.0], 8)

    write_mp4(frames, out_dir / f'scroll-{color}-pull.mp4')
    rev_idx = np.linspace(len(frames) - 1, 0, 46).round().astype(int)
    write_mp4([frames[i] for i in rev_idx], out_dir / f'scroll-{color}-rollup.mp4')
    print(f'{color}: pull={len(frames)}f ({len(frames)/FPS:.2f}s), rollup={len(rev_idx)}f ({len(rev_idx)/FPS:.2f}s)', flush=True)


if __name__ == '__main__':
    cv.setNumThreads(2)
    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    build_scroll('blue', out_dir)
    build_scroll('red', out_dir)
