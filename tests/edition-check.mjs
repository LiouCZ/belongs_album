import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';

const runtime = process.env.PLAYWRIGHT_MODULE_DIR;
const { chromium } = createRequire(runtime ? path.join(runtime, 'package.json') : import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const home = new URL('../index.html?lang=zh', import.meta.url).href;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('belongs:intro-seen', '1'));
  await page.goto(home);
  const pieces = page.locator('#issueStrip button');
  if (await pieces.count() > 1) {
    await page.locator('[data-step="-1"]').click();
    assert.equal(await pieces.last().getAttribute('aria-pressed'), 'true');
    await page.locator('[data-step="1"]').click();
    assert.equal(await pieces.first().getAttribute('aria-pressed'), 'true');
  }
  await page.locator('#issueArticle').click();
  assert.ok(await page.locator('#articleDialog').isVisible());
  await page.locator('#closeArticle').click();
  await page.locator('#archiveJump').click();
  await page.locator('#archiveYears button').last().click();
  assert.equal(await page.locator('#yearFilter').inputValue(), await page.locator('#archiveYears button').last().textContent());
  await page.locator('#yearFilter').selectOption('all');
  assert.equal(await page.locator('#archiveYears button').first().getAttribute('aria-pressed'), 'true');

  // Replace only the in-memory data before the real site starts. Old posts may be appended later.
  await page.addInitScript(() => {
    let curated;
    Object.defineProperty(window, 'BELONGS_CURATED', {
      get: () => curated,
      set(data) {
        curated = data;
        if (location.hash === '#empty') { data.articles = []; return; }
        const item = data.items.find(entry => entry.title === '雏翼戒指' && entry.workId && entry.articleId);
        const article = data.articles.find(post => post.id === item.articleId);
        article.date = '2099年1月1日';
        article.works = article.works.filter(work => work.id === item.workId);
        article.theme = { text: '——新一期——' };
        data.articles.sort((a, b) => Number(b === article) - Number(a === article));
      },
    });
  });
  await page.reload();
  assert.equal(await page.locator('#issueTheme').textContent(), '新一期');
  assert.ok(await page.locator('.issue-turn').isHidden());
  assert.ok(await page.locator('#issueStrip').isHidden());
  await page.locator('#issueDetail').click();
  assert.ok((await page.locator('#detailCaption').innerText()).includes('材质'));
  await page.locator('#detailStory').click();
  await page.waitForSelector('#storySourceDialog[open]');
  assert.equal(await page.locator('#storySourceDialog h2').innerText(), '羽翼');
  await page.goto(`${home}#empty`);
  assert.ok(await page.locator('#latestIssue').isHidden());
  assert.ok(await page.locator('#gallery .card').count() > 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
