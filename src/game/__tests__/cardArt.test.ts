import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { techCardArt } from "../data/cardArt";
import { TECHNIQUES } from "../data/techniques";

describe("符寶卡面圖", () => {
  const fileOf = (t: (typeof TECHNIQUES)[number]) => join(process.cwd(), "public", techCardArt(t));

  it("每門仙法都有對應的圖檔", () => {
    expect(TECHNIQUES.filter((t) => !existsSync(fileOf(t))).map((t) => t.id)).toEqual([]);
  });

  it("任兩門仙法的圖不重複", () => {
    const hashes = TECHNIQUES.map((t) => createHash("md5").update(readFileSync(fileOf(t))).digest("hex"));
    expect(new Set(hashes).size).toBe(TECHNIQUES.length);
  });
});
