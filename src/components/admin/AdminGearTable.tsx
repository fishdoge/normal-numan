"use client";

// 後臺裝備總表:數值、取得方式、強度帶,以及同部位同強度帶的中位數比較(平衡檢查用)
import { useMemo, useState } from "react";
import Link from "next/link";
import type { GearRow, GearSourceType } from "@/lib/admin-gear";

type SortKey = "tier" | "name" | "atk" | "def" | "speed" | "atkRatio" | "defRatio";
const SOURCE_LABEL: Record<GearSourceType, string> = {
  drop: "掉落",
  craft: "煉製",
  shop: "坊市",
  mission: "任務",
  faction: "派系",
  secret: "秘境",
  xuantian: "玄天",
};
const n = (v: number) => (v ? v.toLocaleString("zh-TW") : "—");
const ratio = (v: number | null) => (v === null ? "" : `×${v.toFixed(2)}`);
const ratioClass = (v: number | null) =>
  v === null ? "" : v >= 1.8 ? "admin-gear-high" : v <= 0.5 ? "admin-gear-low" : "";

export default function AdminGearTable({ adminName, rows }: { adminName: string; rows: GearRow[] }) {
  const slots = useMemo(() => [...new Set(rows.map((r) => r.slot))], [rows]);
  const tiers = useMemo(() => {
    const seen = new Map<string, { label: string; rank: number }>();
    for (const r of rows) seen.set(r.tierKey, { label: r.tierLabel, rank: r.tierRank });
    return [...seen.entries()].sort((a, b) => a[1].rank - b[1].rank);
  }, [rows]);
  const [slot, setSlot] = useState("");
  const [tier, setTier] = useState("");
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"" | "flag" | "note">("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "tier", desc: false });
  const [open, setOpen] = useState<string | null>(null);

  const shown = useMemo(() => {
    const kw = q.trim();
    const list = rows.filter(
      (r) =>
        (!slot || r.slot === slot) &&
        (!tier || r.tierKey === tier) &&
        (!kw || r.name.includes(kw) || r.sources.some((s) => s.label.includes(kw))) &&
        (only !== "flag" || r.flag) &&
        (only !== "note" || r.notes.length > 0),
    );
    const val = (r: GearRow): number | string => {
      switch (sort.key) {
        case "name":
          return r.name;
        case "tier":
          return r.tierRank * 1e12 - (r.atk + r.def);
        case "atkRatio":
          return r.atkRatio ?? -1;
        case "defRatio":
          return r.defRatio ?? -1;
        default:
          return r[sort.key];
      }
    };
    return [...list].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      const c = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
      return sort.desc ? -c : c;
    });
  }, [rows, slot, tier, q, only, sort]);

  const flagged = rows.filter((r) => r.flag).length;
  const noted = rows.filter((r) => r.notes.length).length;
  const th = (key: SortKey, label: string, numeric = true) => (
    <th aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"} className={numeric ? "admin-numeric" : ""}>
      <button
        type="button"
        className="admin-gear-sort"
        onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : numeric }))}
      >
        {label}
        {sort.key === key ? (sort.desc ? " ▼" : " ▲") : ""}
      </button>
    </th>
  );

  return (
    <main className="admin-shell">
      <header className="hud admin-header">
        <div className="admin-brand">
          <div>
            <p className="admin-eyebrow">凡人修仙傳 · 管理後臺</p>
            <h1>裝備總表</h1>
          </div>
        </div>
        <nav className="admin-nav" aria-label="後臺導覽">
          <span className="admin-identity">
            <i aria-hidden="true" />
            {adminName}
            <span>管理員</span>
          </span>
          <Link href="/admin" className="admin-button">
            玩家數據
          </Link>
          <Link href="/admin/wishes" className="admin-button">
            祈願冊
          </Link>
          <Link href="/admin/payments" className="admin-button">
            付款紀錄
          </Link>
          <Link href="/" className="admin-button">
            ← 回到遊戲
          </Link>
        </nav>
      </header>

      <section className="admin-overview" aria-label="裝備總覽">
        <div>
          <span className="admin-overview-label">裝備總數</span>
          <p>{rows.length}</p>
        </div>
        <div>
          <span className="admin-overview-label">數值偏離中位數</span>
          <p className="admin-gear-high">{flagged}</p>
        </div>
        <div>
          <span className="admin-overview-label">資料提醒</span>
          <p>{noted}</p>
        </div>
      </section>

      <div className="admin-filters" role="search" aria-label="篩選裝備">
        <div className="admin-search">
          <label htmlFor="gear-q">搜尋名稱或取得處</label>
          <input id="gear-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="例:天狐、金源、坊市" />
        </div>
        <div>
          <label htmlFor="gear-slot">部位</label>
          <select id="gear-slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="">全部</option>
            {slots.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="gear-tier">強度帶</label>
          <select id="gear-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="">全部</option>
            {tiers.map(([key, t]) => (
              <option key={key} value={key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="gear-only">只看</label>
          <select id="gear-only" value={only} onChange={(e) => setOnly(e.target.value as typeof only)}>
            <option value="">全部裝備</option>
            <option value="flag">數值偏離中位數</option>
            <option value="note">有資料提醒</option>
          </select>
        </div>
      </div>

      <section className="admin-ledger admin-gear" aria-label="裝備列表">
        <div className="admin-table-note" role="status">
          共 {shown.length} 件。「強度帶」是最早能取得此裝備的階層(人間、靈界依境界,仙界依仙域);
          「同級比」是與同部位、同強度帶裝備中位數的比值(該組至少 3 件才比),≥ ×1.8 標紅、≤ ×0.5 標藍。
          點裝備名稱可展開全部取得方式。
        </div>
        <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="裝備表格">
          <table className="admin-player-table admin-gear-table">
            <thead>
              <tr>
                {th("name", "裝備", false)}
                <th>部位</th>
                {th("tier", "強度帶", false)}
                {th("atk", "攻擊")}
                {th("atkRatio", "攻擊同級比")}
                {th("def", "防禦")}
                {th("defRatio", "防禦同級比")}
                {th("speed", "速度")}
                <th>其他 / 品質</th>
                <th>取得方式</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const expanded = open === r.id;
                const types = [...new Set(r.sources.map((s) => s.type))];
                return (
                  <tr key={r.id} className={r.flag ? `admin-gear-row-${r.flag}` : ""}>
                    <td>
                      <button type="button" className="admin-gear-name" onClick={() => setOpen(expanded ? null : r.id)} aria-expanded={expanded}>
                        <strong>{r.name}</strong>
                        <span>
                          {r.kindLabel}
                          {r.element ? ` · ${r.element}` : ""}
                          {r.reqStage ? ` · 需 ${r.reqStage} 階` : ""}
                        </span>
                      </button>
                      {r.notes.map((note) => (
                        <small key={note} className="admin-gear-note">
                          ⚠ {note}
                        </small>
                      ))}
                    </td>
                    <td>{r.slot}</td>
                    <td>{r.tierLabel}</td>
                    <td className="admin-numeric">{n(r.atk)}</td>
                    <td className={`admin-numeric ${ratioClass(r.atkRatio)}`}>{ratio(r.atkRatio)}</td>
                    <td className="admin-numeric">{n(r.def)}</td>
                    <td className={`admin-numeric ${ratioClass(r.defRatio)}`}>{ratio(r.defRatio)}</td>
                    <td className="admin-numeric">{n(r.speed)}</td>
                    <td className="admin-gear-extra">
                      {[...r.extra, ...(r.quality ? [r.quality] : [])].join(" · ") || "—"}
                    </td>
                    <td className="admin-gear-sources">
                      {expanded ? (
                        <ul>
                          {r.sources.map((s, i) => (
                            <li key={i}>
                              <span className={`admin-gear-src admin-gear-src-${s.type}`}>{SOURCE_LABEL[s.type]}</span>
                              {s.label}
                              {s.detail && <small>{s.detail}</small>}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <button type="button" className="admin-gear-summary" onClick={() => setOpen(r.id)}>
                          {types.length
                            ? types.map((t) => (
                                <span key={t} className={`admin-gear-src admin-gear-src-${t}`}>
                                  {SOURCE_LABEL[t]}
                                  {t === "drop" ? ` ${r.sources.filter((s) => s.type === "drop").length}` : ""}
                                </span>
                              ))
                            : "—"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
