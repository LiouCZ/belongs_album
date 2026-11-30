(() => {
  const storageKey = "belongs:language";
  const regionCacheKey = "belongs:region-language";
  const regionCacheAge = 24 * 60 * 60 * 1000;
  const flags = {
    zh: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" aria-hidden="true" focusable="false"><path fill="#de2910" d="M0 0h30v20H0z"/><g fill="#ffde00"><path d="m5 2 1.76 5.43-4.61-3.36h5.7L3.24 7.43Z"/><path id="flag-star" d="m0-1 .59 1.81L-.95-.31h1.9L-.59.81Z" transform="translate(10 2) rotate(23)"/><path d="m0-1 .59 1.81L-.95-.31h1.9L-.59.81Z" transform="translate(12 4) rotate(46)"/><path d="m0-1 .59 1.81L-.95-.31h1.9L-.59.81Z" transform="translate(12 7) rotate(70)"/><path d="m0-1 .59 1.81L-.95-.31h1.9L-.59.81Z" transform="translate(10 9) rotate(20)"/></g></svg>',
    en: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 30" aria-hidden="true" focusable="false"><path fill="#012169" d="M0 0h60v30H0z"/><path stroke="#fff" stroke-width="6" d="m0 0 60 30M60 0 0 30"/><path fill="#c8102e" d="m0 0 30 15h-4L0 2zm60 0L30 15v-2L56 0zM0 30l30-15v2L4 30zm60 0L30 15h4l26 13z"/><path stroke="#fff" stroke-width="10" d="M30 0v30M0 15h60"/><path stroke="#c8102e" stroke-width="6" d="M30 0v30M0 15h60"/></svg>',
  };
  const supported = (value) => value === "en" ? "en" : value === "zh" || value === "zh-CN" ? "zh" : null;
  let stored;
  let cached;
  try {
    stored = localStorage.getItem(storageKey);
    cached = JSON.parse(localStorage.getItem(regionCacheKey) || "null");
  } catch { /* Static files may restrict storage, or contain an invalid cache. */ }
  const preference = supported(new URLSearchParams(location.search).get("lang")) || supported(stored);
  const cacheAge = Date.now() - cached?.at;
  const cachedLanguage = Number.isFinite(cached?.at) && cacheAge >= 0 && cacheAge < regionCacheAge ? supported(cached?.language) : null;
  const browserLanguage = navigator.languages?.[0] || navigator.language || "zh";
  let language = preference || cachedLanguage || (browserLanguage.toLowerCase().startsWith("zh") ? "zh" : "en");
  let languageChosen = Boolean(preference);
  const originals = new WeakMap();
  const originalAttributes = new WeakMap();
  const normalize = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
  const skip = "script, style, textarea, input, svg, [contenteditable], [data-i18n-skip], [data-i18n-content]";
  const routes = new Set(["index.html", "player.html", "brand-story.html", "vip.html", "custom-rules.html"]);

  function t(source, variables = {}) {
    const raw = String(source ?? "");
    const translation = language === "en" ? window.BELONGS_EN?.text?.[normalize(raw)] : undefined;
    return (translation ?? raw).replace(/\{(\w+)\}/g, (match, key) => String(variables[key] ?? match));
  }

  function content(kind, id, field, fallback) {
    const entry = window.BELONGS_EN?.[kind]?.[id]?.[field];
    return language === "en" && entry?.source === fallback && typeof entry.en === "string" ? entry.en : fallback;
  }

  function date(value) {
    if (language !== "en") return value;
    const match = String(value || "").match(/^(\d{4})(?:年\s*|-)(\d{1,2})(?:月\s*|-)(\d{1,2})日?$/);
    if (!match) return String(value || "").replace(/\s*年$/, "");
    const [, year, month, day] = match;
    return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" })
      .format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
  }

  function translateNode(node) {
    if (!node.parentElement || node.parentElement.closest(skip)) return;
    const current = node.textContent;
    const previous = originals.get(node);
    const source = previous && current === previous.last ? previous.source : current;
    const copy = t(source);
    const last = copy === source ? source : `${source.match(/^\s*/)[0]}${copy}${source.match(/\s*$/)[0]}`;
    if (current !== last) node.textContent = last;
    originals.set(node, { source, last });
  }

  function translateAttributes(node) {
    if (node.closest("[data-i18n-skip], [data-i18n-content]")) return;
    const saved = originalAttributes.get(node) || {};
    for (const name of ["title", "aria-label", "placeholder", "alt"]) {
      if (!node.hasAttribute(name)) continue;
      const current = node.getAttribute(name);
      const source = saved[name]?.last === current ? saved[name].source : current;
      const last = t(source);
      if (current !== last) node.setAttribute(name, last);
      saved[name] = { source, last };
    }
    originalAttributes.set(node, saved);
  }

  function updateLinks() {
    const explicit = new URLSearchParams(location.search).has("lang");
    for (const link of document.querySelectorAll("a[href]")) {
      const raw = link.getAttribute("href");
      if (!raw || raw.startsWith("#")) continue;
      const url = new URL(raw, location.href);
      if (!routes.has(url.pathname.split("/").pop()) || new URL(".", url).href !== new URL(".", location.href).href) continue;
      if (language === "en" || explicit) url.searchParams.set("lang", language);
      else url.searchParams.delete("lang");
      const target = /^[a-z]+:/i.test(raw) ? url.href : `${url.pathname.split("/").pop()}${url.search}${url.hash}`;
      if (raw !== target) link.setAttribute("href", target);
    }
  }

  function apply(root = document) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) translateNode(walker.currentNode);
    if (root instanceof Element) translateAttributes(root);
    for (const node of root.querySelectorAll("[title], [aria-label], [placeholder], [alt]")) translateAttributes(node);
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
    const select = document.querySelector("#languageSelect");
    if (select) select.value = language;
    const current = document.querySelector(".language-current");
    const label = language === "en" ? "EN" : "中";
    if (current && current.textContent !== label) current.textContent = label;
    const icon = document.querySelector(".language-icon");
    if (icon && icon.dataset.language !== language) {
      icon.innerHTML = flags[language];
      icon.dataset.language = language;
    }
    updateLinks();
  }

  function setLanguage(value, updateUrl = true, remember = true) {
    const next = supported(value);
    if (!next) return;
    const changed = next !== language;
    language = next;
    if (remember) {
      languageChosen = true;
      try { localStorage.setItem(storageKey, language); } catch { /* URL links also preserve the selection. */ }
    }
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set("lang", language);
      history.replaceState(history.state, "", url);
    }
    apply();
    if (changed) window.dispatchEvent(new CustomEvent("belongs:language-change", { detail: { language } }));
    apply();
  }

  async function detectRegionLanguage() {
    if (languageChosen || cachedLanguage) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    try {
      const response = await fetch("https://api.country.is/", {
        signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
      });
      if (!response.ok) return;
      const { country } = await response.json();
      if (!/^[A-Z]{2}$/.test(country) || languageChosen) return;
      const detected = country === "CN" ? "zh" : "en";
      try { localStorage.setItem(regionCacheKey, JSON.stringify({ language: detected, at: Date.now() })); }
      catch { /* Region detection also works without persistent storage. */ }
      setLanguage(detected, false, false);
    } catch { /* Keep the browser-language fallback when the lookup is unavailable. */ }
    finally { clearTimeout(timeout); }
  }

  function mountSelector() {
    const control = document.createElement("label");
    control.className = "language-control";
    control.dataset.html2canvasIgnore = "true";
    control.dataset.i18nSkip = "true";
    control.title = "切换语言 / Change language";
    control.innerHTML = '<span class="language-display" aria-hidden="true"><span class="language-icon"></span><span class="language-current">中</span></span><select id="languageSelect" aria-label="Language / 语言"><option value="zh">中文</option><option value="en">English</option></select>';
    const select = control.querySelector("select");
    const brand = document.querySelector(".album-header .brand");
    const hero = document.querySelector(".vip-hero");
    if (brand) {
      const title = brand.querySelector("h1");
      const heading = document.createElement("div");
      heading.className = "brand-heading";
      title.before(heading);
      heading.append(title, control);
    } else if (hero) {
      const actions = document.createElement("div");
      actions.className = "vip-header-actions";
      for (const link of hero.querySelectorAll(".back-link, .rules-link")) actions.append(link);
      actions.append(control);
      hero.prepend(actions);
    }
    select.addEventListener("change", (event) => setLanguage(event.target.value));
  }

  window.BelongsI18n = Object.freeze({ t, content, date, apply, setLanguage, english: () => language === "en" });
  document.documentElement.lang = language === "en" ? "en" : "zh-CN";
  window.addEventListener("popstate", () => setLanguage(supported(new URLSearchParams(location.search).get("lang")) || "zh", false));
  document.addEventListener("DOMContentLoaded", () => {
    mountSelector();
    apply();
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => { scheduled = false; apply(); });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ["title", "aria-label", "placeholder", "alt", "href"] });
    void detectRegionLanguage();
  }, { once: true });
})();
