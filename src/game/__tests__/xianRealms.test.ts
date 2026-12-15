// 5.5 版:真仙/金仙/太乙各分前中後期;小境界以丹藥突破(前→中 65%、中→後 40%),
// 後期再往上沿用金魂丹、太乙殿;舊存檔序號轉換。另含道祖淨化/抗性、浮屠塔免疫。
import { describe, it, expect, afterEach } from "vitest";
import { applyAction, newSave, normalizeSave, breakChanceOf, monsterTraitsOf, DAOZU_STATUS_RESIST } from "../engine";
import type { SaveData } from "../engine";
import { REALMS, REALM_BREAK_PILL } from "../data/realms";
import { MONSTERS } from "../data/world";
import { mockRandom } from "./testUtils";

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
});
const idx = (id: string) => REALMS.findIndex((r) => r.id === id);
function at(id: string): SaveData {
  const s = newSave("測試員", "huangfeng");
  s.realmIdx = idx(id);
  s.faction = "tianting";
  s.energy = 999;
  normalizeSave(s);
  return s;
}

describe("境界結構", () => {
  it("真仙、金仙、太乙各三期,依序排列;同一大境界前中後期的氣血、攻擊、法力相同", () => {
    const xian = REALMS.filter((r) => r.stage >= 10);
    expect(xian.map((r) => r.name)).toEqual([
      "真仙境 前期", "真仙境 中期", "真仙境 後期",
      "金仙境 前期", "金仙境 中期", "金仙境 後期",
      "太乙境 前期", "太乙境 中期", "太乙境 後期",
    ]);
    // 數值沿用 5.4 版的單一境界
    const base: Record<number, [number, number]> = { 10: [500000, 30000], 11: [1200000, 50000], 12: [2000000, 120000] };
    for (const r of xian) {
      expect([r.hpMax, r.atk], r.id).toEqual(base[r.stage]);
      expect(r.mpMax, r.id).toBe(xian.find((x) => x.stage === r.stage)!.mpMax);
    }
  });
  it("突破丹與成功率:真仙丹、金仙丹、太乙丹;前→中 65%、中→後 40%;後期為 0", () => {
    expect(REALM_BREAK_PILL).toEqual({
      feisheng: "zhenxiandan", feisheng_2: "zhenxiandan",
      jinxian_realm: "jinxiandan", jinxian_realm_2: "jinxiandan",
      taiyi_realm: "taiyidan", taiyi_realm_2: "taiyidan",
    });
    expect(breakChanceOf(at("feisheng"))).toBe(0.65);
    expect(breakChanceOf(at("jinxian_realm_2"))).toBe(0.4);
    expect(breakChanceOf(at("taiyi_realm_3"))).toBe(0);
  });
  it("金仙丹、太乙丹都有出處", () => {
    for (const id of ["zhenxiandan", "jinxiandan", "taiyidan"]) {
      expect(MONSTERS.some((m) => m.drops.some((d) => d.id === id)), id).toBe(true);
    }
  });
});

describe("小境界突破", () => {
  it("沒有丹藥不能突破;成功晉入下一期、丹藥耗盡", () => {
    const s = at("feisheng");
    expect(applyAction(structuredClone(s), "breakthrough").save.realmIdx).toBe(idx("feisheng"));
    s.inventory.zhenxiandan = 1;
    restore = mockRandom([0.64]);
    const r = applyAction(s, "breakthrough");
    expect(r.breakResult?.success).toBe(true);
    expect(r.save.realmIdx).toBe(idx("feisheng_2"));
    expect(r.save.inventory.zhenxiandan ?? 0).toBe(0);
  });
  it("失敗:丹藥照耗、境界不變;中→後 40%", () => {
    const s = at("jinxian_realm_2");
    s.inventory.jinxiandan = 1;
    restore = mockRandom([0.41]);
    const r = applyAction(s, "breakthrough");
    expect(r.breakResult?.success).toBe(false);
    expect(r.save.realmIdx).toBe(idx("jinxian_realm_2"));
    expect(r.save.inventory.jinxiandan ?? 0).toBe(0);
  });
  it("金魂丹須真仙後期;太乙殿須金仙後期", () => {
    const early = at("feisheng_2");
    early.inventory.jinhundan = 1;
    expect(applyAction(early, "useItem", { itemId: "jinhundan" }).save.realmIdx).toBe(idx("feisheng_2"));
    const late = at("feisheng_3");
    late.inventory.jinhundan = 1;
    expect(applyAction(late, "useItem", { itemId: "jinhundan" }).save.realmIdx).toBe(idx("jinxian_realm"));
    const jx = at("jinxian_realm");
    jx.futuFloor = 20;
    for (const id of ["taiyi_jinghun_tianhu", "taiyi_jinghun_zhenlong", "taiyi_jinghun_baxia", "taiyi_jinghun_pixiu"]) jx.inventory[id] = 1;
    expect(applyAction(structuredClone(jx), "ascendTaiyi").save.realmIdx).toBe(idx("jinxian_realm"));
    jx.realmIdx = idx("jinxian_realm_3");
    expect(applyAction(jx, "ascendTaiyi").save.realmIdx).toBe(idx("taiyi_realm"));
  });
});

