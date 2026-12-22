// 5.6 版雲遊四海特殊事件:合歡宗女魔頭吸光精力(0.05%)、時運不濟失去一點雲遊加成(0.8%)
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyAction,
  newSave,
  energyMaxOf,
  isEnergyFull,
  autoLeaveDwelling,
  normalizeSave,
  WANDER_HEHUAN_CHANCE,
  WANDER_BAD_LUCK_CHANCE,
} from "../engine";
import { SECTS } from "../data/sects";

// 先補齊存檔格式(normalizeSave 本身會用到亂數),之後 mock 的 Math.random 才只會被雲遊本身用到
const ready = () => {
  const s = newSave("測試", SECTS[0].id);
  normalizeSave(s);
  s.stones = 1_000_000_000;
  s.lifeBonus = 1_000_000;
  s.energy = energyMaxOf(s);
  return s;
};

afterEach(() => vi.restoreAllMocks());

describe("雲遊特殊事件", () => {
  it("機率設定:女魔頭 0.05%、時運不濟 0.8%", () => {
    expect(WANDER_HEHUAN_CHANCE).toBe(0.0005);
    expect(WANDER_BAD_LUCK_CHANCE).toBe(0.008);
  });

  it("合歡宗女魔頭:精力歸零,彈出幽綠特殊對話框", () => {
    vi.spyOn(Math, "random").mockReturnValueOnce(0.0001).mockReturnValue(0.99);
    const r = applyAction(ready(), "wander", {});
    expect(r.error).toBeFalsy();
    expect(r.save.energy).toBe(0);
    expect(r.loot?.variant).toBe("hehuan");
  });

  it("時運不濟:從已有的加成扣一點,不會扣成負數", () => {
    const s = ready();
    s.boonAtk = 1; // 只有攻擊有加成,且比一次扣的量還少
    vi.spyOn(Math, "random").mockReturnValueOnce(0.5).mockReturnValueOnce(0.001).mockReturnValue(0);
    const r = applyAction(s, "wander", {});
    expect(r.save.boonAtk).toBe(0);
    expect(r.save.boonHp).toBe(0);
    expect(r.loot?.success).toBe(false);
  });

  it("時運不濟但身上沒有任何加成:照常雲遊,不扣任何東西", () => {
    vi.spyOn(Math, "random").mockReturnValueOnce(0.5).mockReturnValueOnce(0.001).mockReturnValue(0.99);
    const r = applyAction(ready(), "wander", {});
    expect(r.loot?.title).toBe("雲 遊 四 海");
  });
});

describe("宗門仙境精力滿自動離開", () => {
  it("精力滿才算滿;離開後清掉停泊位置並寫見聞錄", () => {
    const s = ready();
    s.dwellingSlot = 2;
    expect(isEnergyFull(s)).toBe(true);
    s.energy = energyMaxOf(s) - 1;
    expect(isEnergyFull(s)).toBe(false);
    autoLeaveDwelling(s);
    expect(s.dwellingSlot).toBeNull();
    expect(s.log.at(-1)).toContain("宗門仙境");
  });
});
