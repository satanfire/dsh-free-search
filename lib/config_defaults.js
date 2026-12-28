import { isFreeEngine } from "./engine_meta.js";

export const PLUGIN_NS = "web-search-free";

export const DEFAULT_CONFIG = Object.freeze({
  provider: "",
  bingMarket: "zh-CN",
  browserFetch: true,
  browserPath: "",
  searchProxy: "",
  fetchProxy: "",
  allowFakeIpCidrs: [],
});

export const CONFIG_FIELDS = Object.freeze(Object.keys(DEFAULT_CONFIG));

const cleanText = (value) => (typeof value === "string" ? value.trim() : "");

export function normalizeConfig(value) {
  const raw = value !== null && typeof value === "object" ? value : {};
  const provider = isFreeEngine(raw.provider) ? raw.provider : DEFAULT_CONFIG.provider;
  const allowedCidrs = Array.isArray(raw.allowFakeIpCidrs)
    ? [...new Set(raw.allowFakeIpCidrs.map((entry) => String(entry ?? "").trim()).filter(Boolean))]
    : [];
  return {
    provider,
    bingMarket: cleanText(raw.bingMarket) || DEFAULT_CONFIG.bingMarket,
    browserFetch: raw.browserFetch !== false,
    browserPath: cleanText(raw.browserPath),
    searchProxy: cleanText(raw.searchProxy),
    fetchProxy: cleanText(raw.fetchProxy),
    allowFakeIpCidrs: allowedCidrs,
  };
}

/** Drop removed keys and values that still equal their defaults. */
export function cleanConfig(value) {
  const normalized = normalizeConfig(value);
  const out = {};
  for (const field of CONFIG_FIELDS) {
    if (JSON.stringify(normalized[field]) !== JSON.stringify(DEFAULT_CONFIG[field])) {
      out[field] = normalized[field];
    }
  }
  return out;
}
