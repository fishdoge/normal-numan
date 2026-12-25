import { MetadataRoute } from "next";
import { CHANGELOG } from "@/game/data/changelog";
import { GUIDE_PAGES, SITE_URL } from "@/lib/seo";

// lastModified 取遊戲最新版本的發布日,而非每次請求的當下時間:
// 每次都回報「剛改過」會讓搜尋引擎不再信任這個欄位。
const LAST_UPDATE = new Date(CHANGELOG[0].date);

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: LAST_UPDATE,
      changeFrequency: "daily",
      priority: 1,
    },
    ...GUIDE_PAGES.map((p) => ({
      url: `${SITE_URL}/${p.slug}`,
      lastModified: LAST_UPDATE,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
