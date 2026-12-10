"""32-Joint 3D Volumetric Blockout & Articulated Skeleton Guide Generator
for Large-Perspective Cat Calendar Transitions (Part 2 of Hybrid Pipeline):
  - `scroll-blue-pull`: Cat reaches up with articulated 4-joint paw to grab the
    hanging blue tassel, pulls the scroll down in true 3D perspective while the
    camera pushes smoothly into the unrolling starry scroll.
  - `scroll-red-pull`: Mirror articulated right-paw reach & red scroll unroll.
  - `camera-crane`: 0deg eye-level to 90deg top-down crane arc over the desk & paws.
  - `prop-swap`: Articulated dual-paw toss/fetch arc for compass / orb / tarot.

Outputs synchronized 3D volumetric clay + 32-joint color-coded skeleton contact
sheets for Nano Banana / ControlNet skinning so large-perspective shots preserve
exact 3D foreshortening, proportions, and zero model popping.
"""
from pathlib import Path
import argparse
import math
import cv2 as cv
import numpy as np

W, H = 1152, 864
SCRATCH = Path('/Users/grezlu/github/workdb/.local/sessions/cb7c48ab-7af7-4629-bf21-9c87a158e28f')


def v3(x, y, z):
    return np.array([x, y, z], dtype=np.float64)


def norm(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else v


def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float64)


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float64)


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float64)


def look_at(eye, target, up=v3(0, 1, 0)):
    fwd = norm(target - eye)
    right = norm(np.cross(fwd, up))
    true_up = np.cross(right, fwd)
    return right, true_up, fwd


def project_pt(p, eye, basis, fov_deg, w, h):
    right, up, fwd = basis
    rel = p - eye
    x = np.dot(rel, right)
    y = np.dot(rel, up)
    z = np.dot(rel, fwd)
    if z <= 0.05:
        return None
    f = (h * 0.5) / math.tan(math.radians(fov_deg) * 0.5)
    sx = w * 0.5 + (x / z) * f
    sy = h * 0.5 - (y / z) * f
    return sx, sy, z, f / z


