(function () {
  'use strict';
  var VIEW = window.BibleView; // assets/view.js: переключатель видов, офлайн, обновление после сна
  if (VIEW.leaving) return; // уже открывается другой вид

  var DATA = window.BIBLE_STORIES || { stories: [], planned: [], catalogTotal: 0 };
  var STORIES = DATA.stories;
  var BY_ID = {};
  STORIES.forEach(function (s, i) { s.pos = i; BY_ID[s.id] = s; });

  var READ_KEY = VIEW.readKey; // у каждого возраста свои отметки
  var SIZE_KEY = 'bible-kids:size:v1';
  var TESTAMENT = { ot: 'Ветхий Завет', nt: 'Новый Завет' };

  // ── storage (works without it, e.g. in private mode) ─────────
  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  var readMap = load(READ_KEY, {}); // id -> timestamp
  function isRead(id) { return !!readMap[id]; }
  function setRead(id, on) {
    readMap = load(READ_KEY, {}); // отметки могли измениться в другом виде или вкладке
    if (on) readMap[id] = Date.now(); else delete readMap[id];
    save(READ_KEY, readMap);
  }

  // Where we stopped: first unread story after the most recently marked one.
  function nextStory() {
    var lastId = null, lastT = 0;
    Object.keys(readMap).forEach(function (id) { if (BY_ID[id] && readMap[id] > lastT) { lastT = readMap[id]; lastId = id; } });
    var start = lastId ? BY_ID[lastId].pos + 1 : 0;
    for (var i = 0; i < STORIES.length; i++) {
      var s = STORIES[(start + i) % STORIES.length];
      if (!isRead(s.id)) return s;
    }
    return null;
  }

  // ── helpers ─────────────────────────────────────────────────
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е'); }
  function plural(n, one, few, many) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  // Image with fallbacks: built file → .jpg → .png → .webp → placeholder.
  function storyImage(s, onMissing) {
    var srcs = [];
    if (s.imageFile) srcs.push(s.imageFile);
    ['jpg', 'png', 'webp'].forEach(function (e) { var p = 'images/' + (s.art || s.id) + '.' + e; if (srcs.indexOf(p) < 0) srcs.push(p); });
    var img = el('img', { alt: 'Картинка к истории «' + s.title + '»', loading: 'lazy', decoding: 'async' });
    var i = 0;
    img.onerror = function () { i++; if (i < srcs.length) img.src = srcs[i]; else onMissing(img); };
    img.src = srcs[0];
    return img;
  }
  function glyph(s) { return el('span', { class: 'glyph', 'aria-hidden': 'true', text: s.title.replace(/[«»"]/g, '').charAt(0) }); }

  // ── search index ────────────────────────────────────────────
  STORIES.forEach(function (s) {
    s._head = norm([s.title, s.ref, s.book, s.series ? s.series.title : '', (s.tags || []).join(' ')].join(' '));
    s._body = norm(VIEW.words(s));
  });

  // ── header progress + path ──────────────────────────────────
  function renderProgress() {
    var box = document.getElementById('progress');
    box.innerHTML = '';
    var readCount = STORIES.filter(function (s) { return isRead(s.id); }).length;
    box.appendChild(el('span', { class: 'count' }, [
      'Прочитано ', el('b', { text: String(readCount) }), ' из ' + STORIES.length,
    ]));
    var nx = nextStory();
    if (nx && readCount > 0) {
      box.appendChild(el('a', { class: 'continue', href: '#/s/' + nx.id }, ['Продолжить: ', el('small', { text: nx.title })]));
    } else if (nx) {
      box.appendChild(el('a', { class: 'continue', href: '#/s/' + nx.id }, ['Начать с первой истории']));
    }
  }

  function renderPath(currentId) {
    var wrap = document.getElementById('path');
    wrap.innerHTML = '';
    var track = el('div', { class: 'track' });
    var nx = nextStory();
    var all = STORIES.map(function (s) { return { id: s.id, title: s.title, book: s.book, testament: s.testament, order: s.order, ready: true }; })
      .concat((DATA.planned || []).map(function (p, i) { return { id: p.id, title: p.title, book: p.book, testament: p.testament, order: null, ready: false, i: i }; }));
    // Keep catalog order: planned entries come with catalog positions implied by `planned` order merged by testament/book.
    all = mergeCatalogOrder(all);
    var lastTestament = null, lastBook = null, target = null;
    all.forEach(function (s) {
      if (s.testament !== lastTestament) {
        track.appendChild(el('span', { class: 'milestone ' + s.testament, text: s.testament === 'ot' ? 'Ветхий Завет' : 'Новый Завет' }));
        lastTestament = s.testament;
      }
      lastBook = s.book;
      var cls = 'stone ' + s.testament;
      if (s.ready) {
        cls += ' ready';
        if (isRead(s.id)) cls += ' read';
        if (nx && nx.id === s.id) cls += ' next';
        if (currentId === s.id) cls += ' current';
        var b = el('a', { class: cls, href: '#/s/' + s.id, 'aria-label': s.title + (isRead(s.id) ? ' — прочитано' : '') }, [el('span', { class: 'tip', text: s.title })]);
        track.appendChild(b);
        if (currentId === s.id || (!currentId && nx && nx.id === s.id)) target = b;
      } else {
        track.appendChild(el('span', { class: cls, title: s.title + ' — скоро', 'aria-hidden': 'true' }));
      }
    });
    track.appendChild(el('span', { class: 'milestone nt', text: 'Откровение' }));
    wrap.appendChild(track);
    if (target) requestAnimationFrame(function () {
      wrap.scrollLeft = Math.max(0, target.offsetLeft - wrap.clientWidth / 2);
    });
  }

  // Written stories carry `order` (catalog index); planned ones are listed in catalog order.
  // Reconstruct the full catalog sequence.
  function mergeCatalogOrder(items) {
    var ready = items.filter(function (x) { return x.ready; });
    var planned = items.filter(function (x) { return !x.ready; });
    var total = ready.length + planned.length;
    var out = new Array(total);
    ready.forEach(function (r) { if (r.order < total) out[r.order] = r; });
    var p = 0;
    for (var i = 0; i < total; i++) if (!out[i]) out[i] = planned[p++];
    return out.filter(Boolean);
  }

  // ── list view ───────────────────────────────────────────────
  var state = { q: '', filter: 'all' };

  function matches(s) {
    if (state.filter === 'ot' && s.testament !== 'ot') return false;
    if (state.filter === 'nt' && s.testament !== 'nt') return false;
    if (state.filter === 'unread' && isRead(s.id)) return false;
    if (!state.q) return true;
    var words = norm(state.q).split(/\s+/).filter(Boolean);
    return words.every(function (w) { return s._head.indexOf(w) >= 0 || s._body.indexOf(w) >= 0; });
  }
  function score(s) {
    var q = norm(state.q).trim();
    if (!q) return 0;
    return s._head.indexOf(q) >= 0 ? 0 : 1;
  }

  function card(s, nx) {
    var thumb = el('div', { class: 'thumb ' + s.testament });
    thumb.appendChild(storyImage(s, function (img) { img.replaceWith(glyph(s)); }));
    var badges = [];
    if (s.series) badges.push(el('span', { class: 'badge', text: 'Часть ' + s.series.part + ' из ' + s.series.total }));
    if (isRead(s.id)) badges.push(el('span', { class: 'badge read', text: '✓ Прочитано' }));
    else if (nx && nx.id === s.id) badges.push(el('span', { class: 'badge next', text: 'Следующая' }));
    return el('a', { class: 'card ' + s.testament + (isRead(s.id) ? ' is-read' : '') + (nx && nx.id === s.id ? ' is-next' : ''), href: '#/s/' + s.id }, [
      thumb,
      el('div', null, [
        el('h3', { class: 'card-title', text: s.title }),
        el('div', { class: 'card-ref', text: s.ref }),
        badges.length ? el('div', { style: 'margin-top:6px' }, badges) : null,
        el('p', { class: 'card-sum', text: s.summary }),
      ]),
    ]);
  }

  function renderList() {
    var list = document.getElementById('list');
    list.innerHTML = '';
    var items = STORIES.filter(matches);
    var nx = nextStory();
    if (state.q) items = items.slice().sort(function (a, b) { return score(a) - score(b) || a.pos - b.pos; });

    if (!items.length) {
      var reset = el('button', { text: 'Показать все истории', onclick: function () { setFilter('all'); setQuery(''); } });
      list.appendChild(el('p', { class: 'empty' }, [
        state.q ? 'Ничего не нашлось по запросу «' + state.q + '». ' : 'Здесь пока пусто. ',
        reset,
      ]));
      return;
    }

    if (state.q) {
      list.appendChild(el('p', { class: 'book-head', text: 'Найдено: ' + items.length }));
      list.appendChild(el('div', { class: 'cards' }, items.map(function (s) { return card(s, nx); })));
      return;
    }

    var t = null, b = null, grid = null;
    items.forEach(function (s) {
      if (s.testament !== t) {
        t = s.testament; b = null;
        var n = items.filter(function (x) { return x.testament === t; }).length;
        list.appendChild(el('h2', { class: 'testament-head' }, [TESTAMENT[t], el('small', { text: n + ' ' + plural(n, 'история', 'истории', 'историй') })]));
      }
      if (s.book !== b) {
        b = s.book;
        list.appendChild(el('h3', { class: 'book-head ' + t, text: s.book }));
        grid = el('div', { class: 'cards' });
        list.appendChild(grid);
      }
      grid.appendChild(card(s, nx));
    });

    var plannedCount = (DATA.planned || []).length;
    if (plannedCount && state.filter === 'all') {
      list.appendChild(el('p', { class: 'planned-note', text: 'Ещё ' + plannedCount + ' ' + plural(plannedCount, 'история готовится', 'истории готовятся', 'историй готовятся') + ' — на дорожке сверху они отмечены бледными точками.' }));
    }
  }

  function setFilter(f) {
    state.filter = f;
    document.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-filter') === f)); });
    renderList();
  }
  function setQuery(q) { state.q = q; document.getElementById('q').value = q; renderList(); }

  // ── story view ──────────────────────────────────────────────
  function box(cls, title, body) { return el('section', { class: 'box ' + cls }, [el('h2', { text: title })].concat(body)); }

  function renderStory(s) {
    var v = document.getElementById('view-story');
    v.innerHTML = '';
    document.title = s.title + ' — Истории из Библии';

    v.appendChild(el('div', { class: 'story-top' }, [
      el('a', { class: 'back', href: '#/' }, ['← Все истории']),
      VIEW.age === '4-6' ? el('a', { class: 'guide-link', href: '#/rasskazchiku' }, ['Как рассказывать детям →']) : null,
    ]));

    var hero = el('div', { class: 'hero ' + s.testament });
    var expand = el('button', { class: 'expand', type: 'button', 'aria-label': 'Показать картинку на весь экран', hidden: 'hidden' }, [
      el('span', { 'aria-hidden': 'true', class: 'expand-icon' }),
      el('span', { class: 'expand-label', text: 'На весь экран' }),
    ]);
    var heroImg = storyImage(s, function (img) {
      hero.classList.add('is-empty');
      var msg = (s.imageFile && !navigator.onLine)
        ? 'Картинка загрузится, когда появится интернет.'
        : 'Картинки пока нет — промпт для неё внизу страницы.';
      img.replaceWith(el('div', { class: 'noimg' }, [glyph(s), el('span', { text: msg })]));
    });
    heroImg.addEventListener('load', function () { expand.hidden = false; });
    heroImg.addEventListener('click', function () { openViewer(heroImg.currentSrc || heroImg.src, s.title); });
    expand.addEventListener('click', function () { openViewer(heroImg.currentSrc || heroImg.src, s.title); });
    hero.appendChild(heroImg);
    hero.appendChild(expand);
    if (heroImg.complete && heroImg.naturalWidth) expand.hidden = false;
    if (!s.pages) v.appendChild(hero); // у малышей картинка своя на каждой странице

    var sizeBtns = el('span', { class: 'textsize', role: 'group', 'aria-label': 'Размер текста' }, [
      el('button', { 'aria-label': 'Уменьшить текст', text: 'А−', onclick: function () { bump(-1); } }),
      el('button', { 'aria-label': 'Увеличить текст', text: 'А+', onclick: function () { bump(1); } }),
    ]);
    v.appendChild(el('div', { class: 'story-meta' }, [
      el('span', { class: 'ref ' + s.testament, text: s.ref }),
      s.series ? el('span', { class: 'badge', text: s.series.title + ' · часть ' + s.series.part + ' из ' + s.series.total }) : null,
      isRead(s.id) ? el('span', { class: 'badge read', text: '✓ Прочитано' }) : null,
      sizeBtns,
    ]));
    v.appendChild(el('h1', { class: 'story-title', text: s.title }));

    if (s.context) v.appendChild(box('context', 'Что было раньше', [el('p', { text: s.context })]));
    if (s.pages) VIEW.pages(s).forEach(function (p) { v.appendChild(pageOf(s, p)); });
    else v.appendChild(el('div', { class: 'reading' }, s.paragraphs.map(function (p) {
      return el('p', { class: /^\s*[—–-]\s/.test(p) ? 'speech' : null, text: p });
    })));

    VIEW.parts(s).forEach(function (p) {
      v.appendChild(box(p.kind, p.title, p.verse ? [
        el('blockquote', null, [el('p', { text: '«' + p.verse.text.replace(/^«|»$/g, '') + '»' })]),
        el('cite', { text: p.verse.ref + ' (Синодальный перевод)' }),
      ] : p.text ? [el('p', { text: p.text })]
        : [el(p.steps ? 'ol' : 'ul', null, (p.steps || p.list).map(function (t) { return el('li', { text: t }); }))]));
    });

    var pressed = isRead(s.id);
    var toggle = el('button', { class: 'read-toggle', 'aria-pressed': String(pressed) }, [
      el('span', { class: 'mark', 'aria-hidden': 'true', text: pressed ? '✓' : '' }),
      el('span', { text: pressed ? 'Прочитано' : 'Отметить как прочитанную' }),
    ]);
    toggle.addEventListener('click', function () {
      var on = !isRead(s.id);
      setRead(s.id, on);
      toast(on ? 'Отмечено: «' + s.title + '»' : 'Отметка снята');
      renderProgress(); renderPath(s.id); renderStory(s);
      if (on) { var t = document.querySelector('.read-toggle'); if (t) t.focus(); }
    });
    v.appendChild(toggle);

    var prev = STORIES[s.pos - 1], next = STORIES[s.pos + 1];
    v.appendChild(el('nav', { class: 'pager', 'aria-label': 'Соседние истории' }, [
      prev ? el('a', { class: 'prev', href: '#/s/' + prev.id }, [el('small', { text: '← Предыдущая' }), el('span', { text: prev.title })]) : null,
      next ? el('a', { class: 'next', href: '#/s/' + next.id }, [el('small', { text: 'Следующая →' }), el('span', { text: next.title })]) : null,
    ]));

    if (VIEW.age !== '4-6') return;
    var pre = el('pre'), prompt = '';
    v.appendChild(el('details', { class: 'prompt', ontoggle: function () { prompts(function (all) { pre.textContent = prompt = all[s.id] || ''; }); } }, [
      el('summary', { text: 'Промпт для картинки (Gemini)' }),
      el('div', { class: 'inner' }, [
        el('p', { class: 'hint', text: 'Скопируйте и вставьте в Gemini. Получится одна картинка-коллаж из ' + s.scenes + ' сцен. Сохраните её как images/' + s.id + '.jpg — она появится здесь.' }),
        el('p', { style: 'margin:10px 0 0' }, [el('button', { class: 'btn', text: 'Скопировать промпт', onclick: function () { copy(prompt); } })]),
        pre,
      ]),
    ]));
  }

  // Промпты лежат отдельно (data/prompts.js): читателям они не нужны.
  function prompts(done) {
    if (window.BIBLE_PROMPTS) { done(window.BIBLE_PROMPTS); return; }
    var js = el('script', { src: 'data/prompts.js' });
    js.onload = function () { done(window.BIBLE_PROMPTS); };
    document.head.appendChild(js);
  }

  // Страница книжки-картонки: сцена и одна-две фразы.
  function pageOf(s, p) {
    var img = el('img', { src: p.file, alt: '', loading: 'lazy', decoding: 'async' });
    var frame = el('button', { class: 'scene', type: 'button', 'aria-label': 'Показать все сцены на весь экран', onclick: function () { openViewer(p.file, s.title); } }, [img]);
    img.addEventListener('error', function () { frame.remove(); });
    VIEW.crop(img, p.panel, p.scenes);
    return el('section', { class: 'baby' }, [frame].concat(p.texts.map(function (t) { return el('p', { text: t }); })));
  }

  // ── fullscreen image viewer ─────────────────────────────────
  var viewer = null;
  function openViewer(src, title) {
    if (!viewer) {
      viewer = el('dialog', { class: 'viewer', 'aria-label': 'Картинка на весь экран' });
      var img = el('img', { class: 'viewer-img', alt: '' });
      var close = el('button', { class: 'viewer-close', type: 'button', 'aria-label': 'Закрыть', text: '✕' });
      viewer.appendChild(img);
      viewer.appendChild(close);
      document.body.appendChild(viewer);
      close.addEventListener('click', closeViewer);
      img.addEventListener('click', closeViewer);
      viewer.addEventListener('click', function (e) { if (e.target === viewer) closeViewer(); });
      viewer.addEventListener('close', function () {
        document.documentElement.classList.remove('viewer-open');
        if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      });
      document.addEventListener('fullscreenchange', function () {
        // Esc / системный жест вышел из полноэкранного режима — закрыть и просмотр
        if (!document.fullscreenElement && viewer.open) viewer.close();
      });
    }
    var vimg = viewer.querySelector('.viewer-img');
    vimg.src = src;
    vimg.alt = 'Картинка к истории «' + title + '»';
    document.documentElement.classList.add('viewer-open');
    if (typeof viewer.showModal === 'function') viewer.showModal(); else viewer.setAttribute('open', '');
    if (viewer.requestFullscreen && document.fullscreenEnabled) {
      viewer.requestFullscreen({ navigationUI: 'hide' }).catch(function () { /* остаётся просмотр поверх страницы */ });
    }
  }
  function closeViewer() {
    if (!viewer) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    if (typeof viewer.close === 'function' && viewer.open) viewer.close(); else viewer.removeAttribute('open');
  }

  function copy(text) {
    function done() { toast('Промпт скопирован'); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = el('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Не получилось — выделите текст вручную'); }
      ta.remove();
    }
  }

  var size = load(SIZE_KEY, null);
  function applySize() { if (size) document.documentElement.style.setProperty('--read-size', size + 'px'); }
  function bump(d) {
    var cur = size || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--read-size')) || 21;
    size = Math.max(16, Math.min(30, cur + d * 2)); save(SIZE_KEY, size); applySize();
  }
  applySize();

  // ── router ──────────────────────────────────────────────────
  var listScroll = 0;
  function route() {
    var m = location.hash.match(/^#\/s\/([\w-]+)/), story = m && VIEW.find(STORIES, m[1]);
    var listV = document.getElementById('view-list'), storyV = document.getElementById('view-story');
    var guideV = document.getElementById('view-guide');
    document.getElementById('views').hidden = /^#\/rasskazchiku/.test(location.hash);
    if (/^#\/rasskazchiku/.test(location.hash)) {
      if (!listV.hidden) listScroll = window.scrollY;
      listV.hidden = true; storyV.hidden = true; guideV.hidden = false;
      document.title = 'Памятка рассказчику — Истории из Библии';
      renderPath(null);
      window.scrollTo(0, 0);
      document.getElementById('main').focus({ preventScroll: true });
    } else if (story) {
      if (!listV.hidden) listScroll = window.scrollY;
      listV.hidden = true; storyV.hidden = false; guideV.hidden = true;
      renderStory(story);
      renderPath(story.id);
      window.scrollTo(0, 0);
      document.getElementById('main').focus({ preventScroll: true });
    } else {
      document.title = 'Истории из Библии';
      storyV.hidden = true; guideV.hidden = true; listV.hidden = false;
      renderList(); renderPath(null);
      window.scrollTo(0, listScroll);
    }
    renderProgress();
  }

  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; renderList(); });
  document.querySelectorAll('.chip').forEach(function (c) {
    c.addEventListener('click', function () { setFilter(c.getAttribute('data-filter')); });
  });
  window.addEventListener('hashchange', route);
  VIEW.mount();
  route();
  // «Назад» из другого вида может вернуть страницу из памяти браузера — подхватить свежие отметки и размер текста.
  window.addEventListener('pageshow', function (e) {
    var marks = load(READ_KEY, {}), sz = load(SIZE_KEY, null);
    if (!e.persisted || (JSON.stringify(marks) === JSON.stringify(readMap) && sz === size)) return;
    var y = window.scrollY;
    readMap = marks; size = sz; applySize(); route();
    window.scrollTo(0, y);
  });

  // ── PWA: install (offline — в assets/view.js) ──────────────────────────────────
  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var installPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installPrompt = e;
    renderInstall();
  });
  window.addEventListener('appinstalled', function () {
    installPrompt = null;
    toast('Приложение установлено');
    renderInstall();
  });
  function renderInstall() {
    var old = document.getElementById('install-btn');
    if (old) old.remove();
    if (!installPrompt || standalone) return;
    var btn = el('button', { id: 'install-btn', class: 'install', type: 'button', text: 'Установить приложение' });
    btn.addEventListener('click', function () {
      installPrompt.prompt();
      installPrompt.userChoice.then(function () { installPrompt = null; renderInstall(); });
    });
    document.querySelector('.top').appendChild(btn);
  }
  // iPhone/iPad: Safari has no install button — show how to add to the home screen.
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && !standalone) {
    var hint = document.getElementById('install-hint');
    hint.textContent = 'Чтобы читать без интернета, добавьте сайт на экран «Домой»: кнопка «Поделиться» → «На экран „Домой“».';
    hint.hidden = false;
  }
})();
