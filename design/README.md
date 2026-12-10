# 喵历（Cat Calendar）设计交接

**先看当前首页与「喵历」整体方案。** [舒缓待机、打盹、哈欠](../ui/media/cat-idle.mp4) 与[已认可的舔爪样片](../ui/media/cat-lick.mp4)就是预览应用离线播放的文件；[喵历 R36S 整体玩法与全场景交互原型](miaoli/preview.html)汇总了顶部双卷轴（L2 星空羊皮纸公历 / R2 红纸梨花老黄历）、L1/R1 扔道具换装与正面→俯视桌面镜头转场的完整设计稿。白底、长毛橘猫、细金属圆框、短粗白爪和青布桌不随玩法重画。额顶没有发髻、毛团或额外装饰。

| 想改什么 | 从哪里开始 |
| --- | --- |
| 「喵历」整体玩法、双卷轴与俯视桌面 | [喵历 R36S 交互原型与场景画廊](miaoli/preview.html)、[全套场景图与卷轴动画](miaoli/assets/)、[猫拉卷轴渲染脚本](../scripts/cat-art/render_scrolls.py)。 |
| L1/R1 道具切换（命盘 / 水晶球 / 塔罗） | [24 格/套道具渲染脚本](../scripts/cat-art/render_props.py)，源文件 `scripts/cat-art/poses/prop-{compass,orb,tarot}-{toss,fetch}-sheet.jpg`。 |
| 猫的形象、姿势和用色 | [六姿势基准图](studies/sheet-poses.jpg)、[舔爪原画](../scripts/cat-art/poses/lick-sheet.jpg)、[打盹 12 格](../scripts/cat-art/poses/doze-sheet.jpg)、[哈欠 12 格](../scripts/cat-art/poses/yawn-sheet.jpg)。 |
| 首页动作的节奏、眨眼、打盹和哈欠 | [生成脚本](../scripts/cat-art/render.py)。已移除歪头动作与分体眼皮/口鼻贴片，全部使用整体绘制的 12 格序列并经平滑双向 DIS 光流连续插帧（25.83s 舒缓循环）。 |
| 六种玩法的镜头顺序、器物、按键及返回 | [可直接打开的离线分镜](storyboard/猫先生分镜样片.html)、[五板可编辑 SVG](storyboard/export)、[生成器与 HTML 源稿](storyboard/src)。**这些是交互草案，不是当前人物定稿，也不是六种算法均已实现。** |
| 幡、铃铛、水晶球怎样辨认与换位 | [持物与换物的色稿](studies/sheet-C.png)：中式四法共用幡，星盘用铃，塔罗用球。换物由毛爪完成；桌角道具不替代桌心的操作器物。 |
| 排盘的输入、可复算样例和例外 | [中式四盘](rules/east.md)、[星盘与塔罗](rules/west.md)。核对的是传统排盘规则和交互，不是预测效力。 |
| 最早的水墨老黄历和四个已实现的入口 | [设计说明与交互原型](ink-preview/brief.html)、[屏幕总览](ink-preview/Yi-新版全界面.png)、[墨蚀转场](ink-preview/Yi-墨蚀转场.gif)。原型中提及的目标平台与依赖属当时规划；实际运行方式以仓库 README 为准。 |

## 重出待机片段

在仓库根运行。需要 Python、NumPy、OpenCV、FFmpeg；这些只用于制作，不是应用的运行时依赖。`render.py` 的 `SEGMENTS` 列出各段长度，以 48 帧/秒计。舒缓待机循环共 1240 帧，约 25.8 秒；舔爪独立成片，没有重新编码。道具切换与卷轴拉下动效分别由 `render_props.py` 与 `render_scrolls.py` 生成。

```sh
python3 scripts/cat-art/render.py ui/media/cat-idle.mp4
python3 scripts/cat-art/check.py ui/media/cat-idle.mp4
python3 scripts/cat-art/render_props.py ui/media
python3 scripts/cat-art/render_scrolls.py design/miaoli/assets
ffmpeg -y -i ui/media/cat-idle.mp4 -frames:v 1 -q:v 2 ui/media/cat-idle.jpg
```

复查时不能只看起止姿势。检查脚本解码每一帧，比对同一刚体运动下的耳尖、头顶、左右镜框，并比较相邻帧及循环接缝。这套检查不评价表情是否自然，还要用原尺寸看眼皮和口鼻的开合。详见[复核定帧](review)。曾试过直接在大角度头部姿势之间做全图光流或网格变形，造成耳朵被拖入镜片；不要把那版作为母片。48 fps 是编码规格，R36S 仍需真机测持续帧率和丢帧。

## 分镜与历史稿

在 `design/storyboard` 下运行 `python3 src/draw.py` 会更新五张 SVG；`python3 -I src/animatic.py "$PWD/src" src/animatic.html 猫先生分镜样片.html` 重新导出单文件样片。`draw-watercolor.py` 保留的是更早的彩色画法。

`studies/` 记录水粉六物桌、握物接戏、首页造型 A/B、细笔 C/D、工笔 E/F 和毛发特写；这些是创作过程，并非每张都是定稿。首页图与动作画格为生成插画。未收录用户提供的外部画师参考原图、重复导出的逐帧缓存、浏览器配置或构建产物。

`studies/非定稿/` 中的四组状态试画只留作对照，桌布或角色并不一致，尤其不能采用哈欠图上的头顶发髻。最终哈欠仅使用了独立裁出的正面口鼻素材。
