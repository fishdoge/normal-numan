import type { Metadata } from "next";
import GuideShell, { H2, H3, P, UL, Table, GuideLink, type Faq } from "@/components/seo/GuideShell";
import { guideMetadata, guidePage } from "@/lib/seo";
import { LOCATIONS, REGIONS } from "@/game/data/world";
import { REALMS } from "@/game/data/realms";
import { CANTU_DROP_CHANCE } from "@/game/data/geography";
import {
  HAND_SIZE,
  POUCH_MIN,
  POUCH_MAX_COPIES,
  BASIC_CARD_MIN,
  LOCATION_STAGE_LEEWAY,
  NOVICE_GUARD_REALMS,
  ENERGY_REGEN_PER_TICK,
} from "@/game/engine";

const page = guidePage("guide");

export const metadata: Metadata = guideMetadata(page);

const stageName = (st: number) => REALMS.find((r) => r.stage === st)!.name.split(" ")[0];
const pct = (x: number) => `${Math.round(x * 100)}%`;
// 人間四地域的秘境,依需求境界排序,當作練級路線
const HUMAN_REGIONS = ["tiannan", "jindi", "luanxinghai", "dajin"];
const routeRows = HUMAN_REGIONS.flatMap((rid) =>
  LOCATIONS.filter((l) => l.region === rid)
    .sort((a, b) => a.reqStage - b.reqStage)
    .map((l) => [REGIONS.find((r) => r.id === rid)!.name, l.name, stageName(l.reqStage)]),
);
// 大境界關卡成功率(後期 → 下一大境界)
const bigGates = REALMS.filter((r, i) => {
  const next = REALMS[i + 1];
  return next && next.stage !== r.stage && r.stage <= 9;
}).map((r) => {
  const next = REALMS[REALMS.indexOf(r) + 1];
  return `${r.name.split(" ")[0]} → ${next.name.split(" ")[0]} ${pct(r.breakChance)}`;
});

const faqs: Faq[] = [
  {
    q: "新手應該先去哪裡練級?",
    a: "先在天南越國的彩霞山、黑風嶺狩獵,氣血低於一半就打坐回滿再出發。獵殺妖獸是前期最快的修為來源,打坐則用來補氣血與穩定累積修為。",
  },
  {
    q: "什麼時候該嘗試突破?",
    a: `同一大境界內的小階突破成功率 95%,修為一滿就可以衝。跨大境界的成功率會一路下降(${bigGates.slice(0, 3).join("、")}……),失敗會讓修為歸零、最大壽元折損 15%,建議先戴上命器、確認壽元還有餘裕再衝。`,
  },
  {
    q: "壽元變紅了怎麼辦?",
    a: "壽元剩不到上限的 20% 時數字會轉紅。這時不要再繼續打坐,優先突破大境界(成功後壽元上限提升並額外贈 10%)或服用延壽丹藥。",
  },
  {
    q: "怎麼避免戰敗時損失靈石?",
    a: "戰敗會遺失身上一半靈石,所以出發狩獵前先把靈石花在坊市、煉器或宗門貢獻上。仙界的黑眼貔貅會掉落乾坤袋,存進袋中的靈石在戰敗時不會遺失。",
  },
  {
    q: "金源仙域、蠻荒異界怎麼開啟?",
    a: "金源仙域要在雲遊四海時於秘境中機緣發現;蠻荒異界要集滿金木水火土五色異星盤(金源仙域妖獸掉落)。擊敗蠻荒四大地域王後會出現血肉聖殿,聖殿妖獸掉落的界域殘圖可再開啟輪迴界、真魔界、灰仙界、積菱空境或綠水仙域之一。",
  },
  {
    q: "怎麼突破太乙境?",
    a: "金仙修到後期,並在浮屠塔登上第 20 層開啟太乙殿,集齊蠻荒異界天狐、真龍、霸下、黑眼貔貅四大地域王掉落的太乙精魂,即可在太乙殿突破太乙境。",
  },
];

