"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  useGame,
  statsOf,
  learnYears,
  techLevelOf,
  techPowerMult,
  MAX_TECH_LEVEL,
  ENERGY_COST,
  Tab,
  effectivePouch,
  pouchMinFor,
  POUCH_MAX_COPIES,
  ownedCopiesOf,
  BASIC_CARD_MIN,
  monsterHpOf,
  monsterAtkOf,
  geoDropsOf,
  blackMarketBlockReason,
} from "@/game/store";
import { MONSTERS, RECIPES } from "@/game/data/world";
import {
  craftCostOf,
  failChanceFinal,
  PITY_STEP,
  DIVINE_RECIPE_IDS,
  TAIYI_SOUL_IDS,
  XUANTIAN_FAIL,
  XUANTIAN_FORGE_MINUTES,
  XUANTIAN_STONES,
  XUANTIAN_ELEMENTS,
  forgeMinutesOf,
  isDivineItem,
} from "@/game/data/crafting";
import { ITEMS, itemById, isXuantianArtifact } from "@/game/data/items";
import { REALMS } from "@/game/data/realms";
import { SECTS } from "@/game/data/sects";
import { techById } from "@/game/data/techniques";
import { BLACK_MARKET_CATALOG, TIANTING_DONATION_USD, TIANTING_ITEM_ID } from "@/game/data/blackMarket";
import { WEATHER_KINDS, WEATHER_INFO, weatherEffectText } from "@/game/data/weather";
import { ITEM_SECTIONS } from "@/game/data/itemSections";
import {
  ELEMENT_COLOR,
  ItemKind,
  ItemDef,
  formatStones,
  isXianItem,
  XIAN_ITEM_COLOR,
  nameColorOf,
  formatHp,
  STONE_UNITS,
} from "@/game/types";
import { useT } from "@/i18n/useT";
import type { DictKey } from "@/i18n/dict";
import { itemDisplayName, itemDisplayDesc, itemStatLine } from "@/i18n/itemText";
import { monsterDisplayName, monsterDisplayDesc } from "@/i18n/monsterText";
import { techDisplayName, techDisplayDesc, techDisplayEffect } from "@/i18n/techText";
import { recipeDisplayDesc } from "@/i18n/worldText";
import { realmDisplayName } from "@/i18n/realmText";
import { sectDisplayName } from "@/i18n/sectText";
import { kindLabel, elementLabel } from "@/i18n/labelText";
import StoneAmount from "./StoneAmount";
import Tooltip from "./Tooltip";
import TengfuPanel from "./TengfuPanel";

// 道具名稱標色:玄天仙器維持原本的流動漸層特效(優先),其餘達真仙品級需求的道具一律標紫,兩者皆非則不特別上色
const itemNameColor = (item: Pick<ItemDef, "reqStage">, xuantian: boolean) =>
  xuantian ? "text-xuantian" : isXianItem(item) ? XIAN_ITEM_COLOR : "";

