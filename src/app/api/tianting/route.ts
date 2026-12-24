import { NextRequest, NextResponse } from "next/server";
import { sql, userFromToken, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";

// GET:三生石上的名聲事蹟——協助建造天庭的道友,依道號彙總捐獻次數、總額與首次捐獻日期
export async function GET(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const rows = await sql`
    SELECT user_id, (array_agg(name ORDER BY created_at DESC))[1] AS name,
      count(*)::int AS times, sum(amount_usd)::int AS total, min(created_at) AS first_at
    FROM tianting_donors
    GROUP BY user_id
    ORDER BY total DESC, first_at ASC
    LIMIT 200`;
  return NextResponse.json({
    ok: true,
    donors: (rows as { user_id: number; name: string; times: number; total: number; first_at: string }[]).map((r) => ({
      name: r.name,
      times: r.times,
      total: r.total,
      firstAt: r.first_at,
      isMe: r.user_id === user.id,
    })),
  });
}
