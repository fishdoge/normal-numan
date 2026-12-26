// 付款成功後的發放邏輯(伺服器端專用),兩個入口共用:
// 1. /api/webhooks/stripe:Stripe 主動通知(正式站的主要路徑)
// 2. reconcile*:玩家回到遊戲 / 輪詢進度時,伺服器自己向 Stripe 查詢 Checkout Session 的付款狀態。
//    webhook 延遲、漏送或本機沒有轉送 webhook 時,付款仍會入帳。查詢結果直接來自 Stripe,不信任前端。
// 兩條路可能同時抵達,發放前一律以 *_requests.status 由 pending → processing 原子搶佔,只有搶到的那次會執行。
import { sql } from "@/lib/db";
import { stripe } from "@/lib/payments";
import { logPaymentPaid, logPaymentExpired } from "@/lib/paymentLog";
import { reviveSave, SaveData } from "@/game/engine";
import { TIANTING_ITEM_ID, TIANTING_DONATION_USD } from "@/game/data/blackMarket";

export type FulfillResult =
  | { kind: "revival"; status: "done" | "failed" | "busy" }
  | { kind: "purchase"; itemId: string; status: "done" | "failed" }
  | { kind: "none" };

// 以 Checkout Session id 搶佔並發放;呼叫前必須已確認該 Session 已付款
// 5.6 版:同時把結果寫進付款紀錄(payment_log),供後臺統計付款成功率
export async function fulfillPaidSession(token: string): Promise<FulfillResult> {
  const result = await claimAndFulfill(token);
  const fulfill = result.kind === "none" || result.status === "busy" ? null : result.status;
  await logPaymentPaid(token, fulfill);
  return result;
}

async function claimAndFulfill(token: string): Promise<FulfillResult> {
  const revivalClaim = await sql`
    UPDATE revival_requests SET status = 'processing', updated_at = now()
    WHERE token = ${token} AND status = 'pending'
    RETURNING user_id`;
  if (revivalClaim.length) {
    const status = await handleRevival(token, (revivalClaim[0] as { user_id: number }).user_id);
    return { kind: "revival", status };
  }

  const purchaseClaim = await sql`
    UPDATE item_purchase_requests SET status = 'processing', updated_at = now()
    WHERE token = ${token} AND status = 'pending'
    RETURNING user_id, item_id`;
  if (purchaseClaim.length) {
    const row = purchaseClaim[0] as { user_id: number; item_id: string };
    const status =
      row.item_id === TIANTING_ITEM_ID
        ? await handleTianting(token, row.user_id)
        : await handlePurchase(token, row.user_id, row.item_id);
    return { kind: "purchase", itemId: row.item_id, status };
  }
  return { kind: "none" };
}

// 向 Stripe 查詢單一 Session:已付款就發放;已過期就標記 expired,之後不再查
export async function reconcileToken(token: string): Promise<void> {
  let session;
  try {
    session = await stripe().checkout.sessions.retrieve(token);
  } catch (err) {
    console.warn("[fulfillment] 查詢 Checkout Session 失敗", token, err);
    return;
  }
  if (session.payment_status === "paid") {
    await fulfillPaidSession(token);
  } else if (session.status === "expired") {
    await sql`UPDATE revival_requests SET status = 'expired', updated_at = now() WHERE token = ${token} AND status = 'pending'`;
    await sql`UPDATE item_purchase_requests SET status = 'expired', updated_at = now() WHERE token = ${token} AND status = 'pending'`;
    await logPaymentExpired(token);
  }
}

// 玩家本人近 3 天內仍在 pending 的付款請求,逐一向 Stripe 確認;回傳這次新完成的項目,供前端跳出結果彈窗
export async function reconcileUser(userId: number) {
  const rows = (await sql`
    SELECT token, 'revival' AS kind, NULL AS item_id FROM revival_requests
      WHERE user_id = ${userId} AND status = 'pending' AND created_at > now() - interval '3 days'
    UNION ALL
    SELECT token, 'purchase' AS kind, item_id FROM item_purchase_requests
      WHERE user_id = ${userId} AND status = 'pending' AND created_at > now() - interval '3 days'
    ORDER BY token LIMIT 20`) as { token: string; kind: "revival" | "purchase"; item_id: string | null }[];
  for (const r of rows) await reconcileToken(r.token);
  if (!rows.length) return [];
  const tokens = rows.map((r) => r.token);
  const done = (await sql`
    SELECT token, 'revival' AS kind, NULL AS item_id, status FROM revival_requests WHERE token = ANY(${tokens})
    UNION ALL
    SELECT token, 'purchase' AS kind, item_id, status FROM item_purchase_requests WHERE token = ANY(${tokens})`) as {
    token: string;
    kind: "revival" | "purchase";
    item_id: string | null;
    status: string;
  }[];
  return done.filter((d) => d.status === "done" || d.status === "failed");
}