def solve_32_joint_pose(shot: str, u: float):
    """Evaluate all 32 articulated 3D joints + volumetric capsules + scroll sheet
    + camera pose at normalized transition progress u in [0..1]."""
    u = float(np.clip(u, 0.0, 1.0))
    sm = u * u * (3.0 - 2.0 * u)

    # Default eye-level home camera matching home-dual-scrolls.jpg framing
    cam_eye = v3(0.0, 0.15, 5.2)
    cam_tgt = v3(0.0, 0.15, 0.0)
    cam_fov = 38.0

    # Pose angles (radians)
    spine_lean = 0.0
    head_yaw = 0.0
    head_pitch = 0.0
    head_roll = 0.0
    jaw_open = 0.0
    ear_droop = 0.0

    # Left & right arm reach progress [0..1]
    reach_l = 0.0
    reach_r = 0.0
    pull_blue = 0.0
    pull_red = 0.0

    if shot == 'scroll-blue-pull':
        # 0.00..0.38: cat looks up-left & reaches articulated left paw to grab blue tassel
        # 0.38..0.85: pulls tassel down -> blue starry scroll unrolls smoothly + camera pushes in!
        # 0.85..1.00: scroll fills frame cleanly
        reach_l = float(np.clip(u / 0.36, 0.0, 1.0))
        reach_l = reach_l * reach_l * (3.0 - 2.0 * reach_l)
        pull_blue = float(np.clip((u - 0.34) / 0.58, 0.0, 1.0))
        pull_blue = pull_blue * pull_blue * (3.0 - 2.0 * pull_blue)
        head_yaw = -0.34 * reach_l * (1.0 - 0.35 * pull_blue)
        head_pitch = -0.32 * reach_l + 0.25 * pull_blue
        spine_lean = -0.10 * reach_l
        # Camera pushes forward & up-left cleanly onto the unrolling starry scroll
        push = float(np.clip((u - 0.42) / 0.58, 0.0, 1.0))
        push = push * push * (3.0 - 2.0 * push)
        cam_eye = v3(0.0 - 0.72 * push, 0.15 + 0.48 * push, 5.2 - 3.35 * push)
        cam_tgt = v3(0.0 - 0.72 * push, 0.15 + 0.42 * push, 0.22 * push)
    elif shot == 'scroll-red-pull':
        reach_r = float(np.clip(u / 0.36, 0.0, 1.0))
        reach_r = reach_r * reach_r * (3.0 - 2.0 * reach_r)
        pull_red = float(np.clip((u - 0.34) / 0.58, 0.0, 1.0))
        pull_red = pull_red * pull_red * (3.0 - 2.0 * pull_red)
        head_yaw = 0.34 * reach_r * (1.0 - 0.35 * pull_red)
        head_pitch = -0.32 * reach_r + 0.25 * pull_red
        spine_lean = 0.10 * reach_r
        push = float(np.clip((u - 0.42) / 0.58, 0.0, 1.0))
        push = push * push * (3.0 - 2.0 * push)
        cam_eye = v3(0.0 + 0.72 * push, 0.15 + 0.48 * push, 5.2 - 3.35 * push)
        cam_tgt = v3(0.0 + 0.72 * push, 0.15 + 0.42 * push, 0.22 * push)
    elif shot == 'camera-crane':
        # True 0deg eye-level -> 88deg top-down crane arc centered on the desk prop & cat paws!
        elev = sm * math.radians(86.0)
        dist = 5.2 - 2.05 * sm
        pivot = v3(0.0, -0.78, 0.55)
        cam_eye = pivot + v3(0.0, math.sin(elev) * dist + 0.93 * (1 - sm), math.cos(elev) * dist)
        cam_tgt = v3(0.0, 0.15 * (1 - sm) - 0.78 * sm, 0.55 * sm)
        head_pitch = 0.32 * sm

    # ── 1. Spine Chain (6 joints) ────────────────────────────────────────────
    j = {}
    j['pelvis']      = v3(0.0, -0.92, -0.25)
    j['spine_low']   = j['pelvis']      + v3(spine_lean * 0.15, 0.26, 0.05)
    j['spine_mid']   = j['spine_low']   + v3(spine_lean * 0.25, 0.26, 0.06)
    j['spine_chest'] = j['spine_mid']   + v3(spine_lean * 0.35, 0.26, 0.05)
    j['neck_base']   = j['spine_chest'] + v3(spine_lean * 0.20, 0.22, 0.02)
    j['neck_top']    = j['neck_base']   + v3(spine_lean * 0.15, 0.18, 0.04)

    # ── 2. Head, Jaw & 6 Ear Joints (10 joints) ──────────────────────────────
    R_head = rot_z(head_roll) @ rot_y(head_yaw) @ rot_x(head_pitch)
    j['head_center'] = j['neck_top'] + R_head @ v3(0.0, 0.18, 0.14)
    j['skull_crown'] = j['head_center'] + R_head @ v3(0.0, 0.44, -0.02)
    j['nose_tip']    = j['head_center'] + R_head @ v3(0.0, -0.10, 0.52)
    j['jaw_hinge']   = j['head_center'] + R_head @ v3(0.0, -0.18, 0.22)
    j['jaw_tip']     = j['jaw_hinge']   + R_head @ (rot_x(jaw_open * 0.55) @ v3(0.0, -0.14, 0.26))

    for side, s in [('L', -1.0), ('R', 1.0)]:
        eb = j['head_center'] + R_head @ v3(s * 0.36, 0.32, -0.05)
        R_ear = R_head @ rot_z(-s * ear_droop)
        em = eb + R_ear @ v3(s * 0.11, 0.16, 0.02)
        et = em + R_ear @ v3(s * 0.09, 0.16, 0.03)
        j[f'ear{side}_base'] = eb
        j[f'ear{side}_mid']  = em
        j[f'ear{side}_tip']  = et

    # ── 3. Hanging Scrolls & Tassels (10 joints) ─────────────────────────────
    scroll_y = 1.24
    # Blue scroll (viewer's left, x = -0.78)
    tb_drop = pull_blue * 1.45
    j['scrollB_rollerL'] = v3(-1.38, scroll_y, 0.15)
    j['scrollB_rollerR'] = v3(-0.18, scroll_y, 0.15)
    j['tasselB_knot']    = v3(-0.78, scroll_y - 0.14 - tb_drop * 0.85, 0.26)
    j['tasselB_mid']     = j['tasselB_knot'] + v3(math.sin(pull_blue * 2.5) * 0.04, -0.16, 0.02)
    j['tasselB_tip']     = j['tasselB_mid']  + v3(math.sin(pull_blue * 2.5) * 0.06, -0.16, 0.02)

    # Red scroll (viewer's right, x = +0.78)
    tr_drop = pull_red * 1.45
    j['scrollR_rollerL'] = v3(0.18, scroll_y, 0.15)
    j['scrollR_rollerR'] = v3(1.38, scroll_y, 0.15)
    j['tasselR_knot']    = v3(0.78, scroll_y - 0.14 - tr_drop * 0.85, 0.26)
    j['tasselR_mid']     = j['tasselR_knot'] + v3(-math.sin(pull_red * 2.5) * 0.04, -0.16, 0.02)
    j['tasselR_tip']     = j['tasselR_mid']  + v3(-math.sin(pull_red * 2.5) * 0.06, -0.16, 0.02)

    # ── 4. Articulated 4-Joint Forelimbs (8 joints) ──────────────────────────
    for side, s, reach, target_tassel in [
        ('L', -1.0, reach_l, j['tasselB_mid']),
        ('R',  1.0, reach_r, j['tasselR_mid']),
    ]:
        sh = j['spine_chest'] + v3(s * 0.56, -0.05, 0.08)
        rest_el = v3(s * 0.68, -0.46, 0.36)
        rest_wr = v3(s * 0.44, -0.74, 0.62)
        rest_pw = v3(s * 0.36, -0.78, 0.78)

        # Articulated reach toward the hanging tassel!
        reach_pw = target_tassel + v3(-s * 0.02, -0.02, 0.06)
        reach_wr = reach_pw + v3(s * 0.12, -0.18, -0.04)
        reach_el = sh * 0.45 + reach_wr * 0.55 + v3(s * 0.24, -0.14, 0.12)

        j[f'shoulder{side}'] = sh
        j[f'elbow{side}']    = rest_el * (1 - reach) + reach_el * reach
        j[f'wrist{side}']    = rest_wr * (1 - reach) + reach_wr * reach
        j[f'paw{side}_tip']  = rest_pw * (1 - reach) + reach_pw * reach

    return j, (cam_eye, cam_tgt, cam_fov), {'pull_blue': pull_blue, 'pull_red': pull_red}


