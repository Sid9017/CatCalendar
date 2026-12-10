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
cp ui/fonts/*-OFL.txt ui/vendor/lunar-LICENSE.txt "$app/Contents/Resources/Licenses/"
codesign --force --sign - "$app"
ditto -c -k --keepParent "$app" "dist/CatCalendar-macOS-$arch.zip"
