// 凡人修仙傳 · 核心型別

// 「無」屬性:少數仙法(如元磁神光)本身無五行歸屬,不參與五行相剋,亦不計入 ELEMENTS(該陣列供
// 異星盤集滿/蠻荒異界解鎖等明確以五行為基準的邏輯使用,見 ELEMENTS_WITH_NONE 供仙法分類 UI 專用)。
// 「煞」屬性(3.19 版新增):唯灰仙界怪物/符寶專屬,天生不進 COUNTERS 表,跟「無」一樣不參與五行
// 相剋(elementMult 找不到對應項就回傳中性 1 倍,不需要另外改判定邏輯)。
export type Element = "金" | "木" | "水" | "火" | "土" | "無" | "煞";
export const ELEMENTS: Element[] = ["金", "木", "水", "火", "土"];
export const ELEMENTS_WITH_NONE: Element[] = [...ELEMENTS, "無", "煞"];

// 五行相剋:金克木 木克土 土克水 水克火 火克金;「無」「煞」不參與相剋,故用 Partial(查無對應即視為無剋制加成)
export const COUNTERS: Partial<Record<Element, Element>> = {
  金: "木",
  木: "土",
  土: "水",
  水: "火",
  火: "金",
};

export const ELEMENT_COLOR: Record<Element, string> = {
  金: "text-metal",
  木: "text-wood",
  水: "text-water",
  火: "text-fire",
  土: "text-earth",
  無: "text-faded",
  煞: "text-red-600",
};

// 符寶卡片邊框色(3.9 版新增):符寶手牌照 Figma 設計稿改為依屬性上色邊框,取代原本一律灰色的邊框,
// 一眼就能分辨手上有哪些屬性的符寶。
export const ELEMENT_BORDER_COLOR: Record<Element, string> = {
  金: "border-metal/50",
  木: "border-wood/50",
  水: "border-water/50",
  火: "border-fire/50",
  土: "border-earth/50",
  無: "border-faded/30",
  煞: "border-red-600/50",
};

// 卡面視覺標記對應的邊框樣式(3.12 版新增):legendary 走專用的 .spell-card-legendary 動畫樣式
// (globals.css),curse 是純色邊框,兩者皆優先於 ELEMENT_BORDER_COLOR。呼叫端範例:
// `spellCardBorderClass(tech)` 取代直接查 `ELEMENT_BORDER_COLOR[tech.element]`。
export const VISUAL_TAG_BORDER_CLASS: Record<NonNullable<Technique["visualTag"]>, string> = {
  legendary: "spell-card-legendary",
  curse: "border-curse/60",
};
export function spellCardBorderClass(tech: Pick<Technique, "element" | "visualTag">): string {
  if (tech.visualTag) return VISUAL_TAG_BORDER_CLASS[tech.visualTag];
  return ELEMENT_BORDER_COLOR[tech.element];
}

// 仙靈力顯示色(真仙專屬,紫色)
export const XIANLI_COLOR = "text-fuchsia-400";

// 真仙品級道具標色:達真仙(stage 10)以上境界需求的一般道具,不分坊市/掉落/交易行/混沌萬靈榜等顯示情境,
// 一律以紫色標註名稱以資醒目。玄天仙器(見 isXuantianArtifact)另有專屬的流動漸層特效,優先於此。
export const isXianItem = (item: Pick<ItemDef, "reqStage">) => (item.reqStage ?? 0) >= 10;
export const XIAN_ITEM_COLOR = "text-purple-400";

// 玩家道號依境界配色:化神以下(stage < 5)綠、化神~渡劫(5~9)藍、真仙以上(≥10)維持既有的流動金紫漸層。
// 不分道籍面板/排行榜/同門名錄/對話集等顯示情境,一律套用同一份規則。
export const NAME_COLOR_BELOW_HUASHEN = "text-jade";
export const NAME_COLOR_HUASHEN_TO_DUJIE = "text-azure";
export const NAME_COLOR_XIAN_GRADIENT =
  "text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 via-amber-200 to-fuchsia-300";
export const nameColorOf = (stage: number): string =>
  stage >= 10
    ? NAME_COLOR_XIAN_GRADIENT
    : stage >= 5
      ? NAME_COLOR_HUASHEN_TO_DUJIE
      : NAME_COLOR_BELOW_HUASHEN;

// 傷害顯示:每一億(1e8)點傷害計為一點「仙法傷害」,顯示到小數點後三位(與天仙氣血同一個單位)
export function formatDamage(n: number): string {
  if (n >= 1e8) {
    const v = n / 1e8;
    return `${v.toFixed(3)} 仙法傷害`;
  }
  return `${n}`;
}

