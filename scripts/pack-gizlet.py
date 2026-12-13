#!/usr/bin/env python3
"""Assembles the Gizlet OS app folder (bin/, assets/, licenses/, manifest.json,
icon.png, CHECKSUMS) and zips it into a .gzl package compliant with Gizlet OS Runtime 1."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import zipfile

try:
    import tomllib  # type: ignore[import-not-found]
except ModuleNotFoundError:
    tomllib = None


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_gizlet_toml(text: str) -> dict:
    if tomllib is not None:
        return tomllib.loads(text)
    # Minimal fallback parser for gizlet.toml on Python 3.9/3.10
    data: dict = {"packages": []}
    cur_section = None
    cur_pkg = None
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line == "[[packages]]":
            cur_pkg = {}
            data["packages"].append(cur_pkg)
            cur_section = None
            continue
        if line.startswith("[["):
            cur_pkg = None
            cur_section = None
            continue
        if line.startswith("[") and line.endswith("]"):
            cur_pkg = None
            cur_section = line[1:-1].strip()
            data.setdefault(cur_section, {})
            continue
        if "=" not in line:
            continue
        k, v = [p.strip() for p in line.split("=", 1)]
        if v.startswith('"') and v.endswith('"'):
            val: object = json.loads(v)
        elif v.isdigit():
            val = int(v)
        else:
            continue
        if cur_pkg is not None:
            cur_pkg[k] = val
        elif cur_section is not None:
            data[cur_section][k] = val
        else:
            data[k] = val
    return data


ASSET_COPY_MAP: list[tuple[str, str]] = [
    # 2.5D Home Rig + Welcome Splash
    ("ui/media/rig/bg-paper-pure.jpg", "images/rig/bg-paper-pure.jpg"),
    ("scripts/AppIcon.png", "images/app-icon.png"),
    ("ui/media/rig/bg-paper.jpg", "images/rig/bg-paper.jpg"),
    ("ui/media/rig/table-front.png", "images/rig/table-front.png"),
    ("ui/media/rig/tassel-blue.png", "images/rig/tassel-blue.png"),
    ("ui/media/rig/tassel-red.png", "images/rig/tassel-red.png"),
    ("ui/media/rig/cat-torso.png", "images/rig/cat-torso.png"),
    ("ui/media/rig/cat-torso-both-open.png", "images/rig/cat-torso-both-open.png"),
    ("ui/media/rig/cat-paw-left-rest.png", "images/rig/cat-paw-left-rest.png"),
    ("ui/media/rig/cat-paw-left-raised.png", "images/rig/cat-paw-left-raised.png"),
    ("ui/media/rig/cat-ear-left.png", "images/rig/cat-ear-left.png"),
    ("ui/media/rig/cat-ear-right.png", "images/rig/cat-ear-right.png"),
    ("ui/media/rig/cat-head.png", "images/rig/cat-head.png"),
    ("ui/media/rig/expr-eyes.jpg", "images/rig/expr-eyes.jpg"),
    ("ui/media/rig/prop-compass.png", "images/rig/prop-compass.png"),
    ("ui/media/rig/prop-tarot.png", "images/rig/prop-tarot.png"),
    # Dual Scrolls (Blue Gregorian & Red Lunar Almanac)
    ("design/miaoli/assets/scroll-blue-plain.jpg", "images/scroll-blue-plain.jpg"),
    ("design/miaoli/assets/scroll-blue-constellations.jpg", "images/scroll-blue-constellations.jpg"),
    ("ui/media/paw-today-stamp.png", "images/paw-today-stamp.png"),
    ("design/miaoli/assets/scroll-red-plain.jpg", "images/scroll-red-plain.jpg"),
    ("design/miaoli/assets/scroll-red-pearblossom.jpg", "images/scroll-red-pearblossom.jpg"),
    # Chinese Divination Hub, Bazi Xuan Paper, Liuyao & Shengbei
    ("ui/media/mingpan/scene-divination-hub.jpg", "images/mingpan/scene-divination-hub.jpg"),
    ("ui/media/mingpan/hub-prop-bazi.png", "images/mingpan/hub-prop-bazi.png"),
    ("ui/media/mingpan/hub-prop-shell.png", "images/mingpan/hub-prop-shell.png"),
    ("ui/media/mingpan/xuan-paper-bazi.jpg", "images/mingpan/xuan-paper-bazi.jpg"),
    ("ui/media/mingpan/liuyao-desk.jpg", "images/mingpan/liuyao-desk.jpg"),
    ("ui/media/mingpan/prop-shell.png", "images/mingpan/prop-shell.png"),
    ("ui/media/mingpan/prop-coin.png", "images/mingpan/prop-coin.png"),
    ("ui/media/mingpan/prop-bei-red.png", "images/mingpan/prop-bei-red.png"),
    ("ui/media/mingpan/prop-bei-wood.png", "images/mingpan/prop-bei-wood.png"),
    # LUNA 78-Card Tarot Desk
    ("ui/media/tarot/tarot-desk-clean.jpg", "images/tarot/tarot-desk-clean.jpg"),
    ("ui/media/tarot/tarot-paws-top.png", "images/tarot/tarot-paws-top.png"),
    ("ui/media/tarot/tarot-card-back.png", "images/tarot/tarot-card-back.png"),
    ("ui/media/tarot/luna-deck-atlas.jpg", "images/tarot/luna-deck-atlas.jpg"),
    ("ui/media/tarot/tarot-prop-bell.png", "images/tarot/tarot-prop-bell.png"),
    ("ui/media/tarot/tarot-prop-hourglass.png", "images/tarot/tarot-prop-hourglass.png"),
    ("ui/media/tarot/tarot-prop-book.png", "images/tarot/tarot-prop-book.png"),
    ("ui/media/tarot/tarot-wand.png", "images/tarot/tarot-wand.png"),
    # English Display Font
    ("ui/fonts/grenze-gotisch.ttf", "fonts/grenze-gotisch.ttf"),
]


def maybe_resize_with_sips(path: Path, width: int, height: int) -> None:
    if shutil.which("sips") is None:
        return
    subprocess.run(
        ["sips", "-z", str(height), str(width), str(path)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--binary", required=True, help="Path to compiled aarch64 cat-calendar ELF")
    ap.add_argument("--font-zh", required=True, help="Path to Huiwen-mincho TTF (subset or full)")
    ap.add_argument("--lucky-cat", default="", help="Optional path to 6-frame lucky-cat-sheet.png")
    ap.add_argument("--anims-dir", default="", help="Optional directory containing pre-packed 48fps *.catanim clips")
    ap.add_argument("--target", default="aarch64-unknown-linux-gnu")
    ap.add_argument("--out-dir", required=True, help="Output directory for staging + .gzl")
    args = ap.parse_args()

    repo = Path(__file__).resolve().parent.parent
    spec = parse_gizlet_toml((repo / "gizlet.toml").read_text(encoding="utf-8"))
    (package,) = (item for item in spec["packages"] if item["target"] == args.target)

    manifest = {"schema": 1}
    for key in ("id", "name", "names", "version", "category", "description", "descriptions", "runtime", "color"):
        if key in spec:
            manifest[key] = spec[key]
    for key in ("target", "tier", "entry"):
        manifest[key] = package[key]
    manifest["icon"] = "icon.png"

    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    app_dir = out_dir / "stage"
    if app_dir.exists():
        shutil.rmtree(app_dir)
    app_dir.mkdir(parents=True)

    # 1. Binary with +x permissions
    entry_dest = app_dir / manifest["entry"]
    entry_dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(args.binary, entry_dest)
    entry_dest.chmod(
        entry_dest.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH | stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH
    )

    # 2. Assets
    assets_dir = app_dir / "assets"
    for src_rel, dst_rel in ASSET_COPY_MAP:
        src = repo / src_rel
        if not src.is_file():
            raise FileNotFoundError(f"Missing asset: {src}")
        dst = assets_dir / dst_rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)

    # Optimize giant 1800x2776 tarot atlas to 1200x1856 (exact 10x8 grid multiple -> 120x232 per card, ~8.8 MB VRAM)
    maybe_resize_with_sips(assets_dir / "images/tarot/luna-deck-atlas.jpg", 1200, 1856)
    # Resize 1024x1024 splash app-icon.png to crisp 384x384 (~1.4 MiB saved!)
    maybe_resize_with_sips(assets_dir / "images/app-icon.png", 384, 384)

    # Copy Huiwen-mincho TTF
    zh_dst = assets_dir / "fonts/huiwen-mincho.ttf"
    zh_dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(args.font_zh, zh_dst)

    # Copy or extract 6-frame waving Lucky Cat sprite sheet for Red Scroll
    lc_dst = assets_dir / "images/lucky-cat-sheet.png"
    if args.lucky_cat and Path(args.lucky_cat).is_file():
        shutil.copyfile(args.lucky_cat, lc_dst)
    elif shutil.which("ffmpeg") and (repo / "ui/media/lucky-cat-wave.mp4").is_file():
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-i", str(repo / "ui/media/lucky-cat-wave.mp4"),
                "-vf", "fps=4,scale=184:184:force_original_aspect_ratio=increase,crop=184:184,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*clip((1-hypot((X-92)/88,(Y-92)/88))/0.18,0,1)',tile=6x1",
                "-frames:v", "1",
                str(lc_dst),
            ],
            check=True,
        )

    # Copy 48fps HD Home prop-switch .catanim frame packs (full native 1152x864 parity with idle!)
    anims_dst = assets_dir / "anims"
    anims_dst.mkdir(parents=True, exist_ok=True)
    if args.anims_dir and Path(args.anims_dir).is_dir():
        for name in (
            "prop-divination-toss.catanim",
            "prop-divination-fetch.catanim",
            "prop-tarot-toss.catanim",
            "prop-tarot-fetch.catanim",
            "scroll-blue-catpull.catanim",
            "scroll-red-catpull.catanim",
        ):
            src_clip = Path(args.anims_dir) / name
            if src_clip.is_file():
                shutil.copyfile(src_clip, anims_dst / name)

    # 3. Icon (256x256 PNG for launcher shelf)
    icon_dst = app_dir / manifest["icon"]
    shutil.copyfile(repo / spec["icon"], icon_dst)
    maybe_resize_with_sips(icon_dst, 256, 256)

    # 4. Licenses
    lic_dir = app_dir / "licenses"
    lic_dir.mkdir(exist_ok=True)
    for src_rel, dst_name in [
        ("ui/fonts/huiwen-mincho-LICENSE.txt", "huiwen-mincho-CC0.txt"),
        ("ui/fonts/grenze-gotisch-OFL.txt", "grenze-gotisch-OFL.txt"),
    ]:
        src = repo / src_rel
        if src.is_file():
            shutil.copyfile(src, lic_dir / dst_name)
    (lic_dir / "gizlet-device-input-MIT.txt").write_bytes(
        b"gizlet-device-input - MIT License (https://github.com/gizlet/device-input)\n"
    )

    # 5. manifest.json
    (app_dir / "manifest.json").write_bytes(
        (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    )

    # 6. CHECKSUMS (LF line endings, SHA-256)
    checksum_path = app_dir / "CHECKSUMS"
    paths = sorted(p for p in app_dir.rglob("*") if p.is_file() and p != checksum_path)
    checksums = []
    for path in paths:
        digest = sha256_file(path)
        checksums.append(f"{digest}  {path.relative_to(app_dir).as_posix()}\n")
    checksum_path.write_bytes("".join(checksums).encode("utf-8"))

    # 7. Package .gzl (standard DEFLATE zip, allowZip64=False)
    output = out_dir / "{id}-{version}-{target}-{tier}.gzl".format(**manifest)
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED, allowZip64=False) as archive:
        for path in [*paths, checksum_path]:
            archive.write(path, path.relative_to(app_dir).as_posix())

    size_mb = output.stat().st_size / (1024 * 1024)
    print(f"Built {output} ({size_mb:.2f} MiB, {len(paths) + 1} files)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
