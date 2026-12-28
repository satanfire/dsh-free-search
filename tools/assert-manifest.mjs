import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("..", import.meta.url);
const pkg = JSON.parse(fs.readFileSync(new URL("package.json", root), "utf8"));
const patch = fs.readFileSync(new URL("cordis.patch.yml", root), "utf8");
const server = fs.readFileSync(new URL("src/server/index.js", root), "utf8");
const client = fs.readFileSync(new URL("src/client/entry.js", root), "utf8");

let checks = 0;
const check = (name, fn) => {
  fn();
  checks += 1;
  console.log(`  ok  ${name}`);
};

function compareVersions(left, right) {
  const parse = (value) => {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(value);
    assert.ok(match, `invalid version: ${value}`);
    return { core: match.slice(1, 4).map(Number), pre: match[4]?.split(".") ?? [] };
  };
  const a = typeof left === "string" ? parse(left) : left;
  const b = typeof right === "string" ? parse(right) : right;
  for (let index = 0; index < 3; index += 1) {
    if (a.core[index] !== b.core[index]) return a.core[index] - b.core[index];
  }
  if (a.pre.length === 0) return b.pre.length === 0 ? 0 : 1;
  if (b.pre.length === 0) return -1;
  for (let index = 0; index < Math.max(a.pre.length, b.pre.length); index += 1) {
    const x = a.pre[index];
    const y = b.pre[index];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    if (/^\d+$/.test(x) && /^\d+$/.test(y)) return Number(x) - Number(y);
    if (/^\d+$/.test(x)) return -1;
    if (/^\d+$/.test(y)) return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

function satisfiesCaret(version, lower) {
  const target = /^\^?(\d+)\.(\d+)\.(\d+)/.exec(lower);
  if (!target) return false;
  const next = Number(target[1]) === 0
    ? `${Number(target[1])}.${Number(target[2]) + 1}.0-0`
    : `${Number(target[1]) + 1}.0.0-0`;
  return compareVersions(version, lower.replace(/^\^/, "")) >= 0 && compareVersions(version, next) < 0;
}

check("package targets the running DSH 0.4 line", () => {
  assert.equal(pkg.engines.dsh, "^0.4.0-rc.1");
  assert.equal(pkg.dsh.engines.dsh, "^0.4.0-rc.1");
  assert.equal(pkg.dsh.compatibility.dshReleases["0.4.0-rc.1"], "compatible");
  for (const version of ["0.4.0-rc.1", "0.4.0", "0.4.9"]) {
    assert.equal(satisfiesCaret(version, pkg.engines.dsh), true, version);
  }
  for (const version of ["0.3.9", "0.5.0", "1.0.0"]) {
    assert.equal(satisfiesCaret(version, pkg.engines.dsh), false, version);
  }
});

check("bundle patch only inserts the plugin row", () => {
  assert.equal((patch.match(/^\s+- id:/gm) ?? []).length, 1);
  assert.match(patch, /id:\s*web-search-free/);
  assert.match(patch, /name:\s*dsh-free-search/);
  assert.doesNotMatch(patch, /^\s+config:/m);
  assert.doesNotMatch(patch, /apiKey|ApiKey|token:/);
});

check("manifest carries no paid extensions or CLI entry points", () => {
  assert.equal(pkg.bin, undefined);
  assert.equal(pkg.exports["./client"], "./lib/client.js");
  assert.equal(pkg.exports["./locale/*.json"], "./locale/*.json");
  assert.ok(!Object.keys(pkg.peerDependencies).some((name) => /ui-commands|sidebar-right/.test(name)));
  assert.ok(Object.keys(pkg.peerDependencies).includes("@deepseek-ai/dsh-web"));
  assert.ok(Object.keys(pkg.peerDependencies).includes("@deepseek-ai/dsh-client-ui-settings"));
  assert.equal(fs.existsSync(new URL("packages", root)), false);
  assert.equal(fs.existsSync(new URL("bin", root)), false);
});

check("server config exposes only free-search settings", () => {
  const block = server.slice(server.indexOf("export const Config"), server.indexOf("const appliedContexts"));
  const fields = [...block.matchAll(/^\s{2}([A-Za-z0-9_]+):\s*z\./gm)].map((match) => match[1]);
  assert.deepEqual(fields.sort(), [
    "allowFakeIpCidrs",
    "bingMarket",
    "browserFetch",
    "browserPath",
    "fetchProxy",
    "provider",
    "searchProxy",
  ]);
  assert.doesNotMatch(block, /apiKey|ApiKey|token|secret/i);
});

check("client uses DSH configForms and no legacy bridge", () => {
  assert.match(client, /ctx\.configForms\.whileServed/);
  assert.match(client, /plugins\.row\.config/);
  assert.match(client, /plugins\.bundle\.config/);
  assert.doesNotMatch(client, /dsh-free-search-settings|fetch\(/);
});

check("only free engine modules remain", () => {
  const engines = fs.readdirSync(new URL("lib/engines", root)).sort();
  assert.deepEqual(engines, ["bing.js", "ddg-lite.js", "ddg.js", "shared.js"]);
  assert.equal(fs.existsSync(new URL("lib/search_provider.js", root)), true);
  assert.equal(fs.existsSync(new URL("lib/fetch_provider.js", root)), true);
});

console.log(`OK: ${checks} manifest checks passed`);