// 真仙以上修為條(5.0 版):修為不再用於突破、只會一路累積,修為條改以「下一個十倍級距」為目標
// (234 萬 → 朝 1,000 萬前進;到 1,000 萬後朝 1 億前進),讓條狀仍有進度感。
export function xianExpMilestone(exp: number): number {
  let m = 1_000_000;
  while (m <= exp) m *= 10;
  return m;
}

// 氣血顯示:超過一億(1e8)點的氣血改以「天仙氣血」計,每一億點為一點、顯示到小數點後三位,
// 與「仙法傷害」同一個記數單位,方便直接比較一擊能打掉多少。
export const TIANXIAN_HP_UNIT = 1e8;
export function formatHp(n: number): string {
  if (n >= TIANXIAN_HP_UNIT) return `${(n / TIANXIAN_HP_UNIT).toFixed(3)} 天仙氣血`;
  return `${n}`;
}
// 「目前 / 上限」一組顯示:上限達一億時,目前值也用同一個單位(避免殘血時兩邊單位不同)
export function formatHpPair(cur: number, max: number): string {
  if (max >= TIANXIAN_HP_UNIT) {
    return `${(Math.max(0, cur) / TIANXIAN_HP_UNIT).toFixed(3)} / ${(max / TIANXIAN_HP_UNIT).toFixed(3)} 天仙氣血`;
  }
  return `${cur} / ${max}`;
}

// 靈石面額:1 仙元石 = 100 極品 = 10,000 上品 = 1,000,000 中品 = 100,000,000 下品
// 原著設定:靈石積至百枚極品自動兌換為一枚仙元石,故顯示時一律優先折算為仙元石。
export const STONE_UNITS: [string, number][] = [
  ["仙元石", 100000000],
  ["極品", 1000000],
  ["上品", 10000],
  ["中品", 100],
  ["下品", 1],
];

export interface StonePart {
  label: string;
  qty: number;
}

// 拆解靈石數量為(最多)兩級面額,供純文字與著色顯示共用同一份換算邏輯
export function stoneParts(n: number): StonePart[] {
  if (n <= 0) return [{ label: "下品", qty: 0 }];
  const parts: StonePart[] = [];
  let rest = n;
  for (const [label, v] of STONE_UNITS) {
    const q = Math.floor(rest / v);
    if (q > 0) {
      parts.push({ label, qty: q });
      rest -= q * v;
    }
    if (parts.length >= 2) break; // 最多顯示兩級,避免冗長
  }
  return parts;
}

export function formatStones(n: number): string {
  return stoneParts(n)
    .map((p) => `${p.qty} ${p.label}`)
    .join(" ");
}

export interface Realm {
  id: string;
  name: string; // 煉氣期 前期
  stage: number;
  expNeed: number; // 突破所需修為
  hpMax: number;
  mpMax: number; // 法力上限
  atk: number;
  breakChance: number; // 突破成功率
  lifespan: number; // 該境界壽元上限(載)
}

export type ItemKind =
  | "material"
  | "herb"
  | "pill"
  | "manual"
  | "artifact" // 法器(攻擊,武器槽)
  | "robe" // 法衣(防禦,護甲槽)
  | "amulet" // 護身符(防禦,飾品槽)
  | "talisman" // 符籙(攻擊/輔助,符籙槽)
  | "pet" // 靈寵(寵物槽)
  | "mingqi" // 命器(天命符/地運符等,突破成功率加成,命器槽)
  | "recipe" // 煉器圖譜(使用後解鎖配方)
  | "treasure" // 舊:護身之寶(向後相容,視為 robe)
  | "special"
  | "tactic" // 戰術卡(3.1 版新增):戰鬥中消耗型策略卡,見 ItemDef 下方的戰術卡專屬欄位
  | "mount"; // 坐騎(5.3 版新增):載具或異獸,縮短地域之間的移動時間,見 geography.ts

