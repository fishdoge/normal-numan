import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { ensureSchema } from "@/lib/db";
import { stripe } from "@/lib/payments";
import { fulfillPaidSession } from "@/lib/fulfillment";

export const runtime = "nodejs";

// POST:Stripe 付款結果回呼——向仙班祈禱(付費復活)、黑市購買共用同一個端點,
// 唯一權威觸發點,一律以此為準,絕不信任前端自報「已付款」。
// 請至 Stripe 後台 Developers > Webhooks 新增 https://<你的網域>/api/webhooks/stripe,
// 訂閱 checkout.session.completed 與 checkout.session.async_payment_succeeded 事件,
// 並把 Signing secret(whsec_...)填入環境變數 STRIPE_WEBHOOK_SECRET。
// Stripe 對送達失敗的請求會自動重送,故整段邏輯務必冪等(見下方以 *_requests.status 欄位做的原子搶佔)。
export async function POST(req: NextRequest) {
  await ensureSchema();

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhooks/stripe] 缺少 STRIPE_WEBHOOK_SECRET 環境變數,拒絕處理");
    return NextResponse.json({ error: "伺服器未設定" }, { status: 500 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "缺少簽章" }, { status: 400 });

  const rawBody = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(rawBody, signature, secret);
  } catch {
    return NextResponse.json({ error: "簽章驗證失敗" }, { status: 400 });
  }

  // 只處理「結帳完成」事件;信用卡 / Link 為同步付款,completed 時 payment_status 即為 paid。
  // 若日後開放延遲到帳的付款方式,async_payment_succeeded 會在真正入帳時再送一次。
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
    return NextResponse.json({ ok: true, skipped: "wrong event type" });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  if (session.payment_status !== "paid") {
    return NextResponse.json({ ok: true, skipped: "not paid yet" });
  }
  // 搶佔與發放邏輯與「回到遊戲時主動查詢 Stripe」共用,見 src/lib/fulfillment.ts
  const result = await fulfillPaidSession(session.id);
  if (result.kind === "revival" && result.status === "busy") {
    return NextResponse.json({ error: "save busy, retry later" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, result });
}