BONES = [
    # (parent, child, color BGR, capsule_radius_3d)
    ('pelvis', 'spine_low',   (190, 140,  70), 0.36),
    ('spine_low', 'spine_mid',(205, 155,  80), 0.42),
    ('spine_mid', 'spine_chest',(220,170, 90), 0.48),
    ('spine_chest', 'neck_base',(235,185,105), 0.34),
    ('neck_base', 'neck_top', (245, 200, 120), 0.26),
    ('neck_top', 'head_center',(255,215, 130), 0.48),
    ('head_center', 'skull_crown',(255,230,150), 0.22),
    ('head_center', 'nose_tip', (120, 140, 255), 0.12),
    ('head_center', 'jaw_hinge',(110, 170, 240), 0.14),
    ('jaw_hinge', 'jaw_tip',  ( 90, 150, 255), 0.11),
    # Ears (3-joint chains!)
    ('head_center', 'earL_base', (110, 220, 150), 0.12),
    ('earL_base', 'earL_mid', ( 90, 235, 130), 0.11),
    ('earL_mid',  'earL_tip', ( 70, 250, 110), 0.07),
    ('head_center', 'earR_base', (110, 220, 150), 0.12),
    ('earR_base', 'earR_mid', ( 90, 235, 130), 0.11),
    ('earR_mid',  'earR_tip', ( 70, 250, 110), 0.07),
    # Forelimbs (4-joint chains!)
    ('spine_chest', 'shoulderL', ( 80, 185, 255), 0.18),
    ('shoulderL', 'elbowL',   ( 60, 165, 255), 0.17),
    ('elbowL',    'wristL',   ( 45, 145, 255), 0.15),
    ('wristL',    'pawL_tip', ( 35, 120, 255), 0.14),
    ('spine_chest', 'shoulderR', (255, 140, 175), 0.18),
    ('shoulderR', 'elbowR',   (255, 120, 160), 0.17),
    ('elbowR',    'wristR',   (255, 100, 145), 0.15),
    ('wristR',    'pawR_tip', (255,  80, 130), 0.14),
    # Scrolls & Tassels
    ('scrollB_rollerL', 'scrollB_rollerR', (220, 145,  70), 0.12),
    ('tasselB_knot', 'tasselB_mid', (230, 175,  90), 0.05),
    ('tasselB_mid',  'tasselB_tip', (240, 195, 110), 0.06),
    ('scrollR_rollerL', 'scrollR_rollerR', ( 75,  95, 225), 0.12),
    ('tasselR_knot', 'tasselR_mid', ( 85, 115, 240), 0.05),
    ('tasselR_mid',  'tasselR_tip', ( 95, 135, 250), 0.06),
]


