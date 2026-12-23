"use client";

// 5.6 版祈願冊:表單式填寫——先選分類(遊戲性 / 平衡性 / 拓展性 / 設定),再寫內容,
// 送出前跳確認框,確認支付 20 仙元石後才寫入。每則願望各自一張卡片,所有人的願望都看得到。
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useGame } from "@/game/store";
import { useT } from "@/i18n/useT";
import { REALMS } from "@/game/data/realms";
import { nameColorOf } from "@/game/types";
import {
  WISH_CATEGORIES,
  WISH_COST_STONES,
  WISH_MAX_LEN,
  wishCategoryLabel,
  type WishCategory,
} from "@/game/data/wish";
import StoneAmount from "./StoneAmount";

interface Wish {
  id: number;
  name: string;
  category: string | null;
  wish: string;
  created_at: string;
  realm_idx: number;
}

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

// 各分類的配色,卡片與分類按鈕共用
const CATEGORY_COLOR: Record<string, string> = {
  gameplay: "text-gold border-gold/50",
  balance: "text-azure border-azure/50",
  expansion: "text-jade border-jade/50",
  setting: "text-fuchsia-300 border-fuchsia-400/50",
};

export default function WishBook() {
  const tt = useT();
  const lang = useGame((x) => x.language);
  const myName = useGame((x) => x.save?.name ?? "");
  const stones = useGame((x) => x.save?.stones ?? 0);
  const setSave = useGame((x) => x.setSave);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [category, setCategory] = useState<WishCategory | null>(null);
  const [text, setText] = useState("");
  const [confirming, setConfirming] = useState(false);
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

  // 確認視窗開啟時,按 Esc 可取消(支付中除外)
  useEffect(() => {
    if (!confirming || busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirming(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirming, busy]);

  const len = [...text.trim()].length;
  const canSubmit = !!category && len > 0 && len <= WISH_MAX_LEN && !busy;
  const enough = stones >= WISH_COST_STONES;

  const pay = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/wish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, wish: text.trim() }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: j.error ?? tt("sendFailGeneric") });
        return;
      }
      setText("");
      setCategory(null);
      setConfirming(false);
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
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
      <p className="text-xs text-fuchsia-300/90 shrink-0">[{tt("wishNote")}]</p>

      {/* 願望列表:每則一張獨立卡片 */}
      <div ref={boxRef} className="flex-1 min-h-[6rem] overflow-y-auto space-y-1.5 pr-1 mt-1.5">
        {wishes.length === 0 && <p className="text-sm text-faded/50">{tt("wishEmptyMsg")}</p>}
        {wishes.map((w) => (
          <div key={w.id} className="border border-faded/20 bg-smoke/40 rounded-sm px-2 py-1.5">
            <div className="flex items-center gap-1.5 text-xs">
              <span className={`chip py-0 px-1.5 ${CATEGORY_COLOR[w.category ?? ""] ?? "text-faded border-faded/30"}`}>
                {wishCategoryLabel(w.category, lang)}
              </span>
              <span
                className={`font-bold truncate ${w.name === myName ? "text-gold" : nameColorOf(REALMS[w.realm_idx]?.stage ?? 1)}`}
              >
                {w.name}
              </span>
              <span className="ml-auto text-faded/50 font-mono shrink-0">{fmtDate(w.created_at)}</span>
            </div>
            <p className="text-sm text-cream/90 break-words mt-1 leading-relaxed">{w.wish}</p>
          </div>
        ))}
      </div>

      {/* 許願表單:先選分類 → 再寫內容 → 確認支付 */}
      <div className="mt-2 pt-2 border-t border-faded/20 shrink-0 space-y-1.5">
        <div>
          <p className="text-[11px] text-faded mb-1">{tt("wishStepCategory")}</p>
          <div className="grid grid-cols-4 gap-1">
            {WISH_CATEGORIES.map((c) => {
              const on = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={busy}
                  aria-pressed={on}
                  onClick={() => {
                    setCategory(c.id);
                    setConfirming(false);
                  }}
                  className={`py-1 text-xs rounded-sm border transition-colors ${
                    on ? `${CATEGORY_COLOR[c.id]} bg-cream/10 font-bold` : "border-faded/25 text-faded hover:text-cream"
                  }`}
                >
                  {c[lang]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] text-faded mb-1 flex justify-between">
            <span>{tt("wishStepContent")}</span>
            <span className={`font-mono ${len > WISH_MAX_LEN ? "text-vermillion" : ""}`}>
              {len}/{WISH_MAX_LEN}
            </span>
          </p>
          <textarea
            rows={2}
            value={text}
            disabled={!category || busy}
            placeholder={category ? tt("wishPlaceholder") : tt("wishPickFirst")}
            onChange={(e) => {
              setText(e.target.value);
              setConfirming(false);
            }}
            className="w-full resize-none bg-smoke border border-faded/30 rounded-sm px-2 py-1.5 text-sm text-parchment disabled:opacity-50"
          />
        </div>

        {msg && !confirming && (
          <p className={`text-xs ${msg.ok ? "text-jade" : "text-vermillion"}`}>{msg.text}</p>
        )}

        <button
          className="btn w-full"
          disabled={!canSubmit}
          onClick={() => {
            setMsg(null);
            setConfirming(true);
          }}
        >
          {tt("btnWish")}
        </button>
        <p className="text-[11px] text-faded/70">{tt("wishCostNote").replace("{n}", String(WISH_MAX_LEN))}</p>
      </div>

      {/* 確認視窗掛在 body 上置中顯示:面板高度固定且會裁切,放在面板內確認鈕會被擋住 */}
      {confirming &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4"
            onClick={() => !busy && setConfirming(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={tt("btnWish")}
              className="panel w-full max-w-sm max-h-[90dvh] overflow-y-auto space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-sm text-cream">
                {tt("wishConfirmLine").replace("{cat}", wishCategoryLabel(category, lang))}
              </p>
              <p className="text-sm text-cream/90 break-words border border-faded/20 bg-smoke/40 rounded-sm px-2 py-1.5">
                {text.trim()}
              </p>
              <p className="text-xs text-faded">
                {tt("wishYouHave")} <StoneAmount n={stones} />
              </p>
              {!enough && <p className="text-xs text-vermillion">{tt("wishNotEnough")}</p>}
              {msg && !msg.ok && <p className="text-xs text-vermillion">{msg.text}</p>}
              <div className="flex gap-2">
                <button className="btn flex-1" disabled={!canSubmit || !enough} onClick={pay}>
                  {busy ? tt("wishPaying") : tt("btnWishPay")}
                </button>
                <button className="btn" disabled={busy} onClick={() => setConfirming(false)}>
                  {tt("wishCancel")}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
