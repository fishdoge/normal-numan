import type { Technique } from "../types";

// 符寶卡面圖:每門仙法各有一張專屬圖,檔名即仙法 id(新增仙法時須一併補圖,見 cardArt.test.ts)。
export function techCardArt(tech: Pick<Technique, "id">): string {
  return `/images/cards/${tech.id}.webp`;
}
