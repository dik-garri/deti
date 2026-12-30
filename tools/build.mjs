#!/usr/bin/env node
// Сборка: content/stories/*.json + content/catalog.json + content/image-style.json
//   → data/stories.js, data/list.js (4–6 лет), data/prompts.js и PROMPTS.md (все промпты для Gemini);
// content/ages/<возраст>/*.json → data/stories-<возраст>.js и data/list-<возраст>.js.
// list — лёгкий перечень, по нему сразу рисуется карта; stories — то же с текстами, приходит следом. Формат возрастов проверяет tools/check-age.mjs.
// Проверка одной истории: node tools/build.mjs --check <id>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const catalog = read('content/catalog.json').stories;
const style = read('content/image-style.json');
const catalogById = new Map(catalog.map((s, i) => [s.id, { ...s, index: i }]));

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp'];

function buildPrompt(story) {
  const img = story.image;
  const layout = img.scenes.length === 6 ? style.layout6 : style.layout4;
  const castLines = img.cast.map((k) => `- ${style.cast[k]}`);
  if (img.extraCast && img.extraCast.trim()) {
    for (const line of img.extraCast.split('\n').map((l) => l.trim()).filter(Boolean)) {
      castLines.push(`- ${line.replace(/^-\s*/, '')}`);
    }
  }
  const scenes = img.scenes.map((s, i) => `Panel ${i + 1}: ${s}`);
  return [
    `STYLE: ${style.style}`,
    `LAYOUT: ${layout}`,
    `STORY: a Bible story for young children, told in the scenes below.`,
    castLines.length ? `CHARACTERS (keep identical in every panel):\n${castLines.join('\n')}` : '',
    `SCENES:\n${scenes.join('\n')}`,
    `RULES: ${style.rules}`,
  ].filter(Boolean).join('\n\n');
}

function validate(story, file) {
  const errs = [];
  const need = (cond, msg) => { if (!cond) errs.push(msg); };
  const cat = catalogById.get(story.id);
  need(cat, `id "${story.id}" нет в content/catalog.json`);
  need(path.basename(file, '.json') === story.id, `имя файла должно быть ${story.id}.json`);
  if (cat) {
    for (const k of ['title', 'ref', 'book', 'testament']) {
      need(story[k] === cat[k], `${k} должно совпадать с каталогом: "${cat[k]}" (сейчас "${story[k]}")`);
    }
    need(JSON.stringify(story.series ?? null) === JSON.stringify(cat.series ?? null), 'series должно совпадать с каталогом');
  }
  const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
  need(isStr(story.summary) && story.summary.length <= 200, 'summary: одна строка до 200 символов');
  need(Array.isArray(story.tags) && story.tags.length >= 1 && story.tags.length <= 5, 'tags: 1–5 тегов');
  need(Array.isArray(story.paragraphs) && story.paragraphs.length >= 8 && story.paragraphs.every(isStr), 'paragraphs: минимум 8 непустых абзацев');
  if (Array.isArray(story.paragraphs)) {
    const words = story.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
    need(words >= 250 && words <= 800, `объём текста ${words} слов — нужно примерно 350–600`);
  }
  need(isStr(story.lesson), 'lesson обязателен');
  need(isStr(story.aboutGod), 'aboutGod обязателен');
  need(Array.isArray(story.facts) && story.facts.length >= 1 && story.facts.length <= 4 && story.facts.every(isStr), 'facts: 1–4 факта');
  need(story.verse && isStr(story.verse.text) && isStr(story.verse.ref), 'verse: text и ref обязательны');
  need(Array.isArray(story.questions) && story.questions.length >= 5 && story.questions.length <= 8 && story.questions.every(isStr), 'questions: 5–8 вопросов');
  need(isStr(story.task), 'task обязателен');
  const img = story.image;
  need(img && Array.isArray(img.scenes) && (img.scenes.length === 4 || img.scenes.length === 6), 'image.scenes: ровно 4 или 6 сцен');
  need(img && Array.isArray(img.cast), 'image.cast: массив ключей (может быть пустым)');
  if (img && Array.isArray(img.cast)) {
    for (const k of img.cast) need(style.cast[k], `image.cast: неизвестный ключ "${k}" (доступны: ${Object.keys(style.cast).join(', ')})`);
  }
  need(img && typeof img.extraCast === 'string', 'image.extraCast: строка (может быть пустой)');
  if (img && Array.isArray(img.scenes)) {
    need(img.scenes.every((s) => isStr(s) && !/[а-яё]/i.test(s)), 'image.scenes: по-английски, без кириллицы');
  }
  return errs;
}

