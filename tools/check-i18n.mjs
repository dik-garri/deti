#!/usr/bin/env node
// Проверка перевода: node tools/check-i18n.mjs <de|en|ky> <2-3|4-6|7-10> [id…] — строение как в русском файле, нет забытого русского.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [lang, age, ...ids] = process.argv.slice(2);
if (!['de', 'en', 'ky'].includes(lang) || !['2-3', '4-6', '7-10'].includes(age)) { console.error('Использование: node tools/check-i18n.mjs <de|en|ky> <2-3|4-6|7-10> [id…]'); process.exit(1); }
const src = path.join(ROOT, age === '4-6' ? 'content/stories' : `content/ages/${age}`), dst = path.join(ROOT, 'content/i18n', lang, age);
const KEEP = new Set(['id', 'testament', 'image', 'panel', 'part', 'total']); // копируются без изменений
const SKIP = new Set(['prompt', 'negative', 'image_prompt']);
const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
let bad = 0;

function same(a, b, at, errs) {
  if (a === null || b === null) { if (a !== b) errs.push(`${at}: null только там, где null в русском`); return; }
  if (Array.isArray(a) !== Array.isArray(b) || typeof a !== typeof b) { errs.push(`${at}: другой тип`); return; }
  if (Array.isArray(a)) { if (a.length !== b.length) errs.push(`${at}: ${b.length} вместо ${a.length}`); a.forEach((v, i) => i < b.length && same(v, b[i], `${at}[${i}]`, errs)); return; }
  if (typeof a === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.join() !== kb.join()) errs.push(`${at}: поля «${kb}» вместо «${ka}»`);
    ka.forEach((k) => { if (!(k in b) || SKIP.has(k)) return; if (KEEP.has(k) && typeof a[k] !== 'object') { if (a[k] !== b[k]) errs.push(`${at}.${k}: должно остаться «${a[k]}»`); } else same(a[k], b[k], `${at}.${k}`, errs); });
    return;
  }
  if (typeof a === 'string') {
    if (!b.trim()) errs.push(`${at}: пусто`);
    if (lang !== 'ky' && /[а-яё]/i.test(b)) errs.push(`${at}: осталось русское «${b.slice(0, 40)}»`);
    if (/[«»"]|^— /.test(b) && lang === 'de') errs.push(`${at}: реплики и кавычки — „…“`);
    if (lang === 'de' && (b.match(/„/g) || []).length !== (b.match(/“/g) || []).length) errs.push(`${at}: непарные кавычки`);
    if (/ {2,}|\s[,.!?]/.test(b)) errs.push(`${at}: лишний пробел`);
  } else if (a !== b) errs.push(`${at}: ${b} вместо ${a}`);
}
for (const id of ids.length ? ids : fs.readdirSync(src).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))) {
  const errs = []; let n = 0;
  try {
    const a = JSON.parse(fs.readFileSync(path.join(src, `${id}.json`), 'utf8')), b = JSON.parse(fs.readFileSync(path.join(dst, `${id}.json`), 'utf8'));
    if (age === '4-6') delete a.image; // описание картинки для художника не переводится
    const todo = [];
    if (age !== '2-3') {
      for (const k of ['verse', 'passage', 'memory']) if (b[k] && b[k].text === 'TODO') todo.push(k); // стих ещё не вставлен из перевода Библии
      const cat = JSON.parse(fs.readFileSync(path.join(dst, '..', 'catalog.json'), 'utf8')).stories.find((x) => x.id === id);
      for (const k of ['title', 'ref', 'book']) if (cat && b[k] !== cat[k]) errs.push(`${k}: должно быть как в catalog.json «${cat[k]}»`);
      if (cat && a.series && b.series && b.series.title !== cat.series.title) errs.push(`series.title: должно быть «${cat.series.title}»`);
      n = words((b.paragraphs || []).join(' '));
    }
    same(a, b, id, errs);
    if (todo.length) console.warn(`… ${id}: ждёт стих: ${todo}`);
    if (age === '2-3') {
      b.pages.forEach((p, i) => { const w = words(p.text); n += w; if (w > 24) errs.push(`страница ${i + 1}: ${w} слов, нужно до 24`); });
      if (n > 145) errs.push(`всего ${n} слов, нужно до 145`);
      if (b.summary.length > 140) errs.push(`summary: ${b.summary.length} знаков, нужно до 140`);
    }
  } catch (e) { errs.push(e.message); }
  if (errs.length) { bad++; console.error(`✗ ${lang}/${age}/${id}:\n  - ${errs.join('\n  - ')}`); } else console.log(`✓ ${lang}/${age}/${id}${n ? ` (${n} слов)` : ''}`);
}
process.exit(bad ? 1 : 0);
