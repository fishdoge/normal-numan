import { NextRequest, NextResponse } from "next/server";
import { sql, userFromToken } from "@/lib/db";
import {
  applyAction,
  applyRealTimeAging,
  applyDwellingExp,
  applyEnergyRegen,
  applyShaqiDecay,
  newSave,
  sectDamageMultOfStages,
  ENERGY_REGEN_PER_TICK,
  dwellingEnergyBonusOf,
  isEnergyFull,
  SaveData,
} from "@/game/engine";
import { settleAndLeave, releaseDwellingOf } from "@/lib/dwelling";
import { REALMS } from "@/game/data/realms";
import { sectTierOf } from "@/game/data/sectTiers";

export const runtime = "nodejs";

// 依宗門內(含自己)各成員境界,計算戰鬥傷害倍率(公式定義於 engine.ts,前端顯示用同一份)
async function sectDamageMultOf(sectId: string): Promise<number> {
  const rows = await sql`
    SELECT (data->>'realmIdx')::int AS realm_idx
    FROM saves
    WHERE data->>'sectId' = ${sectId}
      AND COALESCE((data->>'started')::boolean, false) = true
      AND COALESCE((data->>'dead')::boolean, false) = false
  `;
  const stages = (rows as { realm_idx: number | null }[]).map((r) =>
    r.realm_idx != null ? REALMS[r.realm_idx]?.stage : undefined,
  );
  return sectDamageMultOfStages(stages);
}

// 所有遊戲操作的唯一入口:伺服器讀檔 → 引擎運算 → 寫回 → 回傳
export async function POST(req: NextRequest) {
  const user = await userFromToken(req.cookies.get("session")?.value);
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const { type, payload } = await req.json();

  if (type === "start") {
    const name = String(payload?.name ?? "").trim() || user.name;
    const sectId = String(payload?.sectId ?? "");
    if (sectId) {
      // 已隕落、尚未轉世重修的舊角色不佔用名額,避免宗門被無法再活動的殭屍帳號軟鎖滿員
      const [{ n }] = (await sql`
        SELECT count(*)::int AS n FROM saves
        WHERE data->>'sectId' = ${sectId}
          AND COALESCE((data->>'started')::boolean, false) = true
          AND COALESCE((data->>'dead')::boolean, false) = false
          AND user_id != ${user.id}`) as { n: number }[];
      const [tierRow] = (await sql`SELECT tier FROM sect_tier WHERE sect_id = ${sectId}`) as {
        tier: number;
      }[];
      const cap = sectTierOf(tierRow?.tier ?? 1).memberCap;
      if (n >= cap) {
        return NextResponse.json(
          { error: `該宗門已滿員(上限 ${cap} 人),請選擇其他宗門` },
          { status: 400 },
        );
      }
    }
    const save = newSave(name, sectId);
    // 5.4 版:只在「沒有存檔、尚未開始或已隕落」時寫入。讀檔偶發失敗時前端可能誤顯示創角畫面,
    // 舊版這裡會直接覆蓋掉活著的角色;現在遇到活著的角色一律不覆蓋,改把原本的存檔交回前端載入。
    const written = await sql`
      INSERT INTO saves (user_id, data) VALUES (${user.id}, ${JSON.stringify(save)}::jsonb)
      ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now(), last_life_at = now()
      WHERE COALESCE((saves.data->>'started')::boolean, false) = false
         OR COALESCE((saves.data->>'dead')::boolean, false) = true
      RETURNING user_id`;
    if (!written.length) {
      const [existing] = (await sql`SELECT data FROM saves WHERE user_id = ${user.id}`) as { data: SaveData }[];
      return NextResponse.json(
        { ok: false, error: "此帳號已有角色,已為你載入原本的存檔。", save: existing?.data ?? null },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true, save });
  }

  if (type === "reset") {
    // 轉世重修前先騰出宗門仙境位置,避免留下永遠無人能收回的殭屍佔位(舊帳號 user_id 不會變、但舊存檔即將刪除)
    await sql`UPDATE sect_dwelling SET occupant_user_id = NULL, updated_at = now() WHERE occupant_user_id = ${user.id}`;
    await sql`DELETE FROM saves WHERE user_id = ${user.id}`;
    await sql`DELETE FROM listings WHERE seller_id = ${user.id}`;
    return NextResponse.json({ ok: true, save: null });
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await runAction(user.id, type, payload);
    if (res) return res;
  }
  const [cur] = (await sql`SELECT data FROM saves WHERE user_id = ${user.id}`) as { data: SaveData }[];
  return NextResponse.json(
    { ok: false, error: "存檔剛被其他操作更新,請再試一次。", save: cur?.data ?? null },
    { status: 409 },
  );
}

