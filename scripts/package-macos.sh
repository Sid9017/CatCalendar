#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export MACOSX_DEPLOYMENT_TARGET=12.0
cargo build --locked --release --target-dir target
arch=$(uname -m)
app=dist/CatCalendar.app
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/Licenses"
install -m 755 target/release/cat-calendar-preview "$app/Contents/MacOS/CatCalendar"
cp scripts/Info.plist "$app/Contents/Info.plist"
cp ui/fonts/*-OFL.txt ui/fonts/*-LICENSE.txt ui/vendor/lunar-LICENSE.txt "$app/Contents/Resources/Licenses/"
if [ -f scripts/AppIcon.png ]; then
  iconset="dist/AppIcon.iconset"
  rm -rf "$iconset"
  mkdir -p "$iconset"
  for sz in 16 32 128 256 512; do
    sips -z "$sz" "$sz" scripts/AppIcon.png --out "$iconset/icon_${sz}x${sz}.png" >/dev/null
    sz2=$((sz * 2))
    sips -z "$sz2" "$sz2" scripts/AppIcon.png --out "$iconset/icon_${sz}x${sz}@2x.png" >/dev/null
  done
  iconutil -c icns "$iconset" -o "$app/Contents/Resources/AppIcon.icns"
  rm -rf "$iconset"
fi
codesign --force --sign - "$app"
ditto -c -k --keepParent "$app" "dist/CatCalendar-macOS-$arch.zip"
