#!/usr/bin/env node
// Проверка истории для другого возраста: node tools/check-age.mjs <2-3|7-10> <id>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [age, id] = process.argv.slice(2);
if (!['2-3', '7-10'].includes(age) || !id) { console.error('Использование: node tools/check-age.mjs <2-3|7-10> <id>'); process.exit(1); }

let s;
try { s = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/ages', age, `${id}.json`), 'utf8')); } catch (e) { console.error(`✗ ${id}: ${e.message}`); process.exit(1); }

const errs = [];
const need = (ok, msg) => { if (!ok) errs.push(msg); };
const str = (v, max = Infinity) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const list = (v, min, max) => Array.isArray(v) && v.length >= min && v.length <= max && v.every((x) => str(x));
const count = (t) => t.split(/\s+/).filter((w) => /[а-яё\d]/i.test(w)).length;
const between = (n, a, b, what) => need(n >= a && n <= b, `${what}: ${n}, нужно ${a}–${b}`);
let words = 0;

need(s.id === id, 'id должен совпадать с именем файла');
for (const k of ['title', 'ref']) need(str(s[k]), `${k} обязателен`);
need(['ot', 'nt'].includes(s.testament), 'testament: ot или nt');

if (age === '2-3') {
  need(str(s.summary, 120), 'summary: до 120 символов');
  const pages = Array.isArray(s.pages) ? s.pages : [];
  between(pages.length, 6, 8, 'страниц');
  pages.forEach((p, i) => {
    need(str(p.text), `страница ${i + 1}: нет текста`);
    need(count(p.text || '') <= 18, `страница ${i + 1}: длиннее 18 слов`);
    const src = path.join(ROOT, 'content/stories', `${p.image}.json`);
    const hasImage = ['jpg', 'png', 'webp'].some((e) => fs.existsSync(path.join(ROOT, 'images', `${p.image}.${e}`)));
    need(hasImage, `страница ${i + 1}: нет картинки images/${p.image}`);
    const total = fs.existsSync(src) ? JSON.parse(fs.readFileSync(src, 'utf8')).image.scenes.length : 0;
    need(Number.isInteger(p.panel) && p.panel >= 1 && p.panel <= total, `страница ${i + 1}: panel от 1 до ${total}`);
  });
  words = count(pages.map((p) => p.text).join(' '));
  between(words, 50, 110, 'слов');
  need(str(s.thought, 80), 'thought: одно короткое предложение');
  need(list(s.show, 2, 4), 'show: 2–4');
  need(str(s.play), 'play обязателен');
  need(str(s.prayer, 100), 'prayer: до 100 символов');
} else {
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/catalog.json'), 'utf8')).stories.find((x) => x.id === id);
  need(cat, `id «${id}» нет в каталоге`);
  if (cat) for (const k of ['title', 'ref', 'book', 'testament', 'series']) need(JSON.stringify(s[k] ?? null) === JSON.stringify(cat[k] ?? null), `${k} должно совпадать с каталогом`);
  need(str(s.summary, 160), 'summary: до 160 символов');
  need(str(s.context), 'context обязателен');
  need(list(s.paragraphs, 12, 60), 'paragraphs: 12–60 непустых абзацев');
  words = count((s.paragraphs || []).join(' '));
  between(words, 500, 1300, 'слов');
  if (words < 800) console.warn(`⚠ ${id}: ${words} слов — допустимо только для короткого или неповествовательного отрывка`);
  for (const k of ['passage', 'memory']) need(s[k] && str(s[k].text) && str(s[k].ref), `${k}: text и ref`);
  if (s.memory) need(count(s.memory.text || '') <= 20, 'memory: до 20 слов');
  need(str(s.aboutGod), 'aboutGod обязателен');
  need(list(s.facts, 3, 5), 'facts: 3–5');
  need(list(s.questions, 3, 4), 'questions: 3–4');
  need(list(s.think, 2, 3), 'think: 2–3');
  need(str(s.task), 'task обязателен');
}

if (errs.length) { console.error(`✗ ${age}/${id}:\n  - ${errs.join('\n  - ')}`); process.exit(1); }
console.log(`✓ ${age}/${id}: формат в порядке (${words} слов)`);
