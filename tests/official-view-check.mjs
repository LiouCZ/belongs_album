import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const playwrightRequire = process.env.PLAYWRIGHT_MODULE_DIR
  ? createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "package.json"))
  : require;
const { chromium } = playwrightRequire("playwright");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromePath = process.env.CHROME_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function openHome(browser, query = "", viewport = { width: 1280, height: 900 }) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(5000);
  await page.goto(`file://${path.join(root, "index.html")}${query}${query ? "&" : "?"}lang=zh`);
  await page.locator("#closeIntro").click();
  return page;
}

async function run() {
  const browser = await chromium.launch({ executablePath: chromePath });
  try {
    const home = await openHome(browser);
    assert.equal(await home.locator(".gallery .card").first().evaluate((card) =>
      getComputedStyle(card).borderRadius), "8px", "grid cards should have soft corners");
    assert.equal(await home.locator(".gallery .card").first().evaluate((card) =>
      getComputedStyle(card).borderTopColor), "rgb(201, 196, 184)", "keep the original card border palette");
    for (const control of ["#searchInput", "#categorySelect", "#pageSizeSelect", "#yearFilter"]) {
      assert.equal(await home.locator(control).evaluate((node) => getComputedStyle(node).backgroundColor),
        "rgb(244, 241, 234)", "official controls should match the album card background");
    }
    const yearSelect = home.getByRole("combobox", { name: "年份筛选" });
    assert.equal(await yearSelect.count(), 1, "year filter should be a dropdown");
    assert.equal(await yearSelect.inputValue(), "all");
    assert.deepEqual(await yearSelect.locator("option").evaluateAll((options) => options.map((option) => option.value)),
      ["all", "2021", "2022", "2023", "2024", "2025", "2026"]);
    assert.equal(await home.locator("#viewSwitch").isVisible(), true);
    assert.equal(await home.locator("#viewSwitch [data-view='grid']").getAttribute("aria-pressed"), "true");
    assert.equal(await home.locator(".gallery .card-list").count(), 0);
    const firstId = await home.locator(".gallery .card").first().getAttribute("data-id");

    await home.locator("#viewSwitch [data-view='list']").click();
    assert.equal(new URL(home.url()).searchParams.get("view"), "list");
    assert.equal(await home.locator("#viewSwitch [data-view='list']").getAttribute("aria-pressed"), "true");
    assert.equal(await home.locator(".gallery .card-list").count(), 10);
    assert.equal(await home.locator("#searchInput").evaluate((node) => getComputedStyle(node).backgroundColor),
      "rgb(244, 241, 234)", "directory controls should keep the same paper background");
    assert.equal(await home.locator(".gallery .card-list").first().evaluate((card) =>
      getComputedStyle(card).borderRadius), "0px", "directory rows should remain unframed");
    assert.equal(await home.locator(".gallery .card").first().getAttribute("data-id"), firstId);
    await home.locator(".gallery .card").first().click();
    assert.equal(await home.locator("#detailDialog").isVisible(), true);
    await home.locator("#closeDialog").click();

    await home.locator("#searchInput").fill("羽翼");
    const filteredCount = Number(await home.locator("#visibleCount").textContent());
    assert.ok(filteredCount > 0 && filteredCount < 729);
    assert.ok(await home.locator(".gallery .card-list").count() > 0);
    await home.reload();
    assert.equal(await home.locator("#introDialog").isVisible(), false);
    assert.equal(await home.locator(".gallery .card-list").count(), 10);

    await yearSelect.selectOption("2021");
    await home.locator("#pageSizeSelect").selectOption("25");
    assert.equal(await home.locator(".gallery .card-list").count(), 25);
    const pageOneId = await home.locator(".gallery .card").first().getAttribute("data-id");
    await home.locator("#nextPage").click();
    assert.notEqual(await home.locator(".gallery .card").first().getAttribute("data-id"), pageOneId);
    assert.equal(await yearSelect.inputValue(), "2021");

    await home.locator("#viewSwitch [data-view='grid']").click();
    assert.equal(new URL(home.url()).searchParams.has("view"), false);
    assert.equal(await home.locator(".gallery .card-list").count(), 0);
    assert.equal(await home.locator(".gallery .card").count(), 25);
    assert.equal(await yearSelect.inputValue(), "2021");
    assert.match(await home.locator("#pageInfo").textContent(), /第 2 \/ /);
    await home.goBack();
    assert.equal(await home.locator("#viewSwitch [data-view='list']").getAttribute("aria-pressed"), "true");
    assert.equal(await home.locator(".gallery .card-list").count(), 25);
    await home.close();

    const direct = await openHome(browser, "?q=%E7%BE%BD%E7%BF%BC&view=list");
    assert.equal(await direct.locator("#searchInput").inputValue(), "羽翼");
    assert.equal(await direct.locator(".gallery .card-list").count() > 0, true);
    await direct.locator("#viewSwitch [data-view='grid']").click();
    assert.equal(new URL(direct.url()).searchParams.get("q"), "羽翼");
    await direct.close();

    for (const width of [320, 390, 1440]) {
      const page = await openHome(browser, "?view=list", { width, height: 844 });
      const year = page.getByRole("combobox", { name: "年份筛选" });
      await page.locator("#nextPage").click();
      if (await page.evaluate(() => CSS.supports("appearance", "base-select"))) {
        await year.click();
        await year.locator('option[value="2026"]').click();
        assert.equal(await year.evaluate((select) => select.matches(":open")), false);
        assert.equal(await page.evaluate(() => document.activeElement.id), "yearFilter");
      } else {
        await year.selectOption("2026");
      }
      assert.equal(await year.inputValue(), "2026");
      assert.match(await page.locator("#pageInfo").textContent(), /第 1 \/ /);
      assert.equal(await page.evaluate(() => state.filtered.length > 0 && state.filtered.every((group) => group.years.includes("2026"))), true);
      await year.selectOption("all");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.equal(await page.locator(".gallery .card-list").count(), width <= 680 ? 5 : 10);
      if (width <= 390) {
        const firstImage = await page.locator(".gallery img").first().boundingBox();
        const album = await page.locator("#albumMain").boundingBox();
        assert.ok(firstImage.y - album.y < 420,
          "keep directory controls compact independently of the new brand introduction above the album");
      }
      await page.close();
    }

    const player = await browser.newPage();
    await player.goto(`file://${path.join(root, "player.html")}?lang=zh`);
    assert.equal(await player.locator("#viewSwitch").count(), 0);
    assert.equal(await player.locator(".gallery .card-list").count(), 0);
    await player.close();
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
