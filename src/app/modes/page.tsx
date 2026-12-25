import type { Metadata } from "next";
import GuideShell, { H2, P, UL, Table, GuideLink, type Faq } from "@/components/seo/GuideShell";
import { guideMetadata, guidePage } from "@/lib/seo";
import { REALMS } from "@/game/data/realms";
import { SECT_TIERS } from "@/game/data/sectTiers";
import { ELITE_SPAWN_CHANCE } from "@/game/data/world";
import { WISH_CATEGORIES, WISH_MAX_LEN } from "@/game/data/wish";
import { SECT_STAGE_BONUS, SECT_MULT_CAP } from "@/game/engine";
import { PVP_DAMAGE_MULT, PVP_TURN_SECONDS } from "@/game/pvpEngine";
import {
  AMBUSH_CHANCE,
  MERIT_HOME_KILL,
  MERIT_GUARD_KILL,
  RECALL_COOLDOWN_HOURS,
  CHANGE_COOLDOWN_DAYS,
} from "@/game/data/factions";

const page = guidePage("modes");

export const metadata: Metadata = guideMetadata(page);

const pct = (x: number) => `${Math.round(x * 100)}%`;
const stageName = (st: number) => REALMS.find((r) => r.stage === st)!.name.split(" ")[0];

const faqs: Faq[] = [
  {
    q: "凡人修仙傳文字遊戲有 PvP 嗎?",
    a: `有。持有通天令的真仙可以在通天閣與在線玩家即時對戰,雙方輪流出牌,每回合 ${PVP_TURN_SECONDS} 秒,PvP 傷害為一般戰鬥的 ${pct(PVP_DAMAGE_MULT)}。仙界派系之間也有領地衝突,在敵對派系領地狩獵會遭巡守截殺。`,
  },
  {
    q: "可以跟朋友一起玩嗎?",
    a: `可以拜入同一個宗門。同門共用宗門倉庫、一起在宗門仙境修煉,並一起累積貢獻把宗門晉升到更高等級;宗門裡在世的高境界同門越多,全宗門的戰鬥傷害越高,最高 ×${SECT_MULT_CAP}。全服另有公開的對話集可以聊天。`,
  },
  {
    q: "浮屠塔是什麼?",
    a: "浮屠塔是金源仙域深處的無盡挑戰,每層的幻象太歲天尊都更強,記錄個人最高通關層數並有專屬排行榜。每 5 層必得天仙丹、每 10 層必得金魂丹,登上第 20 層會開啟突破太乙境用的太乙殿。",
  },
  {
    q: "角色死掉了怎麼辦?",
    a: "壽元耗盡或道隕後可以選擇轉世重修,清檔從頭再來;也可以使用一次付費的「向仙班祈禱」原地復活並保留全部進度,每個帳號終身限用一次。",
  },
  {
    q: "有排行榜嗎?",
    a: "有四大排行榜:修仙榜(境界、仙靈力、修為綜合排序,與韓立等原著人物同榜)、修為榜、浮屠塔榜與獵殺榜,都可以搜尋道號並查看玩家的境界與裝備。",
  },
];

