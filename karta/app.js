(function () {
  'use strict';
  var ART = window.KARTA_ART, FILM = window.KARTA_FILM; // FILM — вид «Мульт» (film/): тот же код, другая карта и картинки
  var VIEW = window.BibleView, DATA = window.BIBLE_STORIES || { stories: [], catalog: [] }; // assets/view.js
  var STORIES = DATA.stories, T = VIEW.t; // T — надпись на выбранном языке
  var N = STORIES.length, BY_ID = {};
  STORIES.forEach(function (s, i) { s.pos = i; BY_ID[s.id] = s; });
  // Набор рисованных значков большой, а «Мульту» нужен только в истории — вставляем, когда понадобится
  function sprite() { var b = document.getElementById('sprite'); if (!b.firstChild) b.innerHTML = '<svg width="0" height="0">' + ART.symbols + '</svg>'; }
  if (!FILM) sprite();

  // ── Местности: по порядку рассказов, не по настоящей географии ──
  // first — первая история; edge — рельеф; sea — дорога становится морским путём
  var REGIONS = [
    { key: 'eden', first: 'sotvorenie-mira', name: 'Эдемский сад', edge: 'hills', sky: '#d6f1fb', land: ['#bde589', '#a6da79', '#d2ee9d'], props: 'fruit tree flowers bush fruit flowers' },
    { key: 'ararat', first: 'noi-1', name: 'Арарат', edge: 'waves', sea: 1, sky: '#e6f5fc', land: ['#93d5f1', '#aadff6', '#82caec'], props: 'wave mountain fish wave ofish wave' },
    { key: 'tents', first: 'avraam-prizvanie', name: 'Шатры Авраама', edge: 'dunes', sky: '#d9f0f7', land: ['#ffe093', '#fad27c', '#ffeab0'], props: 'btent camel olive dune sheep tent bush' },
    { key: 'egypt', first: 'iosif-2', name: 'Египет', river: 1, edge: 'hills', sky: '#cfeef5', land: ['#fff0b3', '#94d8ec', '#ffe28a'], props: 'pyramid palm reeds palm pyramid reeds' },
    { key: 'redsea', first: 'krasnoe-more', name: 'Красное море', edge: 'waves', sky: '#e2f5fb', land: ['#7fc9ec', '#97d6f2', '#6fbfe6'], props: 'wave fish wave ofish' },
    { key: 'sinai', first: 'manna', name: 'Синай', edge: 'dunes', sky: '#fdf0d5', land: ['#ffc896', '#fab680', '#ffd8b0'], props: 'redrock cactus rock dune redrock cactus' },
    { key: 'jericho', first: 'raav', name: 'Иерихон', edge: 'hills', sky: '#d9f1f6', land: ['#dbe792', '#e9efb0', '#cbdc80'], props: 'palm tower bush wall palm rock' },
    { key: 'fields', first: 'ruf-1', name: 'Вифлеемские поля', edge: 'fields', sky: '#d8effa', land: ['#ffe483', '#d4e88c', '#f9d86e'], props: 'wheat sheep olive wheat sheep poppies' },
    { key: 'jerusalem', first: 'solomon-prosit-mudrosti', name: 'Иерусалим', edge: 'steps', sky: '#d3ebfa', land: ['#fde8c8', '#f7dab0', '#fff1dc'], props: 'cypress house thouse cypress olive' },
    { key: 'carmel', first: 'iliya-i-vorony', name: 'Гора Кармил', edge: 'peaks', sky: '#e8f4f4', land: ['#a4d9a4', '#8bcb96', '#bde5b4'], props: 'ghill cypress mountain olive rock' },
    { key: 'kings', first: 'car-ioas', name: 'Цари и пророки', edge: 'steps', sky: '#fdeff2', land: ['#fad0d9', '#f5bfcf', '#fce0e5'], props: 'ptower vine flowers olive ptower bush' },
    { key: 'babylon', first: 'daniil-i-ovoshchi', name: 'Вавилон', edge: 'steps', sky: '#fff3d1', land: ['#bccbf3', '#aabdee', '#d2dcf8'], props: 'hanging ziggurat palm gate palm' },
    { key: 'jonah', first: 'iona-1', name: 'Море Ионы', edge: 'waves', sea: 1, sky: '#e9f8f4', land: ['#8adad6', '#a3e3de', '#77cfcc'], props: 'boat wave ofish whale wave fish' },
    { key: 'bethlehem', first: 'zahariya', name: 'Вифлеем', edge: 'hills', sky: '#fde4dc', land: ['#e5d3f3', '#d8c1ec', '#f4e1f1'], props: 'thouse sheep vmountain house olive sheep' },
    { key: 'galilee', first: 'kreshchenie-iisusa', name: 'Галилейское озеро', river: 1, edge: 'hills', sky: '#e1f4fb', land: ['#bce6a2', '#9adaf0', '#cdeeb4'], props: 'boat reeds ghill fish tree bush wave' },
    { key: 'roads', first: 'dobryi-samaryanin', name: 'Дороги притч', edge: 'fields', sky: '#d7effb', land: ['#f8e793', '#d2e88e', '#ffdca6'], props: 'poppies tree vine sheep whouse poppies' },
    { key: 'easter', first: 'vhod-v-ierusalim', name: 'Пасхальное утро', edge: 'hills', sky: '#ffeccb', land: ['#ffe9a8', '#ffd8b6', '#fff2c9'], props: 'olive flowers house cypress olive flowers' },
    { key: 'paul', first: 'filipp-i-efiop', name: 'Морские пути Павла', edge: 'waves', sea: 1, sky: '#eaf5fe', land: ['#90cbf6', '#a8d8fa', '#7fc0f1'], props: 'island ship wave fish wave' },
    { key: 'newcity', first: 'novoe-nebo', name: 'Новый Иерусалим', edge: 'hills', sky: '#fff6cc', land: ['#fff3b0', '#ffe88c', '#fff9d2'], props: 'crystal fruit flowers crystal fruit' }
  ];
  // Границы местностей — по общему каталогу, поэтому карта складывается для любого возраста.
  // Местность, где для этого возраста историй нет, пропускаем.
  REGIONS.forEach(function (r, i) {
    var from = DATA.catalog.indexOf(r.first), to = REGIONS[i + 1] ? DATA.catalog.indexOf(REGIONS[i + 1].first) : Infinity;
    r.list = STORIES.filter(function (s) { return s.order >= from && s.order < to; });
  });
  REGIONS = REGIONS.filter(function (r) { return r.list.length; });
  REGIONS.forEach(function (r, i) {
    r.name = T(r.name); r.i = i; r.opens = !i || r.list[0].testament !== REGIONS[i - 1].list[0].testament; // первая в своём Завете
    r.books = r.list.map(function (s) { return s.book; }).filter(function (b, k, a) { return a.indexOf(b) === k; });
    r.list.forEach(function (s) { s.region = r; });
  });

  // ── Хранение: те же ключи и формат, что на основном сайте ──
  var READ_KEY = VIEW.readKey, SIZE_KEY = 'bible-kids:size:v1';
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* без хранения */ } }
  var readMap = load(READ_KEY, {}) || {};
  function isRead(id) { return !!readMap[id]; }
  function setRead(id, on) { readMap = load(READ_KEY, {}) || {}; if (on) readMap[id] = Date.now(); else delete readMap[id]; save(READ_KEY, readMap); }
  function readCount() { return STORIES.filter(function (s) { return isRead(s.id); }).length; }
  function nextStory() {
    var last = null, t = 0;
    Object.keys(readMap).forEach(function (id) { if (BY_ID[id] && readMap[id] > t) { t = readMap[id]; last = id; } });
    var from = last ? BY_ID[last].pos + 1 : 0;
    for (var i = 0; i < N; i++) { var s = STORIES[(from + i) % N]; if (!isRead(s.id)) return s; }
    return null;
  }

  // ── Мелочи ──
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k === 'html') n.innerHTML = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function icon(ref, cls) {
    var id = ref.slice(2), pic = FILM && (ref.charAt(0) === 'l' ? FILM.land(id) : ref.charAt(0) === 'i' ? FILM.story(regionOf[id], id) : '');
    if (pic) return el('span', { class: cls || 'ic', 'aria-hidden': 'true', html: pic });
    return el('span', { class: cls || 'ic', 'aria-hidden': 'true', html: '<svg viewBox="0 0 ' + (ref.charAt(0) === 'l' ? '240 170' : '64 64') + '"><use href="#' + ref + '"/></svg>' }); }
  var regionOf = {}; // картинка истории → местность
  STORIES.forEach(function (s) { regionOf[s.art || s.id] = s.region.key; });
  function sign(s, cls) { return icon('i-' + (s.art || s.id), cls); }
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е'); }
  function rng(seed) { var a = seed * 7919 + 13; return function () { a = (a * 16807) % 2147483647; return (a & 0xfffffff) / 0x10000000; }; }
  function r1(n) { return Math.round(n * 10) / 10; }
  var CALM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var toastT;
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 1900); }

  // ── Рельеф: верхний край полосы земли ──
  function edge(type, W, y, rnd) {
    var d = 'M-10 ' + r1(y), x = -10, w, a, n;
    if (type === 'waves') { while (x < W + 10) { d += 'q14 -13 28 0'; x += 28; } return d; }
    if (type === 'steps') {
      d = 'M-10 ' + r1(y);
      while (x < W + 10) { w = 50 + rnd() * 90; a = y - rnd() * 34; d += 'V' + r1(a) + 'H' + r1(x + w); x += w; }
      return d;
    }
    if (type === 'peaks') {
      while (x < W + 10) { w = 80 + rnd() * 80; a = 30 + rnd() * 34; d += 'L' + r1(x + w / 2 - 7) + ' ' + r1(y - a + 6) + 'Q' + r1(x + w / 2) + ' ' + r1(y - a) + ' ' + r1(x + w / 2 + 7) + ' ' + r1(y - a + 6) + 'L' + r1(x + w) + ' ' + r1(y + rnd() * 8); x += w; }
      return d;
    }
    if (type === 'dunes') {
      while (x < W + 10) { w = 170 + rnd() * 160; a = 26 + rnd() * 20; d += 'C' + r1(x + w * .35) + ' ' + r1(y - 2) + ' ' + r1(x + w * .5) + ' ' + r1(y - a) + ' ' + r1(x + w * .68) + ' ' + r1(y - a) + 'C' + r1(x + w * .74) + ' ' + r1(y - a * .4) + ' ' + r1(x + w * .85) + ' ' + r1(y) + ' ' + r1(x + w) + ' ' + r1(y); x += w; }
      return d;
    }
    while (x < W + 10) { w = 190 + rnd() * 170; a = (type === 'fields' ? 14 : 26) + rnd() * 16; n = y + (rnd() - .5) * 8; d += 'C' + r1(x + w * .3) + ' ' + r1(y - a) + ' ' + r1(x + w * .7) + ' ' + r1(y - a) + ' ' + r1(x + w) + ' ' + r1(n); x += w; }
    return d;
  }
  function relief(r, W, y0, H, gap, rnd) {
    var out = '', k = 0, y, e; relief.tops = [];
    for (y = y0; y < H; y += gap * (.85 + rnd() * .3)) {
      e = edge(r.edge, W, y, rnd); relief.tops.push(y);
      out += '<path d="' + e + 'V' + (H + 60) + 'H-10Z" fill="' + r.land[k % 3] + '"/>';
      if (k && r.edge === 'waves') out += '<path d="' + e + '" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>';
      if (r.edge === 'fields') for (var x = 20 + rnd() * 40; x < W; x += 74) out += '<path d="M' + r1(x) + ' ' + r1(y + 26) + 'q' + r1(-10 - rnd() * 14) + ' ' + r1(gap * .3) + ' ' + r1(-14 - rnd() * 14) + ' ' + r1(gap * .55) + '" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round" fill="none"/>';
      k++;
    }
    return out;
  }
  // Где вторая полоса — вода: лодки и рыбы только в ней, деревья и дома только на суше
  function wet(y) { var i = -1; relief.tops.forEach(function (t, k) { if (y >= t - 14) i = k; }); return i % 3 === 1; }
  function fits(kind, y, h) {
    var swim = /^(boat|fish|ofish|wave)$/.test(kind);
    return swim ? wet(y + h * .5) && wet(y + h + 26) : !wet(y + h) && !wet(y + h - 20) && !wet(y + h + 14);
  }
  function use(k, x, y, s) { var z = ART.size(k); return '<use href="#s-' + k + '" x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(z[0] * s) + '" height="' + r1(z[1] * s) + '"/>'; }

  // ── Раскладка карты ──
  // Точка дороги: x, y и направление касательной (dx, dy)
  function plan(W) {
    var narrow = W < 640, stops = [], pieces = [], heads = [], y = narrow ? 20 : 26;
    var nx = nextStory(), side, prev, acc = [];
    var mx = narrow ? 58 : 66, cols = Math.max(3, Math.min(7, Math.floor((W - 2 * mx) / 172)));
    function to(p) {
      if (prev) {
        var ax = Math.abs(p.x - prev.x), ay = Math.abs(p.y - prev.y), k = .55;
        acc.push([prev.x, prev.y, prev.x + prev.dx * ax * k, prev.y + prev.dy * ay * k, p.x - p.dx * ax * k, p.y - p.dy * ay * k, p.x, p.y]);
      }
      prev = p;
    }
    function stop(s, p, sd) {
      to(p); stops.push({ s: s, x: p.x, y: p.y, side: sd });
      pieces.push({ s: s, sea: !!s.region.sea, b: acc }); acc = [];
    }
    side = -1;
    to({ x: narrow ? mx : 44, y: narrow ? 96 : 120, dx: 0, dy: 1 });
    REGIONS.forEach(function (r) {
      var top = y, rnd = rng(r.i + 3), testament = r.opens;
      var hh = (narrow ? 246 : 236) + (testament ? (narrow ? 54 : 60) : 0) + (r.i === 0 && !narrow ? 20 : 0);
      heads.push({ r: r, top: top, h: hh, side: side, testament: testament });
      y = top + hh;
      if (narrow) {
        to({ x: side < 0 ? mx + 4 : W - mx - 4, y: top + hh * .5, dx: 0, dy: 1 });
        var run = 0;
        r.list.forEach(function (s, j) {
          var cross = run >= 3 && r.list.length - j >= 1;
          if (cross) { side = -side; run = 0; y += 62; }
          if (nx === s) y += 84;
          var wob = (run % 2 ? 14 : 0);
          stop(s, { x: side < 0 ? mx + wob : W - mx - wob, y: y + 46, dx: 0, dy: 1 }, side);
          y += 108; run++;
        });
        y += 14;
      } else {
        var sx = side < 0 ? 44 : W - 44, n = r.list.length, rows = Math.ceil(n / cols), at = 0;
        to({ x: sx + (side < 0 ? 8 : -8), y: top + hh * .5, dx: 0, dy: 1 });
        for (var q = 0; q < rows; q++) {
          var k = Math.floor(n / rows) + (q < n % rows ? 1 : 0), dir = -side, cw = (W - 2 * mx) / k;
          y += 62;
          if (q) to({ x: side < 0 ? 40 : W - 40, y: y - 88, dx: 0, dy: 1 });
          for (var j = 0; j < k; j++) {
            var u = mx + (j + .5) * cw;
            stop(r.list[at++], { x: dir > 0 ? u : W - u, y: y + (k > 1 ? Math.sin(j * 2.2 + q * 1.4 + r.i) * 17 : 0), dx: dir, dy: 0 }, 0);
          }
          side = dir; y += 168;
        }
        y += 4;
      }
      r.top = top; r.h = y - top;
    });
    return { W: W, H: y + (narrow ? 30 : 40), narrow: narrow, stops: stops, pieces: pieces, heads: heads };
  }
  function bez(b, t) {
    var u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t;
    return [A * b[0] + B * b[2] + C * b[4] + D * b[6], A * b[1] + B * b[3] + C * b[5] + D * b[7]];
  }
  function pathOf(bs) { return 'M' + r1(bs[0][0]) + ' ' + r1(bs[0][1]) + bs.map(function (b) { return 'C' + b.slice(2).map(r1).join(' '); }).join(''); }

  function drawMap() {
    var map = $('map'), W = Math.floor(map.clientWidth); if (!W) return;
    if (FILM) return drawFilm(W);
    var P = plan(W), html = '', box = [], nx = nextStory();
    drawMap.w = W;
    function hit(a) { return box.some(function (b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }); }
    P.pieces.forEach(function (p) { p.b.forEach(function (b) { for (var t = 0; t <= 1; t += .1) { var c = bez(b, t); box.push([c[0] - 19, c[1] - 19, c[0] + 19, c[1] + 19]); } }); });
    P.stops.forEach(function (s) {
      if (P.narrow) { box.push([s.x - 42, s.y - 42, s.x + 42, s.y + 42]); box.push(s.side < 0 ? [s.x, s.y - 38, s.x + 222, s.y + 38] : [s.x - 222, s.y - 38, s.x, s.y + 38]); }
      else { box.push([s.x - 48, s.y - 50, s.x + 48, s.y + 50]); box.push([s.x - 80, s.y + 40, s.x + 80, s.y + 124]); }
      if (s.s === nx) box.push([s.x - 120, s.y - 150, s.x + 120, s.y]);
    });
    // Названия местностей и большие рисунки
    P.heads.forEach(function (h) {
      var base = h.testament ? (P.narrow ? 54 : 60) : 0, len = h.r.name.length;
      h.base = base;
      if (P.narrow) {
        h.fs = Math.min(50, (W - 128) / (len * .4)); h.tw = W - 124; h.tx = h.side < 0 ? 112 : 12;
        h.ty = base + 52; h.lw = 186; h.lx = h.side < 0 ? W - 206 : 20; h.ly = base + 84;
      } else {
        h.lw = W < 900 ? 220 : 260; h.fs = Math.min(68, (W - 200 - h.lw) / (len * .42)); h.tw = len * h.fs * .42 + 20; var full = h.lw + 30 + h.tw, x0 = (W - full) / 2;
        if (h.side < 0) { h.lx = x0; h.tx = x0 + h.lw + 30; } else { h.tx = x0; h.lx = x0 + h.tw + 30; }
        h.ty = base + 128; h.ly = base + 18;
      }
      var t = h.top;
      box.push([h.tx - 8, t + h.ty - h.fs - 8, h.tx + h.tw + 8, t + h.ty + 40]);
      box.push([h.lx - 6, t + h.ly - 4, h.lx + h.lw + 6, t + h.ly + h.lw * .708 + 6]);
      if (base) box.push([W / 2 - 170, t, W / 2 + 170, t + base]);
    });
    REGIONS.forEach(function (r, i) {
      var h = P.heads[i], rnd = rng(i * 31 + 5), H = r.h + (i === REGIONS.length - 1 ? P.H - r.top - r.h : 0);
      var land = relief(r, W, i ? 0 : -80, H, P.narrow ? 150 : 128, rnd), put = [], kinds = r.props.split(' ');
      var tries = Math.round(W * r.h / (P.narrow ? 1100 : 900)), max = Math.round(W * r.h / (P.narrow ? 14000 : 13500)), k = 0;
      for (var t = 0; t < tries && put.length < max; t++) {
        var kind = kinds[k % kinds.length], z = ART.size(kind), s = (P.narrow ? .74 : 1.12) * (.85 + rnd() * .35), pw = z[0] * s, ph = z[1] * s;
        var px = -pw * .2 + rnd() * (W - pw * .6), py = 6 + rnd() * (r.h - ph - 40), gx = P.narrow ? 3 : 8;
        if (t % 14 === 13) k++;
        var a = [px - gx, r.top + py - gx, px + pw + gx, r.top + py + ph + gx];
        if (hit(a) || (r.river && kind !== 'reeds' && !fits(kind, py, ph))) continue;
        box.push(a); put.push([py + ph, use(kind, px, py, s)]); k++;
      }
      put.sort(function (a, b) { return a[0] - b[0]; });
      var cur = 'c' + i, title = '<path id="' + cur + '" d="M' + r1(h.tx - 60) + ' ' + r1(h.ty) + 'q' + r1(h.tw / 2 + 60) + ' ' + (P.narrow ? -20 : -34) + ' ' + r1(h.tw + 120) + ' 0" fill="none"/>' +
        '<text class="land-name" font-size="' + r1(h.fs) + '"><textPath href="#' + cur + '" startOffset="50%" text-anchor="middle">' + r.name + '</textPath></text>';
      html += '<section class="land" id="land-' + r.key + '" data-i="' + i + '" style="top:' + r1(r.top) + 'px;height:' + r1(H) + 'px" aria-labelledby="h-' + r.key + '">' +
        '<svg class="ground" width="' + W + '" height="' + r1(H) + '" aria-hidden="true">' + land + put.map(function (p) { return p[1]; }).join('') +
        '<use href="#l-' + r.key + '" x="' + r1(h.lx) + '" y="' + r1(h.ly) + '" width="' + h.lw + '" height="' + r1(h.lw * 170 / 240) + '"/>' + title + '</svg>' +
        (h.testament ? '<p class="testament" style="height:' + h.base + 'px"><span>' + T(r.i ? 'Новый Завет' : 'Ветхий Завет') + '</span></p>' : '') +
        '<h2 class="vh" id="h-' + r.key + '" tabindex="-1">' + r.name + '</h2>' +
        '<p class="land-count" style="left:' + r1(h.tx) + 'px;width:' + r1(h.tw) + 'px;top:' + r1(h.ty + (P.narrow ? 2 : 0)) + 'px"></p><ol class="stops"></ol></section>';
    });
    // Дорога
    var cas = '', fill = '', dash = '', paint = '';
    P.pieces.forEach(function (p) {
      var d = pathOf(p.b);
      if (p.sea) fill += '<path class="sea" d="' + d + '"/>';
      else { cas += '<path class="cas" d="' + d + '"/>'; fill += '<path class="fil" d="' + d + '"/>'; dash += '<path class="das" d="' + d + '"/>'; }
      paint += '<path class="' + (p.sea ? 'psea' : 'paint') + '" data-id="' + p.s.id + '" d="' + d + '"/>' + (p.sea ? '' : '<path class="pdas" data-id="' + p.s.id + '" d="' + d + '"/>');
    });
    html += '<svg class="road" width="' + W + '" height="' + r1(P.H) + '" aria-hidden="true">' + cas + fill + dash + paint + '</svg>';
    map.style.height = r1(P.H) + 'px';
    map.className = 'map ' + (P.narrow ? 'narrow' : 'wide');
    map.innerHTML = html;

    var lastBook = '';
    P.stops.forEach(function (p) {
      var s = p.s, r = s.region, nb = s.book !== lastBook; lastBook = s.book;
      var a = el('a', { class: 'stop' + (p.side > 0 ? ' left' : ''), href: '#/s/' + s.id, 'data-id': s.id }, [
        sign(s, 'disc'),
        el('span', { class: 'words' }, [nb ? el('span', { class: 'book', text: s.book }) : null, el('span', { class: 'name', text: s.title }), el('span', { class: 'vh state' })])
      ]);
      $('land-' + r.key).querySelector('.stops').appendChild(el('li', { style: 'left:' + r1(p.x) + 'px;top:' + r1(p.y - r.top) + 'px' }, [a]));
    });
    if (nx) {
      var pc = P.pieces[nx.pos].b, last = pc[pc.length - 1], c = bez(last, P.narrow ? .56 : .42);
      map.appendChild(el('div', { class: 'walker' + (P.stops[nx.pos].side > 0 ? ' flip' : ''), 'aria-hidden': 'true', style: 'left:' + r1(c[0]) + 'px;top:' + r1(c[1]) + 'px',
        html: '<svg viewBox="0 0 60 66" class="w-man"><use href="#s-traveller"/></svg><svg viewBox="0 0 60 48" class="w-camp"><use href="#s-camp"/></svg>' }));
    }
    drawMap.plan = P;
    marks(); applyFilterToMap();
  }

  function drawFilm(W) {
    var P = FILM.draw({ map: $('map'), regions: REGIONS, isRead: isRead, next: nextStory(), onshow: applyFilterToMap });
    REGIONS.forEach(function (r, i) { r.top = P.lands[i].top; r.h = P.lands[i].h; });
    drawMap.w = W; drawMap.plan = P; applyFilterToMap();
  }

  function marks() {
    var nx = nextStory();
    document.querySelectorAll('.road [data-id]').forEach(function (p) { p.classList.toggle('on', isRead(p.getAttribute('data-id'))); });
    document.querySelectorAll('.stop').forEach(function (a) {
      var id = a.getAttribute('data-id'), rd = isRead(id), n = nx && nx.id === id;
      a.classList.toggle('read', rd); a.classList.toggle('next', !!n);
      a.querySelector('.state').textContent = rd ? T(' — прочитано') : n ? T(' — следующая история') : '';
    });
    REGIONS.forEach(function (r) {
      var c = r.list.filter(function (s) { return isRead(s.id); }).length, t = r.list.length;
      var p = document.querySelector('#land-' + r.key + ' .land-count');
      if (p) p.textContent = c ? T('Прочитано {a} из {b}', { a: c, b: t }) : VIEW.count(t);
    });
  }

  // ── Кнопки «Продолжить», счёт, полоса местностей ──
  function chrome() {
    var nx = nextStory(), c = readCount();
    [$('bar-go'), $('index-go')].forEach(function (a) {
      a.hidden = !nx; if (!nx) return;
      a.href = '#/s/' + nx.id;
      a.textContent = T(c ? 'Продолжить' : 'В путь!');
      a.setAttribute('aria-label', T(c ? 'Продолжить: {t}' : 'Начать с первой истории: {t}', { t: nx.title }));
    });
    if (nx) { $('index-go').textContent = ''; $('index-go').appendChild(sign(nx)); $('index-go').appendChild(el('span', { html: '<b>' + T(c ? 'Продолжить' : 'В путь!') + '</b>' })); $('index-go').lastChild.appendChild(el('small', { text: nx.title })); }
    $('tally').textContent = T(c >= N ? 'Вся дорога пройдена: {a} из {b}' : c ? 'Пройдено {a} из {b} историй' : '{n} историй на одной дороге', { a: c, b: N, n: N });
  }
  function jump(r) {
    closeIndex();
    if (location.hash.indexOf('#/s/') === 0) { pending = r; location.hash = '#/'; return; }
    var top = $('land-' + r.key).getBoundingClientRect().top + scrollY - barH();
    window.scrollTo({ top: Math.max(0, top - 4), behavior: 'auto' });
    if (FILM) FILM.look();
    $('h-' + r.key).focus({ preventScroll: true });
    active();
  }
  function barH() { var b = document.querySelector('.bar'); return getComputedStyle(b).display === 'none' ? 0 : b.offsetHeight; }
  function buildStrip() {
    REGIONS.forEach(function (r) {
      $('strip').appendChild(el('button', { type: 'button', 'data-i': r.i, style: '--land:' + r.land[0], onclick: function () { jump(r); } }, [icon('l-' + r.key), el('span', { text: r.name })]));
    });
  }
  var activeI = -1;
  function active() {
    if ($('map').hidden || !drawMap.plan) return;
    var y = scrollY + innerHeight * .4 - $('map').offsetTop, i = 0;
    REGIONS.forEach(function (r) { if (r.top <= y) i = r.i; });
    if (i === activeI) return; activeI = i;
    document.querySelectorAll('[data-i]').forEach(function (b) {
      if (b.tagName !== 'BUTTON') return;
      var on = +b.getAttribute('data-i') === i;
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      if (!on) return;
      var p = b.closest('.strip, .index-body'); if (!p || !p.offsetWidth) return;
      if (p.id === 'strip') p.scrollLeft = b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2;
      else p.scrollTop = b.offsetTop - p.offsetTop - p.clientHeight / 2 + 24;
    });
  }
  var tick = false;
  addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; active(); }); } }, { passive: true });

  // ── Указатель: местности, книги, поиск и фильтры ──
  STORIES.forEach(function (s) {
    s._h = norm([s.title, s.ref, s.book, s.series ? s.series.title : '', (s.tags || []).join(' '), s.region.name].join(' '));
  });
  function inText(s, w) { if (s._b === undefined && hasText(s)) s._b = norm(VIEW.words(s)); return !!s._b && s._b.indexOf(w) >= 0; }

  // ── Тексты: карта открывается по лёгкому перечню (data/list*.js), сами истории приходят следом ──
  var texts = ''; // '' — ещё едут, 'ok', 'fail'
  function hasText(s) { return !!(s.paragraphs || s.pages); }
  function loadTexts() {
    if (texts === 'ok') return;
    texts = '';
    VIEW.texts().then(function (list) {
      list.forEach(function (t) { if (BY_ID[t.id]) Object.assign(BY_ID[t.id], t); });
      texts = 'ok';
    }, function () { texts = 'fail'; }).then(function () {
      if (document.body.classList.contains('on-story') && lastStory && $('story').querySelector('.wait')) renderStory(lastStory);
      if (state.q) sync();
    });
  }
  var state = { q: '', filter: 'all' };
  function matches(s) {
    if ((state.filter === 'ot' || state.filter === 'nt') && s.testament !== state.filter) return false;
    if (state.filter === 'unread' && isRead(s.id)) return false;
    return norm(state.q).split(/\s+/).filter(Boolean).every(function (w) { return s._h.indexOf(w) >= 0 || inText(s, w); });
  }
  function filtering() { return state.filter !== 'all' || !!state.q.trim(); }
  function applyFilterToMap() {
    var f = filtering();
    document.querySelectorAll('#map a[data-id]').forEach(function (a) { a.classList.toggle('dim', f && !matches(BY_ID[a.getAttribute('data-id')])); });
  }
  function row(s) {
    return el('a', { class: 'hit' + (isRead(s.id) ? ' read' : ''), href: '#/s/' + s.id }, [
      sign(s), el('span', null, [el('b', { text: s.title }), el('small', { text: s.ref + (isRead(s.id) ? ' · ' + T('прочитано') : '') })])
    ]);
  }
  function renderIndex() {
    var b = $('index-body'); b.innerHTML = ''; b.scrollTop = 0; activeI = -1;
    if (!filtering()) {
      b.appendChild(el('h2', { text: T('Местности') }));
      ['ot', 'nt'].forEach(function (t) {
        b.appendChild(el('h3', { text: T(t === 'ot' ? 'Ветхий Завет' : 'Новый Завет') }));
        REGIONS.forEach(function (r) {
          if (r.list[0].testament !== t) return;
          var c = r.list.filter(function (s) { return isRead(s.id); }).length;
          b.appendChild(el('button', { type: 'button', class: 'place', 'data-i': r.i, style: '--land:' + r.land[0] + ';--part:' + c / r.list.length, onclick: function () { jump(r); } }, [
            icon('l-' + r.key), el('span', { class: 'place-name', text: r.name }), el('span', { class: 'place-n', text: c ? T('{a} из {b}', { a: c, b: r.list.length }) : String(r.list.length) })]));
        });
      });
      b.appendChild(el('h2', { text: T('Книги Библии') }));
      ['ot', 'nt'].forEach(function (t) {
        b.appendChild(el('h3', { text: T(t === 'ot' ? 'Ветхий Завет' : 'Новый Завет') }));
        var seen = {}, box = el('div', { class: 'books' });
        STORIES.forEach(function (s) {
          if (s.testament !== t || seen[s.book]) return; seen[s.book] = 1;
          box.appendChild(el('button', { type: 'button', text: s.book, onclick: function () { setQuery(s.book); } }));
        });
        b.appendChild(box);
      });
      b.appendChild(el('p', { class: 'note', text: T('Карта идёт по порядку рассказов. Настоящие расстояния и стороны света на ней не соблюдены.') }));
      active(); return;
    }
    var items = STORIES.filter(matches), q = norm(state.q).trim();
    if (q && texts !== 'ok') {
      loadTexts();
      b.appendChild(el('p', { class: 'note', text: T('Ищем по названиям. Тексты историй ещё загружаются…') }));
    }
    if (!items.length) {
      b.appendChild(el('div', { class: 'none' }, [
        icon('i-poteryannaya-ovca'),
        el('p', { text: q ? T('По запросу «{q}» ничего не нашлось. Попробуйте одно слово: имя, книгу или предмет.', { q: state.q.trim() }) : T('Непрочитанных историй не осталось.') }),
        el('button', { type: 'button', class: 'plain', text: T('Показать все истории'), onclick: reset })]));
      return;
    }
    b.appendChild(el('p', { class: 'found' }, [T('Нашлось: {n}', { n: items.length }), el('button', { type: 'button', class: 'plain', text: T('Сбросить'), onclick: reset })]));
    if (q) {
      var top = items.filter(function (s) { return s._h.indexOf(q) >= 0; }), rest = items.filter(function (s) { return s._h.indexOf(q) < 0; });
      top.forEach(function (s) { b.appendChild(row(s)); });
      if (rest.length) { if (top.length) b.appendChild(el('h3', { text: T('Упоминается в тексте') })); rest.forEach(function (s) { b.appendChild(row(s)); }); }
    } else {
      var bk = '';
      items.forEach(function (s) { if (s.book !== bk) { bk = s.book; b.appendChild(el('h3', { text: bk })); } b.appendChild(row(s)); });
    }
  }
  function sync() {
    document.querySelectorAll('[data-filter]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-filter') === state.filter)); });
    renderIndex(); applyFilterToMap();
  }
  function setQuery(q) { state.q = q; $('q').value = q; sync(); }
  function reset() { state.filter = 'all'; setQuery(''); $('q').focus(); }
  function openIndex() { document.body.classList.add('index-open'); $('open-index').setAttribute('aria-expanded', 'true'); $('q').focus(); activeI = -1; active(); }
  function closeIndex() {
    if (!document.body.classList.contains('index-open')) return;
    document.body.classList.remove('index-open'); $('open-index').setAttribute('aria-expanded', 'false');
  }

  // ── Пейзаж местности для экрана истории ──
  function scene(r, W, H, seed, opt) {
    var rnd = rng(seed + 11), kinds = r.props.split(' '), out = '<rect width="' + W + '" height="' + H + '" fill="' + r.sky + '"/>', i, k, z, s;
    out += use('cloud', W * .1, H * .27, 1.1) + use('cloud', W * .7, H * .3, .8);
    out += relief(r, W, H * .5, H, H * .19, rnd);
    if (opt.land) out += '<use href="#l-' + r.key + '" x="' + r1(opt.land[0]) + '" y="' + r1(opt.land[1]) + '" width="' + opt.land[2] + '" height="' + r1(opt.land[2] * 170 / 240) + '"/>';
    opt.at.forEach(function (p, n) { k = kinds[(n + seed) % kinds.length]; z = ART.size(k); s = p[2] * Math.min(1, 100 / z[1]); out += use(k, p[0] - z[0] * s / 2, p[1] - z[1] * s, s); });
    return out;
  }
  function heroSvg(s) {
    var r = s.region, W = 1400, H = 300, sea = r.sea;
    var d = 'M-20 262C180 214 330 292 520 262S880 226 1060 262S1300 282 1420 238';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      scene(r, W, H, s.pos, { land: [590, 74, 220], at: [[70, 212, 1], [220, 220, .95], [390, 222, 1.05], [500, 232, .85], [905, 226, .9], [1010, 224, 1.05], [1170, 226, 1], [1320, 222, 1]] }) +
      (sea ? '<path class="sea" d="' + d + '"/>' : '<path class="cas" d="' + d + '"/><path class="fil" d="' + d + '"/><path class="das" d="' + d + '"/>') + '</svg>';
  }
  function stubSvg(s) {
    var r = s.region;
    return '<svg viewBox="0 0 900 600" role="img" aria-label="' + T('Рисунок-заставка к истории «{t}»', { t: s.title.replace(/"/g, '') }) + '">' +
      scene(r, 900, 600, s.pos + 40, { at: [[105, 400, 1.6], [235, 505, 1.3], [790, 410, 1.6], [690, 520, 1.3], [90, 575, 1.2], [835, 585, 1.2]] }) +
      '<path d="M205 600C300 520 620 520 700 600Z" fill="#fff6dc" stroke="' + ART.ink + '" stroke-width="4"/>' +
      '<circle cx="450" cy="300" r="196" fill="#fff" stroke="' + ART.ink + '" stroke-width="5"/><use href="#i-' + (s.art || s.id) + '" x="318" y="168" width="264" height="264"/></svg>';
  }

  // ── История ──
  function block(sign, cls, title, kids) { return el('section', { class: 'part ' + cls }, [el('h2', null, [icon('g-' + sign), title])].concat(kids)); }
  // В английских стихах уже есть “…” прямой речи: вторую такую же пару снаружи не ставим.
  function quoted(t) {
    var q = T('«{t}»', { t: t });
    return q[0] !== '«' && t.indexOf(q[0]) >= 0 ? t : q;
  }

  function renderStory(s) {
    var v = $('story'), r = s.region, i = s.pos; v.innerHTML = ''; sprite();
    v.style.setProperty('--land', r.land[0]); v.style.setProperty('--land2', r.land[2]);
    document.title = s.title + ' — ' + T('Истории из Библии');
    $('back-label').textContent = T('Карта: {t}', { t: r.name });
    v.appendChild(el('div', { class: 'vista', html: FILM ? FILM.vista(r.key) : heroSvg(s) }));

    var pic;
    if (s.imageFile) {
      var src = '../' + s.imageFile, n = s.scenes || (s.image && s.image.scenes ? s.image.scenes.length : 0);
      var img = el('img', { src: src, alt: T('Картинка к истории «{t}»', { t: s.title }), width: 1500, height: 1000, loading: 'lazy', decoding: 'async' });
      pic = el('figure', { class: 'pic' }, [
        el('button', { type: 'button', class: 'pic-open', 'aria-label': T('Открыть картинку на весь экран'), onclick: function () { view(s, src, n, -1); } }, [img]),
        el('figcaption', null, [
          el('button', { type: 'button', class: 'btn', text: T('На весь экран'), onclick: function () { view(s, src, n, -1); } }),
          n === 4 || n === 6 ? el('button', { type: 'button', class: 'btn', text: T('По одной сцене'), onclick: function () { view(s, src, n, 0); } }) : null
        ])]);
      img.addEventListener('error', function () { pic.replaceWith(stub()); });
    } else pic = stub();
    function stub() { return el('figure', { class: 'pic stub' }, [el('div', { html: stubSvg(s) }), el('figcaption', null, [el('span', { text: T(s.imageFile ? 'Картинка загрузится, когда появится интернет' : 'Большую картинку ещё рисуют') })])]); }

    var rail = el('nav', { class: 'rail', 'aria-label': T('Остановки: {t}', { t: r.name }) }, [el('h2', { text: r.name }), el('ol', null, r.list.map(function (x) {
      return el('li', { class: (isRead(x.id) ? 'read' : '') + (x === s ? ' here' : '') }, [el('a', { href: '#/s/' + x.id, 'aria-current': x === s ? 'page' : null }, [el('span', { class: 'dot', 'aria-hidden': 'true' }), x.title])]);
    }))]);

    var head = el('header', { class: 'head' }, [
      el('h1', { text: s.title }),
      el('p', { class: 'meta' }, [el('span', { text: s.ref }), s.series ? el('span', { text: T('{t}: часть {a} из {b}', { t: s.series.title, a: s.series.part, b: s.series.total }) }) : null])]);
    var reading = !hasText(s) ? [waiting()] : s.pages ? VIEW.pages(s).map(function (p) { return pageOf(s, p); }) : [
      s.context ? el('div', { class: 'before' }, [el('h2', { text: T('Что было раньше') }), el('p', { text: s.context })]) : null,
      el('div', { class: 'reading' }, s.paragraphs.map(function (p) { return el('p', { class: /^\s*[—–-]\s/.test(p) ? 'speech' : null, text: p }); }))];
    var text = el('div', { class: 'sheet' }, reading.concat((hasText(s) ? VIEW.parts(s) : []).map(function (p) {
      return block(p.kind, p.kind, p.title, p.verse
        ? [el('blockquote', null, [el('p', { text: quoted(p.verse.text.replace(/^«|»$/g, '')) }), el('footer', { text: T('{t}, Синодальный перевод', { t: p.verse.ref }) })])]
        : p.text ? [el('p', { text: p.text })]
        : [el(p.steps ? 'ol' : 'ul', null, (p.steps || p.list).map(function (t) { return el('li', { text: t }); }))]);
    })));
    // У малышей картинка своя на каждой странице, общая сверху не нужна. Пока нет текста, не отнимаем у него сеть
    v.appendChild(el('div', { class: 'spread' }, [rail, el('div', { class: 'page' }, [head, s.pages || s.covers || !hasText(s) ? null : pic, text])]));

    // Участок дороги: прошлая — эта — следующая
    var prev = STORIES[i - 1], next = STORIES[i + 1];
    var way = el('section', { class: 'way', 'aria-label': T('Дальше по дороге') }, [
      el('div', { class: 'way-land', html: FILM ? FILM.soil(r.key) : '<svg viewBox="0 0 1000 200" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' + relief(r, 1000, 34, 400, 66, rng(i + 2)) + '</svg>' }),
      el('div', { class: 'way-road', html: '<svg viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden="true"><path class="cas" d="M-10 45H610"/><path class="fil" d="M-10 45H610"/><path class="das" d="M-10 45H610"/><path class="paint a" d="M-10 45H300"/><path class="paint b" d="M300 45H610"/></svg>' }),
      el('div', { class: 'way-in' }, [
        prev ? el('a', { class: 'near prev', href: '#/s/' + prev.id }, [sign(prev, 'disc'), el('small', { text: T('Предыдущая') }), el('span', { text: prev.title })]) : el('span'),
        el('button', { type: 'button', class: 'done', 'aria-pressed': String(isRead(s.id)) }, [el('span', { class: 'done-mark', 'aria-hidden': 'true', html: '<svg viewBox="0 0 40 40"><path d="M9 21l8 8L32 12"/></svg>' }), el('span', { class: 'done-text' })]),
        next ? el('a', { class: 'near next', href: '#/s/' + next.id }, [sign(next, 'disc'), el('small', { text: T('Следующая') }), el('span', { text: next.title })]) : el('span')
      ])]);
    var btn = way.querySelector('.done');
    function paintWay() {
      var on = isRead(s.id);
      btn.setAttribute('aria-pressed', String(on));
      btn.querySelector('.done-text').textContent = T(on ? 'Прочитано' : 'Отметить прочитанной');
      way.querySelector('.a').classList.toggle('on', on);
      way.querySelector('.b').classList.toggle('on', !!next && isRead(next.id));
      var li = rail.querySelector('.here'); if (li) li.classList.toggle('read', on);
    }
    btn.addEventListener('click', function () {
      var on = !isRead(s.id); setRead(s.id, on); paintWay(); chrome(); renderIndex(); mapStale = true;
      toast(on ? T('Дорога закрашена: «{t}»', { t: s.title }) : T('Отметка снята'));
    });
    paintWay(); v.appendChild(way);
    if (VIEW.lang === 'ru') v.appendChild(el('footer', { class: 'foot' }, [el('a', { href: '../index.html#/rasskazchiku/' + VIEW.id, text: 'Памятка рассказчику' })]));
  }

  // Вместо текста, пока он в пути
  function waiting() {
    return texts === 'fail'
      ? el('div', { class: 'wait' }, [el('p', { text: T('Текст не загрузился. Проверьте интернет.') }), el('button', { type: 'button', class: 'btn', text: T('Попробовать ещё раз'), onclick: function () { loadTexts(); renderStory(lastStory); } })])
      : el('div', { class: 'wait', role: 'status' }, [el('p', { text: T('Открываем историю…') })]);
  }

  // Страница книжки-картонки: сцена и одна-две фразы
  function pageOf(s, p) {
    var src = '../' + p.file, img = el('img', { src: src, alt: '', loading: 'lazy', decoding: 'async' });
    var frame = el('button', { type: 'button', class: 'scene', 'aria-label': T('Открыть сцену на весь экран'), onclick: function () { view(s, src, p.scenes, p.panel - 1); } }, [img]);
    img.addEventListener('error', function () { frame.remove(); });
    VIEW.crop(img, p.panel, p.scenes);
    return el('section', { class: 'baby' }, [frame].concat(p.texts.map(function (t) { return el('p', { text: t }); })));
  }

  // ── Картинка на весь экран: целиком или по сценам ──
  var V = null;
  function view(s, src, n, at) {
    if (!V) {
      V = { box: el('dialog', { class: 'viewer', 'aria-label': T('Картинка на весь экран') }) };
      V.stage = el('div', { class: 'v-stage' }); V.img = el('img', { alt: '' }); V.frame = el('div', { class: 'v-frame' }, [V.img]); V.stage.appendChild(V.frame);
      V.prev = el('button', { type: 'button', class: 'btn', text: '‹', 'aria-label': T('Предыдущая сцена'), onclick: function () { step(-1); } });
      V.next = el('button', { type: 'button', class: 'btn', text: '›', 'aria-label': T('Следующая сцена'), onclick: function () { step(1); } });
      V.count = el('span', { class: 'v-count', 'aria-live': 'polite' });
      V.mode = el('button', { type: 'button', class: 'btn', onclick: function () { V.at = V.at < 0 ? 0 : -1; show(); } });
      V.close = el('button', { type: 'button', class: 'btn', text: T('Закрыть'), onclick: shut });
      V.box.appendChild(V.stage); V.box.appendChild(el('div', { class: 'v-bar' }, [V.prev, V.count, V.next, V.mode, V.close]));
      document.body.appendChild(V.box);
      V.stage.addEventListener('click', function () { if (V.at < 0) shut(); else step(1); });
      V.box.addEventListener('keydown', function (e) { if (V.at >= 0 && e.key === 'ArrowRight') step(1); if (V.at >= 0 && e.key === 'ArrowLeft') step(-1); });
      V.box.addEventListener('close', function () { document.documentElement.classList.remove('locked'); if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); });
      document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && V.box.open) V.box.close(); });
    }
    V.n = n; V.at = at; V.img.src = src; V.img.alt = T('Картинка к истории «{t}»', { t: s.title });
    V.mode.hidden = !(n === 4 || n === 6);
    show();
    document.documentElement.classList.add('locked');
    if (V.box.showModal) V.box.showModal(); else V.box.setAttribute('open', '');
    if (V.box.requestFullscreen && document.fullscreenEnabled) V.box.requestFullscreen({ navigationUI: 'hide' }).catch(function () { /* хватит и окна */ });
  }
  function step(d) { V.at = (V.at + d + V.n) % V.n; show(); }
  function show() {
    var one = V.at >= 0, c = V.n === 4 ? 2 : 3, x = V.at % c, y = Math.floor(V.at / c), z = 103;
    V.box.classList.toggle('one', one);
    V.frame.style.setProperty('--ar', one ? (1500 / c) / 500 : 1.5);
    V.img.style.cssText = one ? 'width:' + c * z + '%;height:' + 2 * z + '%;left:' + -(x * z + 1.5) + '%;top:' + -(y * z + 1.5) + '%' : '';
    V.prev.hidden = V.next.hidden = V.count.hidden = !one;
    V.count.textContent = one ? T('{a} из {b}', { a: V.at + 1, b: V.n }) : '';
    V.mode.textContent = T(one ? 'Вся картинка' : 'По одной сцене');
  }
  function shut() { if (V.box.close && V.box.open) V.box.close(); else { V.box.removeAttribute('open'); document.documentElement.classList.remove('locked'); } }

  // ── Размер текста ──
  var size = load(SIZE_KEY, null);
  function applySize() { if (size) document.documentElement.style.setProperty('--read', size + 'px'); }
  document.querySelectorAll('[data-size]').forEach(function (b) {
    b.addEventListener('click', function () { size = Math.max(16, Math.min(30, (size || 21) + 2 * b.getAttribute('data-size'))); save(SIZE_KEY, size); applySize(); });
  });

  // ── Переходы ──
  var pending = null, mapStale = true, lastStory = null;
  function route() {
    var m = location.hash.match(/^#\/s\/([\w-]+)/), s = m && VIEW.find(STORIES, m[1]);
    closeIndex(); if (V && V.box.open) shut();
    document.body.classList.toggle('on-story', !!s);
    $('map').hidden = !!s; $('story').hidden = !s; chrome();
    if (s) { lastStory = s; if (!hasText(s)) loadTexts(); renderStory(s); window.scrollTo(0, 0); if (route.ran) $('main').focus({ preventScroll: true }); }
    else {
      document.title = (FILM ? '' : T('Большая карта') + ' — ') + T('Истории из Библии');
      if (mapStale || drawMap.w !== Math.floor($('map').clientWidth)) { drawMap(); mapStale = false; }
      activeI = -1;
      if (pending) { var p = pending; pending = null; jump(p); }
      else { var t = lastStory || (readCount() ? nextStory() : null); if (t) centre(t); else window.scrollTo(0, 0); }
      if (FILM) FILM.look();
      active();
    }
    route.ran = true;
  }
  function centre(s) {
    var p = drawMap.plan && drawMap.plan.stops[s.pos]; if (!p) return;
    window.scrollTo(0, Math.max(0, $('map').offsetTop + p.y - innerHeight * .5));
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#/"]'); if (!a) return;
    if (!document.body.classList.contains('on-story')) { e.preventDefault(); closeIndex(); window.scrollTo(0, 0); }
  });
  $('q').addEventListener('input', function (e) { state.q = e.target.value; sync(); });
  document.querySelectorAll('[data-filter]').forEach(function (c) { c.addEventListener('click', function () { state.filter = c.getAttribute('data-filter'); sync(); }); });
  $('open-index').addEventListener('click', openIndex);
  $('close-index').addEventListener('click', function () { closeIndex(); $('open-index').focus(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('index-open')) { closeIndex(); $('open-index').focus(); } });
  addEventListener('hashchange', route);
  var rz;
  addEventListener('resize', function () {
    clearTimeout(rz); rz = setTimeout(function () {
      if ($('map').hidden) { mapStale = true; return; }
      if (drawMap.w === Math.floor($('map').clientWidth)) return;
      var i = Math.max(0, activeI), r = REGIONS[i], part = (scrollY - r.top) / r.h;
      drawMap(); window.scrollTo(0, r.top + part * r.h); if (FILM) FILM.look(); activeI = -1; active();
    }, 160);
  });

  // «Назад» из другого вида может вернуть страницу из памяти браузера — подхватить свежие отметки и размер текста
  addEventListener('pageshow', function (e) {
    var marks = load(READ_KEY, {}) || {}, sz = load(SIZE_KEY, null);
    if (!e.persisted || (JSON.stringify(marks) === JSON.stringify(readMap) && sz === size)) return;
    var y = scrollY;
    readMap = marks; size = sz; applySize(); mapStale = true; renderIndex(); route();
    window.scrollTo(0, y);
  });

  VIEW.mount();
  applySize(); buildStrip(); renderIndex(); route();
  if (document.readyState === 'complete') loadTexts(); else addEventListener('load', loadTexts); // после видимых картинок
})();
