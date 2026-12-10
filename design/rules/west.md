# 西洋本命盘与塔罗：分镜证据卡

## 本命盘｜先确认地点，再解释盘面

**线上实测（仅用合成资料）。** 在 [Birth Chart Calculator](https://www.astrology.com.tr/birth-chart.asp) 选 UK，输入 `Greenwich`。候选里有同名不同坐标；只输入文字、不选候选就按 Calculate，收到 `Place error: Incorrect or incomplete place.`。选中 `51n27, 0e3`，输入 2000-01-01 12:00:00、保留默认 Placidus 后提交，收到 `Birth Chart is calculated.`，出现盘图、行星表和宫头表。行星表列太阳摩羯 10°22′08″、第十宫；月亮天蝎 13°19′26″、第七宫。宫头表列 ASC 白羊 24°20′55″、MC 摩羯 09°39′26″。

**可重跑的数值对照。** 将同一输入按当日伦敦时间换成 12:00 UT，东经 `+0.05°`、北纬 `+51.45°`。在 [Swiss Ephemeris 测试页](https://www.astro.com/swisseph/swetest.htm) 用 `-eswe -p01 -fPl -ut12:00 -house0.05,51.45,P`，日期 `1.1.2000`。[实际输出](https://www.astro.com/cgi/swetest.cgi?b=1.1.2000&n=1&s=1&p=01&e=-eswe&f=Pl&arg=-ut12%3A00+-house0.05%2C51.45%2CP)：版本 3.00.00，JD(UT) 2451545.0；日、月、ASC、MC 黄经依次为 `280.3689185° / 223.3237512° / 24.3487148° / 279.6572039°`。四项与网页表格相差均不到 1″；这是两个入口的数值对照，不假定底层星历独立。

| 分镜状态 | 建议规则与可见反馈 |
|---|---|
| 确认输入 | 选地点后回显地名、经纬度（东/北为正）、当地民用时、[IANA 时区](https://www.iana.org/time-zones)、当日偏移及换算后的 UTC；不用今天的偏移回推。夏令时回拨重名时刻让用户选偏移，跳时中不存在的时刻请更正。记录时区库与星历版本。 |
| 盘面可用 | 固定**热带、地心、日期黄道的视黄经**：春分点为 0°，每 30° 一星座，与天文星座边界无关。默认 Placidus；先以未取整黄经分星座、按相邻宫头的半开区间分宫（含起不含终、跨 0° 环算），最后才取整显示。点星体先出“度数／星座／宫位”，另一步才开象征解读。 |
| 生时未知 | 不以正午冒充出生时刻；隐藏 ASC、MC、宫位及依赖它们的解读。按当地民用日的实际 UTC 区间检查星体越界，若跨星座就并列候选，不报单一度数。例：[伦敦 2000-01-02 至次日零时](https://www.astro.com/cgi/swetest.cgi?b=2.1.2000&n=2&s=1&p=1&e=-eswe&f=Pl&arg=-ut00%3A00)，月亮从 229.3172° 到 241.2219°，当日既可能天蝎也可能射手。 |
| 高纬失败 | [只改为北纬 75° 再算](https://www.astro.com/cgi/swetest.cgi?b=1.1.2000&n=1&s=1&p=01&e=-eswe&f=Pl&arg=-ut12%3A00+-house0.05%2C75%2CP)：日月不变，却提示 `House method Placidus failed, Porphyry calculated instead`，之后仍有十二个数。按[接口文档](https://www.astro.com/swisseph/swephprg.htm)查错误状态，不能看见数组就标 Placidus。保留星体，默认隐藏失败宫位；用户明确选用 **Porphyry** 后才展示并标注实际宫制。 |

## 塔罗｜抽到什么，与如何解读分开

**线上实测。** 打开 [Random Tarot Card](https://www.randomtarotcard.com/)，无需输入问题；点牌背后页面直接跳转到[女皇](https://randomtarotcard.com/TheEmpress.html)，显示关于善意与界限的文字。[实际点击脚本](https://www.randomtarotcard.com/Randomizer.js)从 22 个大牌链接中随机选一个；没有移除已选项、没有朝向位。它证明的是“一点即揭示”，不是 78 张无放回抽牌体验。

**分镜采用的规则（非上述网站机制）。** 选 Rider–Waite–Smith 78 张；[韦特原书与史密斯插图说明](https://www.globalgreyebooks.com/online-ebooks/arthur-edward-waite_pictorial-key-to-the-tarot_complete-text.html)。牌阵固定为「现况／阻力／下一步」。开始前选是否含逆位；默认全正位，开启后每张独立公平取一位。均匀 Fisher–Yates 洗牌，一次锁定牌序与朝向；每点一个牌位揭一张、不放回，计数 78→77→76→75。返回查看不重抽，只有显式“重新洗牌”才另起一局。

**固定验收例（不是随机算法）。** 牌号 0–21 为愚者至世界（力量 8、正义 11），随后按权杖、圣杯、宝剑、星币，各按 A、2–10、侍从、骑士、王后、国王。测试牌序第 `i` 张为 `(17+19i) mod 78`，`i=0…77`，共 78 个不同牌号；前三张朝向预置正／逆／正。依次点击必得 **17 星星正位 → 36 圣杯 A 逆位 → 55 宝剑六正位**。前者是可复核的牌面结果；例如把第二张写作“什么情绪还没有表达？”是创作提示，不是随机数算出的事实，也不作事件预测。
