import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../i18n.js", import.meta.url), "utf8");
const day = 24 * 60 * 60 * 1000;
const settle = () => new Promise((resolve) => setImmediate(resolve));

function load({ search = "", saved, cached, browserLanguage = "zh-CN", blocked = false,
  lookup = async () => ({ ok: true, json: async () => ({ ip: "192.0.2.1", country: "US" }) }) } = {}) {
  const storage = new Map();
  if (saved !== undefined) storage.set("belongs:language", saved);
  if (cached !== undefined) storage.set("belongs:region-language", JSON.stringify(cached));
  const events = [];
  const timers = new Map();
  let startup;
  let requests = 0;
  let urlUpdates = 0;
  const select = { value: "", options: [{ textContent: "中文" }, { textContent: "English" }], addEventListener() {} };
  const current = { textContent: "中" };
  const document = {
    documentElement: {}, body: {},
    querySelector: (selector) => selector === "#languageSelect" ? select : selector === ".language-current" ? current : null,
    querySelectorAll: () => [],
    createElement: () => ({ dataset: {}, querySelector: () => select }),
    createTreeWalker: () => ({ nextNode: () => false }),
    addEventListener(type, handler) { if (type === "DOMContentLoaded") startup = handler; },
  };
  const location = new URL(`https://album.example/index.html${search}`);
  const window = { addEventListener() {}, dispatchEvent(event) { events.push(event.type); } };
  const context = vm.createContext({ window, document, location, URL, URLSearchParams, AbortController,
    navigator: { language: browserLanguage, languages: [browserLanguage] },
    Element: class {}, NodeFilter: { SHOW_TEXT: 4 }, MutationObserver: class { observe() {} },
    CustomEvent: class { constructor(type) { this.type = type; } }, queueMicrotask,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    history: { state: null, replaceState(_state, _title, url) { urlUpdates++; location.href = url; } },
    localStorage: {
      getItem(key) { if (blocked) throw new Error("Storage blocked"); return storage.get(key) ?? null; },
      setItem(key, value) { if (blocked) throw new Error("Storage blocked"); storage.set(key, value); },
    },
    setTimeout(callback) { const id = timers.size + 1; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, options) {
      requests++;
      assert.equal(url, "https://api.country.is/");
      assert.equal(options.credentials, "omit");
      assert.equal(options.referrerPolicy, "no-referrer");
      return lookup(url, options);
    },
  });
  vm.runInContext(source, context);
  startup();
  return { storage, document, select, current, events, timers, window, location,
    requests: () => requests, urlUpdates: () => urlUpdates,
    choose(value) { window.BelongsI18n.setLanguage(value); },
  };
}

for (const [country, language] of [["CN", "zh-CN"], ["US", "en"], ["JP", "en"]]) {
  const page = load({ browserLanguage: country === "CN" ? "en-US" : "zh-CN",
    lookup: async () => ({ ok: true, json: async () => ({ ip: "192.0.2.1", country }) }) });
  await settle();
  assert.equal(page.document.documentElement.lang, language, `${country}: region overrides browser fallback`);
  assert.equal(page.select.value, country === "CN" ? "zh" : "en");
  assert.equal(page.current.textContent, country === "CN" ? "中" : "EN");
  assert.equal(page.requests(), 1);
  assert.deepEqual(page.events, ["belongs:language-change"], "notify album content when automatic language changes");
  assert.equal(page.urlUpdates(), 0, "automatic choice must not change the address");
  assert.equal(page.storage.has("belongs:language"), false, "automatic choice must not become a manual preference");
  assert.deepEqual(Object.keys(JSON.parse(page.storage.get("belongs:region-language"))).sort(), ["at", "language"]);
  assert.equal(page.timers.size, 0);
}

for (const [options, language] of [[{ saved: "zh" }, "zh-CN"], [{ saved: "en" }, "en"],
  [{ saved: "en", search: "?lang=zh" }, "zh-CN"], [{ search: "?lang=en" }, "en"]]) {
  const page = load(options);
  await settle();
  assert.equal(page.document.documentElement.lang, language);
  assert.equal(page.requests(), 0, "explicit language needs no external lookup");
}

for (const language of ["zh", "en"]) {
  const page = load({ cached: { language, at: Date.now() - 1000 } });
  await settle();
  assert.equal(page.select.value, language);
  assert.equal(page.requests(), 0, "reuse fresh region cache between pages");
}
for (const cached of [{ language: "zh", at: Date.now() - day - 1000 }, { language: "fr", at: Date.now() },
  { language: "zh", at: Date.now() + day }, { language: "zh", at: "invalid" }]) {
  const page = load({ cached });
  await settle();
  assert.equal(page.select.value, "en");
  assert.equal(page.requests(), 1, "expired or invalid cache must be refreshed");
}

for (const lookup of [async () => { throw new Error("Offline"); }, async () => ({ ok: false }),
  async () => ({ ok: true, json: async () => ({ country: "" }) }),
  async () => ({ ok: true, json: async () => ({ country: "unknown" }) }),
  async () => ({ ok: true, json: async () => { throw new Error("Invalid JSON"); } })]) {
  for (const [browserLanguage, expected] of [["zh-CN", "zh-CN"], ["en-GB", "en"]]) {
    const page = load({ lookup, browserLanguage });
    await settle();
    assert.equal(page.document.documentElement.lang, expected, "lookup failure keeps browser-language fallback");
    assert.equal(page.storage.size, 0, "do not cache a failed lookup");
    assert.equal(page.timers.size, 0);
  }
}

let finish;
const race = load({ lookup: () => new Promise((resolve) => { finish = resolve; }) });
race.choose("zh");
finish({ ok: true, json: async () => ({ ip: "192.0.2.1", country: "US" }) });
await settle();
assert.equal(race.select.value, "zh", "late lookup cannot override manual choice");
assert.equal(race.storage.get("belongs:language"), "zh");
assert.equal(race.current.textContent, "中");

const timeout = load({ browserLanguage: "en-US", lookup: (_url, { signal }) => new Promise((_resolve, reject) => {
  signal.addEventListener("abort", () => reject(new Error("Timed out")));
}) });
for (const callback of timeout.timers.values()) callback();
await settle();
assert.equal(timeout.select.value, "en");
assert.equal(timeout.timers.size, 0);

const blocked = load({ blocked: true });
await settle();
assert.equal(blocked.select.value, "en");
blocked.choose("zh");
assert.equal(blocked.select.value, "zh", "blocked storage must not disable manual selection");
assert.equal(blocked.current.textContent, "中");
console.log("PASS IP regions, language priority, cache expiry, safe storage, fallback, timeout, and manual-choice race");
