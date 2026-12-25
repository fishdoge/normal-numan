import type { Metadata } from "next";
import GuideShell, { H2, H3, P, UL, Table, GuideLink, type Faq } from "@/components/seo/GuideShell";
import { guideMetadata, guidePage } from "@/lib/seo";
import { REALMS } from "@/game/data/realms";
import { SECTS } from "@/game/data/sects";
import { ENERGY_COST, ENERGY_REGEN_PER_TICK, NOVICE_GUARD_REALMS } from "@/game/engine";

const page = guidePage("gameplay");

export const metadata: Metadata = guideMetadata(page);

const pct = (x: number) => `${Math.round(x * 100)}%`;
const BONUS_LABEL: Record<string, string> = {
  exp: "修煉效率",
  mp: "法力",
  atk: "攻擊",
  hp: "氣血",
};
const sectBonus = (b: Record<string, number | undefined>) =>
  Object.entries(b)
    .filter(([, v]) => v)
    .map(([k, v]) => (k === "exp" ? `${BONUS_LABEL[k]} +${v}%` : `${BONUS_LABEL[k] ?? k} +${v}`))
    .join("、");

// 每個大境界取「後期」那一階(其 breakChance 即衝擊下一大境界的成功率)
const MAJOR_STAGES = Array.from(new Set(REALMS.filter((r) => r.stage <= 9).map((r) => r.stage)));
const majorRows = MAJOR_STAGES.map((st) => {
  const rs = REALMS.filter((r) => r.stage === st);
  const last = rs[rs.length - 1];
  const next = REALMS[REALMS.indexOf(last) + 1];
  const name = rs[0].name.split(" ")[0];
  return [
    name,
    rs.length > 1 ? "前期 / 中期 / 後期" : "單一階",
    `${last.lifespan.toLocaleString()} 載`,
    next ? `${pct(last.breakChance)}(→ ${next.name.split(" ")[0]})` : "—",
  ];
});
const ENERGY_ROWS: [string, keyof typeof ENERGY_COST, string][] = [
  ["打坐修煉", "cultivate", "消耗壽元換修為,同時回滿氣血"],
  ["採集靈材", "gather", "在秘境收集材料與仙草,有機率遇襲"],
  ["獵殺妖獸", "hunt", "符寶回合制戰鬥,勝利得修為、靈石與掉落"],
  ["嘗試突破", "breakthrough", "修為集滿後衝擊下一階"],
  ["雲遊四海", "wander", "隨機奇遇,可能獲得永久屬性加成或發現隱藏仙域"],
  ["煉器煉丹", "craft", "以材料與靈石煉製裝備、丹藥,失敗也會扣精力"],
];

const faqs: Faq[] = [
  {
    q: "凡人修仙傳文字遊戲要錢嗎?",
    a: "免費註冊、免費遊玩,所有境界與地圖都能靠遊玩取得。遊戲另有以美元計價的黑市道具與一次性的付費復活,屬於自由選購。",
  },
  {
    q: "需要下載 App 嗎?手機可以玩嗎?",
    a: "不用下載,直接在瀏覽器開啟網站即可遊玩,電腦與手機皆可。存檔放在伺服器上,同一個帳號可以跨裝置接續進度。",
  },
  {
    q: "遊戲有英文版嗎?",
    a: "有。遊戲介面支援繁體中文與英文切換,物品、妖獸、仙法、境界與地圖名稱都有英文對照。",
  },
  {
    q: "境界有哪些?最高是什麼境界?",
    a: "練氣、築基、結丹、元嬰、化神、煉虛、合體、大乘、渡劫,飛昇後是真仙、金仙、太乙。除渡劫外每個大境界都分前期、中期、後期,太乙境是目前的最高境界。",
  },
  {
    q: "突破失敗會怎樣?",
    a: `突破失敗時修為歸零,最大壽元折損 15%。練氣期前 ${NOVICE_GUARD_REALMS} 個小階有新手護體,失敗只散去一半修為、不折損壽元。`,
  },
  {
    q: "精力用完怎麼辦?",
    a: `每個行動都要花精力,精力每 5 分鐘真實時間回復 ${ENERGY_REGEN_PER_TICK} 點,把角色停泊在宗門仙境時回復更快,也可以先去做不花精力的事,例如整理符寶袋、逛坊市與交易行。`,
  },
];

