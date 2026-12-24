"use client";

import { useEffect, useRef, useState } from "react";
import { useGame } from "@/game/store";
import { useT } from "@/i18n/useT";
import { renderLootLine } from "./ColoredText";
import { REALMS } from "@/game/data/realms";
import { nameColorOf } from "@/game/types";
import WishBook from "./WishBook";
import Tooltip from "./Tooltip";
import { itemById, isXuantianArtifact } from "@/game/data/items";
import { isXianItem, XIAN_ITEM_COLOR } from "@/game/types";
import { itemDisplayName, itemDisplayDesc, itemStatLine } from "@/i18n/itemText";
import { kindLabel } from "@/i18n/labelText";
import {
  equippedItemIds,
  splitChatMessage,
  chatTagLabel,
  chatTagToken,
  MAX_CHAT_TAGS,
} from "@/game/chatTags";
import type { Language } from "@/i18n/dict";

// 對話集裡被 @ 標記的裝備:名稱著色、虛線底線,滑鼠移上去看屬性
function ChatItemTag({ itemId, lang, t }: { itemId: string; lang: Language; t: ReturnType<typeof useT> }) {
  const item = itemById(itemId);
  if (!item) return null;
  const name = itemDisplayName(item, lang);
  const color = isXuantianArtifact(itemId) ? "text-xuantian" : isXianItem(item) ? XIAN_ITEM_COLOR : "text-gold";
  const stat = itemStatLine(item, t, lang);
  const tip = [`${name} · ${kindLabel(item.kind, lang)}`, stat, itemDisplayDesc(item, lang)].filter(Boolean).join("\n");
  return (
    <Tooltip content={tip} multiline>
      <span className={`${color} cursor-help underline decoration-dotted underline-offset-2`}>
        {chatTagLabel(name)}
      </span>
    </Tooltip>
  );
}

interface ChatMessage {
  id: number;
  name: string;
  message: string;
  created_at: string;
  realm_idx: number;
}