// 讀檔 → 引擎運算 → 寫回;寫回時存檔已被其他請求改過則回傳 null,由呼叫端重試
async function runAction(userId: number, type: string, payload: unknown) {
  const rows =
    await sql`SELECT data, md5(data::text) AS h, last_life_at, last_energy_at, dwelling_since FROM saves WHERE user_id = ${userId}`;
  if (!rows.length) return NextResponse.json({ error: "尚未開始遊戲" }, { status: 400 });

  const row = rows[0] as {
    data: SaveData;
    h: string;
    last_life_at: string;
    last_energy_at: string;
    dwelling_since: string | null;
  };
  const save = row.data;

  // 全伺服器統一時間戳:每 1 小時真實時間 = 1 年壽元,與行動本身的耗壽元並存
  const hours = Math.max(
    0,
    Math.floor((Date.now() - new Date(row.last_life_at).getTime()) / 3600000),
  );
  if (hours > 0) applyRealTimeAging(save, hours);
  applyShaqiDecay(save, hours);

  // 精力回復:平時每 5 分鐘真實時間 2 點,只推進「已兌現成點數」的整數分鐘,餘數留到下次結算。
  // 停泊宗門仙境閉關潛修時額外加成:基礎 +2,宗門每提升一階再 +1(依宗門目前等級)。
  const energyMinutesTotal = Math.max(
    0,
    Math.floor((Date.now() - new Date(row.last_energy_at).getTime()) / 60000),
  );
  const energyTicks = Math.floor(energyMinutesTotal / 5);
  let energyPerTick = ENERGY_REGEN_PER_TICK;
  if (energyTicks > 0 && save.dwellingSlot != null && save.sectId) {
    const [tierRow] = (await sql`SELECT tier FROM sect_tier WHERE sect_id = ${save.sectId}`) as {
      tier: number;
    }[];
    energyPerTick += dwellingEnergyBonusOf(tierRow?.tier ?? 1);
  }
  const energyPoints = energyTicks * energyPerTick;
  const energyMinutesConsumed = energyTicks * 5;
  if (energyPoints > 0) applyEnergyRegen(save, energyPoints);

  // 宗門仙境:停泊中的位置每小時真實時間緩慢增長修為
  let dwellingHours = 0;
  if (save.dwellingSlot != null && save.sectId && row.dwelling_since) {
    dwellingHours = Math.max(
      0,
      Math.floor((Date.now() - new Date(row.dwelling_since).getTime()) / 3600000),
    );
    if (dwellingHours > 0) {
      const lvlRows = await sql`
        SELECT level FROM sect_dwelling WHERE sect_id = ${save.sectId} AND slot_idx = ${save.dwellingSlot}`;
      const level = (lvlRows[0] as { level: number } | undefined)?.level ?? 1;
      applyDwellingExp(save, dwellingHours, level);
    }
  }

  // 5.6 版:精力回滿即自動離開宗門仙境(上面已結算整點修為,這裡不必再算),讓出位置給同門
  let leftDwelling = false;
  if (save.dwellingSlot != null && !save.dead && isEnergyFull(save)) {
    await settleAndLeave(save, null);
    leftDwelling = true;
  }

  // 宗門傷害加成:僅在實際造成傷害的行動時查詢,避免每次操作都打宗門聚合查詢
  const finalPayload: Record<string, unknown> = { ...((payload as Record<string, unknown> | null) ?? {}) };
  if ((type === "cast" || type === "castBatch") && save.sectId) {
    finalPayload.sectDamageMult = await sectDamageMultOf(save.sectId);
  }

  const result = applyAction(save, type, finalPayload);

  // 樂觀鎖:讀檔之後若有其他請求改過存檔(Stripe 付款入帳、交易行、宗門、另一個分頁的行動……),
  // md5 會對不上、這次不寫入,由外層重讀重算,避免整份寫回把別人剛寫進去的變更蓋掉
  const written = await sql`
    UPDATE saves SET data = ${JSON.stringify(result.save)}::jsonb, updated_at = now(),
      last_life_at = last_life_at + make_interval(hours => ${hours}),
      last_energy_at = last_energy_at + make_interval(mins => ${energyMinutesConsumed}),
      dwelling_since = CASE WHEN ${leftDwelling}::boolean THEN NULL WHEN dwelling_since IS NOT NULL
        THEN dwelling_since + make_interval(hours => ${dwellingHours}) ELSE dwelling_since END
    WHERE user_id = ${userId} AND md5(data::text) = ${row.h}
    RETURNING user_id`;
  if (!written.length) return null;
  // 確定寫入後才釋出宗門仙境位置,避免存檔沒寫成功卻已讓出位置
  if (leftDwelling) await releaseDwellingOf(userId);

  return NextResponse.json({
    ok: !result.error,
    save: result.save,
    loot: result.loot ?? null,
    breakResult: result.breakResult ?? null,
    error: result.error ?? null,
    damageEvents: result.damageEvents ?? [],
  });
}
