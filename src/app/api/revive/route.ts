import { NextRequest, NextResponse } from "next/server";
import { sql, userFromToken, ensureSchema } from "@/lib/db";
import { SaveData } from "@/game/engine";
import { createCheckout, REVIVAL_CHECKOUT_NAME, REVIVAL_PRICE_USD } from "@/lib/payments";
import { REVIVAL_PRODUCT_ID } from "@/lib/stripeCatalog";
import { reconcileToken } from "@/lib/fulfillment";
import { logCheckoutCreated } from "@/lib/paymentLog";

export const runtime = "nodejs";

// POST:玩家於死亡畫面點擊「向仙班祈禱」,向 Stripe 建立一筆 Checkout Session(信用卡 / Link),
// 回傳付款連結。以 Stripe 回傳的 session.id 作為本次請求的 token,復活的實際套用一律等
// /api/webhooks/stripe 收到已驗證的付款成功通知後才會執行,此處僅登記請求、不涉及信任前端。
export async function POST(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const userRows = await sql`SELECT revival_used FROM users WHERE id = ${user.id}`;
  if ((userRows[0] as { revival_used: boolean } | undefined)?.revival_used) {
    return NextResponse.json(
      { error: "六道輪迴盤終身僅可使用一次,你已用過,此後只能轉世重修。" },
      { status: 400 },
    );
  }

  const saveRows = await sql`SELECT data FROM saves WHERE user_id = ${user.id}`;
  const save = (saveRows[0] as { data: SaveData } | undefined)?.data;
  if (!save || !save.dead) {
    return NextResponse.json({ error: "此刻並非道隕之時,無需向仙班祈禱。" }, { status: 400 });
  }

  let checkout;
  try {
    checkout = await createCheckout({
      productId: REVIVAL_PRODUCT_ID,
      name: REVIVAL_CHECKOUT_NAME,
      priceUsd: REVIVAL_PRICE_USD,
      userId: user.id,
      successUrl: `${req.nextUrl.origin}/?revived=1&checkout_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${req.nextUrl.origin}/`,
      metadata: { revival_user_id: String(user.id) },
    });
  } catch (err) {
    console.error("[revive] 建立 Stripe Checkout Session 失敗", err);
    return NextResponse.json({ error: "付款服務暫時無法使用,請稍後再試。" }, { status: 502 });
  }

  await sql`INSERT INTO revival_requests (token, user_id) VALUES (${checkout.id}, ${user.id})`;
  await logCheckoutCreated({ token: checkout.id, userId: user.id, kind: "revival", itemId: null, amountUsd: REVIVAL_PRICE_USD });

  return NextResponse.json({ ok: true, token: checkout.id, url: checkout.url });
}

// GET ?token=... :供死亡畫面輪詢付款/復活進度
export async function GET(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const token = req.nextUrl.searchParams.get("token");
  if (!token) return NextResponse.json({ error: "缺少 token" }, { status: 400 });

  const read = async () =>
    ((
      await sql`
    SELECT status FROM revival_requests WHERE token = ${token} AND user_id = ${user.id}`
    )[0] as { status: string } | undefined)?.status ?? "not_found";
  let status = await read();
  // 還沒收到 webhook:直接向 Stripe 查詢這筆 Session,已付款就當場復活
  if (status === "pending") {
    await reconcileToken(token);
    status = await read();
  }
  return NextResponse.json({ ok: true, status });
}
