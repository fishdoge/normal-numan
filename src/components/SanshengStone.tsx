"use client";
// 5.6 版:三生石——由輿圖上中土仙域旁的傳送門免費、瞬間前往。開啟一個框:上方是三生石插畫,
// 下方刻著協助建造天庭的道友名聲事蹟(資料來自 /api/tianting)。純觀賞,不改動存檔。
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/useT";

interface Donor {
  name: string;
  times: number;
  total: number;
  firstAt: string;
  isMe: boolean;
}

export const SANSHENG_ART = "/images/world/sansheng.webp";

export default function SanshengStoneModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [donors, setDonors] = useState<Donor[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/tianting")
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled) setDonors(Array.isArray(j.donors) ? j.donors : []);
      })
      .catch(() => !cancelled && setDonors([]));
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    // 捕獲階段先攔下 Esc,只關三生石,不會連帶關掉底下的輿圖
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return createPortal(
    <div className="wmap-overlay sansheng-overlay" onClick={onClose}>
      <div
        className="sansheng-box deco-frame animate-floatUp"
        role="dialog"
        aria-modal="true"
        aria-label={t("sanshengName")}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="wmap-close sansheng-close" onClick={onClose} aria-label={t("btnClose")}>
          ✕
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="sansheng-art" src={SANSHENG_ART} alt={t("sanshengName")} />
        <div className="sansheng-body">
          <p className="text-xs text-violet-200/80 tracking-[0.2em]">{t("sanshengArrived")}</p>
          <span className="text-lg font-black tracking-[0.2em] text-violet-200">{t("sanshengName")}</span>
          <p className="text-sm text-faded mt-1">{t("sanshengDesc")}</p>
          <div className="mt-3 border-t border-violet-300/20 pt-2">
            {donors == null ? (
              <p className="text-xs text-faded animate-pulse">{t("sanshengLoading")}</p>
            ) : donors.length === 0 ? (
              <p className="text-xs text-violet-200/70 italic">{t("sanshengEmpty")}</p>
            ) : (
              <ol className="sansheng-list space-y-1.5">
                {donors.map((d, i) => (
                  <li key={`${d.name}-${i}`} className="text-sm leading-snug">
                    <span className="text-violet-200 font-bold">
                      {d.name}
                      {d.isMe && (
                        <span className="chip ml-1.5 text-violet-200 border-violet-300/50">{t("sanshengMe")}</span>
                      )}
                    </span>
                    <span className="text-cream/80">
                      {" — "}
                      {t("sanshengDeed").replace("{total}", String(d.total))}
                      {d.times > 1 ? t("sanshengDeedTimes").replace("{times}", String(d.times)) : ""}
                    </span>
                    <span className="text-[11px] text-faded ml-2">
                      {t("sanshengSince").replace("{date}", new Date(d.firstAt).toLocaleDateString())}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <button type="button" className="btn mt-3 w-full border-violet-300/50 text-violet-200" onClick={onClose}>
            {t("sanshengLeave")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
