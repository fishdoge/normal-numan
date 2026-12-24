import { NextRequest, NextResponse } from "next/server";
import { sql, userFromToken, ensureSchema } from "@/lib/db";
import { itemById } from "@/game/data/items";
import { createCheckout, blackMarketItemOf, blackMarketCheckoutName } from "@/lib/payments";
import { blackMarketProductId, TIANTING_PRODUCT_ID } from "@/lib/stripeCatalog";
import { reconcileToken } from "@/lib/fulfillment";
import { logCheckoutCreated } from "@/lib/paymentLog";
import { TIANTING_ITEM_ID, TIANTING_DONATION_USD } from "@/game/data/blackMarket";
import { blackMarketBlockReason, SaveData } from "@/game/engine";

export const runtime = "nodejs";

// POST:{ itemId }——玩家於黑市點擊「購買」,向 Stripe 建立 Checkout Session(信用卡 / Link)。
// 實際發放道具一律等 /api/webhooks/stripe 收到已驗證的付款成功通知後才會執行,此處僅登記請求。
export async function POST(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const itemId = String((await req.json())?.itemId ?? "");
  // 5.6 版:協助建造天庭(捐獻)與黑市道具走同一條購買流程
  const isTianting = itemId === TIANTING_ITEM_ID;
  const bm = isTianting ? { itemId, priceUsd: TIANTING_DONATION_USD } : blackMarketItemOf(itemId);
  if (!bm) return NextResponse.json({ error: "無此黑市商品" }, { status: 400 });

  // 已服用 + 持有達上限(倍力丹 / 玄天法果 / 天命果)時直接拒絕這筆付款請求,避免玩家真的花錢卻拿到用不了的道具
  const saveRows = await sql`SELECT data FROM saves WHERE user_id = ${user.id}`;
  const save = (saveRows[0] as { data: SaveData } | undefined)?.data;
  const blocked = blackMarketBlockReason(save, itemId);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 400 });

  let checkout;
  try {
    checkout = await createCheckout({
      productId: isTianting ? TIANTING_PRODUCT_ID : blackMarketProductId(itemId),
      name: isTianting ? "協助建造天庭" : blackMarketCheckoutName(itemId),
      description: isTianting
        ? "捐獻建造天庭,道號與事蹟將永遠刻在三生石上"
        : (itemById(itemId)?.effect ?? itemById(itemId)?.desc),
      priceUsd: bm.priceUsd,
      userId: user.id,
      successUrl: `${req.nextUrl.origin}/?purchased=1&checkout_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${req.nextUrl.origin}/`,
      metadata: { purchase_user_id: String(user.id), item_id: itemId },
    });
  } catch (err) {
    console.error("[blackmarket] 建立 Stripe Checkout Session 失敗", err);
    return NextResponse.json({ error: "付款服務暫時無法使用,請稍後再試。" }, { status: 502 });
  }

  await sql`INSERT INTO item_purchase_requests (token, user_id, item_id) VALUES (${checkout.id}, ${user.id}, ${itemId})`;
  await logCheckoutCreated({
    token: checkout.id,
    userId: user.id,
    kind: isTianting ? "tianting" : "item",
    itemId,
    amountUsd: bm.priceUsd,
  });

  return NextResponse.json({
    ok: true,
    token: checkout.id,
    url: checkout.url,
    itemName: isTianting ? "協助建造天庭" : (itemById(itemId)?.name ?? itemId),
  });
}

// GET ?token=... :供黑市頁面輪詢付款/發放進度
export async function GET(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const token = req.nextUrl.searchParams.get("token");
  if (!token) return NextResponse.json({ error: "缺少 token" }, { status: 400 });

  const read = async () =>
    (
      await sql`
    SELECT status, item_id FROM item_purchase_requests WHERE token = ${token} AND user_id = ${user.id}`
    )[0] as { status: string; item_id: string } | undefined;
  let row = await read();
  // 還沒收到 webhook:直接向 Stripe 查詢這筆 Session,已付款就當場發放(webhook 延遲或漏送時仍能入帳)
  if (row?.status === "pending") {
    await reconcileToken(token);
    row = await read();
  }
  return NextResponse.json({
    ok: true,
    status: row?.status ?? "not_found",
    itemId: row?.item_id ?? null,
    itemName: row ? (itemById(row.item_id)?.name ?? row.item_id) : null,
  });
}
