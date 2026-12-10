# 喵历（Cat Calendar）· macOS 预览版

解压 `CatCalendar-macOS-arm64.zip`，双击 `CatCalendar.app`。此包用于 Apple Silicon Mac。Rust 负责窗口和应用生命周期，系统 WebKit 显示 640×480 的水墨界面。历法、字库和动画都在本机运行。

打开后先到猫先生桌前。A、回车或点击入座；在老黄历按 B 回到猫先生，回桌后可见原版舔爪。两个待机片段在不同次入座前独立循环，不在画面上硬切。启用系统「减少动态效果」时保留静态画面。

在老黄历左右选择术数，上下翻日。摇杆与十字键均可选择，手柄右侧 A 键确认，下方 B 键返回，在首页按 B 退出应用。Mac 键盘用方向键、A / 回车和 B / Esc。

八字输入左右选栏、上下改值，确认后起盘。六爻每次确认掷钱一次，成卦后再次确认可重摇。梅花左右切换时辰。奇门左右选宫、上下换时辰。

## 从源码运行

在 macOS 安装 Rust 和 Xcode Command Line Tools 后执行 `cargo run --locked --release`。执行 `./scripts/package-macos.sh` 可为当前 Mac 架构生成 `dist/CatCalendar.app` 和压缩包。

`ui/` 包含界面、历法和排盘逻辑。`lunar-javascript` 1.7.8 的许可证在 `ui/vendor/`；`ui/fonts/` 包含龙藏手书、霞鹜文楷、用于阿拉伯数字的 Courier Prime 以及各字体的许可证。本版用于预览界面和传统排盘规则，五行占比使用原型的藏干权重估算。

## 继续修改设计

从[设计交接索引](design/README.md)进入：原画、分镜、六种玩法的核对依据、动画制作脚本和复核方法都随仓库保存。
