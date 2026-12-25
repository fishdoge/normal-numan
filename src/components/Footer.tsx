"use client";

import Link from "next/link";
import { useT } from "@/i18n/useT";
import { GUIDE_PAGES } from "@/lib/seo";

export default function Footer() {
  const t = useT();
  return (
    <footer className="py-4 text-center text-xs text-faded/50 font-mono tracking-widest">
      {/* 遊戲指南拓展頁的站內連結:首頁遊戲本體是純前端渲染,這排連結是爬蟲從首頁發現其他頁面的入口 */}
      <nav aria-label="遊戲指南" className="mb-2 flex flex-wrap justify-center gap-x-3 gap-y-1">
        {GUIDE_PAGES.map((p) => (
          <Link key={p.slug} href={`/${p.slug}`} className="hover:text-gold">
            {p.navLabel}
          </Link>
        ))}
      </nav>
      {t("footer")}
    </footer>
  );
}
