import type { Metadata } from "next";
import Script from "next/script";
// 自架字型(1.6 版):改用 @fontsource 自架,取代 next/font/google——
// next/font/google 會在「建置當下」連線 Google Fonts 下載字型檔,Vercel 建置機偶發連不上時整個 build 會失敗
// (NextFontError: Failed to fetch ... from Google Fonts)。@fontsource 把字型檔案打包在 npm 套件裡,
// npm install 時就已經到位,建置階段不再需要對外連線,徹底解決這個間歇性建置失敗問題。
import "@fontsource/noto-serif-tc/400.css";
import "@fontsource/noto-serif-tc/600.css";
import "@fontsource/noto-serif-tc/700.css";
import "@fontsource/noto-serif-tc/900.css";
import "@fontsource/noto-sans-tc/400.css";
import "@fontsource/noto-sans-tc/500.css";
import "@fontsource/noto-sans-tc/700.css";
import "./globals.css";
import "./night.css";
import Footer from "@/components/Footer";
import {
  SITE_URL,
  SITE_TITLE,
  SITE_DESCRIPTION,
  GAME_NAME,
  GAME_NAME_EN,
  PUBLISHER,
  OG_IMAGE,
  GUIDE_PAGES,
} from "@/lib/seo";

const KEYWORDS = [
  "修仙",
  "修仙遊戲",
  "文字冒險",
  "文字遊戲",
  "凡人修仙傳",
  "青竹風雲劍",
  "韓立",
  "仙俠",
  "線上遊戲",
  "煉氣期",
  "文字RPG",
  "immortal cultivation game",
  "text-based RPG",
];

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s · ${SITE_TITLE}` },
  description: SITE_DESCRIPTION,
  keywords: KEYWORDS,
  authors: [{ name: PUBLISHER }],
  creator: PUBLISHER,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "zh_TW",
    url: SITE_URL,
    siteName: SITE_TITLE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${GAME_NAME} 文字修仙 RPG` }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
};

// 結構化資料:VideoGame(遊戲本體)+ WebSite + Organization,並列出遊戲指南拓展頁,
// 讓搜尋引擎與 AI 摘要知道這是什麼遊戲、誰做的、去哪裡讀說明。
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "VideoGame",
      "@id": `${SITE_URL}/#game`,
      name: GAME_NAME,
      alternateName: [GAME_NAME_EN, SITE_TITLE],
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      image: `${SITE_URL}${OG_IMAGE}`,
      applicationCategory: "GameApplication",
      operatingSystem: "Web browser",
      gamePlatform: ["Web browser", "PC", "Mobile"],
      genre: ["文字冒險", "修仙", "RPG", "卡牌戰鬥"],
      playMode: ["SinglePlayer", "MultiPlayer"],
      inLanguage: ["zh-Hant", "en"],
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
      author: { "@id": `${SITE_URL}/#org` },
      publisher: { "@id": `${SITE_URL}/#org` },
      subjectOf: GUIDE_PAGES.map((p) => ({
        "@type": "Article",
        name: p.h1,
        url: `${SITE_URL}/${p.slug}`,
      })),
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_TITLE,
      url: SITE_URL,
      inLanguage: "zh-Hant",
      publisher: { "@id": `${SITE_URL}/#org` },
    },
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: PUBLISHER },
  ],
};

// Google Analytics(GA4)追蹤 ID
const GA_MEASUREMENT_ID = "G-1XN7D5199D";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body className="font-serif bg-ink text-parchment min-h-screen flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="ga4-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
