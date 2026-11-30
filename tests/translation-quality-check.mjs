import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const window = {};
const context = vm.createContext({ window });
for (const file of ['en/ui', 'en/vip', 'en/works', 'en/regular-works', 'en/story', 'ja', 'zh-Hant']) {
  vm.runInContext(fs.readFileSync(path.join(root, `locales/${file}.js`), 'utf8'), context);
}
const ja = window.BELONGS_LOCALES.ja;
const hant = window.BELONGS_LOCALES['zh-Hant'];

// These regressions changed the depicted animal, time of day, or jewelry form.
assert.match(ja['莫比乌斯戒指'], /メビウス.*リング/);
assert.match(ja['方钻戒指'], /ファセット/);
assert.match(ja['十字系列'] || ja['十字'], /クロス/);
const noonScenes = Object.entries(ja).filter(([source]) => source.includes('正午'));
assert.ok(noonScenes.length > 0);
for (const [source, translation] of noonScenes) {
  assert.match(translation, /正午/, source);
  assert.match(translation, /鷹/, source);
  assert.doesNotMatch(translation, /ヤギ|山羊|真夜中|深夜/, source);
}
const containing = (source) => {
  const entries = Object.entries(ja).filter(([key]) => key.includes(source));
  assert.ok(entries.length > 0, `Missing source fixture: ${source}`);
  return entries.map(([, translation]) => translation);
};
for (const translation of containing('正面手工双花，一黄金、一玫瑰金。')) {
  assert.match(translation, /イエローゴールド.*ローズゴールド/);
  assert.match(translation, /二輪/);
}
for (const translation of containing('背面雕刻翱翔鹰。')) {
  assert.match(translation, /裏.*鷹.*彫刻/);
}

// An inscription is part of the object, including its original spelling.
const inscriptions = ['Hope', 'HARVEST', 'on the road', "GOD'S LIGHT WITHIN",
  'HAPPINESS BLOOMS WITHIN', 'THE GLORY OF LIFE', 'GURAD',
  'This is the sign of our promise, my love only belongs to you.'];
for (const inscription of inscriptions) {
  const sources = Object.keys(ja).filter((source) => source.includes(inscription));
  assert.ok(sources.length > 0, `Missing inscription fixture: ${inscription}`);
  for (const source of sources) for (const dictionary of [ja, hant]) {
    assert.ok(dictionary[source].includes(inscription), `Altered inscription: ${inscription}`);
  }
}
for (const [source, translation] of Object.entries(hant)) {
  if (source.includes('鹰雕')) assert.ok(translation.includes('鷹雕'), source);
  if (source.includes('并非')) assert.ok(translation.includes('並非'), source);
}
// Traditional Chinese is character conversion only: preserve wording, punctuation,
// numbers, spaces and paragraph breaks from the Simplified Chinese source.
const traditionalSources = new Set(Object.keys(window.BELONGS_EN.text));
for (const kind of ['works', 'stories', 'articles']) {
  for (const entry of Object.values(window.BELONGS_EN[kind] || {})) {
    for (const value of Object.values(entry)) if (value?.source) traditionalSources.add(value.source);
  }
}
const nonIdeographs = (text) => text.replace(/\p{Unified_Ideograph}/gu, '');
for (const source of traditionalSources) {
  const translation = hant[source.replace(/\s+/g, ' ').trim()];
  assert.equal([...translation].length, [...source].length,
    `Traditional conversion must preserve source character count: ${source.slice(0, 50)}`);
  assert.equal(nonIdeographs(translation), nonIdeographs(source),
    `Traditional conversion must preserve source punctuation and formatting: ${source.slice(0, 50)}`);
}
assert.equal(hant['正在加载图文数据...'], '正在加載圖文數據...');
assert.equal(hant['导出整页图片'], '導出整頁圖片');
assert.equal(hant['导出组件加载失败，请刷新页面后重试'], '導出組件加載失敗，請刷新頁面後重試');
assert.equal(hant['正在加载玩家分享数据...'], '正在加載玩家分享數據...');
assert.equal(hant['正在生成图片...'], '正在生成圖片...');
assert.equal(hant['图片已生成并开始下载'], '圖片已生成並開始下載');
assert.equal(hant['图片生成失败，请稍后重试'], '圖片生成失敗，請稍後重試');
const summaries = Object.values(window.BELONGS_EN.text);
assert.ok(summaries.some((text) => text.includes('not verbatim quotations')),
  'Editorial summaries must retain their attribution qualification');
const english = JSON.stringify(window.BELONGS_EN);
// Preserve source meaning when polishing: imagery, agency, numbers and motifs.
assert.match(ja['手作银饰 · 创作与影像'], /創作と映像/);
assert.match(window.BELONGS_EN.text['手作银饰 · 创作与影像'], /imagery/i);
assert.equal(ja['三月'], '三月');
assert.match(ja['蛇骨链'], /蛇の骨/);
assert.match(ja['全金作品'], /金製/);
for (const translation of containing('就像玄奘，历经八十一难取回经文。')) {
  assert.match(translation, /八十一/);
}
for (const translation of containing('年少时可以放声大哭，高声呐喊，悲歌三首，或大醉一场。')) {
  assert.match(translation, /三曲/);
}
assert.match(window.BELONGS_EN.text['年少时可以放声大哭，高声呐喊，悲歌三首，或大醉一场。'], /three sorrowful songs/);
for (const translation of containing('祂爱众人，也宽恕众人。')) {
  assert.match(translation, /赦して/);
  assert.doesNotMatch(translation, /赦され/);
}
assert.doesNotMatch(english, /genzhao|pinecone leaves|nor does it cross-check|Leaf pairing/);
const crossSet = Object.values(window.BELONGS_EN.works).flatMap((entry) => Object.values(entry))
  .filter((field) => field?.source?.includes('4.M十字套装（麦穗与葡萄叶的呼应着'));
assert.ok(crossSet.length > 0);
for (const field of crossSet) assert.doesNotMatch(field.en, /Mobius clasp/i);
assert.doesNotMatch(english, /Square Diamond Ring|Rope Tag|rope tag/,
  'A diamond-shaped design does not assert a diamond setting; cord tags use one name');
assert.match(english, /Square Diamond-Form Ring/);
assert.match(english, /Cord Tag/);
for (const translation of Object.values(ja)) {
  assert.doesNotMatch(translation, /�|⁇|一つの枚|8文字|、、|ビーズビーズ|巻いたの羽根|蹄鉄鉄/,
    'No corrupt output or known word-by-word composition artifacts');
}
console.log('PASS translation semantics, metal colors, inscriptions, editorial attribution and terminology');
