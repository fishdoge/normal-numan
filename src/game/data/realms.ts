import { Realm } from "../types";

// 大境界(取材凡人修仙傳:人界→靈界→飛昇)
// stage: 1煉氣 2築基 3結丹 4元嬰 5化神 6煉虛 7合體 8大乘 9渡劫
// lifespan: 該大境界壽元上限(載),取材原著設定
const MAJORS = [
  { name: "練氣期", exp: 30, hp: 50, mp: 25, atk: 5, brk: 0.95, life: 120 },
  { name: "築基期", exp: 110, hp: 150, mp: 80, atk: 16, brk: 0.85, life: 200 },
  { name: "結丹期", exp: 380, hp: 450, mp: 240, atk: 50, brk: 0.75, life: 400 },
  { name: "元嬰期", exp: 1300, hp: 1400, mp: 720, atk: 160, brk: 0.65, life: 1200 },
  { name: "化神期", exp: 4500, hp: 4200, mp: 2200, atk: 500, brk: 0.55, life: 2000 },
  { name: "煉虛期", exp: 15000, hp: 13000, mp: 6800, atk: 1600, brk: 0.5, life: 6000 },
  { name: "合體期", exp: 52000, hp: 40000, mp: 21000, atk: 5000, brk: 0.45, life: 15000 },
  { name: "大乘期", exp: 180000, hp: 120000, mp: 63000, atk: 12000, brk: 0.4, life: 40000 },
];

// 前/中/後期 修為與屬性倍率
const MINORS: [string, number, number][] = [
  ["前期", 1, 1],
  ["中期", 2.4, 1.55],
  ["後期", 5.5, 2.4],
];

// ── 符寶戰鬥系統:法力上限改為緩步線性成長(設計文件 pvp-territory-design.md 第九節 9.2) ──
// 舊制 mpMax 跟著 hp/atk 一起指數成長到真仙/金仙期兩百萬級,符寶化之後法力池要當「每回合的戰術
// 籌碼」用(類似爐石法力水晶),不能再跟著境界爆炸——爆炸了「這回合要不要梭哈三招」的取捨感會被
// 稀釋掉。改用固定的起始值 + 每次突破緩步加值,起手 200、一路突破到太乙境封頂 445,全程只成長
// 約 2.2 倍,而不是舊制的近萬倍。
const MP_BASE = 200; // 練氣期前期(角色起始)法力上限
const MP_MINOR_STEP = 5; // 每次小境界突破(前期→中期→後期)
const MP_MAJOR_BONUS = 10; // 大境界突破(跨大境界/晉升新大境界)在小境界成長之上的額外加成
let mpRunning = MP_BASE;
function nextMp(isMajorBreak: boolean): number {
  mpRunning += MP_MINOR_STEP + (isMajorBreak ? MP_MAJOR_BONUS : 0);
  return mpRunning;
}

export const REALMS: Realm[] = MAJORS.flatMap((M, i) =>
  MINORS.map(([label, expMul, statMul], j) => ({
    id: `r${i}_${j}`,
    name: `${M.name} ${label}`,
    stage: i + 1,
    expNeed: Math.floor(M.exp * expMul),
    hpMax: Math.floor(M.hp * statMul),
    mpMax: i === 0 && j === 0 ? MP_BASE : nextMp(j === 0),
    atk: Math.floor(M.atk * statMul),
    // 後期→下一大境界 是大關卡,成功率驟降
    breakChance: j < 2 ? 0.95 : M.brk,
    lifespan: M.life,
  })),
);

// 仙界大境界(5.5 版拆前中後期):前期數值沿用原本的單一境界,中/後期逐步往下一大境界靠近
const XIAN_MAJORS = [
  { id: "feisheng", name: "真仙境", stage: 10, hp: 500000, atk: 30000, pill: "zhenxiandan" },
  { id: "jinxian_realm", name: "金仙境", stage: 11, hp: 1200000, atk: 50000, pill: "jinxiandan" },
  { id: "taiyi_realm", name: "太乙境", stage: 12, hp: 2000000, atk: 120000, pill: "taiyidan" },
];
// [名稱, 氣血倍率, 攻擊倍率, 突破成功率]
const XIAN_MINORS: [string, number, number, number][] = [
  ["前期", 1, 1, 0.65],
  ["中期", 1.3, 1.25, 0.4],
  ["後期", 1.6, 1.5, 0],
];
// 小境界突破所需丹藥(渡劫飛昇的真仙丹另由天劫試煉處理,見 engine.ts breakthrough)
export const REALM_BREAK_PILL: Record<string, string> = Object.fromEntries(
  XIAN_MAJORS.flatMap((M) => [
    [M.id, M.pill],
    [`${M.id}_2`, M.pill],
  ]),
);
// 舊版(5.4 以前)境界序號 25/26/27 分別是真仙/金仙/太乙;5.5 版插入中後期後,舊存檔由 normalizeSave 依此轉換
export const LEGACY_XIAN_REALM_IDS = ["feisheng", "jinxian_realm", "taiyi_realm"];
export const LEGACY_XIAN_REALM_BASE = 25;
export const REALM_SCHEMA = 2;

REALMS.push(
  {
    id: "dujie",
    name: "渡劫期",
    stage: 9,
    expNeed: 600000,
    hpMax: 380000,
    mpMax: nextMp(true),
    atk: 20000,
    breakChance: 0.3,
    lifespan: 100000,
  },
  // 5.5 版:真仙、金仙、太乙各分前/中/後期。前期沿用原本的 id,舊程式與舊存檔不必改;
  // 小境界突破靠丹藥(真仙丹 / 金仙丹 / 太乙丹):前→中 65%、中→後 40%(breakChance,命器加成照算);
  // 後期再往上沿用原本的機緣:真仙後期服金魂丹晉金仙、金仙後期於太乙殿突破太乙。
  ...XIAN_MAJORS.flatMap((M) =>
    XIAN_MINORS.map(([label, hpMul, atkMul, chance], j) => ({
      id: j === 0 ? M.id : `${M.id}_${j + 1}`,
      name: `${M.name} ${label}`,
      stage: M.stage,
      expNeed: 9999999999, // 真仙以上修為只靠斬妖累積,不用於突破
      hpMax: Math.floor(M.hp * hpMul),
      mpMax: nextMp(j === 0),
      atk: Math.floor(M.atk * atkMul),
      breakChance: chance,
      lifespan: 99999999, // 仙人無壽
    })),
  ),
);
