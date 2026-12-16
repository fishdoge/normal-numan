import type { Metadata } from "next";
import { cookies } from "next/headers";
import { userFromToken } from "@/lib/db";
import { buildGearCatalog } from "@/lib/admin-gear";
import AdminGearTable from "@/components/admin/AdminGearTable";
import AdminLogin from "@/components/admin/AdminLogin";
import "../admin.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "仙籍 · 裝備總表",
  description: "管理員專用裝備數值與取得方式總表",
  robots: { index: false, follow: false },
  alternates: { canonical: "/admin/gear" },
};

// 裝備總表只讀遊戲資料(不讀資料庫);仍限管理員檢視
export default async function AdminGearPage() {
  const user = await userFromToken((await cookies()).get("session")?.value);
  if (!user?.is_admin) return <AdminLogin username={user?.username} />;
  return <AdminGearTable adminName={user.username} rows={buildGearCatalog()} />;
}
