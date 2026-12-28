// Free page fetch provider: direct HTTP(S), then an optional local headless browser.
// No paid extraction APIs and no API keys.
import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripLoneSurrogates } from "./safe_text.js";
import { createNetGuard } from "./net_guard.js";
import { describeFetchProxy, setConfiguredFetchProxy } from "./proxy.js";
import { createBrowserGuardProxy, browserGuardProxyArgs } from "./browser_guard.js";

const T1_MIN_CHARS = 300;
const TEXTUAL = /text\/|json|xml|javascript|application\/json/i;
const PDF_PATH = /\.pdf$/i;
const PDF_VIEWER_SHELL = /mhjfbmdgcfjbbpaeojofohoefgiehjai|chrome-extension:\/\/[^"']+\/index\.html|pdfjs|PDFViewer|application\/pdf/i;

export function isPdfTarget(url) {
  try {
    return PDF_PATH.test(new URL(String(url)).pathname);
  } catch {
    return PDF_PATH.test(String(url ?? "").split(/[?#]/)[0]);
  }
}

export function isPdfContentType(contentType) {
  return /pdf/i.test(String(contentType ?? ""));
}

export function looksLikePdfViewerShell(html) {
  return PDF_VIEWER_SHELL.test(String(html ?? "").slice(0, 4000));
}

export function slimHtml(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, "")
    .replace(/(src|href)\s*=\s*(["'])data:[^"']{512,}\2/gi, '$1=""');
}

export function isWeChatArticleUrl(url) {
  try {
    const host = new URL(String(url)).hostname.toLowerCase();
    return host === "mp.weixin.qq.com" || host.endsWith(".mp.weixin.qq.com");
  } catch {
    return false;
  }
}

export function looksLikeBrowserErrorPage(html) {
  const head = String(html ?? "").slice(0, 12000);
  if (/\bERR_(?:PROXY_CONNECTION_FAILED|TUNNEL_CONNECTION_FAILED)\b/.test(head)) return true;
  if ((/id=["']main-frame-error["']/i.test(head) || /class=["'][^"']*\bneterror\b/i.test(head)) && /\bERR_[A-Z_]+\b/.test(head)) {
    return true;
  }
  return false;
}

export function revealWeChatContent(html, url) {
  const source = String(html ?? "");
  if (source === "" || !isWeChatArticleUrl(url)) return source;
  return source.replace(
    /<([a-zA-Z][-\w:]*)\b[^>]*\bid\s*=\s*(["'])js_content\2[^>]*>/i,
    (tag) => tag
      .replace(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i, (match, doubleQuoted, singleQuoted) => {
        const quote = doubleQuoted !== undefined ? '"' : "'";
        const css = doubleQuoted !== undefined ? doubleQuoted : singleQuoted;
        const cleaned = css
          .split(";")
          .map((decl) => decl.trim())
          .filter((decl) => {
            if (decl === "") return false;
            const colon = decl.indexOf(":");
            if (colon < 0) return true;
            const name = decl.slice(0, colon).trim().toLowerCase();
            const value = decl
              .slice(colon + 1)
              .trim()
              .toLowerCase()
              .replace(/\s*!important\s*$/, "");
            if (name === "visibility" && /^(hidden|collapse)\b/.test(value)) return false;
            if (name === "opacity" && /^(?:0+(?:\.0+)?|\.0+)$/.test(value)) return false;
            if (name === "display" && value === "none") return false;
            return true;
          })
          .join("; ");
        return cleaned === "" ? "" : ` style=${quote}${cleaned}${quote}`;
      })
      .replace(/\shidden(?=[\s/>=])/i, "")
  );
}

function htmlToText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const BROWSER_CANDIDATES = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/opt/google/chrome/chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  "/usr/bin/microsoft-edge",
  "/usr/bin/microsoft-edge-stable",
];

let cachedBrowserKey;
let cachedBrowserPath;

function findSystemBrowser(customPath = "") {
  const custom = String(customPath ?? "").trim();
  if (cachedBrowserKey === custom && cachedBrowserPath !== undefined) return cachedBrowserPath;
  cachedBrowserKey = custom;
  cachedBrowserPath = null;
  if (custom) {
    try {
      if (existsSync(custom)) cachedBrowserPath = custom;
    } catch {}
    return cachedBrowserPath;
  }
  for (const candidate of BROWSER_CANDIDATES) {
    try {
      if (existsSync(candidate)) {
        cachedBrowserPath = candidate;
        break;
      }
    } catch {}
  }
  return cachedBrowserPath;
}

export function resetBrowserCache() {
  cachedBrowserKey = undefined;
  cachedBrowserPath = undefined;
}

export function detectBrowser(customPath = "") {
  return findSystemBrowser(customPath);
}

export const BROWSER_PROXY_MODES = ["system", "direct", "follow"];

export function browserProxyArgs(mode, proxy = "") {
  const picked = BROWSER_PROXY_MODES.includes(String(mode ?? "")) ? String(mode) : "system";
  const value = String(proxy ?? "").trim();
  if (picked === "direct") return ["--no-proxy-server"];
  if (picked === "follow") return value !== "" ? [`--proxy-server=${value}`] : ["--no-proxy-server"];
  return [];
}

export const BROWSER_BACKENDS = ["", "chromium", "moli"];

export function normalizeBrowserBackend(backend) {
  const raw = String(backend ?? "").trim().toLowerCase();
  if (raw === "auto") return "";
  return BROWSER_BACKENDS.includes(raw) ? raw : "";
}

export function resolveBrowserBackend(browserPath = "", backend = "") {
  const requested = normalizeBrowserBackend(backend);
  if (requested !== "") return requested;
  const base = String(browserPath ?? "").split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, "");
  return base === "moli" ? "moli" : "chromium";
}

export function moliBrowserArgs({ guardUrl, tmpDir, url, timeoutMs = 25000 }) {
  const innerTimeout = Math.max(1000, Math.floor(Number(timeoutMs) || 25000) - 5000);
  return [
    "fetch",
    "--dump", "html",
    "--wait", "idle",
    "--timeout-ms", String(innerTimeout),
    "--http-proxy", String(guardUrl),
    "--http-no-proxy", "",
    "--profile-dir", join(tmpDir, "profile"),
    url,
  ];
}

export async function browserDumpDom(browserPath, url, { timeoutMs = 25000, signal, proxyMode = "system", allowedCidrs = [], backend = "", spawnChild = spawn } = {}) {
  const useMoli = resolveBrowserBackend(browserPath, backend) === "moli";
  let guard = null;
  try {
    guard = await createBrowserGuardProxy({ allowedCidrs, proxyMode });
  } catch {
    return null;
  }
  if (signal?.aborted) {
    try { guard.close(); } catch {}
    return null;
  }
  return new Promise((resolve) => {
    let tmpDir;
    let child;
    const closeGuard = () => {
      try { guard?.close(); } catch {}
      guard = null;
    };
    try {
      tmpDir = mkdtempSync(join(tmpdir(), "dshfs-browser-"));
      const args = useMoli
        ? moliBrowserArgs({ guardUrl: guard.url, tmpDir, url, timeoutMs })
        : [
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--no-sandbox",
            "--disable-breakpad",
            "--disable-crashpad",
            "--disable-component-update",
            "--disable-sync",
            `--user-data-dir=${tmpDir}`,
            ...browserGuardProxyArgs(guard.url),
            "--dump-dom",
            "--virtual-time-budget=10000",
            url,
          ];
      const env = useMoli
        ? { ...process.env, TMPDIR: tmpDir, TMP: tmpDir, TEMP: tmpDir, NO_PROXY: "", no_proxy: "" }
        : process.env;
      child = spawnChild(browserPath, args, { stdio: ["ignore", "pipe", "pipe"], env, windowsHide: true, detached: process.platform !== "win32" });
    } catch {
      closeGuard();
      if (tmpDir) try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      resolve(null);
      return;
    }
    let out = "";
    let done = false;
    const killTree = () => {
      const fallback = () => { try { child.kill("SIGKILL"); } catch {} };
      if (process.platform !== "win32") {
        try { process.kill(-child.pid, "SIGKILL"); } catch { fallback(); }
        return;
      }
      try {
        const killer = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
        killer.on("error", fallback);
        killer.unref();
      } catch {
        fallback();
      }
    };
    let cleanupTimer = null;
    const onAbort = () => finish(false);
    const finish = (ok) => {
      if (done) return;
      done = true;
      if (cleanupTimer) clearTimeout(cleanupTimer);
      signal?.removeEventListener?.("abort", onAbort);
      killTree();
      closeGuard();
      if (tmpDir) {
        setTimeout(() => { try { rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} }, 500);
      }
      resolve(ok && out.length > 0 ? out : null);
    };
    child.stdout.on("data", (chunk) => {
      if (out.length < 5 * 1024 * 1024) out += chunk.toString("utf8");
    });
    child.stderr.on("data", () => {});
    child.on("error", () => finish(false));
    child.on("exit", (code) => {
      setTimeout(() => finish(code === 0 || out.length > 0), 200);
    });
    cleanupTimer = setTimeout(() => finish(false), timeoutMs);
    if (signal) {
      if (signal.aborted) finish(false);
      else signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

function parseCharset(contentType) {
  const match = /charset\s*=\s*"?([^";\s]+)"?/i.exec(String(contentType || ""));
  return match ? match[1].trim().toLowerCase() : "";
}

function sniffHtmlCharset(buffer) {
  const head = buffer.subarray(0, 2048).toString("latin1");
  let match = /<meta[^>]+charset\s*=\s*["']?\s*([\w.:-]+)/i.exec(head);
  if (match) return match[1].toLowerCase();
  match = /<meta[^>]+content\s*=\s*["'][^"']*charset\s*=\s*([\w.:-]+)/i.exec(head);
  return match ? match[1].toLowerCase() : "";
}

function decodeBody(buffer, contentType) {
  let label = parseCharset(contentType);
  if (!label && /html|xml/i.test(String(contentType || ""))) label = sniffHtmlCharset(buffer);
  if (!label) label = "utf-8";
  try {
    return new TextDecoder(label, { fatal: false }).decode(buffer);
  } catch {
    return buffer.toString("utf8");
  }
}

/** GET with redirects (up to 5), gzip/br/deflate support and a per-hop SSRF guard. */
export function httpsGetFollow(url, { headers = {}, timeoutMs = 20000, signal, lookup, agent = null, guard = null } = {}, transport = null) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let activeReq = null;
    let activeRes = null;
    let activeStream = null;
    const cleanup = () => {
      if (signal) signal.removeEventListener("abort", onAbort);
    };
    const settle = (ok, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (ok) resolve(value);
      else reject(value);
    };
    const destroyActive = () => {
      for (const target of [activeStream, activeRes, activeReq]) {
        try { target?.destroy?.(new Error("aborted")); } catch {}
      }
    };
    const onAbort = () => {
      destroyActive();
      settle(false, signal?.reason instanceof Error ? signal.reason : new Error("aborted"));
    };
    if (signal) {
      if (signal.aborted) {
        settle(false, new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    const hop = async (current, left) => {
      if (settled) return;
      let target;
      let hopAgent = null;
      let hopLookup = lookup;
      if (guard) {
        try {
          const routed = await guard.route(current);
          target = routed.target;
          hopAgent = routed.agent;
          hopLookup = routed.lookup;
        } catch (error) {
          settle(false, error);
          return;
        }
        if (settled) return;
      } else {
        try {
          target = new URL(current);
        } catch (error) {
          settle(false, error);
          return;
        }
        if (target.protocol !== "http:" && target.protocol !== "https:") {
          settle(false, new Error(`only http(s) URLs are supported (got "${target.protocol}")`));
          return;
        }
        hopAgent = typeof agent === "function" ? agent(target.toString()) : agent;
        if (hopAgent && hopLookup) {
          try {
            await new Promise((resolveLookup, rejectLookup) => hopLookup(target.hostname, { all: true }, (error) => (error ? rejectLookup(error) : resolveLookup(undefined))));
          } catch (error) {
            settle(false, error);
            return;
          }
          if (settled) return;
        }
      }
      const hopTransport = transport ?? (target.protocol === "http:" ? http : https);
      const req = hopTransport.request(
        {
          hostname: target.hostname,
          port: target.port || (target.protocol === "http:" ? 80 : 443),
          path: target.pathname + target.search,
          method: "GET",
          headers,
          timeout: timeoutMs,
          ...(target.protocol === "https:" ? { ALPNProtocols: ["http/1.1"] } : {}),
          ...(hopLookup && !hopAgent ? { lookup: hopLookup } : {}),
          ...(hopAgent ? { agent: hopAgent } : {}),
        },
        (res) => {
          activeRes = res;
          if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && left > 0) {
            res.resume();
            return void hop(new URL(res.headers.location, current).toString(), left - 1).catch((error) => settle(false, error));
          }
          const encoding = String(res.headers["content-encoding"] || "").toLowerCase();
          let stream = res;
          try {
            if (encoding.includes("br")) stream = res.pipe(zlib.createBrotliDecompress());
            else if (encoding.includes("gzip")) stream = res.pipe(zlib.createGunzip());
            else if (encoding.includes("deflate")) stream = res.pipe(zlib.createInflate());
          } catch {
            stream = res;
          }
          activeStream = stream;
          const chunks = [];
          const bodyGone = (reason) => {
            if (settled) return;
            try { stream.destroy?.(); } catch {}
            settle(false, reason instanceof Error ? reason : new Error(String(reason)));
          };
          res.on("aborted", () => bodyGone(new Error("connection aborted while reading the response body")));
          res.on("error", (error) => bodyGone(error));
          res.on("close", () => {
            if (!res.complete) bodyGone(new Error("connection closed before the response body completed"));
          });
          stream.on("data", (chunk) => chunks.push(chunk));
          stream.on("end", () =>
            settle(true, {
              url: current,
              status: res.statusCode,
              text: decodeBody(Buffer.concat(chunks), res.headers["content-type"] || ""),
              contentType: res.headers["content-type"] || "",
            })
          );
          stream.on("error", (error) => settle(false, error));
        }
      );
      activeReq = req;
      req.on("timeout", () => {
        req.destroy(new Error(`timeout after ${timeoutMs}ms`));
        settle(false, new Error(`timeout after ${timeoutMs}ms`));
      });
      req.on("error", (error) => settle(false, error));
      req.end();
    };

    try {
      void hop(url, 5).catch((error) => settle(false, error));
    } catch (error) {
      settle(false, error);
    }
  });
}

const BROWSERISH = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "Accept-Encoding": "gzip, deflate, br",
  "sec-ch-ua": '"Chromium";v="128", "Not;A=Brand";v="24", "Google Chrome";v="128"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Upgrade-Insecure-Requests": "1",
};

export function browserishHeaders(acceptLanguage = "en-US,en;q=0.9") {
  return { ...BROWSERISH, "Accept-Language": String(acceptLanguage ?? "").trim() || "en-US,en;q=0.9" };
}

export function createFetchProvider({
  getConfig = () => ({}),
  logger,
  acceptLanguage = () => "zh-CN,zh;q=0.9,en;q=0.8",
  directFetch = httpsGetFollow,
  browserDump = browserDumpDom,
  validateUrl = null,
} = {}) {
  const proxyAgents = new Map();
  return {
    id: "fs-quality-fetch",
    title: "Free fetch",
    description: {
      en: "Fetches public pages directly, with an optional local headless-browser fallback. No API key or paid service.",
      zh: "直接抓取公开网页，必要时使用本机无头浏览器渲染。无需 API Key 或付费服务。",
    },
    available() {
      return true;
    },
    async fetch(request, signal) {
      const cfg = typeof getConfig === "function" ? getConfig() ?? {} : {};
      const url = String(request?.url || "");
      setConfiguredFetchProxy(cfg.fetchProxy ?? "");
      const allowed = Array.isArray(cfg.allowFakeIpCidrs) ? cfg.allowFakeIpCidrs : [];
      const netGuard = createNetGuard({ allowedCidrs: allowed, cache: proxyAgents });
      if (typeof validateUrl === "function") await validateUrl(url, { allowedCidrs: allowed });
      else await netGuard.assertUrl(url);

      const errors = [];
      const proxyNote = describeFetchProxy(url);
      let shortHtml = null;
      let targetIsPdf = isPdfTarget(url);

      // Direct HTTP(S) fetch.
      try {
        const response = await directFetch(url, {
          headers: browserishHeaders(acceptLanguage()),
          signal,
          guard: netGuard,
        });
        if (isPdfContentType(response.contentType || "")) targetIsPdf = true;
        if (response.status < 400 && TEXTUAL.test(response.contentType) && response.text.length >= T1_MIN_CHARS) {
          const slim = revealWeChatContent(slimHtml(response.text), response.url || url);
          const result = {
            url: response.url || url,
            statusCode: response.status,
            body: { kind: "html", content: stripLoneSurrogates(slim) },
            truncated: false,
          };
          if (!/html/i.test(response.contentType) || htmlToText(slim).length >= T1_MIN_CHARS) return result;
          shortHtml = result;
        }
        if (response.status >= 400) errors.push(`direct HTTP ${response.status}`);
        else errors.push(`direct: ${response.contentType || "unknown type"} ${response.text.length}B`);
      } catch (error) {
        errors.push(`direct: ${error?.message ?? String(error)}`);
      }

      // Optional local browser fallback for JS-heavy or thin pages.
      const browserPathSetting = String(cfg.browserPath ?? "");
      const browserPath = findSystemBrowser(browserPathSetting);
      const browserEnabled = cfg.browserFetch !== false;
      if (targetIsPdf) {
        errors.push("browser: skipped (PDF parsing is not supported)");
      } else if (!browserEnabled) {
        errors.push("browser: disabled in settings");
      } else if (!browserPath) {
        errors.push(browserPathSetting.trim() ? "browser: configured path not found" : "browser: no system browser found");
      }
      if (!targetIsPdf && browserEnabled && browserPath) {
        try {
          const html = await browserDump(browserPath, url, {
            signal,
            proxyMode: "follow",
            allowedCidrs: allowed,
            backend: resolveBrowserBackend(browserPath, ""),
          });
          if (html && html.length >= T1_MIN_CHARS && !/403 Forbidden|\bcaptcha\b/i.test(html.slice(0, 3000)) && !looksLikeBrowserErrorPage(html)) {
            if (looksLikePdfViewerShell(html)) {
              errors.push(`browser: skipped (dump looks like a PDF viewer shell, ${html.length}B)`);
            } else {
              const slim = revealWeChatContent(slimHtml(html), url);
              return { url, statusCode: 200, body: { kind: "html", content: stripLoneSurrogates(slim) }, truncated: false };
            }
          } else {
            errors.push(html ? `browser: short or challenge page (${html.length}B)` : "browser: no output");
          }
        } catch (error) {
          errors.push(`browser: ${error?.message ?? String(error)}`);
        }
      }

      if (shortHtml) return shortHtml;
      logger?.warn?.(`fs-quality-fetch: could not fetch ${url} (proxy: ${proxyNote}): ${errors.join("; ")}`);
      throw new Error(`fs-quality-fetch: could not fetch ${url} (proxy: ${proxyNote}; ${errors.join("; ")})`);
    },
  };
}
