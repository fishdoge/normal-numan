// 5.6 版:對話集標記自身裝備。前後端共用的格式與解析,不依賴瀏覽器或資料庫。
// 輸入框裡顯示成「@【裝備名】」,送出時換成 {{eq:道具id}} 存進 chat_messages.message;
// 伺服器只放行「發言者此刻身上真的裝著」的道具,其餘一律退回純文字名稱,避免假冒屬性。
import { itemById, isKnownItem } from "./data/items";

export const MAX_CHAT_TAGS = 3;
const TAG_RE = /\{\{eq:([^{}\s]{1,80})\}\}/g;

export type ChatSegment = { text: string } | { itemId: string };

interface EquipHolder {
  equippedWeapon?: string | null;
  equippedRobe?: string | null;
  equippedArmor?: string | null;
  equippedAmulet?: string | null;
  equippedTalisman?: string | null;
  equippedPet?: string | null;
  equippedMing?: string | null;
  equippedMount?: string | null;
}

// 身上所有裝備槽的道具 id(依人物欄順序,去除空槽)
export function equippedItemIds(s: EquipHolder | null | undefined): string[] {
  if (!s) return [];
  return [
    s.equippedWeapon,
    s.equippedRobe ?? s.equippedArmor,
    s.equippedAmulet,
    s.equippedTalisman,
    s.equippedPet,
    s.equippedMing,
    s.equippedMount,
  ].filter((id): id is string => !!id && isKnownItem(id));
}

export const chatTagToken = (itemId: string) => `{{eq:${itemId}}}`;
export const chatTagLabel = (name: string) => `@【${name}】`;

// 拆成文字段與裝備段,供渲染
export function splitChatMessage(raw: string): ChatSegment[] {
  const out: ChatSegment[] = [];
  let last = 0;
  for (const m of raw.matchAll(TAG_RE)) {
    if (m.index! > last) out.push({ text: raw.slice(last, m.index) });
    out.push({ itemId: m[1] });
    last = m.index! + m[0].length;
  }
  if (last < raw.length) out.push({ text: raw.slice(last) });
  return out;
}

// 玩家看到的文字長度(標記以「@【名稱】」計),用於 200 字上限
export function chatDisplayLength(raw: string): number {
  return splitChatMessage(raw).reduce(
    (n, seg) => n + ("text" in seg ? seg.text.length : chatTagLabel(itemById(seg.itemId)?.name ?? "").length),
    0,
  );
}

// 伺服器端:只保留發言者身上的裝備,且最多 MAX_CHAT_TAGS 個;其餘標記改寫為純文字名稱
export function sanitizeChatTags(raw: string, equipped: string[]): string {
  let kept = 0;
  return raw.replace(TAG_RE, (_, id: string) => {
    if (!isKnownItem(id)) return "";
    if (equipped.includes(id) && kept < MAX_CHAT_TAGS) {
      kept++;
      return chatTagToken(id);
    }
    return chatTagLabel(itemById(id).name);
  });
}
