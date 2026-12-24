// 5.6 版:對話集 @ 標記身上裝備
import { describe, it, expect } from "vitest";
import {
  equippedItemIds,
  sanitizeChatTags,
  splitChatMessage,
  chatDisplayLength,
  chatTagToken,
  MAX_CHAT_TAGS,
} from "../chatTags";
import { itemById } from "../data/items";

const gear = { equippedWeapon: "qingsuo@113", equippedMing: "mq_dingyuan@火13", equippedPet: null };

describe("對話集裝備標記", () => {
  it("列出身上所有裝備", () => {
    expect(equippedItemIds(gear)).toEqual(["qingsuo@113", "mq_dingyuan@火13"]);
    expect(equippedItemIds(null)).toEqual([]);
  });

  it("拆出文字與裝備段", () => {
    const raw = `看我的${chatTagToken("qingsuo@113")}!`;
    expect(splitChatMessage(raw)).toEqual([{ text: "看我的" }, { itemId: "qingsuo@113" }, { text: "!" }]);
  });

  it("只放行身上的裝備,其他退回純文字名稱", () => {
    const raw = `${chatTagToken("qingsuo@113")} 和 ${chatTagToken("liudao_zhuanlun_zhuo@18")}`;
    const out = sanitizeChatTags(raw, equippedItemIds(gear));
    expect(out).toContain(chatTagToken("qingsuo@113"));
    expect(out).not.toContain("{{eq:liudao");
    expect(out).toContain(`@【${itemById("liudao_zhuanlun_zhuo@18").name}】`);
  });

  it("不存在的道具直接移除;超過上限的標記退回文字", () => {
    expect(sanitizeChatTags(`a${chatTagToken("no_such_item")}b`, ["no_such_item"])).toBe("ab");
    const many = Array(MAX_CHAT_TAGS + 2).fill(chatTagToken("qingsuo@113")).join(" ");
    const out = sanitizeChatTags(many, equippedItemIds(gear));
    expect(splitChatMessage(out).filter((x) => "itemId" in x).length).toBe(MAX_CHAT_TAGS);
  });

  it("字數以「@【名稱】」計算", () => {
    const raw = `hi${chatTagToken("qingsuo@113")}`;
    expect(chatDisplayLength(raw)).toBe(2 + `@【${itemById("qingsuo@113").name}】`.length);
  });
});