// Нефатальные замечания по стилю: история не должна превращаться в словарь.
// \b в JS не работает с кириллицей, поэтому границы слова — через lookaround.
const DEFINITION_RE = /(?<![а-яё])(?:—\s?это(?![а-яё])|(?:это\s)?значит(?![а-яё])|то есть(?![а-яё])|означает(?![а-яё])|называ(?:ют|ется|ли|лся|лась|лось)(?![а-яё]))/giu;
const MAX_DEFINITIONS = 3;

function lint(story) {
  const warns = [];
  if (!Array.isArray(story.paragraphs)) return warns;
  const hits = story.paragraphs.flatMap((p) => p.match(DEFINITION_RE) || []);
  if (hits.length > MAX_DEFINITIONS) {
    warns.push(`похоже на словарь: ${hits.length} пояснений («— это», «значит», «называется»…), нужно не больше ${MAX_DEFINITIONS}. Перескажите проще вместо объяснения слов.`);
  }
  return warns;
}

const GENERATED = '// Сгенерировано tools/build.mjs — не редактировать вручную.\n';
// Что нужно карте, поиску по названиям и шапке истории до прихода текстов.
const LIST_FIELDS = ['id', 'title', 'ref', 'book', 'testament', 'series', 'tags', 'order', 'art', 'imageFile', 'scenes', 'covers'];

// Пара файлов одного возраста: <dir>/stories<suffix>.js и <dir>/list<suffix>.js. Для перевода dir — data/<язык>.
// catalog — порядок всех историй: по нему карта делит дорогу на местности в любом возрасте.
function writeData(dir, suffix, data) {
  const save = (kind, stories) => fs.writeFileSync(
    path.join(ROOT, dir, `${kind}${suffix}.js`),
    `${GENERATED}window.BIBLE_STORIES = ${JSON.stringify({ ...data, stories, catalog: catalog.map((s) => s.id) })};\n`,
  );
  fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
  save('stories', data.stories);
  save('list', data.stories.map((s) => Object.fromEntries(LIST_FIELDS.filter((k) => s[k] != null).map((k) => [k, s[k]]))));
}

function loadStories() {
  const dir = path.join(ROOT, 'content/stories');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    const file = path.join(dir, f);
    try {
      return { file, story: JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch (e) {
      return { file, parseError: e.message };
    }
  });
}

const args = process.argv.slice(2);
const checkIdx = args.indexOf('--check');

if (checkIdx !== -1) {
  const id = args[checkIdx + 1];
  const file = path.join(ROOT, 'content/stories', `${id}.json`);
  if (!fs.existsSync(file)) { console.error(`Нет файла ${file}`); process.exit(1); }
  let story;
  try { story = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error(`JSON не парсится: ${e.message}`); process.exit(1); }
  const errs = validate(story, file);
  const words = (story.paragraphs || []).join(' ').split(/\s+/).filter(Boolean).length;
  if (errs.length) { console.error(`✗ ${id}:\n  - ${errs.join('\n  - ')}`); process.exit(1); }
  console.log(`✓ ${id}: формат в порядке (${words} слов, ${story.image.scenes.length} сцен)`);
  for (const w of lint(story)) console.warn(`⚠ ${id}: ${w}`);
  process.exit(0);
}

let failed = 0;
const stories = [];
for (const { file, story, parseError } of loadStories()) {
  if (parseError) { console.error(`✗ ${path.basename(file)}: JSON не парсится — ${parseError}`); failed++; continue; }
  const errs = validate(story, file);
  if (errs.length) { console.error(`✗ ${story.id}:\n  - ${errs.join('\n  - ')}`); failed++; continue; }
  for (const w of lint(story)) console.warn(`⚠ ${story.id}: ${w}`);
  const cat = catalogById.get(story.id);
  const ext = IMAGE_EXT.find((e) => fs.existsSync(path.join(ROOT, 'images', `${story.id}.${e}`)));
  stories.push({
    ...story,
    order: cat.index,
    imageFile: ext ? `images/${story.id}.${ext}` : null,
    prompt: buildPrompt(story),
    wordCount: story.paragraphs.join(' ').split(/\s+/).filter(Boolean).length,
  });
}
stories.sort((a, b) => a.order - b.order);

const written = new Set(stories.map((s) => s.id));
const planned = catalog.filter((s) => !written.has(s.id)).map(({ id, title, ref, book, testament }) => ({ id, title, ref, book, testament }));

