import { NextRequest, NextResponse } from "next/server";
import { sql, userFromToken } from "@/lib/db";
import {
  applyRealTimeAging,
  applyEnergyRegen,
  ENERGY_REGEN_PER_TICK,
  dwellingEnergyBonusOf,
  normalizeSave,
  isEnergyFull,
  SaveData,
} from "@/game/engine";
import { settleAndLeave, releaseDwellingOf } from "@/lib/dwelling";

export const runtime = "nodejs";

// GET:讀取存檔並結算離線壽元(每小時真實時間 = 1 年壽元,與行動本身的耗壽元並存)+ 交易行入帳
// 注意:沒有 PUT——存檔只能透過 /api/action 由伺服器引擎變更
export async function GET(req: NextRequest) {
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  // 原子:把 pending_stones(交易行貨款)入帳並歸零
  const credited = await sql`
    UPDATE saves SET
      data = jsonb_set(data, '{stones}',
        to_jsonb(COALESCE((data->>'stones')::bigint, 0) + pending_stones)),
      pending_stones = 0
    WHERE user_id = ${user.id} AND pending_stones > 0
    RETURNING pending_stones`;

  const userRows = await sql`SELECT revival_used FROM users WHERE id = ${user.id}`;
  const revivalUsed = !!(userRows[0] as { revival_used: boolean } | undefined)?.revival_used;

  const rows =
    await sql`SELECT data, md5(data::text) AS h, last_life_at, last_energy_at, dwelling_since FROM saves WHERE user_id = ${user.id}`;
  if (!rows.length)
    return NextResponse.json({
      ok: true,
      save: null,
      name: user.name,
      revivalUsed,
      isAdmin: user.is_admin,
    });

  const row = rows[0] as {
    data: SaveData;
    h: string;
    last_life_at: string;
    last_energy_at: string;
    dwelling_since: string | null;
  };
  const hours = Math.max(
    0,
    Math.floor((Date.now() - new Date(row.last_life_at).getTime()) / 3600000),
  );
  let ageGained = 0;
  const save = row.data;
  // 4.2 版:讀檔當下先補齊舊格式(線上可能有 2.x 存檔),有變動就一併寫回——
  // 不寫回的話,舊格式戰鬥中的存檔每次讀檔都會重新抽一手牌,跟之後行動時伺服器抽的牌對不上
  let migrated = false;
  if (save && Array.isArray(save.learned)) {
    const before = JSON.stringify(save);
    normalizeSave(save);
    migrated = JSON.stringify(save) !== before;
  }

  // 精力回復:平時每 5 分鐘真實時間 2 點,離線期間也照算,只推進已兌現的整數分鐘。
  // 停泊宗門仙境閉關潛修時額外加成:基礎 +2,宗門每提升一階再 +1(依宗門目前等級)。
  const energyMinutesTotal = Math.max(
    0,
    Math.floor((Date.now() - new Date(row.last_energy_at).getTime()) / 60000),
  );
  const energyTicks = Math.floor(energyMinutesTotal / 5);
  let energyPerTick = ENERGY_REGEN_PER_TICK;
  if (energyTicks > 0 && save?.dwellingSlot != null && save.sectId) {
    const [tierRow] = (await sql`SELECT tier FROM sect_tier WHERE sect_id = ${save.sectId}`) as {
      tier: number;
    }[];
    energyPerTick += dwellingEnergyBonusOf(tierRow?.tier ?? 1);
  }
  const energyPoints = energyTicks * energyPerTick;
  const energyMinutesConsumed = energyTicks * 5;
  if (energyPoints > 0 && save) applyEnergyRegen(save, energyPoints);

  // 5.6 版:精力回滿即自動離開宗門仙境(先結算仙境中尚未入帳的整點修為),讓出位置給同門
  let leftDwelling = false;
  if (save?.dwellingSlot != null && save.started && !save.dead && isEnergyFull(save)) {
    await settleAndLeave(save, row.dwelling_since);
    leftDwelling = true;
  }

  if ((hours > 0 || energyPoints > 0 || migrated || leftDwelling) && save && !save.dead) {
    ageGained = hours;
    if (hours > 0) applyRealTimeAging(save, hours);
    const written = await sql`
      UPDATE saves SET data = ${JSON.stringify(save)}::jsonb,
        last_life_at = last_life_at + make_interval(hours => ${hours}),
        last_energy_at = last_energy_at + make_interval(mins => ${energyMinutesConsumed}),
        dwelling_since = CASE WHEN ${leftDwelling}::boolean THEN NULL ELSE dwelling_since END
      WHERE user_id = ${user.id} AND md5(data::text) = ${row.h}
      RETURNING user_id`;
    if (written.length) {
      if (leftDwelling) await releaseDwellingOf(user.id);
    } else {
      // 讀檔後存檔剛被其他請求(Stripe 入帳、行動……)改過:不覆蓋,直接回傳資料庫裡最新的版本,
      // 離線壽元 / 精力依時間戳計算,下次讀檔或行動時會再結算,不會遺失
      const [fresh] = (await sql`SELECT data FROM saves WHERE user_id = ${user.id}`) as { data: SaveData }[];
      return NextResponse.json({
        ok: true,
        save: fresh?.data ?? save,
        name: user.name,
        isAdmin: user.is_admin,
        revivalUsed,
        lifeGained: 0,
        credited: credited.length > 0,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    save,
    name: user.name,
    isAdmin: user.is_admin,
    revivalUsed,
    // 語意變更(1.6 版):此為離線期間流逝的壽元年數,非額外贈與的壽元
    lifeGained: ageGained,
    credited: credited.length > 0,
  });
}
