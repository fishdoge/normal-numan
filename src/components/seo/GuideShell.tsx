// 遊戲指南拓展頁(玩法/背景/攻略/模式/系統)共用外框:伺服器端渲染,讓搜尋引擎與 AI 爬蟲直接讀到全文。
// 不引入任何 "use client" 元件,整頁為純靜態 HTML。
import Link from "next/link";
import type { ReactNode } from "react";
import { CHANGELOG } from "@/game/data/changelog";
import {
  GUIDE_PAGES,
  GAME_NAME,
  GAME_NAME_EN,
  PUBLISHER,
  SITE_TITLE,
  SITE_URL,
  absUrl,
  type GuidePage,
} from "@/lib/seo";

export interface Faq {
  q: string;
  a: string;
}

// 內容最後更新日:取遊戲最新版本的發布日,改版時自動跟著前進
export const CONTENT_UPDATED = CHANGELOG[0].date;
export const GAME_VERSION = CHANGELOG[0].version;

function jsonLd(page: GuidePage, faqs: Faq[]) {
  const url = absUrl(`/${page.slug}`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: page.h1,
        description: page.description,
        url,
        mainEntityOfPage: url,
        inLanguage: "zh-Hant",
        dateModified: CONTENT_UPDATED,
        author: { "@type": "Organization", name: PUBLISHER },
        publisher: { "@type": "Organization", name: PUBLISHER },
        about: {
          "@type": "VideoGame",
          name: GAME_NAME,
          alternateName: GAME_NAME_EN,
          url: SITE_URL,
        },
        isPartOf: { "@type": "WebSite", name: SITE_TITLE, url: SITE_URL },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: GAME_NAME, item: SITE_URL },
          { "@type": "ListItem", position: 2, name: page.navLabel, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

export function H2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-display text-xl text-gold mt-10 mb-3 scroll-mt-4">
      {children}
    </h2>
  );
}

export function H3({ children }: { children: ReactNode }) {
  return <h3 className="font-bold text-parchment mt-5 mb-1.5">{children}</h3>;
}

export function P({ children }: { children: ReactNode }) {
  return <p className="text-cream/90 leading-relaxed my-2">{children}</p>;
}

export function UL({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1 text-cream/90 leading-relaxed my-2">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

export function Table({
  caption,
  head,
  rows,
}: {
  caption?: string;
  head: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="my-3 overflow-x-auto rounded-sm border border-faded/25">
      <table className="w-full text-sm">
        {caption && (
          <caption className="text-left text-xs text-faded px-2.5 pt-2">{caption}</caption>
        )}
        <thead>
          <tr className="bg-faded/10 text-faded">
            {head.map((h) => (
              <th
                key={h}
                scope="col"
                className="px-2.5 py-1.5 text-left font-medium whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-faded/15 align-top">
              {r.map((c, j) => (
                <td key={j} className="px-2.5 py-1.5 text-cream/90">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// 頁內連結到其他指南頁
export function GuideLink({ slug, children }: { slug: string; children?: ReactNode }) {
  const p = GUIDE_PAGES.find((x) => x.slug === slug)!;
  return (
    <Link href={`/${p.slug}`} className="text-jade underline underline-offset-2 hover:text-gold">
      {children ?? p.navLabel}
    </Link>
  );
}

export default function GuideShell({
  page,
  lead,
  toc,
  faqs,
  children,
}: {
  page: GuidePage;
  lead: ReactNode;
  toc: { id: string; label: string }[];
  faqs: Faq[];
  children: ReactNode;
}) {
  const others = GUIDE_PAGES.filter((p) => p.slug !== page.slug);
  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(page, faqs)) }}
      />
      <header className="border-b border-faded/20 bg-coal/60">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href="/" className="font-display text-lg text-gold tracking-widest">
            {GAME_NAME}
          </Link>
          <nav aria-label="遊戲指南" className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {GUIDE_PAGES.map((p) => (
              <Link
                key={p.slug}
                href={`/${p.slug}`}
                aria-current={p.slug === page.slug ? "page" : undefined}
                className={p.slug === page.slug ? "text-gold" : "text-cream/80 hover:text-gold"}
              >
                {p.navLabel}
              </Link>
            ))}
          </nav>
          <Link href="/" className="btn ml-auto">
            免費開始修仙
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        <nav aria-label="麵包屑" className="text-xs text-faded mb-4">
          <ol className="flex gap-1.5">
            <li>
              <Link href="/" className="hover:text-gold">
                {GAME_NAME}
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="text-cream/80">
              {page.navLabel}
            </li>
          </ol>
        </nav>

        <article>
          <h1 className="font-display text-3xl text-gold leading-snug">{page.h1}</h1>
          <p className="text-xs text-faded mt-2">
            {PUBLISHER} · 內容對應遊戲 {GAME_VERSION} 版 · 更新於{" "}
            <time dateTime={CONTENT_UPDATED}>{CONTENT_UPDATED}</time>
          </p>
          <div className="mt-4 text-[15px] text-parchment leading-relaxed">{lead}</div>

          {toc.length > 0 && (
            <nav aria-label="本頁目錄" className="panel mt-6">
              <p className="panel-title mb-2">本頁目錄</p>
              <ol className="list-decimal pl-5 space-y-0.5 text-sm">
                {toc.map((t) => (
                  <li key={t.id}>
                    <a href={`#${t.id}`} className="text-cream/80 hover:text-gold">
                      {t.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          <div className="text-[15px]">{children}</div>

          <section aria-labelledby="faq">
            <H2 id="faq">常見問題</H2>
            <div className="space-y-4">
              {faqs.map((f) => (
                <div key={f.q}>
                  <h3 className="font-bold text-parchment">{f.q}</h3>
                  <p className="text-cream/90 leading-relaxed mt-1">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        </article>

        <aside className="panel mt-10">
          <p className="panel-title mb-2">更多遊戲指南</p>
          <ul className="grid sm:grid-cols-2 gap-3">
            {others.map((p) => (
              <li key={p.slug}>
                <Link href={`/${p.slug}`} className="block hover:text-gold">
                  <span className="text-gold">{p.navLabel}</span>
                  <span className="block text-xs text-faded mt-0.5">{p.description}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Link href="/" className="btn">
              進入遊戲:免費註冊,在瀏覽器裡直接玩
            </Link>
          </div>
        </aside>
      </main>
    </div>
  );
}
