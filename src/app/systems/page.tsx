import type { Metadata } from "next";
import GuideShell, { H2, H3, P, UL, Table, GuideLink, type Faq } from "@/components/seo/GuideShell";
import { guideMetadata, guidePage } from "@/lib/seo";
import { EQUIP_SLOTS } from "@/game/types";
import { TECHNIQUES } from "@/game/data/techniques";
import { ITEMS } from "@/game/data/items";
import { MONSTERS, LOCATIONS, RECIPES } from "@/game/data/world";
import {
  TENGFU,
  TENGFU_ROWS,
  TENGFU_COLS,
  TENGFU_DROP_CHANCE,
  TENGFU_DROP_CHANCE_LORD,
  TENGFU_DROP_CHANCE_ELITE,
} from "@/game/data/tengfu";
import {
  WEATHER_BOOST,
  RARE_WEATHER_PENALTY,
  WEATHER_INFO,
  WEATHER_KINDS,
} from "@/game/data/weather";
import {
  FAIL_BASE,
  FAIL_PER_STAGE,
  FAIL_CAP,
  PITY_STEP,
  PILL_FAIL_BASE,
  PILL_FAIL_PER_STAGE,
  PILL_FAIL_CAP,
} from "@/game/data/crafting";
import {
  HAND_SIZE,
  POUCH_MIN,
  POUCH_MAX_COPIES,
  BASIC_CARD_MIN,
  STATUS_PROC_CHANCE,
  STATUS_DURATION,
  FREEZE_DURATION,
  ENERGY_COST,
  ENERGY_REGEN_PER_TICK,
  XIANLI_MULT,
  XIANLI_MULT_CAP,
  SHAQI_DECAY_PER_HOUR,
  MAX_TECH_LEVEL,
} from "@/game/engine";

const page = guidePage("systems");

export const metadata: Metadata = guideMetadata(page);

const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
// 內容數量往下取整到十位,避免把內部用的資料列也算進「種類」而誇大
const atLeast = (n: number) => `${Math.floor(n / 10) * 10}`;

const faqs: Faq[] = [
  {
    q: "戰鬥是即時的還是回合制?",
    a: `回合制卡牌戰鬥。每回合從符寶袋抽 ${HAND_SIZE} 張手牌,用法力打出仙法或法器攻擊,一回合可以連續打出多張形成連攜,按「施法結束」後換妖獸出手,你的法力每回合回滿。`,
  },
  {
    q: "五行相剋怎麼算?",
    a: "金剋木、木剋土、土剋水、水剋火、火剋金。剋制對方時傷害 ×1.5,被剋時 ×0.75;全服的天地靈氣若是同屬性,傷害再 +20%。少數仙法屬於「無」屬性,不參與相剋。",
  },
  {
    q: "滕符陣是什麼?",
    a: `一個 ${TENGFU_ROWS} × ${TENGFU_COLS} 格的符陣,把撿到的滕符依形狀拼進去,就能常駐提升攻擊、護體、氣血、法力、精力或屬性傷害。形狀越大、品階越高,加成越多。`,
  },
  {
    q: "煉器會失敗嗎?",
    a: `會。煉器失敗率約為 ${pct(FAIL_BASE)} 加上每配方階層 ${pct(FAIL_PER_STAGE, 1)},上限 ${pct(FAIL_CAP)};失敗會損失靈石與全部材料,但每次失敗累積的煉器心得會讓下一次失敗率降低 ${pct(PITY_STEP)},佩戴命器也能降低失敗率。`,
  },
  {
    q: "裝備有哪些欄位?",
    a: `共 ${EQUIP_SLOTS.length} 個裝備槽:${EQUIP_SLOTS.map((s) => s.label).join("、")}。命器提升突破成功率,坐騎縮短地域之間的飛遁時間。`,
  },
  {
    q: "仙靈力和煞氣是什麼?",
    a: `兩者都是真仙以上才有的系統。仙靈力每點讓攻擊力 +${pct(XIANLI_MULT)},上限 ×${XIANLI_MULT_CAP};煞氣隨擊殺累積,每點讓傷害 −0.01%,滿 10000 時傷害歸零,每小時自然消退 ${SHAQI_DECAY_PER_HOUR} 點。`,
  },
];

