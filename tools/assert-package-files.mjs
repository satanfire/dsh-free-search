import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("..", import.meta.url);
const pkg = JSON.parse(fs.readFileSync(new URL("package.json", root), "utf8"));
const client = fs.readFileSync(new URL("lib/client.js", root), "utf8");
const server = fs.readFileSync(new URL("lib/index.js", root), "utf8");

let checks = 0;
const check = (name, fn) => {
  fn();
  checks += 1;
  console.log(`  ok  ${name}`);
};

check("runtime artifacts and metadata exist", () => {
  for (const file of ["lib/index.js", "lib/client.js", "cordis.patch.yml", "LICENSE", "locale/en.json", "locale/zh.json"]) {
    assert.equal(fs.existsSync(new URL(file, root)), true, `${file} is missing`);
  }
  const zh = JSON.parse(fs.readFileSync(new URL("locale/zh.json", root), "utf8"));
  const en = JSON.parse(fs.readFileSync(new URL("locale/en.json", root), "utf8"));
  assert.equal(zh.meta.title, "免费搜索");
  assert.equal(en.meta.title, "Free Search");
});

check("package files include runtime, locales, patch and license", () => {
  for (const entry of ["lib/", "locale/", "cordis.patch.yml", "LICENSE"]) {
    assert.equal(pkg.files.includes(entry), true, `${entry} is not packed`);
  }
});

check("built host registers only the two free providers", () => {
  assert.match(server, /registerSearchProvider/);
  assert.match(server, /registerFetchProvider/);
  assert.doesNotMatch(server, /registerTool|registerResearchTool|registerDomainSearchTool|deep_research|image_search/);
  assert.doesNotMatch(server, /EXA_API_KEY|TAVILY_API_KEY|FIRECRAWL_API_KEY|OPENAI_API_KEY/);
});

check("built client uses configForms and has no old settings bridge", () => {
  assert.match(client, /configForms/);
  assert.match(client, /plugins\.row\.config/);
  assert.doesNotMatch(client, /dsh-free-search-settings/);
  assert.doesNotMatch(client, /image_search|deep_research/);
});

check("removed paid and auxiliary artifacts are absent", () => {
  for (const file of ["bin/mcp.js", "packages/openai-engine/package.json", "lib/engines/exa.js", "lib/engines/tavily.js", "lib/mcp_server.js", "lib/image_search.js", "lib/deep_research.js"]) {
    assert.equal(fs.existsSync(new URL(file, root)), false, `${file} should be removed`);
  }
});

console.log(`OK: ${checks} package file checks passed`);
