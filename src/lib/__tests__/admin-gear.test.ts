import { describe, expect, it } from "vitest";
import { buildGearCatalog, tierLabelOf } from "../admin-gear";
import { ITEMS } from "../../game/data/items";

const rows = buildGearCatalog();
const row = (id: string) => rows.find((r) => r.id === id)!;

describe("裝備總表", () => {
  it("收錄所有可裝備的道具", () => {
    const kinds = ["artifact", "robe", "treasure", "amulet", "talisman", "pet", "mingqi", "mount"];
    expect(rows.length).toBe(ITEMS.filter((i) => kinds.includes(i.kind)).length);
  });
  it("列出掉落(含機率與出沒處)、煉製、玄天煉化與坐騎掉落", () => {
    const drop = row("dz_guangyin_jian").sources.find((s) => s.type === "drop")!;
    expect(drop.label).toContain("古或今");
    expect(drop.chance).toBe(0.05);
    expect(row("bh_g_xiaoyue_ren").sources.some((s) => s.type === "craft")).toBe(true);
    expect(row("bh_g_xiaoyue_ren").quality).toBe("煉製 ±30%");
    expect(row("xuantian_zhanling_jian").sources.some((s) => s.type === "xuantian")).toBe(true);
    expect(row("xuantian_zhanling_jian").quality).toBe("100%~300%");
    expect(row("kunpeng_zuoqi").sources.some((s) => s.type === "drop")).toBe(true);
  });
  it("強度帶以最早取得的階層為準,仙界依仙域", () => {
    expect(row("bh_g_xiaoyue_ren").tierLabel).toBe("仙界 · 北寒仙域");
    expect(tierLabelOf("4")).toBe("元嬰期");
  });
  it("同級比只在同部位、同強度帶至少 3 件時計算;沒有取得方式的會被標出", () => {
    for (const r of rows) {
      if (r.flag === "high") expect(Math.max(r.atkRatio ?? 0, r.defRatio ?? 0)).toBeGreaterThanOrEqual(1.8);
    }
    expect(rows.some((r) => r.notes.includes("目前沒有任何取得方式"))).toBe(true);
  });
});
