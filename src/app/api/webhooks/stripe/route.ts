import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { sql, ensureSchema } from "@/lib/db";
import { stripe } from "@/lib/payments";
import { reviveSave, SaveData } from "@/game/engine";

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
  const token = session.id;

  // 原子搶佔本次請求(冪等關鍵:webhook 可能重送,僅第一次成功搶到 pending 狀態的呼叫會真正執行)。
  // 兩張表共用 Stripe 產生的全域唯一 Checkout Session id 當 token,依序嘗試復活 → 黑市購買。
  const revivalClaim = await sql`
    UPDATE revival_requests SET status = 'processing', updated_at = now()
    WHERE token = ${token} AND status = 'pending'
    RETURNING user_id`;
  if (revivalClaim.length) {
    return await handleRevival(token, (revivalClaim[0] as { user_id: number }).user_id);
  }

  const purchaseClaim = await sql`
    UPDATE item_purchase_requests SET status = 'processing', updated_at = now()
    WHERE token = ${token} AND status = 'pending'
    RETURNING user_id, item_id`;
  if (purchaseClaim.length) {
    const row = purchaseClaim[0] as { user_id: number; item_id: string };
    return await handlePurchase(token, row.user_id, row.item_id);
  }

  return NextResponse.json({ ok: true, skipped: "already processed or unknown token" });
}

// 復活需要在 JS 端算出新狀態(壽元、氣血、法力…),無法寫成單一 SQL 原子運算,
// 所以用 md5(data::text) 做樂觀鎖:寫回時存檔若已被其他請求(/api/action 等)改過就重讀再算,絕不整份覆蓋掉別人的變更。
// 同一條 SQL 內才搶佔 revival_used,存檔沒寫進去就不會白白用掉終身一次的資格。
async function handleRevival(token: string, userId: number) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const saveRows = await sql`SELECT data, md5(data::text) AS h FROM saves WHERE user_id = ${userId}`;
    const row = saveRows[0] as { data: SaveData; h: string } | undefined;
    const save = row?.data;
    if (!row || !save || !save.dead) {
      // 存檔已不在道隕狀態(例如玩家已自行轉世重修)——不消耗終身一次的復活資格,標記待人工處理/退款
      await sql`UPDATE revival_requests SET status = 'failed', updated_at = now() WHERE token = ${token}`;
      return NextResponse.json({ ok: true, note: "no dead save to revive; needs manual follow-up" });
    }

    reviveSave(save);
    const written = await sql`
      WITH w AS (
        UPDATE saves SET data = ${JSON.stringify(save)}::jsonb, updated_at = now()
        WHERE user_id = ${userId} AND md5(data::text) = ${row.h}
          AND (SELECT revival_used FROM users WHERE id = ${userId}) = false
        RETURNING user_id
      )
      UPDATE users SET revival_used = true WHERE id IN (SELECT user_id FROM w) RETURNING id`;
    if (written.length) {
      await sql`UPDATE revival_requests SET status = 'done', updated_at = now() WHERE token = ${token}`;
      return NextResponse.json({ ok: true, revived: true });
    }

    const [u] = (await sql`SELECT revival_used FROM users WHERE id = ${userId}`) as { revival_used: boolean }[];
    if (u?.revival_used) {
      await sql`UPDATE revival_requests SET status = 'failed', updated_at = now() WHERE token = ${token}`;
      return NextResponse.json({ ok: true, note: "revival already used; needs manual follow-up" });
    }
    // 存檔剛好被其他請求改過:重讀再試
  }
  // 一直搶不到(極罕見):放回 pending 並回 500,讓 Stripe 稍後重送
  await sql`UPDATE revival_requests SET status = 'pending', updated_at = now() WHERE token = ${token}`;
  return NextResponse.json({ error: "save busy, retry later" }, { status: 500 });
}

// 黑市道具直接在資料庫裡原子地把儲物袋數量 +1,不讀出整份存檔、也不整份寫回,
// 因此不會和玩家同時進行的行動互相覆蓋(其他整份寫回的路由會因 md5 不符而重讀,見 /api/action)。
async function handlePurchase(token: string, userId: number, itemId: string) {
  const granted = await sql`
    UPDATE saves SET data = jsonb_set(
        data, ARRAY['inventory', ${itemId}::text],
        to_jsonb(COALESCE((data->'inventory'->>${itemId}::text)::int, 0) + 1)),
      updated_at = now()
    WHERE user_id = ${userId} AND jsonb_typeof(data->'inventory') = 'object'
    RETURNING user_id`;
  if (!granted.length) {
    await sql`UPDATE item_purchase_requests SET status = 'failed', updated_at = now() WHERE token = ${token}`;
    return NextResponse.json({ ok: true, note: "no save to grant item to; needs manual follow-up" });
  }
  await sql`UPDATE item_purchase_requests SET status = 'done', updated_at = now() WHERE token = ${token}`;
  return NextResponse.json({ ok: true, granted: itemId });
}
