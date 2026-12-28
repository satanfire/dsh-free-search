import { SERP_ENGINE_ENTRIES, SERP_ENGINE_IDS } from "./serp_meta.js";

const BASE_ENGINES = [
  { id: "bing", label: "Bing", labelEn: "Bing" },
  { id: "ddg", label: "DuckDuckGo · HTML", labelEn: "DuckDuckGo · HTML" },
  { id: "ddg-lite", label: "DuckDuckGo · Lite", labelEn: "DuckDuckGo · Lite" },
];

/** Free, zero-key search engines shown in the config page. */
export const ENGINE_REGISTRY = [
  ...BASE_ENGINES,
  ...SERP_ENGINE_ENTRIES.map(({ id, label, labelEn }) => ({ id, label, labelEn })),
];

export const FREE_ENGINE_IDS = ENGINE_REGISTRY.map((engine) => engine.id);
export const FREE_ENGINE_ID_SET = new Set(FREE_ENGINE_IDS);
export const isFreeEngine = (id) => typeof id === "string" && FREE_ENGINE_ID_SET.has(id);

/** Reliability-first order used when the user has not pinned a preferred engine. */
export const DEFAULT_SEARCH_ORDER = [
  "so360",
  "bing",
  "baidu-html",
  "so360-news",
  "so360-baike",
  "toutiao",
  "wechat",
  "sogou",
  "ddg-lite",
  "ddg",
];
