"""Check decoded frames against rendered frames, table stability, and loop seam.
Usage: python check.py VIDEO
"""
import sys
import cv2 as cv
from render import FPS, H, W, DOZE, SEGMENTS, movie

cap = cv.VideoCapture(sys.argv[1])
fps = cap.get(cv.CAP_PROP_FPS)
expected_total = sum(n for _, _, n, _ in SEGMENTS)

table_ref = DOZE[0][430:475, 40:600]
first = None
prev = None
render_errs = []
table_errs = []
deltas = []
f = 0

for expected in movie():
    ok, img = cap.read()
    assert ok, f'Video ended early at frame {f}'
    assert img.shape == (H, W, 3)
    if first is None:
        first = img.copy()
    if prev is not None:
        deltas.append((float(cv.absdiff(img, prev).mean()), f))
    render_errs.append((float(cv.absdiff(expected, img).mean()), f))
    table_errs.append((float(cv.absdiff(table_ref, img[430:475, 40:600]).mean()), f))
    prev = img
    f += 1

ok_extra, _ = cap.read()
cap.release()
assert not ok_extra and f == expected_total and fps == FPS

seam = float(cv.absdiff(first, prev).mean())
print(
    f'{f} frames at {fps} fps; '
    f'worst encode MAE: {max(render_errs)[0]:.2f} (frame {max(render_errs)[1]}); '
    f'worst table MAE: {max(table_errs)[0]:.2f} (frame {max(table_errs)[1]}); '
    f'loop seam: {seam:.2f}'
)
print('Largest adjacent-frame changes, highest first:', [(round(d, 2), idx) for d, idx in sorted(deltas, reverse=True)[:8]])
assert max(render_errs)[0] < 4.5, 'Decoded video diverged from rendered frames'
assert seam < 2.0, 'Loop discontinuity at seam'