describe("舊存檔轉換", () => {
  it("舊序號 25/26/27 → 真仙/金仙/太乙前期;只轉一次", () => {
    for (const [old, id] of [[25, "feisheng"], [26, "jinxian_realm"], [27, "taiyi_realm"]] as const) {
      const s = newSave("測試員", "huangfeng");
      delete s.realmSchema;
      s.realmIdx = old;
      normalizeSave(s);
      expect(REALMS[s.realmIdx].id, String(old)).toBe(id);
      const again = s.realmIdx;
      normalizeSave(s);
      expect(s.realmIdx).toBe(again);
    }
    const low = newSave("測試員", "huangfeng");
    delete low.realmSchema;
    low.realmIdx = 10;
    normalizeSave(low);
    expect(low.realmIdx).toBe(10);
  });
});

describe("道祖與浮屠塔", () => {
  it("道祖:負面狀態有一半機率附加不上;特性清單列出", () => {
    expect(DAOZU_STATUS_RESIST).toBe(0.5);
    expect(monsterTraitsOf("daozu_panyue").some((t) => t.includes("道心無垢"))).toBe(true);
    expect(monsterTraitsOf("huanxiang_taisui").some((t) => t.includes("隨機免疫"))).toBe(true);
  });
  it("道祖每回合 30% 機率淨化自身負面狀態", () => {
    const s = at("taiyi_realm");
    s.combat = { monsterId: "daozu_panyue", monsterHp: 1e12, locationId: "t", hand: [], deck: [], discard: [], monsterStatus: [{ kind: "burn", turns: 3 }], playerStatus: [] };
    s.hp = 1e9;
    restore = mockRandom([0.1, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99]);
    const r = applyAction(s, "endTurn").save;
    expect(r.log.some((l) => l.includes("淨化"))).toBe(true);
    expect((r.combat?.monsterStatus ?? []).some((e) => e.kind === "burn")).toBe(false);
  });
  it("浮屠塔每次進場隨機免疫一種五行傷害", () => {
    const s = at("feisheng");
    s.jinyuanUnlocked = true;
    s.location = { zone: "jinyuan" };
    restore = mockRandom([0.5]);
    const r = applyAction(s, "challengeFutu").save;
    expect(["金", "木", "水", "火", "土"]).toContain(r.combat?.futuImmune);
  });
});

describe("BOSS 看破縹緲、太歲天尊幻象重凝", () => {
  const withEvade = (monsterId: string, isLord: boolean) => {
    const s = at("taiyi_realm");
    s.hp = 1e9;
    s.combat = {
      monsterId,
      monsterHp: 1e12,
      locationId: "t",
      isLord,
      hand: [],
      deck: [],
      discard: [],
      monsterStatus: [],
      playerStatus: [{ kind: "evade", turns: 1 }],
    };
    return s;
  };
  it("BOSS 40% 機率無視縹緲:擲出 0.39 看穿並照常出手;0.41 仍被避開", () => {
    restore = mockRandom([0.39, 0.99, 0.5, 0.99, 0.99, 0.99]);
    const hit = applyAction(withEvade("daozu_panyue", true), "endTurn").save;
    expect(hit.log.some((l) => l.includes("看穿你縹緲的身法"))).toBe(true);
    expect(hit.hp).toBeLessThan(1e9);
    restore();
    restore = mockRandom([0.41, 0.99, 0.99, 0.99]);
    const miss = applyAction(withEvade("daozu_panyue", true), "endTurn").save;
    expect(miss.log.some((l) => l.includes("穩穩避開"))).toBe(true);
  });
  it("一般妖獸不會看穿縹緲", () => {
    restore = mockRandom([0, 0, 0, 0, 0, 0]);
    const s = applyAction(withEvade("bh_hanjiao", false), "endTurn").save;
    expect(s.log.some((l) => l.includes("穩穩避開"))).toBe(true);
  });
  it("太歲天尊每兩回合 50% 機率清除負面狀態;單數回合不會", () => {
    const s = at("feisheng");
    s.hp = 1e9;
    s.combat = { monsterId: "huanxiang_taisui", monsterHp: 1e12, locationId: "__futu__", isLord: true, futuFloor: 1, bossHpMax: 1e12, bossAtk: 1, hand: [], deck: [], discard: [], monsterStatus: [{ kind: "burn", turns: 9 }], playerStatus: [] };
    restore = mockRandom(Array(20).fill(0.1));
    const t1 = applyAction(s, "endTurn").save;
    expect(t1.combat?.monsterStatus?.some((e) => e.kind === "burn")).toBe(true);
    const t2 = applyAction(t1, "endTurn").save;
    expect(t2.log.some((l) => l.includes("幻象散而復聚"))).toBe(true);
    expect(t2.combat?.monsterStatus?.some((e) => e.kind === "burn")).toBe(false);
  });
});