export default function ModesPage() {
  return (
    <GuideShell
      page={page}
      faqs={faqs}
      toc={[
        { id: "hunt", label: "秘境狩獵與採集" },
        { id: "wander", label: "雲遊四海" },
        { id: "boss", label: "地域王、菁英與天劫試煉" },
        { id: "futu", label: "浮屠塔(無盡挑戰)" },
        { id: "pvp", label: "通天閣 PvP" },
        { id: "sect", label: "宗門合作" },
        { id: "faction", label: "仙界派系與領地" },
        { id: "social", label: "交易行、排行榜、對話集與祈願冊" },
        { id: "death", label: "轉世重修與復活" },
      ]}
      lead={
        <P>
          《凡人修仙傳》文字修仙 RPG
          以單人修煉為主線,隨著境界提升會陸續開啟挑戰型玩法、玩家對戰與宗門合作。以下依解鎖順序介紹每一種遊戲模式;基本操作請先看
          <GuideLink slug="gameplay">遊戲玩法</GuideLink>。
        </P>
      }
    >
      <H2 id="hunt">秘境狩獵與採集(全境界)</H2>
      <P>
        遊戲最核心的模式。在所在地域選一處秘境,「獵殺妖獸」進入符寶卡牌戰鬥,勝利得修為、靈石、材料、秘笈與裝備;「採集靈材」收集煉器煉丹的材料與仙草,但有機率遭妖獸襲擊。每種妖獸遭遇後會錄入妖獸圖鑑。
      </P>

      <H2 id="wander">雲遊四海</H2>
      <P>
        花費壽元與靈石出外雲遊,隨機觸發各種際遇:永久提升氣血、攻擊、防禦或速度,誤入上古秘境得到秘笈與裝備,甚至發現隱藏的金源仙域;也有極小機率撞上強大的太上金仙,或時運不濟弄丟一點先前的加成。
      </P>

      <H2 id="boss">地域王、菁英與天劫試煉</H2>
      <UL
        items={[
          "地域王:每次狩獵有機率遭遇該地域的地域王(一般區域約 2~3%,蠻荒異界 3~5%),掉落稀有裝備、滕符與突破材料。",
          `菁英小 BOSS:大乘期秘境另有 ${pct(ELITE_SPAWN_CHANCE)} 機率出現,各有閃避或三倍重擊特技。`,
          "天劫試煉:渡劫期服下真仙丹後,天劫神靈降臨,勝負直接決定這次飛昇的成功率翻倍或減半。",
        ]}
      />

      <H2 id="futu">浮屠塔(真仙以上)</H2>
      <P>
        位於金源仙域深處的連續挑戰。每層的幻象太歲天尊都比上一層更強,每次進場還會隨機免疫一種五行的傷害,並定期淨化自身負面狀態。獎勵靈石隨層數遞增,每
        5 層必得天仙丹、每 10 層必得金魂丹,第 20 層開啟太乙殿,通關層數另有浮屠塔榜排名。
      </P>

      <H2 id="pvp">通天閣 PvP(真仙以上)</H2>
      <P>
        使用通天令後永久開啟通天閣,可向在線的真仙道友發起即時對戰。雙方輪流出手,每回合{" "}
        {PVP_TURN_SECONDS} 秒,輪到你時法力回滿;PvP 傷害為一般戰鬥的 {pct(PVP_DAMAGE_MULT)}
        ,符寶連攜、五行相剋與狀態效果規則與一般戰鬥相同。
      </P>

      <H2 id="sect">宗門合作</H2>
      <P>宗門是遊戲的核心玩法之一,同門之間有實際的合作收益:</P>
      <UL
        items={[
          `宗門戰力:同宗門(含自己)在世的高境界修士越多,全宗門的戰鬥傷害越高,總倍率最高 ×${SECT_MULT_CAP}。`,
          "宗門仙境:把角色停泊在仙境,每小時自動增長修為,離線也持續累積;精力回滿會自動出關,把位置讓給同門。",
          "宗門倉庫:同門共用道具與素材。",
          "宗門任務:執事堂發布獵殺與繳納任務,獎勵靈石、修為與物品。",
          `宗門晉升:累積貢獻靈石與素材,從${SECT_TIERS[0].name}一路晉升到${SECT_TIERS[SECT_TIERS.length - 1].name},等級越高同門上限與仙境位置越多。`,
        ]}
      />
      <Table
        caption="每位在世同門提供的宗門傷害加成"
        head={["同門境界", "每位加成"]}
        rows={Object.entries(SECT_STAGE_BONUS).map(([st, v]) => [
          stageName(Number(st)),
          `+${pct(v)}`,
        ])}
      />
      <Table
        caption="宗門等級"
        head={["等級", "同門上限", "仙境位置"]}
        rows={SECT_TIERS.map((t) => [t.name, t.memberCap, t.dwellingSlots])}
      />

      <H2 id="faction">仙界派系與領地(真仙以上)</H2>
      <P>
        飛昇仙界時擇定天庭、輪迴殿、蠻荒勢力、九幽修羅、真魔聖域其中一派,入派即開通本派領地的航路。在本派領地擊殺妖獸得{" "}
        {MERIT_HOME_KILL} 點功勳;在敵對派系領地狩獵、採集會遭派系巡守截殺(敵對{" "}
        {pct(AMBUSH_CHANCE.hostile ?? 0)}、死敵 {pct(AMBUSH_CHANCE.enemy ?? 0)}),擊殺巡守得{" "}
        {MERIT_GUARD_KILL} 點功勳。功勳可在派系商店兌換破界珠、逆星盤與派系坐騎;歸宗令每{" "}
        {RECALL_COOLDOWN_HOURS} 小時可瞬移回本派主城一次。改投他派功勳歸零,{CHANGE_COOLDOWN_DAYS}{" "}
        天內不能再換。各派背景見<GuideLink slug="lore">背景介紹</GuideLink>。
      </P>

      <H2 id="social">交易行、排行榜、對話集與祈願冊</H2>
      <UL
        items={[
          "交易行:全服玩家自由掛賣與購買物品,以靈石結算。",
          "排行榜:修仙榜、修為榜、浮屠塔榜、獵殺榜四大榜單,可搜尋道號查看玩家資訊。",
          "對話集:全服共用的公開聊天室,還能 @ 標記自己的裝備讓同道查看屬性。",
          `祈願冊:選擇分類(${WISH_CATEGORIES.map((c) => c.zh).join(" / ")})寫下 ${WISH_MAX_LEN} 字內的願望,供奉靈石後送出,向開發團隊許願新內容。`,
        ]}
      />

      <H2 id="death">轉世重修與復活</H2>
      <P>
        壽元耗盡即道隕,這是遊戲重要的風險設計。道隕後可以選擇「轉世重修」清檔從頭再來,或使用一次付費的「向仙班祈禱」原地復活,保留修為、境界、裝備與庫存,每個帳號終身限用一次。
      </P>
    </GuideShell>
  );
}
