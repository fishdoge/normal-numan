"use client";
// 5.6 版:大陸遊歷「三生石」——沒有妖獸,只顯示協助建造天庭的道友名聲事蹟(資料來自 /api/tianting)
import { useEffect, useState } from "react";
import { useT } from "@/i18n/useT";

interface Donor {
  name: string;
  times: number;
  total: number;
  firstAt: string;
  isMe: boolean;
}

export default function SanshengStone() {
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

  return (
    <>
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
                  {d.isMe && <span className="chip ml-1.5 text-violet-200 border-violet-300/50">{t("sanshengMe")}</span>}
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
    </>
  );
}
