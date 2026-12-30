// Общее для всех видов сайта: какой вид открыть, переключатель, офлайн и обновление после сна.
// Подключается первым в <head> каждого вида: <script src="…/assets/view.js" data-view="<id>"></script>
// Новый вид = своя папка + строка в VIEWS + файлы в SHELL (sw.js).
(function () {
  'use strict';
  var VIEWS = [
    { id: 'list', name: 'Список', path: '' },
    { id: 'map', name: 'Карта', path: 'karta/' }
  ];
  var KEY = 'bible-kids:view:v1';
  var GUIDE = /#\/rasskazchiku(?:\/(\w+))?/; // памятка живёт в списке; хвост — вид, из которого пришли
  var me = document.currentScript, own = me.getAttribute('data-view');
  var root = new URL('../', me.src).href;

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(id) { try { localStorage.setItem(KEY, id); } catch (e) { /* без хранения */ } }
  function other(id) { return VIEWS.filter(function (v) { return v.id === id && id !== own; })[0]; }
  function url(v) { return root + v.path + (location.protocol === 'file:' ? 'index.html' : '') + location.hash; }
  function onGuide() { return GUIDE.test(location.hash); }

  // Переадресует только корень сайта, поэтому петли быть не может. По кнопке «Назад» не переадресуем:
  // показываем ту страницу, на которую вернулись, и запоминаем её вид.
  function cameBack() { if (saved() && !onGuide()) save(own); }
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var target = own === 'list' && !onGuide() && other(saved());
  var leaving = false;
  if (nav && nav.type === 'back_forward') cameBack();
  else if (target) {
    leaving = true;
    document.documentElement.style.display = 'none'; // чтобы список не мелькнул
    location.replace(url(target));
  }
  addEventListener('pageshow', function (e) { if (e.persisted) cameBack(); });

  function links() {
    document.querySelectorAll('[data-views] a').forEach(function (a) { a.href = url(other(a.getAttribute('data-to'))); });
  }
  addEventListener('hashchange', function (e) {
    var from = e.oldURL.match(GUIDE), back = from && !onGuide() && other(from[1] || saved());
    if (back) { e.stopImmediatePropagation(); location.replace(url(back)); return; } // из памятки — в свой вид
    links();
  });

  // Заполняет все элементы [data-views] на странице.
  function mount() {
    document.querySelectorAll('[data-views]').forEach(function (box) {
      VIEWS.forEach(function (v) {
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
    addEventListener('load', function () {
      navigator.serviceWorker.register(root + 'sw.js').catch(function () { /* без офлайна */ });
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

  window.BibleView = { mount: mount, leaving: leaving };
})();
