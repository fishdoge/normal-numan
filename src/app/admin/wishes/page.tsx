import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { sql, userFromToken, ensureSchema } from "@/lib/db";
import AdminLogin from "@/components/admin/AdminLogin";
import { WISH_CATEGORIES, wishCategoryLabel } from "@/game/data/wish";
import "../admin.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "仙籍 · 祈願冊",
  description: "管理員專用:玩家留下的願望",
  robots: { index: false, follow: false },
  alternates: { canonical: "/admin/wishes" },
};

interface WishRow {
  id: number;
  user_id: number;
  username: string | null;
  name: string;
  category: string | null;
  wish: string;
  created_at: string;
}

const date = (value: string) =>
  new Date(value).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false });

// 5.6 版祈願冊:玩家花 20 仙元石留下的願望,混沌道祖(開發者)在這裡看,決定要不要幫忙實現
export default async function AdminWishesPage() {
  const user = await userFromToken((await cookies()).get("session")?.value);
  if (!user?.is_admin) return <AdminLogin username={user?.username} />;
  await ensureSchema();
  const rows = (await sql`
    SELECT w.id, w.user_id, u.username, w.name, w.category, w.wish, w.created_at
    FROM wishes w LEFT JOIN users u ON u.id = w.user_id
    ORDER BY w.id DESC LIMIT 1000`) as WishRow[];

  return (
    <main className="admin-shell">
      <header className="hud admin-header">
        <div className="admin-brand">
          <div>
            <p className="admin-eyebrow">凡人修仙傳 · 管理後臺</p>
            <h1>祈願冊</h1>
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
          <Link href="/admin/payments" className="admin-button">
            付款紀錄
          </Link>
          <Link href="/" className="admin-button">
            ← 回到遊戲
          </Link>
        </nav>
      </header>

      <section className="admin-overview" aria-label="祈願總覽">
        <div>
          <span className="admin-overview-label">願望總數</span>
          <p>{rows.length}</p>
        </div>
        <div>
          <span className="admin-overview-label">許願人數</span>
          <p>{new Set(rows.map((r) => r.user_id)).size}</p>
        </div>
        {WISH_CATEGORIES.map((c) => (
          <div key={c.id}>
            <span className="admin-overview-label">{c.zh}</span>
            <p>{rows.filter((r) => r.category === c.id).length}</p>
          </div>
        ))}
      </section>

      <section className="admin-ledger" aria-label="願望列表">
        <div className="admin-table-note" role="status">
          最新的在最上面,最多顯示 1000 則。每則願望玩家已供奉 20 仙元石。
        </div>
        <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="願望表格">
          <table className="admin-player-table">
            <thead>
              <tr>
                <th>#</th>
                <th>時間</th>
                <th>道號</th>
                <th>帳號</th>
                <th>分類</th>
                <th>願望</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>尚無人許願</td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td className="admin-numeric">{r.id}</td>
                    <td>{date(r.created_at)}</td>
                    <td>{r.name}</td>
                    <td>{r.username ?? "—"}</td>
                    <td>{wishCategoryLabel(r.category)}</td>
                    <td style={{ whiteSpace: "normal", minWidth: "16rem" }}>{r.wish}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
