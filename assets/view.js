// Общее для всех видов сайта: вид и возраст, их переключатели, разделы истории, офлайн и обновление после сна.
// Подключается первым в <head> каждого вида: <script src="…/assets/view.js" data-view="<id>"></script>
// Новый вид = своя папка + строка в VIEWS + файлы в SHELL (sw.js).
// Новый возраст = content/ages/<id> + строка в AGES + сборка (tools/build.mjs) + его data/list*.js в SHELL.
(function () {
  'use strict';
  // hidden — вид спрятан: его адрес открывает показанный вид. Чтобы вернуть, убрать hidden.
  // Когда показан один вид, переключателя на странице нет.
  var VIEWS = [
    { id: 'list', name: 'Список', path: '', hidden: true },
    { id: 'map', name: 'Карта', path: 'karta/', hidden: true },
    { id: 'film', name: 'Мульт', path: 'film/' }
  ];
  // У каждого возраста свои отметки «прочитано» и два файла в data/: list<file>.js — лёгкий перечень для карты,
  // stories<file>.js — то же с полными текстами.
  var AGES = [
    { id: '2-3', name: '2–3', full: 'для детей 2–3 лет', file: '-2-3', read: 'bible-kids:read:2-3:v1' },
    { id: '4-6', name: '4–6', full: 'для детей 4–6 лет', file: '', read: 'bible-kids:read:v1' },
    { id: '7-10', name: '7–10', full: 'для детей 7–10 лет', file: '-7-10', read: 'bible-kids:read:7-10:v1' }
  ];
  var KEY = 'bible-kids:view:v1', AGE_KEY = 'bible-kids:age:v1';
  var GUIDE = /#\/rasskazchiku(?:\/(\w+))?/; // памятка живёт в списке; хвост — вид, из которого пришли
  var me = document.currentScript, own = me.getAttribute('data-view');
  var root = new URL('../', me.src).href;

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(id) { try { localStorage.setItem(KEY, id); } catch (e) { /* без хранения */ } }
  function savedAge() {
    var id = null;
    try { id = localStorage.getItem(AGE_KEY); } catch (e) { /* без хранения */ }
    return AGES.filter(function (a) { return a.id === id; })[0] || AGES[1];
  }
  var age = savedAge();
  var SHOWN = VIEWS.filter(function (v) { return !v.hidden; });
  var spare = !SHOWN.some(function (v) { return v.id === own; }); // этот вид спрятан
  function other(id) { return SHOWN.filter(function (v) { return v.id === id && id !== own; })[0]; }
  function fallback() { return spare ? SHOWN[0] : null; }
  function url(v) { return root + v.path + (location.protocol === 'file:' ? 'index.html' : '') + location.hash; }
  function onGuide() { return GUIDE.test(location.hash); }

  // Переадресуют только корень сайта и спрятанные виды, поэтому петли быть не может. По кнопке «Назад» не переадресуем:
  // показываем ту страницу, на которую вернулись, и запоминаем её вид.
  function cameBack() { if (saved() && !spare && !onGuide()) save(own); }
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var target = (own === 'list' || spare) && !onGuide() && (other(saved()) || fallback());
  var leaving = false;
  if (nav && nav.type === 'back_forward' && !spare) cameBack();
  else if (target) {
    leaving = true;
    document.documentElement.style.display = 'none'; // чтобы список не мелькнул
    location.replace(url(target));
  }
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    cameBack();
    if (savedAge() !== age) location.reload(); // возраст сменили в другом виде
  });

  function links() {
    document.querySelectorAll('[data-views] a').forEach(function (a) { a.href = url(other(a.getAttribute('data-to'))); });
  }
  addEventListener('hashchange', function (e) {
    var from = e.oldURL.match(GUIDE), back = from && !onGuide() && (other(from[1] || saved()) || fallback());
    if (back) { e.stopImmediatePropagation(); location.replace(url(back)); return; } // из памятки — в свой вид
    links();
  });

  // Заполняет все элементы [data-views], [data-ages] и [data-age-text] на странице.
  function mount() {
    document.querySelectorAll('[data-age-text]').forEach(function (n) { n.textContent = age.full; });
    document.querySelectorAll('[data-ages]').forEach(function (box) {
      var label = document.createElement('span');
      label.className = 'ages-label'; label.textContent = 'Возраст';
      box.appendChild(label);
      AGES.forEach(function (a) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = a.name;
        b.setAttribute('aria-label', a.full); b.setAttribute('aria-pressed', String(a === age));
        b.addEventListener('click', function () {
          if (a === age) return;
          try { localStorage.setItem(AGE_KEY, a.id); } catch (e) { return; }
          location.reload(); // та же история откроется в новом возрасте, если она там есть
        });
        box.appendChild(b);
      });
    });
    document.querySelectorAll('[data-views]').forEach(function (box) {
      if (SHOWN.length < 2) { box.style.display = 'none'; return; }
      SHOWN.forEach(function (v) {
        var n = document.createElement(v.id === own ? 'span' : 'a');
        n.textContent = v.name;
        if (v.id === own) n.setAttribute('aria-current', 'true');
        else {
          n.setAttribute('data-to', v.id);
          n.addEventListener('click', function () { save(v.id); });
          n.addEventListener('auxclick', function (e) { if (e.button === 1) save(v.id); }); // средняя кнопка — новая вкладка
        }
        box.appendChild(n);
      });
    });
    links();
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !leaving) {
    // Офлайн готовим, когда всё нужное на экране уже есть, чтобы не отнимать у него интернет:
    // sw.js сам берёт код, а список текстов и уже показанные картинки присылаем ему мы.
    var told = null;
    var tell = function (worker) {
      if (!worker || worker === told) return;
      told = worker;
      worker.postMessage({
        texts: AGES.map(function (a) { return dataUrl('stories', a); }),
        seen: performance.getEntriesByType('resource').map(function (r) { return r.name; })
      });
    };
    var start = function () {
      navigator.serviceWorker.addEventListener('controllerchange', function () { tell(navigator.serviceWorker.controller); });
      navigator.serviceWorker.register(root + 'sw.js')
        .then(function () { return navigator.serviceWorker.ready; })
        .then(function (reg) { tell(reg.active); })
        .catch(function () { /* без офлайна */ });
    };
    addEventListener('load', function () {
      setTimeout(function () { (coming || Promise.resolve()).then(start, start); }, 0); // после текстов выбранного возраста
    });
  }

  // Приложение на телефоне часто «спит» в фоне без перезапуска. Если оно пролежало в фоне
  // больше 30 минут и открыта не история посреди чтения — тихо перезагрузить,
  // чтобы подтянуть новые истории и картинки.
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    var reading = /^#\/s\//.test(location.hash);
    if (hiddenAt && Date.now() - hiddenAt > 30 * 60 * 1000 && !reading && navigator.onLine) location.reload();
  });

  // Файлы выбранного возраста. list() или data() вызывать из <script> в конце страницы, перед кодом вида.
  // list — только перечень: названия, порядок, картинки; тексты потом принесёт texts(). data — сразу всё.
  function dataUrl(kind, a) { return root + 'data/' + kind + a.file + '.js'; }
  function write(kind) { if (!leaving) document.write('<script src="' + dataUrl(kind, age) + '"><\/script>'); }
  function list() { write('list'); }
  function data() { write('stories'); }
  var coming = null;
  function texts() {
    if (!coming) coming = new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = dataUrl('stories', age);
      s.fetchPriority = 'high'; // иначе браузер поставит его после картинок
      s.onload = function () { ok(window.BIBLE_STORIES.stories); };
      s.onerror = function () { s.remove(); coming = null; fail(); }; // следующий вызов попробует снова
      document.head.appendChild(s);
    });
    return coming;
  }

  // История по адресу. В разных возрастах номера могут отличаться: «Ной» для малышей — это обе части для старших.
  function find(stories, id) {
    function by(test) { return stories.filter(test)[0]; }
    return by(function (s) { return s.id === id; })
      || by(function (s) { return (s.covers || []).indexOf(id) >= 0; })
      || by(function (s) { return s.id === id + '-1' || (s.covers && s.id === id.replace(/-\d$/, '')); });
  }

  // Разделы после текста, по порядку: вид сам решает, как их нарисовать.
  // kind — цвет и значок; ровно одно из text, list, steps (нумерованный список), verse.
  function parts(s) {
    var p = age.id === '2-3' ? [
      { kind: 'lesson', title: 'Главное', text: s.thought },
      { kind: 'questions', title: 'Покажи пальчиком', list: s.show },
      { kind: 'task', title: 'Поиграем', text: s.play },
      { kind: 'god', title: 'Помолимся', text: s.prayer }
    ] : age.id === '7-10' ? [
      { kind: 'verse', title: 'Прочитай в Библии', verse: s.passage },
      { kind: 'verse', title: 'Стих наизусть', verse: s.memory },
      { kind: 'god', title: 'Что мы узнаём о Боге', text: s.aboutGod },
      { kind: 'facts', title: 'А ты знал?', list: s.facts },
      { kind: 'questions', title: 'Вопросы', steps: s.questions },
      { kind: 'lesson', title: 'Подумай', list: s.think },
      { kind: 'task', title: 'Задание', text: s.task }
    ] : [
      { kind: 'lesson', title: 'Чему учит эта история?', text: s.lesson },
      { kind: 'god', title: 'Что мы узнаём о Боге', text: s.aboutGod },
      { kind: 'facts', title: 'А знаешь ли ты?', list: s.facts },
      { kind: 'verse', title: 'Библия говорит', verse: s.verse },
      { kind: 'questions', title: 'Вопросы для детей', steps: s.questions },
      { kind: 'task', title: 'Маленькое задание', text: s.task }
    ];
    return p.filter(function (x) { var v = x.text || x.list || x.steps || x.verse; return v && (v.length === undefined || v.length); });
  }

  // Страницы для малышей: соседние фразы об одной сцене — под одной картинкой.
  function pages(s) {
    var out = [];
    s.pages.forEach(function (p) {
      var last = out[out.length - 1];
      if (last && last.file === p.file && last.panel === p.panel) last.texts.push(p.text);
      else out.push({ file: p.file, panel: p.panel, scenes: p.scenes, texts: [p.text] });
    });
    return out;
  }

  // Одна сцена из картинки-коллажа. Чуть крупнее своей клетки, чтобы не попали поля и соседи.
  function crop(img, panel, scenes) {
    var c = scenes === 4 ? 2 : 3, x = (panel - 1) % c, y = Math.floor((panel - 1) / c), z = 103;
    img.style.cssText = 'width:' + c * z + '%;height:' + 2 * z + '%;left:' + -(x * z + 1.5) + '%;top:' + -(y * z + 1.5) + '%';
    img.parentNode.style.setProperty('--ar', (1500 / c) / 500);
  }

  // Весь текст истории — для поиска.
  function words(s) {
    return [s.summary, s.context, (s.paragraphs || s.pages.map(function (p) { return p.text; })).join(' '), s.lesson || s.thought, (s.facts || []).join(' ')].join(' ');
  }

  window.BibleView = {
    mount: mount, leaving: leaving, id: own, age: age.id, readKey: age.read,
    list: list, data: data, texts: texts, find: find, parts: parts, pages: pages, crop: crop, words: words
  };
})();
