"use client";
// Stripe Checkout 付款完成後回到遊戲(同一頁跳轉,見 /api/revive、/api/blackmarket 的 success_url):
// 網址帶 ?revived=1 或 ?purchased=1 加 checkout_id={CHECKOUT_SESSION_ID},這裡依 checkout_id 輪詢
// webhook 的處理進度,完成後重新讀檔並跳出結果彈窗。實際發放一律以伺服器端 webhook 為準,這裡只負責顯示。
import { useEffect, useState } from "react";
import { useGame } from "@/game/store";
import { useT } from "@/i18n/useT";
import { itemById } from "@/game/data/items";
import { itemDisplayName } from "@/i18n/itemText";

const POLL_MS = 2500;
const MAX_POLLS = 48; // 約 2 分鐘

export function useCheckoutReturn(enabled: boolean, reload: () => Promise<void>) {
  const t = useT();
  const lang = useGame((x) => x.language);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("checkout_id");
    const kind = params.get("revived") ? "revive" : params.get("purchased") ? "purchase" : null;
    if (!token || !kind) return;

    let cancelled = false;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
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
    };
    const { setPurchaseResult, setRevivalUsed } = useGame.getState();

    const poll = async () => {
      if (cancelled) return;
      polls += 1;
      try {
        const endpoint = kind === "revive" ? "/api/revive" : "/api/blackmarket";
        const r = await (await fetch(`${endpoint}?token=${encodeURIComponent(token)}`)).json();
        if (cancelled) return;
        if (r.status === "done") {
          await reload();
          if (kind === "revive") {
            setRevivalUsed(true);
            setPurchaseResult({
              success: true,
              title: t("revivalDoneTitle"),
              lines: [t("revivalDoneLine1"), t("revivalDoneLine2")],
            });
          } else {
            const item = r.itemId ? itemById(r.itemId) : undefined;
            const name = item ? itemDisplayName(item, lang) : (r.itemName ?? "");
            setPurchaseResult({
              success: true,
              title: t("purchaseSuccessTitle"),
              lines: [t("blackMarketDelivered").replace("{item}", name)],
            });
          }
          finish();
          return;
        }
        if (r.status === "failed") {
          setPurchaseResult({
            success: false,
            title: t(kind === "revive" ? "revivalFailTitle" : "purchaseFailTitle"),
            lines: [t(kind === "revive" ? "revivalFailLine" : "purchaseFailLine")],
          });
          finish();
          return;
        }
        if (r.status === "not_found") {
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
