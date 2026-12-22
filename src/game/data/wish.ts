// 5.6 版祈願冊:花 20 仙元石留下一則願望,混沌道祖(開發者)可能幫忙實現
export const WISH_COST_STONES = 2_000_000_000; // 20 仙元石(1 仙元石 = 100,000,000 下品)
export const WISH_MAX_LEN = 50;

// 願望分類:先選分類再寫內容(表單式填寫)
export const WISH_CATEGORIES = [
  { id: "gameplay", zh: "遊戲性", en: "Gameplay" },
  { id: "balance", zh: "平衡性", en: "Balance" },
  { id: "expansion", zh: "拓展性", en: "Expansion" },
  { id: "setting", zh: "設定", en: "Lore & Settings" },
] as const;
export type WishCategory = (typeof WISH_CATEGORIES)[number]["id"];
export const isWishCategory = (v: unknown): v is WishCategory =>
  WISH_CATEGORIES.some((c) => c.id === v);
export const wishCategoryLabel = (id: string | null, lang: "zh" | "en" = "zh") =>
  WISH_CATEGORIES.find((c) => c.id === id)?.[lang] ?? (lang === "zh" ? "未分類" : "Uncategorized");
