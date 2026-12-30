/* Дорога по песку. Тропа не нарисована заранее: для любой ширины экрана считаем её рельеф (колея, валики, следы, складки ленты)
   и освещаем тем же низким солнцем, что и кадр из Blender. Выходит полупрозрачный холст, который ложится на фон и на его тени.
   road(canvas, {W, y0, H, k, path, done, width(y), haze(y), fade(y), pal(y)}) — холст показывает кусок общей дороги от y0 высотой H.
   path — [x, y, длина от начала], done — пройденные отрезки [от, до] по длине. Соседние холсты сходятся точно: шум привязан к длине и месту на карте. */
(function () {
  'use strict';
  var LX = -.80, LY = -.13, LZ = .46;                       // солнце: слева, чуть сверху экрана, низко

  function hash(i, j) { var n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); }
  function noise(x, y) { var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v - .5; }
  function step(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  // Грунты: цвет утоптанной земли и её плотность, цвет тени, цвет света, глубина колеи, следы
  var PAL = { sand: [248, 214, 164, .34, 118, 66, 66, 255, 226, 172, 1, 1], grass: [193, 148, 98, .86, 62, 48, 36, 244, 220, 160, 1, .9], mud: [176, 128, 84, .70, 66, 42, 36, 236, 204, 156, 1.1, 1.1], stone: [232, 214, 184, .50, 92, 74, 78, 255, 240, 212, .55, .25], water: [226, 246, 244, .42, 36, 84, 100, 250, 255, 250, .35, 0] };

  window.road = function (cv, o) {
    var k = o.k, w = cv.width = Math.round(o.W * k), hh = cv.height = Math.round(o.H * k), pad = 6, h = hh + pad * 2, n = w * h, Y0 = o.y0 - pad / k, g = cv.getContext('2d'), p = o.path, dn = o.done;
    cv.style.width = o.W + 'px'; cv.style.height = o.H + 'px';
    var D = new Float32Array(n).fill(1e3), S = new Float32Array(n), Z = new Float32Array(n), RZ = new Float32Array(n), RA = new Float32Array(n), i, x, y, q;
    // 1. для каждой точки рядом с дорогой: расстояние до оси со знаком и место вдоль неё
    var A = new Float32Array(n).fill(1e3);
    for (i = 1; i < p.length; i++) {
      var a = p[i - 1], b = p[i], ax = a[0] * k, ay = (a[1] - Y0) * k, dx = b[0] * k - ax, dy = (b[1] - Y0) * k - ay, L = Math.hypot(dx, dy) || 1, r = 34 * k * o.width(a[1]);
      var x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, ax + dx) + r)), y0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, ay + dy) + r));
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
        var px = x - ax, py = y - ay, t = (px * dx + py * dy) / (L * L); t = t < 0 ? 0 : t > 1 ? 1 : t; var ex = px - dx * t, ey = py - dy * t, d = Math.sqrt(ex * ex + ey * ey); q = y * w + x;
        if (d < A[q]) { A[q] = d; D[q] = (dx * ey - dy * ex > 0 ? d : -d) / k; S[q] = a[2] + (b[2] - a[2]) * t; }
      }
    }
    // 2. высоты: тропа вдавлена, по краям валики, посередине следы
    function tailOf(s) { for (var j = 0; j < dn.length; j++) if (s > dn[j][0] - 2 && s < dn[j][1] + 16) return s - dn[j][1]; return 1e3; }
    for (q = 0; q < n; q++) {
      if (A[q] > 900) continue; y = (q / w | 0) / k + Y0; x = (q % w) / k; var W = o.width(y), pl = o.pal(y), s = S[q], d0 = D[q] / W, wob = noise(s / 37, 3) * 6 + noise(s / 12, 9) * 1.6, e = Math.abs(d0 + noise(s / 41, 5) * 5), hw = 14.5 + wob * .8;
      var z = -3.0 * (1 - step(hw - 7, hw + 2.5, e)) + (1.15 + noise(s / 17, 7) * 1.6) * Math.exp(-Math.pow((e - hw - 4) / 4.6, 2)); z += noise(x / 7 / W, y / 6 / W) * 1.3 * (1 - step(hw, hw + 10, e)) + noise(x / 2.1, y / 1.9) * .5 * (1 - step(hw - 2, hw + 8, e));
      for (var m = 0; m < 2; m++) { var c = Math.floor(s / 29 + m * .5), ss = (s / 29 + m * .5 - c - .5 + (hash(c, m + 4) - .5) * .22) * 29, off = (m ? 5.4 : -5.4) + (hash(c, m) - .5) * 3, u = ss / 5.8, v = (d0 - off) / 2.9, f = u * u + v * v; if (f < 2.6) z -= pl[11] * (1.5 + hash(c, m + 8) * .7) * Math.exp(-f * f * 1.1) - .35 * Math.exp(-Math.pow(f - 1.7, 2) * 5); }
      Z[q] = z * W * pl[10];
      // лента: лежит волнами, края чуть загнуты, хвост раздвоен
      var tl = tailOf(S[q]); if (tl < 16) {
        var rw = 10.2, mid = Math.sin(s / 47) * 2.2 + Math.sin(s / 19 + 1) * .9, dr = d0 - mid, tail = tl / W, cutn = tail > -12 ? (1 - Math.abs(dr) / rw) * 11 - 2 : -99, al = step(rw + .7, rw - .5, Math.abs(dr)) * (tail > -14 ? step(1, -1, tail + cutn) : 1);
        RA[q] = al; var fold = Math.sin(s / 7.6 + Math.sin(s / 31) * 2.4 + dr * .13) * 1.15 + Math.sin(s / 3.9 + dr * .22 + Math.sin(s / 17) * 3) * .45; RZ[q] = (fold * (.65 + .35 * Math.cos(dr / rw * 1.4)) + 1.6 * step(rw - 3, rw, Math.abs(dr)) + 3.4) * W;
      }
    }
    // 3. свет
    var im = g.createImageData(w, h), px_ = im.data, sh = Math.round(3.2 * k), shy = Math.round(-.4 * k);
    for (y = 1; y < h - 1; y++) {
      var fog = o.haze(y / k + Y0), pl = o.pal(y / k + Y0), ww = o.width(y / k + Y0), rib = dn.length, ap = o.fade(y / k + Y0);
      for (x = 1; x < w - 1; x++) {
        q = y * w + x; if (A[q] > 900) continue; var dd = Math.abs(D[q]) / ww, edge = 1 - step(23, 33, dd);
        var nx = (Z[q - 1] - Z[q + 1]) * k / 2, ny = (Z[q - w] - Z[q + w]) * k / 2, l = (nx * LX + ny * LY + LZ) / LZ / Math.sqrt(1 + nx * nx + ny * ny); l = l < 0 ? 0 : l;
        var R, G, B, a1, pack = (1 - step(8, 21, dd)) * pl[3];          // утоптанная земля
        if (l < 1) { a1 = Math.min(.74, (1 - l) * .60); R = pl[4]; G = pl[5]; B = pl[6]; } else { a1 = Math.min(.62, (l - 1) * .52); R = pl[7]; G = pl[8]; B = pl[9]; }
        var a0 = pack * (1 - a1); R = R * a1 + pl[0] * a0; G = G * a1 + pl[1] * a0; B = B * a1 + pl[2] * a0; var al2 = a1 + a0; if (al2 > 0) { R /= al2; G /= al2; B /= al2; } al2 *= edge;
        if (rib) {
          var sx = x - sh, sq = (y - shy) * w + sx, sd = sx >= 0 && sq < n && sq >= 0 ? RA[sq] : 0; if (sd) { sd *= .50; var o2 = sd + al2 * (1 - sd); R = (84 * sd + R * al2 * (1 - sd)) / o2; G = (40 * sd + G * al2 * (1 - sd)) / o2; B = (52 * sd + B * al2 * (1 - sd)) / o2; al2 = o2; }
          var ra = RA[q]; if (ra > 0) {
            var rx = ra > .9 ? (RZ[q - 1] - RZ[q + 1]) * k / 2 : 0, ry = ra > .9 ? (RZ[q - w] - RZ[q + w]) * k / 2 : 0, rl = (rx * LX + ry * LY + LZ) / LZ / Math.sqrt(1 + rx * rx + ry * ry); rl = Math.max(.34, Math.min(1.75, .28 + rl * .72));
            var sv = S[q], dr2 = D[q] / ww - Math.sin(sv / 47) * 2.2 - Math.sin(sv / 19 + 1) * .9, gold = step(6.6, 7.1, Math.abs(dr2)) * step(8.9, 8.4, Math.abs(dr2)), we = 1 + .07 * Math.sin(sv * 3.1) * Math.sin(dr2 * 3.3), hi = Math.max(0, rl - 1.15) * 60;
            var r3 = (196 * (1 - gold) + 236 * gold) * rl * we + hi, g3 = (44 * (1 - gold) + 170 * gold) * rl * we + hi * .7, b3 = (36 * (1 - gold) + 84 * gold) * rl * we + hi * .4 + (rl < 1 ? (1 - rl) * 26 : 0);
            var o3 = ra + al2 * (1 - ra); R = (Math.min(255, r3) * ra + R * al2 * (1 - ra)) / o3; G = (Math.min(255, g3) * ra + G * al2 * (1 - ra)) / o3; B = (Math.min(255, b3) * ra + B * al2 * (1 - ra)) / o3; al2 = o3;
          }
        }
        q *= 4; px_[q] = R * (1 - fog) + 250 * fog; px_[q + 1] = G * (1 - fog) + 226 * fog; px_[q + 2] = B * (1 - fog) + 190 * fog; px_[q + 3] = al2 * ap * 255;
      }
    }
    g.putImageData(im, 0, -pad);
  };
  window.road.pal = function (a, b, t) { a = PAL[a]; b = PAL[b]; if (a === b) return a; t = step(0, 1, t); return a.map(function (v, i) { return v + (b[i] - v) * t; }); };
})();
