import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "package.json"))("playwright");
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const filename = path.join(root, pathname.endsWith("/") ? `${pathname}index.html` : pathname);
  if (!filename.startsWith(`${root}${path.sep}`)) { response.writeHead(403).end(); return; }
  try {
    const body = await readFile(filename);
    response.setHeader("Content-Type", filename.endsWith(".html") ? "text/html; charset=utf-8" : "image/jpeg");
    response.end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/wechat-templates/`;
let browser;
try {
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base);
    const links = await page.locator("a").evaluateAll((nodes) => nodes.map((node) => node.href));
    assert.equal(links.length, 4);
    for (const link of [base, ...links]) {
      assert.ok(link.startsWith(base), "navigation stays inside the standalone template directory");
      assert.equal((await page.goto(link)).status(), 200);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `no overflow at ${width}px`);
      const targets = await page.locator("a[href], img[src], script[src], link[href]").evaluateAll((nodes) => nodes.map((node) => node.src || node.href));
      assert.ok(targets.every((target) => target.startsWith(base)), "templates do not depend on album pages or assets");
      if (link === base) continue;
      await page.locator("#select-body").click();
      const selected = await page.evaluate(() => ({ selection: getSelection().toString(), body: document.querySelector("#wechat-article").innerText }));
      assert.equal(selected.selection.replace(/\s+/g, " ").trim(), selected.body.replace(/\s+/g, " ").trim(), "selection includes the complete article text");
      await page.locator("#copy-body").click();
      await page.waitForFunction(() => document.querySelector("#copy-status").textContent.startsWith("已复制"));
      assert.equal(await page.evaluate(async () => (await navigator.clipboard.readText()).trim() === document.querySelector("#wechat-article").innerText.trim()), true);
      const html = await page.evaluate(async () => {
        const items = await navigator.clipboard.read();
        return (await items[0].getType("text/html")).text();
      });
      assert.match(html, /background-color:\s*#f4f1ea/);
      assert.doesNotMatch(html, /id="copy-body"|<script|<aside/);
      assert.equal(await page.locator("img").evaluateAll(async (nodes) => {
        await Promise.all(nodes.map((node) => node.decode()));
        return nodes.every((node) => node.naturalWidth > 0);
      }), true, "all example images load");
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS standalone navigation, images, selection and rich-text copying at ${width}px`);
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
