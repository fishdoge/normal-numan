"use client";
// Stripe 付款結果的前端呈現(實際發放一律在伺服器端,見 src/lib/fulfillment.ts):
// 1. 付款完成跳回遊戲(?revived=1 / ?purchased=1 + checkout_id):依 checkout_id 輪詢進度;
//    伺服器在輪詢時若還沒收到 webhook,會自己向 Stripe 查詢並當場發放。
// 2. 每次進入遊戲:呼叫 /api/checkout/reconcile 補發「已付款但沒回到遊戲」的請求。
// 完成後重新讀檔,並跳出「成功付出 N 美利堅靈石,購得【道具】」的結果彈窗。
import { useEffect, useState } from "react";
import { useGame } from "@/game/store";
import { useT } from "@/i18n/useT";
import { itemById } from "@/game/data/items";
import { itemDisplayName } from "@/i18n/itemText";
import {
  BLACK_MARKET_CATALOG,
  REVIVAL_PRICE_USD,
  TIANTING_DONATION_USD,
  TIANTING_ITEM_ID,
} from "@/game/data/blackMarket";
import type { Modal } from "@/game/engine";
import type { Language } from "@/i18n/dict";

const POLL_MS = 2500;
const MAX_POLLS = 48; // 約 2 分鐘

type T = ReturnType<typeof useT>;

function resultModalOf(
  kind: "revival" | "purchase",
  itemId: string | null,
  status: "done" | "failed",
  t: T,
  lang: Language,
): Modal {
  if (kind === "revival") {
    return status === "done"
      ? {
          success: true,
          title: t("revivalDoneTitle"),
          lines: [
            t("revivalPaidLine").replace("{n}", String(REVIVAL_PRICE_USD)),
            t("revivalDoneLine1"),
            t("revivalDoneLine2"),
          ],
        }
      : { success: false, title: t("revivalFailTitle"), lines: [t("revivalFailLine")] };
  }
  if (status === "failed") return { success: false, title: t("purchaseFailTitle"), lines: [t("purchaseFailLine")] };
  if (itemId === TIANTING_ITEM_ID) {
    return {
      success: true,
      title: t("tiantingDoneTitle"),
      lines: [t("tiantingPaidLine").replace("{n}", String(TIANTING_DONATION_USD)), t("tiantingDoneLine")],
    };
  }
  const item = itemId ? itemById(itemId) : undefined;
  const name = item ? itemDisplayName(item, lang) : (itemId ?? "");
  const price = BLACK_MARKET_CATALOG.find((e) => e.itemId === itemId)?.priceUsd;
  return {
    success: true,
    title: t("purchaseSuccessTitle"),
    lines: [
      ...(price != null ? [t("purchasePaidLine").replace("{n}", String(price)).replace("{item}", name)] : []),
      t("blackMarketDelivered").replace("{item}", name),
    ],
  };
}

export function useCheckoutReturn(enabled: boolean, reload: () => Promise<void>) {
  const t = useT();
  const lang = useGame((x) => x.language);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("checkout_id");
    const kind = params.get("revived") ? "revival" : params.get("purchased") ? "purchase" : null;
    const { setPurchaseResult, setRevivalUsed } = useGame.getState();

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // 補發:不論有沒有帶付款參數都跑一次,把已付款但還沒入帳的請求結清
    const reconcileAll = async () => {
      try {
        const r = await (await fetch("/api/checkout/reconcile", { method: "POST" })).json();
        if (cancelled || !Array.isArray(r.settled)) return;
        const fresh = (r.settled as { token: string; kind: "revival" | "purchase"; itemId: string | null; status: "done" | "failed" }[])
          .filter((x) => x.token !== token);
        if (!fresh.length) return;
        await reload();
        if (fresh.some((x) => x.kind === "revival" && x.status === "done")) setRevivalUsed(true);
        const modals = fresh.map((x) => resultModalOf(x.kind, x.itemId, x.status, t, lang));
        setPurchaseResult({
          success: modals.every((m) => m.success),
          title: modals[0].title,
          lines: modals.flatMap((m) => m.lines),
        });
      } catch {
        /* 下次進入遊戲再補 */
      }
    };

    if (!token || !kind) {
      reconcileAll();
      return () => {
        cancelled = true;
      };
    }

    let polls = 0;
    setConfirming(true);
    // 處理完就把參數拿掉,重新整理不會重複跳彈窗
    const cleanUrl = () => {
      const url = new URL(window.location.href);
      ["checkout_id", "revived", "purchased"].forEach((k) => url.searchParams.delete(k));
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    };
    const finish = () => {
      setConfirming(false);
      cleanUrl();
      reconcileAll();
    };

    const poll = async () => {
      if (cancelled) return;
      polls += 1;
      try {
        const endpoint = kind === "revival" ? "/api/revive" : "/api/blackmarket";
        const r = await (await fetch(`${endpoint}?token=${encodeURIComponent(token)}`)).json();
        if (cancelled) return;
        if (r.status === "done" || r.status === "failed") {
          if (r.status === "done") {
            await reload();
            if (kind === "revival") setRevivalUsed(true);
          }
          setPurchaseResult(resultModalOf(kind, r.itemId ?? null, r.status, t, lang));
          finish();
          return;
        }
        if (r.status === "not_found" || r.status === "expired") {
          finish();
          return;
        }
      } catch {
        /* 網路不穩:靜默重試 */
      }
      if (polls >= MAX_POLLS) {
        setPurchaseResult({ success: false, title: t("checkoutSlowTitle"), lines: [t("checkoutSlowLine")] });
        finish();
        return;
      }
      timer = setTimeout(poll, POLL_MS);
    };
    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // 只在登入完成時跑一次;t / lang 變動不必重新輪詢
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return confirming;
}