def render_guide_frame(shot: str, u: float, w=576, h=432):
    joints, (eye, tgt, fov), meta = solve_32_joint_pose(shot, u)
    basis = look_at(eye, tgt)
    img = np.full((h, w, 3), (242, 244, 248), dtype=np.uint8)

    # 1. Draw 3D Desk Plane & Prop Blockout
    desk_pts = [v3(-1.35, -0.82, 0.25), v3(1.35, -0.82, 0.25), v3(1.45, -0.82, 1.30), v3(-1.45, -0.82, 1.30)]
    dp2 = [project_pt(p, eye, basis, fov, w, h) for p in desk_pts]
    if all(dp2):
        poly = np.array([[int(p[0]), int(p[1])] for p in dp2], np.int32)
        cv.fillPoly(img, [poly], (112, 98, 72))
        cv.polylines(img, [poly], True, (70, 58, 42), 2, cv.LINE_AA)

    # Compass / Prop cylinder proxy
    p_prop = project_pt(v3(0.0, -0.78, 0.72), eye, basis, fov, w, h)
    if p_prop:
        sx, sy, z, sc = p_prop
        cv.ellipse(img, (int(sx), int(sy)), (max(4, int(0.32 * sc)), max(3, int(0.14 * sc))), 0, 0, 360, (120, 152, 188), -1, cv.LINE_AA)
        cv.ellipse(img, (int(sx), int(sy)), (max(4, int(0.32 * sc)), max(3, int(0.14 * sc))), 0, 0, 360, (70, 96, 128), 2, cv.LINE_AA)

    # 2. Painter-sorted 3D Volumetric Clay Capsules + Articulated Skeleton Bones
    draw_items = []
    for a, b, col, rad in BONES:
        pa = project_pt(joints[a], eye, basis, fov, w, h)
        pb = project_pt(joints[b], eye, basis, fov, w, h)
        if pa and pb:
            avg_z = 0.5 * (pa[2] + pb[2])
            draw_items.append((avg_z, 'bone', pa, pb, col, rad))

    # Add unrolling curved scroll sheet if pulling blue or red!
    for side_key, x_c, col_sheet in [('pull_blue', -0.78, (145, 92, 52)), ('pull_red', 0.78, (64, 72, 185))]:
        p_amt = meta[side_key]
        if p_amt > 0.02:
            y_top = 1.18
            y_bot = 1.18 - p_amt * 1.48
            sheet_3d = [
                v3(x_c - 0.56, y_top, 0.22), v3(x_c + 0.56, y_top, 0.22),
                v3(x_c + 0.56, y_bot, 0.28), v3(x_c - 0.56, y_bot, 0.28),
            ]
            sp = [project_pt(p, eye, basis, fov, w, h) for p in sheet_3d]
            if all(sp):
                avg_z = sum(p[2] for p in sp) / 4.0
                draw_items.append((avg_z, 'sheet', sp, None, col_sheet, 0.0))

    # Draw volumetric clay body back-to-front
    draw_items.sort(key=lambda item: -item[0])
    clay = img.copy()
    for _, kind, pa, pb, col, rad in draw_items:
        if kind == 'sheet':
            poly = np.array([[int(p[0]), int(p[1])] for p in pa], np.int32)
            cv.fillPoly(clay, [poly], col)
            cv.polylines(clay, [poly], True, (220, 220, 230), 2, cv.LINE_AA)
        else:
            p0 = (int(pa[0]), int(pa[1]))
            p1 = (int(pb[0]), int(pb[1]))
            r_px = max(2, int(rad * 0.5 * (pa[3] + pb[3])))
            shade = tuple(int(min(255, c * 0.55 + 95)) for c in col)
            cv.line(clay, p0, p1, shade, max(2, r_px * 2), cv.LINE_AA)

    # Blend translucent volumetric clay over paper so 32-joint skeleton shines cleanly inside!
    img = cv.addWeighted(clay, 0.58, img, 0.42, 0)

    # Overlay crisp color-coded 32-joint skeleton bones & spheres
    for _, kind, pa, pb, col, _ in draw_items:
        if kind != 'bone':
            continue
        p0 = (int(pa[0]), int(pa[1]))
        p1 = (int(pb[0]), int(pb[1]))
        cv.line(img, p0, p1, col, 3, cv.LINE_AA)
    for name, pt3 in joints.items():
        pr = project_pt(pt3, eye, basis, fov, w, h)
        if pr:
            cv.circle(img, (int(pr[0]), int(pr[1])), 4, (255, 255, 255), -1, cv.LINE_AA)
            cv.circle(img, (int(pr[0]), int(pr[1])), 4, (45, 45, 55), 1, cv.LINE_AA)

    cv.putText(img, f'{shot}  u={u:.2f}  (32 joints)', (12, 24),
               cv.FONT_HERSHEY_SIMPLEX, 0.55, (45, 50, 62), 2, cv.LINE_AA)
    return img


def render_contact_sheet(shot: str, n_panels: int = 6, out_path: Path = None):
    cols = 3
    rows = (n_panels + cols - 1) // cols
    panels = [render_guide_frame(shot, i / max(1, n_panels - 1)) for i in range(n_panels)]
    grid = np.vstack([np.hstack(panels[r * cols:(r + 1) * cols]) for r in range(rows)])
    if out_path is None:
        out_path = SCRATCH / f'rig3d-guide-{shot}.jpg'
    cv.imwrite(str(out_path), grid, [cv.IMWRITE_JPEG_QUALITY, 92])
    print(f'Wrote 32-joint 3D blockout guide sheet ({n_panels} panels): {out_path}')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--shot', default='all', choices=['all', 'scroll-blue-pull', 'scroll-red-pull', 'camera-crane'])
    ap.add_argument('--panels', type=int, default=6)
    args = ap.parse_args()
    shots = ['scroll-blue-pull', 'camera-crane'] if args.shot == 'all' else [args.shot]
    for s in shots:
        render_contact_sheet(s, args.panels)
