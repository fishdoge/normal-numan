// Stripe 付款設定(向仙班祈禱 · 六道輪迴盤付費復活 + 黑市購買)
// 伺服器端專用:引入 Stripe SDK 並持有 STRIPE_SECRET_KEY,切勿被前端元件("use client")引入。
// STRIPE_SECRET_KEY、STRIPE_WEBHOOK_SECRET 一律只從環境變數讀取,見 .env。
// 結帳使用 Stripe Checkout(託管頁面),付款方式開放信用卡 + Link。
// 商品價格以 price_data 動態帶入,不需要先在 Stripe 後台建立 Product / Price。
import Stripe from "stripe";
import { BLACK_MARKET_CATALOG, REVIVAL_PRICE_USD } from "@/game/data/blackMarket";
import { itemById } from "@/game/data/items";

let client: Stripe | null = null;
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("缺少 STRIPE_SECRET_KEY 環境變數");
  client ??= new Stripe(key);
  return client;
}

export const blackMarketItemOf = (itemId: string) =>
  BLACK_MARKET_CATALOG.find((i) => i.itemId === itemId);

// 建立一次性付款的 Checkout Session;回傳的 session.id 作為 *_requests 表的 token
export async function createCheckout(opts: {
  name: string;
  description?: string;
  priceUsd: number;
  userId: number;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
}) {
  return stripe().checkout.sessions.create({
    mode: "payment",
    // 只開放信用卡與 Link(Link 需在 Stripe 後台 Settings > Payment methods 啟用)
    allowed_payment_method_types: ["card", "link"],
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: Math.round(opts.priceUsd * 100),
          product_data: { name: opts.name, ...(opts.description ? { description: opts.description } : {}) },
        },
      },
    ],
    client_reference_id: String(opts.userId),
    metadata: opts.metadata,
    success_url: opts.successUrl,
    cancel_url: opts.cancelUrl,
  });
}

export const blackMarketCheckoutName = (itemId: string) => `黑市 · ${itemById(itemId)?.name ?? itemId}`;
export const REVIVAL_CHECKOUT_NAME = "向仙班祈禱 · 六道輪迴盤復活";
export { REVIVAL_PRICE_USD };
