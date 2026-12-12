// 5.5 版境界拆分的一次性資料庫遷移:真仙/金仙/太乙各分前中後期後,舊存檔的境界序號
// 26(金仙)→ 28(金仙前期)、27(太乙)→ 31(太乙前期),25(真仙)不變;所有舊存檔標上 realmSchema = 2。
//
// 玩家登入時 normalizeSave 也會自動轉換,但排行榜、宗門、聊天、後台是直接讀資料庫的 realmIdx,
// 尚未登入的玩家會被顯示成錯的境界,所以上線新版時要跑一次這支腳本。重複執行不會重複轉換。
//
// 用法(預設只預覽,不寫入):
//   node --env-file=.env.local scripts/migrate-realm-schema.mjs           # 預覽測試庫
//   node --env-file=.env.local scripts/migrate-realm-schema.mjs --apply   # 寫入測試庫
//   node --env-file=.env scripts/migrate-realm-schema.mjs --apply         # 寫入正式庫(上線新版之後)
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("缺少 DATABASE_URL,請以 --env-file 指定 .env 或 .env.local");
  process.exit(1);
}
const apply = process.argv.includes("--apply");
const host = new URL(url).hostname.split(".")[0];
const sql = neon(url);

const preview = await sql`
  SELECT (data->>'realmIdx')::int AS realm_idx, COUNT(*)::int AS n
  FROM saves
  WHERE COALESCE((data->>'realmSchema')::int, 1) < 2 AND data ? 'realmIdx'
  GROUP BY 1 ORDER BY 1
`;
const shifted = preview.filter((r) => r.realm_idx === 26 || r.realm_idx === 27);
console.log(`資料庫:${host}`);
console.log(`尚未轉換的存檔:${preview.reduce((a, r) => a + r.n, 0)} 筆`);
console.log(`其中需要改序號:金仙 ${shifted.find((r) => r.realm_idx === 26)?.n ?? 0} 筆、太乙 ${shifted.find((r) => r.realm_idx === 27)?.n ?? 0} 筆`);

if (!apply) {
  console.log("預覽模式,未寫入。加上 --apply 才會執行。");
  process.exit(0);
}

const updated = await sql`
  UPDATE saves
  SET data = jsonb_set(
    jsonb_set(
      data,
      '{realmIdx}',
      to_jsonb(CASE (data->>'realmIdx')::int WHEN 26 THEN 28 WHEN 27 THEN 31 ELSE (data->>'realmIdx')::int END)
    ),
    '{realmSchema}',
    '2'::jsonb
  )
  WHERE COALESCE((data->>'realmSchema')::int, 1) < 2 AND data ? 'realmIdx'
  RETURNING user_id
`;
console.log(`已轉換 ${updated.length} 筆存檔。`);
