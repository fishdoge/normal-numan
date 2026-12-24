// 把遊戲內的付費商品(黑市 + 付費復活)同步到 Stripe 商品清單。
// 用法:npm run stripe:sync   (讀取 .env.local 的 STRIPE_SECRET_KEY;測試金鑰就同步到 sandbox,正式金鑰就同步到正式帳戶)
import Stripe from "stripe";
import { syncStripeCatalog } from "../src/lib/stripeCatalog";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("缺少 STRIPE_SECRET_KEY,請先填入 .env.local");
  process.exit(1);
}
const mode = key.includes("_live_") ? "正式(live)" : "測試(test / sandbox)";
console.log(`同步 Stripe 商品清單到 ${mode} 環境…\n`);

syncStripeCatalog(new Stripe(key))
  .then(() => console.log("\n完成。"))
  .catch((err) => {
    console.error("同步失敗:", err?.message ?? err);
    process.exit(1);
  });