// 復活需要在 JS 端算出新狀態(壽元、氣血、法力…),無法寫成單一 SQL 原子運算,
// 所以用 md5(data::text) 做樂觀鎖:寫回時存檔若已被其他請求(/api/action 等)改過就重讀再算,絕不整份覆蓋掉別人的變更。
// 同一條 SQL 內才搶佔 revival_used,存檔沒寫進去就不會白白用掉終身一次的資格。
async function handleRevival(token: string, userId: number): Promise<"done" | "failed" | "busy"> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const saveRows = await sql`SELECT data, md5(data::text) AS h FROM saves WHERE user_id = ${userId}`;
    const row = saveRows[0] as { data: SaveData; h: string } | undefined;
    const save = row?.data;
    if (!row || !save || !save.dead) {
      // 存檔已不在道隕狀態(例如玩家已自行轉世重修)——不消耗終身一次的復活資格,標記待人工處理/退款
      await sql`UPDATE revival_requests SET status = 'failed', updated_at = now() WHERE token = ${token}`;
      return "failed";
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
      return "done";
    }

    const [u] = (await sql`SELECT revival_used FROM users WHERE id = ${userId}`) as { revival_used: boolean }[];
    if (u?.revival_used) {
      await sql`UPDATE revival_requests SET status = 'failed', updated_at = now() WHERE token = ${token}`;
      return "failed";
    }
    // 存檔剛好被其他請求改過:重讀再試
  }
  // 一直搶不到(極罕見):放回 pending,讓 Stripe 重送或下次查詢時再處理
  await sql`UPDATE revival_requests SET status = 'pending', updated_at = now() WHERE token = ${token}`;
  return "busy";
}

// 黑市道具直接在資料庫裡原子地把儲物袋數量 +1,不讀出整份存檔、也不整份寫回,
// 因此不會和玩家同時進行的行動互相覆蓋(其他整份寫回的路由會因 md5 不符而重讀,見 /api/action)。
async function handlePurchase(token: string, userId: number, itemId: string): Promise<"done" | "failed"> {
  const granted = await sql`
    UPDATE saves SET data = jsonb_set(
        data, ARRAY['inventory', ${itemId}::text],
        to_jsonb(COALESCE((data->'inventory'->>${itemId}::text)::int, 0) + 1)),
      updated_at = now()
    WHERE user_id = ${userId} AND jsonb_typeof(data->'inventory') = 'object'
    RETURNING user_id`;
  if (!granted.length) {
    await sql`UPDATE item_purchase_requests SET status = 'failed', updated_at = now() WHERE token = ${token}`;
    return "failed";
  }
  await sql`UPDATE item_purchase_requests SET status = 'done', updated_at = now() WHERE token = ${token}`;
  return "done";
}

// 協助建造天庭:不碰存檔,只把道號刻上三生石(token 唯一,重複處理也只記一筆)
async function handleTianting(token: string, userId: number): Promise<"done"> {
  await sql`
    INSERT INTO tianting_donors (token, user_id, name, amount_usd)
    SELECT ${token}, u.id, COALESCE(NULLIF(s.data->>'name', ''), u.name), ${TIANTING_DONATION_USD}
    FROM users u LEFT JOIN saves s ON s.user_id = u.id
    WHERE u.id = ${userId}
    ON CONFLICT (token) DO NOTHING`;
  await sql`UPDATE item_purchase_requests SET status = 'done', updated_at = now() WHERE token = ${token}`;
  return "done";
}

// 後臺開啟付款紀錄時呼叫:建立超過 24 小時(Stripe Checkout 預設效期)仍是 pending 的紀錄,
// 逐一向 Stripe 確認最終結果(已付款就順便補發,已失效就標記 expired),讓成功率不被懸而未決的紀錄稀釋
export async function reconcileStalePayments(limit = 30) {
  const rows = (await sql`
    SELECT token FROM payment_log
    WHERE status = 'pending' AND left(token, 3) = 'cs_' AND created_at < now() - interval '24 hours'
    ORDER BY created_at LIMIT ${limit}`) as { token: string }[];
  for (const r of rows) await reconcileToken(r.token);
  // 只回報真的有結果(已付款或已逾時)的筆數,查不到的仍維持待付款
  if (!rows.length) return 0;
  const settled = (await sql`
    SELECT count(*)::int AS n FROM payment_log
    WHERE token = ANY(${rows.map((r) => r.token)}) AND status <> 'pending'`) as { n: number }[];
  return settled[0]?.n ?? 0;
}
