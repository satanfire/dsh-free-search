// Single source of the plugin version, read from the packaged manifest.
import fs from "node:fs";

export const PACKAGE_VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version ?? "?";
  } catch {
    return "?";
  }
})();
