//! Plain-language (白話釋義) explanations for every single cell across all 3 Bazi folds.
//! Translates classical Ten Gods, Stems, Branches, 12 Life Stages, Nayin & Five Elements
//! into warm, readable, immediately understandable everyday Chinese.

use crate::lunar::{BaziChart, BRANCHES, STEMS, STEM_EL};
use std::collections::BTreeSet;

pub struct BaziPopupInfo {
    pub title: String,
    pub subtitle: String,
    pub role: String,
    pub meaning: String,
    pub advice: String,
}

const STEM_PLAIN: [&str; 10] = [
    "甲木如參天大樹：性格正直有主見，做事講原則、敢扛責任，適合開拓領頭。",
    "乙木如藤蔓花草：靈活善變通，待人溫和有韌性，懂得順勢借力、細水長流。",
    "丙火如正午驕陽：熱情直爽有感染力，樂於照亮他人，行動果斷但忌一時衝動。",
    "丁火如案前明燈：細膩敏銳、外柔內熱，擅長專注深耕與洞察人心細節。",
    "戊土如厚重高山：沉穩可靠重承諾，抗壓能力強，給人極強的踏實與安全感。",
    "己土如沃野田園：包容務實有耐心，善於梳理瑣事、默默積累並成就他人。",
    "庚金如剛勁刀劍：果敢俐落講義氣，不拖泥帶水，在關鍵抉擇時極具決斷力。",
    "辛金如溫潤珠玉：講究美感與分寸，內心清高自律，越經打磨越顯獨特光彩。",
    "壬水如奔騰江海：思維開闊有遠見，適應力與包容度極強，善於在變化中尋機。",
    "癸水如潤物細雨：溫柔靈動富同理心，直覺敏銳、善察微末，能以柔克剛。",
];

const TEN_GOD_PLAIN: [(&str, &str, &str); 11] = [
    ("日元本命", "代表「你自己」的核心性格與天賦底色，整張命盤的喜忌與運勢都圍繞此格展開。", "順應自身五行特質發揮長處，不勉強走違背本心的路，便最易事半功倍。"),
    ("比肩", "代表「獨立自主與平輩同道」：主見強、肯靠自己打拚，重公平也重朋友情誼。", "凡事適合親力親為或找志同道合者平等合作，注意多聽取旁人建議。"),
    ("劫財", "代表「衝勁、人脈與競爭意識」：膽子大、行動快、交際廣，敢於在變動中搶佔先機。", "適合開拓市場與資源整合，財務上宜做好規劃，避免人情開銷或盲目跟風。"),
    ("食神", "代表「才華表達、好口福與溫和創造力」：心態從容，重生活品質，擅長把靈感化為作品。", "多投入創作、分享或專業技藝打磨，保持好心情就是最好的招財聚福之道。"),
    ("傷官", "代表「銳氣、突破與非凡創意」：思維跳脫不拘一格，口才與表現欲強，討厭墨守成規。", "把鋒芒用在創新與專業突破上最出彩，與長輩或上司溝通時宜多留三分緩衝。"),
    ("正財", "代表「腳踏實地的穩定財富與務實態度」：重信用、善理財，靠專業與積累穩步增值。", "守好主業與長期儲蓄，一步一腳印積累信用與資產，越穩健越能聚大財。"),
    ("偏財", "代表「機遇之財、商業嗅覺與大方格局」：眼光靈活、人緣好，善於抓住跨界與副業機會。", "留意資訊差與合作紅利，但見好就收、控制風險，切忌孤注一擲。"),
    ("正官", "代表「規矩、名聲與穩步晉升」：自律負責、重視體面與秩序，容易獲得組織與長輩信任。", "適合在清晰規則與體系內深耕，口碑與履歷是你最值錢的護城河。"),
    ("七殺", "代表「魄力、壓力與破局擔當」：抗壓與執行力極強，越是在難題與危機面前越能顯出本事。", "把外界壓力轉化為目標動力，勞逸結合、先謀後動，便能化險為夷、反超對手。"),
    ("正印", "代表「貴人庇護、學習力與內心安定」：重仁厚、善讀書思考，關鍵時刻常有長輩或體制相助。", "多讀書進修、多向有經驗的前輩請益，沉心積澱能為你帶來長遠福氣。"),
    ("偏印", "代表「獨特靈感、直覺與冷門專長」：思考深邃、領悟力極快，對玄學、藝術或小眾技術很有天分。", "發揮獨立鑽研的優勢，同時保持與外界的溫暖連結，避免過度內耗與多慮。"),
];