// Промпты и описания сцен читателям не нужны — они отдельно, иначе это 40% файла с текстами.
writeData('data', '', {
  stories: stories.map(({ prompt, image, wordCount, ...s }) => ({ ...s, scenes: image.scenes.length })),
  planned,
  catalogTotal: catalog.length,
});
fs.writeFileSync(
  path.join(ROOT, 'data/prompts.js'),
  `${GENERATED}window.BIBLE_PROMPTS = ${JSON.stringify(Object.fromEntries(stories.map((s) => [s.id, s.prompt])))};\n`,
);

// Другие возраста: те же картинки и место в каталоге, свои тексты.
// art — история 4–6 лет, от которой берутся картинка, значок на карте и место на дороге.
const byId = new Map(stories.map((s) => [s.id, s]));
const counts = [];
const byAge = { '4-6': stories.map(({ prompt, image, wordCount, ...s }) => ({ ...s, scenes: image.scenes.length })) };
for (const age of ['2-3', '7-10']) {
  const dir = path.join(ROOT, 'content/ages', age);
  const list = [];
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    let s;
    try { s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error(`✗ ${age}/${f}: JSON не парсится — ${e.message}`); failed++; continue; }
    const art = byId.get(s.pages ? s.pages[0].image : s.id);
    const lost = (s.pages || []).filter((p) => !byId.get(p.image)?.imageFile);
    if (!art || lost.length) { console.error(`✗ ${age}/${s.id}: ${art ? `нет картинки ${lost[0].image}` : 'нет такой истории в каталоге'}`); failed++; continue; }
    list.push({
      ...s,
      book: art.book,
      order: art.order,
      art: art.id,
      imageFile: art.imageFile,
      scenes: art.image.scenes.length,
      ...(s.pages && { covers: [...new Set(s.pages.map((p) => p.image))], pages: s.pages.map((p) => ({ ...p, file: byId.get(p.image).imageFile, scenes: byId.get(p.image).image.scenes.length })) }),
    });
  }
  list.sort((a, b) => a.order - b.order);
  byAge[age] = list;
  writeData('data', `-${age}`, { stories: list, planned: [], catalogTotal: list.length });
  counts.push(`${age}: ${list.length}`);
}

// Переводы: content/i18n/<язык>/<возраст>/*.json → data/<язык>/. Публикуются только возрасты из READY (те же — в LANGS, assets/view.js).
// Картинки, порядок и место на карте берутся у русской истории с тем же id, тексты — из перевода.
const READY = { de: ['2-3', '4-6', '7-10'], en: ['2-3', '4-6', '7-10'] };
for (const [lang, ages] of Object.entries(READY)) {
  const dir = path.join('content/i18n', lang), books = new Map(read(`${dir}/catalog.json`).stories.map((s) => [s.id, s.book]));
  for (const age of ages) {
    const list = [];
    for (const base of byAge[age]) {
      let s;
      try { s = read(`${dir}/${age}/${base.id}.json`); } catch (e) { console.error(`✗ ${lang}/${age}/${base.id}: ${e.message}`); failed++; continue; }
      if (JSON.stringify(s).includes('TODO')) { console.error(`✗ ${lang}/${age}/${base.id}: остался TODO`); failed++; continue; }
      const { tags, ...keep } = base;
      list.push({ ...keep, ...s, book: books.get(base.art || base.id), ...(s.pages && { pages: s.pages.map((p, i) => ({ ...base.pages[i], text: p.text })) }) });
    }
    writeData(`data/${lang}`, age === '4-6' ? '' : `-${age}`, { stories: list, planned: [], catalogTotal: list.length });
    counts.push(`${lang} ${age}: ${list.length}`);
  }
  fs.writeFileSync(path.join(ROOT, 'data', lang, 'ui.js'), `${GENERATED}window.BIBLE_UI = ${JSON.stringify(read(`${dir}/ui.json`))};\nBibleView.translate();\n`);
}

const md = ['# Промпты для картинок (Gemini)', '',
  'Каждый промпт создаёт одну картинку-коллаж для одной истории. Готовую картинку сохраните как `images/<id>.jpg` (или .png/.webp) и снова запустите `node tools/build.mjs`.', ''];
for (const s of stories) {
  md.push(`## ${s.order + 1}. ${s.title} — \`${s.id}\``, '', `${s.ref}`, '', '```text', s.prompt, '```', '');
}
fs.writeFileSync(path.join(ROOT, 'PROMPTS.md'), md.join('\n'));

console.log(`Готово: ${stories.length} историй (из ${catalog.length} в каталоге), другие возраста — ${counts.join(', ')}; ошибок: ${failed}. → data/, PROMPTS.md`);
process.exit(failed ? 1 : 0);
