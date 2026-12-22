// 5.6 版:宗門仙境「精力回滿自動離開」的伺服器端共用邏輯。
// 玩家本人讀檔(/api/save)、行動(/api/action)時就地檢查;離線的人則在任何同門打開宗門頁(/api/sect GET)
// 或有人要搶位(assignDwelling)時一併清掉,避免精力早已回滿的人長期佔著位置。
import { sql } from "@/lib/db";
import {
  applyDwellingExp,
  applyEnergyRegen,
  autoLeaveDwelling,
  dwellingEnergyBonusOf,
  isEnergyFull,
  ENERGY_REGEN_PER_TICK,
  SaveData,
} from "@/game/engine";

// 依 last_energy_at 換算尚未入帳的精力回復(只算已兌現的整 5 分鐘),與 /api/action、/api/save 同一套公式
export function pendingEnergyRegen(lastEnergyAt: string, dwelling: boolean, tier: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(lastEnergyAt).getTime()) / 60000));
  const ticks = Math.floor(minutes / 5);
  const perTick = ENERGY_REGEN_PER_TICK + (dwelling ? dwellingEnergyBonusOf(tier) : 0);
  return { points: ticks * perTick, minutesConsumed: ticks * 5 };
}

// 結算仙境中尚未入帳的整點修為,並把存檔標成已離開(不碰資料庫)。
// dwellingSince 傳 null 表示呼叫端已經結算過修為。
export async function settleAndLeave(save: SaveData, dwellingSince: string | null) {
  if (dwellingSince && save.sectId && save.dwellingSlot != null) {
    const hours = Math.max(0, Math.floor((Date.now() - new Date(dwellingSince).getTime()) / 3600000));
    if (hours > 0) {
      const rows = await sql`
        SELECT level FROM sect_dwelling WHERE sect_id = ${save.sectId} AND slot_idx = ${save.dwellingSlot}`;
      applyDwellingExp(save, hours, (rows[0] as { level: number } | undefined)?.level ?? 1);
    }
  }
  autoLeaveDwelling(save);
}

export async function releaseDwellingOf(userId: number) {
  await sql`UPDATE sect_dwelling SET occupant_user_id = NULL, updated_at = now() WHERE occupant_user_id = ${userId}`;
}

// 掃過本宗門所有停泊中的同門,精力(含尚未入帳的回復)已滿者自動離開。
// 以 updated_at::text 做樂觀鎖:若掃描期間對方剛好在操作、存檔已被改過,就略過這次,下次再掃。
export async function sweepFullEnergyDwellers(sectId: string, tier: number) {
  const rows = (await sql`
    SELECT s.user_id, s.data, s.last_energy_at, s.dwelling_since, s.updated_at::text AS updated_text
    FROM sect_dwelling d JOIN saves s ON s.user_id = d.occupant_user_id
    WHERE d.sect_id = ${sectId}`) as {
    user_id: number;
    data: SaveData;
    last_energy_at: string;
    dwelling_since: string | null;
    updated_text: string;
  }[];
  for (const r of rows) {
    const save = r.data;
    if (!save?.started || save.dead) continue;
    const { points, minutesConsumed } = pendingEnergyRegen(r.last_energy_at, true, tier);
    applyEnergyRegen(save, points);
    if (!isEnergyFull(save)) continue;
    await settleAndLeave(save, r.dwelling_since);
    const done = await sql`
      UPDATE saves SET data = ${JSON.stringify(save)}::jsonb, updated_at = now(),
        last_energy_at = last_energy_at + make_interval(mins => ${minutesConsumed}),
        dwelling_since = NULL
      WHERE user_id = ${r.user_id} AND updated_at::text = ${r.updated_text}
      RETURNING user_id`;
    if (done.length) await releaseDwellingOf(r.user_id);
  }
}