// 裝備槽定義(順序即人物欄顯示順序)
export type EquipSlot = "weapon" | "robe" | "amulet" | "talisman" | "pet" | "ming" | "mount";
export const EQUIP_SLOTS: { slot: EquipSlot; label: string; kinds: ItemKind[] }[] = [
  { slot: "weapon", label: "法器", kinds: ["artifact"] },
  { slot: "robe", label: "法衣", kinds: ["robe", "treasure"] },
  { slot: "amulet", label: "護身符", kinds: ["amulet"] },
  { slot: "talisman", label: "符籙", kinds: ["talisman"] },
  { slot: "pet", label: "靈寵", kinds: ["pet"] },
  { slot: "ming", label: "命器", kinds: ["mingqi"] },
  { slot: "mount", label: "坐騎", kinds: ["mount"] },
];
export const KIND_LABEL: Record<string, string> = {
  material: "材料",
  herb: "仙草",
  pill: "丹藥",
  manual: "秘笈",
  artifact: "法器",
  robe: "法衣",
  amulet: "護身符",
  talisman: "符籙",
  pet: "靈寵",
  mingqi: "命器",
  recipe: "圖譜",
  treasure: "法衣",
  special: "仙物",
  tactic: "戰術卡",
  mount: "坐騎",
};
export const slotOfKind = (kind: ItemKind): EquipSlot | null =>
  EQUIP_SLOTS.find((s) => s.kinds.includes(kind))?.slot ?? null;

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  desc: string;
  element?: Element;
  price: number; // 靈石售價
  // pill / herb 效果
  heal?: number;
  cureStatus?: ("burn" | "poison" | "freeze" | "weaken")[]; // 解除自身的負面狀態(5.0 版解狀態丹藥)
  mp?: number;
  exp?: number;
  energy?: number; // 回復精力點數(1.24 版新增)
  life?: number; // 延壽(載)——極品,坊市不售
  lifePct?: number; // 依當前壽元上限的百分比延壽(增元丹 = 0.05)
  xianli?: number; // 給予仙靈力點數(天仙丹、先天仙器,真仙專屬)
  // manual → 對應仙法
  teaches?: string;
  // manual 專屬:設為 true 者可於坊市直接購買(其餘秘笈一律不販售,只能靠獵殺/任務/秘境取得)
  shopSellable?: boolean;
  // recipe → 解鎖的煉器配方 id
  unlocksRecipe?: string;
  // 裝備屬性
  atkBonus?: number;
  defBonus?: number;
  speedBonus?: number;
  // 靈寵專屬:靈石收益倍率(1.2 = +20%)
  stoneMult?: number;
  // 命器專屬:突破成功率加成(0.05 = +5%),不分境界皆生效
  breakBonus?: number;
  // 屬性傷害加成(5.6 版:命器 / 靈寵):打出該屬性的符寶時傷害 +X(0.15 = +15%);
  // 多屬性符寶取加成最高的屬性,與滕符陣的屬性加成相加後一併套用
  elemDmg?: Partial<Record<Element, number>>;
  // 六道轉輪鐲(5.6 版神器命器):符寶傷害直接加成、受到妖獸傷害減免、被擊敗時機率半血復活(每場戰鬥一次)
  dmgPct?: number;
  dmgTakenReduce?: number;
  reviveChance?: number;
  // 裝備 / 道具境界需求(stage);超過大乘(8)者僅能由妖獸掉落,坊市與煉器不得取得
  reqStage?: number;
  // 僅能由妖獸掉落(不可購買 / 一般煉器)
  dropOnly?: boolean;
  // 消耗型命器專屬:裝備後,下一次「嘗試突破」無論成敗皆會自動卸下並消耗一枚(見 engine.ts 的 breakthrough case)
  consumable?: boolean;
  // ── 戰術卡專屬(3.1 版新增,kind === "tactic" 時才有意義,戰鬥中以 useTacticCard 動作打出)──
  shieldPct?: number; // 護體:立即獲得「氣血上限 × shieldPct」的護盾額度,優先抵擋接下來受到的直接傷害
  cleanse?: boolean; // 清除自身當前所有負面狀態效果
  enemyWeaken?: boolean; // 對敵方附加「虛弱」狀態(攻擊輸出下降,具體倍率與持續回合由引擎統一控制)
  forceStatus?: "burn" | "poison" | "freeze"; // 對敵方必定附加指定狀態,不受一般命中機率限制
  // 地圖道具(3.19 版新增):kind === "special" 且有這個欄位時,使用後直接消耗道具、開啟一場
  // 對應這隻怪物 id 的一次性秘境戰鬥(見 engine.ts useItem),獎勵沿用該怪物自己的 drops[] 掉落表。
  mapEncounter?: string;
  // 滅煞丹專屬(3.19 版新增):服下後立即將玩家的煞氣(SaveData.shaqi)歸零。
  cureShaqi?: boolean;
  // 坐騎專屬(5.3 版新增):移動時間倍率(0.7 = 縮短 30%),routes 為可通行的險路(geography.ts 的 routeKey)
  travelMult?: number;
  routes?: string[];
  // 效果說明(5.0 版):數值欄位表達不了的效果(解鎖地圖、突破金仙、存取靈石……)寫在這裡,
  // desc 只放故事敘述,兩者在介面上分開顯示。
  effect?: string;
}

