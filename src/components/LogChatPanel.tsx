"use client";

import { useEffect, useRef, useState } from "react";
import { useGame } from "@/game/store";
import { useT } from "@/i18n/useT";
import { renderLootLine } from "./ColoredText";
import { REALMS } from "@/game/data/realms";
import { nameColorOf } from "@/game/types";
import { WISH_MAX_LEN } from "@/game/data/wish";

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

interface Wish {
  id: number;
  name: string;
  wish: string;
  created_at: string;
  realm_idx: number;
}

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

// 5.6 版祈願冊:供奉 20 仙元石留下一則願望,所有人的願望都看得到;切到這個分頁才載入
function WishBook() {
  const tt = useT();
  const myName = useGame((x) => x.save?.name ?? "");
  const setSave = useGame((x) => x.setSave);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    try {
      const j = await (await fetch("/api/wish")).json();
      if (j.ok) setWishes(j.wishes ?? []);
    } catch {
      /* 靜默,下次切回來再載 */
    }
  };
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight });
  }, [wishes]);

  const len = [...text.trim()].length;
  const submit = async () => {
    const w = text.trim();
    if (!w || busy || len > WISH_MAX_LEN) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/wish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wish: w }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: j.error ?? tt("sendFailGeneric") });
        return;
      }
      setText("");
      setMsg({ ok: true, text: tt("wishSent") });
      await load();
      // 扣掉的靈石同步回畫面
      const s = await (await fetch("/api/save")).json().catch(() => null);
      if (s?.save) setSave(s.save);
    } catch {
      setMsg({ ok: false, text: tt("sendFailRetry") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <p className="text-xs text-fuchsia-300/90 shrink-0">[{tt("wishNote")}]</p>
      <div ref={boxRef} className="flex-1 overflow-y-auto space-y-1.5 pr-1 mt-1.5 text-sm leading-relaxed">
        {wishes.length === 0 && <p className="text-faded/50">{tt("wishEmptyMsg")}</p>}
        {wishes.map((w) => (
          <p key={w.id}>
            <span className="text-faded/50 font-mono text-xs mr-1">{fmtDate(w.created_at)}</span>
            <span
              className={`font-bold mr-1 ${w.name === myName ? "text-gold" : nameColorOf(REALMS[w.realm_idx]?.stage ?? 1)}`}
            >
              {w.name}:
            </span>
            <span className="text-cream/90 break-words">{w.wish}</span>
          </p>
        ))}
      </div>
      {msg && (
        <p className={`text-xs mt-1 shrink-0 ${msg.ok ? "text-jade" : "text-vermillion"}`}>{msg.text}</p>
      )}
      <p className="text-[11px] text-faded mt-1.5 shrink-0">
        {tt("wishCostNote").replace("{n}", String(WISH_MAX_LEN))}
        <span className={`ml-1 font-mono ${len > WISH_MAX_LEN ? "text-vermillion" : ""}`}>
          {len}/{WISH_MAX_LEN}
        </span>
      </p>
      <div className="mt-1 flex gap-2 shrink-0">
        <input
          type="text"
          value={text}
          placeholder={tt("wishPlaceholder")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          className="flex-1 min-w-0 bg-smoke border border-faded/30 rounded-sm px-2 py-1.5 text-sm text-parchment"
        />
        <button className="btn shrink-0" disabled={busy || len === 0 || len > WISH_MAX_LEN} onClick={submit}>
          {tt("btnWish")}
        </button>
      </div>
    </div>
  );
}

// 見聞錄 / 對話集 / 祈願冊 合併面板:共用同一個可拖曳調整高度的面板,以按鈕切換顯示內容
export default function LogChatPanel() {
  const [tab, setTab] = useState<"log" | "chat" | "wish">("log");
  const log = useGame((x) => x.save?.log ?? []);
  const myName = useGame((x) => x.save?.name ?? "");
  const tt = useT();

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
        body: JSON.stringify({ message: t }),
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
                <span className="text-cream/90 break-words">{m.message}</span>
              </p>
            ))}
          </div>
          {chatErr && <p className="text-xs text-vermillion mt-1 shrink-0">{chatErr}</p>}
          <div className="mt-2 flex gap-2 shrink-0">
            <input
              type="text"
              value={text}
              maxLength={200}
              placeholder={tt("chatPlaceholder")}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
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
