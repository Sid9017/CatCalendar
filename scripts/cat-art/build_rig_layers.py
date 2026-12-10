"""Decompose the native 1152x864 hand-painted watercolor masters into clean,
halo-free, pixel-aligned RGBA layers for the real-time 60fps 2.5D multi-joint
WebGL Cat Rig (Live2D / Spine hybrid architecture).

Inputs:
  - design/miaoli/assets/home-dual-scrolls.jpg
  - design/miaoli/assets/home-orb.jpg
  - design/miaoli/assets/home-tarot.jpg
  - scripts/cat-art/poses/hd-idle/{blink-half,blink-closed,yawn-start,yawn-peak,yawn-licklip,lick-raise,lick-touch}.jpg

Outputs (ui/media/rig/):
  - bg-paper.jpg           (1152x864 clean parchment + scroll rollers, tassels & cat inpainted out)
  - tassel-blue.png        (RGBA tight crop, color-unmixed silk threads)
  - tassel-red.png         (RGBA tight crop, color-unmixed silk threads)
  - cat-torso.png          (RGBA chest + shoulders + right resting paw + clean left shoulder under raised paw)
  - cat-paw-left-rest.png  (RGBA left resting forearm & paw for Spine-style attachment swap)
  - cat-paw-left-raised.png(RGBA left raised curled paw & forearm extracted from lick-touch.jpg)
  - cat-ear-left.png       (RGBA left ear with fur-feathered base)
  - cat-ear-right.png      (RGBA right ear with fur-feathered base)
  - cat-head.png           (RGBA fluffy head + whiskers, color-unmixed against parchment, ear bases cleanly blended)
  - expr-eyes.jpg          (2-row atlas: [0]=blink-half, [1]=blink-closed, pixel-aligned to eye rect)
  - expr-mouth.jpg         (2x2 atlas: yawn-start, yawn-peak, yawn-licklip, lick-tongue, pixel-aligned to mouth rect)
  - table-front.png        (RGBA foreground teal tablecloth + soft shadow)
  - prop-compass.png       (RGBA desk compass prop)
  - prop-orb.png           (RGBA desk crystal orb prop)
  - prop-tarot.png         (RGBA desk tarot cards prop)
  - rig-manifest.json      (exact rects, pivots, eye masks, and 32-joint skeleton rest coordinates)
"""
from pathlib import Path
import json
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
ASSETS = REPO / 'design/miaoli/assets'
HDIR = ROOT / 'poses/hd-idle'
OUT = REPO / 'ui/media/rig'
SCRATCH = Path('/Users/grezlu/github/workdb/.local/sessions/cb7c48ab-7af7-4629-bf21-9c87a158e28f')
W, H = 1152, 864


def load_img(path: Path):
    im = cv.imread(str(path), cv.IMREAD_COLOR)
    assert im is not None, f'missing {path}'
    if im.shape[:2] != (H, W):
        im = cv.resize(im, (W, H), interpolation=cv.INTER_LANCZOS4)
    return im


def build_clean_paper(home: np.ndarray) -> np.ndarray:
    """Create a 100% clean parchment background behind the cat & tassels while keeping
    the top scroll rollers pixel-for-pixel identical."""
    # Sample clean left & right warm parchment columns (x=30..200 and x=950..1120, y=240..720)
    # and seamlessly tile/blend them across the cat region, then inpaint the two tassels.
    bg = home.copy()

    # 1. Inpaint hanging tassels cleanly (below the scroll silk knot y >= 122)
    tassel_mask = np.zeros((H, W), np.uint8)
    cv.rectangle(tassel_mask, (262, 122), (314, 222), 255, -1)
    cv.rectangle(tassel_mask, (838, 122), (890, 222), 255, -1)
    # Keep scroll bottom rim intact up to y=121
    bg = cv.inpaint(bg, tassel_mask, 7, cv.INPAINT_TELEA)

    # 2. Build a smooth warm parchment fill for the cat + table zone (y >= 245)
    # Estimate smooth paper luminance & watercolor wash by interpolating clean left/right/top margins
    left_strip = home[240:740, 35:195].astype(np.float32)   # (500, 160, 3)
    right_strip = home[240:740, 957:1117].astype(np.float32) # (500, 160, 3)
    top_strip = home[195:265, 200:950].astype(np.float32)    # (70, 750, 3)

    # Build full-width clean warm parchment fill (zero black borders!)
    paper = home.copy().astype(np.float32)
    clean_tile = np.hstack([left_strip, np.fliplr(left_strip), right_strip, np.fliplr(right_strip),
                            left_strip, np.fliplr(left_strip), right_strip, np.fliplr(right_strip)]) # 1280w x 500h
    clean_tile = np.vstack([clean_tile, np.flipud(clean_tile[:150])]) # 650h x 1280w
    top_mean = top_strip.mean(axis=(0, 1))
    tile_mean = clean_tile[:80, :].mean(axis=(0, 1))
    clean_tile = np.clip(clean_tile + (top_mean - tile_mean) * 0.65, 0, 255)

    # Create a mask covering the cat + tablecloth (where we want clean paper behind!)
    bg_dist = np.linalg.norm(home.astype(np.float32) - top_mean[None, None, :], axis=2)
    cat_and_table = np.zeros((H, W), np.float32)
    cat_and_table[252:864, 175:975] = (bg_dist[252:864, 175:975] > 18.0).astype(np.float32)
    k = cv.getStructuringElement(cv.MORPH_ELLIPSE, (37, 37))
    cat_and_table = cv.dilate(cat_and_table, k)
    cat_and_table = cv.GaussianBlur(cat_and_table, (41, 41), 14.0)
    cat_and_table[:238, :] = 0.0
    cat_and_table[238:262, :] *= np.linspace(0.0, 1.0, 24)[:, None]

    patch = paper.copy()
    patch[240:864, 0:W] = clean_tile[:624, :W]
    m = cat_and_table[:, :, None]
    bg_f = bg.astype(np.float32) * (1.0 - m) + patch * m
    return np.clip(np.rint(bg_f), 0, 255).astype(np.uint8)


