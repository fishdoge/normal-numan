// 後臺「裝備總表」:從遊戲資料(不讀資料庫)整理每件可裝備道具的數值、取得方式與強度帶,
// 並在「同部位 × 同強度帶」內與中位數比較,標出明顯過強或過弱的裝備,供平衡檢查。
import { ITEMS, XUANTIAN_ARTIFACT_IDS } from "../game/data/items";
import { LOCATIONS, MONSTERS, RECIPES, REGIONS, ELITE_SPAWNS } from "../game/data/world";
import { MISSIONS } from "../game/data/missions";
import { FACTION_SHOP, factionById } from "../game/data/factions";
import { RECIPE_ZONE } from "../game/data/xianExpansion";
import { craftCostOf, forgeMinutesOf } from "../game/data/crafting";
import { zoneById } from "../game/data/geography";
import { REALMS } from "../game/data/realms";
import { KIND_LABEL, EQUIP_SLOTS, type ItemDef } from "../game/types";
import { monsterTierOf, tierRank, tierOfLocation, geoDropsOf } from "../game/engine";

export type GearSourceType = "drop" | "craft" | "shop" | "mission" | "faction" | "secret" | "xuantian";
export interface GearSource {
  type: GearSourceType;
  label: string; // 例:「天狐 · 天狐領地」「煉製」
  detail?: string; // 例:「4%」「11 仙元石 25 極品 · 需圖譜 · 6 小時」
  chance?: number;
}
export interface GearRow {
  id: string;
  name: string;
  kind: string;
  kindLabel: string;
  slot: string;
  element: string | null;
  reqStage: number | null;
  atk: number;
  def: number;
  speed: number;
  extra: string[]; // 其他屬性:靈石倍率、突破加成、移動倍率
  price: number;
  quality: string | null; // 取得時的品質浮動
  tierKey: string;
  tierLabel: string;
  tierRank: number;
  sources: GearSource[];
  notes: string[]; // 資料面的提醒:沒有取得方式、坊市沒有境界門檻
  atkRatio: number | null; // 與同部位、同強度帶中位數的比值
  defRatio: number | null;
  flag: "high" | "low" | null;
}

const GEAR_KINDS = ["artifact", "robe", "treasure", "amulet", "talisman", "pet", "mingqi", "mount"];
export const HIGH_RATIO = 1.8;
export const LOW_RATIO = 0.5;
const MIN_GROUP = 3;

const STAGE_NAME = (stage: number) => REALMS.find((r) => r.stage === stage)?.name.split(" ")[0] ?? `${stage} 階`;
export function tierLabelOf(key: string): string {
  if (key.startsWith("x-")) return `仙界 · ${zoneById(key.slice(2))?.name ?? key.slice(2)}`;
  return STAGE_NAME(Number(key));
}
const minTier = (keys: string[]) =>
  keys.length ? keys.reduce((a, b) => (tierRank(b) < tierRank(a) ? b : a)) : undefined;
const maxTier = (keys: string[]) =>
  keys.length ? keys.reduce((a, b) => (tierRank(b) > tierRank(a) ? b : a)) : undefined;
const stageKey = (stage: number) => String(Math.min(9, Math.max(1, stage)));
const pct = (p: number) => `${Number((p * 100).toFixed(2))}%`;
const fmtStones = (n: number) => n.toLocaleString("zh-TW");

// 妖獸出沒處(一般妖獸、秘境地域王、區域地域王、菁英)
function whereOf(monId: string): string[] {
  const out = new Set<string>();
  for (const l of LOCATIONS) {
    if (l.monsters.includes(monId) || l.lordId === monId || ELITE_SPAWNS[l.id] === monId) out.add(l.name);
  }
  for (const r of REGIONS) if (r.lordId === monId) out.add(`${r.name}(地域王)`);
  return [...out];
}

