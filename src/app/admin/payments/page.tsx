import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql, userFromToken, ensureSchema } from "@/lib/db";
import { reconcileStalePayments } from "@/lib/fulfillment";
import AdminLogin from "@/components/admin/AdminLogin";
import { itemById } from "@/game/data/items";
import {
  BLACK_MARKET_CATALOG,
  REVIVAL_PRICE_USD,
  TIANTING_DONATION_USD,
} from "@/game/data/blackMarket";
import "../admin.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "仙籍 · 付款紀錄",
  description: "管理員專用:Stripe 付款紀錄與付款成功率",
  robots: { index: false, follow: false },
  alternates: { canonical: "/admin/payments" },
};

interface PaymentRow {
  token: string;
  user_id: number | null;
  player_name: string | null;
  username: string | null;
  kind: "revival" | "item" | "tianting";
  item_id: string | null;
  amount_usd: number | null;
  status: "pending" | "paid" | "expired";
  fulfill: "done" | "failed" | null;
  created_at: string;
  paid_at: string | null;
}

const date = (value: string | null) =>
  value ? new Date(value).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false }) : "—";
const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "—");
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

// 5.6 版以前的紀錄沒有存金額,依目前目錄價格回推
function amountOf(r: PaymentRow): number {
  if (r.amount_usd != null) return r.amount_usd;
  if (r.kind === "revival") return REVIVAL_PRICE_USD;
  if (r.kind === "tianting") return TIANTING_DONATION_USD;
  return BLACK_MARKET_CATALOG.find((c) => c.itemId === r.item_id)?.priceUsd ?? 0;
}
function productName(r: PaymentRow): string {
  if (r.kind === "revival") return "向仙班祈禱(復活)";
  if (r.kind === "tianting") return "協助建造天庭";
  return r.item_id ? (itemById(r.item_id)?.name ?? r.item_id) : "—";
}
const STATUS_LABEL: Record<PaymentRow["status"], string> = {
  pending: "待付款",
  paid: "已付款",
  expired: "逾時未付",
};

// 付款成功率 = 已付款 ÷(已付款 + 逾時未付);仍在 24 小時效期內的待付款不計入分母
function summarize(rows: PaymentRow[]) {
  const paid = rows.filter((r) => r.status === "paid");
  const expired = rows.filter((r) => r.status === "expired").length;
  const pending = rows.filter((r) => r.status === "pending").length;
  return {
    total: rows.length,
    paid: paid.length,
    expired,
    pending,
    failed: paid.filter((r) => r.fulfill === "failed").length,
    revenue: paid.reduce((sum, r) => sum + amountOf(r), 0),
    rate: pct(paid.length, paid.length + expired),
  };
}