const fmtTime = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// 見聞錄 / 對話集 / 祈願冊 合併面板:共用同一個可拖曳調整高度的面板,以按鈕切換顯示內容
export default function LogChatPanel() {
  const [tab, setTab] = useState<"log" | "chat" | "wish">("log");
  const log = useGame((x) => x.save?.log ?? []);
  const myName = useGame((x) => x.save?.name ?? "");
  const lang = useGame((x) => x.language);
  const save = useGame((x) => x.save);
  const tt = useT();
  // 5.6 版:@ 標記身上的裝備
  const myGear = equippedItemIds(save);
  const [pickerOpen, setPickerOpen] = useState(false);
  const insertTag = (itemId: string) => {
    const label = chatTagLabel(itemDisplayName(itemById(itemId), lang));
    setText((prev) => `${prev.replace(/[@＠]$/, "")}${label} `);
    setPickerOpen(false);
    chatInputRef.current?.focus();
  };
  // 送出前把「@【名稱】」換成 {{eq:id}};只換身上裝備,最多 MAX_CHAT_TAGS 個
  const encodeTags = (raw: string) => {
    let n = 0;
    let out = raw;
    for (const id of myGear) {
      const label = chatTagLabel(itemDisplayName(itemById(id), lang));
      while (n < MAX_CHAT_TAGS && out.includes(label)) {
        out = out.replace(label, chatTagToken(id));
        n++;
      }
    }
    return out;
  };

  const logBoxRef = useRef<HTMLDivElement>(null);
  // 是否貼齊底部:手動往上捲回顧舊訊息後就不再被新訊息強制拉走,除非重新貼底或切換頁籤回來
  const logPinnedRef = useRef(true);
  const handleLogScroll = () => {
    const el = logBoxRef.current;
    if (!el) return;
    logPinnedRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };
  useEffect(() => {
    if (tab !== "log") return;
    logPinnedRef.current = true;
    const el = logBoxRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  useEffect(() => {
    if (!logPinnedRef.current) return;
    const el = logBoxRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [log]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [chatErr, setChatErr] = useState("");
  const chatBoxRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatPinnedRef = useRef(true);
  const handleChatScroll = () => {
    const el = chatBoxRef.current;
    if (!el) return;
    chatPinnedRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };
  const lastIdRef = useRef(0);

  const poll = async (initial = false) => {
    try {
      const url = initial ? "/api/chat" : `/api/chat?after=${lastIdRef.current}`;
      const j = await (await fetch(url)).json();
      if (j.ok && j.messages?.length) {
        setMessages((prev) => (initial ? j.messages : [...prev, ...j.messages]).slice(-200));
        lastIdRef.current = j.messages[j.messages.length - 1].id;
      }
    } catch {
      /* 靜默重試,不干擾遊戲操作 */
    }
  };

  // 對話集持續在背景輪詢,即使目前顯示的是見聞錄,切換過去時訊息也是最新的
  useEffect(() => {
    poll(true);
    const timer = setInterval(() => poll(false), 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab !== "chat") return;
    chatPinnedRef.current = true;
    const el = chatBoxRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  useEffect(() => {
    if (tab !== "chat" || !chatPinnedRef.current) return;
    const el = chatBoxRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setChatErr("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: encodeTags(t) }),
      });
      const j = await res.json();
      if (!res.ok) {
        setChatErr(j.error ?? tt("sendFailGeneric"));
      } else {
        setText("");
        await poll(false);
      }
    } catch {
      setChatErr(tt("sendFailRetry"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="panel flex flex-col overflow-hidden h-full">
      <div className="flex gap-1.5 mb-2 shrink-0">
        {(
          [
            ["log", tt("logTitle")],
            ["chat", tt("chatTitle")],
            ["wish", tt("wishTitle")],
          ] as [typeof tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1 text-sm rounded-sm border transition-colors ${
              tab === t
                ? "border-gold/50 bg-gold/15 text-gold"
                : "border-faded/25 text-faded hover:text-cream"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "log" && (
        <div
          ref={logBoxRef}
          onScroll={handleLogScroll}
          className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-sm leading-relaxed"
        >
          {log.length === 0 && <p className="text-faded/50">{tt("logEmptyMsg")}</p>}
          {log.map((l, i) => (
            <p key={i} className="animate-floatUp">
              <span className="text-faded/50 font-mono text-xs mr-1">▸</span>
              {renderLootLine(l)}
            </p>
          ))}
        </div>
      )}

      {tab === "chat" && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            ref={chatBoxRef}
            onScroll={handleChatScroll}
            className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-sm leading-relaxed"
          >
            {messages.length === 0 && <p className="text-faded/50">{tt("chatEmptyMsg")}</p>}
            {messages.map((m) => (
              <p key={m.id}>
                <span className="text-faded/50 font-mono text-xs mr-1">{fmtTime(m.created_at)}</span>
                <span
                  className={`font-bold mr-1 ${m.name === myName ? "text-gold" : nameColorOf(REALMS[m.realm_idx]?.stage ?? 1)}`}
                >
                  {m.name}:
                </span>
                <span className="text-cream/90 break-words">
                  {splitChatMessage(m.message).map((seg, i) =>
                    "text" in seg ? (
                      <span key={i}>{seg.text}</span>
                    ) : (
                      <ChatItemTag key={i} itemId={seg.itemId} lang={lang} t={tt} />
                    ),
                  )}
                </span>
              </p>
            ))}
          </div>
          {chatErr && <p className="text-xs text-vermillion mt-1 shrink-0">{chatErr}</p>}
          {pickerOpen && (
            <div className="mt-2 shrink-0 border border-gold/30 bg-ink/95 rounded-sm p-1.5">
              <p className="text-[11px] text-faded mb-1">{tt("chatTagPickTitle")}</p>
              {myGear.length === 0 ? (
                <p className="text-xs text-faded/70">{tt("chatTagNoGear")}</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {myGear.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="chip hover:text-gold hover:border-gold/60 py-1 px-2"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertTag(id)}
                    >
                      {kindLabel(itemById(id).kind, lang)} · {itemDisplayName(itemById(id), lang)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="mt-2 flex gap-2 shrink-0">
            <button
              type="button"
              className={`btn shrink-0 !px-2.5 ${pickerOpen ? "border-gold/60 text-gold" : ""}`}
              title={tt("chatTagBtnTip")}
              onClick={() => setPickerOpen((o) => !o)}
            >
              @
            </button>
            <input
              ref={chatInputRef}
              type="text"
              value={text}
              maxLength={400}
              placeholder={tt("chatPlaceholder")}
              onChange={(e) => {
                const v = e.target.value;
                setText(v);
                // 打出 @ 時跳出身上裝備清單
                if (/[@＠]$/.test(v) && v.length > text.length) setPickerOpen(true);
                else if (!v) setPickerOpen(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setPickerOpen(false);
                if (e.key === "Enter") {
                  setPickerOpen(false);
                  send();
                }
              }}
              className="flex-1 min-w-0 bg-smoke border border-faded/30 rounded-sm px-2 py-1.5 text-sm text-parchment"
            />
            <button className="btn shrink-0" disabled={sending || !text.trim()} onClick={send}>
              {tt("btnSend")}
            </button>
          </div>
        </div>
      )}

      {tab === "wish" && <WishBook />}
    </div>
  );
}