// 材料的最早產地階層:掉落它的妖獸或可採集它的秘境(取最低)
const materialTierCache = new Map<string, string | undefined>();
function materialTier(id: string): string | undefined {
  if (materialTierCache.has(id)) return materialTierCache.get(id);
  const keys: string[] = [];
  for (const m of MONSTERS) if (m.drops.some((d) => d.id === id)) {
    const k = monsterTierOf(m.id);
    if (k) keys.push(k);
  }
  for (const l of LOCATIONS) if (l.materials.includes(id) || l.herbs.includes(id)) keys.push(tierOfLocation(l));
  const t = minTier(keys);
  materialTierCache.set(id, t);
  return t;
}

function sourcesOf(item: ItemDef): { sources: GearSource[]; tiers: string[] } {
  const sources: GearSource[] = [];
  const tiers: string[] = [];
  let shopTier: string | undefined;
  // 妖獸掉落(含引擎另外追加的跨界道具與坐騎掉落)
  for (const m of MONSTERS) {
    const d = m.drops.find((x) => x.id === item.id) ?? geoDropsOf(m).find((x) => x.id === item.id);
    if (!d) continue;
    const where = whereOf(m.id);
    sources.push({
      type: "drop",
      label: where.length ? `${m.name} · ${where.join("、")}` : m.name,
      detail: pct(d.chance),
      chance: d.chance,
    });
    const k = monsterTierOf(m.id);
    if (k) tiers.push(k);
  }
  // 煉器
  for (const rec of RECIPES.filter((r) => r.result === item.id)) {
    const cost = craftCostOf(rec);
    const forge = forgeMinutesOf(rec);
    const bits = [
      `${fmtStones(cost.stones)} 靈石`,
      cost.materials.map((m) => `${ITEMS.find((i) => i.id === m.id)?.name ?? m.id}×${m.n}`).join("、"),
      rec.dropOnly ? "需圖譜" : "",
      rec.taiyiSoul ? "需太乙精魂" : "",
      cost.baseFail > 0 ? `失敗 ${pct(cost.baseFail)}` : "",
      forge ? `煉 ${forge >= 60 ? `${forge / 60} 小時` : `${forge} 分`}` : "",
    ].filter(Boolean);
    sources.push({ type: "craft", label: "煉製", detail: bits.join(" · ") });
    const zone = RECIPE_ZONE[rec.id];
    const matTiers = rec.materials.map((m) => materialTier(m.id)).filter((k): k is string => !!k);
    tiers.push(zone ? `x-${zone}` : (maxTier(matTiers) ?? stageKey(rec.reqStage ?? 1)));
  }
  // 坊市(與 ActionTabs 的坊市清單同一套條件)
  if (
    ["robe", "amulet", "talisman"].includes(item.kind) &&
    !item.life &&
    !item.lifePct &&
    !item.dropOnly &&
    (item.reqStage ?? 1) <= 8
  ) {
    sources.push({
      type: "shop",
      label: "坊市",
      detail: `${fmtStones(item.price)} 靈石${item.reqStage ? "" : " · 無境界限制"}`,
    });
    shopTier = stageKey(item.reqStage ?? 1);
  }
  // 宗門任務
  for (const ms of MISSIONS.filter((x) => x.item === item.id)) {
    sources.push({ type: "mission", label: `宗門任務 · ${ms.name}` });
    tiers.push(stageKey(ms.reqStage));
  }
  // 派系商店
  for (const e of FACTION_SHOP.filter((x) => x.itemId === item.id)) {
    sources.push({
      type: "faction",
      label: `派系商店${e.faction ? ` · ${factionById(e.faction)?.name ?? e.faction}` : ""}`,
      detail: `${e.merit} 功勳`,
    });
    tiers.push("x-beihan");
  }
  // 玄天仙器煉化
  if (XUANTIAN_ARTIFACT_IDS.has(item.id)) {
    sources.push({ type: "xuantian", label: "玄天仙器煉化(六種隨機一種)", detail: "太乙境 · 25 仙元石 · 失敗 35%" });
    tiers.push("x-huixian");
  }
  // 雲遊秘境:依境界隨機給予法器、法衣、護身符、符籙、靈寵(不受 dropOnly 限制)
  if (["artifact", "robe", "amulet", "talisman", "pet"].includes(item.kind) && item.id !== "jinhundan") {
    sources.push({ type: "secret", label: "雲遊秘境(隨機)", detail: `需 ${STAGE_NAME(item.reqStage ?? 1)}` });
  }
  // 坊市只在沒有其他取得管道時決定強度帶(否則沒設境界的高階裝備會被算成練氣期)
  if (shopTier && !tiers.length) tiers.push(shopTier);
  return { sources, tiers };
}

