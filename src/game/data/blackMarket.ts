// 黑市商品目錄(純資料,前後端共用):皆以 USD 透過 Stripe(信用卡 / Link)購買。
// Stripe SDK 與金鑰屬於伺服器端,見 src/lib/payments.ts(僅能在伺服器端使用,
// 前端元件一律從這裡取得商品清單,避免把付款金鑰打包進前端 bundle)。
export interface BlackMarketEntry {
  itemId: string; // 對應 items.ts 的道具 id
  priceUsd: number;
}

// 向仙班祈禱 · 六道輪迴盤付費復活價格(USD),與黑市共用此純資料檔,理由同上(避免前端引入 Stripe SDK)
export const REVIVAL_PRICE_USD = 15;

export const BLACK_MARKET_CATALOG: BlackMarketEntry[] = [
  { itemId: "panlongtaoshu", priceUsd: 30 }, // 玄命果:延壽
  { itemId: "beilidan", priceUsd: 10 }, // 倍力丹:精力上限 +10%(最多 5 顆)
  { itemId: "xuantian_faguo", priceUsd: 25 }, // 玄天法果:法力上限 +10%(終身 1 顆)
  { itemId: "tianming_guo", priceUsd: 15 }, // 天命果:氣血上限 +10%(最多 2 顆)
  { itemId: "qitianpan", priceUsd: 10 }, // 祈天盤:自選當前時段的天地靈氣(僅對自己生效)
];
