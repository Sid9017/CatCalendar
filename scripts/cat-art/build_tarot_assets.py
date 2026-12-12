"""Extract all 78 untouched card faces from LUNA Tarot PDF into a crisp offline
sprite atlas AND cleanly decompose `scene-tarot.jpg` into:
  - ui/media/tarot/luna-deck-atlas.jpg   (10x8 atlas, 180x334 per card, all 78 LUNA cards untouched!)
  - ui/media/tarot/tarot-desk-clean.jpg  (1152x864 teal velvet desk + gold 3-card frames, static fan inpainted out)
  - ui/media/tarot/tarot-paws-top.png    (RGBA ginger cat paws resting at top center)
  - ui/media/tarot/tarot-card-back.png   (RGBA upright hand-painted indigo-gold star card back from scene-tarot.jpg)
"""
from pathlib import Path
import io
import cv2 as cv
import numpy as np
import pymupdf
from PIL import Image

PDF_PATH = Path('/Users/grezlu/Desktop/LUNA塔罗牌-2025-10-27.pdf')
REPO = Path('/Users/grezlu/github/workdb/.local/worktrees/github.com/Sid9017/CatCalendar/rename-cat-calendar')
SRC_TAROT = REPO / 'design/miaoli/assets/scene-tarot.jpg'
OUT = REPO / 'ui/media/tarot'
SCRATCH = Path('/Users/grezlu/github/workdb/.local/sessions/cb7c48ab-7af7-4629-bf21-9c87a158e28f')


def build_luna_atlas():
    doc = pymupdf.open(str(PDF_PATH))
    assert len(doc) >= 79, f'Expected 80 pages in LUNA PDF, got {len(doc)}'
    cw, ch = 180, 334
    cols, rows = 10, 8
    atlas = Image.new('RGB', (cols * cw, rows * ch), (20, 18, 26))

    # Pages 2..79 (0-based indices 1..78) are the 78 card faces; index 79 (Page 80) is LUNA card back
    for idx in range(79):
        page = doc[idx + 1]
        # Render at 144 DPI (~431x799) then Lanczos-downsample to 180x334 for ultra-sharp gold linework
        pix = page.get_pixmap(dpi=144, alpha=False)
        im = Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')
        # Trim outer 2px print-bleed margin if dark/uniform? No — keep 100% untouched full card!
        im = im.resize((cw, ch), Image.LANCZOS)
        c = idx % cols
        r = idx // cols
        atlas.paste(im, (c * cw, r * ch))

    out_path = OUT / 'luna-deck-atlas.jpg'
    atlas.save(out_path, quality=88, optimize=True)
    print(f'Saved LUNA 78-card atlas ({cols*cw}x{rows*ch}): {out_path} ({out_path.stat().st_size/1024:.1f} KB)')