export interface Technique {
  id: string;
  name: string;
  element: Element;
  desc: string;
  mpCost: number; // 法力消耗
  power: number; // 威力倍率基底
  reqStage: number; // 需要境界 stage
  learnYears?: number; // 修習年數覆寫(真仙/金仙/太乙頂尖仙法極長,預設隨境界指數成長,見 engine.ts learnYears)
  // 符寶連攜(3.5 版新增,見 pvp-territory-design.md 第九節):同一次「出牌」可一次打出多張符寶,
  // 兩者皆為選用欄位,目前只有五行入門攻擊符寶與各門派第二張起手符寶掛有數值,其餘仙法留空即無效果。
  synergyPct?: number; // 與本次批次出牌中每一張同元素符寶(含自己)疊加的傷害加成比例,例:0.25 = 每張 +25%
  nextPlayBuffPct?: number; // 打出後對下一次出牌生效:若下一批次含同元素符寶,該符寶傷害額外加成此比例,單次消耗
  // 進階連攜特性(3.13 版新增,見 pvp-territory-design.md 第九節):目前只掛在精選的中高階仙法上,
  // 不是每張都有,刻意保留一部分「單純比倍率」的基礎牌當對照組。
  comboSizePct?: number; // 本次出牌批次每多打一張(不分元素),此符寶疊加此比例傷害,例:0.15 = 每多一張 +15%
  crossElementPct?: number; // 批次中每有一種跟自己不同的元素(不分張數,同元素只算一次),疊加此比例傷害
  manaGain?: number; // 打出後立即回復的法力(可部分或全額抵銷自身消耗,甚至淨賺法力)
  endsTurn?: boolean; // 打出後立即觸發回合結束,不需要玩家再按施法結束,適合當終結技
  shieldPct?: number; // 打出後立即獲得「氣血上限 × 此比例」護盾,沿用戰術卡護體法箓的護盾機制
  forceStatus?: "burn" | "poison" | "freeze"; // 打出後必定對敵方附加此狀態,不受一般命中機率限制
  // 基礎卡片(3.8 版新增,見 pvp-territory-design.md 第九節):法器攻擊/法術攻擊兩張與生俱來、
  // 不需要修習即可放入符寶袋的基礎符寶,以 innate 標記跟真正需要修習的仙法區隔(UI 分開顯示、
  // 也不受「已學仙法才能加入符寶袋」限制以外的規則影響)。soloOnly 僅用於法器攻擊:一次出牌只能
  // 單獨打出,不能跟其他符寶一起選取合併結算。
  innate?: boolean;
  soloOnly?: boolean;
  // 卡面視覺標記(3.12 版新增,預留給未來稀有/特殊主題符寶):只影響戰鬥面板卡片邊框樣式,
  // 不影響五行相剋(仍照 element 欄位判定)。"legendary" = 閃電金色外框 + 微微明滅特效(超稀有,
  // 例如未來的「電」屬性符寶);"curse" = 詛咒色外框(預留給未來詛咒類符寶)。目前尚無實際符寶使用。
  visualTag?: "legendary" | "curse";
  // ── 3.14 版新增:威力倍率大幅壓平的同時,補上四種新連攜機制,讓可組合性不再只靠數字堆疊 ──
  // 雙/三屬性符寶:除了主屬性(element)外同時視為這裡列出的屬性(1~2 個),五行相剋取全部屬性中
  // 最高倍率,亦全數計入同批次的 elementCounts(讓其他符寶的 synergyPct/crossElementPct 判定
  // 把這張也算進去)。天生百搭,適合彌補屬性剋制的空缺。
  extraElements?: Element[];
  // 對自身生效的狀態(目前僅 evade):打出後為玩家附加一次「必定避過怪物下一次攻擊」的效果,
  // 用掉即消,不與命中機率式的閃避疊加判定。
  selfStatus?: "evade";
  // 蓄力:此符寶本身幾乎不造成傷害,但會登記到下一整個玩家回合——那一整回合內打出的所有符寶,
  // 傷害總和額外提升這個比例。慣例上搭配 soloOnly + endsTurn 使用(這回合只能打這張、打完立即
  // 結束回合),對應「這回合不能攻擊,下回合攻擊加倍」的蓄力型卡牌。
  chargeNextTurnPct?: number;
  // 多段傷害:總傷害計算方式不變,但拆成這麼多段個別數字連續命中,呈現「連續打擊」的觀感,
  // 也因此更容易在浮動傷害數字上看出差異。設計慣例上搭配 soloOnly 使用。
  hits?: number;
  // 清心:打出後立即清除玩家身上所有負面狀態(燒傷/中毒/冰封/虛弱),不影響 evade 這種增益型狀態。
  selfCleanse?: boolean;
  // 吸血:打出後依這次造成的傷害的此比例回復氣血(不超過氣血上限)。
  lifeStealPct?: number;
  // 效果說明(3.19 版新增):desc 只放背景故事/flavor text,機制效果的白話說明另外放這裡,
  // 兩者在 UI 上分開顯示,不再混成一段——沒有特殊機制的仙法(純粹比威力)留空即可。
  effect?: string;
  // 煞屬性符寶專屬(3.19 版新增,element:"煞" 才有意義):不受煞氣造成的全域傷害懲罰影響,
  // 反而依玩家目前煞氣(0~10000)額外提升傷害,比例 = (shaqi/10000) * shaqiScalePct。
  shaqiScalePct?: number;
}

