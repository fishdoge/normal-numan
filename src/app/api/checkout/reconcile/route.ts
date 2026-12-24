import { NextRequest, NextResponse } from "next/server";
import { userFromToken, ensureSchema } from "@/lib/db";
import { reconcileUser } from "@/lib/fulfillment";

export const runtime = "nodejs";

// POST:玩家進入遊戲時呼叫。把本人近 3 天內仍在 pending 的付款請求逐一向 Stripe 確認,
// 已付款的當場發放(關掉付款頁、沒回到遊戲,或 webhook 延遲 / 漏送時的補救),回傳這次新完成的項目。
export async function POST(req: NextRequest) {
  await ensureSchema();
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const settled = await reconcileUser(user.id);
  return NextResponse.json({
    ok: true,
    settled: settled.map((r) => ({ token: r.token, kind: r.kind, itemId: r.item_id, status: r.status })),
  });
}