export default function GameplayPage() {
  return (
    <GuideShell
      page={page}
      faqs={faqs}
      toc={[
        { id: "start", label: "開局:註冊、取道號、拜入門派" },
        { id: "loop", label: "每天在做什麼:行動與精力" },
        { id: "realms", label: "境界與突破" },
        { id: "lifespan", label: "壽元:修練的隱藏成本" },
        { id: "combat", label: "戰鬥怎麼打" },
        { id: "after", label: "飛昇之後" },
      ]}
      lead={
        <>
          <P>
            《凡人修仙傳 · 文字修仙
            RPG》是一款免費的網頁文字修仙遊戲,以忘語小說《凡人修仙傳》中韓立的修仙之路為藍本。玩家從一名十六歲的凡人修士開始,靠打坐、斬妖、煉丹煉器累積修為,一階一階突破境界,從人間飛昇靈界,再渡劫成為真仙。
          </P>
          <P>
            遊戲的主線只有一句話:<b>累積修為 → 突破境界</b>
            。這一頁說明一名新玩家從開局到飛昇會經歷的完整流程;想直接看練級建議可以讀
            <GuideLink slug="guide">新手攻略</GuideLink>,想了解戰鬥與數值則看
            <GuideLink slug="systems">遊戲系統介紹</GuideLink>。
          </P>
        </>
      }
    >
      <H2 id="start">開局:註冊、取道號、拜入門派</H2>
      <P>
        註冊帳號後替角色取一個道號,接著從越國五大門派中選一派拜入。門派決定你的五行屬性、入門仙法與一項永久加成,同門弟子越多、境界越高,全宗門的戰鬥傷害也越高。
      </P>
      <Table
        caption="越國五大門派"
        head={["門派", "五行", "門派加成", "特色"]}
        rows={SECTS.map((s) => [
          s.name,
          s.element,
          sectBonus(s.bonus as Record<string, number>),
          s.desc,
        ])}
      />

      <H2 id="loop">每天在做什麼:行動與精力</H2>
      <P>
        修為主要來自兩件事:<b>打坐修煉</b>與<b>獵殺妖獸</b>。所有行動都要花精力,精力每 5
        分鐘真實時間回復 {ENERGY_REGEN_PER_TICK} 點,所以遊戲適合每天上線幾次、把精力花完再離開。
      </P>
      <Table
        head={["行動", "精力", "用途"]}
        rows={ENERGY_ROWS.map(([name, key, use]) => [name, ENERGY_COST[key], use])}
      />
      <P>
        所在地域的秘境可以採集與狩獵;秘境依需求境界由易到難排列,最多可以進入比自己高一階的「越階」秘境,風險與收穫都更高。完整的地圖與世界觀請看
        <GuideLink slug="lore">背景介紹</GuideLink>。
      </P>

      <H2 id="realms">境界與突破</H2>
      <P>
        修為攢滿當前小階的需求後,即可嘗試突破。同一大境界內的前期 → 中期 → 後期成功率
        95%;從後期衝擊下一個大境界時,成功率逐階下降。
      </P>
      <Table
        caption="人間與靈界境界一覽"
        head={["大境界", "小階", "壽元上限", "衝擊下一大境界成功率"]}
        rows={majorRows}
      />
      <UL
        items={[
          "突破失敗:修為歸零,最大壽元折損 15%。",
          `新手護體:練氣期前 ${NOVICE_GUARD_REALMS} 個小階失敗時只散去一半修為,不折損壽元。`,
          "大境界突破成功:壽元上限提升到新境界的數值,並額外贈送 10%。",
          "命器可以加成突破成功率,道籍面板顯示的成功率已包含加成。",
          "渡劫期突破真仙需要真仙丹,並會降下天劫神靈試煉,勝負決定飛昇機率翻倍或減半。",
        ]}
      />

      <H2 id="lifespan">壽元:修練的隱藏成本</H2>
      <P>
        開局 16 歲。打坐、雲遊都會消耗壽元,而且每 1 小時真實時間,不論在不在線都會再流逝 1
        年。壽元歸零即道隕,只能轉世重修(清檔重來)。壽元剩不到上限的 20%
        時數字會轉紅,這時應優先突破大境界或服用延壽丹藥。真仙以上無壽元限制。
      </P>

      <H2 id="combat">戰鬥怎麼打</H2>
      <P>
        獵殺妖獸是回合制卡牌戰鬥:每回合從符寶袋抽手牌,用法力打出仙法與法器攻擊,同一回合可連續打出多張形成連攜,再由妖獸出手。五行相剋、天地靈氣、燒傷中毒冰封等狀態都會影響傷害。戰敗時氣血剩三成,並遺失身上一半靈石。詳細規則見
        <GuideLink slug="systems">遊戲系統介紹</GuideLink>。
      </P>

      <H2 id="after">飛昇之後</H2>
      <P>
        突破合體期會飛昇靈界,渡劫成功後飛昇仙界,成為真仙並擇定仙界派系。仙界的真仙、金仙、太乙各分前中後期,改用真仙丹、金仙丹、太乙丹突破;金仙要服金魂丹,太乙要在浮屠塔太乙殿集齊四枚太乙精魂。飛昇後還能進入浮屠塔、通天閣
        PvP 等玩法,見<GuideLink slug="modes">遊戲模式</GuideLink>。
      </P>
      <H3>境界總覽</H3>
      <P>{Array.from(new Set(REALMS.map((r) => r.name.split(" ")[0]))).join(" → ")}</P>
    </GuideShell>
  );
}
