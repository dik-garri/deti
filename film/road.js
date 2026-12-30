/* Дорога по песку. Тропа не нарисована заранее: для любой ширины экрана считаем её рельеф (колея, валики, следы, складки ленты)
   и освещаем тем же низким солнцем, что и кадр из Blender. Выходит полупрозрачный холст, который ложится на фон и на его тени.
   road(canvas, {W, y0, H, k, path, done, width(y), haze(y), fade(y), pal(y)}) — холст показывает кусок общей дороги от y0 высотой H.
   path — [x, y, длина от начала], done — пройденные отрезки [от, до] по длине. Соседние холсты сходятся точно: шум привязан к длине и месту на карте.
   road.later(canvas, o) — то же, но не задерживая страницу: счёт идёт в отдельном потоке (Worker из текста этой же функции, без похода в сеть), полоса за полосой;
   где потока нет — короткими порциями здесь же. Возвращает функцию отмены. */
(function road() {
  'use strict';
  var LX = -.80, LY = -.13, LZ = .46;                       // солнце: слева, чуть сверху экрана, низко
  var BAND = 160, SPARE = 2;                                // высота полосы в точках холста и запас строк сверху и снизу: свет смотрит на соседей

  function hash(i, j) { var n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); }
  function step(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  // Случайные числа запоминаем: синус на каждую точку — самое дорогое во всём счёте
  var known = [];
  function rnd(i, j) { var t = known[j] || (known[j] = []), v = t[i]; return v === undefined ? (t[i] = hash(i, j)) : v; }
  function along(x, j) { var i = Math.floor(x), u = x - i, a = rnd(i, j); u = u * u * (3 - 2 * u); return a + (rnd(i + 1, j) - a) * u - .5; } // шум вдоль дороги
  // Шум по площади: идём по строкам, поэтому помним только два ряда узлов
  function Net() { this.j = null; this.a = []; this.b = []; }
  Net.prototype.row = function (y, last) {
    var j = Math.floor(y), v = y - j, i; this.v = v * v * (3 - 2 * v); if (j === this.j && this.a.length >= last + 2) return;
    this.j = j; this.a.length = this.b.length = 0; for (i = 0; i < last + 2; i++) { this.a.push(hash(i, j)); this.b.push(hash(i, j + 1)); }
  };
  Net.prototype.at = function (x) { var i = Math.floor(x), u = x - i, a = this.a, b = this.b; u = u * u * (3 - 2 * u); return (a[i] * (1 - u) + a[i + 1] * u) * (1 - this.v) + (b[i] * (1 - u) + b[i + 1] * u) * this.v - .5; };

  // Грунты: цвет утоптанной земли и её плотность, цвет тени, цвет света, глубина колеи, следы
  var PAL = { sand: [248, 214, 164, .34, 118, 66, 66, 255, 226, 172, 1, 1], grass: [193, 148, 98, .86, 62, 48, 36, 244, 220, 160, 1, .9], mud: [176, 128, 84, .70, 66, 42, 36, 236, 204, 156, 1.1, 1.1], stone: [232, 214, 184, .50, 92, 74, 78, 255, 240, 212, .55, .25], water: [226, 246, 244, .42, 36, 84, 100, 250, 255, 250, .35, 0] };

  // Задание на полосу холста [from, to): только числа, чтобы его можно было отдать в поток
  function task(o, from, to) {
    var k = o.k, r0 = from - SPARE, h = to - from + SPARE * 2, Y0 = o.y0 + r0 / k, t = { k: k, w: Math.round(o.W * k), h: h, Y0: Y0, done: o.done, path: [], width: [], haze: [], fade: [], pal: [] }, y, i;
    for (y = 0; y < h; y++) { var at = y / k + Y0; t.width.push(o.width(at)); t.haze.push(o.haze(at)); t.fade.push(o.fade(at)); t.pal.push(o.pal(at)); }
    for (i = 1; i < o.path.length; i++) {
      var a = o.path[i - 1], b = o.path[i], w = o.width(a[1]), r = 34 * w + 2 / k;
      if (Math.max(a[1], b[1]) + r >= Y0 && Math.min(a[1], b[1]) - r <= Y0 + h / k) t.path.push([a[0], a[1], a[2], b[0], b[1], b[2], w]);
    }
    return t;
  }

  // Память под полосу одна на все полосы
  var size = 0, D, S, Z, RZ, RA, A;
  function memory(n) { if (n > size) { size = n; D = new Float32Array(n); S = new Float32Array(n); Z = new Float32Array(n); RZ = new Float32Array(n); RA = new Float32Array(n); A = new Float32Array(n); } }
  var fine = new Net(), rough = new Net();

  // Считает полосу; отдаёт точки без запасных строк
  function count(o) {
    var k = o.k, w = o.w, h = o.h, n = w * h, Y0 = o.Y0, p = o.path, dn = o.done, i, x, y, q, out = new Uint8ClampedArray(w * (h - SPARE * 2) * 4);
    if (!p.length) return out;
    memory(n); A.fill(1e6, 0, n); D.fill(1e3, 0, n); S.fill(0, 0, n); Z.fill(0, 0, n); RZ.fill(0, 0, n); RA.fill(0, 0, n);
    // 1. для каждой точки рядом с дорогой: расстояние до оси со знаком и место вдоль неё (в A — квадрат расстояния)
    for (i = 0; i < p.length; i++) {
      var a = p[i], ax = a[0] * k, ay = (a[1] - Y0) * k, dx = a[3] * k - ax, dy = (a[4] - Y0) * k - ay, LL = dx * dx + dy * dy || 1, r = 34 * k * a[6], ds = a[5] - a[2];
      var x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, ax + dx) + r)), y0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, ay + dy) + r));
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
        var px = x - ax, py = y - ay, t = (px * dx + py * dy) / LL; t = t < 0 ? 0 : t > 1 ? 1 : t; var ex = px - dx * t, ey = py - dy * t, d = ex * ex + ey * ey; q = y * w + x;
        if (d < A[q]) { A[q] = d; D[q] = (dx * ey - dy * ex > 0 ? 1 : -1) * Math.sqrt(d) / k; S[q] = a[2] + ds * t; }
      }
    }
    // 2. высоты: тропа вдавлена, по краям валики, посередине следы
    function tailOf(s) { for (var j = 0; j < dn.length; j++) if (s > dn[j][0] - 2 && s < dn[j][1] + 16) return s - dn[j][1]; return 1e3; }
    for (y = 0; y < h; y++) {
      var W = o.width[y], pl = o.pal[y], yy = y / k + Y0; rough.row(yy / 6 / W, Math.ceil(w / k / 7 / W)); fine.row(yy / 1.9, Math.ceil(w / k / 2.1));
      for (x = 0; x < w; x++) {
        q = y * w + x; if (A[q] > 9e5) continue; var xx = x / k, s = S[q], d0 = D[q] / W, wob = along(s / 37, 3) * 6 + along(s / 12, 9) * 1.6, e = Math.abs(d0 + along(s / 41, 5) * 5), hw = 14.5 + wob * .8, bank = (e - hw - 4) / 4.6;
        var z = -3.0 * (1 - step(hw - 7, hw + 2.5, e)) + (1.15 + along(s / 17, 7) * 1.6) * Math.exp(-bank * bank), c1 = 1 - step(hw, hw + 10, e), c2 = 1 - step(hw - 2, hw + 8, e); if (c1) z += rough.at(xx / 7 / W) * 1.3 * c1; if (c2) z += fine.at(xx / 2.1) * .5 * c2;
        if (Math.abs(d0) < 14) for (var m = 0; m < 2; m++) { var c = Math.floor(s / 29 + m * .5), ss = (s / 29 + m * .5 - c - .5 + (rnd(c, m + 4) - .5) * .22) * 29, off = (m ? 5.4 : -5.4) + (rnd(c, m) - .5) * 3, u = ss / 5.8, v = (d0 - off) / 2.9, f = u * u + v * v; if (f < 2.6) z -= pl[11] * (1.5 + rnd(c, m + 8) * .7) * Math.exp(-f * f * 1.1) - .35 * Math.exp(-(f - 1.7) * (f - 1.7) * 5); }
        Z[q] = z * W * pl[10];
        // лента: лежит волнами, края чуть загнуты, хвост раздвоен
        var tl = tailOf(s); if (tl < 16) {
          var rw = 10.2, mid = Math.sin(s / 47) * 2.2 + Math.sin(s / 19 + 1) * .9, dr = d0 - mid, tail = tl / W, cutn = tail > -12 ? (1 - Math.abs(dr) / rw) * 11 - 2 : -99, al = step(rw + .7, rw - .5, Math.abs(dr)) * (tail > -14 ? step(1, -1, tail + cutn) : 1);
          RA[q] = al; if (al > 0) { var fold = Math.sin(s / 7.6 + Math.sin(s / 31) * 2.4 + dr * .13) * 1.15 + Math.sin(s / 3.9 + dr * .22 + Math.sin(s / 17) * 3) * .45; RZ[q] = (fold * (.65 + .35 * Math.cos(dr / rw * 1.4)) + 1.6 * step(rw - 3, rw, Math.abs(dr)) + 3.4) * W; }
        }
      }
    }
    // 3. свет
    var sh = Math.round(3.2 * k), shy = Math.round(-.4 * k), rib = dn.length;
    for (y = SPARE; y < h - SPARE; y++) {
      var fog = o.haze[y], ww = o.width[y], ap = o.fade[y]; pl = o.pal[y];
      for (x = 1; x < w - 1; x++) {
        q = y * w + x; if (A[q] > 9e5) continue; var dd = Math.abs(D[q]) / ww, edge = 1 - step(23, 33, dd); if (!edge) continue;
        var nx = (Z[q - 1] - Z[q + 1]) * k / 2, ny = (Z[q - w] - Z[q + w]) * k / 2, l = (nx * LX + ny * LY + LZ) / LZ / Math.sqrt(1 + nx * nx + ny * ny); l = l < 0 ? 0 : l;
        var R, G, B, a1, pack = (1 - step(8, 21, dd)) * pl[3];          // утоптанная земля
        if (l < 1) { a1 = Math.min(.74, (1 - l) * .60); R = pl[4]; G = pl[5]; B = pl[6]; } else { a1 = Math.min(.62, (l - 1) * .52); R = pl[7]; G = pl[8]; B = pl[9]; }
        var a0 = pack * (1 - a1); R = R * a1 + pl[0] * a0; G = G * a1 + pl[1] * a0; B = B * a1 + pl[2] * a0; var al2 = a1 + a0; if (al2 > 0) { R /= al2; G /= al2; B /= al2; } al2 *= edge;
        if (rib) {
          var sx = x - sh, sd = sx >= 0 ? RA[(y - shy) * w + sx] : 0; if (sd) { sd *= .50; var o2 = sd + al2 * (1 - sd); R = (84 * sd + R * al2 * (1 - sd)) / o2; G = (40 * sd + G * al2 * (1 - sd)) / o2; B = (52 * sd + B * al2 * (1 - sd)) / o2; al2 = o2; }
          var ra = RA[q]; if (ra > 0) {
            var rx = ra > .9 ? (RZ[q - 1] - RZ[q + 1]) * k / 2 : 0, ry = ra > .9 ? (RZ[q - w] - RZ[q + w]) * k / 2 : 0, rl = (rx * LX + ry * LY + LZ) / LZ / Math.sqrt(1 + rx * rx + ry * ry); rl = Math.max(.34, Math.min(1.75, .28 + rl * .72));
            var sv = S[q], dr2 = D[q] / ww - Math.sin(sv / 47) * 2.2 - Math.sin(sv / 19 + 1) * .9, gold = step(6.6, 7.1, Math.abs(dr2)) * step(8.9, 8.4, Math.abs(dr2)), we = 1 + .07 * Math.sin(sv * 3.1) * Math.sin(dr2 * 3.3), hi = Math.max(0, rl - 1.15) * 60;
            var r3 = (196 * (1 - gold) + 236 * gold) * rl * we + hi, g3 = (44 * (1 - gold) + 170 * gold) * rl * we + hi * .7, b3 = (36 * (1 - gold) + 84 * gold) * rl * we + hi * .4 + (rl < 1 ? (1 - rl) * 26 : 0);
            var o3 = ra + al2 * (1 - ra); R = (Math.min(255, r3) * ra + R * al2 * (1 - ra)) / o3; G = (Math.min(255, g3) * ra + G * al2 * (1 - ra)) / o3; B = (Math.min(255, b3) * ra + B * al2 * (1 - ra)) / o3; al2 = o3;
          }
        }
        q = (q - SPARE * w) * 4; out[q] = R * (1 - fog) + 250 * fog; out[q + 1] = G * (1 - fog) + 226 * fog; out[q + 2] = B * (1 - fog) + 190 * fog; out[q + 3] = al2 * ap * 255;
      }
    }
    return out;
  }

  // Мы внутри отдельного потока: пришло задание — ушли точки
  if (typeof window === 'undefined') { self.onmessage = function (e) { var px = count(e.data); self.postMessage(px, [px.buffer]); }; return; }

  var worker = null, jobs = [], busy = null;
  function begin(cv, o) { cv.width = Math.round(o.W * o.k); cv.height = Math.round(o.H * o.k); cv.style.width = o.W + 'px'; cv.style.height = o.H + 'px'; }
  function put(cv, px, y) { cv.getContext('2d').putImageData(new ImageData(px, cv.width, px.length / 4 / cv.width), 0, y); }

  function start() { // поток заводим при первой дороге; не вышло — считаем здесь
    if (worker !== null) return;
    worker = false;
    try { worker = new Worker(URL.createObjectURL(new Blob(['(' + road + ')()'], { type: 'text/javascript' }))); } catch (e) { return; }
    worker.onmessage = function (e) { ready(e.data); };
    worker.onerror = function () { worker = false; if (busy) { var b = busy; ready(count(b.task)); } };
  }
  function ready(px) { var b = busy; busy = null; if (!b.job.off) { put(b.job.cv, px, b.y); if (b.job.y >= b.job.cv.height) b.job.off = true; } next(); }
  function next() {
    while (jobs.length && jobs[0].off) jobs.shift(); if (busy || !jobs.length) return;
    var j = jobs[0], y = j.y, to = Math.min(j.cv.height, y + BAND); j.y = to; busy = { job: j, y: y, task: task(j.o, y, to) };
    if (worker) worker.postMessage(busy.task); else setTimeout(function () { ready(count(busy.task)); }, 0);
  }

  window.road = function (cv, o) { begin(cv, o); for (var y = 0; y < cv.height; y += BAND) put(cv, count(task(o, y, Math.min(cv.height, y + BAND))), y); };
  window.road.later = function (cv, o) { var j = { cv: cv, o: o, y: 0, off: false }; begin(cv, o); start(); jobs.push(j); next(); return function () { j.off = true; }; };
  window.road.pal = function (a, b, t) { a = PAL[a]; b = PAL[b]; if (a === b) return a; t = step(0, 1, t); return a.map(function (v, i) { return v + (b[i] - v) * t; }); };
})();
