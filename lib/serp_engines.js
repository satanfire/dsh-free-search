/**
 * Free HTML search engine: Baidu.
 * Each engine does one fetch and returns parsed sources; fallback and cooldown
 * are handled by search_provider.js.
 */

import { normalizeUrlForDedupe } from "./url_norm.js";
import { truncateText, stripLoneSurrogates, sliceByCodePoint } from "./safe_text.js";
import { proxyFetch } from "./proxy_fetch.js";

export const SERP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const DEFAULT_TIMEOUT_MS = 8000;

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  middot: "·",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  laquo: "«",
  raquo: "»",
  times: "×",
  divide: "÷",
  copy: "©",
  reg: "®",
  trade: "™",
  deg: "°",
  "#39": "'",
  "#x27": "'",
  "#x2F": "/",
  "#46": ".",
  "#58": ":",
};

export function decodeEntities(input) {
  return String(input).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, name) => {
    const key = name.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(ENTITIES, key)) return ENTITIES[key];
    if (key.startsWith("#x")) {
      const code = Number.parseInt(key.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    if (key.startsWith("#")) {
      const code = Number.parseInt(key.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return match;
  });
}

export function stripTags(html) {
  return decodeEntities(
    String(html ?? "")
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]*>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function cleanTitle(title) {
  return truncateText(stripTags(title).replace(/^[\s\-–—|·•]+|[\s\-–—|·•]+$/g, ""), 240);
}

function cleanSnippet(snippet) {
  const text = stripTags(snippet);
  const safe = stripLoneSurrogates(text);
  const cut = sliceByCodePoint(safe, 400);
  return cut.length < safe.length ? `${cut}…` : cut;
}

function unescapeAttr(value) {
  return decodeEntities(String(value ?? "")).replace(/^\/\//, "https://");
}

function pushResult(target, seen, title, url, snippet) {
  const clean = cleanTitle(title);
  const href = unescapeAttr(url);
  if (!clean || clean.length < 2 || !/^https?:\/\//i.test(href)) return;
  if (seen.has(href)) return;
  seen.add(href);
  target.push({ title: clean, url: href, snippet: cleanSnippet(snippet ?? "") });
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** Browser-chrome / ad links that show up on nearly every SERP. */
const CHROME_HOSTS = [
  "microsoft.com",
  "msn.com",
  "msn.cn",
  "google.com",
  "gstatic.com",
  "googleusercontent.com",
  "mozilla.org",
  "apple.com",
  "adobe.com",
];

/** Pure navigation labels: "下载 Edge" 之类不能当结果。 */
const NAV_TITLES = /^(登录|注册|首页|主页|更多|下载|试试|帮助|反馈|设置|关于我们|Edge|Chrome|Firefox|Safari|MSN)$/i;

/** Generic fallback: harvest plausible result anchors and drop the engine's own chrome. */
function parseGeneric(html, ignoreHosts) {
  const results = [];
  const seen = new Set();
  const ignored = [...(ignoreHosts ?? []), ...CHROME_HOSTS];
  const anchor = /<a\b[^>]*href\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchor.exec(html)) !== null) {
    const href = unescapeAttr(match[1]);
    if (!/^https?:\/\//i.test(href)) continue;
    const host = hostOf(href);
    if (!host) continue;
    if (ignored.some((entry) => host === entry || host.endsWith(`.${entry}`))) continue;
    if (/\.(png|jpe?g|gif|svg|ico|css|js|woff2?)(\?|$)/i.test(href)) continue;
    if (NAV_TITLES.test(cleanTitle(match[2]))) continue;
    pushResult(results, seen, match[2], href, "");
    if (results.length >= 25) break;
  }
  return results;
}

/** Baidu: `<div class="result ...">` blocks; real target often lives in `mu="..."`. */
function parseBaidu(html) {
  const results = [];
  const seen = new Set();
  const blocks = html.split(/<div[^>]+class="result[\s"]/i).slice(1);
  for (const block of blocks) {
    const mu = /\bmu="([^"]+)"/i.exec(block);
    const link = /<h3[^>]*>[\s\S]*?<a\b[^>]*href\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(block);
    if (link === null && mu === null) continue;
    const snippet = /class="[^"]*content-right[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(block);
    pushResult(results, seen, link?.[2] ?? mu?.[1] ?? "", mu?.[1] ?? link?.[1] ?? "", snippet?.[1] ?? "");
  }
  return results.length > 0 ? results : parseGeneric(html, ["baidu.com", "bdstatic.com"]);
}

/** Anti-bot / captcha pages. */
export const BLOCK_MARKERS = [
  /\bcaptcha\b/i,
  /unusual traffic/i,
  /are you a robot/i,
  /verify you are human/i,
  /访问异常/,
  /安全验证/,
  /验证码/,
  /人机校/,
  /请开启\s*javascript/i,
  /enable javascript/i,
];

export const SERP_ENGINES = [
  {
    id: "baidu-html",
    label: "百度 (HTML)",
    region: "cn",
    acceptLanguage: "zh-CN,zh;q=0.9",
    url: (q) => `https://www.baidu.com/s?wd=${encodeURIComponent(q)}&rn=20`,
    parse: parseBaidu,
  },
];

// Pure id lists live in serp_meta.js so the browser bundle can import engine_meta
// without pulling in proxy_fetch (node:http/https).
import { SERP_ENGINE_IDS, SERP_TIME_ENGINES, SERP_FAMILY } from "./serp_meta.js";
export { SERP_ENGINE_IDS, SERP_TIME_ENGINES, SERP_FAMILY };

export function isSerpEngine(engineId) {
  return SERP_FAMILY.has(engineId);
}

export function findSerpEngine(engineId) {
  return SERP_ENGINES.find((engine) => engine.id === engineId);
}

async function fetchSerpPage(engine, url, { timeoutMs, signal }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  let response;
  let html;
  try {
    response = await proxyFetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": SERP_UA,
        accept: engine.accept ?? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": engine.acceptLanguage ?? "en-US,en;q=0.9",
        "cache-control": "no-cache",
      },
    });
    // Body must be read before the timer is cleared; a stalled body must still time out.
    html = await response.text();
  } catch (error) {
    if (signal?.aborted) throw new Error("search aborted");
    const aborted = error?.name === "AbortError";
    throw new Error(
      aborted
        ? `${engine.label} timed out after ${timeoutMs}ms (timeout)`
        : `${engine.label} connection error: ${error?.message ?? error}`
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  if (!response.ok) {
    if (response.status === 403 || response.status === 429) {
      throw new Error(`${engine.label} is rate-limited (HTTP ${response.status}) (bot-wall)`);
    }
    throw new Error(`${engine.label} HTTP ${response.status} from ${url.split("?")[0]}`);
  }
  return html;
}

/**
 * Fetch one HTML SERP and return structured sources.
 *
 * Returns `{ sources, truncated }` or throws an Error for the search provider
 * to cool down and skip on the next attempt.
 */
export async function searchSerpEngine(engineId, query, options = {}) {
  const engine = findSerpEngine(engineId);
  if (!engine) throw new Error(`unknown serp engine: ${engineId}`);
  const q = String(query ?? "").trim();
  if (q.length === 0) throw new Error("query is required");

  const limit = Math.min(Math.max(Number(options.maxResults) || 10, 1), 25);
  const timeoutMs = Math.min(Math.max(Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS, 1000), 20000);
  const html = await fetchSerpPage(engine, engine.url(q), { timeoutMs, signal: options.signal });

  const scanned = html.slice(0, 20000);
  if (BLOCK_MARKERS.some((marker) => marker.test(scanned))) {
    throw new Error(`${engine.label} is showing an anti-bot challenge (captcha, bot-wall) — try another engine`);
  }

  let parsed;
  try {
    parsed = engine.parse(html) ?? [];
  } catch (error) {
    throw new Error(`${engine.label} returned an invalid response (parse failed: ${error?.message ?? error})`);
  }

  const sources = [];
  const seen = new Set();
  for (const result of parsed) {
    const key = normalizeUrlForDedupe(result.url);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!result.title || result.title.length < 2) continue;
    sources.push({ title: result.title, url: result.url, snippet: result.snippet ?? "" });
    if (sources.length >= limit) break;
  }
  if (sources.length === 0) {
    // Not an exception: an empty page might just be a weird layout. The
    // search provider treats it as a failed engine and moves to the next one.
    return { sources: [], truncated: false };
  }
  return { sources, truncated: parsed.length > limit };
}
