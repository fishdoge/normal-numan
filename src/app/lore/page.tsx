import type { Metadata } from "next";
import GuideShell, { H2, H3, P, UL, Table, GuideLink, type Faq } from "@/components/seo/GuideShell";
import { guideMetadata, guidePage } from "@/lib/seo";
import { REGIONS } from "@/game/data/world";
import { ZONES, WORLD_TIERS } from "@/game/data/geography";
import { FACTIONS } from "@/game/data/factions";
import { SECTS } from "@/game/data/sects";
import { RANK_NPCS } from "@/game/data/ranking";
import { REALMS } from "@/game/data/realms";

const page = guidePage("lore");

export const metadata: Metadata = guideMetadata(page);

const stageName = (st: number) => REALMS.find((r) => r.stage === st)!.name.split(" ")[0];
const zonesOfTier = (tier: string) => ZONES.filter((z) => z.tier === tier);

const faqs: Faq[] = [
  {
    q: "這款遊戲跟小說《凡人修仙傳》有什麼關係?",
    a: "遊戲以忘語的網路小說《凡人修仙傳》為藍本,境界、門派、地名與許多法寶都取材自原著,例如黃楓谷、掩月宗、血色禁地、亂星海、青竹風雲劍與大庚劍陣。仙界的北寒仙域、天庭、輪迴殿等設定延續續作《凡人修仙之仙界篇》,另有部分地域與派系為遊戲自行延伸。",
  },
  {
    q: "遊戲世界分成哪幾個部分?",
    a: "分成人間、靈界、仙界三界。人間有天南越國、血色禁地、亂星海、大晉皇朝;靈界有風元、雷鳴、血天三大陸與靈環界;仙界有中土、北寒、金源、蠻荒等仙域,其中多處是需要解鎖的隱藏地域。",
  },
  {
    q: "韓立會出現在遊戲裡嗎?",
    a: "會。修仙榜上除了玩家,還有韓立、南宮婉、銀月、紫靈仙子、厲飛雨、張鐵等原著人物與玩家同榜競逐。",
  },
  {
    q: "仙界五大派系有什麼差別?",
    a: "天庭坐鎮中土仙域、偏重防禦與傳送;輪迴殿擅長穿梭界壁;蠻荒勢力肉身強橫;九幽修羅以煞入道;真魔聖域以戰養戰。每個派系有自己的領地、主城與加成,飛昇仙界時擇定。",
  },
  {
    q: "恆紀年是什麼?",
    a: "恆紀年是全伺服器共用的世界時間,與壽元同樣以 1 小時真實時間等於 1 年的比例前進,每 100 年為一紀。角色創建當下的恆紀年會記在道籍上。",
  },
];

export default function LorePage() {
  return (
    <GuideShell
      page={page}
      faqs={faqs}
      toc={[
        { id: "origin", label: "故事起點:天南越國" },
        { id: "three-realms", label: "三界:人間、靈界、仙界" },
        { id: "regions", label: "各地域介紹" },
        { id: "sects", label: "越國五大門派" },
        { id: "factions", label: "仙界五大派系" },
        { id: "characters", label: "原著人物與修仙榜" },
        { id: "time", label: "恆紀年與天地靈氣" },
      ]}
      lead={
        <P>
          這是一個「凡人也能問道長生」的世界。遊戲取材自忘語小說《凡人修仙傳》:沒有絕世資質的少年,從天南越國的小門派起步,在血色禁地、亂星海與大晉皇朝闖蕩,最終飛昇靈界與仙界。玩家走的正是這條路,只是主角換成了你自己的道號。
        </P>
      }
    >
      <H2 id="origin">故事起點:天南越國</H2>
      <P>
        每位玩家都從人間的<b>天南 · 越國</b>起步。{REGIONS.find((r) => r.id === "tiannan")!.desc}
        新手在彩霞山、黑風嶺等秘境獵殺妖獸;人間後續的血色禁地、亂星海、大晉皇朝依序需要結丹、元嬰、化神期的修為(可越一階進入)。
      </P>

      <H2 id="three-realms">三界:人間、靈界、仙界</H2>
      <P>
        世界分為三界,彼此以界壁隔絕。練氣到煉虛在人間修行,突破合體期時飛昇靈界(落在風元大陸),渡劫成功後飛昇仙界(落在北寒仙域)。想回到下界,要用破界珠或逆星盤穿越界壁,而且只能停留有限的時間。
      </P>
      <Table
        head={["界", "地域"]}
        rows={WORLD_TIERS.map((t) => [
          t.name,
          zonesOfTier(t.id)
            .map((z) => (z.unlockFlag ? `${z.name}(需解鎖)` : z.name))
            .join("、"),
        ])}
      />
      <P>
        同一地域內切換秘境不花時間;前往其他地域要「飛遁」,依航路花真實時間趕路,坐騎可以縮短路程。詳細規則見
        <GuideLink slug="systems">遊戲系統介紹</GuideLink>。
      </P>

      <H2 id="regions">各地域介紹</H2>
      <Table
        head={["地域", "需求境界", "介紹"]}
        rows={REGIONS.map((r) => [r.name, stageName(r.reqStage), r.desc])}
      />
      <H3>隱藏地域怎麼開啟</H3>
      <UL
        items={ZONES.filter((z) => z.unlockHint).map((z) => (
          <>
            <b>{z.name}</b>:{z.unlockHint}
          </>
        ))}
      />

      <H2 id="sects">越國五大門派</H2>
      <P>原著中越國有七大修仙門派,遊戲依五行取其五,每位玩家開局時擇一拜入:</P>
      <UL
        items={SECTS.map((s) => (
          <>
            <b>
              {s.name}({s.element})
            </b>
            :{s.desc}
          </>
        ))}
      />
      <P>
        門派也是玩家社群的單位:同門可以共用宗門倉庫、在宗門仙境停泊修煉,並一起把門派從微型宗門晉升到仙宮。玩法細節見
        <GuideLink slug="modes">遊戲模式</GuideLink>。
      </P>

      <H2 id="factions">仙界五大派系</H2>
      <P>飛昇仙界後,真仙必須在五大派系中擇一投靠,選定前無法離開飛昇台。各派系有自己的領地與主城:</P>
      <Table
        head={["派系", "立場", "主城", "簡介"]}
        rows={FACTIONS.map((f) => [f.name, f.stance, f.city, f.desc])}
      />

      <H2 id="characters">原著人物與修仙榜</H2>
      <P>修仙榜上,玩家與原著人物同榜競逐。以下是榜上的原著人物與其稱號:</P>
      <UL
        items={RANK_NPCS.map((n) => (
          <>
            <b>{n.name}</b>:{n.title}
          </>
        ))}
      />

      <H2 id="time">恆紀年與天地靈氣</H2>
      <P>
        全伺服器共用一條世界時間「恆紀年」,每 1 小時真實時間前進 1 年、每 100
        年為一紀,只會單調前進。天地間的靈氣也會流轉:全服天氣每 12 小時(台灣時間 0 點與 12
        點)更換一次,五行天氣會讓同屬性傷害提升、被剋屬性削弱,偶爾出現的雷劫與煞氣天氣則會壓制一般仙法。
      </P>
    </GuideShell>
  );
}
