// Host entry: registers one free search provider and one free page-fetch provider.
// Edit here and run `npm run build`.
import { isDeepStrictEqual } from "node:util";
import z from "@deepseek-ai/schemastery";
import { createFetchProvider } from "../../lib/fetch_provider.js";
import { createSearchProvider } from "../../lib/search_provider.js";
import { DEFAULT_CONFIG, PLUGIN_NS, cleanConfig, normalizeConfig } from "../../lib/config_defaults.js";
import { LANG_PROFILES, MARKET_TO_LANG } from "../../lib/engines/shared.js";
import { setConfiguredFetchProxy } from "../../lib/proxy.js";
import { setSearchProxyResolver } from "../../lib/proxy_fetch.js";
import { PACKAGE_VERSION } from "../../lib/package_version.js";

export const name = PLUGIN_NS;
export const inject = ["web"];

export const Config = z.object({
  // Empty = automatic fallback order. A free engine id pins it as the first choice.
  provider: z.string().default(DEFAULT_CONFIG.provider).volatile(),
  bingMarket: z.string().default(DEFAULT_CONFIG.bingMarket).volatile(),
  browserFetch: z.boolean().default(DEFAULT_CONFIG.browserFetch).volatile(),
  browserPath: z.string().default(DEFAULT_CONFIG.browserPath).volatile(),
  searchProxy: z.string().default(DEFAULT_CONFIG.searchProxy).volatile(),
  fetchProxy: z.string().default(DEFAULT_CONFIG.fetchProxy).volatile(),
  allowFakeIpCidrs: z.array(z.string()).default([]).volatile(),
});

const appliedContexts = new WeakSet();

const unwrap = (value) => (
  value !== null && typeof value === "object" && typeof value.get === "function" ? value.get() : value
);

function resolveConfig(config) {
  if (config === null || typeof config !== "object") return {};
  return Object.fromEntries(Object.entries(config).map(([key, value]) => [key, unwrap(value)]));
}

function acceptLanguageFor(cfg) {
  const market = String(cfg.bingMarket ?? "").trim();
  if (market && MARKET_TO_LANG[market]) return MARKET_TO_LANG[market];
  return LANG_PROFILES[market.startsWith("en") ? "en" : "zh"].acceptLang;
}

// Remove old paid-channel fields and default-valued fields from the profile patch.
// The edit runs once after apply(); the next activation sees clean config and stops.
function tidyLegacyConfig(ctx, logger) {
  if (typeof ctx.inject !== "function") return;
  ctx.inject(["configEditor"], (sctx) => {
    const editor = sctx.get("configEditor");
    if (!editor || typeof editor.configuration !== "function" || typeof editor.edit !== "function") return;
    setTimeout(async () => {
      try {
        const ownEntry = ctx.fiber?.entry;
        const entryId = ownEntry?.options?.id;
        const rows = editor.configuration();
        const info =
          rows.find((item) => item?.entry === ownEntry) ??
          rows.find((item) => entryId !== undefined && item?.entry?.options?.id === entryId) ??
          rows.find((item) => item?.entry?.options?.name === "dsh-free-search");
        if (!info?.entry) return;
        const override = info.override ?? {};
        const cleaned = cleanConfig(override);
        if (isDeepStrictEqual(override, cleaned)) return;
        await editor.edit(info.entry, () => cleaned);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        // Live HMR reloads cannot nest another transaction; the next startup applies the cleanup.
        if (!/HMR transactions cannot be nested/.test(message)) {
          logger?.warn?.(`free-search: could not tidy legacy config (${message})`);
        }
      }
    }, 0);
  });
}

export function apply(ctx, config) {
  if (appliedContexts.has(ctx)) {
    ctx.logger?.warn?.(`free-search: v${PACKAGE_VERSION} apply() already ran on this context - skipping`);
    return;
  }
  appliedContexts.add(ctx);
  if (typeof ctx.effect === "function") {
    ctx.effect(() => () => appliedContexts.delete(ctx), "free-search: re-entry guard");
  }

  const logger = ctx.logger;
  const current = () => normalizeConfig(resolveConfig(config));
  logger?.info?.(`free-search: v${PACKAGE_VERSION} activated`);

  const searchProvider = createSearchProvider({ getConfig: current, logger });
  const fetchProvider = createFetchProvider({
    getConfig: current,
    logger,
    acceptLanguage: () => acceptLanguageFor(current()),
  });

  const disposers = [];
  try {
    disposers.push(ctx.web.registerSearchProvider(searchProvider));
    disposers.push(ctx.web.registerFetchProvider(fetchProvider));
  } catch (error) {
    for (const dispose of disposers.reverse()) {
      try { dispose?.(); } catch {}
    }
    setSearchProxyResolver(null);
    setConfiguredFetchProxy("");
    appliedContexts.delete(ctx);
    throw error;
  }
  if (typeof ctx.effect === "function") {
    ctx.effect(() => () => {
      for (const dispose of disposers.reverse()) {
        try { dispose?.(); } catch {}
      }
      setSearchProxyResolver(null);
      setConfiguredFetchProxy("");
    }, "free-search: providers and proxies");
  }

  tidyLegacyConfig(ctx, logger);
}
