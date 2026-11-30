# 画册语言

- `en/`：已有英文词典，结构化作品条目保存简体原文快照。
- `zh-Hant.js`：从简体原文转换的繁体词典。
- `ja.js`：静态日文词典。2026-11-30 按简体原文复核了品牌故事、历史图文、作品名称及说明，修正错译、漏译和生硬的词组拼接；规格使用统一的首饰术语。这是机器辅助翻译及逐项校订，未经过日语母语专业审校。

新增词典以规范化空白后的简体原文为键，译文保留原段落换行。作品原文改变后，旧的结构化译文不会套用到新内容。品牌名、作品编号、材质标记和尺寸应保留；不把空说明补成虚构内容。后续修改原文时，应同步检查三个译本。

本轮按 `baoyu-translate` 精修流程复核英文、日文，日文同时按 `natural-japanese` 检查。简体中文原文不改；繁体只转换字形，保留原文措辞、句式、标点和换行，不做地区词汇替换或润色。英文和日文修正错译、漏译及不自然表达，并保留原文的诗意、语气和确定程度。项目偏好保存在 `.baoyu-skills/baoyu-translate/EXTEND.md`。

修订时同时检查整篇说明、单独标题和详情导语中的重复内容。英文的 `Cord Tag` 与 `Square Diamond-Form Ring` 分别表示绳牌和方钻造型戒指，后者不表示镶有钻石。日文需区分鷹、隼、正午、メビウス与クロス，避免只按单字拼接长说明；繁体雕刻写作「雕」，并非鸟名「鵰」。实物英文刻字保留原样（包括原文中的 `GURAD`），编辑归纳的品牌故事保留「非逐字引述」说明。

语言代码为 `zh`、`zh-Hant`、`en`、`ja`，HTML 的简体语言标记为 `zh-CN`。URL 中的 `lang` 优先于手动保存的选择；没有手动选择时按地区自动识别，接口不可用时按浏览器语言回退：中国大陆使用简体，中国台湾、中国香港、中国澳门使用繁体，日本使用日文，其他地区使用英文。简繁体共用中国国旗。

繁体转换使用 OpenCC-js 1.4.2，许可见 `docs/licenses/opencc-js.txt`。语言词典在构建时生成，网页不请求在线翻译服务。

回归检查：

```sh
node tests/translation-quality-check.mjs
node tests/regular-english-check.mjs
node scripts/build-english-album.mjs --check
node tests/language-region-check.mjs
PLAYWRIGHT_MODULE_DIR=/Users/loveling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules node tests/multilingual-check.mjs
node scripts/image-watermarks.mjs --check
```
