// 5.6 版:五階命器(隨機屬性傷害)、屬性靈寵、飄渺符
import { describe, it, expect, afterEach } from "vitest";
import { applyAction, newSave, normalizeSave, statsOf, currentZoneOf } from "../engine";
import type { SaveData } from "../engine";
import { REALMS } from "../data/realms";
import { MONSTERS, MINGQI_DROPS, mingqiDropsOf, RECIPES } from "../data/world";
import { itemById, isKnownItem, parseMingqiVariant, rollMingqiId, MINGQI_TIERS } from "../data/items";
import { mockRandom, freshCombatSave } from "./testUtils";

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
});

describe("命器資料", () => {
  it("五階突破加成依序 +4% / +5% / +6% / +8% / +12%,元嬰期(4)即可佩戴", () => {
    expect(MINGQI_TIERS.map((t) => itemById(t.id).breakBonus)).toEqual([0.04, 0.05, 0.06, 0.08, 0.12]);
    for (const t of MINGQI_TIERS) expect(itemById(t.id).reqStage).toBe(4);
  });

  it("屬性傷害介於 12%~23%,階數越高區間越高", () => {
    expect(MINGQI_TIERS[0].pct[0]).toBe(12);
    expect(MINGQI_TIERS[4].pct[1]).toBe(23);
    for (let i = 1; i < MINGQI_TIERS.length; i++) {
      expect(MINGQI_TIERS[i].pct[0]).toBeGreaterThanOrEqual(MINGQI_TIERS[i - 1].pct[0]);
    }
  });

  it("擲出的命器帶屬性後綴,itemById 解析出屬性與屬性傷害", () => {
    for (const t of MINGQI_TIERS) {
      for (let i = 0; i < 50; i++) {
        const id = rollMingqiId(t.tier);
        const v = parseMingqiVariant(id)!;
        expect(v.pct).toBeGreaterThanOrEqual(t.pct[0]);
        expect(v.pct).toBeLessThanOrEqual(t.pct[1]);
        expect(isKnownItem(id)).toBe(true);
        const item = itemById(id);
        expect(item.kind).toBe("mingqi");
        expect(item.elemDmg?.[v.el]).toBeCloseTo(v.pct / 100);
        expect(item.breakBonus).toBe(itemById(t.id).breakBonus);
      }
    }
    const fire = itemById("mq_dingyuan@火13");
    expect(fire.name).toBe("定元命盤〔火·13%〕");
    expect(fire.element).toBe("火");
  });

  it("六種屬性都擲得出來(含無屬性)", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) seen.add(parseMingqiVariant(rollMingqiId(1))!.el);
    expect([...seen].sort()).toEqual(["土", "無", "木", "水", "火", "金"].sort());
  });

  it("區間外或格式不符的後綴不視為命器變體", () => {
    expect(parseMingqiVariant("mq_dingyuan@火30")).toBeNull();
    expect(parseMingqiVariant("mq_dingyuan@煞13")).toBeNull();
    expect(parseMingqiVariant("mq_dingyuan@113")).toBeNull();
  });
});

describe("命器掉落表", () => {
  it("掉落表裡的怪物都存在,且都是地域王", () => {
    for (const id of Object.keys(MINGQI_DROPS)) {
      const m = MONSTERS.find((x) => x.id === id);
      expect(m, id).toBeTruthy();
      expect(m!.isLord, id).toBe(true);
    }
  });

  it("+12% 道祖命輪只有道祖會掉,+5% 太上金仙會掉,最低階不超過 0.3%", () => {
    const t5 = Object.entries(MINGQI_DROPS).filter(([, ds]) => ds.some((d) => d.tier === 5)).map(([id]) => id);
    expect(t5.every((id) => id.startsWith("daozu_") || id === "lord_zhongtu")).toBe(true);
    expect(mingqiDropsOf("jinxian").some((d) => d.tier === 2)).toBe(true);
    for (const ds of Object.values(MINGQI_DROPS)) for (const d of ds) if (d.tier === 1) expect(d.chance).toBeLessThan(0.003);
    expect(mingqiDropsOf("lord_luanxinghai")[0].tier).toBe(1); // 亂星海(元嬰)是最低階
    expect(mingqiDropsOf("lord_tiannan")).toEqual([]); // 練氣、結丹的王不掉
    expect(mingqiDropsOf("lord_jindi")).toEqual([]);
  });

  it("擊殺地域王時擲中機率就放進儲物袋", () => {
    restore = mockRandom(Array(80).fill(0));
    const s = freshCombatSave("huadao", "lord_luanxinghai", { learned: ["huoqiu"], hand: ["huoqiu"], monsterHp: 1 });
    const r = applyAction(s, "castBatch", { techIds: ["huoqiu"] });
    const got = Object.keys(r.save.inventory).filter((id) => id.startsWith("mq_dingyuan@"));
    expect(got.length).toBe(1);
    expect(r.loot?.rewards?.items).toContain(got[0]);
  });
});