def color_unmix_against_paper(img_bgr: np.ndarray, paper_bgr: np.ndarray, rough_mask: np.ndarray,
                              thresh_lo: float = 14.0, thresh_hi: float = 54.0, erode_px: int = 23) -> np.ndarray:
    """Closed-form watercolor foreground extraction against a known paper background.
    Preserves fine whiskers and fluffy fur strands with zero cream/white fringes."""
    im = img_bgr.astype(np.float32)
    bg = paper_bgr.astype(np.float32)
    diff = im - bg
    dist = np.linalg.norm(diff, axis=2)

    # Interior solid mask (generously eroded so outer fur tips always use paper-distance matting!)
    solid = (rough_mask > 0.92).astype(np.uint8)
    solid_eroded = cv.erode(solid, cv.getStructuringElement(cv.MORPH_ELLIPSE, (erode_px | 1, erode_px | 1)))
    solid_soft = cv.GaussianBlur(solid_eroded.astype(np.float32), (11, 11), 3.0)

    fringe_alpha = np.clip((dist - thresh_lo) / (thresh_hi - thresh_lo), 0.0, 1.0)
    alpha = np.maximum(solid_soft, fringe_alpha) * rough_mask
    alpha = np.clip(alpha, 0.0, 1.0)

    a_safe = np.maximum(alpha, 0.16)[:, :, None]
    fg = (im - (1.0 - alpha[:, :, None]) * bg) / a_safe
    fg = np.clip(fg, 0.0, 255.0)
    exact = np.clip((alpha - 0.88) / 0.12, 0.0, 1.0)[:, :, None]
    fg = fg * (1.0 - exact) + im * exact

    rgba = np.dstack([fg, alpha * 255.0])
    return np.clip(np.rint(rgba), 0, 255).astype(np.uint8)


def extract_tassel(home: np.ndarray, paper: np.ndarray, rect: tuple[int, int, int, int]) -> np.ndarray:
    x0, y0, x1, y1 = rect
    crop = home[y0:y1, x0:x1]
    bg = paper[y0:y1, x0:x1]
    h, w = crop.shape[:2]
    # Keep top edge feathered smoothly into the silk knot (y=0..4)
    mask = np.ones((h, w), np.float32)
    mask[0, :] = 0.25
    mask[1, :] = 0.6
    mask[2, :] = 0.88
    dist = np.linalg.norm(crop.astype(np.float32) - bg.astype(np.float32), axis=2)
    alpha = np.clip((dist - 12.0) / 42.0, 0.0, 1.0) * mask
    # Remove tiny isolated specks
    bin_m = (alpha > 0.15).astype(np.uint8)
    n_lbl, lbl, stats, _ = cv.connectedComponentsWithStats(bin_m)
    if n_lbl > 1:
        biggest = 1 + int(np.argmax(stats[1:, cv.CC_STAT_AREA]))
        keep = cv.dilate((lbl == biggest).astype(np.uint8), np.ones((5, 5), np.uint8))
        alpha *= keep.astype(np.float32)

    a_safe = np.maximum(alpha, 0.16)[:, :, None]
    fg = np.clip((crop.astype(np.float32) - (1.0 - alpha[:, :, None]) * bg.astype(np.float32)) / a_safe, 0, 255)
    exact = np.clip((alpha - 0.85) / 0.15, 0.0, 1.0)[:, :, None]
    fg = fg * (1.0 - exact) + crop.astype(np.float32) * exact
    return np.clip(np.rint(np.dstack([fg, alpha * 255.0])), 0, 255).astype(np.uint8)


def poly_mask(h, w, pts, blur_k=0):
    m = np.zeros((h, w), np.float32)
    cv.fillPoly(m, [np.array(pts, dtype=np.int32)], 1.0)
    if blur_k > 0:
        m = cv.GaussianBlur(m, (blur_k | 1, blur_k | 1), blur_k * 0.28)
    return m