export default function ActionTabs() {
  // 分頁狀態提到 store,讓道籍面板的「宗門」按鈕也能切換過來
  const tab = useGame((x) => x.activeTab);
  const setTab = useGame((x) => x.setActiveTab);
  const tt = useT(); // 命名為 tt,避免與下方 tabs.map(([t, label]) => ...) 的頁籤代號變數 t 衝突
  const tabs: [Tab, string][] = [
    ["bag", tt("tabBag")],
    ["tengfu", tt("tabTengfu")],
    ["tech", tt("tabTech")],
    ["craft", tt("tabCraft")],
    ["market", tt("tabMarket")],
    ["trade", tt("tabTrade")],
    ["dex", tt("tabDex")],
    ["wanling", tt("tabWanling")],
    ["rank", tt("tabRank")],
  ];
  return (
    <div className="panel flex flex-col min-h-0 h-full">
      {/* 5.0 版:分段式頁籤,選中者玉青底 */}
      <div className="seg-tabs shrink-0" role="tablist">
        {tabs.map(([t, label]) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`seg-tab ${tab === t ? "seg-tab-on" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
      {tab === "tengfu" && <TengfuPanel />}
      {tab === "bag" && <BagTab />}
      {tab === "tech" && <TechTab />}
      {tab === "craft" && <CraftTab />}
      {tab === "market" && <MarketTab />}
      {tab === "trade" && <TradeTab />}
      {tab === "dex" && <DexTab />}
      {tab === "wanling" && <WanlingTab />}
      {tab === "rank" && <RankTab />}
      </div>
    </div>
  );
}

// 儲物袋分類(全站共用,見 src/game/data/itemSections.ts):坊市/黑市/交易行/混沌萬靈榜/宗門倉庫皆採同一份分類
const BAG_SECTIONS = ITEM_SECTIONS;

const EQUIPPABLE: ItemKind[] = [
  "artifact",
  "robe",
  "treasure",
  "amulet",
  "talisman",
  "pet",
  "mingqi",
  "mount",
];

function BagTab() {
  const s = useGame((x) => x.save)!;
  const act = useGame((x) => x.act);
  const busy = useGame((x) => x.busy);
  const lang = useGame((x) => x.language);
  const t = useT();
  const entries = Object.entries(s.inventory);
  const [filter, setFilter] = useState<DictKey | "filterAll">("filterAll");
  const [pouchAmount, setPouchAmount] = useState(1000);
  const [qitianOpen, setQitianOpen] = useState(false);
  const hasPouch = (s.inventory["qiankun_dai"] ?? 0) > 0;
  if (entries.length === 0) return <p className="text-faded text-sm">{t("bagEmpty")}</p>;

  const equippedIds = [
    s.equippedWeapon,
    s.equippedRobe ?? s.equippedArmor,
    s.equippedAmulet,
    s.equippedTalisman,
    s.equippedPet,
    s.equippedMing,
    s.equippedMount,
  ];

  const row = ([id, n]: [string, number]) => {
    const item = itemById(id);
    const equipped = equippedIds.includes(id);
    const xuantian = isXuantianArtifact(id);
    const divine = isDivineItem(id); // 5.4 版:道祖神念符與玄天仙器同為神器,紫框紫字
    const statLine = itemStatLine(item, t, lang);
    const nameSpan = (
      <span className={`${itemNameColor(item, xuantian || divine)}${statLine ? " cursor-help underline decoration-dotted decoration-faded/40 underline-offset-2" : ""}`}>
        {itemDisplayName(item, lang)}
      </span>
    );
    return (
      <div
        key={id}
        className={`flex items-center justify-between border rounded-sm p-2.5 ${xuantian || divine ? "border-fuchsia-400/50" : "border-faded/20"}`}
      >
        <div className="min-w-0">
          <span className="font-bold">
            {statLine ? <Tooltip content={statLine}>{nameSpan}</Tooltip> : nameSpan}{" "}
            <span className="text-faded font-normal">×{n}</span>
            <span className="chip ml-2 text-faded/80 border-faded/30">{kindLabel(item.kind, lang)}</span>
            {item.element && (
              <span className={`chip ml-2 ${ELEMENT_COLOR[item.element]}`}>{item.element}</span>
            )}
            {xuantian && <span className="chip ml-2 text-xuantian border-fuchsia-400/50">{t("xuantianTag")}</span>}
            {divine && <span className="chip ml-2 text-xuantian border-fuchsia-400/50">{t("divineFilter")}</span>}
            {equipped && <span className="chip ml-2 text-gold border-gold/50">{t("equippedTag")}</span>}
            {item.kind === "manual" && item.teaches && (
              <span className="chip ml-2 text-azure border-azure/50">
                {t("learnYearsTag").replace("{n}", String(learnYears(item.teaches)))}
              </span>
            )}
          </span>
          <p className="text-xs text-faded">{itemDisplayDesc(item, lang)}</p>
          {statLine && <p className="text-xs text-cream/80 mt-0.5 font-mono">{statLine}</p>}
          {id === "qitianpan" && qitianOpen && (
            <div className="mt-1.5">
              <p className="text-xs text-fuchsia-300">{t("qitianPickTitle")}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {WEATHER_KINDS.map((k) => (
                  <button
                    key={k}
                    className="btn text-xs"
                    disabled={busy}
                    title={weatherEffectText(k)}
                    onClick={() => {
                      setQitianOpen(false);
                      act("useItem", { itemId: id, weather: k });
                    }}
                  >
                    {WEATHER_INFO[k].name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex gap-1.5 shrink-0 ml-3">
          {(item.kind === "pill" || item.kind === "herb") && (
            <button className="btn" disabled={busy} onClick={() => act("useItem", { itemId: id })}>
              {t("btnUse")}
            </button>
          )}
          {item.kind === "special" && item.xianli && (
            <button className="btn" disabled={busy} onClick={() => act("useItem", { itemId: id })}>
              {t("btnRefine")}
            </button>
          )}
          {item.kind === "special" && id === "jinhundan" && (
            <button
              className="btn border-gold/60 text-gold"
              disabled={busy}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnUseAscendGold")}
            </button>
          )}
          {item.kind === "special" && id === "xiantian_zaohuadan" && (
            <button
              className="btn border-gold/60 text-gold"
              disabled={busy}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnUseAscendVoid")}
            </button>
          )}
          {item.kind === "special" && id === "zenglingzhu" && (
            <span className="chip text-fuchsia-400 border-fuchsia-400/50 self-center">
              {t("useInTechTab")}
            </span>
          )}
          {item.kind === "special" && id === "lianshenshu" && (
            <button
              className="btn border-gold/60 text-gold"
              disabled={busy}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnUseLianshen")}
            </button>
          )}
          {item.kind === "special" && item.mapEncounter && (
            <button
              className="btn border-fuchsia-400/60 text-fuchsia-300"
              disabled={busy || !!s.combat}
              title={s.combat ? t("talismanPouchInCombatNote") : ""}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnEnterMapDungeon")}
            </button>
          )}
          {item.kind === "special" && id === "jieyu_cantu" && (
            <button
              className="btn border-fuchsia-400/60 text-fuchsia-300"
              disabled={busy || !!s.combat}
              title={s.combat ? t("talismanPouchInCombatNote") : ""}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnOpenCantu")}
            </button>
          )}
          {item.kind === "special" && ["beilidan", "xuantian_faguo", "tianming_guo"].includes(id) && (
            <button
              className="btn border-fuchsia-400/60 text-fuchsia-300"
              disabled={busy}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnUse")}
            </button>
          )}
          {item.kind === "special" && id === "qitianpan" && (
            <button
              className="btn border-fuchsia-400/60 text-fuchsia-300"
              disabled={busy}
              onClick={() => setQitianOpen((v) => !v)}
            >
              {t("btnUseQitian")}
            </button>
          )}
          {item.kind === "special" && id === "tongtian_ling" && (
            <button
              className="btn border-fuchsia-400/60 text-fuchsia-300"
              disabled={busy}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnOpenTongtian")}
            </button>
          )}
          {item.kind === "special" &&
            !item.xianli &&
            !item.mapEncounter &&
            ![
              "jinhundan",
              "xiantian_zaohuadan",
              "zenglingzhu",
              "lianshenshu",
              "tongtian_ling",
              "jieyu_cantu",
              "beilidan",
              "xuantian_faguo",
              "tianming_guo",
              "qitianpan",
            ].includes(id) && (
              <span className="chip text-fuchsia-400 border-fuchsia-400/50 self-center">
                {t("autoOnCondition")}
              </span>
            )}
          {item.kind === "recipe" && (
            <button
              className="btn border-azure/60 text-azure"
              disabled={busy}
              onClick={() => act("useItem", { itemId: id })}
            >
              {t("btnStudyBlueprint")}
            </button>
          )}
          {item.kind === "tactic" &&
            (s.combat ? (
              <button
                className="btn border-jade/60 text-jade"
                disabled={busy}
                onClick={() => act("useTacticCard", { itemId: id })}
              >
                {t("btnPlayTactic")}
              </button>
            ) : (
              <span className="chip self-center text-faded/70">{t("tacticOnlyInCombat")}</span>
            ))}
          {item.kind === "manual" && item.teaches && s.learned.includes(item.teaches) ? (
            // 已學會此仙法:秘笈的用途變成「複製符寶副本」,不佔用修習中的名額,達份數上限則無按鈕可按
            ownedCopiesOf(s, item.teaches) >= POUCH_MAX_COPIES ? (
              <span className="chip self-center text-faded/70">{t("manualAtCopyCap")}</span>
            ) : (
              <button className="btn" disabled={busy} onClick={() => act("useItem", { itemId: id })}>
                {t("btnDuplicateCard")}
              </button>
            )
          ) : (
            item.kind === "manual" && (
              <button
                className="btn"
                disabled={busy || !!s.learning}
                title={s.learning ? t("learningOther") : ""}
                onClick={() => act("useItem", { itemId: id })}
              >
                {s.learning ? t("btnStudying") : t("btnStartStudy")}
              </button>
            )
          )}
          {EQUIPPABLE.includes(item.kind) && !equipped && (
            <button className="btn" disabled={busy} onClick={() => act("equip", { itemId: id })}>
              {item.kind === "pet" ? t("btnAdoptPet") : t("btnEquip")}
            </button>
          )}
          {item.kind !== "special" && item.kind !== "recipe" && (
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={() => act("sell", { itemId: id })}
            >
              {t("btnSell").replace("{n}", String(Math.max(1, Math.floor(item.price * 0.6))))}
            </button>
          )}
        </div>
      </div>
    );
  };

  // 只列出儲物袋內實際有東西的分類,避免出現空分類按鈕
  const availableSections = BAG_SECTIONS.filter(([, kinds]) =>
    entries.some(([id]) => kinds.includes(itemById(id).kind)),
  );
  const sectionsToShow =
    filter === "filterAll" ? availableSections : availableSections.filter(([key]) => key === filter);

  return (
    <div className="space-y-2">
      {hasPouch && (
        <div className="border border-fuchsia-400/40 bg-fuchsia-400/5 rounded-sm p-3">
          <div className="flex items-baseline justify-between flex-wrap gap-2">
            <span className="font-bold text-fuchsia-300">{t("pouchTitle")}</span>
            <span className="text-sm font-mono text-fuchsia-300">
              <StoneAmount n={s.pouchStones ?? 0} />
            </span>
          </div>
          <p className="text-xs text-faded mt-1">{t("pouchDesc")}</p>
          <div className="mt-2 flex flex-wrap gap-2 items-center">
            <input
              type="number"
              min={1}
              value={pouchAmount}
              onChange={(e) => setPouchAmount(Math.max(1, +e.target.value || 1))}
              className="w-32 bg-smoke border border-faded/30 rounded-sm px-2 py-1.5 text-sm text-parchment"
            />
            <button
              className="btn"
              disabled={busy || s.stones < pouchAmount}
              onClick={() => act("depositPouch", { amount: pouchAmount })}
            >
              {t("pouchDepositBtn")}
            </button>
            <button
              className="btn"
              disabled={busy || (s.pouchStones ?? 0) < pouchAmount}
              onClick={() => act("withdrawPouch", { amount: pouchAmount })}
            >
              {t("pouchWithdrawBtn")}
            </button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 pb-1">
        <button
          onClick={() => setFilter("filterAll")}
          className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
            filter === "filterAll"
              ? "border-gold bg-gold/15 text-gold"
              : "border-faded/30 text-faded hover:text-cream"
          }`}
        >
          {t("filterAll")}
        </button>
        {availableSections.map(([key]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
              filter === key
                ? "border-gold bg-gold/15 text-gold"
                : "border-faded/30 text-faded hover:text-cream"
            }`}
          >
            {t(key).replace(/\s/g, "")}
          </button>
        ))}
      </div>
      {sectionsToShow.map(([key, kinds]) => {
        const group = entries.filter(([id]) => kinds.includes(itemById(id).kind));
        if (!group.length) return null;
        return (
          <div key={key}>
            <div className="divider">{t(key)}</div>
            <div className="space-y-2">{group.map(row)}</div>
          </div>
        );
      })}
    </div>
  );
}

function TechTab() {
  const s = useGame((x) => x.save)!;
  const act = useGame((x) => x.act);
  const busy = useGame((x) => x.busy);
  const lang = useGame((x) => x.language);
  const t = useT();
  const zenglingzhu = s.inventory["zenglingzhu"] ?? 0;
  const pouch = effectivePouch(s);
  const pouchMin = pouchMinFor(s);
  const inCombat = !!s.combat;
  // 3.11 版新增:仙法分頁拆成「百寶袋」(符寶袋內容調整)跟「修練」(修習中進度 + 增靈珠強化)
  // 兩個子頁籤,不再一次全部堆在同一頁。
  const [techView, setTechView] = useState<"pouch" | "cultivate">("pouch");
  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        <button
          className={`btn ${techView === "pouch" ? "border-gold text-gold bg-gold/10" : ""}`}
          onClick={() => setTechView("pouch")}
        >
          {t("techViewPouch")}
        </button>
        <button
          className={`btn ${techView === "cultivate" ? "border-gold text-gold bg-gold/10" : ""}`}
          onClick={() => setTechView("cultivate")}
        >
          {t("techViewCultivate")}
        </button>
      </div>

      {techView === "pouch" && (
      <div className="border border-gold/30 bg-gold/5 rounded-sm p-3">
        <div className="flex items-baseline justify-between mb-1">
          <span className="font-bold text-gold text-[22px]">{t("talismanPouchTitle")}</span>
          <span className="text-[18px] font-mono text-faded">
            {t("talismanPouchCountLine")
              .replace("{n}", String(pouch.length))
              .replace("{min}", String(pouchMin))}
          </span>
        </div>
        <p className="text-[18px] text-faded mb-2">{t("talismanPouchDesc")}</p>
        {inCombat && <p className="text-[18px] text-vermillion mb-2">{t("talismanPouchInCombatNote")}</p>}
        {(() => {
          // 基礎卡片(法器攻擊/法術攻擊,與生俱來)跟真正修習來的仙法分開列,兩者都能調整符寶袋張數
          const baseCards = s.learned.filter((id) => techById(id).innate);
          const studiedTechs = s.learned.filter((id) => !techById(id).innate);
          const row = (id: string) => {
            const tech = techById(id);
            const count = pouch.filter((p) => p === id).length;
            const owned = ownedCopiesOf(s, id);
            const atMax = count >= owned;
            // 基礎卡片各至少 BASIC_CARD_MIN 張(4.2 版)
            const basicAtMin = tech.innate && count <= BASIC_CARD_MIN;
            const atMin = pouch.length <= pouchMin || basicAtMin;
            return (
              <div key={id} className="flex items-center justify-between gap-2 text-[20px]">
                <span className={ELEMENT_COLOR[tech.element]}>
                  <Tooltip
                    content={[
                      `【${elementLabel(tech.element, lang)}】`,
                      t("techPowerLine")
                        .replace("{power}", (tech.power * techPowerMult(techLevelOf(s, id))).toFixed(1))
                        .replace("{mp}", String(tech.mpCost)),
                      techDisplayEffect(tech, lang) ? `${t("techEffectLabel")}:${techDisplayEffect(tech, lang)}` : techDisplayDesc(tech, lang),
                    ].join(" · ")}
                  >
                    <span className="cursor-help underline decoration-dotted decoration-faded/40 underline-offset-2">
                      {techDisplayName(tech, lang)}
                    </span>
                  </Tooltip>
                  <span className="text-faded ml-1 text-[18px]">
                    ({tech.mpCost}
                    {tech.soloOnly ? ` · ${t("talismanPouchSoloTag")}` : ""})
                  </span>
                  {!tech.innate && (
                    <span className="chip ml-1.5 text-[18px] text-faded/80 border-faded/30">
                      {t("talismanPouchOwnedTag").replace("{n}", String(owned))}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    className="chip text-[18px] hover:text-gold px-2"
                    disabled={busy || inCombat || count === 0 || atMin}
                    title={basicAtMin ? t("talismanPouchBasicMinNote").replace("{n}", String(BASIC_CARD_MIN)) : ""}
                    onClick={() => act("pouchAdjust", { techId: id, delta: -1 })}
                  >
                    −
                  </button>
                  <span className="font-mono text-[18px] w-4 text-center">{count}</span>
                  <button
                    className="chip text-[18px] hover:text-gold px-2"
                    disabled={busy || inCombat || atMax}
                    title={
                      atMax
                        ? tech.innate
                          ? t("talismanPouchMaxCopiesNote").replace("{n}", String(POUCH_MAX_COPIES))
                          : t("talismanPouchOwnedCapNote")
                              .replace("{n}", String(owned))
                              .replace("{max}", String(POUCH_MAX_COPIES))
                        : ""
                    }
                    onClick={() => act("pouchAdjust", { techId: id, delta: 1 })}
                  >
                    ＋
                  </button>
                </div>
              </div>
            );
          };
          return (
            <>
              <p className="text-[16px] tracking-[0.2em] text-faded/60 uppercase mb-1">
                {t("talismanPouchBaseCardsTitle")}
                <span className="normal-case tracking-normal ml-2 text-faded/80">
                  {t("talismanPouchBasicMinNote").replace("{n}", String(BASIC_CARD_MIN))}
                </span>
              </p>
              <div className="space-y-1.5 mb-3">{baseCards.map(row)}</div>
              <p className="text-[16px] tracking-[0.2em] text-faded/60 uppercase mb-1">
                {t("talismanPouchTechsTitle")}
              </p>
              <div className="space-y-1.5">
                {studiedTechs.length === 0 ? (
                  <p className="text-[18px] text-faded">{t("techNoneLearned")}</p>
                ) : (
                  studiedTechs.map(row)
                )}
              </div>
              {studiedTechs.length > 0 && (
                <p className="text-[17px] text-faded/70 mt-2 leading-relaxed">{t("talismanPouchDupHint")}</p>
              )}
            </>
          );
        })()}
      </div>
      )}

      {techView === "cultivate" && (
      <>
      <div className="flex items-center justify-between">
        <p className="text-xs text-faded">{t("techCapNote")}</p>
        <span className="chip text-fuchsia-400 border-fuchsia-400/50">
          {itemDisplayName(itemById("zenglingzhu"), lang)} ×{zenglingzhu}
        </span>
      </div>
      {s.learning && (
        <div className="border border-azure/40 bg-azure/5 rounded-sm p-3">
          <div className="flex items-baseline justify-between">
            <span className="font-bold text-azure">
              {t("techLearningLabel").replace("{name}", techDisplayName(techById(s.learning.techId), lang))}
            </span>
            <span className="text-xs font-mono text-faded">
              {t("techLearningRemain").replace("{n}", String(s.learning.remain))}
            </span>
          </div>
        </div>
      )}
      {s.learned.filter((id) => !techById(id).innate).length === 0 && (
        <p className="text-faded text-sm">{t("techNoneLearned")}</p>
      )}
      {s.learned
        .filter((id) => !techById(id).innate)
        .map((id) => {
        const tech = techById(id);
        const level = techLevelOf(s, id);
        const maxed = level >= MAX_TECH_LEVEL;
        return (
          <div key={id} className="border border-faded/20 rounded-sm p-3">
            <div className="flex items-baseline justify-between">
              <span className="font-bold">
                <span className={`mr-2 ${ELEMENT_COLOR[tech.element]}`}>【{elementLabel(tech.element, lang)}】</span>
                {techDisplayName(tech, lang)}
                <span className="chip ml-2 text-fuchsia-400 border-fuchsia-400/50">
                  {t("techLevelTag").replace("{lv}", String(level)).replace("{max}", String(MAX_TECH_LEVEL))}
                </span>
              </span>
              <span className="text-xs text-faded font-mono">
                {t("techPowerLine")
                  .replace("{power}", (tech.power * techPowerMult(level)).toFixed(1))
                  .replace("{mp}", String(tech.mpCost))}
              </span>
            </div>
            <p className="text-sm text-faded mt-1">{techDisplayDesc(tech, lang)}</p>
            {techDisplayEffect(tech, lang) && (
              <p className="text-xs text-gold mt-1">
                <span className="text-faded/70">{t("techEffectLabel")}:</span>{" "}
                {techDisplayEffect(tech, lang)}
              </p>
            )}
            <button
              className="btn mt-2"
              disabled={busy || maxed || zenglingzhu <= 0}
              title={maxed ? t("techMaxed") : zenglingzhu <= 0 ? t("techNeedBead") : ""}
              onClick={() => act("upgradeTech", { techId: id })}
            >
              {maxed ? t("techMaxedBtn") : t("techUpgradeBtn").replace("{lv}", String(level + 1))}
            </button>
          </div>
        );
      })}
      <p className="text-xs text-faded/60 mt-2">{t("techFooterNote")}</p>
      </>
      )}
    </div>
  );
}

function CraftTab() {
  const s = useGame((x) => x.save)!;
  const act = useGame((x) => x.act);
  const busy = useGame((x) => x.busy);
  const lang = useGame((x) => x.language);
  const t = useT();
  const { realm, breakBonus: mingBonus } = statsOf(s);
  const soulCount = TAIYI_SOUL_IDS.reduce((a, id) => a + (s.inventory[id] ?? 0), 0);
  // 5.4 版:爐中煉製中的器物(十階器具、玄天仙器)倒數
  const forge = s.forge;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!forge) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [forge]);
  const dur = (min: number) =>
    min % 60 === 0
      ? t("durHours").replace("{h}", String(min / 60))
      : min > 60
        ? t("durHoursMin").replace("{h}", String(Math.floor(min / 60))).replace("{m}", String(min % 60))
        : t("durMin").replace("{m}", String(min));
  const clock = (ms: number) => {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}:${String(m).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  };
  const fragmentCount = s.inventory["xuantian_canpian"] ?? 0;
  const fragmentMintCount = s.inventory["poshou_jinhow"] ?? 0;
  const energy = s.energy ?? 0;
  const energyLackCraft = energy < ENERGY_COST.craft;
  const energyLackXuantian = energy < ENERGY_COST.craftXuantian;
  const [filter, setFilter] = useState<DictKey | "filterAll" | "divine">("filterAll");
  const availableSections = ITEM_SECTIONS.filter(([, kinds]) =>
    RECIPES.some((rec) => kinds.includes(itemById(rec.result).kind)),
  );
  const sectionsToShow =
    filter === "filterAll" ? availableSections : availableSections.filter(([key]) => key === filter);
  const divineRecipes = RECIPES.filter((rec) => DIVINE_RECIPE_IDS.includes(rec.id));

  // 配方卡(5.4 版):一般配方、圖譜配方、神器(含玄天仙器煉化)共用同一種排版——
  // 標題列(名稱、標籤、失敗率、煉製時間 / 右側靈石)→ 介紹 → 屬性 → 材料(◆ 為五行與太乙精魂)與產出 → 按鈕
  type CardMat = { id: string; label: string; have: number; need: number; mark?: string };
  const recipeCard = (o: {
    key: string;
    title: string;
    tone: "divine" | "blueprint" | "plain";
    dim: boolean;
    chips: ReactNode;
    stones: number;
    lifeCost?: number;
    desc: string;
    statLine?: string;
    mats: CardMat[];
    yields: string;
    button: { label: string; disabled: boolean; title: string; onClick: () => void };
  }) => (
    <div
      key={o.key}
      className={`border rounded-sm p-3 ${
        o.tone === "divine"
          ? "border-fuchsia-400/60 bg-fuchsia-400/5"
          : o.tone === "blueprint"
            ? "border-azure/50 bg-azure/5"
            : "border-faded/20"
      } ${o.dim ? "opacity-55" : ""}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-bold">
          <span className={o.tone === "divine" ? "text-xuantian" : undefined}>{o.title}</span>
          {o.chips}
        </span>
        <span className="shrink-0 flex items-center gap-2">
          {o.lifeCost ? (
            <span className="text-xs font-mono text-faded">
              -{o.lifeCost} {t("lifeCostSuffix")}
            </span>
          ) : null}
          <span className={`text-xs font-mono ${s.stones >= o.stones ? "text-gold" : "text-vermillion"}`}>
            {formatStones(o.stones)}
          </span>
        </span>
      </div>
      <p className="text-xs text-faded mt-1">{o.desc}</p>
      {o.statLine && <p className="text-xs text-cream/80 mt-0.5 font-mono">{o.statLine}</p>}
      <p className="text-xs mt-1.5">
        {o.mats.map((m) => (
          <span key={m.id} className={`mr-3 ${m.have >= m.need ? "text-jade" : "text-vermillion"}`}>
            {m.mark && <span className={`${m.mark} mr-0.5`}>◆</span>}
            {m.label} {m.have}/{m.need}
          </span>
        ))}
        {o.yields && <span className="text-faded">→ {o.yields}</span>}
      </p>
      <button
        className={`btn mt-2 ${o.tone === "divine" ? "border-fuchsia-400/60 text-fuchsia-300 hover:bg-fuchsia-400/15" : ""}`}
        disabled={o.button.disabled}
        title={o.button.title}
        onClick={o.button.onClick}
      >
        {o.button.label}
      </button>
    </div>
  );
  const chip = (cls: string, text: string) => <span className={`chip ml-2 ${cls}`}>{text}</span>;
  const failChip = (pct: number) =>
    pct > 0 ? chip("text-vermillion border-vermillion/50", t("craftFailChanceTag").replace("{n}", String(pct))) : null;
  const timeChip = (min: number) =>
    min > 0 ? chip("text-amber-300 border-amber-300/50", `⏳ ${t("forgeTimeTag").replace("{t}", dur(min))}`) : null;
  const soulMat = (): CardMat => ({ id: "__soul", label: t("taiyiSoulNeed"), have: soulCount, need: 1, mark: "text-fuchsia-300" });
  const energyTitle = (n: number, lack: boolean) =>
    lack ? `${t("energyInsufficientTip")} (${n})` : `-${n} ${t("energyCostSuffix")}`;

  const recipeRow = (rec: (typeof RECIPES)[number]) => {
    const result = itemById(rec.result);
    const locked = rec.dropOnly && !s.unlockedRecipes.includes(rec.id);
    const stageLocked = (rec.reqStage ?? 1) > realm.stage;
    // 5.3 版:裝備類配方另需五行材料、靈石較高、有失敗率與保底(見 crafting.ts)
    const cost = craftCostOf(rec);
    const pity = s.craftPity?.[rec.id] ?? 0;
    const failPct = Math.round(failChanceFinal(cost.baseFail, pity, mingBonus) * 100);
    const mats: CardMat[] = [
      ...[...cost.materials, ...cost.elements].map((m) => {
        const el = cost.elements.includes(m) ? itemById(m.id).element : undefined;
        return {
          id: m.id,
          label: itemDisplayName(itemById(m.id), lang),
          have: s.inventory[m.id] ?? 0,
          need: m.n,
          mark: el ? ELEMENT_COLOR[el] : undefined,
        };
      }),
      ...(rec.taiyiSoul ? [soulMat()] : []),
    ];
    const forgeMin = forgeMinutesOf(rec);
    const forgeBlocked = forgeMin > 0 && !!forge;
    const divine = DIVINE_RECIPE_IDS.includes(rec.id);
    const yields = [
      result.atkBonus ? (lang === "en" ? `ATK+${result.atkBonus}` : `攻+${result.atkBonus}`) : "",
      result.defBonus ? (lang === "en" ? `DEF+${result.defBonus}` : `防+${result.defBonus}`) : "",
      result.speedBonus ? (lang === "en" ? `SPD+${result.speedBonus}` : `速+${result.speedBonus}`) : "",
      result.heal ? (lang === "en" ? `HP+${result.heal}` : `氣血+${result.heal}`) : "",
      result.mp ? (lang === "en" ? `MP+${result.mp}` : `法力+${result.mp}`) : "",
      result.energy ? (lang === "en" ? `Energy+${result.energy}` : `精力+${result.energy}`) : "",
      result.exp ? (lang === "en" ? `Exp+${result.exp}` : `修為+${result.exp}`) : "",
      result.life ? (lang === "en" ? `Lifespan+${result.life}` : `壽元上限+${result.life}`) : "",
      result.lifePct
        ? lang === "en"
          ? `Lifespan+${Math.round(result.lifePct * 100)}%`
          : `壽元上限+${Math.round(result.lifePct * 100)}%`
        : "",
      result.xianli ? (lang === "en" ? `Immortal Qi+${result.xianli}` : `仙靈力+${result.xianli}`) : "",
    ]
      .filter(Boolean)
      .join(" ");
    return recipeCard({
      key: rec.id,
      title: itemDisplayName(result, lang),
      tone: divine ? "divine" : rec.dropOnly ? "blueprint" : "plain",
      dim: !!locked || stageLocked,
      chips: (
        <>
          {chip("text-faded/80 border-faded/30", kindLabel(result.kind, lang))}
          {result.element && chip(ELEMENT_COLOR[result.element], elementLabel(result.element, lang))}
          {divine
            ? chip("text-xuantian border-fuchsia-400/50", t("divineFilter"))
            : rec.dropOnly && chip("text-azure border-azure/60", t("blueprintTag"))}
          {failChip(failPct)}
          {pity > 0 &&
            chip("text-jade border-jade/50", t("craftPityTag").replace("{n}", String(Math.round(pity * PITY_STEP * 100))))}
          {timeChip(forgeMin)}
        </>
      ),
      stones: cost.stones,
      lifeCost: rec.lifeCost,
      desc: recipeDisplayDesc(rec, lang),
      statLine: itemStatLine(result, t, lang) || undefined,
      mats,
      yields,
      button: {
        label: locked ? t("craftBtnLocked") : stageLocked ? t("stageInsufficient") : t("craftBtn"),
        disabled:
          busy ||
          s.stones < cost.stones ||
          mats.some((m) => m.have < m.need) ||
          !!locked ||
          stageLocked ||
          energyLackCraft ||
          forgeBlocked,
        title: forgeBlocked
          ? t("forgeBusy")
          : locked
            ? t("blueprintLocked")
            : stageLocked
              ? t("exploreStageLocked").replace("{n}", String(rec.reqStage))
              : energyTitle(ENERGY_COST.craft, energyLackCraft),
        onClick: () => act("craft", { recipeId: rec.id }),
      },
    });
  };

  // 玄天仙器煉化:沿用配方卡,材料由說明文字移到材料列
  const xuantianStageLocked = realm.stage < 12;
  const xuantianMats: CardMat[] = [
    { id: "xuantian_canpian", label: itemDisplayName(itemById("xuantian_canpian"), lang), have: fragmentCount, need: 10 },
    { id: "poshou_jinhow", label: itemDisplayName(itemById("poshou_jinhow"), lang), have: fragmentMintCount, need: 20 },
    ...XUANTIAN_ELEMENTS.map((m) => {
      const it = itemById(m.id);
      return { id: m.id, label: itemDisplayName(it, lang), have: s.inventory[m.id] ?? 0, need: m.n, mark: it.element ? ELEMENT_COLOR[it.element] : undefined };
    }),
    soulMat(),
  ];
  const xuantianCard = recipeCard({
    key: "__xuantian",
    title: t("xuantianCraftTitle"),
    tone: "divine",
    dim: xuantianStageLocked,
    chips: (
      <>
        {chip("text-faded/80 border-faded/30", kindLabel("artifact", lang))}
        {chip("text-xuantian border-fuchsia-400/50", t("divineFilter"))}
        {failChip(Math.round(Math.max(0, XUANTIAN_FAIL - mingBonus) * 100))}
        {timeChip(XUANTIAN_FORGE_MINUTES)}
      </>
    ),
    stones: XUANTIAN_STONES,
    desc: t("xuantianCraftDesc"),
    statLine: t("xuantianStatLine"),
    mats: xuantianMats,
    yields: t("xuantianYield"),
    button: {
      label: xuantianStageLocked ? t("stageInsufficient") : t("craftBtn"),
      disabled:
        busy ||
        xuantianStageLocked ||
        !!forge ||
        s.stones < XUANTIAN_STONES ||
        xuantianMats.some((m) => m.have < m.need) ||
        energyLackXuantian,
      title: xuantianStageLocked
        ? t("exploreStageLocked").replace("{n}", "12")
        : forge
          ? t("forgeBusy")
          : energyTitle(ENERGY_COST.craftXuantian, energyLackXuantian),
      onClick: () => act("craftXuantian"),
    },
  });

  return (
    <div className="space-y-2">
      <p className="text-xs text-faded">{t("craftHeaderNote")}</p>
      {mingBonus > 0 && (
        <p className="text-xs text-jade">
          {t("craftMingBonus").replace("{n}", String(Math.round(mingBonus * 100)))}
        </p>
      )}
      {forge && (
        <div
          className={`border rounded-sm p-3 flex flex-wrap items-center justify-between gap-2 ${
            forge.kind === "xuantian" || DIVINE_RECIPE_IDS.includes(forge.recipeId ?? "")
              ? "border-fuchsia-400/60 bg-fuchsia-400/5"
              : "border-amber-300/50 bg-amber-300/5"
          }`}
        >
          <span className="text-sm">
            <span className="text-faded mr-2">🔥 {t("forgeTitle")}</span>
            <span className="font-bold text-cream">{forge.name}</span>
            <span className={`ml-3 text-xs font-mono ${now >= forge.readyAt ? "text-jade" : "text-amber-300"}`}>
              {now >= forge.readyAt ? t("forgeReady") : t("forgeLeft").replace("{t}", clock(forge.readyAt - now))}
            </span>
          </span>
          <button className="btn" disabled={busy || now < forge.readyAt} onClick={() => act("forgeCollect")}>
            {t("forgeCollectBtn")}
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 pb-1">
        <button
          onClick={() => setFilter("filterAll")}
          className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
            filter === "filterAll"
              ? "border-gold bg-gold/15 text-gold"
              : "border-faded/30 text-faded hover:text-cream"
          }`}
        >
          {t("filterAll")}
        </button>
        {availableSections.map(([key]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
              filter === key
                ? "border-gold bg-gold/15 text-gold"
                : "border-faded/30 text-faded hover:text-cream"
            }`}
          >
            {t(key).replace(/\s/g, "")}
          </button>
        ))}
        <button
          onClick={() => setFilter("divine")}
          className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
            filter === "divine"
              ? "border-fuchsia-400 bg-fuchsia-400/20 text-fuchsia-200"
              : "border-fuchsia-400/50 text-fuchsia-300 hover:bg-fuchsia-400/10"
          }`}
        >
          ✦ {t("divineFilter")}
        </button>
      </div>
      {filter !== "divine" &&
        sectionsToShow.map(([key, kinds]) => {
          const group = RECIPES.filter(
            (rec) => kinds.includes(itemById(rec.result).kind) && !DIVINE_RECIPE_IDS.includes(rec.id),
          );
          if (!group.length) return null;
          return (
            <div key={key}>
              <div className="divider">{t(key)}</div>
              <div className="space-y-2">{group.map(recipeRow)}</div>
            </div>
          );
        })}
      {/* 神器(5.4 版):玄天仙器煉化與道祖神念符,放在最下方、紫框與其他煉器區分 */}
      {(filter === "filterAll" || filter === "divine") && (
        <div>
          <div className="divider text-fuchsia-300">{t("divineSection")}</div>
          <p className="text-xs text-fuchsia-300/80 mb-2">{t("divineNote")}</p>
          <div className="space-y-2">
            {xuantianCard}
            {divineRecipes.map(recipeRow)}
          </div>
        </div>
      )}
    </div>
  );
}

// 黑市:玄命果 / 倍力丹 / 玄天法果 / 天命果 / 祈天盤,皆以 USD 透過 Stripe(信用卡 / Link)購買,買到即直接加入儲物袋
function BlackMarketSection() {
  const s = useGame((x) => x.save)!;
  const lang = useGame((x) => x.language);
  const t = useT();
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [err, setErr] = useState("");

  // 同一頁跳轉到 Stripe(不用 window.open:await 之後開新視窗會被 iOS Safari 擋掉)。
  // 付款完成後 Stripe 帶 ?purchased=1&checkout_id=... 回到首頁,由 useCheckoutReturn 輪詢並顯示結果。
  const buy = async (itemId: string) => {
    setErr("");
    setBuyingId(itemId);
    try {
      const res = await fetch("/api/blackmarket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      const j = await res.json();
      if (!res.ok || !j.url) {
        setErr(j.error ?? t("buyFailGeneric"));
        setBuyingId(null);
        return;
      }
      window.location.href = j.url;
    } catch {
      setErr(t("netErr"));
      setBuyingId(null);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-faded">{t("blackMarketNote")}</p>
      {BLACK_MARKET_CATALOG.map(({ itemId, priceUsd }) => {
        const item = itemById(itemId);
        if (!item) return null;
        const statLine = itemStatLine(item, t, lang);
        const nameSpan = (
          <span
            className={`${itemNameColor(item, isXuantianArtifact(itemId))}${statLine ? " cursor-help underline decoration-dotted decoration-faded/40 underline-offset-2" : ""}`}
          >
            {itemDisplayName(item, lang)}
          </span>
        );
        return (
          <div
            key={itemId}
            className="flex items-center justify-between border border-fuchsia-400/30 bg-fuchsia-400/5 rounded-sm p-2.5"
          >
            <div className="min-w-0">
              <span className="font-bold">
                {statLine ? <Tooltip content={statLine}>{nameSpan}</Tooltip> : nameSpan}
                <span className="chip ml-2 text-faded/80 border-faded/30">
                  {kindLabel(item.kind, lang)}
                </span>
                {item.breakBonus && (
                  <span className="chip ml-2 text-fuchsia-300 border-fuchsia-400/50">
                    {t("breakBonusTag").replace("{n}", String(Math.round(item.breakBonus * 100)))}
                  </span>
                )}
              </span>
              <p className="text-xs text-faded">{itemDisplayDesc(item, lang)}</p>
              {statLine && <p className="text-xs text-cream/80 mt-0.5 font-mono">{statLine}</p>}
            </div>
            <button
              className="btn shrink-0 ml-3 border-fuchsia-400/60 text-fuchsia-300 hover:bg-fuchsia-400/15"
              disabled={buyingId === itemId || !!blackMarketBlockReason(s, itemId)}
              onClick={() => buy(itemId)}
              title={blackMarketBlockReason(s, itemId) ?? `USD ${priceUsd}`}
            >
              {buyingId === itemId ? t("payingBtn") : `${priceUsd} ${t("usSpiritStones")}`}
            </button>
          </div>
        );
      })}
      {/* 5.6 版:協助建造天庭(純捐獻,不換道具):道號與事蹟刻上大陸遊歷的「三生石」 */}
      <div className="flex items-center justify-between border border-amber-300/40 bg-amber-300/5 rounded-sm p-2.5">
        <div className="min-w-0">
          <span className="font-bold text-amber-200">{t("tiantingName")}</span>
          <p className="text-xs text-faded">{t("tiantingDesc").replace("{n}", String(TIANTING_DONATION_USD))}</p>
        </div>
        <button
          className="btn shrink-0 ml-3 border-amber-300/60 text-amber-300 hover:bg-amber-300/15"
          disabled={buyingId === TIANTING_ITEM_ID}
          onClick={() => buy(TIANTING_ITEM_ID)}
          title={`USD ${TIANTING_DONATION_USD}`}
        >
          {buyingId === TIANTING_ITEM_ID ? t("payingBtn") : `${TIANTING_DONATION_USD} ${t("usSpiritStones")}`}
        </button>
      </div>
      {err && <p className="text-xs text-vermillion">{err}</p>}
    </div>
  );
}

function MarketTab() {
  const s = useGame((x) => x.save)!;
  const act = useGame((x) => x.act);
  const busy = useGame((x) => x.busy);
  const lang = useGame((x) => x.language);
  const t = useT();
  const [marketView, setMarketView] = useState<"shop" | "blackmarket">("shop");
  const wares = ITEMS.filter(
    (i) =>
      (["pill", "herb", "robe", "amulet", "talisman", "tactic"].includes(i.kind) ||
        (i.kind === "manual" && i.shopSellable)) &&
      !i.life &&
      !i.lifePct &&
      !i.dropOnly &&
      (i.reqStage ?? 1) <= 8,
  );
  return (
    <div className="space-y-3">
      <div className="flex gap-1.5">
        {(
          [
            ["shop", t("marketViewShop")],
            ["blackmarket", t("marketViewBlackmarket")],
          ] as [typeof marketView, string][]
        ).map(([v, label]) => (
          <button
            key={v}
            onClick={() => setMarketView(v)}
            className={`px-3 py-1 text-sm rounded-sm border transition-colors ${
              marketView === v
                ? "border-fuchsia-400 bg-fuchsia-400/15 text-fuchsia-300"
                : "border-faded/30 text-faded hover:text-cream"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {marketView === "shop" && (
        <div className="space-y-2">
          <p className="text-xs text-faded">
            {t("shopNote")}
            <span className="text-gold">
              {" "}
              <StoneAmount n={s.stones} />
            </span>
          </p>

          {ITEM_SECTIONS.map(([key, kinds]) => {
            const group = wares.filter((i) => kinds.includes(i.kind));
            if (!group.length) return null;
            return (
              <div key={key}>
                <div className="divider">{t(key)}</div>
                <div className="space-y-2">
                  {group.map((item) => {
                    const statLine = itemStatLine(item, t, lang);
                    const nameNode = statLine ? (
                      <Tooltip content={statLine}>
                        <span className="cursor-help underline decoration-dotted decoration-faded/40 underline-offset-2">
                          {itemDisplayName(item, lang)}
                        </span>
                      </Tooltip>
                    ) : (
                      itemDisplayName(item, lang)
                    );
                    return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between border border-faded/20 rounded-sm p-2.5"
                    >
                      <div className="min-w-0">
                        <span className="font-bold">
                          {nameNode}
                          <span className="chip ml-2 text-faded/80 border-faded/30">
                            {kindLabel(item.kind, lang)}
                          </span>
                          {item.element && (
                            <span className={`chip ml-2 ${ELEMENT_COLOR[item.element]}`}>
                              {elementLabel(item.element, lang)}
                            </span>
                          )}
                        </span>
                        <p className="text-xs text-faded">{itemDisplayDesc(item, lang)}</p>
                        {statLine && <p className="text-xs text-cream/80 mt-0.5 font-mono">{statLine}</p>}
                      </div>
                      <button
                        className="btn shrink-0 ml-3"
                        disabled={busy || s.stones < item.price}
                        onClick={() => act("buy", { itemId: item.id })}
                      >
                        {formatStones(item.price)}
                      </button>
                    </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {marketView === "blackmarket" && <BlackMarketSection />}
    </div>
  );
}

interface Listing {
  id: number;
  item_id: string;
  qty: number;
  price: number;
  seller_id: number;
  seller_name: string;
}

// 交易行單價預覽:完整列出每一級面額(不像 formatStones 只取兩級),方便確認位數沒打錯
function fullStones(n: number): string {
  if (n <= 0) return "0 下品";
  const parts: string[] = [];
  let rest = n;
  for (const [label, v] of STONE_UNITS) {
    const q = Math.floor(rest / v);
    if (q > 0) parts.push(`${q.toLocaleString()} ${label}`);
    rest -= q * v;
  }
  return parts.join(" ");
}

function TradeTab() {
  const s = useGame((x) => x.save)!;
  const setSave = useGame((x) => x.setSave);
  const pushLog = useGame((x) => x.pushLog);
  const lang = useGame((x) => x.language);
  const t = useT();
  const [listings, setListings] = useState<Listing[]>([]);
  const [busy, setBusy] = useState(false);
  const [sellItem, setSellItem] = useState<string>("");
  const [sellQty, setSellQty] = useState(1);
  // 5.6 版:單價可選面額輸入(下品/中品/上品/極品/仙元石),即時換算成高階靈石,避免下品位數太多打錯
  const [priceQty, setPriceQty] = useState("10");
  const [priceUnit, setPriceUnit] = useState(1);
  const sellPrice = Math.round((Number(priceQty) || 0) * priceUnit);
  const [listFilter, setListFilter] = useState<DictKey | "filterAll">("filterAll");

  const refresh = async () => {
    try {
      const j = await (await fetch("/api/market")).json();
      setListings(j.listings ?? []);
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    refresh();
  }, []);

  // 交易行操作後,重新從伺服器拉整份存檔(伺服器為唯一權威)
  const reloadSave = async () => {
    try {
      const j = await (await fetch("/api/save")).json();
      if (j.save) setSave(j.save);
    } catch {
      /* ignore */
    }
  };

  const myItems = Object.entries(s.inventory);

  const list = async () => {
    if (!sellItem || sellQty < 1 || sellPrice < 1) return;
    setBusy(true);
    try {
      const res = await fetch("/api/market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: sellItem, qty: sellQty, price: sellPrice }),
      });
      let j: { error?: string } = {};
      try {
        j = await res.json();
      } catch {
        /* 伺服器回傳非 JSON(如未捕捉例外的 500 頁面),當作一般失敗處理 */
      }
      if (res.ok) {
        pushLog(
          t("listSuccessLog")
            .replace("{item}", itemDisplayName(itemById(sellItem), lang))
            .replace("{qty}", String(sellQty))
            .replace("{price}", formatStones(sellPrice)),
        );
        setSellItem("");
      } else {
        pushLog(t("listFailLog").replace("{err}", j.error ?? t("listFailGeneric")));
      }
      await Promise.all([refresh(), reloadSave()]);
    } catch {
      pushLog(t("netErr"));
    } finally {
      setBusy(false);
    }
  };

  const buy = async (l: Listing) => {
    setBusy(true);
    try {
      const res = await fetch("/api/market", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: l.id, action: "buy" }),
      });
      let j: { error?: string; total?: number; itemId?: string; qty?: number } = {};
      try {
        j = await res.json();
      } catch {
        /* 同上 */
      }
      if (res.ok) {
        pushLog(
          t("buySuccessLog")
            .replace("{total}", formatStones(j.total ?? 0))
            .replace("{item}", itemDisplayName(itemById(j.itemId ?? ""), lang))
            .replace("{qty}", String(j.qty ?? 0))
            .replace("{seller}", l.seller_name),
        );
      } else {
        pushLog(t("buyFailLog").replace("{err}", j.error ?? t("alreadyBoughtErr")));
      }
      await Promise.all([refresh(), reloadSave()]);
    } catch {
      pushLog(t("netErr"));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (l: Listing) => {
    setBusy(true);
    try {
      const res = await fetch("/api/market", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: l.id, action: "cancel" }),
      });
      let j: { error?: string } = {};
      try {
        j = await res.json();
      } catch {
        /* 同上 */
      }
      if (res.ok) {
        pushLog(
          t("cancelSuccessLog")
            .replace("{item}", itemDisplayName(itemById(l.item_id), lang))
            .replace("{qty}", String(l.qty)),
        );
      } else {
        pushLog(t("cancelFailLog").replace("{err}", j.error ?? t("listFailGeneric")));
      }
      await Promise.all([refresh(), reloadSave()]);
    } catch {
      pushLog(t("netErr"));
    } finally {
      setBusy(false);
    }
  };

  const listingSections = ITEM_SECTIONS.filter(([, kinds]) =>
    listings.some((l) => itemById(l.item_id) && kinds.includes(itemById(l.item_id).kind)),
  );
  const listingRow = (l: Listing) => {
    const item = itemById(l.item_id);
    if (!item) return null;
    const mine = l.seller_name === s.name;
    const xuantian = isXuantianArtifact(l.item_id);
    const statLine = itemStatLine(item, t, lang);
    const nameSpan = (
      <span
        className={`${itemNameColor(item, xuantian)}${statLine ? " cursor-help underline decoration-dotted decoration-faded/40 underline-offset-2" : ""}`}
      >
        {itemDisplayName(item, lang)}
      </span>
    );
    return (
      <div
        key={l.id}
        className={`flex items-center justify-between border rounded-sm p-2.5 ${xuantian ? "border-fuchsia-400/50" : "border-faded/20"}`}
      >
        <div className="min-w-0">
          <span className="font-bold">
            {statLine ? <Tooltip content={statLine}>{nameSpan}</Tooltip> : nameSpan}{" "}
            <span className="text-faded font-normal">×{l.qty}</span>
            {mine && (
              <span className="chip ml-2 text-gold border-gold/50">{t("myListingTag")}</span>
            )}
          </span>
          <p className="text-xs text-faded">
            {t("listingSellerLine")
              .replace("{seller}", l.seller_name)
              .replace("{price}", formatStones(l.price))}{" "}
            <span className="text-gold">{formatStones(l.qty * l.price)}</span>
          </p>
          <p className="text-xs text-faded/70 mt-0.5">{itemDisplayDesc(item, lang)}</p>
          {statLine && <p className="text-xs text-cream/80 mt-0.5 font-mono">{statLine}</p>}
        </div>
        <div className="shrink-0 ml-3">
          {mine ? (
            <button className="btn btn-danger" disabled={busy} onClick={() => cancel(l)}>
              {t("btnDelist")}
            </button>
          ) : (
            <button
              className="btn"
              disabled={busy || s.stones < l.qty * l.price}
              onClick={() => buy(l)}
            >
              {t("btnBuy")}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-faded">
        {t("tradeNote")}
        <span className="text-gold">
          <StoneAmount n={s.stones} />
        </span>
        <button className="chip ml-3 hover:text-gold py-1.5 px-2.5" onClick={refresh}>
          {t("btnRefresh")}
        </button>
      </p>

      <div className="border border-faded/25 rounded-sm p-3">
        <p className="text-xs text-gold/80 font-mono tracking-widest mb-2">{t("tradeListTitle")}</p>
        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={sellItem}
            onChange={(e) => setSellItem(e.target.value)}
            className="bg-smoke border border-faded/30 rounded-sm px-2 py-1.5 text-sm text-parchment"
          >
            <option value="">{t("selectItemPlaceholder")}</option>
            {ITEM_SECTIONS.map(([key, kinds]) => {
              const group = myItems.filter(([id]) => kinds.includes(itemById(id).kind));
              if (!group.length) return null;
              return (
                <optgroup key={key} label={t(key)}>
                  {group.map(([id, n]) => (
                    <option key={id} value={id}>
                      {itemDisplayName(itemById(id), lang)} ×{n}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
          <label className="text-xs text-faded">
            {t("tradeQty")}
            <input
              type="number"
              min={1}
              value={sellQty}
              onChange={(e) => setSellQty(+e.target.value)}
              className="w-16 ml-1 bg-smoke border border-faded/30 rounded-sm px-2 py-1 text-sm text-parchment"
            />
          </label>
          <label className="text-xs text-faded">
            {t("tradeUnitPrice")}
            <input
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={priceQty}
              onChange={(e) => setPriceQty(e.target.value)}
              className="w-28 ml-1 bg-smoke border border-faded/30 rounded-sm px-2 py-1 text-sm text-parchment"
            />
            <select
              value={priceUnit}
              onChange={(e) => setPriceUnit(Number(e.target.value))}
              className="ml-1 bg-smoke border border-faded/30 rounded-sm px-1.5 py-1 text-sm text-parchment"
            >
              {[...STONE_UNITS].reverse().map(([label, v]) => (
                <option key={label} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="btn" disabled={busy || !sellItem || sellPrice < 1} onClick={list}>
            {t("btnList")}
          </button>
        </div>
        <p className="text-xs text-faded mt-1.5">
          {t("tradeUnitPriceEq").replace("{price}", "")}
          <span className="text-gold">{fullStones(sellPrice)}</span>
          {sellQty > 1 && (
            <>
              {" · "}
              {t("tradeTotalEq").replace("{total}", "")}
              <span className="text-gold">{fullStones(sellPrice * sellQty)}</span>
            </>
          )}
        </p>
      </div>

      <div className="divider">{t("onSaleTitle")}</div>
      {listings.length === 0 && <p className="text-sm text-faded">{t("noListings")}</p>}
      {/* 5.4 版:交易行依儲物袋同一套分類拆開,上方按鈕篩選 */}
      {listingSections.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pb-1">
          {(["filterAll", ...listingSections.map(([key]) => key)] as (DictKey | "filterAll")[]).map(
            (key) => (
              <button
                key={key}
                onClick={() => setListFilter(key)}
                className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
                  listFilter === key
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-faded/30 text-faded hover:text-cream"
                }`}
              >
                {t(key).replace(/\s/g, "")}
              </button>
            ),
          )}
        </div>
      )}
      {listingSections
        .filter(([key]) => listFilter === "filterAll" || listFilter === key)
        .map(([key, kinds]) => (
          <div key={key} className="space-y-2">
            {listFilter === "filterAll" && <div className="divider">{t(key)}</div>}
            {listings.filter((l) => kinds.includes(itemById(l.item_id).kind)).map(listingRow)}
          </div>
        ))}
    </div>
  );
}

function DexTab() {
  const s = useGame((x) => x.save)!;
  const lang = useGame((x) => x.language);
  const t = useT();
  const normals = MONSTERS.filter((m) => !m.isLord);
  const lords = MONSTERS.filter((m) => m.isLord);
  const [view, setView] = useState<"normal" | "lord">("normal");

  const monsterRow = (mon: (typeof MONSTERS)[number]) => {
    const seen = s.seen.includes(mon.id);
    const kills = s.kills[mon.id] ?? 0;
    if (!seen)
      return (
        <div
          key={mon.id}
          className={`border rounded-sm p-3 opacity-40 ${mon.isLord ? "border-fuchsia-400/20" : "border-faded/15"}`}
        >
          <span className="font-bold text-faded">???</span>
          <p className="text-xs text-faded/60 mt-1">
            {mon.isLord ? t("dexUnknownLord") : t("dexUnknownMonster")}
          </p>
        </div>
      );
    return (
      <div
        key={mon.id}
        className={`border rounded-sm p-3 ${mon.isLord ? "border-fuchsia-400/40 bg-fuchsia-400/5" : "border-faded/20"}`}
      >
        <div className="flex items-baseline justify-between">
          <span className="font-bold">
            {mon.isLord && (
              <span className="chip mr-2 text-fuchsia-400 border-fuchsia-400/50">{t("lordTag")}</span>
            )}
            {monsterDisplayName(mon, lang)}
            <span className={`chip ml-2 ${ELEMENT_COLOR[mon.element]}`}>
              {lang === "en" ? elementLabel(mon.element, lang) : `${mon.element}屬性`}
            </span>
          </span>
          <span className="text-xs font-mono text-faded">
            {t("monsterStatLine")
              .replace("{hp}", formatHp(monsterHpOf(mon)))
              .replace("{atk}", String(monsterAtkOf(mon)))
              .replace("{kills}", String(kills))}
          </span>
        </div>
        <p className="text-xs text-faded mt-1">{monsterDisplayDesc(mon, lang)}</p>
      </div>
    );
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-faded">
        {t("dexSeenNote")
          .replace("{seen}", String(s.seen.length))
          .replace("{total}", String(MONSTERS.length))}
      </p>
      <div className="flex flex-wrap gap-1.5 pb-1">
        <button
          onClick={() => setView("normal")}
          className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
            view === "normal"
              ? "border-gold bg-gold/15 text-gold"
              : "border-faded/30 text-faded hover:text-cream"
          }`}
        >
          {t("dexMonsterDivider").replace(/\s/g, "")}
        </button>
        <button
          onClick={() => setView("lord")}
          className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
            view === "lord"
              ? "border-fuchsia-400 bg-fuchsia-400/15 text-fuchsia-300"
              : "border-faded/30 text-faded hover:text-cream"
          }`}
        >
          {t("dexLordDivider").replace(/\s/g, "")}
        </button>
      </div>
      {view === "normal" && normals.map(monsterRow)}
      {view === "lord" && (
        <>
          <p className="text-xs text-faded">
            {t("dexLordNote")
              .replace("{seen}", String(s.lordsSeen?.length ?? 0))
              .replace("{total}", String(lords.length))}
          </p>
          {lords.map(monsterRow)}
        </>
      )}
    </div>
  );
}

// 混沌萬靈榜:全物品一覽,唯真仙以上境界(stage >= 10)可查閱
function WanlingTab() {
  const s = useGame((x) => x.save)!;
  const lang = useGame((x) => x.language);
  const t = useT();
  const { realm } = statsOf(s);
  const [filter, setFilter] = useState<DictKey | "filterAll">("filterAll");

  if (realm.stage < 10) {
    return <p className="text-sm text-faded">{t("wanlingLocked")}</p>;
  }

  const sectionsToShow =
    filter === "filterAll" ? BAG_SECTIONS : BAG_SECTIONS.filter(([key]) => key === filter);

  return (
    <div className="space-y-2">
      <p className="text-xs text-faded">{t("wanlingNote").replace("{n}", String(ITEMS.length))}</p>

      <div className="flex flex-wrap gap-1.5 pt-1">
        <button
          onClick={() => setFilter("filterAll")}
          className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
            filter === "filterAll"
              ? "border-gold bg-gold/15 text-gold"
              : "border-faded/30 text-faded hover:text-cream"
          }`}
        >
          {t("filterAll")}
        </button>
        {BAG_SECTIONS.map(([key]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-2.5 py-1 text-xs rounded-sm border transition-colors ${
              filter === key
                ? "border-gold bg-gold/15 text-gold"
                : "border-faded/30 text-faded hover:text-cream"
            }`}
          >
            {t(key).replace(/\s/g, "")}
          </button>
        ))}
      </div>

      {sectionsToShow.map(([key, kinds]) => {
        const group = ITEMS.filter((i) => kinds.includes(i.kind));
        if (!group.length) return null;
        return (
          <div key={key}>
            <div className="divider">{t(key)}</div>
            <div className="space-y-2">
              {group.map((item) => {
                const stat = itemStatLine(item, t, lang);
                const xuantian = isXuantianArtifact(item.id);
                return (
                  <div
                    key={item.id}
                    className={`border rounded-sm p-2.5 ${xuantian ? "border-fuchsia-400/40" : "border-faded/20"}`}
                  >
                    <span className="font-bold">
                      <span className={itemNameColor(item, xuantian)}>{itemDisplayName(item, lang)}</span>
                      <span className="chip ml-2 text-faded/80 border-faded/30">
                        {kindLabel(item.kind, lang)}
                      </span>
                      {item.element && (
                        <span className={`chip ml-2 ${ELEMENT_COLOR[item.element]}`}>
                          {elementLabel(item.element, lang)}
                        </span>
                      )}
                      {xuantian && (
                        <span className="chip ml-2 text-xuantian border-fuchsia-400/50">
                          {t("xuantianTag")}
                        </span>
                      )}
                    </span>
                    <p className="text-xs text-faded mt-0.5">{itemDisplayDesc(item, lang)}</p>
                    {stat && <p className="text-xs text-cream/80 mt-0.5 font-mono">{stat}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface RankPlayer {
  name: string;
  realm_idx: number;
  exp: number;
  xianli: number;
  futu_floor: number;
  total_kills?: number;
  dead: boolean;
}

interface PlayerProfile {
  name: string;
  realmIdx: number;
  exp: number;
  xianli: number;
  futuFloor: number;
  sectId: string | null;
  age: number;
  day: number;
  dead: boolean;
  seenCount: number;
  lordsSeenCount: number;
  learnedCount: number;
  equippedWeapon: string | null;
  equippedRobe: string | null;
  equippedAmulet: string | null;
  equippedTalisman: string | null;
  equippedPet: string | null;
  equippedMing: string | null;
}

function PlayerDetailCard({ profile, onClose }: { profile: PlayerProfile; onClose: () => void }) {
  const lang = useGame((x) => x.language);
  const t = useT();
  const isXian = REALMS[profile.realmIdx]?.stage >= 10;
  const gear: [DictKey, string | null][] = [
    ["slotWeapon", profile.equippedWeapon],
    ["slotRobe", profile.equippedRobe],
    ["slotAmulet", profile.equippedAmulet],
    ["slotTalisman", profile.equippedTalisman],
    ["slotPet", profile.equippedPet],
    ["slotMing", profile.equippedMing],
  ];
  return (
    <div
      className={`border rounded-sm p-4 mb-3 ${isXian ? "border-fuchsia-400/60 bg-fuchsia-400/5" : "border-gold/50 bg-gold/5"}`}
    >
      <div className="flex items-baseline justify-between mb-2">
        <span className={`text-lg font-bold ${nameColorOf(REALMS[profile.realmIdx]?.stage ?? 1)}`}>
          {profile.name}
          {profile.dead && (
            <span className="chip ml-2 text-vermillion border-vermillion/50">{t("deadTag")}</span>
          )}
        </span>
        <button className="chip hover:text-cream py-1.5 px-2.5" onClick={onClose}>
          {t("profileClose")}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-y-1 text-sm">
        <span className="text-faded">{t("profileRealm")}</span>
        <span className={`text-right ${isXian ? "text-fuchsia-300" : ""}`}>
          {realmDisplayName(REALMS[profile.realmIdx], lang)}
        </span>
        <span className="text-faded">{t("profileSect")}</span>
        <span className="text-right">
          {(() => {
            const sect = SECTS.find((x) => x.id === profile.sectId);
            return sect ? sectDisplayName(sect, lang) : t("statLoose");
          })()}
        </span>
        <span className="text-faded">{t("profileExp")}</span>
        <span className="text-right font-mono">{profile.exp}</span>
        {profile.xianli > 0 && (
          <>
            <span className="text-faded">{t("profileXianli")}</span>
            <span className="text-right font-bold text-fuchsia-400">
              {t("profileXianliUnit").replace("{n}", String(profile.xianli))}
            </span>
          </>
        )}
        {profile.futuFloor > 0 && (
          <>
            <span className="text-faded">{t("profileFutu")}</span>
            <span className="text-right font-bold text-amber-300">
              {t("profileFutuValue").replace("{n}", String(profile.futuFloor))}
            </span>
          </>
        )}
        <span className="text-faded">{t("profileLifeCult")}</span>
        <span className="text-right">
          {t("profileLifeCultValue")
            .replace("{age}", String(profile.age))
            .replace("{day}", String(profile.day))}
        </span>
        <span className="text-faded">{t("profileDexRank")}</span>
        <span className="text-right text-xs">
          {t("profileDexRankValue")
            .replace("{seen}", String(profile.seenCount))
            .replace("{lords}", String(profile.lordsSeenCount))
            .replace("{learned}", String(profile.learnedCount))}
        </span>
      </div>
      <div className="divider">{t("profileEquip")}</div>
      <div className="grid grid-cols-2 gap-y-1 text-sm">
        {gear.map(([labelKey, id]) => {
          const it = id ? itemById(id) : null;
          const xuantian = id ? isXuantianArtifact(id) : false;
          const nameCls = xuantian
            ? "text-xuantian"
            : labelKey === "slotPet"
              ? "text-fuchsia-300"
              : it && isXianItem(it)
                ? XIAN_ITEM_COLOR
                : "text-cream";
          return (
            <div key={labelKey} className="contents">
              <span className="text-faded">{t(labelKey)}</span>
              {it ? (
                <span className="text-right">
                  <Tooltip
                    content={[itemStatLine(it, t, lang), itemDisplayDesc(it, lang)].filter(Boolean).join(" · ")}
                  >
                    <span className={`${nameCls} cursor-help underline decoration-dotted decoration-faded/40 underline-offset-2`}>
                      {itemDisplayName(it, lang)}
                    </span>
                  </Tooltip>
                </span>
              ) : (
                <span className="text-right text-faded/50">—</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function usePlayerLookup() {
  const t = useT();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [err, setErr] = useState("");
  const lookup = async (name: string) => {
    if (!name.trim()) return;
    setErr("");
    try {
      const j = await (
        await fetch(`/api/ranking?player=${encodeURIComponent(name.trim())}`)
      ).json();
      if (j.ok) setProfile(j.profile);
      else {
        setProfile(null);
        setErr(j.error ?? t("playerNotFound"));
      }
    } catch {
      setErr(t("lookupFailed"));
    }
  };
  return { profile, setProfile, err, lookup };
}

type Board = "xiu" | "exp" | "futu" | "kill";

// 各榜單主題色的完整 class 組合(全部寫死字面值,避免動態組字串被 Tailwind JIT 掃描漏收):
// 修仙榜/修為榜沿用金色,浮屠塔榜維持琥珀色,獵殺榜新增沿用綠色(jade)。
interface BoardStyle {
  tabActive: string; // 分頁按鈕選中時
  text: string; // 純文字色(如「我的排名」數字)
  rowActive: string; // 排行列為本人時的框線/底色
  youTag: string; // 「你」標籤文字色(半透明)
}
const BOARD_STYLES: Record<Board, BoardStyle> = {
  xiu: {
    tabActive: "border-gold bg-gold/15 text-gold",
    text: "text-gold",
    rowActive: "border-gold/60 bg-gold/10",
    youTag: "text-gold/70",
  },
  exp: {
    tabActive: "border-gold bg-gold/15 text-gold",
    text: "text-gold",
    rowActive: "border-gold/60 bg-gold/10",
    youTag: "text-gold/70",
  },
  futu: {
    tabActive: "border-amber-300 bg-amber-300/15 text-amber-300",
    text: "text-amber-300",
    rowActive: "border-amber-300/60 bg-amber-300/10",
    youTag: "text-amber-300/70",
  },
  kill: {
    tabActive: "border-jade bg-jade/15 text-jade",
    text: "text-jade",
    rowActive: "border-jade/60 bg-jade/10",
    youTag: "text-jade/70",
  },
};

function RankTab() {
  const s = useGame((x) => x.save)!;
  const lang = useGame((x) => x.language);
  const t = useT();
  const [board, setBoard] = useState<Board>("xiu");
  const [players, setPlayers] = useState<RankPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const { profile, setProfile, err, lookup } = usePlayerLookup();

  const boards: [Board, string, string][] = [
    ["xiu", t("boardXiu"), t("boardXiuDesc")],
    ["exp", t("boardExp"), t("boardExpDesc")],
    ["futu", t("boardFutu"), t("boardFutuDesc")],
    ["kill", t("boardKill"), t("boardKillDesc")],
  ];
  const boardMeta = boards.find((b) => b[0] === board)!;
  const style = BOARD_STYLES[board];

  const refresh = async (b: Board = board) => {
    setLoading(true);
    try {
      const j = await (await fetch(`/api/ranking?type=${b}`)).json();
      setPlayers(j.players ?? []);
    } catch {
      /* ignore */
    }
    setLoading(false);
  };
  useEffect(() => {
    refresh(board);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  const myRank = players.findIndex((p) => p.name === s.name) + 1;

  // 各榜右側顯示的主數值
  const rightValue = (p: RankPlayer) => {
    if (board === "kill")
      return (
        <span className="text-jade font-bold">
          {t("killCountValue").replace("{n}", String(p.total_kills ?? 0))}
        </span>
      );
    if (board === "futu")
      return (
        <span className="text-amber-300 font-bold">
          {t("futuFloorValue").replace("{n}", String(p.futu_floor))}
        </span>
      );
    if (board === "exp")
      return (
        <>
          <span className="text-jade font-mono">{t("expValue").replace("{n}", String(p.exp))}</span>
          <span className="text-xs text-faded ml-2">{realmDisplayName(REALMS[p.realm_idx], lang)}</span>
        </>
      );
    // 修仙榜
    return (
      <>
        <span>{realmDisplayName(REALMS[p.realm_idx], lang)}</span>
        {p.xianli > 0 && (
          <span className="text-xs text-fuchsia-400 ml-2">
            {t("xianliValueShort").replace("{n}", String(p.xianli))}
          </span>
        )}
      </>
    );
  };

  return (
    <div className="space-y-2">
      {/* 四榜切換 */}
      <div className="flex gap-1.5 flex-wrap">
        {boards.map(([b, label]) => (
          <button
            key={b}
            onClick={() => setBoard(b)}
            className={`px-3 py-1 text-sm rounded-sm border transition-colors ${
              board === b ? BOARD_STYLES[b].tabActive : "border-faded/30 text-faded hover:text-cream"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-faded">
        {boardMeta[2]}。
        {myRank > 0 && (
          <>
            {t("yourRankLine")}
            <span className={style.text}> {myRank} </span>
            {t("yourRankSuffix")}
          </>
        )}
        <button className="chip ml-3 hover:text-gold py-1.5 px-2.5" onClick={() => refresh()}>
          {t("btnRefresh")}
        </button>
      </p>
      <div className="flex gap-2 items-center">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && lookup(query)}
          placeholder={t("searchPlaceholder")}
          className="flex-1 bg-smoke border border-faded/30 rounded-sm px-2 py-1.5 text-sm text-parchment"
        />
        <button className="btn" onClick={() => lookup(query)}>
          {t("btnSearch")}
        </button>
      </div>
      {err && <p className="text-sm text-vermillion">{err}</p>}
      {profile && <PlayerDetailCard profile={profile} onClose={() => setProfile(null)} />}
      {loading && <p className="text-sm text-faded">{t("boardUpdating")}</p>}
      {!loading && players.length === 0 && (
        <p className="text-sm text-faded">
          {board === "futu" ? t("futuBoardEmpty") : board === "kill" ? t("killBoardEmpty") : t("boardEmpty")}
        </p>
      )}
      {players.map((p, i) => {
        const me = p.name === s.name;
        return (
          <button
            key={p.name + i}
            onClick={() => lookup(p.name)}
            className={`w-full text-left flex items-center justify-between border rounded-sm p-2.5 transition-colors hover:border-gold/60 ${
              me ? style.rowActive : "border-faded/20"
            }`}
          >
            <div className="flex items-baseline gap-3 min-w-0">
              <span
                className={`font-mono text-sm w-6 text-right shrink-0 ${i < 3 ? style.text : "text-faded"}`}
              >
                {i + 1}
              </span>
              <div className="min-w-0">
                <span className={`font-bold ${nameColorOf(REALMS[p.realm_idx]?.stage ?? 1)}`}>
                  {p.name}
                </span>
                {me && <span className={`text-xs ${style.youTag} ml-2`}>{t("youTag")}</span>}
                {p.dead && (
                  <span className="chip ml-2 text-vermillion border-vermillion/50">{t("deadTag")}</span>
                )}
              </div>
            </div>
            <span className="text-sm text-cream shrink-0 ml-3">{rightValue(p)}</span>
          </button>
        );
      })}
      {board === "kill" && (
        <details className="border border-faded/20 rounded-sm p-2.5">
          <summary className="cursor-pointer text-sm text-jade select-none">
            {t("monsterDropListTitle")}
          </summary>
          <p className="text-xs text-faded mt-2 mb-2">{t("monsterDropListNote")}</p>
          <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
            {MONSTERS.map((mon) => (
              <div key={mon.id} className="text-xs border-t border-faded/10 pt-1.5 first:border-t-0 first:pt-0">
                <span className="font-bold">{monsterDisplayName(mon, lang)}</span>
                <span className="text-faded ml-2">
                  {(() => {
                    // 5.2 版:跨界道具/異獸坐騎等依階層統一追加的掉落,一併列出
                    const drops = [...mon.drops, ...geoDropsOf(mon)];
                    return drops.length === 0
                      ? t("monsterDropNone")
                      : drops.map((d, i) => {
                          const item = itemById(d.id);
                          return (
                            <span
                              key={d.id}
                              className={itemNameColor(item, isXuantianArtifact(d.id))}
                            >
                              {itemDisplayName(item, lang)}
                              {i < drops.length - 1 ? "、" : ""}
                            </span>
                          );
                        });
                  })()}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