export default function SystemsPage() {
  return (
    <GuideShell
      page={page}
      faqs={faqs}
      toc={[
        { id: "scale", label: "遊戲內容規模" },
        { id: "combat", label: "符寶卡牌戰鬥" },
        { id: "elements", label: "五行相剋與天地靈氣" },
        { id: "status", label: "狀態效果" },
        { id: "equipment", label: "裝備與命器" },
        { id: "tengfu", label: "滕符陣" },
        { id: "crafting", label: "煉器與煉丹" },
        { id: "resources", label: "精力、靈石與壽元" },
        { id: "travel", label: "地域移動與坐騎" },
        { id: "xian", label: "仙靈力與煞氣" },
      ]}
      lead={
        <P>
          這一頁整理《凡人修仙傳》文字修仙 RPG
          的核心系統與計算方式,所有數值都直接讀取遊戲設定,與遊戲內「修仙入門錄」一致。想先了解整體流程,請看
          <GuideLink slug="gameplay">遊戲玩法</GuideLink>;想看實戰建議,請看
          <GuideLink slug="guide">攻略</GuideLink>。
        </P>
      }
    >
      <H2 id="scale">遊戲內容規模</H2>
      <Table
        head={["內容", "數量"]}
        rows={[
          ["仙法與符寶", `${atLeast(TECHNIQUES.length)} 種以上`],
          ["物品(材料、丹藥、裝備、秘笈等)", `${atLeast(ITEMS.length)} 種以上`],
          ["妖獸(含地域王與 BOSS)", `${atLeast(MONSTERS.length)} 種以上`],
          ["秘境", `${atLeast(LOCATIONS.length)} 處以上`],
          ["煉器與煉丹配方", `${atLeast(RECIPES.length)} 種以上`],
          ["滕符", `${atLeast(TENGFU.length)} 種以上`],
        ]}
      />

      <H2 id="combat">符寶卡牌戰鬥</H2>
      <P>
        獵殺妖獸時進入回合制出牌戰鬥。你學會的仙法會化為「符寶」放進符寶袋,戰鬥中每回合抽{" "}
        {HAND_SIZE}{" "}
        張手牌,用法力打出,可一次打出多張,打完按「施法結束」換妖獸出手;你的法力每回合都會回滿。
      </P>
      <UL
        items={[
          `符寶袋至少 ${POUCH_MIN} 張,基礎卡「法器攻擊」「法術攻擊」各至少 ${BASIC_CARD_MIN} 張。`,
          `同一門仙法要多學幾次(參悟同門秘笈)才能放入多張,最多 ${POUCH_MAX_COPIES} 張。`,
          `仙法最高 ${MAX_TECH_LEVEL} 級,每級威力 +30%。`,
          "連攜:同屬性連攜、張數連攜、混屬連攜三種加成會相乘,部分符寶另有延續、蓄力、護盾、回復法力等效果。",
          "法器攻擊的屬性跟著裝備的法器走;雙屬性符寶取相剋倍率最高的屬性。",
        ]}
      />
      <H3>傷害公式</H3>
      <P>
        你對妖獸的傷害 = 攻擊力 × 本次出牌總威力 × 宗門倍率 × 中毒/虛弱折扣 × 隨機
        0.9~1.1。妖獸對你的傷害 = max(保底, 妖獸攻擊 − 你的防禦 × 防禦係數) × 隨機
        0.8~1.2,防禦係數依妖獸所屬階層換算。
      </P>

      <H2 id="elements">五行相剋與天地靈氣</H2>
      <P>
        金剋木、木剋土、土剋水、水剋火、火剋金。剋制對方傷害 ×1.5,被剋
        ×0.75。仙法、法器、妖獸都有五行屬性;灰仙界的妖獸則無視五行相剋。
      </P>
      <P>
        全服天氣「天地靈氣」每 12 小時(台灣時間 0 點與 12 點)更換一次。五行天氣讓同屬性傷害 +
        {pct(WEATHER_BOOST)}、被克的屬性 −{pct(WEATHER_BOOST)}
        ,玩家與妖獸都適用;罕見的雷、煞天氣會讓仙法傷害 −{pct(1 - RARE_WEATHER_PENALTY)}
        ,唯雷系仙法或煞屬性仙法不受影響。
      </P>
      <Table
        head={["天氣", "名稱", "描述"]}
        rows={WEATHER_KINDS.map((k) => [k, WEATHER_INFO[k].name, WEATHER_INFO[k].desc])}
      />

      <H2 id="status">狀態效果</H2>
      <Table
        head={["狀態", "來源", "效果", "持續"]}
        rows={[
          [
            "燒傷",
            `火屬性命中,${pct(STATUS_PROC_CHANCE)} 機率`,
            "每回合扣氣血上限 4%",
            `${STATUS_DURATION} 回合`,
          ],
          [
            "中毒",
            `木屬性命中,${pct(STATUS_PROC_CHANCE)} 機率`,
            "每回合扣氣血上限 2.5%,攻擊 ×0.8",
            `${STATUS_DURATION} 回合`,
          ],
          [
            "冰封",
            `水屬性命中,${pct(STATUS_PROC_CHANCE)} 機率`,
            "跳過一次行動",
            `${FREEZE_DURATION} 回合`,
          ],
          ["虛弱", "戰術卡「衰運針」", "攻擊 ×0.7", "2 回合"],
          ["縹緲", "部分符寶", "必定閃過下一次攻擊", "1 次"],
        ]}
      />

      <H2 id="equipment">裝備與命器</H2>
      <P>角色共有 {EQUIP_SLOTS.length} 個裝備槽:</P>
      <UL items={EQUIP_SLOTS.map((s) => s.label)} />
      <P>
        裝備可以在坊市購買、從妖獸身上掉落,或在煉器堂煉製;煉製出的裝備攻防速會隨機浮動,每件強度都不同。命器提供突破成功率加成(不分境界皆生效),並帶有一種屬性傷害加成;靈寵提供靈石與攻防加成;坐騎縮短飛遁時間。真仙以上還能開啟「混沌萬靈榜」查閱全物品一覽。
      </P>

      <H2 id="tengfu">滕符陣</H2>
      <P>
        一個 {TENGFU_ROWS} × {TENGFU_COLS}{" "}
        格的符陣。把撿到的滕符依形狀(1×1、2×1、2×2、長條……)拼進去,效果常駐:攻擊、護體、氣血、法力、精力上限或屬性傷害加成,形狀越大、品階越高,加成越多。滕符散佈在每個秘境:一般妖獸{" "}
        {pct(TENGFU_DROP_CHANCE)}、地域王 {pct(TENGFU_DROP_CHANCE_LORD)}、大乘菁英{" "}
        {pct(TENGFU_DROP_CHANCE_ELITE)} 機率掉落,遊戲內的滕符圖錄列出每一種的形狀、數值與掉落秘境。
      </P>

      <H2 id="crafting">煉器與煉丹</H2>
      <UL
        items={[
          "煉器與煉丹合併在同一個煉器堂,以材料加靈石煉製,煉丹另會消耗少量壽元。",
          "裝備、符籙、坐騎的配方除了原本的材料,還要五行基礎材料;妖獸依自身五行掉落,品級依所在界分為凡品、靈品、仙品。",
          `煉器失敗率 = min(${pct(FAIL_CAP)}, ${pct(FAIL_BASE)} + ${pct(FAIL_PER_STAGE, 1)} × 配方階層) − ${pct(PITY_STEP)} × 連續失敗次數(煉器心得)。`,
          `煉丹失敗率 = min(${pct(PILL_FAIL_CAP)}, ${pct(PILL_FAIL_BASE)} + ${pct(PILL_FAIL_PER_STAGE)} × 配方階層)。`,
          "失敗時靈石與材料全數損失;裝備中的命器會同時降低煉器與煉丹的失敗率。",
          "妖獸掉落的圖譜參悟後可解鎖新配方;太乙境另可煉製頂級的玄天仙器。",
        ]}
      />

      <H2 id="resources">精力、靈石與壽元</H2>
      <H3>精力</H3>
      <P>
        打坐 {ENERGY_COST.cultivate}、採集 {ENERGY_COST.gather}、獵殺 {ENERGY_COST.hunt}、突破{" "}
        {ENERGY_COST.breakthrough}、雲遊 {ENERGY_COST.wander}、煉器 {ENERGY_COST.craft}。精力每 5
        分鐘真實時間回復 {ENERGY_REGEN_PER_TICK} 點,上限隨境界成長,停泊宗門仙境時回復更快。
      </P>
      <H3>靈石</H3>
      <P>
        面額由小到大:下品 → 中品 → 上品 → 極品 → 仙元石,每級 100 倍(1 仙元石 = 100,000,000
        下品),介面自動折算。來源有擊殺妖獸(10%
        機率雙倍)、出售物品(六折)、宗門任務與奇遇;用於坊市、煉器、雲遊與宗門貢獻。
      </P>
      <H3>壽元</H3>
      <P>
        打坐、雲遊都會消耗壽元,每 1 小時真實時間再流逝 1
        年,壽元歸零即道隕。大境界突破成功會提高壽元上限,真仙以上無壽元限制。
      </P>

      <H2 id="travel">地域移動與坐騎</H2>
      <P>
        你同一時間只在一個地域,只能在所在地域的秘境採集與狩獵。前往其他地域要飛遁,依航路花真實時間趕路(人間
        5~30 分鐘、靈界跨大陸 45 分鐘、仙界中土到蠻荒 120
        分鐘),關掉遊戲也照樣在趕路;部分航路有傳送陣,付靈石即可瞬間抵達。坐騎可以縮短飛遁時間,例如風行舟
        ×0.85、青蛟飛舟 ×0.70、九天仙舟 ×0.55 可以煉製,碧眼雷鵬、鯤鵬坐騎則只能從地域王身上取得。
      </P>

      <H2 id="xian">仙靈力與煞氣</H2>
      <UL
        items={[
          `仙靈力:真仙以上專屬,每點讓攻擊力 +${pct(XIANLI_MULT)},上限 ×${XIANLI_MULT_CAP}。`,
          `煞氣:真仙以上每擊殺一隻妖獸 +1(上限 10000),每小時自然消退 ${SHAQI_DECAY_PER_HOUR} 點;每點讓傷害 −0.01%,滿 10000 時傷害歸零、畫面變灰。可服用滅煞丹,或在真魔界採集時找到洗煞池清空。煞屬性符寶反而會因煞氣變強。`,
        ]}
      />
      <P>
        這些系統在不同玩法裡的用法,見<GuideLink slug="modes">遊戲模式</GuideLink>。
      </P>
    </GuideShell>
  );
}