const STAGE_PLAIN: [(&str, &str); 12] = [
    ("長生", "如草木初萌：代表新起點、生機漸旺，適合開啟新計劃、學新本領，逐步累積。"),
    ("沐浴", "如花開初綻：代表桃花人緣、靈感與變化，魅力提升但心性易浮動，宜守住定力。"),
    ("冠帶", "如青年加冠：代表成長亮相、名聲漸起，開始獨當一面，適合積極爭取表現機會。"),
    ("臨官", "如走馬上任：代表事業成形、權責落實，靠實力穩步上升，是收穫與建功的好階段。"),
    ("帝旺", "如日中天：代表能量最飽滿的巔峰期，氣場強、機會多，宜把握主升浪同時保持謙遜。"),
    ("衰",   "如盛極轉柔：代表外在節奏放緩、轉向成熟穩健，適合守成優化，而非盲目擴張。"),
    ("病",   "如思慮偏多：代表容易疲倦或想得多，適合精簡雜務、多顧身心健康，專注一件核心事。"),
    ("死",   "如靜水深流：代表舊階段收尾、外緣暫歇，適合向內深思、讀書研究或做長期規劃。"),
    ("墓",   "如入庫收藏：代表資源沉澱與低調蓄能，適合存錢、整理經驗、穩紮穩打等待出庫。"),
    ("絕",   "如冬盡春前：代表舊路走到盡頭、迎來徹底換道契機，放下包袱反而能輕裝新生。"),
    ("胎",   "如種子孕育：代表新想法與新緣分正在暗中成形，先觀察籌備，不必急於求成。"),
    ("養",   "如細心滋養：代表休養生息、積蓄底氣的溫和期，人緣漸暖，為下一波起步打好底子。"),
];

const EXTRA_CORPUS: &str = concat!(
    "這格看什麼白話釋義行事建議晚年運勢子女緣分內心歸宿臨事收尾長遠眼光核心性格底色婚姻伴侶安全感青年事業父母手足主戰場原生家庭童年根基長輩助力第一印象",
    "十年大氣候人生主旋律順風順水沉澱蓄力一整年具體事件機遇趨勢落到現實關鍵一年宮位能量交運節點環境心境轉折傳統干支月相曆法節氣深淺神煞立春太陽黃經定盤",
    "五行最旺較弱平時宜多保持平衡木火土金水氣場行動變通熱情表達踏實執行條理溝通情緒滋養關閉切格詳解",
    "日主年柱月柱日柱時柱大運流年十二宮中宮本命納音藏干主星階段運程年齡歲起交互方向鍵切換左右",
    "踏入往後翻到逐段查看每逢換前一年跑道而非單看正月初一高能量發力窗口低調積蓄期流轉三折合參全面主氣走勢象意星曜歲運鄰你是底層氣質此柱見帶出股隨時回到微調長推搖桿還能用滾輪自動換算若跨當日出生年月會依精確並非合參釋義綜著"
);

pub fn collect_explain_chars(set: &mut BTreeSet<i32>) {
    let mut add = |s: &str| {
        for ch in s.chars() {
            set.insert(ch as i32);
        }
    };
    for s in STEM_PLAIN {
        add(s);
    }
    for (a, b, c) in TEN_GOD_PLAIN {
        add(a);
        add(b);
        add(c);
    }
    for (a, b) in STAGE_PLAIN {
        add(a);
        add(b);
    }
    add(EXTRA_CORPUS);
    // Include all dynamic phrasing used in explain_bazi_cell
    add("管「晚年運勢、子女緣分與內心歸宿」，也反映做事收尾與長遠格局。");
    add("整個八字的核心！天干代表「你自己」的本命性格，地支看婚姻伴侶與內心安全感。");
    add("管「青年事業、父母手足與人生主戰場」，決定你最容易站穩腳跟的環境與方向。");
    add("管「原生家庭、童年根基與長輩助力」，也代表外人對你的第一印象與早年環境。");
    add("說明你從幾歲起正式踏入第一步十年大運；每逢交運前後，環境、心態與跑道常有明顯轉折。");
    add("以傳統陰陽合曆記錄出生月相與時辰，對應年柱祖蔭與十二時辰氣機起伏。");
    add("八字以太陽黃經二十四節氣為準（立春換年、十二節換月），此欄即為精準排盤的曆法基準。");
    add("大運管「這十年的大氣候與人生主旋律」，決定這段時期更適合乘勢衝刺，還是低調沉澱。");
    add("流年管「這一整年的具體事件與落地機會」，是大運趨勢真正顯化在生活裡的關鍵一年。");
    add("十二宮呈現人生不同階段與氣場落點，結合宮位星曜與十二長生階段，可看該運程的強弱節奏。");
    add("中宮匯總本命年柱與全局五行分佈，用來一眼看清你天生最強的氣場，以及平時最需補足的平衡點。");
    add("此階段運勢較順，適合把握眼前契機、積極推進重點計劃，把想法真正落地。");
    add("此階段重在穩健與協調，宜先穩住基本盤、少做情緒化決定，多聽取良師益友意見。");
    add("此階段易見變動與磨練，遇事放慢節奏、留出備案，反而能避開坑窪並收穫成長。");
    add("五行以「」最旺，較弱。順勢發揮強項，同時在作息與心態上補足弱項，運勢會更平和順暢。");
    add("五行分佈相當均衡，遇事適應力強、不易走極端，保持穩健節奏即可長久向上。");
}