// 永久刪除指定日期(台灣時間 0 點)以前建立的付款紀錄。只刪 payment_log 這份統計紀錄;
// revival_requests / item_purchase_requests 保留,Stripe 重送通知時才不會重複發放。
async function deletePaymentsBefore(formData: FormData) {
  "use server";
  const admin = await userFromToken((await cookies()).get("session")?.value);
  if (!admin?.is_admin) redirect("/admin/payments");
  const day = String(formData.get("before") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || formData.get("confirm") !== "yes") redirect("/admin/payments?deleted=invalid");
  const cutoff = `${day}T00:00:00+08:00`;
  const removed = (await sql`DELETE FROM payment_log WHERE created_at < ${cutoff}::timestamptz RETURNING token`) as unknown[];
  console.info(`[admin/payments] ${admin.username} 刪除 ${day} 以前的付款紀錄 ${removed.length} 筆`);
  redirect(`/admin/payments?deleted=${removed.length}&before=${day}`);
}

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string; before?: string }>;
}) {
  const user = await userFromToken((await cookies()).get("session")?.value);
  if (!user?.is_admin) return <AdminLogin username={user?.username} />;
  await ensureSchema();
  const params = await searchParams;
  const deleteNote =
    params.deleted === "invalid"
      ? "未刪除:請選擇日期並勾選確認。"
      : params.deleted != null
        ? `已永久刪除 ${params.before ?? ""} 以前的付款紀錄 ${Number(params.deleted) || 0} 筆。`
        : "";
  let reconcileNote = "";
  try {
    const n = await reconcileStalePayments();
    if (n) reconcileNote = `已向 Stripe 確認 ${n} 筆逾 24 小時的待付款紀錄。`;
  } catch (err) {
    console.warn("[admin/payments] 向 Stripe 確認待付款紀錄失敗", err);
    reconcileNote = "暫時無法向 Stripe 確認待付款紀錄(金鑰未設定或連線失敗),以下為資料庫現況。";
  }
  const rows = (await sql`
    SELECT p.token, p.user_id, u.username, COALESCE(NULLIF(s.data->>'name', ''), u.name) AS player_name, p.kind, p.item_id, p.amount_usd, p.status, p.fulfill,
      p.created_at, p.paid_at
    FROM payment_log p LEFT JOIN users u ON u.id = p.user_id LEFT JOIN saves s ON s.user_id = p.user_id
    ORDER BY p.created_at DESC LIMIT 5000`) as PaymentRow[];

  const all = summarize(rows);
  const since = (days: number) => rows.filter((r) => Date.now() - new Date(r.created_at).getTime() < days * 864e5);
  const last7 = summarize(since(7));
  const last30 = summarize(since(30));

  const byProduct = new Map<string, PaymentRow[]>();
  for (const r of rows) {
    const key = productName(r);
    byProduct.set(key, [...(byProduct.get(key) ?? []), r]);
  }
  const products = [...byProduct.entries()]
    .map(([name, list]) => ({ name, ...summarize(list) }))
    .sort((a, b) => b.revenue - a.revenue || b.total - a.total);

  return (
    <main className="admin-shell">
      <header className="hud admin-header">
        <div className="admin-brand">
          <div>
            <p className="admin-eyebrow">凡人修仙傳 · 管理後臺</p>
            <h1>付款紀錄</h1>
          </div>
        </div>
        <nav className="admin-nav" aria-label="後臺導覽">
          <span className="admin-identity">
            <i aria-hidden="true" />
            {user.username}
            <span>管理員</span>
          </span>
          <Link href="/admin" className="admin-button">
            玩家數據
          </Link>
          <Link href="/admin/gear" className="admin-button">
            裝備總表
          </Link>
          <Link href="/admin/wishes" className="admin-button">
            祈願冊
          </Link>
          <Link href="/" className="admin-button">
            ← 回到遊戲
          </Link>
        </nav>
      </header>

      <section className="admin-overview" aria-label="付款總覽">
        <div>
          <span className="admin-overview-label">付款成功率</span>
          <p>{all.rate}</p>
        </div>
        <div>
          <span className="admin-overview-label">近 7 天成功率</span>
          <p>{last7.rate}</p>
        </div>
        <div>
          <span className="admin-overview-label">近 30 天成功率</span>
          <p>{last30.rate}</p>
        </div>
        <div>
          <span className="admin-overview-label">建立付款</span>
          <p>{all.total}</p>
        </div>
        <div>
          <span className="admin-overview-label">已付款</span>
          <p>{all.paid}</p>
        </div>
        <div>
          <span className="admin-overview-label">逾時未付</span>
          <p>{all.expired}</p>
        </div>
        <div>
          <span className="admin-overview-label">待付款</span>
          <p>{all.pending}</p>
        </div>
        <div>
          <span className="admin-overview-label">發放失敗(需人工處理)</span>
          <p>{all.failed}</p>
        </div>
        <div>
          <span className="admin-overview-label">累計收入</span>
          <p>{usd(all.revenue)}</p>
        </div>
        <div>
          <span className="admin-overview-label">近 30 天收入</span>
          <p>{usd(last30.revenue)}</p>
        </div>
      </section>

      <section className="admin-ledger" aria-label="各商品付款成功率">
        <div className="admin-table-note" role="status">
          付款成功率 = 已付款 ÷(已付款 + 逾時未付)。玩家按下購買就會建立一筆付款;24 小時內尚未付款的仍算「待付款」,不計入成功率。
          {reconcileNote && ` ${reconcileNote}`}
          {deleteNote && ` ${deleteNote}`}
        </div>
        <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="各商品表格">
          <table className="admin-player-table">
            <thead>
              <tr>
                <th>商品</th>
                <th>建立</th>
                <th>已付款</th>
                <th>逾時未付</th>
                <th>待付款</th>
                <th>成功率</th>
                <th>收入</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7}>尚無付款紀錄</td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.name}>
                    <td>{p.name}</td>
                    <td className="admin-numeric">{p.total}</td>
                    <td className="admin-numeric">{p.paid}</td>
                    <td className="admin-numeric">{p.expired}</td>
                    <td className="admin-numeric">{p.pending}</td>
                    <td className="admin-numeric">{p.rate}</td>
                    <td className="admin-numeric">{usd(p.revenue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-ledger" aria-label="付款明細">
        <div className="admin-table-note" role="status">
          最新的在最上面,最多顯示 300 筆。
        </div>
        <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="付款明細表格">
          <table className="admin-player-table">
            <thead>
              <tr>
                <th>建立時間</th>
                <th>帳號</th>
                <th>玩家名稱</th>
                <th>商品</th>
                <th>金額</th>
                <th>狀態</th>
                <th>發放</th>
                <th>付款時間</th>
                <th>Checkout Session</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9}>尚無付款紀錄</td>
                </tr>
              ) : (
                rows.slice(0, 300).map((r) => (
                  <tr key={r.token}>
                    <td>{date(r.created_at)}</td>
                    <td>{r.username ?? (r.user_id != null ? `#${r.user_id}` : "—")}</td>
                    <td>{r.player_name || "—"}</td>
                    <td>{productName(r)}</td>
                    <td className="admin-numeric">{usd(amountOf(r))}</td>
                    <td>{STATUS_LABEL[r.status] ?? r.status}</td>
                    <td>{r.fulfill === "done" ? "已發放" : r.fulfill === "failed" ? "失敗" : "—"}</td>
                    <td>{date(r.paid_at)}</td>
                    <td style={{ fontFamily: "monospace", fontSize: "0.75rem" }}>{r.token.slice(0, 24)}…</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-ledger" aria-label="清理舊付款紀錄">
        <form action={deletePaymentsBefore} className="admin-table-note" style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
          <strong>清理舊紀錄</strong>
          <label>
            刪除此日期(台灣時間 0 點)以前建立的付款紀錄:{" "}
            <input type="date" name="before" defaultValue="2026-12-24" required />
          </label>
          <label>
            <input type="checkbox" name="confirm" value="yes" required /> 我了解這會永久刪除,無法復原
          </label>
          <button type="submit" className="admin-button">
            永久刪除
          </button>
          <span>只刪除這頁的統計紀錄;付款請求本身保留,不影響防重複發放。</span>
        </form>
      </section>
    </main>
  );
}
