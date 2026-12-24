// 5.6 版付款紀錄(payment_log):後臺「付款成功率」的資料來源,伺服器端專用。
// 建立 Checkout Session 時記一筆 pending;Stripe 確認付款(webhook 或主動查詢)時改 paid;
// Session 逾時失效時改 expired。寫入失敗只記 log,不影響付款與發放本身。
import { sql } from "@/lib/db";

export type PaymentKind = "revival" | "item" | "tianting";

export async function logCheckoutCreated(opts: {
  token: string;
  userId: number;
  kind: PaymentKind;
  itemId: string | null;
  amountUsd: number;
}) {
  try {
    await sql`
      INSERT INTO payment_log (token, user_id, kind, item_id, amount_usd)
      VALUES (${opts.token}, ${opts.userId}, ${opts.kind}, ${opts.itemId}, ${opts.amountUsd})
      ON CONFLICT (token) DO NOTHING`;
  } catch (err) {
    console.warn("[payment_log] 寫入建立紀錄失敗", opts.token, err);
  }
}

export async function logPaymentPaid(token: string, fulfill: "done" | "failed" | null) {
  try {
    await sql`
      UPDATE payment_log SET
        status = 'paid',
        paid_at = COALESCE(paid_at, now()),
        fulfill = COALESCE(${fulfill}, fulfill),
        settled_at = CASE WHEN ${fulfill}::text IS NOT NULL THEN now() ELSE settled_at END
      WHERE token = ${token}`;
  } catch (err) {
    console.warn("[payment_log] 寫入付款紀錄失敗", token, err);
  }
}

export async function logPaymentExpired(token: string) {
  try {
    await sql`
      UPDATE payment_log SET status = 'expired', settled_at = now()
      WHERE token = ${token} AND status = 'pending'`;
  } catch (err) {
    console.warn("[payment_log] 寫入過期紀錄失敗", token, err);
  }
}
