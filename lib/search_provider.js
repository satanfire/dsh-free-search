import { DEFAULT_SEARCH_ORDER, FREE_ENGINE_IDS, isFreeEngine } from "./engine_meta.js";
import { searchBing } from "./engines/bing.js";
import { searchDdgHtml } from "./engines/ddg.js";
import { searchDdgLite } from "./engines/ddg-lite.js";
import { searchSerpEngine } from "./serp_engines.js";
import { setActiveSearchProxy, setSearchProxyResolver } from "./proxy_fetch.js";
import { setActiveAcceptLanguage, MARKET_TO_LANG, LANG_PROFILES } from "./engines/shared.js";
import { sanitizeError, sanitizeSearchResult } from "./safe_text.js";
import { dedupeNearDuplicates } from "./dedupe.js";

const COOLDOWN_MS = 60_000;
const MAX_ENGINE_ATTEMPTS = 3;

const defaultRunners = {
  bing: (query, maxResults, options, signal) => searchBing(query, maxResults, options, signal),
  ddg: (query, maxResults, options, signal) => searchDdgHtml(query, maxResults, options, signal),
  "ddg-lite": (query, maxResults, options, signal) => searchDdgLite(query, maxResults, options, signal),
};

function callEngine(engineId, query, maxResults, options, signal, runners) {
  const custom = runners?.[engineId];
  if (typeof custom === "function") return custom(query, maxResults, options, signal);
  const fixed = defaultRunners[engineId];
  if (typeof fixed === "function") return fixed(query, maxResults, options, signal);
  return searchSerpEngine(engineId, query, { ...options, maxResults, signal });
}

export function createSearchProvider({
  getConfig = () => ({}),
  logger = null,
  runners = {},
  now = () => Date.now(),
  cooldownMs = COOLDOWN_MS,
} = {}) {
  const coolingUntil = new Map();
  const currentProxy = () => {
    if (typeof getConfig !== "function") return "";
    const value = getConfig()?.searchProxy;
    return typeof value === "string" ? value.trim() : "";
  };

  setSearchProxyResolver(() => currentProxy());

  const provider = {
    id: "ddg",
    title: "Free Search",
    description: {
      en: "Free keyless web search with automatic fallback between free engines.",
      zh: "免费的免 Key 网页搜索，在免费引擎之间自动回退。",
    },
    available() {
      return true;
    },
    async search(request, signal) {
      if (request === null || typeof request !== "object" || typeof request.query !== "string" || request.query.trim() === "") {
        throw sanitizeError(new Error("query is required"));
      }
      const query = request.query.trim();
      const limit = Number.isFinite(Number(request.maxResults)) && Number(request.maxResults) > 0
        ? Math.floor(Number(request.maxResults))
        : 10;
      const config = typeof getConfig === "function" ? getConfig() ?? {} : {};
      const preferred = isFreeEngine(config.provider) ? config.provider : "";
      const order = preferred
        ? [preferred, ...DEFAULT_SEARCH_ORDER.filter((id) => id !== preferred)]
        : [...DEFAULT_SEARCH_ORDER];
      setActiveSearchProxy(typeof config.searchProxy === "string" ? config.searchProxy.trim() : "");
      const market = typeof config.bingMarket === "string" ? config.bingMarket.trim() : "";
      if (market && MARKET_TO_LANG[market]) setActiveAcceptLanguage(MARKET_TO_LANG[market]);
      else setActiveAcceptLanguage(LANG_PROFILES[market.startsWith("en") ? "en" : "zh"].acceptLang);

      const timestamp = now();
      let candidates = order.filter((id) => (coolingUntil.get(id) ?? 0) <= timestamp);
      if (candidates.length === 0) {
        coolingUntil.clear();
        candidates = order;
      }

      const errors = [];
      for (const engineId of candidates.slice(0, MAX_ENGINE_ATTEMPTS)) {
        if (signal?.aborted) throw sanitizeError(new Error("search aborted"));
        try {
          const raw = await callEngine(
            engineId,
            query,
            limit,
            { bingMarket: market, safeSearch: "off" },
            signal,
            runners,
          );
          const safe = sanitizeSearchResult(raw);
          const allSources = Array.isArray(safe?.sources) ? safe.sources : [];
          const unique = [];
          const seen = new Set();
          for (const source of allSources) {
            if (!source || typeof source.url !== "string" || source.url.trim() === "") continue;
            if (seen.has(source.url)) continue;
            seen.add(source.url);
            unique.push(source);
          }
          const deduped = dedupeNearDuplicates(unique).slice(0, limit);
          if (deduped.length === 0) {
            coolingUntil.set(engineId, timestamp + cooldownMs);
            errors.push(`${engineId}: returned 0 results`);
            continue;
          }
          coolingUntil.delete(engineId);
          return {
            sources: deduped,
            truncated: Boolean(safe?.truncated) || unique.length > limit,
          };
        } catch (error) {
          if (signal?.aborted) throw sanitizeError(error);
          coolingUntil.set(engineId, timestamp + cooldownMs);
          const message = error instanceof Error ? error.message : String(error);
          errors.push(`${engineId}: ${message}`);
          logger?.warn?.(`free-search: ${engineId} failed (${message}), trying next engine`);
        }
      }
      throw sanitizeError(new Error(`all attempted free search engines failed: ${errors.join("; ").slice(0, 500)}`));
    },
  };
  return provider;
}

export { FREE_ENGINE_IDS, DEFAULT_SEARCH_ORDER };
