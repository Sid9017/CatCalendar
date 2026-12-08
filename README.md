# 易 · macOS 预览版

解压 `Yi-macOS-arm64.zip`，双击 `Yi.app`。此包用于 Apple Silicon Mac。Rust 负责窗口和应用生命周期，系统 WebKit 显示 640×480 的水墨界面。历法、字库和动画都在本机运行。

首页左右选择术数，上下翻日。摇杆与十字键均可选择，手柄右侧 A 键确认，下方 B 键返回，在首页按 B 退出应用。Mac 键盘用方向键、A / 回车和 B / Esc。

八字输入左右选栏、上下改值，确认后起盘。六爻每次确认掷钱一次，成卦后再次确认可重摇。梅花左右切换时辰。奇门左右选宫、上下换时辰。

## 从源码运行

在 macOS 安装 Rust 和 Xcode Command Line Tools 后执行 `cargo run --locked --release`。执行 `./scripts/package-macos.sh` 可为当前 Mac 架构生成 `dist/Yi.app` 和压缩包。

`ui/` 包含界面、历法和排盘逻辑。`lunar-javascript` 1.7.8 的许可证在 `ui/vendor/`；`ui/fonts/` 包含龙藏手书、霞鹜文楷、用于阿拉伯数字的 Courier Prime 以及各字体的许可证。本版用于预览界面和传统排盘规则，五行占比使用原型的藏干权重估算。
