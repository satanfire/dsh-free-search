import { sanitizeSource, truncateText } from "../safe_text.js";
import { proxyFetch } from "../proxy_fetch.js";

export const DDG_HTML_URL = "https://html.duckduckgo.com/html/";
export const DDG_LITE_URL = "https://lite.duckduckgo.com/lite/";
export const BING_URL = "https://www.bing.com/search";
export const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
export const ACCEPT_LANG = "zh-CN,zh;q=0.9,en;q=0.8";

export const LANG_PROFILES = {
  zh: { market: "zh-CN", acceptLang: "zh-CN,zh;q=0.9,en;q=0.8" },
  en: { market: "en-US", acceptLang: "en-US,en;q=0.9" },
  ru: { market: "ru-RU", acceptLang: "ru-RU,ru;q=0.9,en;q=0.8" },
  ja: { market: "ja-JP", acceptLang: "ja-JP,ja;q=0.9,en;q=0.8" },
  de: { market: "de-DE", acceptLang: "de-DE,de;q=0.9,en;q=0.8" },
  fr: { market: "fr-FR", acceptLang: "fr-FR,fr;q=0.9,en;q=0.8" },
  es: { market: "es-ES", acceptLang: "es-ES,es;q=0.9,en;q=0.8" },
  ko: { market: "ko-KR", acceptLang: "ko-KR,ko;q=0.9,en;q=0.8" },
};

export const MARKET_TO_LANG = {
  "zh-CN": "zh-CN,zh;q=0.9,en;q=0.8",
  "zh-TW": "zh-TW,zh;q=0.9,en;q=0.8",
  "en-US": "en-US,en;q=0.9",
  "en-GB": "en-GB,en;q=0.9",
  "ru-RU": "ru-RU,ru;q=0.9,en;q=0.8",
  "ja-JP": "ja-JP,ja;q=0.9,en;q=0.8",
  "de-DE": "de-DE,de;q=0.9,en;q=0.8",
  "fr-FR": "fr-FR,fr;q=0.9,en;q=0.8",
  "es-ES": "es-ES,es;q=0.9,en;q=0.8",
  "ko-KR": "ko-KR,ko;q=0.9,en;q=0.8",
};

export let activeAcceptLanguage = ACCEPT_LANG;

export function setActiveAcceptLanguage(value) {
  if (typeof value === "string" && value.trim() !== "") activeAcceptLanguage = value.trim();
}

export function searchLanguage(lang) {
  const tag = String(lang ?? "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(LANG_PROFILES, tag) ? tag : "en";
}

export function configLanguage(cfg) {
  const value = cfg?.lang;
  if (value === undefined || value === null) return "zh";
  const tag = String(value).trim().toLowerCase();
  return tag === "" ? "zh" : tag;
}

export function decodeEntities(text) {
  return String(text)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

export function stripTags(html) {
  return decodeEntities(String(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

export function cleanSnippet(text, max = 300) {
  if (!text) return text;
  const cleaned = String(text)
    .replace(/\b(sign up|sign in|log in|login|subscribe( to| for)?|read more|continue reading|get started|install (the )?app)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return truncateText(cleaned, max);
}

export function queryOverlapTokens(query) {
  const tokens = new Set();
  for (const run of String(query).match(/[\u4e00-\u9fff]+/g) ?? []) {
    if (run.length === 2) tokens.add(run);
    for (let i = 0; i + 1 < run.length; i++) tokens.add(run.slice(i, i + 2));
  }
  for (const word of String(query).toLowerCase().split(/[^a-z0-9]+/)) {
    if (word.length >= 2) tokens.add(word);
  }
  return [...tokens];
}

export function looksRelevant(query, sources) {
  const tokens = queryOverlapTokens(query);
  if (tokens.length === 0) return true;
  const strong = tokens.filter((token) => !/^\d+$/.test(token));
  const usable = strong.length > 0 ? strong : tokens;
  const titleStrong = strong.filter((token) => /[\u4e00-\u9fff]/.test(token) || token.length >= 4);
  const titleTokens = titleStrong.length > 0 ? titleStrong : usable;
  const matched = new Set();
  const titleMatched = new Set();
  let relevant = 0;
  for (const source of sources) {
    const title = String(source.title ?? "").toLowerCase();
    const hay = `${title} ${source.snippet ?? ""} ${source.url ?? ""}`.toLowerCase();
    const hits = usable.filter((token) => hay.includes(token.toLowerCase()));
    if (hits.length > 0) {
      relevant += 1;
      for (const hit of hits) matched.add(hit);
      for (const hit of titleTokens) {
        if (title.includes(hit.toLowerCase())) titleMatched.add(hit);
      }
    }
  }
  const enoughSources = relevant >= Math.max(1, Math.ceil(sources.length / 3));
  const enoughTokens = matched.size >= Math.min(2, usable.length) || matched.size / usable.length >= 0.5;
  return enoughSources && enoughTokens && titleMatched.size > 0;
}

export function extractDdgUrl(rel) {
  if (!rel) return null;
  const match = rel.match(/uddg=([^&]+)/);
  if (match) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  if (rel.startsWith("//")) return `https:${rel}`;
  return rel;
}

export function uniqueSources(sources, limit) {
  const seen = new Set();
  const out = [];
  for (const source of sources) {
    if (!source?.url || seen.has(source.url)) continue;
    seen.add(source.url);
    out.push(sanitizeSource(source));
    if (out.length >= limit) break;
  }
  return out;
}

export async function fetchHtml(url, signal, acceptLang) {
  let response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  if (signal?.aborted) controller.abort();
  try {
    response = await proxyFetch(url, {
      headers: { "user-agent": USER_AGENT, "accept-language": acceptLang ?? activeAcceptLanguage },
      signal: controller.signal,
      redirect: "follow",
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(`connection error: ${error?.message ?? String(error)}`);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url.split("?")[0]}`);
  const html = await response.text();
  if (response.status === 202 || /anomaly|captcha|unusual traffic|robot check/i.test(html.slice(0, 4000))) {
    throw new Error("search engine is rate-limited right now (anti-bot challenge, usually temporary)");
  }
  return html;
}

export async function fetchHtmlWithRetry(url, signal, acceptLang) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (signal?.aborted) throw new Error("search aborted");
    try {
      const html = await fetchHtml(url, signal, acceptLang);
      if (html.length > 500) return html;
      lastError = new Error(`empty response (${html.length} bytes)`);
    } catch (error) {
      lastError = error;
      if (signal?.aborted) throw new Error("search aborted");
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw lastError ?? new Error("fetch failed");
}

export const TIME_RANGES = ["day", "week", "month", "year"];
const DAYS_BY_RANGE = { day: 1, week: 7, month: 30, year: 365 };

export function parseTimeRange(input) {
  if (input === undefined || input === null) return undefined;
  if (typeof input === "object") {
    if (typeof input.after === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.after)) return { after: input.after };
    if (typeof input.days === "number" && Number.isFinite(input.days) && input.days > 0) return { days: input.days };
    return undefined;
  }
  const text = String(input).trim().toLowerCase();
  if (TIME_RANGES.includes(text)) return { days: DAYS_BY_RANGE[text] };
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return { after: text };
  return undefined;
}

export function approximateTimeRange(days) {
  if (days <= 2) return "day";
  if (days <= 14) return "week";
  if (days <= 90) return "month";
  return "year";
}