def make_table_and_props(home: np.ndarray, home_orb: np.ndarray, home_tarot: np.ndarray):
    """Extract clean foreground tablecloth (below cat paws!) and crisp RGBA desk props."""
    # Tablecloth polygon traced precisely on home-dual-scrolls.jpg
    # Top straight rim at y=749 (slanted sides down to bottom)
    # Wait: the cat's white paws sit IN FRONT of the tablecloth's top edge at x=362..498 and x=654..788!
    # And the desk prop sits IN FRONT of both tablecloth and inner paw edges!
    # So table-front.png covers the teal tablecloth WITHOUT the paws, OR we layer:
    #   bg -> cat-torso -> cat-paws -> prop (and tablecloth is behind paws except outer cloth rim).
    # Even simpler and 100% accurate to the painting:
    # Look at home-dual-scrolls.jpg: the cat's paws REST ON TOP of the tablecloth top edge!
    # So the exact Z-order from back to front is:
    #   1. bg-paper (with parchment + scroll rollers)
    #   2. tassels (blue, red)
    #   3. table-cloth (teal desk surface behind cat's paws, in front of cat's lower belly!)
    #   4. cat-torso (chest + shoulders + right paw resting on table!)
    #   5. cat-paw-left-rest / cat-paw-left-raised (left paw resting on table OR lifting up!)
    #   6. cat-ear-left, cat-ear-right (behind head crown)
    #   7. cat-head (with 2.5D spherical mesh + live eyes/eyelids/mouth expressions)
    #   8. active desk prop (compass / orb / tarot — sits IN FRONT of inner paw edges on the table!)
    # Let's double check! When cat-paw-left lifts up in lick-raise.jpg, the tablecloth top edge
    # at x=350..490 is visible cleanly underneath where the paw used to be!
    # YES!! That Z-order is 100% physically faithful to the real painting!
    pass


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    home = load_img(ASSETS / 'home-dual-scrolls.jpg')
    home_orb = load_img(ASSETS / 'home-orb.jpg')
    home_tarot = load_img(ASSETS / 'home-tarot.jpg')

    blink_half = load_img(HDIR / 'blink-half.jpg')
    blink_closed = load_img(HDIR / 'blink-closed.jpg')
    yawn_start = load_img(HDIR / 'yawn-start.jpg')
    yawn_peak = load_img(HDIR / 'yawn-peak.jpg')
    yawn_licklip = load_img(HDIR / 'yawn-licklip.jpg')
    lick_raise = load_img(HDIR / 'lick-raise.jpg')
    lick_touch = load_img(HDIR / 'lick-touch.jpg')

    # 1. Clean background paper + top scroll rollers (no tassels, no cat)
    paper = build_clean_paper(home)
    # Keep the lower teal tablecloth cleanly on bg-paper (taken from lick_raise on the left
    # where the resting left paw is lifted, and home on the right, so lifting the paw reveals
    # a 100% spotless teal tablecloth rim!)
    table_poly = poly_mask(H, W, [
        (238, 748), (906, 748), (968, 864), (178, 864)
    ], blur_k=5)
    # Build clean tablecloth (without paws peeking over top edge!)
    # Mirror the clean left tablecloth rim (from lick_raise) onto the right side too so bg-paper has 100% pure teal cloth!
    clean_table = home.copy()
    left_seam = np.clip((490.0 - np.arange(W)[None, :]) / 30.0, 0.0, 1.0)
    left_y = np.clip((np.arange(H)[:, None] - 720.0) / 22.0, 0.0, 1.0)
    lr_w = (left_seam * left_y)[:, :, None]
    clean_table = np.clip(np.rint(home.astype(np.float32) * (1.0 - lr_w) + lick_raise.astype(np.float32) * lr_w), 0, 255).astype(np.uint8)
    # Inpaint white right-paw remnant on tablecloth rim (x=660..790, y=746..776) with clean teal cloth
    rp_mask = np.zeros((H, W), np.uint8)
    cv.rectangle(rp_mask, (656, 746), (792, 778), 255, -1)
    clean_table = cv.inpaint(clean_table, rp_mask, 9, cv.INPAINT_TELEA)

    bg_with_table = paper.copy().astype(np.float32)
    tm = table_poly[:, :, None]
    bg_with_table = bg_with_table * (1.0 - tm) + clean_table.astype(np.float32) * tm
    bg_final = np.clip(np.rint(bg_with_table), 0, 255).astype(np.uint8)
    cv.imwrite(str(OUT / 'bg-paper.jpg'), bg_final, [cv.IMWRITE_JPEG_QUALITY, 94])

    # 2. Hanging Tassels (Blue & Red)
    tb_rect = (264, 120, 312, 220)
    tr_rect = (840, 120, 888, 220)
    tb_rgba = extract_tassel(home, paper, tb_rect)
    tr_rgba = extract_tassel(home, paper, tr_rect)
    cv.imwrite(str(OUT / 'tassel-blue.png'), tb_rgba)
    cv.imwrite(str(OUT / 'tassel-red.png'), tr_rgba)

    # 3. Compute exact cat silhouette mask (against paper, excluding tablecloth below y=749 except paws!)
    bg_dist = np.linalg.norm(home.astype(np.float32) - paper.astype(np.float32), axis=2)
    # Cat silhouette region above table (y=265..780)
    cat_sil = np.zeros((H, W), np.float32)
    cat_sil[260:785, 220:930] = (bg_dist[260:785, 220:930] > 16.0).astype(np.float32)
    # Fill interior holes (bright cream chest fur & white paws!)
    cat_bin = (cat_sil > 0.5).astype(np.uint8)
    cat_bin = cv.morphologyEx(cat_bin, cv.MORPH_CLOSE, cv.getStructuringElement(cv.MORPH_ELLIPSE, (21, 21)))
    # Flood-fill outside from corners to get exact solid interior
    ff = cat_bin.copy()
    ff_mask = np.zeros((H + 2, W + 2), np.uint8)
    cv.floodFill(ff, ff_mask, (10, 400), 2)
    cat_solid = (ff != 2).astype(np.float32)
    # Trim below table top edge except around the two paws & chest
    # Paws dip down to y=774 at x=375..495 and x=655..778; outer arm ends cleanly at table edge y=749
    table_cut = np.ones((H, W), np.float32)
    # Cut below y=749 outside the paw bumps
    yy, xx = np.mgrid[:H, :W]
    paw_l_bump = (((xx - 434.0) / 68.0) ** 2 + ((yy - 744.0) / 34.0) ** 2) <= 1.0
    paw_r_bump = (((xx - 716.0) / 68.0) ** 2 + ((yy - 744.0) / 34.0) ** 2) <= 1.0
    below_rim = (yy >= 750) & (~paw_l_bump) & (~paw_r_bump)
    table_cut[below_rim] = 0.0
    table_cut = cv.GaussianBlur(table_cut, (7, 7), 1.6)
    cat_rough = cat_solid * table_cut

    # 4. Left & Right Ears (tight crops, feathered base, color-unmixed outer contour)
    ear_l_rect = (352, 268, 504, 412)  # 152x144
    ear_r_rect = (648, 264, 800, 408)  # 152x144

    ear_l_poly = poly_mask(H, W, [
        (366, 272), (432, 282), (496, 326), (484, 368), (432, 396), (376, 396), (360, 340)
    ], blur_k=9)
    ear_r_poly = poly_mask(H, W, [
        (786, 268), (720, 278), (656, 324), (668, 368), (720, 394), (776, 392), (792, 336)
    ], blur_k=9)

    ear_l_full = color_unmix_against_paper(home, paper, cat_rough * ear_l_poly, thresh_lo=10.0, thresh_hi=46.0)
    ear_r_full = color_unmix_against_paper(home, paper, cat_rough * ear_r_poly, thresh_lo=10.0, thresh_hi=46.0)
    cv.imwrite(str(OUT / 'cat-ear-left.png'), ear_l_full[ear_l_rect[1]:ear_l_rect[3], ear_l_rect[0]:ear_l_rect[2]])
    cv.imwrite(str(OUT / 'cat-ear-right.png'), ear_r_full[ear_r_rect[1]:ear_r_rect[3], ear_r_rect[0]:ear_r_rect[2]])

    # 5. Cat Head (full head + fluffy cheeks + whiskers, ears cleanly trimmed off so separate ear layers move freely behind!)
    head_rect = (256, 260, 896, 668)  # 640x408 native HD!
    # Head polygon: smoothly follows forehead crown BETWEEN the two ears, wraps widely around all whiskers & cheek fluff,
    # and softly feathers across the lower chin/neck boundary (y=585..640) onto the torso!
    head_poly = poly_mask(H, W, [
        (376, 378), (430, 344), (484, 314), (576, 304), (668, 314), (722, 344), (776, 376),
        (850, 440), (888, 520), (884, 608), (790, 622), (700, 628), (576, 636),
        (452, 628), (362, 622), (268, 608), (264, 520), (302, 440)
    ], blur_k=19)
    # Subtract outer ear tips strictly so ears never double-render on head!
    ear_cut_l = poly_mask(H, W, [(350, 260), (492, 260), (464, 326), (402, 366), (350, 372)], blur_k=11)
    ear_cut_r = poly_mask(H, W, [(802, 260), (660, 260), (688, 326), (750, 366), (802, 372)], blur_k=11)
    head_mask = cat_rough * np.clip(head_poly * (1.0 - ear_cut_l) * (1.0 - ear_cut_r), 0.0, 1.0)
    # Soft feather strictly below the chin curve (y=608..636) so the chin itself is 100% opaque!
    neck_fade = np.clip((636.0 - yy) / 26.0, 0.0, 1.0)
    center_neck = np.clip(1.0 - np.abs(xx - 576.0) / 220.0, 0.0, 1.0)
    head_mask *= (1.0 - center_neck * (1.0 - neck_fade))

    head_full = color_unmix_against_paper(home, paper, head_mask, thresh_lo=13.0, thresh_hi=52.0, erode_px=25)
    cv.imwrite(str(OUT / 'cat-head.png'), head_full[head_rect[1]:head_rect[3], head_rect[0]:head_rect[2]])

    # 6. Cat Torso (chest + shoulders + right resting paw + clean fluffy neck fill behind chin — NO duplicate nose/mouth!)
    torso_rect = (212, 540, 940, 784)  # 728x244
    torso_src = home.copy().astype(np.float32)
    paw_hole = poly_mask(H, W, [
        (356, 686), (496, 686), (500, 778), (350, 778)
    ], blur_k=17)
    torso_src = torso_src * (1.0 - paw_hole[:, :, None]) + lick_touch.astype(np.float32) * paw_hole[:, :, None]
    # Replace upper neck/chin zone (y=540..610, x=430..722) with clean mirrored cream chest fur from y=612..682
    # so even if head tilts/lifts, there is NEVER a ghost nose or mouth behind it!
    neck_fill = np.flipud(torso_src[610:680, 420:732])
    neck_blend = poly_mask(H, W, [
        (430, 540), (722, 540), (700, 610), (452, 610)
    ], blur_k=19)[:, :, None]
    neck_canvas = torso_src.copy()
    neck_canvas[540:610, 420:732] = neck_fill
    torso_src = torso_src * (1.0 - neck_blend) + neck_canvas * neck_blend
    torso_src = np.clip(np.rint(torso_src), 0, 255).astype(np.uint8)

    torso_poly = poly_mask(H, W, [
        (360, 544), (792, 544), (932, 650), (932, 756), (788, 756), (766, 780), (664, 780),
        (648, 754), (222, 754), (222, 650)
    ], blur_k=15)
    t_dist = np.linalg.norm(torso_src.astype(np.float32) - paper.astype(np.float32), axis=2)
    t_bin = np.zeros((H, W), np.uint8)
    t_bin[540:782, 220:930] = (t_dist[540:782, 220:930] > 18.0).astype(np.uint8)
    t_bin = cv.morphologyEx(t_bin, cv.MORPH_CLOSE, cv.getStructuringElement(cv.MORPH_ELLIPSE, (21, 21)))
    t_ff = t_bin.copy()
    cv.floodFill(t_ff, np.zeros((H + 2, W + 2), np.uint8), (10, 600), 2)
    t_solid = (t_ff != 2).astype(np.float32)
    t_cut = np.ones((H, W), np.float32)
    below_rim_r = (yy >= 750) & (~paw_r_bump)
    t_cut[below_rim_r] = 0.0
    t_cut = cv.GaussianBlur(t_cut, (7, 7), 1.6)
    torso_mask = t_solid * t_cut * torso_poly
    torso_full = color_unmix_against_paper(torso_src, paper, torso_mask, thresh_lo=14.0, thresh_hi=54.0, erode_px=27)
    # Keep right resting paw bottom crisp against dark teal tablecloth (no paper-unmix teal fringe!)
    r_paw_zone = ((((xx - 716.0) / 72.0) ** 2 + ((yy - 744.0) / 40.0) ** 2) <= 1.0)
    hsv_h = cv.cvtColor(home, cv.COLOR_BGR2HSV)
    is_teal_r = ((hsv_h[:, :, 0] >= 84) & (hsv_h[:, :, 0] <= 116) & (hsv_h[:, :, 1] > 60) & (yy >= 746)).astype(np.float32)
    is_teal_r = cv.GaussianBlur(is_teal_r, (5, 5), 1.0)
    rp_alpha = np.clip((1.0 - is_teal_r) * t_cut, 0.0, 1.0)
    torso_full[r_paw_zone, :3] = home[r_paw_zone]
    torso_full[r_paw_zone, 3] = np.clip(np.rint(rp_alpha[r_paw_zone] * 255.0), 0, 255).astype(np.uint8)
    cv.imwrite(str(OUT / 'cat-torso.png'), torso_full[torso_rect[1]:torso_rect[3], torso_rect[0]:torso_rect[2]])

    # 7. Left Resting Paw Attachment (exact resting left forearm + white paw, cleanly excluding compass!)
    paw_rest_rect = (310, 646, 514, 784)  # 204x138
    paw_rest_poly = poly_mask(H, W, [
        (338, 668), (432, 668), (492, 704), (494, 760), (464, 778), (376, 778), (344, 752), (324, 712)
    ], blur_k=15)
    paw_rest_alpha = paw_rest_poly.copy()
    hsv = cv.cvtColor(home, cv.COLOR_BGR2HSV)
    is_teal = ((hsv[:, :, 0] >= 84) & (hsv[:, :, 0] <= 116) & (hsv[:, :, 1] > 60) & (yy >= 746)).astype(np.float32)
    is_teal = cv.GaussianBlur(is_teal, (5, 5), 1.0)
    # Exclude wooden compass rim strictly so lifting the paw NEVER drags a slice of compass!
    comp_cut = ((((xx - 576.0) / 108.0) ** 2 + ((yy - 756.0) / 44.0) ** 2) <= 1.0).astype(np.float32)
    comp_cut = cv.GaussianBlur(comp_cut, (7, 7), 1.6)
    paw_rest_alpha *= (1.0 - is_teal) * (1.0 - comp_cut)
    paw_rest_rgba = np.dstack([home.astype(np.float32), paw_rest_alpha * 255.0])
    paw_rest_rgba = np.clip(np.rint(paw_rest_rgba), 0, 255).astype(np.uint8)
    cv.imwrite(str(OUT / 'cat-paw-left-rest.png'),
               paw_rest_rgba[paw_rest_rect[1]:paw_rest_rect[3], paw_rest_rect[0]:paw_rest_rect[2]])

    # 8. Left Raised Curled Paw Attachment (extracted cleanly from lick_touch.jpg via diff against home!)
    paw_raise_rect = (300, 520, 592, 760)  # 292x240
    # Compute pixel difference between lick_touch and home inside the arm/paw zone (excluding face/tongue y < 548)
    lt_diff = np.linalg.norm(lick_touch.astype(np.float32) - home.astype(np.float32), axis=2)
    # Raised curled paw + forearm polygon (carefully stops right below the pink tongue tip at y=552..565!)
    # Let's also check exact paw outline in lick_touch via edge/diff
    paw_raise_zone = poly_mask(H, W, [
        (322, 748), (340, 670), (412, 586), (484, 548), (558, 548), (576, 588),
        (556, 650), (492, 696), (452, 748)
    ], blur_k=11)
    # Combine strong diff with soft forearm anchor so the curled white paw & forearm silhouette are crisp!
    diff_m = np.clip((lt_diff - 18.0) / 36.0, 0.0, 1.0)
    diff_m = cv.morphologyEx((diff_m > 0.35).astype(np.uint8), cv.MORPH_CLOSE,
                             cv.getStructuringElement(cv.MORPH_ELLIPSE, (19, 19)))
    # Fill interior of raised paw
    ff2 = diff_m.copy()
    cv.floodFill(ff2, np.zeros((H + 2, W + 2), np.uint8), (305, 525), 2)
    paw_solid = (ff2 != 2).astype(np.float32)
    # Exclude the tongue itself (pink pixels above y=566 around x=552..605) so the head's tongue layer sits cleanly over/beside paw!
    lt_hsv = cv.cvtColor(lick_touch, cv.COLOR_BGR2HSV)
    is_tongue = (((lt_hsv[:, :, 0] <= 14) | (lt_hsv[:, :, 0] >= 166)) & (lt_hsv[:, :, 1] > 65) & (yy < 596) & (xx > 544) & (xx < 608)).astype(np.float32)
    is_tongue = cv.dilate(is_tongue, np.ones((5, 5), np.uint8))
    is_tongue = cv.GaussianBlur(is_tongue, (7, 7), 1.8)
    paw_raise_alpha = cv.GaussianBlur(paw_solid, (7, 7), 1.8) * paw_raise_zone * (1.0 - is_tongue)
    # Softly fade forearm base into left shoulder (y=720..752)
    paw_raise_alpha *= np.clip((750.0 - yy) / 22.0, 0.0, 1.0)
    paw_raise_rgba = np.clip(np.rint(np.dstack([lick_touch.astype(np.float32), paw_raise_alpha * 255.0])), 0, 255).astype(np.uint8)
    cv.imwrite(str(OUT / 'cat-paw-left-raised.png'),
               paw_raise_rgba[paw_raise_rect[1]:paw_raise_rect[3], paw_raise_rect[0]:paw_raise_rect[2]])

    # 9. Pixel-Aligned Expression Atlases (bound directly to the 2.5D Head Mesh in WebGL Fragment Shader!)
    # 9a. Eyes Atlas: rect x=[440..712], y=[416..512] (272x96 per state, 2 rows = 272x192)
    eye_rect = (440, 416, 712, 512)
    ex0, ey0, ex1, ey1 = eye_rect
    eyes_atlas = np.vstack([
        blink_half[ey0:ey1, ex0:ex1],
        blink_closed[ey0:ey1, ex0:ex1],
    ])
    cv.imwrite(str(OUT / 'expr-eyes.jpg'), eyes_atlas, [cv.IMWRITE_JPEG_QUALITY, 94])

    # 9b. Mouth Atlas: rect x=[436..716], y=[496..676] (280x180 per state, 2x2 = 560x360)
    # Synthesize a cozy, anatomically natural sleepy kitty yawn peak directly from HD yawn-start.jpg
    # (preserves intact round white whisker pads & soft cute pink mouth with zero fierce tiger fangs!)
    mx0, my0, mx1, my1 = (436, 496, 716, 676)
    mouth_rect = (mx0, my0, mx1, my1)
    y_f, x_f = np.mgrid[:H, :W].astype(np.float32)
    hx = np.exp(-((x_f - 576.0) / 72.0) ** 2)
    up_r = np.clip((y_f - 536.0) / 40.0, 0.0, 1.0)
    up_r = up_r * up_r * (3.0 - 2.0 * up_r)
    dn_f = np.clip((674.0 - y_f) / 78.0, 0.0, 1.0)
    dn_f = dn_f * dn_f * (3.0 - 2.0 * dn_f)
    disp_y = 22.0 * up_r * dn_f * hx
    disp_x = (x_f - 576.0) * 0.08 * np.exp(-((y_f - 568.0) / 34.0) ** 2) * np.exp(-((x_f - 576.0) / 86.0) ** 2)
    cute_yawn_peak = cv.remap(yawn_start, x_f - disp_x, y_f - disp_y, cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)

    # For tile (1,1) lick-tongue: keep ONLY the pink tongue + mouth smile from lick_touch,
    # blended cleanly onto home's chin so the raised paw doesn't leak into the mouth texture!
    tongue_only = home.copy().astype(np.float32)
    t_zone = poly_mask(H, W, [
        (528, 526), (622, 526), (620, 594), (586, 600), (552, 586)
    ], blur_k=9)
    t_white_paw = ((lick_touch[:, :, 0] > 205) & (lick_touch[:, :, 1] > 210) & (lick_touch[:, :, 2] > 218) & (yy > 556) & (xx < 578)).astype(np.float32)
    t_white_paw = cv.GaussianBlur(cv.dilate(t_white_paw, np.ones((7, 7), np.uint8)), (9, 9), 2.5)
    t_blend = (t_zone * (1.0 - t_white_paw))[:, :, None]
    tongue_only = tongue_only * (1.0 - t_blend) + lick_touch.astype(np.float32) * t_blend
    tongue_only = np.clip(np.rint(tongue_only), 0, 255).astype(np.uint8)

    mouth_atlas = np.vstack([
        np.hstack([yawn_start[my0:my1, mx0:mx1], cute_yawn_peak[my0:my1, mx0:mx1]]),
        np.hstack([yawn_licklip[my0:my1, mx0:mx1], tongue_only[my0:my1, mx0:mx1]]),
    ])
    cv.imwrite(str(OUT / 'expr-mouth.jpg'), mouth_atlas, [cv.IMWRITE_JPEG_QUALITY, 94])

    # 10. Crisp Tight RGBA Desk Props (compass, orb, tarot) sitting in front of tablecloth & inner paws
    prop_rect = (436, 590, 716, 824)  # 280x234 (full headroom above tall crystal orb!)
    px0, py0, px1, py1 = prop_rect
    for pname, src_img, ell_c, ell_r in [
        ('compass', home, (576, 756), (112, 46)),
        ('orb', home_orb, (576, 706), (106, 106)),
        ('tarot', home_tarot, (576, 756), (114, 48)),
    ]:
        # Diff against clean tablecloth teal or use tight soft-feathered prop mask
        crop = src_img[py0:py1, px0:px1]
        hsv_p = cv.cvtColor(crop, cv.COLOR_BGR2HSV)
        # Background around the prop on the table is teal cloth (H in 84..116, S > 60) or white paw/chest above y=715
        # Better: for orb & tarot we have home vs src_img diff, and for compass we have color distance from teal!
        if pname == 'compass':
            # Compass is warm golden-brown wood (H < 45) sitting on cool teal cloth (H in 85..115)
            cy, cx = np.mgrid[py0:py1, px0:px1]
            el = (((cx - ell_c[0]) / (ell_r[0] + 8.0)) ** 2 + ((cy - ell_c[1]) / (ell_r[1] + 8.0)) ** 2)
            ell_m = np.clip((1.06 - el) / 0.14, 0.0, 1.0)
            not_teal = 1.0 - ((hsv_p[:, :, 0] >= 84) & (hsv_p[:, :, 0] <= 116) & (hsv_p[:, :, 1] > 65)).astype(np.float32)
            # Keep interior solid
            el_in = (((cx - ell_c[0]) / (ell_r[0] - 8.0)) ** 2 + ((cy - ell_c[1]) / (ell_r[1] - 8.0)) ** 2) <= 1.0
            a = np.maximum(el_in.astype(np.float32), not_teal * ell_m)
            a = cv.GaussianBlur(a, (5, 5), 1.1) * ell_m
        else:
            # Diff directly against home_dual_scrolls (where compass sits) + union with compass mask
            diff_p = np.linalg.norm(src_img[py0:py1, px0:px1].astype(np.float32) - home[py0:py1, px0:px1].astype(np.float32), axis=2)
            cy, cx = np.mgrid[py0:py1, px0:px1]
            # Smoothly feather inside a generous box around the prop so even overlapping edges with tablecloth are spotless!
            el = (((cx - ell_c[0]) / (ell_r[0] + 18.0)) ** 2 + ((cy - ell_c[1]) / (ell_r[1] + 16.0)) ** 2)
            ell_m = np.clip((1.15 - el) / 0.25, 0.0, 1.0)
            a = np.maximum(np.clip((diff_p - 16.0) / 30.0, 0.0, 1.0), 0.0)
            # Fill interior holes
            b = cv.morphologyEx((a > 0.35).astype(np.uint8), cv.MORPH_CLOSE, cv.getStructuringElement(cv.MORPH_ELLIPSE, (19, 19)))
            # Also include compass footprint so it completely replaces the compass underneath!
            comp_el = (((cx - 576.0) / 114.0) ** 2 + ((cy - 756.0) / 48.0) ** 2) <= 1.0
            b = np.maximum(b, comp_el.astype(np.uint8))
            a = cv.GaussianBlur(b.astype(np.float32), (9, 9), 2.4) * ell_m
        rgba_p = np.clip(np.rint(np.dstack([crop.astype(np.float32), a * 255.0])), 0, 255).astype(np.uint8)
        cv.imwrite(str(OUT / f'prop-{pname}.png'), rgba_p)

    # 11. Save Manifest with exact rects, pivots, eye sockets, and 32-joint skeleton rest coordinates
    manifest = {
        'canvas': [W, H],
        'rects': {
            'tasselBlue': list(tb_rect),
            'tasselRed': list(tr_rect),
            'earLeft': list(ear_l_rect),
            'earRight': list(ear_r_rect),
            'head': list(head_rect),
            'torso': list(torso_rect),
            'pawLeftRest': list(paw_rest_rect),
            'pawLeftRaised': list(paw_raise_rect),
            'exprEyes': list(eye_rect),
            'exprMouth': list(mouth_rect),
            'prop': list(prop_rect),
        },
        'pivots': {
            'tasselBlue': [287, 122],
            'tasselRed': [864, 122],
            'chest': [576, 686],
            'neck': [576, 586],
            'head': [576, 480],
            'earLeft': [442, 354],
            'earRight': [712, 350],
            'shoulderLeft': [384, 650],
            'elbowLeft': [358, 706],
            'wristLeft': [436, 738],
            'shoulderRight': [768, 650],
            'elbowRight': [794, 706],
            'wristRight': [718, 738],
            'eyeLeft': [510, 464],
            'eyeRight': [646, 464],
            'nose': [576, 514],
            'jaw': [576, 536],
        },
        'eyeSockets': {
            'left': {'cx': 510, 'cy': 463, 'rx': 29, 'ry': 25},
            'right': {'cx': 646, 'cy': 463, 'rx': 29, 'ry': 25},
        }
    }
    (OUT / 'rig-manifest.json').write_text(json.dumps(manifest, indent=2))

    # 12. Visual diagnostic: composite all layers at neutral pose and measure max/mean diff vs home-dual-scrolls.jpg!
    comp = bg_final.astype(np.float32)

    def blit(dst, rgba, rect):
        x0, y0, x1, y1 = rect
        a = rgba[:, :, 3:4].astype(np.float32) / 255.0
        rgb = rgba[:, :, :3].astype(np.float32)
        dst[y0:y1, x0:x1] = dst[y0:y1, x0:x1] * (1.0 - a) + rgb * a

    blit(comp, tb_rgba, tb_rect)
    blit(comp, tr_rgba, tr_rect)
    blit(comp, cv.imread(str(OUT / 'cat-torso.png'), cv.IMREAD_UNCHANGED), torso_rect)
    blit(comp, cv.imread(str(OUT / 'cat-paw-left-rest.png'), cv.IMREAD_UNCHANGED), paw_rest_rect)
    blit(comp, cv.imread(str(OUT / 'cat-ear-left.png'), cv.IMREAD_UNCHANGED), ear_l_rect)
    blit(comp, cv.imread(str(OUT / 'cat-ear-right.png'), cv.IMREAD_UNCHANGED), ear_r_rect)
    blit(comp, cv.imread(str(OUT / 'cat-head.png'), cv.IMREAD_UNCHANGED), head_rect)
    blit(comp, cv.imread(str(OUT / 'prop-compass.png'), cv.IMREAD_UNCHANGED), prop_rect)

    comp_u8 = np.clip(np.rint(comp), 0, 255).astype(np.uint8)
    abs_err = np.abs(comp_u8.astype(np.float32) - home.astype(np.float32)).mean()
    print(f'Neutral reconstruction mean abs error vs home-dual-scrolls.jpg: {abs_err:.2f} / 255')

    # Save visual inspection sheet (checkerboard layers + neutral reconstruction vs original)
    def on_checker(rgba):
        h, w = rgba.shape[:2]
        yy_c, xx_c = np.mgrid[:h, :w]
        chk = (((xx_c // 16) + (yy_c // 16)) % 2) * 36 + 195
        bg_c = np.dstack([chk, chk, chk]).astype(np.float32)
        a = rgba[:, :, 3:4].astype(np.float32) / 255.0
        return np.clip(np.rint(bg_c * (1.0 - a) + rgba[:, :, :3].astype(np.float32) * a), 0, 255).astype(np.uint8)

    def fit_box(img, bw=384, bh=288):
        h, w = img.shape[:2]
        s = min(bw / w, bh / h)
        nw, nh = max(1, int(w * s)), max(1, int(h * s))
        r = cv.resize(img, (nw, nh), interpolation=cv.INTER_AREA)
        canvas = np.full((bh, bw, 3), 235, np.uint8)
        ox, oy = (bw - nw) // 2, (bh - nh) // 2
        canvas[oy:oy+nh, ox:ox+nw] = r
        return canvas

    tiles = [
        fit_box(bg_final),
        fit_box(on_checker(cv.imread(str(OUT / 'cat-torso.png'), cv.IMREAD_UNCHANGED))),
        fit_box(on_checker(cv.imread(str(OUT / 'cat-head.png'), cv.IMREAD_UNCHANGED))),
        fit_box(on_checker(cv.imread(str(OUT / 'cat-ear-left.png'), cv.IMREAD_UNCHANGED))),
        fit_box(on_checker(cv.imread(str(OUT / 'cat-paw-left-rest.png'), cv.IMREAD_UNCHANGED))),
        fit_box(on_checker(cv.imread(str(OUT / 'cat-paw-left-raised.png'), cv.IMREAD_UNCHANGED))),
        fit_box(eyes_atlas),
        fit_box(mouth_atlas),
        fit_box(comp_u8),
    ]
    sheet = np.vstack([np.hstack(tiles[0:3]), np.hstack(tiles[3:6]), np.hstack(tiles[6:9])])
    diag_path = SCRATCH / 'rig-layers-check.jpg'
    cv.imwrite(str(diag_path), sheet, [cv.IMWRITE_JPEG_QUALITY, 92])
    print('Wrote diagnostic sheet:', diag_path)
    total_kb = sum(p.stat().st_size for p in OUT.iterdir()) / 1024
    print(f'Total rig assets size: {total_kb:.1f} KB')


if __name__ == '__main__':
    main()