const median = (xs: number[]) => {
  const v = [...xs].sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : 0;
};

export function buildGearCatalog(): GearRow[] {
  const rows: GearRow[] = ITEMS.filter((i) => GEAR_KINDS.includes(i.kind)).map((item) => {
    const { sources, tiers } = sourcesOf(item);
    const tierKey = minTier(tiers) ?? stageKey(item.reqStage ?? 1);
    const extra = [
      item.stoneMult ? `靈石 ×${item.stoneMult}` : "",
      item.breakBonus ? `突破 +${pct(item.breakBonus)}` : "",
      item.travelMult ? `移動 ×${item.travelMult}` : "",
    ].filter(Boolean);
    const slot = EQUIP_SLOTS.find((s) => s.kinds.includes(item.kind))?.label ?? KIND_LABEL[item.kind];
    const crafted = sources.some((s) => s.type === "craft") && !["mount", "pet", "mingqi"].includes(item.kind);
    const notes: string[] = [];
    if (!sources.length) notes.push("目前沒有任何取得方式");
    else if (sources.every((s) => s.type === "secret")) notes.push("只能從雲遊秘境隨機取得");
    const shop = sources.find((s) => s.type === "shop");
    if (shop && !item.reqStage && (item.atkBonus ?? 0) + (item.defBonus ?? 0) >= 1000) {
      notes.push("坊市沒有境界門檻,低境界即可購買");
    }
    return {
      id: item.id,
      name: item.name,
      kind: item.kind,
      kindLabel: KIND_LABEL[item.kind] ?? item.kind,
      slot,
      element: item.element ?? null,
      reqStage: item.reqStage ?? null,
      atk: item.atkBonus ?? 0,
      def: item.defBonus ?? 0,
      speed: item.speedBonus ?? 0,
      extra,
      price: item.price,
      quality: XUANTIAN_ARTIFACT_IDS.has(item.id) ? "100%~300%" : crafted ? "煉製 ±30%" : null,
      tierKey,
      tierLabel: tierLabelOf(tierKey),
      tierRank: tierRank(tierKey),
      sources,
      notes,
      atkRatio: null,
      defRatio: null,
      flag: null,
    };
  });
  // 同部位 × 同強度帶,與中位數比較(只比有該項屬性的裝備,組內至少 3 件才比)
  const groups = new Map<string, GearRow[]>();
  for (const r of rows) {
    const k = `${r.slot}|${r.tierKey}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  for (const group of groups.values()) {
    for (const stat of ["atk", "def"] as const) {
      const vals = group.filter((r) => r[stat] > 0).map((r) => r[stat]);
      if (vals.length < MIN_GROUP) continue;
      const med = median(vals);
      for (const r of group) {
        if (r[stat] <= 0 || med <= 0) continue;
        const ratio = r[stat] / med;
        if (stat === "atk") r.atkRatio = ratio;
        else r.defRatio = ratio;
      }
    }
    for (const r of group) {
      const ratios = [r.atkRatio, r.defRatio].filter((x): x is number => x !== null);
      if (ratios.some((x) => x >= HIGH_RATIO)) r.flag = "high";
      else if (ratios.length && ratios.every((x) => x <= LOW_RATIO)) r.flag = "low";
    }
  }
  return rows.sort((a, b) => a.tierRank - b.tierRank || a.slot.localeCompare(b.slot) || b.atk + b.def - (a.atk + a.def));
}
