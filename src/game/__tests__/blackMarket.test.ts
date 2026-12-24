// 黑市付費道具:玄天法果(法力 +10%,終身 1 顆)、天命果(氣血 +10%,最多 2 顆)、祈天盤(自選當前時段天地靈氣)
import { describe, it, expect, afterEach } from "vitest";
import { applyAction, newSave, statsOf, blackMarketBlockReason } from "../engine";
import { setWeatherOverride, weatherFor, weatherSlotOf } from "../data/weather";
import { BLACK_MARKET_CATALOG } from "../data/blackMarket";
import { itemById } from "../data/items";

afterEach(() => setWeatherOverride(null));

describe("黑市目錄", () => {
  it("玄命果 / 長元果 / 倍力丹 / 玄天法果 / 天命果 / 祈天盤 / 飄渺符,且都有對應道具", () => {
    expect(BLACK_MARKET_CATALOG.map((e) => [e.itemId, e.priceUsd])).toEqual([
      ["panlongtaoshu", 30],
      ["changyuanguo", 5],
      ["beilidan", 10],
      ["xuantian_faguo", 25],
      ["tianming_guo", 15],
      ["qitianpan", 10],
      ["piaomiaofu", 2],
    ]);
    for (const e of BLACK_MARKET_CATALOG) expect(itemById(e.itemId), e.itemId).toBeTruthy();
  });
});

describe("長元果", () => {
  it("壽元上限 +2000", () => {
    expect(itemById("changyuanguo")?.life).toBe(2000);
  });
});

describe("玄天法果", () => {
  it("法力上限永久 +10%,終身僅能服用一顆", () => {
    const s = newSave("測試員", "huadao");
    const base = statsOf(s).mpMax;
    s.inventory["xuantian_faguo"] = 2;
    const r = applyAction(s, "useItem", { itemId: "xuantian_faguo" });
    expect(statsOf(r.save).mpMax).toBe(Math.floor(base * 1.1));
    expect(r.save.mp).toBe(statsOf(r.save).mpMax);
    const r2 = applyAction(r.save, "useItem", { itemId: "xuantian_faguo" });
    expect(r2.save.faguoUsed).toBe(1);
    expect(r2.save.inventory["xuantian_faguo"]).toBe(1); // 第二顆不會被吃掉
  });

  it("已服用或已持有時拒絕購買", () => {
    const s = newSave("測試員", "huadao");
    expect(blackMarketBlockReason(s, "xuantian_faguo")).toBeNull();
    s.inventory["xuantian_faguo"] = 1;
    expect(blackMarketBlockReason(s, "xuantian_faguo")).toBeTruthy();
  });
});

describe("天命果", () => {
  it("每顆氣血上限 +10%,最多 2 顆", () => {
    const s = newSave("測試員", "huadao");
    const base = statsOf(s).hpMax;
    s.inventory["tianming_guo"] = 3;
    let r = applyAction(s, "useItem", { itemId: "tianming_guo" });
    expect(statsOf(r.save).hpMax).toBe(Math.floor(base * 1.1));
    r = applyAction(r.save, "useItem", { itemId: "tianming_guo" });
    expect(statsOf(r.save).hpMax).toBe(Math.floor(base * 1.2));
    expect(r.save.hp).toBe(statsOf(r.save).hpMax);
    r = applyAction(r.save, "useItem", { itemId: "tianming_guo" });
    expect(r.save.tianmingStacks).toBe(2);
    expect(r.save.inventory["tianming_guo"]).toBe(1);
  });

  it("已服用 + 持有達 2 顆時拒絕購買", () => {
    const s = newSave("測試員", "huadao");
    s.tianmingStacks = 1;
    expect(blackMarketBlockReason(s, "tianming_guo")).toBeNull();
    s.inventory["tianming_guo"] = 1;
    expect(blackMarketBlockReason(s, "tianming_guo")).toBeTruthy();
  });
});

describe("祈天盤", () => {
  it("把當前時段的天地靈氣改為自選屬性,只在該時段有效", () => {
    setWeatherOverride(undefined);
    const s = newSave("測試員", "huadao");
    s.inventory["qitianpan"] = 1;
    const now = Date.now();
    const r = applyAction(s, "useItem", { itemId: "qitianpan", weather: "雷" });
    expect(r.save.inventory["qitianpan"] ?? 0).toBe(0);
    expect(r.save.weatherPick).toEqual({ slot: weatherSlotOf(now), kind: "雷" });
    expect(weatherFor(r.save.weatherPick, now).kind).toBe("雷");
    // 下一個時段恢復全服天氣
    const later = weatherFor(r.save.weatherPick, now + 12 * 3_600_000);
    expect(later.kind).toBe(weatherFor(null, now + 12 * 3_600_000).kind);
  });

  it("未選擇或選了不存在的天氣時不消耗", () => {
    const s = newSave("測試員", "huadao");
    s.inventory["qitianpan"] = 1;
    const r = applyAction(s, "useItem", { itemId: "qitianpan", weather: "風" });
    expect(r.error).toBeTruthy();
    expect(r.save.inventory["qitianpan"]).toBe(1);
  });
});
