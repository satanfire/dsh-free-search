import assert from "node:assert/strict";
import { CONFIG_FIELDS, DEFAULT_CONFIG, cleanConfig, normalizeConfig } from "../lib/config_defaults.js";

let checks = 0;
const check = (name, fn) => {
  fn();
  checks += 1;
  console.log(`  ok  ${name}`);
};

check("defaults are the seven documented free-only fields", () => {
  assert.deepEqual([...CONFIG_FIELDS].sort(), [
    "allowFakeIpCidrs",
    "bingMarket",
    "browserFetch",
    "browserPath",
    "fetchProxy",
    "provider",
    "searchProxy",
  ]);
  assert.equal(DEFAULT_CONFIG.provider, "");
  assert.equal(DEFAULT_CONFIG.bingMarket, "zh-CN");
  assert.equal(DEFAULT_CONFIG.browserFetch, true);
});

check("a legacy paid-channel config is reduced to useful free-only values", () => {
  const cleaned = cleanConfig({
    provider: "ddg",
    bingMarket: "zh-CN",
    browserFetch: true,
    browserPath: "",
    searchProxy: " http://127.0.0.1:7890 ",
    fetchProxy: "",
    allowedEngines: ["ddg", "exa", "tavily"],
    fallbackOrder: ["exa", "bing"],
    keylessFirst: false,
    exaApiKey: "secret-exa",
    tavilyApiKey: "secret-tavily",
    openaiApiKey: "secret-model",
    platforms: ["github", "x"],
    deepResearchSubagents: 4,
    searxngBearerToken: "secret-search",
    allowFakeIpCidrs: ["198.18.0.0/15", " 198.18.0.0/15 ", ""],
  });
  assert.deepEqual(cleaned, {
    provider: "ddg",
    searchProxy: "http://127.0.0.1:7890",
    allowFakeIpCidrs: ["198.18.0.0/15"],
  });
  assert.equal(JSON.stringify(cleaned).includes("secret"), false);
});

check("removed paid providers fall back to automatic free routing", () => {
  for (const provider of ["exa", "tavily", "parallel", "firecrawl", "perplexity", "openai", "gemini", "claude", "anysearch"]) {
    assert.equal(normalizeConfig({ provider }).provider, "", provider);
    assert.equal("provider" in cleanConfig({ provider }), false, provider);
  }
  assert.equal(normalizeConfig({ provider: "bing" }).provider, "bing");
});

check("boolean and proxy defaults stay compact", () => {
  assert.deepEqual(cleanConfig({}), {});
  assert.deepEqual(cleanConfig({
    provider: "",
    bingMarket: "zh-CN",
    browserFetch: true,
    browserPath: "  ",
    searchProxy: "",
    fetchProxy: "",
    allowFakeIpCidrs: [],
  }), {});
  assert.deepEqual(normalizeConfig({ browserFetch: false, browserPath: " /opt/moli ", fetchProxy: " http://proxy:8080 " }), {
    provider: "",
    bingMarket: "zh-CN",
    browserFetch: false,
    browserPath: "/opt/moli",
    searchProxy: "",
    fetchProxy: "http://proxy:8080",
    allowFakeIpCidrs: [],
  });
});

console.log(`OK: ${checks} config checks passed`);