export default function GuidePageView() {
  return (
    <GuideShell
      page={page}
      faqs={faqs}
      toc={[
        { id: "first-day", label: "第一天:新手前期怎麼練" },
        { id: "route", label: "人間練級路線" },
        { id: "breakthrough", label: "突破時機與壽元管理" },
        { id: "stones", label: "靈石與精力管理" },
        { id: "deck", label: "符寶袋組牌要點" },
        { id: "ascend", label: "飛昇路線" },
        { id: "xianjie", label: "仙界進階:隱藏仙域與太乙境" },
      ]}
      lead={
        <P>
          這份攻略整理了從開局到太乙境最常卡關的幾個問題。數值都直接取自遊戲設定,改版時會跟著更新。還不熟悉基本流程的話,建議先讀
          <GuideLink slug="gameplay">遊戲玩法</GuideLink>。
        </P>
      }
    >
      <H2 id="first-day">第一天:新手前期怎麼練</H2>
      <UL
        items={[
          "前期最快的修為來源是斬妖:先到天南越國的彩霞山、黑風嶺狩獵。",
          "氣血低於一半就打坐,打坐會回滿氣血,同時增加修為(但會消耗壽元)。",
          `練氣期前 ${NOVICE_GUARD_REALMS} 個小階有新手護體,突破失敗只散去一半修為,放心衝。`,
          "打開遊戲標題列的「修仙入門錄」,裡面有完整的計算公式。",
          "記得到宗門頁面看宗門任務,執事堂的任務會給靈石、修為與丹藥。",
        ]}
      />
      <H3>門派怎麼選</H3>
      <P>
        想穩穩修煉選黃楓谷(修煉效率
        +15%);想打得快選巨劍門(攻擊加成);想站得久選化刀塢或天闕堡(氣血加成);依賴法術選掩月宗(法力加成)。門派也決定入門仙法的五行,之後的組牌會圍繞這個屬性展開。
      </P>

      <H2 id="route">人間練級路線</H2>
      <P>
        秘境依需求境界由易到難排列,你可以進入比自身境界高 {LOCATION_STAGE_LEEWAY}{" "}
        階的「越階」秘境:妖獸依高一階的玩家校準,一擊大約是同階的 3
        倍,收穫也更豐厚,出發前要確保氣血全滿。越階只在同一界內有效。
      </P>
      <Table caption="人間秘境與需求境界" head={["地域", "秘境", "需求境界"]} rows={routeRows} />

      <H2 id="breakthrough">突破時機與壽元管理</H2>
      <P>大境界關卡的基礎成功率:</P>
      <UL items={bigGates} />
      <UL
        items={[
          "突破失敗:修為歸零、最大壽元折損 15%,所以大關前先戴上命器(加成突破成功率,最高 99%)。",
          "大境界突破成功時,壽元上限提升到新境界的數值,並額外贈送 10%,這是解決壽元危機最有效的辦法。",
          "壽元數字轉紅(剩不到上限 20%)時停止打坐,改以狩獵累積修為,並優先突破或服用延壽丹藥。",
          "每 1 小時真實時間會流逝 1 年壽元,離線也一樣,長時間不上線的角色要留意。",
        ]}
      />

      <H2 id="stones">靈石與精力管理</H2>
      <UL
        items={[
          "戰敗會遺失身上一半靈石:出發前先把靈石花掉,或取得乾坤袋(黑眼貔貅掉落)把靈石存進去。",
          "出售物品只拿回六折,買賣前先比較坊市與交易行的價格。",
          `精力每 5 分鐘回復 ${ENERGY_REGEN_PER_TICK} 點。要離線很久時,把角色停泊在宗門仙境,下線期間也會持續增長修為,精力回滿會自動出關。`,
          "煉器失敗會損失靈石與全部材料,但會累積「煉器心得」,每次失敗讓下一次失敗率降低 5%。",
        ]}
      />

      <H2 id="deck">符寶袋組牌要點</H2>
      <UL
        items={[
          `符寶袋至少 ${POUCH_MIN} 張,每回合抽 ${HAND_SIZE} 張手牌;基礎卡「法器攻擊」「法術攻擊」各至少 ${BASIC_CARD_MIN} 張。`,
          `同一門仙法最多放 ${POUCH_MAX_COPIES} 張,要多次參悟同門秘笈才能放入多張。`,
          "同一回合打出多張會觸發連攜:同屬性越多、張數越多,威力加成越高,混合屬性也有獨立的加成。",
          "對症下藥:剋制妖獸屬性時傷害 ×1.5,被剋只剩 ×0.75。出發前看一下頁首的天地靈氣,同屬性天氣還能再 +20%。",
          "火、木、水屬性命中時有機率附加燒傷、中毒、冰封,適合拉長戰鬥對付高氣血的地域王。",
        ]}
      />
      <P>
        連攜與傷害公式的完整說明在<GuideLink slug="systems">遊戲系統介紹</GuideLink>。
      </P>

      <H2 id="ascend">飛昇路線</H2>
      <UL
        items={[
          "突破合體期時飛昇靈界,落在風元大陸;靈界另有雷鳴、血天大陸與渡劫期的靈環界。",
          "渡劫期要飛昇真仙,須持有真仙丹(太古龍祖精血所凝),服下後會降下天劫神靈試煉,勝則飛昇機率翻倍、敗則減半,無論成敗都會耗盡真仙丹。",
          "飛昇仙界落在北寒仙域,選定派系前無法離開飛昇台。中土仙域是仙界最強的地域,初飛昇者不要貿然前往。",
          "真仙以上要留意煞氣:擊殺妖獸會累積,滿 10000 時傷害歸零,可服用滅煞丹或到真魔界的洗煞池清空。",
        ]}
      />

      <H2 id="xianjie">仙界進階:隱藏仙域與太乙境</H2>
      <UL
        items={[
          "金源仙域:雲遊四海探索秘境時機緣發現,深處有浮屠塔。",
          "蠻荒異界:集滿金、木、水、火、土五色異星盤(金源仙域妖獸掉落)開啟,四大領地各有地域王。",
          `血肉聖殿:擊敗蠻荒四大地域王後現身,聖殿妖獸有 ${pct(CANTU_DROP_CHANCE)} 機率掉落界域殘圖,隨機開啟輪迴界、真魔界、灰仙界、積菱空境或綠水仙域(抽到已開通的就白費)。`,
          "金仙:真仙修到後期,服下金魂丹(浮屠塔、太上金仙等來源)晉入金仙前期。",
          "太乙:金仙修到後期,浮屠塔第 20 層開啟太乙殿,集齊四大地域王的太乙精魂即可突破。",
        ]}
      />
    </GuideShell>
  );
}
