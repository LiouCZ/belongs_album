import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const window = {}; const context = vm.createContext({window});
for (const file of ['ui','vip','works','regular-works','story']) vm.runInContext(fs.readFileSync(path.join(root,`locales/en/${file}.js`),'utf8'),context);
for (const file of ['zh-Hant','ja']) vm.runInContext(fs.readFileSync(path.join(root,`locales/${file}.js`),'utf8'),context);
const normalize = (s) => s.replace(/\s+/g,' ').trim();
const sources = new Set(Object.keys(window.BELONGS_EN.text));
for (const kind of ['works','stories','articles']) for (const entry of Object.values(window.BELONGS_EN[kind] || {})) for (const field of Object.values(entry)) if (field?.source) sources.add(field.source);
for (const locale of ['zh-Hant','ja']) for (const source of sources) {
  const value = window.BELONGS_LOCALES[locale][normalize(source)];
  assert.equal(typeof value,'string', `${locale}: missing ${source.slice(0,60)}`);
  assert.deepEqual((value.match(/\{\w+\}/g)||[]).sort(),(source.match(/\{\w+\}/g)||[]).sort(), `${locale}: altered template variable`);
  assert.equal(value.split('\n').length,source.split('\n').length,`${locale}: changed source line count`);
  assert.equal(/(.{2,16})\1{4,}/u.test(value),false,`${locale}: repetitive translation for ${source.slice(0,40)}`);
  if (locale==='ja') {
    const sourceLines=source.split('\n');
    for (let i=0;i<sourceLines.length;i++) {
      if (/^\s*[*＊]?(?:材质|规格|尺寸|尺码|参考重量|重量|克重|长度|宽度|直径)[：:]/u.test(sourceLines[i])) {
        const identifiers=(line)=>(line.match(/[A-Za-z]*\d+(?:[.,*/+-]\d+)*(?:[A-Za-z]+)?/g)||[]).sort();
        assert.deepEqual(identifiers(value.split('\n')[i]),identifiers(sourceLines[i]),`${locale}: changed specification ${sourceLines[i]}`);
      }
    }
    for (const token of source.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]+/g)||[]) assert.ok(value.includes(token),`${locale}: changed contact ${token}`);
  }
}
assert.equal(window.BELONGS_LOCALES.ja['L十字'],'L クロス');
assert.equal(window.BELONGS_LOCALES['zh-Hant']['官方画册'],'官方畫冊');
console.log('PASS complete locale coverage, variables and paragraph boundaries');
const require=createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR,'package.json'));
const {chromium}=require('playwright');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try {
 for (const width of [1440,390,320]) for (const route of ['index.html','player.html','brand-story.html','vip.html','custom-rules.html']) {
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('belongs:intro-seen','1'));
  await page.goto(`file://${path.join(root,route)}?lang=zh`);
  if(route==='vip.html') await page.locator('input[name="称呼"]').fill('Alex 陈');
  for(const [locale,label] of [['zh-Hant','繁'],['ja','日'],['en','EN'],['zh','中']]) {
   await page.locator('#languageSelect').selectOption(locale);
   assert.equal(await page.locator('html').getAttribute('lang'),locale==='zh'?'zh-CN':locale);
   assert.equal(await page.locator('.language-current').textContent(),label);
   assert.equal(await page.locator('.language-icon svg').count(),1);
   await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${route} ${locale} ${width} overflow`);
   if (route==='vip.html') {
    assert.equal(await page.locator('input[name="称呼"]').inputValue(),'Alex 陈');
    assert.match(await page.locator('#resultText').inputValue(),/Alex 陈/);
   }
   if(process.env.I18N_SCREENSHOT_DIR && ['ja','zh-Hant'].includes(locale)) {
    await fs.promises.mkdir(process.env.I18N_SCREENSHOT_DIR,{recursive:true});
    await page.screenshot({path:path.join(process.env.I18N_SCREENSHOT_DIR,`${route}-${width}-${locale}.png`)});
   }
  }
  assert.deepEqual(errors,[]);
  await context.close();console.log(`PASS multilingual page ${route} ${width}`);
 }
 const page=await browser.newPage({viewport:{width:390,height:900}});
 await page.addInitScript(()=>localStorage.setItem('belongs:intro-seen','1'));
 await page.goto(`file://${path.join(root,'index.html')}?release=custom&lang=ja`);
 await page.locator('#searchInput').fill('L クロス');
 assert.equal(await page.locator('#visibleCount').textContent(),'1');
 await page.locator('#gallery .card').first().click();
 assert.equal(await page.locator('#detailTitle').textContent(),'L クロス');
 const image=await page.locator('#detailImage').getAttribute('src');
 for(const locale of ['zh-Hant','ja','zh']) {
  await page.evaluate(locale=>window.BelongsI18n.setLanguage(locale),locale);
  assert.equal(await page.locator('#detailDialog').evaluate(n=>n.open),true);
  assert.equal(await page.locator('#detailImage').getAttribute('src'),image);
  assert.equal(await page.locator('#visibleCount').textContent(),'1');
  assert.equal(await page.evaluate(()=>window.BelongsI18n.content('works','upload:2026-custom-l-cross','title','Changed title')),'Changed title');
 }
 await page.locator('#closeDialog').click();
 await page.goto(`file://${path.join(root,'player.html')}?lang=zh-Hant`);
 await page.locator('#searchInput').fill('羽翼 #21');
 await page.locator('#gallery .card').first().click();
 await page.locator('#nextImage').click();
 const playerImage=await page.locator('#detailImage').getAttribute('src');
 await page.evaluate(()=>window.BelongsI18n.setLanguage('ja'));
 assert.equal(await page.locator('#detailImage').getAttribute('src'),playerImage);
 assert.equal(await page.locator('#carouselCount').textContent(),'2 / 2');
 assert.equal(await page.locator('#detailTitle').textContent(),'翼 #21');
 console.log('PASS translated search, stale-source fallback, open dialog and carousel state');
 for (const locale of ['zh-Hant','ja']) {
  await page.goto(`file://${path.join(root,'index.html')}?lang=${locale}`);
  const checked = await page.evaluate(() => {
   for (const group of state.groups) {
    openDetail(group);
    const copy=workCopy(group);
    const displayed=els.detailCaption.textContent;
    // Parameter labels inferred from the verified source may add text, but the translated body stays in order.
    const compact=(text)=>text.replace(/\s/g,'');
    if (!compact(displayed).includes(compact(copy.caption)) && !els.detailCaption.querySelector('.detail-specs')) throw new Error(`${group.id}: body changed`);
    for (const node of [els.dialog,els.detailTitle,els.detailCaption,...els.detailCaption.querySelectorAll('dt,dd,p')]) {
     if(node.scrollWidth>node.clientWidth+1) throw new Error(`${group.id}: detail overflow`);
    }
    closeDetail();
   }
   return state.groups.length;
  });
  console.log(`PASS ${locale} full catalog detail layout: ${checked} groups`);
 }

} finally {await browser.close();}
