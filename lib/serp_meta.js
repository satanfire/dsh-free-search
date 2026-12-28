// Pure SERP metadata shared by engine_meta and the browser bundle.
// Keep in sync with SERP_ENGINES in serp_engines.js (assert-serp-engines checks it).
export const SERP_ENGINE_ENTRIES = [
  { id: "baidu-html", label: "Baidu · 百度网页", labelEn: "Baidu · Web", badge: "HTML", link: "https://www.baidu.com", keyless: true, time: false, tier: "serp" },
];

export const SERP_ENGINE_IDS = SERP_ENGINE_ENTRIES.map((entry) => entry.id);
export const SERP_TIME_ENGINES = SERP_ENGINE_ENTRIES.filter((entry) => entry.time).map((entry) => entry.id);
export const SERP_FAMILY = new Set(SERP_ENGINE_IDS);
