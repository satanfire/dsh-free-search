import assert from "node:assert/strict";
import {
  createFetchProvider,
  isPdfTarget,
  looksLikePdfViewerShell,
  revealWeChatContent,
  slimHtml,
} from "../lib/fetch_provider.js";
import { getConfiguredFetchProxy, setConfiguredFetchProxy } from "../lib/proxy.js";

let checks = 0;
const check = async (name, fn) => {
  await fn();
  checks += 1;
  console.log(`  ok  ${name}`);
};

const longHtml = `<html><head><title>Doc</title><style>.x{color:red}</style></head><body><script>alert(1)</script><article>${"Useful article text. ".repeat(30)}</article></body></html>`;

await check("HTML slimming removes scripts and styles", () => {
  const slim = slimHtml(longHtml);
  assert.equal(slim.includes("<script"), false);
  assert.equal(slim.includes("<style"), false);
  assert.match(slim, /Useful article text/);
});

await check("WeChat hidden content and PDF helpers work", () => {
  const html = '<div id="js_content" style="visibility: hidden; opacity: 0; color: red" hidden>article</div>';
  const revealed = revealWeChatContent(html, "https://mp.weixin.qq.com/s/test");
  assert.doesNotMatch(revealed, /visibility/);
  assert.doesNotMatch(revealed, /opacity/);
  assert.match(revealed, /color: red/);
  assert.match(revealed, /^<div id="js_content"[^>]*>article<\/div>$/);
  assert.equal(isPdfTarget("https://example.com/a.pdf?x=1"), true);
  assert.equal(isPdfTarget("https://example.com/a.html"), false);
  assert.equal(looksLikePdfViewerShell("<html>pdfjs viewer</html>"), true);
});

await check("direct fetch returns cleaned HTML without calling the browser", async () => {
  let browserCalls = 0;
  const provider = createFetchProvider({
    getConfig: () => ({ browserFetch: true }),
    directFetch: async () => ({ url: "https://example.com/final", status: 200, contentType: "text/html; charset=utf-8", text: longHtml }),
    browserDump: async () => {
      browserCalls += 1;
      return longHtml;
    },
  });
  const result = await provider.fetch({ url: "https://example.com/start" });
  assert.equal(result.url, "https://example.com/final");
  assert.equal(result.statusCode, 200);
  assert.equal(result.body.kind, "html");
  assert.equal(result.body.content.includes("<script"), false);
  assert.equal(browserCalls, 0);
});

await check("short direct pages use the local browser fallback", async () => {
  let browserCalls = 0;
  const provider = createFetchProvider({
    getConfig: () => ({ browserFetch: true }),
    directFetch: async () => ({ url: "https://example.com/start", status: 200, contentType: "text/html", text: "<html><body>tiny</body></html>" }),
    browserDump: async () => {
      browserCalls += 1;
      return longHtml;
    },
  });
  const result = await provider.fetch({ url: "https://example.com/start" });
  assert.equal(browserCalls, 1);
  assert.equal(result.statusCode, 200);
  assert.equal(result.body.kind, "html");
  assert.equal(result.body.content.includes("alert(1)"), false);
});

await check("private URLs are blocked before any fetch", async () => {
  let called = 0;
  const provider = createFetchProvider({
    getConfig: () => ({}),
    directFetch: async () => {
      called += 1;
      return { url: "", status: 200, contentType: "text/html", text: longHtml };
    },
  });
  await assert.rejects(provider.fetch({ url: "http://127.0.0.1/private" }), /SSRF blocked/);
  assert.equal(called, 0);
});

await check("browser can be disabled and fetch proxy config is honored", async () => {
  const provider = createFetchProvider({
    getConfig: () => ({ browserFetch: false, fetchProxy: "http://127.0.0.1:7890" }),
    directFetch: async () => {
      throw new Error("connection reset");
    },
    browserDump: async () => longHtml,
  });
  await assert.rejects(provider.fetch({ url: "https://example.com/start" }), /browser: disabled in settings/);
  assert.equal(getConfiguredFetchProxy(), "http://127.0.0.1:7890");
  setConfiguredFetchProxy("");
});

await check("PDF targets fail clearly without paid parsers", async () => {
  let browserCalls = 0;
  const provider = createFetchProvider({
    getConfig: () => ({ browserFetch: true }),
    directFetch: async () => ({ url: "https://example.com/a.pdf", status: 200, contentType: "application/pdf", text: "%PDF-1.7" }),
    browserDump: async () => {
      browserCalls += 1;
      return longHtml;
    },
  });
  await assert.rejects(provider.fetch({ url: "https://example.com/a.pdf" }), /PDF parsing is not supported/);
  assert.equal(browserCalls, 0);
});

console.log(`OK: ${checks} fetch provider checks passed`);
