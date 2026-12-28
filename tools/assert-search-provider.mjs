import assert from "node:assert/strict";
import { createSearchProvider, DEFAULT_SEARCH_ORDER, FREE_ENGINE_IDS } from "../lib/search_provider.js";
import { isFreeEngine } from "../lib/engine_meta.js";

let checks = 0;
const check = async (name, fn) => {
  await fn();
  checks += 1;
  console.log(`  ok  ${name}`);
};

const paid = ["exa", "tavily", "firecrawl", "parallel", "zhipu", "perplexity", "serpbase", "serper", "serply", "google", "deepseek-official", "deepseek-tools", "doubao", "zhihu_global", "zhihu_site", "you", "anysearch", "keenable", "metaso", "yandex", "yuanbao"];

await check("catalog contains only keyless free engines", () => {
  for (const id of paid) assert.equal(isFreeEngine(id), false, `${id} must be removed`);
  for (const id of DEFAULT_SEARCH_ORDER) assert.equal(FREE_ENGINE_IDS.includes(id), true, `${id} is missing`);
  assert.deepEqual(FREE_ENGINE_IDS, ["bing", "ddg", "baidu-html"]);
  assert.deepEqual(DEFAULT_SEARCH_ORDER, ["bing", "baidu-html", "ddg"]);
  for (const id of ["so360", "so360-baike", "so360-news", "sogou", "wechat", "toutiao", "ddg-lite"]) {
    assert.equal(FREE_ENGINE_IDS.includes(id), false, `${id} must be removed from the picker`);
  }
  assert.equal(FREE_ENGINE_IDS.includes("so360-image"), false, "image search was removed");
});

await check("preferred engine runs first and falls back on failure", async () => {
  const calls = [];
  const runners = Object.fromEntries(FREE_ENGINE_IDS.map((id) => [id, async () => {
    calls.push(id);
    if (id === "ddg") throw new Error("blocked");
    if (id === "bing") return { sources: [{ url: "https://example.com/a", title: "A" }, { url: "https://example.com/b", title: "B" }], truncated: false };
    return { sources: [{ url: "https://example.com/other" }], truncated: false };
  }]));
  const provider = createSearchProvider({ getConfig: () => ({ provider: "ddg" }), runners });
  const result = await provider.search({ query: " test ", maxResults: 1 });
  assert.deepEqual(calls, ["ddg", "bing"]);
  assert.equal(result.sources.length, 1);
  assert.equal(result.truncated, true);
  assert.equal(result.sources[0].url, "https://example.com/a");
});

await check("failed and empty engines are cooled down", async () => {
  let calls = [];
  let time = 1_000;
  const runners = Object.fromEntries(FREE_ENGINE_IDS.map((id) => [id, async () => {
    calls.push(id);
    if (id === "bing") return { sources: [] };
    if (id === "baidu-html") throw new Error("temporary");
    return { sources: [{ url: "https://example.com/free", title: "Free" }] };
  }]));
  const provider = createSearchProvider({ getConfig: () => ({}), runners, now: () => time, cooldownMs: 50 });
  const first = await provider.search({ query: "free" });
  assert.deepEqual(calls, ["bing", "baidu-html", "ddg"]);
  assert.equal(first.sources[0].url, "https://example.com/free");
  calls = [];
  const second = await provider.search({ query: "free" });
  assert.deepEqual(calls, ["ddg"]);
  assert.equal(second.sources[0].url, "https://example.com/free");
  calls = [];
  time += 100;
  await provider.search({ query: "free" });
  assert.deepEqual(calls, ["bing", "baidu-html", "ddg"]);
});

await check("stops after three failures with one useful error", async () => {
  const calls = [];
  const runners = Object.fromEntries(FREE_ENGINE_IDS.map((id) => [id, async () => {
    calls.push(id);
    throw new Error(`${id} down`);
  }]));
  const provider = createSearchProvider({ getConfig: () => ({}), runners });
  await assert.rejects(provider.search({ query: "free" }), /all attempted free search engines failed/);
  assert.deepEqual(calls, DEFAULT_SEARCH_ORDER.slice(0, 3));
});

await check("empty queries and cancellation are rejected", async () => {
  const provider = createSearchProvider({ getConfig: () => ({}), runners: {} });
  await assert.rejects(provider.search({ query: "   " }), /query is required/);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(provider.search({ query: "free" }, controller.signal), /search aborted/);
});

console.log(`OK: ${checks} search provider checks passed`);
