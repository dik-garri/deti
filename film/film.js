/* Вид «Мульт»: рисует карту из готовых кадров. Всё остальное (история, поиск, отметки, возраст) — karta/app.js.
   Раскладка дороги под ширину экрана, местности одна под другой, подгрузка при подходе к экрану.
   Данные — lands.js и sizes.js: их и картинки собирает tools/film.sh из мастерской designs/karta-film. */
window.KARTA_FILM = (function () {
  'use strict';
  var ALLLANDS = window.KARTA_LANDS, M = window.KARTA_SIZES, map, LANDS, isRead, next, onshow, look = null, wait = 0, reach = .35;
  var PAGE_MIN = 360, PAGE_MAX = 460, TINT = { sand: '#dca66c', grass: '#8ea650', mud: '#ab8a5a', stone: '#cdb898', water: '#5f97a2' };

  function plural(n) { var d = n % 10, h = n % 100; return d === 1 && h !== 11 ? 'история' : d >= 2 && d <= 4 && (h < 10 || h >= 20) ? 'истории' : 'историй'; }
  function r1(n) { return Math.round(n * 10) / 10; }
  function lerp(a, b, t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return a + (b - a) * t; }
  function rng(seed) { var a = seed * 7919 + 13; return function () { a = (a * 16807) % 2147483647; return (a & 0xfffffff) / 0x10000000; }; }
  function bez(b, t) { var u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; return [A * b[0] + B * b[2] + C * b[4] + D * b[6], A * b[1] + B * b[3] + C * b[5] + D * b[7]]; }

  // ── Раскладка: всё в css-точках сцены шириной W ──
  function plan(real) {
    var narrow = real < 640, W = narrow ? Math.max(PAGE_MIN, Math.min(PAGE_MAX, real)) : Math.min(1600, real), hz = narrow ? 1 : Math.min(1, W / 1040), P = { W: W, z: real / W, narrow: narrow, hz: hz, lands: [], path: [], stops: [] };
    var y = 0, prev = null, len = 0, edge = narrow ? 46 : 52;
    function to(x, y1, dx, dy) {
      if (prev) {
        var ax = Math.abs(x - prev[0]) * .55, ay = Math.abs(y1 - prev[1]) * .55, b = [prev[0], prev[1], prev[0] + prev[2] * ax, prev[1] + prev[3] * ay, x - dx * ax, y1 - dy * ay, x, y1], n = Math.max(6, Math.round((Math.abs(x - prev[0]) + Math.abs(y1 - prev[1])) / 7));
        for (var j = 1; j <= n; j++) { var q = bez(b, j / n), l = P.path[P.path.length - 1]; len += Math.hypot(q[0] - l[0], q[1] - l[1]); P.path.push([q[0], q[1], len]); }
      } else P.path.push([x, y1, 0]);
      prev = [x, y1, dx, dy];
    }
    LANDS.forEach(function (L, li) {
      var hero = narrow ? L.heroM : L.hero, over = li ? hero.over * hz : 0, n = L.list.length, nx = LANDS[li + 1], side = L.enter, want = nx ? nx.enter : 0, A = { L: L, i: li, top: y, hy: y - over, hero: hero, hh: hero.h * hz, over: over, stops: [], rows: [] }, ry = y - over + hero.row * hz, ex = function (s) { return s < 0 ? edge : W - edge; }, rnd = rng(li + 3);
      function stop(s, x, yy, dx, dy, sd) { to(x, yy, dx, dy); var o = { s: s, x: x, y: yy, at: len, side: sd, land: li, first: P.stops.length ? P.stops[P.stops.length - 1].at : 0 }; A.stops.push(o); P.stops.push(o); }
      if (!prev) to(ex(side) + 16 * side, -30, 0, 1); else if (!narrow || prev[0] !== ex(side)) to(ex(side), y + (hero.lane && !narrow ? -76 : 10), 0, 1);
      if (hero.lane) { to(W / 2, y - over + hero.lane * hz, 0, 1); to(W / 2, ry - 120, 0, 1); }      // lane: дорога сворачивает на середину кадра и идёт прямо вниз (Красное море)
      else to(ex(side) + (narrow ? 4 * side : 0), ry - (narrow ? 200 : 190), 0, 1);
      if (hero.lane && n === 1) { stop(L.list[0], narrow ? W / 2 - 70 : W / 2, ry, 0, 1, narrow ? -1 : 0); A.rows.push(ry); side = want || side; A.ground = ry + (narrow ? 150 : 196); }
      else if (narrow) {
        var run = 0, yy = ry; L.list.forEach(function (s, j) {
          if (run >= 3) { side = -side; run = 0; yy += 26; }
          if (s === next && j) yy += 106; else if (s === next) yy += 20;
          stop(s, side < 0 ? 62 + (run % 2 ? 14 : 0) : W - 62 - (run % 2 ? 14 : 0), yy, 0, 1, side); A.rows.push(yy); yy += 116; run++;
        });
        yy -= 116; if (want && side !== want) { side = want; yy += 130; to(ex(side), yy + 20, 0, 1); }
        A.ground = yy + 120;
      } else {
        var mx = 70, cols = Math.max(3, Math.min(6, Math.floor((W - 2 * mx) / 184))), rows = Math.ceil(n / cols); if (want && (rows % 2 ? -side : side) !== want && rows < n) rows++;
        for (var q = 0, at = 0; q < rows; q++) {
          var k = Math.floor(n / rows) + (q < n % rows ? 1 : 0), cw = (W - 2 * mx) / k, dir = -side, yr = ry + q * 232; A.rows.push(yr);
          if (q) to(side < 0 ? 46 : W - 46, yr - 116, 0, 1);
          for (var j = 0; j < k; j++) { var u = mx + (j + .5) * cw; stop(L.list[at++], dir > 0 ? u : W - u, yr + (k > 1 ? Math.sin(j * 2.2 + q * 1.4 + li) * 13 : 0), dir, 0, 0); }
          side = dir;
        }
        yr = A.rows[rows - 1]; if (want && side !== want) { to(side < 0 ? 46 : W - 46, yr + 110, 0, 1); side = want; to(ex(side), yr + 330, 0, 1); yr += 200; }
        A.ground = yr + 196;
      }
      var e = narrow ? L.endM : L.end; A.end = e; A.bottom = e ? A.ground - e.from + e.h : A.ground + (nx ? 40 : 0); if (e) A.ey = A.ground - e.from; y = Math.round(A.bottom); A.bottom = y; P.lands.push(A);
    });
    var last = P.lands[P.lands.length - 1], gate = last && last.hero.gate;      // gate: дорога не уходит за край, а кончается у ворот в кадре — [x от середины, y в кадре] (Новый Иерусалим)
    if (prev && gate) { prev = [prev[0], prev[1], W / 2 + gate[0] * hz < prev[0] ? -1 : 1, 0]; to(W / 2 + gate[0] * hz, last.hy + gate[1] * hz, 0, -1); }
    else if (prev) to(prev[2] || prev[0] > W / 2 ? (prev[0] > W / 2 ? W - 46 : 46) : prev[0], y + 40, 0, 1);
    P.H = y; P.next = P.stops.find(function (o) { return o.s === next; });
    // пройденное: отрезок дороги до каждой прочитанной остановки; перед следующей лента чуть выходит вперёд
    P.done = []; P.stops.forEach(function (o, i) { if (!isRead(o.s.id)) return; var l = P.done[P.done.length - 1]; if (l && l[1] >= o.first - 1) l[1] = o.at; else P.done.push([i ? o.first : -99, o.at]); });
    if (P.next) P.done.forEach(function (r) { if (Math.abs(r[1] - P.next.first) < 1) r[1] += Math.min(70, (P.next.at - P.next.first) * .34); });
    if (gate && !next && P.done.length) P.done[P.done.length - 1][1] = len;
    P.lands.forEach(function (A) { A.props = scatter(P, A); });
    return P;
  }
  function point(P, s) { var a = 0, b = P.path.length - 1; while (b - a > 1) { var m = (a + b) >> 1; if (P.path[m][2] < s) a = m; else b = m; } return P.path[b]; }

  // Фигурки: каждая ищет самое свободное место между дорогой, медальонами и подписями
  function scatter(P, A) {
    var W = P.W, nar = P.narrow, R = rng(A.i * 31 + 7), out = [], box = [], y0 = A.hy + A.hh - A.hero.fade * P.hz * .45, y1 = A.ground - (A.end ? 26 : 6), list = A.L.props; if (y1 - y0 < 60) return out;
    A.stops.forEach(function (o) { box.push([o.x - 54, o.y - 54, o.x + 54, o.y + 54]); if (nar) box.push(o.side < 0 ? [o.x, o.y - 30, o.x + 245, o.y + 30] : [o.x - 245, o.y - 30, o.x, o.y + 30]); else box.push([o.x - 88, o.y + 40, o.x + 88, o.y + 104]); });
    var N = P.lands[A.i + 1]; if (N) { var tt = N.hero.title, tx = W / 2 + tt[0], ty = N.hy + tt[1]; box.push([tx - tt[2] * 2.2, ty - 4, tx + tt[2] * 2.2, ty + tt[2] + 34]); }      // не под названием следующей местности
    if (P.next && P.next.land === A.i) { var t = walker(P); box.push([t[0] - 40, t[1] - 120, t[0] + 60, t[1] + 14]); }
    var road = P.path.filter(function (p, i) { return i % 3 === 0 && p[1] > A.top - 60 && p[1] < A.bottom + 60; }), want = Math.round(W * (y1 - y0) / (nar ? 40000 : 47000) * (A.L.more || 1));      // more: во сколько раз больше фигурок, чем обычно
    for (var i = 0; i < want; i++) {
      var d = list[i % list.length], m = M[A.L.key + '/' + d[0]]; if (!m) continue; var s = nar ? d[2] : d[1], l = m.ax * s, h = m.ay * s, r = Math.min((m.w - m.ax) * s, l * 1.9), low = A.end ? y1 : y1 - (m.h - m.ay) * s, best = null;
      for (var k = 0; k < 260; k++) {
        var x = 6 + l * .8 + R() * (W - 12 - l * .8 - r), y = Math.max(y0, y0 + h * .4) + R() * (low - Math.max(y0, y0 + h * .4)), b = [x - l, y - h, x + r, y + 8], g = 60;
        box.forEach(function (c) { g = Math.min(g, Math.max(c[0] - b[2], b[0] - c[2], c[1] - b[3], b[1] - c[3])); }); if (g < 3) continue;
        road.forEach(function (p) { var w = 24; g = Math.min(g, Math.max(p[0] - w - b[2], b[0] - p[0] - w, p[1] - w - b[3], (b[1] + h * .25) - p[1] - w)); }); if (g < 3) continue;
        g += R() * 14; if (!best || g > best[0]) best = [g, x, y, b];
      }
      if (best) { box.push(best[3]); out.push({ n: A.L.key + '/' + d[0], x: best[1], y: best[2], s: s }); }
    }
    return out.sort(function (a, b) { return a.y - b.y; });
  }
  function walker(P) { var o = P.next, L = o.at - o.first; return point(P, o.at - (o.first ? Math.min(P.narrow ? 82 : 112, L * (P.narrow ? .37 : .5)) : 112)); }

  // ── Картинки ──
  function mask(a, b, h) { var e = [[0, 0], [.2, .06], [.4, .26], [.6, .6], [.8, .9], [1, 1]], g = []; if (a) e.forEach(function (q) { g.push('rgba(0,0,0,' + q[1] + ') ' + r1(q[0] * a) + 'px'); }); else g.push('#000 0'); if (b) e.slice().reverse().forEach(function (q) { g.push('rgba(0,0,0,' + q[1] + ') ' + r1(h - q[0] * b) + 'px'); }); else g.push('#000 100%'); g = 'linear-gradient(' + g.join(',') + ')'; return '-webkit-mask-image:' + g + ';mask-image:' + g + ';'; }
  function sprite(n, x, y, s, cls) { var m = M[n]; if (!m) return ''; return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="img/' + n + '.webp" alt="" decoding="async" width="' + r1(m.w * s) + '" height="' + r1(m.h * s) + '" style="left:' + r1(x - m.ax * s) + 'px;top:' + r1(y - m.ay * s) + 'px">'; }
  function coin(n, cls) { var m = M[n]; if (!m) return ''; var k = 41 / m.u; return '<img class="' + cls + '" src="img/' + n + '.webp" alt="" decoding="async" width="' + r1(m.w * k) + '" height="' + r1(m.h * k) + '" style="left:' + r1(46 - m.ax * k) + 'px;top:' + r1(46 - m.ay * k) + 'px">'; }

  function back(P, A) {
    var L = A.L, nar = P.narrow, m = nar ? '-m' : '', fw = nar ? 600 : 1600, W = P.W, hw = fw * P.hz, gy = A.hy + A.hh - A.hero.fade * P.hz, o = '';
    o += '<div class="soil" style="top:' + r1(gy) + 'px;height:' + r1((A.end ? A.ground : A.bottom) - gy + (A.end ? 0 : 1)) + 'px;background:' + TINT[L.ground] + ' url(img/common/' + L.ground + '-' + L.light + m + '.webp) 50% 0/' + fw + 'px auto repeat"></div>';
    if (A.end) o += '<img src="img/' + L.key + '/end' + m + '.webp" alt="" decoding="async" width="' + fw + '" height="' + A.end.h + '" style="left:' + r1((W - fw) / 2) + 'px;top:' + r1(A.ey) + 'px;' + mask(A.end.from, 0, A.end.h) + '">';
    return o + '<img src="img/' + L.key + '/hero' + m + '.webp" alt="" decoding="async" fetchpriority="high" width="' + r1(hw) + '" height="' + r1(A.hh) + '" style="left:' + r1((W - hw) / 2) + 'px;top:' + r1(A.hy) + 'px;' + mask(A.over, A.hero.fade * P.hz, A.hh) + '">';
  }
  function front(P, A) {
    var L = A.L, t = A.hero.title, hz = P.hz, fs = Math.max(P.narrow ? 0 : 54, t[2] * hz), tw = P.narrow ? 150 : Math.max(150, L.name.length * fs * .2 + 14), tx = Math.max(tw, Math.min(P.W - 190, P.W / 2 + t[0] * (P.narrow ? 1 : P.W < 1180 ? P.W / 1180 : 1))), read = L.list.filter(function (s) { return isRead(s.id); }).length, li = L.light;
    var o = '<canvas aria-hidden="true"></canvas>' + A.props.map(function (p) { return sprite(p.n, p.x, p.y, p.s); }).join('');
    o += '<header class="ftitle' + (L.ink ? ' ' + L.ink : '') + '" style="left:' + r1(tx - 230) + 'px;top:' + r1(A.hy + t[1] * hz - (fs - t[2] * hz) * 1.6) + 'px"><h2 id="h-' + L.key + '" tabindex="-1" style="font-size:' + r1(fs) + 'px">' + L.name + '</h2><p>' + (read ? 'Прочитано ' + read + ' из ' + L.list.length : L.list.length + ' ' + plural(L.list.length)) + '</p></header>';
    if (P.next && P.next.land === A.i) { var w = walker(P); o += sprite('common/traveller-' + li, w[0], w[1] + 12, P.narrow ? .72 : .9, 'man'); }
    A.stops.forEach(function (p) {
      var st = isRead(p.s.id) ? 'read' : p === P.next ? 'next' : '';
      o += '<a class="fstop ' + st + (p.side > 0 ? ' left' : '') + '" data-id="' + p.s.id + '" href="#/s/' + p.s.id + '" style="left:' + r1(p.x) + 'px;top:' + r1(p.y) + 'px"><span class="fdisc">' + coin('common/ring' + (st ? '-' + st : ''), 'ring') + coin(L.key + '/i/' + (p.s.art || p.s.id), 'pic') + (st === 'read' ? '<img src="img/common/check.webp" width="36" height="36" style="left:66px;top:-3px" alt="прочитано">' : '') + '</span><span class="fname">' + p.s.title + '</span></a>';
    });
    return o;
  }

  // ── Дорога одной местности: кусок общей непрерывной линии ──
  // Считается в отдельном потоке (road.js), страница её не ждёт. Возвращает отмену.
  function paint(P, A, cv) {
    cv.style.top = A.top + 'px';
    var nx = P.lands[A.i + 1], pv = P.lands[A.i - 1], row = A.rows[0], k = Math.min(P.narrow ? 2 : 1.6, Math.max(1.5, (window.devicePixelRatio || 1) * P.z)), pal = window.road.pal;
    var y0 = A.top, y1 = A.bottom, far = .74, a = pv ? 90 : 0;
    return window.road.later(cv, { W: P.W, y0: y0, H: y1 - y0, k: k, path: P.path.filter(function (p) { return p[1] > y0 - 90 && p[1] < y1 + 90; }), done: P.done,
      width: function (y) { return y < row ? lerp(pv ? far : .6, 1, (y - y0) / (row - y0 - 60)) : nx ? lerp(1, far, (y - A.ground) / (y1 - A.ground)) : 1; },
      fade: function (y) { return pv ? 1 : lerp(0, 1, (y - y0 - 40) / 190); }, haze: function (y) { return pv ? 0 : lerp(.6, 0, (y - y0) / 260); },
      pal: function (y) { if (pv && y < y0 + a) return pal(pv.L.road, A.L.road, .5 + (y - y0) / a / 2); if (nx && y > y1 - 160) return pal(A.L.road, nx.L.road, (y - y1 + 160) / 320); return pal(A.L.road, A.L.road, 0); } });
  }

  // ── Сборка и подгрузка ──
  // Местности появляются не здесь, а в look(): его вызывают, когда страница уже прокручена к нужному месту.
  // o: map — куда рисовать, regions — [{key, list}], isRead(id), next — следующая история, onshow() — местность дорисована
  function draw(o) {
    map = o.map; isRead = o.isRead; next = o.next; onshow = o.onshow;
    LANDS = o.regions.map(function (r) { var L = Object.create(ALLLANDS.filter(function (l) { return l.key === r.key; })[0]); L.list = r.list; return L; });
    var P = plan(map.clientWidth);
    map.className = 'map film ' + (P.narrow ? 'narrow' : 'wide'); map.style.height = Math.round(P.H * P.z) + 'px';
    map.innerHTML = '<div class="stage" style="width:' + P.W + 'px;height:' + P.H + 'px;' + (P.z === 1 ? '' : 'transform:scale(' + P.z + ')') + '"><div class="back">' + P.lands.map(function (A) { return '<div data-i="' + A.i + '"></div>'; }).join('') + '</div><div class="front">' + P.lands.map(function (A) { return '<section aria-label="' + A.L.name + '"></section>'; }).join('') + '</div>' + P.lands.map(function (A) { return '<i class="spy" id="land-' + A.L.key + '" data-i="' + A.i + '" style="top:' + A.top + 'px;height:' + (A.bottom - A.top) + 'px;background:' + TINT[A.L.ground] + '"></i>'; }).join('') + '</div>';
    var bk = map.querySelectorAll('.back > div'), fr = map.querySelectorAll('.front > section'), on = {}, stop = {};
    // место под местность занято заранее (.spy), сама она собирается за полтора экрана до появления; далёкие холсты освобождают память
    // подпись в две строки оставляет пустое поле справа — ужимаем плашку по тексту. Сначала меряем все, потом меняем: иначе раскладка считается на каждую подпись
    function snug(root) {
      var all = [].slice.call(root.querySelectorAll('.fname')); all.forEach(function (n) { n.style.width = ''; });
      all.map(function (n) { var g = document.createRange(); g.selectNodeContents(n); return Math.ceil(g.getBoundingClientRect().width / P.z) + 23; }).forEach(function (w, i) { all[i].style.width = w + 'px'; });
    }
    if (document.fonts) document.fonts.load('700 21px "Yanone Kaffeesatz"', 'Ной Noah').then(function () { snug(map); });
    function show(i, near) {
        var A = P.lands[i], cv;
        if (near) { if (!on[i]) { on[i] = 1; bk[i].innerHTML = back(P, A); fr[i].innerHTML = front(P, A); snug(fr[i]); onshow(); } cv = fr[i].querySelector('canvas'); if (!stop[i]) stop[i] = paint(P, A, cv); }
        else if (stop[i]) { cv = fr[i].querySelector('canvas'); stop[i](); stop[i] = null; cv.width = cv.height = 0; }
    }
    var spies = [].slice.call(map.querySelectorAll('.spy'));
    if (look && look.stop) look.stop(); // прежняя карта: её дороги больше не нужны
    look = function () {
      if (!map.clientWidth) return; var h = window.innerHeight;
      // ближние к середине экрана — первыми: их картинки и дорога нужнее
      spies.map(function (s, i) { var r = s.getBoundingClientRect(); return { i: i, near: r.top < h * (1 + reach) && r.bottom > -h * reach, far: Math.max(r.top - h / 2, h / 2 - r.bottom) }; })
        .sort(function (a, b) { return a.far - b.far; }).forEach(function (l) { show(l.i, l.near); });
    };
    look.stop = function () { Object.keys(stop).forEach(function (i) { if (stop[i]) stop[i](); }); };
    return { stops: P.stops.map(function (p) { return { y: p.y * P.z }; }), lands: P.lands.map(function (A) { return { top: A.top * P.z, h: (A.bottom - A.top) * P.z }; }) };
  }
  window.addEventListener('scroll', function () { if (!wait) wait = setTimeout(function () { wait = 0; if (look) look(); }, 80); }, { passive: true });

  // Сначала только то, что на экране, без соседей; запас в полтора экрана — когда видимое загрузилось
  function widen() { reach = 1.5; if (look) look(); }
  if (document.readyState === 'complete') widen(); else window.addEventListener('load', widen);

  // Кадр местности лентой — над историей
  function vista(key) { return '<div class="fvista" style="background-image:url(img/' + key + '/hero.webp)"></div>'; }
  return {
    draw: draw, look: function () { if (look) look(); }, vista: vista,
    story: function (key, id) { return '<img src="img/' + key + '/i/' + id + '.webp" alt="" decoding="async" loading="lazy">'; },
    land: function (key) { return '<img src="img/' + key + '/thumb.webp" alt="" decoding="async" loading="lazy">'; },
    soil: function (key) { var L = ALLLANDS.filter(function (l) { return l.key === key; })[0]; return '<div class="fsoil" style="background-image:url(img/common/' + L.ground + '-' + L.light + '.webp)"></div>'; }
  };
})();
