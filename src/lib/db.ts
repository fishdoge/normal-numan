import { neon } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL!);

let ready: Promise<void> | null = null;

// 首次呼叫時自動建表
export function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        pass_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now()
      )`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false`;
      await sql`CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS saves (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        data JSONB NOT NULL,
        last_life_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      )`;
      await sql`ALTER TABLE saves ADD COLUMN IF NOT EXISTS pending_stones BIGINT NOT NULL DEFAULT 0`;
      // 宗門仙境(1.9 版):停泊中的位置自何時起算修為累積,由 /api/action 每次請求依現在時間結算
      await sql`ALTER TABLE saves ADD COLUMN IF NOT EXISTS dwelling_since TIMESTAMPTZ`;
      // 精力系統:每 5 分鐘真實時間回復 1 點,算法同 last_life_at(只推進已消耗的整數份,餘數留到下次結算)
      await sql`ALTER TABLE saves ADD COLUMN IF NOT EXISTS last_energy_at TIMESTAMPTZ DEFAULT now()`;
      // 帳號層級的有效遊玩時間,不隨轉世刪除。時間一律由伺服器計算。
      await sql`CREATE TABLE IF NOT EXISTS player_activity (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        play_seconds BIGINT NOT NULL DEFAULT 0 CHECK (play_seconds >= 0),
        tracking_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_heartbeat_at TIMESTAMPTZ,
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS listings (
        id SERIAL PRIMARY KEY,
        seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        qty INTEGER NOT NULL CHECK (qty > 0),
        price BIGINT NOT NULL CHECK (price > 0),
        created_at TIMESTAMPTZ DEFAULT now()
      )`;
      // price 原為 INTEGER(上限約 21 億,折合約 21 仙元石),高階道具動輒喊價數十仙元石就會溢位、
      // 導致掛賣後端丟出未捕捉例外(前端表現為「按了沒反應」)——改為 BIGINT 與其餘靈石欄位一致
      await sql`ALTER TABLE listings ALTER COLUMN price TYPE BIGINT`;
      // 宗門共享資源池(1.6 版):每個宗門一筆,存放全宗門共用靈石
      await sql`CREATE TABLE IF NOT EXISTS sect_bank (
        sect_id TEXT PRIMARY KEY,
        stones BIGINT NOT NULL DEFAULT 0 CHECK (stones >= 0),
        updated_at TIMESTAMPTZ DEFAULT now()
      )`;
      // 宗門共享物品倉庫(1.8 版新增):{ itemId: qty, ... }
      await sql`ALTER TABLE sect_bank ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '{}'::jsonb`;
      // 宗門分級(1.8 版新增):等級 + 累積貢獻靈石(只增不減,不可提領)
      await sql`CREATE TABLE IF NOT EXISTS sect_tier (
        sect_id TEXT PRIMARY KEY,
        tier INTEGER NOT NULL DEFAULT 1,
        contribution BIGINT NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ DEFAULT now()
      )`;
      // 宗門捐獻的素材(2.7 版新增):{ itemId: qty, ... },與 sect_bank.items(可自由提領的倉庫)
      // 是完全分開的兩套資料,只增不減、不可提領,唯一用途是累積宗門升級門檻
      await sql`ALTER TABLE sect_tier ADD COLUMN IF NOT EXISTS donated_items JSONB NOT NULL DEFAULT '{}'::jsonb`;
      // 宗門仙境(1.9 版新增):每個宗門依等級開放固定數量位置,同門可停泊修煉、緩慢增長修為
      await sql`CREATE TABLE IF NOT EXISTS sect_dwelling (
        sect_id TEXT NOT NULL,
        slot_idx INTEGER NOT NULL,
        level INTEGER NOT NULL DEFAULT 1,
        occupant_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        updated_at TIMESTAMPTZ DEFAULT now(),
        PRIMARY KEY (sect_id, slot_idx)
      )`;
      // 全服對話集:所有玩家皆可發言的公開聊天室
      await sql`CREATE TABLE IF NOT EXISTS chat_messages (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now()
      )`;
      // 5.6 版祈願冊:花 20 仙元石留下一則願望(50 字內),混沌道祖(開發者)於後台檢視,可能幫忙實現
      await sql`CREATE TABLE IF NOT EXISTS wishes (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        wish TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now()
      )`;
      // 願望分類:gameplay 遊戲性 / balance 平衡性 / expansion 拓展性 / setting 設定(見 src/game/data/wish.ts)
      await sql`ALTER TABLE wishes ADD COLUMN IF NOT EXISTS category TEXT`;
      // 向仙班祈禱 · 六道輪迴盤(付費復活):終身僅可使用一次,用過即永久失效,不因轉世重修而重置
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS revival_used BOOLEAN NOT NULL DEFAULT false`;
      // 每次點擊「向仙班祈禱」建立一筆待付款請求,token = Stripe Checkout Session id,貫穿付款流程與 webhook 回呼,
      // pending → processing(webhook 已收到、原子搶佔中)→ done(已成功復活)/ failed(付款成功但無法套用,需人工處理)
      await sql`CREATE TABLE IF NOT EXISTS revival_requests (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      )`;
      // 黑市購買(以 USD 透過 Stripe 購買):token = Stripe Checkout Session id,
      // 狀態機與 revival_requests 相同(pending → processing → done / failed)
      await sql`CREATE TABLE IF NOT EXISTS item_purchase_requests (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      )`;
      // 5.6 版:協助建造天庭的捐獻紀錄(三生石名聲事蹟);token = Stripe Checkout Session id,避免重複記錄
      await sql`CREATE TABLE IF NOT EXISTS tianting_donors (
        id SERIAL PRIMARY KEY,
        token TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        amount_usd INTEGER NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now()
      )`;
      // 5.6 版:付款紀錄(後臺付款成功率用)。每建立一筆 Stripe Checkout Session 記一列:
      // status:pending(已建立、尚未付款)→ paid(Stripe 確認已付款)/ expired(逾時未付,Session 已失效);
      // fulfill:付款後的發放結果 done / failed(failed = 已收款但發放失敗,需人工處理)
      await sql`CREATE TABLE IF NOT EXISTS payment_log (
        token TEXT PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        kind TEXT NOT NULL,
        item_id TEXT,
        amount_usd INTEGER,
        status TEXT NOT NULL DEFAULT 'pending',
        fulfill TEXT,
        created_at TIMESTAMPTZ DEFAULT now(),
        paid_at TIMESTAMPTZ,
        settled_at TIMESTAMPTZ
      )`;
      await sql`CREATE INDEX IF NOT EXISTS payment_log_created_idx ON payment_log (created_at DESC)`;
      // 5.6 版以前的付款請求補進付款紀錄(只補一次,已存在的 token 略過)
      await sql`
        INSERT INTO payment_log (token, user_id, kind, item_id, status, fulfill, created_at, paid_at, settled_at)
        SELECT token, user_id, 'revival', NULL,
          CASE status WHEN 'done' THEN 'paid' WHEN 'failed' THEN 'paid' WHEN 'expired' THEN 'expired' ELSE 'pending' END,
          CASE WHEN status IN ('done', 'failed') THEN status END,
          created_at,
          CASE WHEN status IN ('done', 'failed') THEN updated_at END,
          CASE WHEN status IN ('done', 'failed', 'expired') THEN updated_at END
        FROM revival_requests
        ON CONFLICT (token) DO NOTHING`;
      await sql`
        INSERT INTO payment_log (token, user_id, kind, item_id, status, fulfill, created_at, paid_at, settled_at)
        SELECT token, user_id, CASE WHEN item_id = '__tianting__' THEN 'tianting' ELSE 'item' END, item_id,
          CASE status WHEN 'done' THEN 'paid' WHEN 'failed' THEN 'paid' WHEN 'expired' THEN 'expired' ELSE 'pending' END,
          CASE WHEN status IN ('done', 'failed') THEN status END,
          created_at,
          CASE WHEN status IN ('done', 'failed') THEN updated_at END,
          CASE WHEN status IN ('done', 'failed', 'expired') THEN updated_at END
        FROM item_purchase_requests
        ON CONFLICT (token) DO NOTHING`;
      // 通天閣(3.19 版新增):以短間隔輪詢做出「體感即時」的真仙 PvP,沒有常駐 WebSocket 連線
      // ——上線名單靠心跳時間戳判斷,對戰狀態存 pvp_matches.state,伺服器權威計算 15 秒回合倒數。
      await sql`CREATE TABLE IF NOT EXISTS pvp_presence (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS pvp_matches (
        id SERIAL PRIMARY KEY,
        challenger_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        opponent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'active',
        round_deadline TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '20 seconds'),
        state JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      )`;
    })();
  }
  return ready;
}

export async function userFromToken(token: string | undefined) {
  if (!token) return null;
  await ensureSchema();
  const rows = await sql`
    SELECT u.id, u.username, u.name, u.is_admin FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token = ${token}`;
  return (rows[0] as SessionUser | undefined) ?? null;
}

export interface SessionUser {
  id: number;
  username: string;
  name: string;
  is_admin: boolean;
}