def build_tarot_desk_layers():
    im = cv.imread(str(SRC_TAROT), cv.IMREAD_COLOR)
    assert im is not None
    H, W = im.shape[:2]

    # 1. Extract clean upright hand-painted card back from Card #5 (right of center, x=552..674, y=140..336, ~+4deg)
    # Wait: Card #8 (far right, x=805..990, y=206..420) is 100% UNOCCLUDED (no paw, no overlapping card on top!)
    # Let's inspect Card #8 exact 4 corners via contour detection on the cream/gold card border!
    # Look at tarot-desk-grid.jpg: Card #8 (rightmost) sits cleanly on top of Card #7 with all 4 corners visible!
    # Let's detect Card #8's exact rotated rectangle and deskew it via perspective transform to a crisp 156x248 RGBA card back!
    hsv = cv.cvtColor(im, cv.COLOR_BGR2HSV)
    # Cream border + dark purple interior vs teal cloth: teal cloth has H in [85..108]
    is_teal = (hsv[:, :, 0] >= 84) & (hsv[:, :, 0] <= 112) & (hsv[:, :, 1] > 50)
    # Isolate Card #8 region (x=790..1005, y=195..435)
    roi_mask = np.zeros((H, W), np.uint8)
    # Card #8 sits cleanly right of line from (882, 200) to (800, 368)
    yy, xx = np.mgrid[:H, :W]
    # Cream border pixels in Card #8 are high V (>165) and warm Hue (<40)
    cream = (hsv[:, :, 2] > 165) & (hsv[:, :, 0] < 42)
    c8_box = (xx > 798) & (xx < 996) & (yy > 202) & (yy < 426)
    # Exclude Card #7's left portion (left of line through (878,205) and (804,358))
    side_line = (xx - 878.0) * (358.0 - 205.0) - (yy - 205.0) * (804.0 - 878.0)
    c8_seed = (c8_box & (side_line > -1400) & (~is_teal)).astype(np.uint8)
    c8_seed = cv.morphologyEx(c8_seed, cv.MORPH_CLOSE, cv.getStructuringElement(cv.MORPH_ELLIPSE, (11, 11)))
    cnts, _ = cv.findContours(c8_seed, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    cnt = max(cnts, key=cv.contourArea)
    rect = cv.minAreaRect(cnt)
    box_pts = cv.boxPoints(rect).astype(np.float32)

    # Order corners: top-left, top-right, bottom-right, bottom-left (so width < height = upright portrait!)
    # Sort by sum/diff
    s = box_pts.sum(axis=1)
    d = np.diff(box_pts, axis=1).ravel()
    # Find the 2 short edges and 2 long edges
    # Compute lengths from pt0->pt1 and pt1->pt2
    e01 = np.linalg.norm(box_pts[1] - box_pts[0])
    e12 = np.linalg.norm(box_pts[2] - box_pts[1])
    pts = box_pts.copy()
    if e01 > e12:
        # Rotate cyclic order so 0->1 is the SHORT (top) edge
        pts = np.roll(pts, 1, axis=0)
    # Ensure top edge (0,1) has smaller average y than bottom edge (2,3)
    if (pts[0][1] + pts[1][1]) > (pts[2][1] + pts[3][1]):
        pts = np.roll(pts, 2, axis=0)
    # Ensure pt0 is left of pt1
    if pts[0][0] > pts[1][0]:
        pts = np.array([pts[1], pts[0], pts[3], pts[2]], dtype=np.float32)

    bw, bh = 148, 228
    dst_pts = np.array([[0, 0], [bw - 1, 0], [bw - 1, bh - 1], [0, bh - 1]], dtype=np.float32)
    M = cv.getPerspectiveTransform(pts, dst_pts)
    card_raw = cv.warpPerspective(im, M, (bw, bh), flags=cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)
    # Trim the 14px left overlap sliver from Card #7 and resize cleanly back to exact portrait card back!
    card_trim = card_raw[2:bh-2, 15:bw-1]
    card_bgr = cv.resize(card_trim, (bw, bh), interpolation=cv.INTER_LANCZOS4)

    # Clean rounded-rectangle alpha mask (radius = 12px) so the card back has crisp clean edges with ZERO teal cloth corners!
    alpha = np.zeros((bh, bw), np.uint8)
    rad = 12
    cv.rectangle(alpha, (rad, 2), (bw - rad - 1, bh - 3), 255, -1)
    cv.rectangle(alpha, (2, rad), (bw - 3, bh - rad - 1), 255, -1)
    for cx_c, cy_c in [(rad, rad), (bw - rad - 1, rad), (rad, bh - rad - 1), (bw - rad - 1, bh - rad - 1)]:
        cv.circle(alpha, (cx_c, cy_c), rad - 2, 255, -1)
    alpha = cv.GaussianBlur(alpha, (3, 3), 0.7)
    card_rgba = np.dstack([card_bgr, alpha])
    cv.imwrite(str(OUT / 'tarot-card-back.png'), card_rgba)
    print('Saved upright hand-painted card back:', OUT / 'tarot-card-back.png')

    # 2. Extract the cat's two fluffy ginger paws at top center (rect x=330..826, y=0..204)
    paw_rect = (330, 0, 826, 204)
    px0, py0, px1, py1 = paw_rect
    paw_crop = im[py0:py1, px0:px1]
    paw_hsv = hsv[py0:py1, px0:px1]
    # Cat paws are warm ginger/cream (Hue < 35 or low-sat white/cream with V > 155, NOT teal cloth AND NOT purple card back!)
    # Notice: below y=135, the purple cards sit behind the paws! The paw white toe tips have crisp dark brown/black ink outline
    # and warm ivory interior (H in 10..38, S < 90, V > 165), whereas the card interior is indigo-purple (H in 105..140)!
    # Let's build exact clean left-paw & right-paw masks via GrabCut initialized from exact anatomical ellipses!
    ph, pw = paw_crop.shape[:2]
    gc_mask = np.full((ph, pw), cv.GC_PR_BGD, dtype=np.uint8)
    # Definite background: outer left/right teal cloth & lower card zone below paw tips (y > 195)
    gc_mask[:, :12] = cv.GC_BGD
    gc_mask[:, -12:] = cv.GC_BGD
    gc_mask[196:, :] = cv.GC_BGD
    # Center teal gap between the two paws (x in 190..295, y < 140)
    gc_mask[:140, 195:292] = cv.GC_BGD
    # Definite foreground: interior of left arm/paw & right arm/paw (in crop coords: x - 330)
    # Left paw in global: x=350..508, y=0..190 -> crop x=20..178
    cv.ellipse(gc_mask, (118, 138), (44, 38), -8, 0, 360, cv.GC_FGD, -1)
    cv.fillPoly(gc_mask, [np.array([[36, 0], [156, 0], [164, 130], [74, 130]], np.int32)], cv.GC_FGD)
    # Right paw in global: x=636..796, y=0..190 -> crop x=306..466
    cv.ellipse(gc_mask, (366, 138), (44, 38), 8, 0, 360, cv.GC_FGD, -1)
    cv.fillPoly(gc_mask, [np.array([[330, 0], [452, 0], [412, 130], [322, 130]], np.int32)], cv.GC_FGD)
    # Probable foreground halo around both paws
    pr_fg = np.zeros((ph, pw), np.uint8)
    cv.ellipse(pr_fg, (124, 136), (62, 58), -8, 0, 360, 1, -1)
    cv.fillPoly(pr_fg, [np.array([[10, 0], [174, 0], [188, 155], [60, 155]], np.int32)], 1)
    cv.ellipse(pr_fg, (362, 136), (62, 58), 8, 0, 360, 1, -1)
    cv.fillPoly(pr_fg, [np.array([[312, 0], [478, 0], [428, 155], [302, 155]], np.int32)], 1)
    gc_mask[(pr_fg == 1) & (gc_mask == cv.GC_PR_BGD)] = cv.GC_PR_FGD

    bgd_m = np.zeros((1, 65), np.float64)
    fgd_m = np.zeros((1, 65), np.float64)
    cv.grabCut(paw_crop, gc_mask, None, bgd_m, fgd_m, 6, cv.GC_INIT_WITH_MASK)
    paw_bin = np.where((gc_mask == cv.GC_FGD) | (gc_mask == cv.GC_PR_FGD), 255, 0).astype(np.uint8)
    # Clean morphological close + soft anti-aliased edge
    paw_bin = cv.morphologyEx(paw_bin, cv.MORPH_CLOSE, cv.getStructuringElement(cv.MORPH_ELLIPSE, (5, 5)))
    paw_alpha = cv.GaussianBlur(paw_bin.astype(np.float32), (3, 3), 0.7)
    paw_rgba = np.dstack([paw_crop, np.clip(np.rint(paw_alpha), 0, 255).astype(np.uint8)])
    cv.imwrite(str(OUT / 'tarot-paws-top.png'), paw_rgba)
    print('Saved cat paws overlay:', OUT / 'tarot-paws-top.png')

    # 3. Clean teal velvet desk background (`tarot-desk-clean.jpg`) — seamlessly replace static 8-card fan with teal cloth!
    # Sample rich watercolor teal cloth texture from bottom & left/right clean margins of scene-tarot.jpg
    # Bottom clean cloth: y=675..855, x=40..1112 (180h x 1072w!) — exact same watercolor brush & vignette!
    bot_cloth = im[680:856, 40:1112].astype(np.float32)  # 176h x 1072w
    # Tile vertically mirrored to cover y=125..425 (300px tall)
    cloth_fill = np.vstack([np.flipud(bot_cloth), bot_cloth])[:310, :]  # 310h x 1072w
    # Match exact mean brightness/color to the teal cloth just left & right of the fan (y=150..380, x=20..145 & 1005..1130)
    ref_l = im[150:380, 25:145].astype(np.float32)
    ref_r = im[150:380, 1005:1125].astype(np.float32)
    ref_mean = 0.5 * (ref_l.mean(axis=(0, 1)) + ref_r.mean(axis=(0, 1)))
    cloth_fill = np.clip(cloth_fill + (ref_mean - cloth_fill.mean(axis=(0, 1))) * 0.85, 0, 255)

    # Mask covering ONLY the static 8-card fan (strictly ABOVE y=412 so the 3 gold slot frames at y=418 are 100% untouched!)
    fan_mask = np.zeros((H, W), np.float32)
    # Detect non-teal card pixels inside fan zone y=132..434, x=145..1010 (protecting 3 gold frames at x=316..834, y>=412!)
    fan_zone = (yy >= 132) & (yy <= 434) & (xx >= 145) & (xx <= 1010)
    gold_slots_protect = (yy >= 411) & (xx >= 316) & (xx <= 834)
    paw_full = np.zeros((H, W), np.uint8)
    paw_full[py0:py1, px0:px1] = paw_bin
    non_teal_cards = (fan_zone & (~gold_slots_protect) & (~is_teal) & (paw_full == 0)).astype(np.uint8)
    non_teal_cards = cv.dilate(non_teal_cards, cv.getStructuringElement(cv.MORPH_ELLIPSE, (21, 21)))
    non_teal_cards[gold_slots_protect] = 0
    fan_mask = cv.GaussianBlur(non_teal_cards.astype(np.float32), (25, 25), 8.0)
    fan_mask[gold_slots_protect] = 0.0

    desk = im.astype(np.float32)
    full_cloth = desk.copy()
    full_cloth[120:430, 40:1112] = cloth_fill[:310, :1072]
    # Re-composite paws cleanly on top if any dilate touched their bottom rim
    desk_clean = desk * (1.0 - fan_mask[:, :, None]) + full_cloth * fan_mask[:, :, None]
    pa = (paw_alpha / 255.0)[:, :, None]
    desk_clean[py0:py1, px0:px1] = desk_clean[py0:py1, px0:px1] * (1.0 - pa) + paw_crop.astype(np.float32) * pa
    desk_u8 = np.clip(np.rint(desk_clean), 0, 255).astype(np.uint8)
    cv.imwrite(str(OUT / 'tarot-desk-clean.jpg'), desk_u8, [cv.IMWRITE_JPEG_QUALITY, 93])
    print('Saved clean tarot desk:', OUT / 'tarot-desk-clean.jpg')

    # Save visual check sheet (clean desk + upright card back + paws on checkerboard)
    def on_chk(rgba):
        h, w = rgba.shape[:2]
        y_c, x_c = np.mgrid[:h, :w]
        chk = (((x_c // 14) + (y_c // 14)) % 2) * 35 + 190
        bg_c = np.dstack([chk, chk, chk]).astype(np.float32)
        a = rgba[:, :, 3:4].astype(np.float32) / 255.0
        return np.clip(np.rint(bg_c * (1 - a) + rgba[:, :, :3].astype(np.float32) * a), 0, 255).astype(np.uint8)

    c_desk = cv.resize(desk_u8, (576, 432), interpolation=cv.INTER_AREA)
    c_paw = cv.resize(on_chk(paw_rgba), (380, 156), interpolation=cv.INTER_AREA)
    c_card = cv.resize(on_chk(card_rgba), (160, 246), interpolation=cv.INTER_AREA)
    right_col = np.full((432, 380, 3), 40, np.uint8)
    right_col[10:166, 0:380] = c_paw
    right_col[176:422, 110:270] = c_card
    check_img = np.hstack([c_desk, right_col])
    out_chk = SCRATCH / 'tarot-layers-check.jpg'
    cv.imwrite(str(out_chk), check_img, [cv.IMWRITE_JPEG_QUALITY, 92])
    print('Saved tarot layers check:', out_chk)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    build_luna_atlas()
    build_tarot_desk_layers()


if __name__ == '__main__':
    main()