describe("屬性傷害加成", () => {
  it("命器與靈寵的屬性傷害各自計入 statsOf().gearEl", () => {
    const s = newSave("測試員", "huadao");
    s.realmIdx = REALMS.findIndex((r) => r.stage === 11);
    s.equippedMing = "mq_taixu@火19";
    s.equippedPet = "pet_jinwu_chu";
    expect(statsOf(s).gearEl.火).toBeCloseTo(0.37);
    expect(statsOf(s).breakBonus).toBe(0.08);
  });

  it("同屬性符寶傷害提高,不同屬性不受影響", () => {
    const dmgWith = (ming: string | null) => {
      restore?.();
      restore = mockRandom([0.99, 0.5, 0.99, 0.99]);
      const s = freshCombatSave("huadao", "shulang", { learned: ["huoqiu"], hand: ["huoqiu"], monsterHp: 1e9 });
      s.realmIdx = REALMS.findIndex((r) => r.stage === 4);
      s.equippedMing = ming;
      const r = applyAction(s, "castBatch", { techIds: ["huoqiu"] });
      return r.damageEvents!.find((e) => e.target === "monster")!.amount;
    };
    const base = dmgWith(null);
    expect(dmgWith("mq_dingyuan@火14") / base).toBeCloseTo(1.14, 1);
    expect(dmgWith("mq_dingyuan@水14")).toBe(base);
  });

  it("元嬰期以下無法佩戴命器", () => {
    const s = newSave("測試員", "huadao");
    s.inventory["mq_dingyuan@金12"] = 1;
    const r = applyAction(s, "useItem", { itemId: "mq_dingyuan@金12" });
    expect(r.save.equippedMing ?? null).toBeNull();
    s.realmIdx = REALMS.findIndex((x) => x.stage === 4);
    const r2 = applyAction(s, "useItem", { itemId: "mq_dingyuan@金12" });
    expect(r2.save.equippedMing).toBe("mq_dingyuan@金12");
  });

  it("四隻新靈寵分屬不同仙域,只有區域菁英會掉", () => {
    const pets = ["pet_bingpo_qilin", "pet_jinwu_chu", "pet_qiongqi_you", "pet_yaochi_qingluan"];
    const els = new Set(pets.map((p) => Object.keys(itemById(p).elemDmg ?? {})[0]));
    expect(els.size).toBe(4);
    for (const p of pets) {
      const droppers = MONSTERS.filter((m) => m.drops.some((d) => d.id === p));
      expect(droppers.length, p).toBeGreaterThan(0);
      expect(droppers.every((m) => m.elite && !m.id.startsWith("guard_")), p).toBe(true);
      expect(droppers.every((m) => m.drops.find((d) => d.id === p)!.chance <= 0.02), p).toBe(true);
    }
  });
});

describe("飄渺符", () => {
  const xianSave = (zone: string): SaveData => {
    const s = newSave("測試員", "huangfeng");
    s.realmIdx = REALMS.findIndex((r) => r.stage === 10);
    s.faction = "jiuyou";
    s.stones = 1e12;
    s.location = { zone };
    normalizeSave(s);
    return s;
  };

  it("仙界內瞬移到已開通的仙域,並消耗一張", () => {
    const s = xianSave("beihan");
    s.inventory["piaomiaofu"] = 2;
    const r = applyAction(s, "travel", { to: "zhongtu", mode: "piaomiao" });
    expect(r.error).toBeUndefined();
    expect(currentZoneOf(r.save)).toBe("zhongtu");
    expect(r.save.location?.travel).toBeUndefined();
    expect(r.save.inventory["piaomiaofu"]).toBe(1);
  });

  it("飛遁途中也能捏碎,直接改到目的地", () => {
    const s = xianSave("beihan");
    s.inventory["piaomiaofu"] = 1;
    const flying = applyAction(s, "travel", { to: "zhongtu", mode: "fly" }).save;
    expect(flying.location?.travel).toBeTruthy();
    const r = applyAction(flying, "travel", { to: "zhongtu", mode: "piaomiao" });
    expect(r.error).toBeUndefined();
    expect(currentZoneOf(r.save)).toBe("zhongtu");
    expect(r.save.location?.travel).toBeUndefined();
  });

  it("未開通的仙域、沒有飄渺符、身在人間都不能用", () => {
    const s = xianSave("beihan");
    s.inventory["piaomiaofu"] = 1;
    expect(applyAction(s, "travel", { to: "jiling", mode: "piaomiao" }).error).toMatch(/尚未開通/);
    expect(applyAction(xianSave("beihan"), "travel", { to: "zhongtu", mode: "piaomiao" }).error).toMatch(/沒有飄渺符/);
    const low = newSave("測試員", "huangfeng");
    low.inventory["piaomiaofu"] = 1;
    expect(applyAction(low, "travel", { to: "jindi", mode: "piaomiao" }).error).toMatch(/仙界/);
  });
});

