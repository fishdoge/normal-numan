import { NextRequest, NextResponse } from "next/server";
import { sql, userFromToken, ensureSchema } from "@/lib/db";
import { WISH_COST_STONES, WISH_MAX_LEN, isWishCategory } from "@/game/data/wish";

export const runtime = "nodejs";

// GET:最近 100 則願望(依時間正序),所有已登入玩家皆可看
export async function GET(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const rows = await sql`
    SELECT w.id, w.name, w.category, w.wish, w.created_at, COALESCE((s.data->>'realmIdx')::int, 0) AS realm_idx
    FROM wishes w LEFT JOIN saves s ON s.user_id = w.user_id
    ORDER BY w.id DESC LIMIT 100`;
  return NextResponse.json({ ok: true, wishes: (rows as unknown[]).reverse() });
}

// POST:{ category, wish } —— 供奉 20 仙元石留下一則願望(扣款與寫入同一個查詢,靈石不足就不寫入)
export async function POST(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const category = body?.category;
  if (!isWishCategory(category)) {
    return NextResponse.json({ error: "請先選擇願望分類" }, { status: 400 });
  }
  const text = String(body?.wish ?? "").trim();
  if (!text) return NextResponse.json({ error: "願望不可為空" }, { status: 400 });
  if ([...text].length > WISH_MAX_LEN) {
    return NextResponse.json({ error: `願望過長(上限 ${WISH_MAX_LEN} 字)` }, { status: 400 });
  }

  const rows = await sql`
    WITH paid AS (
      UPDATE saves SET data = jsonb_set(data, '{stones}',
        to_jsonb(COALESCE((data->>'stones')::bigint, 0) - ${WISH_COST_STONES}))
      WHERE user_id = ${user.id}
        AND COALESCE((data->>'started')::boolean, false) = true
        AND COALESCE((data->>'dead')::boolean, false) = false
        AND COALESCE((data->>'stones')::bigint, 0) >= ${WISH_COST_STONES}
      RETURNING (data->>'stones')::bigint AS remaining
    ),
    ins AS (
      INSERT INTO wishes (user_id, name, category, wish)
      SELECT ${user.id}, ${user.name}, ${category}, ${text} WHERE EXISTS (SELECT 1 FROM paid)
      RETURNING id
    )
    SELECT (SELECT remaining FROM paid) AS remaining, (SELECT id FROM ins) AS id`;
  const r = rows[0] as { remaining: string | null; id: number | null };
  if (r.id == null) {
    return NextResponse.json({ error: "靈石不足,許願需供奉 20 仙元石" }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: r.id, stones: Number(r.remaining) });
}
