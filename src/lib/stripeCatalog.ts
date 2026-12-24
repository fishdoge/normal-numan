// Stripe 商品清單(伺服器端專用):由遊戲內的黑市目錄 + 付費復活自動推導,遊戲資料是唯一來源。
// - 每個商品用固定的 Product id(nh_ 開頭),重複同步只會更新、不會重複建立
// - 價格用 lookup_key 標記(含金額,例如 nh_bm_beilidan_usd_1000),改價時同步會建立新價格並停用舊的
// 同步指令:npm run stripe:sync(見 scripts/stripe-sync-products.ts)
import type Stripe from "stripe";
import { BLACK_MARKET_CATALOG, REVIVAL_PRICE_USD, TIANTING_DONATION_USD } from "../game/data/blackMarket";
import { itemById } from "../game/data/items";

export interface StripeCatalogEntry {
  productId: string;
  name: string;
  description?: string;
  priceUsd: number;
  metadata: Record<string, string>;
}

export const REVIVAL_PRODUCT_ID = "nh_revival";
export const TIANTING_PRODUCT_ID = "nh_tianting";
export const blackMarketProductId = (itemId: string) => `nh_bm_${itemId}`;
export const lookupKeyOf = (e: { productId: string; priceUsd: number }) =>
  `${e.productId}_usd_${Math.round(e.priceUsd * 100)}`;

export function stripeCatalog(): StripeCatalogEntry[] {
  return [
    {
      productId: REVIVAL_PRODUCT_ID,
      name: "向仙班祈禱 · 六道輪迴盤復活",
      description: "道隕後死而復生,修為、境界、裝備、庫存原封不動(終身限用一次)",
      priceUsd: REVIVAL_PRICE_USD,
      metadata: { kind: "revival" },
    },
    {
      productId: TIANTING_PRODUCT_ID,
      name: "協助建造天庭",
      description: "捐獻建造天庭,道號與事蹟將永遠刻在三生石上",
      priceUsd: TIANTING_DONATION_USD,
      metadata: { kind: "tianting" },
    },
    ...BLACK_MARKET_CATALOG.map(({ itemId, priceUsd }) => {
      const item = itemById(itemId);
      return {
        productId: blackMarketProductId(itemId),
        name: `黑市 · ${item?.name ?? itemId}`,
        description: item?.effect ?? item?.desc,
        priceUsd,
        metadata: { kind: "black_market", item_id: itemId },
      };
    }),
  ];
}

// 冪等同步:建立 / 更新商品,確保每個商品有一個符合目前金額的 USD 一次性價格,並設為預設價格
export async function syncStripeCatalog(stripe: Stripe, log: (msg: string) => void = console.log) {
  for (const entry of stripeCatalog()) {
    const fields = {
      name: entry.name,
      ...(entry.description ? { description: entry.description } : {}),
      metadata: entry.metadata,
    };
    let product: Stripe.Product;
    try {
      product = await stripe.products.retrieve(entry.productId);
      product = await stripe.products.update(entry.productId, { ...fields, active: true });
      log(`更新商品 ${entry.productId}  ${entry.name}`);
    } catch (err) {
      if ((err as { code?: string }).code !== "resource_missing") throw err;
      product = await stripe.products.create({ id: entry.productId, ...fields });
      log(`建立商品 ${entry.productId}  ${entry.name}`);
    }

    const lookupKey = lookupKeyOf(entry);
    const unitAmount = Math.round(entry.priceUsd * 100);
    const found = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    let price = found.data[0];
    if (!price || price.product !== product.id || price.unit_amount !== unitAmount || price.currency !== "usd") {
      price = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        unit_amount: unitAmount,
        lookup_key: lookupKey,
        transfer_lookup_key: true,
        metadata: entry.metadata,
      });
      log(`  建立價格 ${price.id}  USD ${entry.priceUsd}  (${lookupKey})`);
    } else {
      log(`  價格已存在 ${price.id}  USD ${entry.priceUsd}`);
    }

    if (product.default_price !== price.id) {
      await stripe.products.update(product.id, { default_price: price.id });
    }
    // 停用同一商品底下的其他舊價格(改價後留下的)
    const others = await stripe.prices.list({ product: product.id, active: true, limit: 100 });
    for (const p of others.data) {
      if (p.id !== price.id) {
        await stripe.prices.update(p.id, { active: false });
        log(`  停用舊價格 ${p.id}`);
      }
    }
  }
}
