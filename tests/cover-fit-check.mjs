import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "package.json"));
const { chromium } = require("playwright");
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
try {
  const archive = await browser.newPage({ reducedMotion: "reduce" });
  await archive.addInitScript(() => localStorage.setItem("belongs:intro-seen", "1"));
  await archive.goto(`file://${path.join(root, "index.html")}?lang=zh`);
  await archive.locator("#pageSizeSelect").selectOption("20");
  const journey = archive.locator('#gallery .card').filter({ has: archive.getByRole('heading', { name: '启程', exact: true }) });
  for (const width of [1600, 1440, 768, 390]) {
    await archive.setViewportSize({ width, height: 900 });
    const layout = await journey.evaluate(card => {
      const frame = card.querySelector('.thumb');
      const img = frame.querySelector('img');
      const cells = [...card.parentElement.children];
      return {
        aligned: cells.every(node => Math.abs(node.querySelector('.thumb').offsetHeight - frame.offsetHeight) <= 1),
        ratio: frame.offsetWidth / frame.offsetHeight,
        fit: getComputedStyle(img).objectFit,
      };
    });
    if (width === 390) {
      assert.equal(layout.fit, 'contain');
      assert.ok(Math.abs(layout.ratio - 0.75) < 0.01);
    } else {
      assert.ok(layout.aligned && Math.abs(layout.ratio - 1.5) < 0.01, `aligned portrait and landscape covers at ${width}px`);
      assert.equal(layout.fit, 'cover');
    }
  }
  await archive.setViewportSize({ width: 1600, height: 900 });
  await journey.click();
  assert.ok(await archive.locator('#detailImage').evaluate(async img => {
    await img.decode();
    return img.naturalHeight > img.naturalWidth && getComputedStyle(img).objectFit === 'contain';
  }), 'the full portrait must remain available');
  await archive.close();
  for (const [width, view] of [[1440, "grid"], [1440, "list"], [390, "grid"], [390, "list"], [320, "grid"], [320, "list"]]) {
    for (const route of ["index.html", "index.html?release=invited", "index.html?release=custom", "index.html?release=display", "player.html"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const url = new URL(`file://${path.join(root, route.split("?")[0])}`);
      url.search = route.split("?")[1] || "";
      url.searchParams.set("view", view);
      url.searchParams.set("lang", "zh");
      await page.goto(url.href);
      if (await page.locator("#closeIntro").isVisible()) await page.locator("#closeIntro").click();
      const photos = page.locator(route === "player.html" ? "#gallery .thumb .player-photo:not(.player-backdrop)" : "#gallery .thumb img");
      assert.ok(await photos.count() > 0, `${route}: gallery must contain real covers`);
      for (const photo of await photos.all()) {
        await photo.scrollIntoViewIfNeeded();
        const fit = await photo.evaluate(async (image) => {
          const scans = image.matches('img') ? [image] : [...image.querySelectorAll('img')];
          await Promise.all(scans.map(scan => scan.decode()));
          const frame = image.closest(".thumb").getBoundingClientRect();
          const box = image.getBoundingClientRect();
          if (image.matches('.player-photo')) {
            return box.width > 0 && box.height > 0 && box.left >= frame.left - 1 && box.right <= frame.right + 1
              && box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1 && scans.length > 0 && scans.every(scan => {
                const source = scan.getBoundingClientRect();
                const part = scan.parentElement.getBoundingClientRect();
                return getComputedStyle(scan.parentElement).overflow === 'hidden' && source.left <= part.left + 1
                  && source.right >= part.right - 1 && source.top <= part.top + 1 && source.bottom >= part.bottom - 1
                  && Math.abs(source.width / source.height - scan.naturalWidth / scan.naturalHeight) < .02;
              });
          }
          if (image.closest('.official-album:not(.is-list-view)') && image.closest('.gallery').clientWidth >= 372) {
            if (image.src.endsWith('/2021-001-aca3e4ea91.jpg')) return getComputedStyle(image).objectPosition === '50% 100%';
            if (getComputedStyle(image).clipPath !== 'none') return box.width >= frame.width && box.height >= frame.height
              && getComputedStyle(image.closest('.thumb')).overflow === 'hidden';
          }
          return box.width > 0 && box.height > 0 && box.left >= frame.left - 1 && box.right <= frame.right + 1
            && box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1 && getComputedStyle(image).objectFit === "contain";
        });
        assert.equal(fit, true, `${route} ${width}px ${view}: ${await photo.getAttribute("alt")} cover must fit without clipping`);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.close();
      console.log(`PASS complete covers: ${route} ${width}px ${view}`);
    }
  }
} finally {
  await browser.close();
}
