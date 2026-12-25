// 站台 SEO / GEO 共用設定:網址、站名與「遊戲指南」拓展頁清單。
// layout.tsx、sitemap.ts、robots.ts、頁尾導覽與各拓展頁都從這裡取值,新增頁面時只要改這一份。
export const SITE_URL = "https://www.immortality.website";
export const SITE_TITLE = "凡人修仙傳 · 文字修仙 RPG";
export const GAME_NAME = "凡人修仙傳";
export const GAME_NAME_EN = "A Mortal's Journey to Immortality";
export const PUBLISHER = "閎旺科技";
export const SITE_DESCRIPTION =
  "以《凡人修仙傳》韓立的修仙之路為藍本的免費線上文字修仙冒險遊戲。從煉氣期一路修煉至金仙、太乙境,習得青竹風雲劍等仙法秘笈,煉丹煉器、遊歷天南亂星海、加入宗門並肩闖蕩——支援繁體中文與英文雙語介面。";
// 社群分享預覽圖(1200×630)
export const OG_IMAGE = "/og-image.jpg";

export interface GuidePage {
  slug: string; // 不含開頭斜線
  navLabel: string; // 導覽列與頁尾的短名稱
  title: string; // <title>(會再接上站名樣板)
  h1: string;
  description: string;
  keywords: string[];
}

// 拓展頁順序即導覽順序
export const GUIDE_PAGES: GuidePage[] = [
  {
    slug: "gameplay",
    navLabel: "遊戲玩法",
    title: "遊戲玩法:從練氣期到飛昇的修仙流程",
    h1: "凡人修仙傳 遊戲玩法",
    description:
      "凡人修仙傳文字修仙 RPG 怎麼玩?一頁看懂開局選門派、打坐與獵殺妖獸、精力與壽元、境界突破成功率,從練氣期一路修到真仙、金仙、太乙境的完整流程。",
    keywords: ["凡人修仙傳 玩法", "修仙遊戲 怎麼玩", "文字修仙", "境界突破", "練氣期", "網頁遊戲"],
  },
  {
    slug: "lore",
    navLabel: "背景介紹",
    title: "背景介紹:人間、靈界、仙界與五大派系",
    h1: "凡人修仙傳 世界觀與背景介紹",
    description:
      "凡人修仙傳文字遊戲的世界觀:從天南越國、血色禁地、亂星海、大晉皇朝,到靈界三大陸與仙界各仙域;越國五大門派、仙界天庭與輪迴殿等派系,以及修仙榜上的韓立、南宮婉等原著人物。",
    keywords: ["凡人修仙傳 世界觀", "天南", "亂星海", "靈界", "仙界", "韓立", "黃楓谷"],
  },
  {
    slug: "guide",
    navLabel: "攻略",
    title: "新手攻略:練級地點、突破時機、組牌與飛昇路線",
    h1: "凡人修仙傳 新手攻略",
    description:
      "凡人修仙傳文字修仙遊戲攻略:新手去哪練級、什麼時候突破、壽元變紅怎麼辦、符寶袋怎麼組、怎麼開啟金源仙域與蠻荒異界、怎麼渡劫飛昇與突破太乙境。",
    keywords: ["凡人修仙傳 攻略", "修仙遊戲 攻略", "新手攻略", "渡劫飛昇", "金源仙域", "太乙境"],
  },
  {
    slug: "modes",
    navLabel: "遊戲模式",
    title: "遊戲模式:秘境狩獵、浮屠塔、通天閣 PvP 與宗門",
    h1: "凡人修仙傳 遊戲模式",
    description:
      "凡人修仙傳文字遊戲有哪些模式?秘境狩獵與採集、雲遊四海奇遇、地域王、浮屠塔無盡挑戰、天劫試煉、通天閣真仙 PvP、宗門合作、仙界派系、交易行與四大排行榜。",
    keywords: ["凡人修仙傳 PvP", "浮屠塔", "通天閣", "宗門", "交易行", "排行榜"],
  },
  {
    slug: "systems",
    navLabel: "系統介紹",
    title: "遊戲系統介紹:符寶戰鬥、五行、滕符陣、煉器煉丹",
    h1: "凡人修仙傳 遊戲系統介紹",
    description:
      "凡人修仙傳文字修仙 RPG 的核心系統:符寶卡牌戰鬥與連攜、五行相剋與天地靈氣、狀態效果、滕符陣、七大裝備槽、五行煉器與煉丹、精力、靈石面額、仙靈力與煞氣。",
    keywords: ["符寶", "卡牌戰鬥", "五行相剋", "滕符陣", "煉器", "煉丹", "修仙系統"],
  },
];

export const guidePage = (slug: string) => GUIDE_PAGES.find((p) => p.slug === slug)!;
export const absUrl = (path: string) => `${SITE_URL}${path === "/" ? "" : path}`;

// 拓展頁的 metadata。頁面層的 openGraph / twitter 會整個取代 layout 的設定,
// 所以分享圖、站名與語系要在這裡補齊,否則分享出去沒有預覽圖。
export const guideMetadata = (page: GuidePage) => ({
  title: page.title,
  description: page.description,
  keywords: page.keywords,
  alternates: { canonical: `/${page.slug}` },
  openGraph: {
    type: "article" as const,
    locale: "zh_TW",
    siteName: SITE_TITLE,
    url: `/${page.slug}`,
    title: page.title,
    description: page.description,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: page.h1 }],
  },
  twitter: {
    card: "summary_large_image" as const,
    title: page.title,
    description: page.description,
    images: [OG_IMAGE],
  },
});
