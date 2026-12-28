import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

let checks = 0;
const check = (name, fn) => {
  fn();
  checks += 1;
  console.log(`  ok  ${name}`);
};

const bundle = fs.readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
const styleNode = { dataset: {}, textContent: "" };
globalThis.document = {
  documentElement: { lang: "zh-CN" },
  querySelector: () => styleNode,
  createElement: () => styleNode,
  head: { appendChild() {} },
};
if (typeof globalThis.navigator === "undefined") {
  Object.defineProperty(globalThis, "navigator", { value: { language: "zh-CN" }, configurable: true });
}

let loadedModule = null;
globalThis.window = {
  __ModuleLoader__: {
    load(definition) {
      loadedModule = definition;
    },
  },
};

vm.runInThisContext(bundle, { filename: "lib/client.js" });

const registered = [];
const disposers = [];
const events = [];
const ctx = {
  slots: {
    inject(name, register) {
      const dispose = register();
      events.push(`inject:${name}`);
      return dispose;
    },
    register(options, component) {
      registered.push({ ...options, component });
      events.push(`register:${options.name}`);
      return () => {
        events.push(`dispose:${options.name}`);
      };
    },
  },
  configForms: {
    get(id) {
      assert.ok(id === "web-search-free" || id === "web");
      return {
        getSnapshot: () => id === "web"
          ? { status: "ready", value: { searchProvider: "ddg", fetchProvider: "fs-quality-fetch" } }
          : { status: "loading" },
        subscribe: () => () => {},
      };
    },
    whileServed(namespaces, register) {
      assert.deepEqual([...namespaces], ["web-search-free"]);
      const dispose = register(new Set(["web-search-free"]));
      return dispose;
    },
  },
  effect(fn) {
    const dispose = fn();
    if (typeof dispose === "function") disposers.push(dispose);
  },
};

const react = {
  useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  useState: (value) => [value, () => {}],
  useEffect: () => {},
  useMemo: (fn) => fn(),
};
const jsx = (type, props) => ({ type, props });
const jsxRuntime = {
  jsx: (type, props) => jsx(type, props),
  jsxs: (type, props) => jsx(type, props),
  Fragment: "Fragment",
};

const plugin = loadedModule.factory((id) => {
  if (id === "react") return react;
  if (id === "react/jsx-runtime") return jsxRuntime;
  if (id === "react-dom") return {};
  throw new Error(`unexpected client require: ${id}`);
});

check("client module exposes apply and service injection", () => {
  assert.equal(typeof plugin.apply, "function");
  assert.deepEqual([...plugin.inject], ["slots", "configForms"]);
});

check("client apply registers both DSH config slots", () => {
  plugin.apply(ctx);
  const names = registered.map((entry) => entry.name).sort();
  assert.deepEqual(names, ["plugins.bundle.config", "plugins.row.config"]);
  const row = registered.find((entry) => entry.name === "plugins.row.config");
  const bundleSlot = registered.find((entry) => entry.name === "plugins.bundle.config");
  assert.equal(row.key, "dsh-free-search#web-search-free");
  assert.equal(bundleSlot.key, "dsh-free-search");
  assert.equal(typeof row.component, "function");
  assert.equal(typeof bundleSlot.component, "function");
});

check("summary view renders the compact description", () => {
  const row = registered.find((entry) => entry.name === "plugins.row.config");
  const element = row.component({ view: "summary" });
  assert.equal(element.type, "span");
  assert.match(element.props.children, /免费搜索/);
});

check("disposing the plugin removes its registrations", () => {
  for (const dispose of disposers) dispose();
  assert.equal(events.some((event) => event.startsWith("dispose:")), true);
});

console.log(`OK: ${checks} client checks passed`);