fn ten_god_lookup(god: &str) -> (&'static str, &'static str) {
    for &(k, desc, adv) in &TEN_GOD_PLAIN {
        if k == god || (god.len() >= 3 && k.starts_with(god)) {
            return (desc, adv);
        }
    }
    // Map 1-char abbreviations used in LuckCol (比/劫/食/傷/才/財/殺/官/卩/印)
    let full = match god {
        "比" => "比肩",
        "劫" => "劫財",
        "食" => "食神",
        "傷" => "傷官",
        "才" => "偏財",
        "財" => "正財",
        "殺" => "七殺",
        "官" => "正官",
        "卩" => "偏印",
        "印" => "正印",
        _ => "日元本命",
    };
    for &(k, desc, adv) in &TEN_GOD_PLAIN {
        if k == full {
            return (desc, adv);
        }
    }
    (TEN_GOD_PLAIN[0].1, TEN_GOD_PLAIN[0].2)
}

fn stage_lookup(stage: &str) -> &'static str {
    for &(k, desc) in &STAGE_PLAIN {
        if k == stage {
            return desc;
        }
    }
    "代表該階段的氣場起伏與運程節奏，順勢調節步調即可。"
}

fn luck_advice(top_note: &str, bot_note: &str) -> &'static str {
    let combo = format!("{top_note}{bot_note}");
    if combo.contains("沖") || combo.contains("剋") || combo.contains("刑") || combo.contains("伏吟") {
        "此階段易見變動與磨練，遇事放慢節奏、留出備案，反而能避開坑窪並收穫成長。"
    } else if combo.contains("順") || combo.contains("吉") || combo.contains("利") || combo.contains("合財") || combo.contains("護身") {
        "此階段運勢較順，適合把握眼前契機、積極推進重點計劃，把想法真正落地。"
    } else {
        "此階段重在穩健與協調，宜先穩住基本盤、少做情緒化決定，多聽取良師益友意見。"
    }
}

fn wuxing_summary(d: &BaziChart) -> String {
    let mut cnt = [0usize; 5]; // 木火土金水
    for p in &d.pillars {
        cnt[p.s / 2] += 1;
        let b_el = match p.b {
            2 | 3 => 0,
            5 | 6 => 1,
            1 | 4 | 7 | 10 => 2,
            8 | 9 => 3,
            _ => 4,
        };
        cnt[b_el] += 1;
    }
    let names = ["木", "火", "土", "金", "水"];
    let max_i = (0..5).max_by_key(|&i| cnt[i]).unwrap_or(0);
    let min_i = (0..5).min_by_key(|&i| cnt[i]).unwrap_or(0);
    if cnt[max_i] <= cnt[min_i] + 1 {
        "五行分佈相當均衡，遇事適應力強、不易走極端，保持穩健節奏即可長久向上。".to_string()
    } else {
        format!(
            "五行以「{}」最旺，「{}」較弱。順勢發揮強項，同時在作息與心態上補足弱項，運勢會更平和順暢。",
            names[max_i], names[min_i]
        )
    }
}