describe("六道轉輪鐲(神器命器)", () => {
  const xianFighter = (monsterId: string) => {
    const s = freshCombatSave("huadao", monsterId, { learned: ["huoqiu"], hand: ["huoqiu"], monsterHp: 1e12 });
    s.realmIdx = REALMS.findIndex((r) => r.stage === 10);
    return s;
  };

  it("列在神器分頁,需兩顆太乙丹、太乙精魂與各仙域稀有素材", async () => {
    const { DIVINE_RECIPE_IDS, isDivineItem, forgeMinutesOf } = await import("../data/crafting");
    const rec = RECIPES.find((r) => r.id === "r_liudao_zhuanlun_zhuo")!;
    expect(DIVINE_RECIPE_IDS).toContain(rec.id);
    expect(isDivineItem("liudao_zhuanlun_zhuo@15")).toBe(true);
    expect(rec.materials.find((m) => m.id === "taiyidan")?.n).toBe(2);
    expect(rec.taiyiSoul).toBe(true);
    for (const m of rec.materials) expect(itemById(m.id), m.id).toBeTruthy();
    expect(forgeMinutesOf(rec)).toBe(360);
  });

  it("出爐時傷害加成 12%~18% 隨機,受傷 −8%、戰敗 40% 復活", () => {
    const a = itemById("liudao_zhuanlun_zhuo@12");
    const b = itemById("liudao_zhuanlun_zhuo@18");
    expect(a.dmgPct).toBeCloseTo(0.12);
    expect(b.dmgPct).toBeCloseTo(0.18);
    expect(b.name).toBe("六道轉輪鐲(傷害 +18%)");
    expect(a.kind).toBe("mingqi");
    expect(a.dmgTakenReduce).toBe(0.08);
    expect(a.reviveChance).toBe(0.4);
  });

  it("煉成時擲出 12~18 的後綴", () => {
    const s = xianFighter("shulang");
    s.combat = null;
    s.stones = 1e12;
    s.energy = 9999;
    for (const m of RECIPES.find((r) => r.id === "r_liudao_zhuanlun_zhuo")!.materials) s.inventory[m.id] = 99;
    s.inventory["taiyi_jinghun_tianhu"] = 1;
    restore = mockRandom([0.99, 0.99]); // 不失敗、擲最高
    const started = applyAction(s, "craft", { recipeId: "r_liudao_zhuanlun_zhuo" });
    expect(started.error).toBeUndefined();
    expect(started.save.forge?.recipeId).toBe("r_liudao_zhuanlun_zhuo");
    expect(started.save.inventory["taiyidan"]).toBe(97);
  });

  it("佩戴後符寶傷害提高", () => {
    const dmgWith = (ming: string | null) => {
      restore?.();
      restore = mockRandom([0.99, 0.5, 0.99, 0.99]);
      const s = xianFighter("shulang");
      s.equippedMing = ming;
      return applyAction(s, "castBatch", { techIds: ["huoqiu"] }).damageEvents!.find((e) => e.target === "monster")!.amount;
    };
    const base = dmgWith(null);
    expect(dmgWith("liudao_zhuanlun_zhuo@18") / base).toBeCloseTo(1.18, 1);
  });

  it("佩戴後受到的傷害降低 8%", () => {
    const s = newSave("測試員", "huadao");
    s.equippedMing = "liudao_zhuanlun_zhuo@15";
    expect(statsOf(s).dmgTakenMult).toBeCloseTo(0.92);
    expect(statsOf(s).reviveChance).toBe(0.4);
  });

  it("被擊敗時擲中 40% 就半血復活,每場只觸發一次", () => {
    const s = xianFighter("shulang");
    s.equippedMing = "liudao_zhuanlun_zhuo@15";
    s.hp = 1;
    // 怪物回合:第一擲不閃避(0.99),其餘擲 0 → 必定命中,復活判定擲 0 成功
    restore = mockRandom([0.99, ...Array(40).fill(0)]);
    const r = applyAction(s, "endTurn", {});
    expect(r.save.combat).toBeTruthy();
    expect(r.save.combat?.liudaoRevived).toBe(true);
    expect(r.save.hp).toBe(Math.floor(statsOf(r.save).hpMax / 2));

    // 第二次就不會再復活
    restore();
    restore = mockRandom([0.99, ...Array(40).fill(0)]);
    r.save.hp = 1;
    const r2 = applyAction(r.save, "endTurn", {});
    expect(r2.save.combat).toBeNull();
  });

  it("沒佩戴就照常戰敗", () => {
    const s = xianFighter("shulang");
    s.hp = 1;
    restore = mockRandom([0.99, ...Array(40).fill(0)]);
    const r = applyAction(s, "endTurn", {});
    expect(r.save.combat).toBeNull();
  });
});