export interface Recipe {
  id: string;
  result: string; // 產出道具 id(裝備或丹藥皆可,「煉器＆煉丹」共用同一套配方機制)
  name: string;
  materials: { id: string; n: number }[];
  stones: number; // 靈石費用
  desc: string;
  dropOnly?: boolean; // 需由妖獸掉落圖譜解鎖後方可煉製(高階裝備/丹藥皆適用)
  reqStage?: number; // 需要境界
  lifeCost?: number; // 煉丹配方額外消耗壽元(載);煉器類配方不填即可,向後相容
  failChance?: number; // 煉製失敗機率(2.17 版新增,目前僅需三種以上材料的符籙配方使用);材料與靈石照樣消耗,失敗則無成品
  taiyiSoul?: boolean; // 另需太乙精魂一枚(天狐/真龍/霸下/黑眼貔貅任一;5.4 版:道祖神念符),失敗時與其他材料一併損失
}

export interface Sect {
  id: string;
  name: string;
  desc: string;
  element: Element;
  startTech: string; // technique id
  startTech2: string; // 第二張起手仙法(3.5 版新增),與 startTech 一併於角色創建時傳授
  bonus: { exp?: number; atk?: number; hp?: number; mp?: number };
}

export interface Monster {
  id: string;
  name: string;
  element: Element;
  hp: number;
  atk: number;
  exp: number;
  stones: [number, number];
  drops: { id: string; chance: number }[];
  desc: string;
  isLord?: boolean; // 地域王(妖獸領主),極稀有
  elite?: boolean; // 4.2 版:菁英小 BOSS,只在大乘期(8 階)秘境機率現身,見 world.ts 的 ELITE_SPAWNS
  // 灰仙界專屬(3.19 版新增):完全無視五行相剋,不論玩家用什麼屬性攻擊都吃 1 倍傷害(見 elementMult)。
  ignoresCounters?: boolean;
}

export interface Region {
  id: string;
  name: string;
  desc: string;
  reqStage: number;
  lordId?: string; // 該區域統一的地域王(妖獸領主);若各秘境領主不同,改用 Location.lordId
  lordChance?: [number, number]; // 地域王遭遇機率區間 [下限, 上限],預設 [0.02, 0.03]
  hidden?: boolean; // 需額外條件解鎖(金源仙域:雲遊探索秘境;蠻荒異界:集滿五色異星盤)
  color?: "gold" | "fuchsia"; // 地圖標示色(北寒/金源/蠻荒=紫)
}

export interface Location {
  id: string;
  name: string;
  desc: string;
  region: string;
  reqStage: number;
  monsters: string[];
  lordId?: string; // 本秘境專屬地域王(蠻荒異界四領地各自不同);未設定則沿用所屬 Region.lordId
  materials: string[]; // 可採集
  herbs: string[]; // 仙草
  manualChance: number; // 秘笈掉落率
  manuals: string[];
  continent?: string; // 同一大陸底下的子分類(如靈界三大陸),對應 CONTINENTS 的 id;未設定則只在「全部」篩選下顯示
  unlock?: "manhuangLords"; // 5.4 版:需達成條件才現身的秘境(血肉聖殿:擊敗蠻荒四大地域王)
}

// 大陸子分類(2.14 版新增,目前僅靈界三大陸使用):供遊歷探索頁籤篩選秘境
export const CONTINENTS: { id: string; name: string }[] = [
  { id: "fengyuan", name: "風元大陸" },
  { id: "leiming", name: "雷鳴大陸" },
  { id: "xuetian", name: "血天大陸" },
  { id: "linghuan", name: "靈環界" }, // 5.4 版:三大陸之外的小天地
];