pub fn explain_bazi_cell(d: &BaziChart, fold: usize, spread: usize, idx: usize) -> BaziPopupInfo {
    match fold {
        0 => match idx {
            0..=3 => {
                let p = &d.pillars[idx];
                let role = match idx {
                    0 => "管「晚年運勢、子女緣分與內心歸宿」，也反映做事收尾與長遠格局。",
                    1 => "整個八字的核心！天干代表「你自己」的本命性格，地支看婚姻伴侶與內心安全感。",
                    2 => "管「青年事業、父母手足與人生主戰場」，決定你最容易站穩腳跟的環境與方向。",
                    _ => "管「原生家庭、童年根基與長輩助力」，也代表外人對你的第一印象與早年環境。",
                };
                let (god_desc, adv) = ten_god_lookup(p.god_full);
                let stem_desc = STEM_PLAIN[p.s % 10];
                let meaning = if idx == 1 {
                    format!("你是「{}{}」日主：{} 納音「{}」，為命局底層氣質。", STEMS[p.s], STEM_EL[p.s], stem_desc, p.nayin)
                } else {
                    format!("此柱見「{}」：{} 天干{}（{}）帶出這股氣質，納音為「{}」。", p.god_full, god_desc, STEMS[p.s], STEM_EL[p.s], p.nayin)
                };
                BaziPopupInfo {
                    title: format!("{} · {}{}", p.key, STEMS[p.s], BRANCHES[p.b]),
                    subtitle: format!("{} · 納音{}", p.god_full, p.nayin),
                    role: role.to_string(),
                    meaning,
                    advice: adv.to_string(),
                }
            }
            4 => BaziPopupInfo {
                title: "起運交脫".to_string(),
                subtitle: d.jiao_line.clone(),
                role: "說明你從幾歲起正式踏入第一步十年大運；每逢交運前後，環境、心態與跑道常有明顯轉折。".to_string(),
                meaning: format!("{}（{}）。往後每十年換一次大運，可按 L1/R1 翻到「大運流年」逐段查看。", d.jiao_line, d.gender),
                advice: "每逢換大運前一年，宜多觀察、少衝動，順著新趨勢調整生活與事業重心。".to_string(),
            },
            5 => BaziPopupInfo {
                title: "農曆生辰".to_string(),
                subtitle: d.lunar_line.clone(),
                role: "以傳統陰陽合曆記錄出生月相與時辰，對應年柱祖蔭與十二時辰氣機起伏。".to_string(),
                meaning: format!("{}（{}）。{}", d.lunar_line, d.gender, wuxing_summary(d)),
                advice: "可隨時按 B 回到撥輪微調生辰，長推搖桿還能用公曆滾輪自動換算農曆。".to_string(),
            },
            _ => BaziPopupInfo {
                title: "陽曆生辰".to_string(),
                subtitle: d.solar_line.clone(),
                role: "八字以太陽黃經二十四節氣為準（立春換年、十二節換月），此欄即為精準排盤的曆法基準。".to_string(),
                meaning: format!("{}（{}）。全局五行：{}。{}", d.solar_line, d.gender, d.wuxing_str, wuxing_summary(d)),
                advice: "若跨立春或節氣當日出生，年月柱會依節氣精確切換，並非單看農曆正月初一。".to_string(),
            },
        },
        1 => {
            let slice_start = if spread == 0 { 5 } else { 0 };
            let is_dayun = idx < 5;
            let c = if is_dayun {
                &d.dayun[slice_start + idx]
            } else {
                &d.liunian[slice_start + idx - 5]
            };
            let (god_desc, _) = ten_god_lookup(c.god);
            let kind = if is_dayun { "十年大運" } else { "流年歲運" };
            let role = if is_dayun {
                "大運管「這十年的大氣候與人生主旋律」，決定這段時期更適合乘勢衝刺，還是低調沉澱。"
            } else {
                "流年管「這一整年的具體事件與落地機會」，是大運趨勢真正顯化在生活裡的關鍵一年。"
            };
            BaziPopupInfo {
                title: format!("{kind} · {}{}（{}）", STEMS[c.s], BRANCHES[c.b], c.age_label),
                subtitle: format!("主氣「{}」 · {} · {}", c.god, c.top_note, c.bot_note),
                role: role.to_string(),
                meaning: format!("{} 天干「{}」帶動「{}」，地支走勢「{}」。", god_desc, STEMS[c.s], c.top_note, c.bot_note),
                advice: luck_advice(c.top_note, c.bot_note).to_string(),
            }
        }
        _ => {
            if idx < 12 {
                let p = &d.palaces[idx];
                let st_plain = stage_lookup(p.stage);
                BaziPopupInfo {
                    title: format!("{}宮 · {}（{}）", p.gz, p.stage, p.age_label),
                    subtitle: format!("星曜：{}", p.stars.join("、")),
                    role: "十二宮呈現人生不同階段與氣場落點，結合宮位星曜與十二長生階段，可看該運程的強弱節奏。".to_string(),
                    meaning: format!("「{}」階段：{} 綜合象意：{}。", p.stage, st_plain, p.desc),
                    advice: "把高能量宮位當作發力窗口，把低調沉澱宮位當作學習積蓄期，最能順勢而為。".to_string(),
                }
            } else {
                BaziPopupInfo {
                    title: format!("中宮本命 · {}", d.natal_year_gz),
                    subtitle: format!("{} · {}", d.gender, d.wuxing_str),
                    role: "中宮匯總本命年柱與全局五行分佈，用來一眼看清你天生最強的氣場，以及平時最需補足的平衡點。".to_string(),
                    meaning: format!("{}（日元{}{}）：{}", d.natal_year_gz, STEMS[d.pillars[1].s], STEM_EL[d.pillars[1].s], wuxing_summary(d)),
                    advice: "四柱看天生底色，大運看十年起伏，十二宮看氣場流轉，三折合參最為全面。".to_string(),
                }
            }
        }
    }
}
