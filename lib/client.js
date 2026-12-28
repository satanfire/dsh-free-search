window.__ModuleLoader__.load({
  id: "dsh-free-search",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    let react = require("react");
    let react_dom = require("react-dom");
    let react_jsx_runtime = require("react/jsx-runtime");
    'use strict';

    // Client styles; edit here and run `npm run build`.
    const css = `
    .dshfs2-root{display:flex;flex-direction:column;gap:16px;padding:16px 20px;color:var(--dsw-alias-label-primary);font:inherit;max-width:720px}
    .dshfs2-title{font-size:15px;font-weight:600;margin:0}
    .dshfs2-desc{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.5;margin:0}
    .dshfs2-field{display:flex;flex-direction:column;gap:6px}
    .dshfs2-label{font-size:13px;font-weight:500}
    .dshfs2-hint{font-size:11px;color:var(--dsw-alias-label-secondary);line-height:1.45}
    .dshfs2-input,.dshfs2-select,.dshfs2-textarea{box-sizing:border-box;width:100%;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:8px 10px}
    .dshfs2-textarea{min-height:64px;resize:vertical}
    .dshfs2-input:focus,.dshfs2-select:focus,.dshfs2-textarea:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;border-color:var(--dsw-alias-brand-primary)}
    .dshfs2-check{display:flex;align-items:center;gap:8px;font-size:13px}
    .dshfs2-check input{accent-color:var(--dsw-alias-brand-primary)}
    .dshfs2-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .dshfs2-btn{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:6px 14px;cursor:pointer}
    .dshfs2-btn:hover:not(:disabled),.dshfs2-btn:focus-visible{background:var(--dsw-alias-bg-layer-1)}
    .dshfs2-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
    .dshfs2-btnPrimary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
    .dshfs2-btn:disabled{opacity:.5;cursor:default}
    .dshfs2-msg{font-size:12px;color:var(--dsw-alias-label-secondary)}
    .dshfs2-error{font-size:12px;color:var(--dsw-alias-state-error-primary)}
    .dshfs2-providerStatus{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:12px;line-height:1.45}
    .dshfs2-ok{color:var(--dsw-alias-state-success-primary)}
    .dshfs2-warn{color:var(--dsw-alias-state-warn-primary)}
    `;
    const tagId = "dsh-free-search/config.css";
    if (typeof document !== "undefined") {
      let tag = document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]");
      if (tag === null) {
        tag = document.createElement("style");
        tag.dataset.plugin = "dsh-free-search";
        tag.dataset.pluginCss = tagId;
        document.head.appendChild(tag);
      }
      if (tag.textContent !== css) tag.textContent = css;
    }

    // Pure SERP metadata shared by engine_meta and the browser bundle.
    // Keep in sync with SERP_ENGINES in serp_engines.js (assert-serp-engines checks it).
    const SERP_ENGINE_ENTRIES = [
      { id: "baidu-html", label: "Baidu · 百度网页", labelEn: "Baidu · Web", badge: "HTML", link: "https://www.baidu.com", keyless: true, time: false, tier: "serp" },
      { id: "so360", label: "360 搜索", labelEn: "360 Search", badge: "HTML", link: "https://www.so.com", keyless: true, time: true, tier: "serp" },
      { id: "so360-baike", label: "360 百科", labelEn: "360 Baike", badge: "HTML", link: "https://baike.so.com", keyless: true, time: false, tier: "serp" },
      { id: "so360-news", label: "360 新闻", labelEn: "360 News", badge: "HTML", link: "https://news.so.com", keyless: true, time: false, tier: "serp" },
      { id: "sogou", label: "搜狗", labelEn: "Sogou", badge: "HTML", link: "https://www.sogou.com", keyless: true, time: true, tier: "serp" },
      { id: "wechat", label: "微信文章 · 搜狗", labelEn: "WeChat articles · Sogou", badge: "HTML", link: "https://weixin.sogou.com", keyless: true, time: false, tier: "serp" },
      { id: "toutiao", label: "今日头条", labelEn: "Toutiao", badge: "HTML", link: "https://so.toutiao.com", keyless: true, time: false, tier: "serp" },
    ];

    const SERP_ENGINE_IDS = SERP_ENGINE_ENTRIES.map((entry) => entry.id);
    const SERP_TIME_ENGINES = SERP_ENGINE_ENTRIES.filter((entry) => entry.time).map((entry) => entry.id);
    const SERP_FAMILY = new Set(SERP_ENGINE_IDS);

    const BASE_ENGINES = [
      { id: "bing", label: "Bing", labelEn: "Bing" },
      { id: "ddg", label: "DuckDuckGo · HTML", labelEn: "DuckDuckGo · HTML" },
      { id: "ddg-lite", label: "DuckDuckGo · Lite", labelEn: "DuckDuckGo · Lite" },
    ];

    /** Free, zero-key search engines shown in the config page. */
    const ENGINE_REGISTRY = [
      ...BASE_ENGINES,
      ...SERP_ENGINE_ENTRIES.map(({ id, label, labelEn }) => ({ id, label, labelEn })),
    ];

    const FREE_ENGINE_IDS = ENGINE_REGISTRY.map((engine) => engine.id);
    const FREE_ENGINE_ID_SET = new Set(FREE_ENGINE_IDS);
    const isFreeEngine = (id) => typeof id === "string" && FREE_ENGINE_ID_SET.has(id);

    /** Reliability-first order used when the user has not pinned a preferred engine. */
    const DEFAULT_SEARCH_ORDER = [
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

    const PLUGIN_NS = "web-search-free";

    const DEFAULT_CONFIG = Object.freeze({
      provider: "",
      bingMarket: "zh-CN",
      browserFetch: true,
      browserPath: "",
      searchProxy: "",
      fetchProxy: "",
      allowFakeIpCidrs: [],
    });

    const CONFIG_FIELDS = Object.freeze(Object.keys(DEFAULT_CONFIG));

    const cleanText = (value) => (typeof value === "string" ? value.trim() : "");

    function normalizeConfig(value) {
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
    function cleanConfig(value) {
      const normalized = normalizeConfig(value);
      const out = {};
      for (const field of CONFIG_FIELDS) {
        if (JSON.stringify(normalized[field]) !== JSON.stringify(DEFAULT_CONFIG[field])) {
          out[field] = normalized[field];
        }
      }
      return out;
    }

    // Client entry: one small settings card backed by DSH's configForms service.

    const inject = ["slots", "configForms"];

    const COPY = {
      zh: {
        title: "免费搜索与网页抓取",
        summary: "免费搜索 + 网页抓取，无 API Key。",
        desc: "只使用免费引擎和本地抓取。搜索/抓取提供方请在「插件 → 网页搜索与抓取」中选择 Free Search 和 Free fetch。",
        searchSelected: "搜索：Free Search 已选择",
        searchMissing: (current) => `搜索：尚未选择 Free Search（当前：${current || "自动"}）`,
        fetchSelected: "抓取：Free fetch 已选择",
        fetchMissing: (current) => `抓取：尚未选择 Free fetch（当前：${current || "自动"}）`,
        provider: "首选搜索引擎",
        providerHint: "先尝试选中的引擎；失败或没有结果时最多再试 2 个免费引擎。",
        auto: "自动（按免费引擎顺序回退）",
        bingMarket: "Bing 市场",
        browserFetch: "直连失败或正文过短时使用本机浏览器渲染",
        browserPath: "浏览器路径（可选）",
        browserPathHint: "留空自动探测 Chrome / Edge；也可指定 Moli。",
        searchProxy: "搜索代理（可选）",
        fetchProxy: "抓取代理（可选）",
        proxyHint: "例如 http://127.0.0.1:7890；留空跟随系统环境变量。",
        fakeIp: "允许的假 IP 网段（可选）",
        fakeIpHint: "每行或空格分隔，例如 198.18.0.0/15；仅用于信任代理的 fake-ip。",
        reset: "撤销",
        save: "保存",
        saving: "保存中…",
        saved: "已保存",
        saveFailed: "保存失败，配置可能已被修改，请重试。",
        invalidMarket: "Bing 市场格式无效，例如 zh-CN。",
        invalidSearchProxy: "搜索代理 URL 无效。",
        invalidFetchProxy: "抓取代理仅支持 http/https URL。",
        invalidFakeIp: "假 IP 网段格式无效，例如 198.18.0.0/15。",
        loading: "正在读取配置…",
        unavailable: "当前无法读取插件配置。",
        readOnly: "当前配置不可写。",
      },
      en: {
        title: "Free search and fetch",
        summary: "Free search and page fetch without API keys.",
        desc: "Uses free engines and local fetching only. Pick Free Search and Free fetch in Plugins → Web search and fetch.",
        searchSelected: "Search: Free Search is selected",
        searchMissing: (current) => `Search: select Free Search (currently: ${current || "automatic"})`,
        fetchSelected: "Fetch: Free fetch is selected",
        fetchMissing: (current) => `Fetch: select Free fetch (currently: ${current || "automatic"})`,
        provider: "Preferred search engine",
        providerHint: "Tried first; on failure or empty results, at most two more free engines are tried.",
        auto: "Auto (free engine fallback order)",
        bingMarket: "Bing market",
        browserFetch: "Use the local browser when direct fetch fails or returns too little text",
        browserPath: "Browser path (optional)",
        browserPathHint: "Leave empty to detect Chrome or Edge; a Moli path is also supported.",
        searchProxy: "Search proxy (optional)",
        fetchProxy: "Fetch proxy (optional)",
        proxyHint: "For example http://127.0.0.1:7890. Empty follows environment variables.",
        fakeIp: "Allowed fake-IP CIDRs (optional)",
        fakeIpHint: "One per line or space-separated, for example 198.18.0.0/15.",
        reset: "Discard",
        save: "Save",
        saving: "Saving…",
        saved: "Saved",
        saveFailed: "Save failed; the config may have changed. Try again.",
        invalidMarket: "Invalid Bing market, for example zh-CN.",
        invalidSearchProxy: "Invalid search proxy URL.",
        invalidFetchProxy: "Fetch proxy supports only http/https URLs.",
        invalidFakeIp: "Invalid fake-IP CIDR, for example 198.18.0.0/15.",
        loading: "Loading configuration…",
        unavailable: "Configuration is not available.",
        readOnly: "Configuration is read-only.",
      },
    };

    function isZh() {
      try {
        const language = document.documentElement.lang || navigator.language || "zh";
        return /^zh/i.test(language);
      } catch {
        return true;
      }
    }

    function toDraft(value) {
      const cfg = normalizeConfig(value);
      return {
        provider: cfg.provider,
        bingMarket: cfg.bingMarket,
        browserFetch: cfg.browserFetch,
        browserPath: cfg.browserPath,
        searchProxy: cfg.searchProxy,
        fetchProxy: cfg.fetchProxy,
        allowFakeIpCidrs: cfg.allowFakeIpCidrs.join("\n"),
      };
    }

    function fromDraft(draft) {
      return normalizeConfig({
        provider: draft.provider,
        bingMarket: draft.bingMarket,
        browserFetch: draft.browserFetch,
        browserPath: draft.browserPath,
        searchProxy: draft.searchProxy,
        fetchProxy: draft.fetchProxy,
        allowFakeIpCidrs: String(draft.allowFakeIpCidrs ?? "").split(/[\s,]+/),
      });
    }

    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    function proxyIsValid(value, protocols) {
      const text = String(value ?? "").trim();
      if (text === "") return true;
      try {
        const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `http://${text}`);
        return protocols.includes(url.protocol);
      } catch {
        return false;
      }
    }

    function fakeIpIsValid(value) {
      const entries = String(value ?? "").split(/[\s,]+/).filter(Boolean);
      for (const entry of entries) {
        const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(entry);
        if (v4) {
          if (v4.slice(1, 5).some((octet) => Number(octet) > 255) || Number(v4[5]) > 32) return false;
          continue;
        }
        const v6 = /^([0-9a-fA-F:]+)\/(\d{1,3})$/.exec(entry);
        if (v6 && v6[1].includes(":") && Number(v6[2]) <= 128) continue;
        return false;
      }
      return true;
    }

    function validateDraft(draft, copy) {
      const market = String(draft.bingMarket ?? "").trim();
      if (market !== "" && !/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(market)) return copy.invalidMarket;
      if (!proxyIsValid(draft.searchProxy, ["http:", "https:", "socks:", "socks5:", "socks5h:"])) return copy.invalidSearchProxy;
      if (!proxyIsValid(draft.fetchProxy, ["http:", "https:"])) return copy.invalidFetchProxy;
      if (!fakeIpIsValid(draft.allowFakeIpCidrs)) return copy.invalidFakeIp;
      return "";
    }

    function createCard(form, webForm) {
      return function FreeSearchConfigCard({ view }) {
        const copy = COPY[isZh() ? "zh" : "en"];
        const snapshot = react.useSyncExternalStore(
          (listener) => form.subscribe(listener),
          () => form.getSnapshot(),
          () => form.getSnapshot(),
        );
        const webSnapshot = react.useSyncExternalStore(
          (listener) => webForm.subscribe(listener),
          () => webForm.getSnapshot(),
          () => webForm.getSnapshot(),
        );
        const [draft, setDraft] = react.useState(null);
        const [dirty, setDirty] = react.useState(false);
        const [saving, setSaving] = react.useState(false);
        const [saved, setSaved] = react.useState(false);
        const [error, setError] = react.useState("");
        const ready = snapshot.status === "ready";

        react.useEffect(() => {
          if (ready && !dirty) setDraft(toDraft(snapshot.value));
        }, [ready, snapshot.revision, dirty]);

        if (view === "summary") return react_jsx_runtime.jsx("span", { children: copy.summary });
        if (!ready || draft === null) {
          return react_jsx_runtime.jsx("div", {
            className: "dshfs2-root",
            children: react_jsx_runtime.jsx("p", {
              className: "dshfs2-msg",
              children: snapshot.status === "unavailable" ? copy.unavailable : copy.loading,
            }),
          });
        }

        const update = (field, value) => {
          setDraft((previous) => ({ ...(previous ?? toDraft(snapshot.value)), [field]: value }));
          setDirty(true);
          setSaved(false);
          setError("");
        };

        const discard = () => {
          setDraft(toDraft(snapshot.value));
          setDirty(false);
          setSaved(false);
          setError("");
        };

        const save = async () => {
          setSaving(true);
          setSaved(false);
          setError("");
          try {
            const next = fromDraft(draft);
            const validationError = validateDraft(next, copy);
            if (validationError) {
              setError(validationError);
              return;
            }
            const current = normalizeConfig(snapshot.value);
            const base = snapshot.base !== null && typeof snapshot.base === "object" ? snapshot.base : {};
            const ops = [];
            for (const field of CONFIG_FIELDS) {
              if (same(next[field], current[field])) continue;
              const fallback = base[field] === undefined ? DEFAULT_CONFIG[field] : base[field];
              if (same(next[field], fallback)) ops.push({ op: "unset", path: [field] });
              else ops.push({ op: "set", path: [field], value: next[field] });
            }
            const ok = ops.length === 0 || await form.mutate(ops, snapshot.revision);
            if (ok) {
              setDirty(false);
              setSaved(true);
              setDraft(toDraft(form.getSnapshot().value ?? next));
            } else {
              setError(copy.saveFailed);
            }
          } catch (cause) {
            const detail = cause !== null && typeof cause === "object" && "message" in cause ? String(cause.message) : "";
            setError(detail ? `${copy.saveFailed} ${detail}` : copy.saveFailed);
          } finally {
            setSaving(false);
          }
        };

        const webReady = webSnapshot.status === "ready";
        const selectedSearch = webReady ? String(webSnapshot.value?.searchProvider ?? "") : "";
        const selectedFetch = webReady ? String(webSnapshot.value?.fetchProvider ?? "") : "";

        const field = (label, control, hint) =>
          react_jsx_runtime.jsxs("label", {
            className: "dshfs2-field",
            children: [
              react_jsx_runtime.jsx("span", { className: "dshfs2-label", children: label }),
              control,
              hint ? react_jsx_runtime.jsx("span", { className: "dshfs2-hint", children: hint }) : null,
            ],
          });

        return react_jsx_runtime.jsxs("div", {
          className: "dshfs2-root",
          children: [
            react_jsx_runtime.jsxs("div", {
              children: [
                react_jsx_runtime.jsx("h2", { className: "dshfs2-title", children: copy.title }),
                react_jsx_runtime.jsx("p", { className: "dshfs2-desc", children: copy.desc }),
              ],
            }),
            webReady
              ? react_jsx_runtime.jsxs("div", {
                  className: "dshfs2-providerStatus",
                  children: [
                    react_jsx_runtime.jsx("span", {
                      className: selectedSearch === "ddg" ? "dshfs2-ok" : "dshfs2-warn",
                      children: selectedSearch === "ddg" ? copy.searchSelected : copy.searchMissing(selectedSearch),
                    }),
                    react_jsx_runtime.jsx("span", {
                      className: selectedFetch === "fs-quality-fetch" ? "dshfs2-ok" : "dshfs2-warn",
                      children: selectedFetch === "fs-quality-fetch" ? copy.fetchSelected : copy.fetchMissing(selectedFetch),
                    }),
                  ],
                })
              : null,
            field(
              copy.provider,
              react_jsx_runtime.jsxs("select", {
                className: "dshfs2-select",
                value: draft.provider,
                disabled: !snapshot.writable || saving,
                onChange: (event) => update("provider", event.target.value),
                children: [
                  react_jsx_runtime.jsx("option", { value: "", children: copy.auto }),
                  ...ENGINE_REGISTRY.map((engine) =>
                    react_jsx_runtime.jsx("option", {
                      value: engine.id,
                      children: isZh() ? engine.label : engine.labelEn ?? engine.label,
                    }, engine.id)
                  ),
                ],
              }),
              copy.providerHint,
            ),
            field(
              copy.bingMarket,
              react_jsx_runtime.jsx("input", {
                className: "dshfs2-input",
                value: draft.bingMarket,
                disabled: !snapshot.writable || saving,
                placeholder: "zh-CN",
                onChange: (event) => update("bingMarket", event.target.value),
              }),
            ),
            react_jsx_runtime.jsxs("label", {
              className: "dshfs2-check",
              children: [
                react_jsx_runtime.jsx("input", {
                  type: "checkbox",
                  checked: draft.browserFetch,
                  disabled: !snapshot.writable || saving,
                  onChange: (event) => update("browserFetch", event.target.checked),
                }),
                react_jsx_runtime.jsx("span", { children: copy.browserFetch }),
              ],
            }),
            field(
              copy.browserPath,
              react_jsx_runtime.jsx("input", {
                className: "dshfs2-input",
                value: draft.browserPath,
                disabled: !snapshot.writable || saving,
                onChange: (event) => update("browserPath", event.target.value),
              }),
              copy.browserPathHint,
            ),
            field(
              copy.searchProxy,
              react_jsx_runtime.jsx("input", {
                className: "dshfs2-input",
                type: "password",
                autoComplete: "off",
                value: draft.searchProxy,
                disabled: !snapshot.writable || saving,
                onChange: (event) => update("searchProxy", event.target.value),
              }),
              copy.proxyHint,
            ),
            field(
              copy.fetchProxy,
              react_jsx_runtime.jsx("input", {
                className: "dshfs2-input",
                type: "password",
                autoComplete: "off",
                value: draft.fetchProxy,
                disabled: !snapshot.writable || saving,
                onChange: (event) => update("fetchProxy", event.target.value),
              }),
              copy.proxyHint,
            ),
            field(
              copy.fakeIp,
              react_jsx_runtime.jsx("textarea", {
                className: "dshfs2-textarea",
                value: draft.allowFakeIpCidrs,
                disabled: !snapshot.writable || saving,
                onChange: (event) => update("allowFakeIpCidrs", event.target.value),
              }),
              copy.fakeIpHint,
            ),
            react_jsx_runtime.jsxs("div", {
              className: "dshfs2-actions",
              children: [
                react_jsx_runtime.jsx("button", {
                  type: "button",
                  className: "dshfs2-btn dshfs2-btnPrimary",
                  disabled: !dirty || saving || !snapshot.writable,
                  onClick: save,
                  children: saving ? copy.saving : copy.save,
                }),
                react_jsx_runtime.jsx("button", {
                  type: "button",
                  className: "dshfs2-btn",
                  disabled: !dirty || saving,
                  onClick: discard,
                  children: copy.reset,
                }),
                error
                  ? react_jsx_runtime.jsx("span", { className: "dshfs2-error", role: "alert", children: error })
                  : saved && !dirty
                    ? react_jsx_runtime.jsx("span", { className: "dshfs2-msg", role: "status", "aria-live": "polite", children: copy.saved })
                    : !snapshot.writable
                      ? react_jsx_runtime.jsx("span", { className: "dshfs2-msg", children: copy.readOnly })
                      : null,
              ],
            }),
          ],
        });
      };
    }

    function apply(ctx) {
      const form = ctx.configForms.get(PLUGIN_NS);
      const webForm = ctx.configForms.get("web");
      const Card = createCard(form, webForm);
      const register = () => {
        const disposeRow = ctx.slots.inject("plugins.row.config", () =>
          ctx.slots.register(
            { name: "plugins.row.config", key: "dsh-free-search#web-search-free" },
            Card,
          )
        );
        const disposeBundle = ctx.slots.inject("plugins.bundle.config", () =>
          ctx.slots.register(
            { name: "plugins.bundle.config", key: "dsh-free-search" },
            Card,
          )
        );
        return () => {
          disposeBundle?.();
          disposeRow?.();
        };
      };
      ctx.effect(
        () => ctx.configForms.whileServed([PLUGIN_NS], register),
        "free-search: config page",
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
