// Праздничный фон фотостены: снег, боке, мерцающие звёздочки (за фото)
// и лампочки по золотой рамке (поверх, как у гримёрного зеркала).
// Отдельный обычный скрипт: если что-то не так с канвасом — слайд-шоу работает как раньше.
(function () {
  'use strict';
  var back = document.getElementById('fxBack');
  var front = document.getElementById('fxFront');
  if (!back || !front || !back.getContext) return;
  var bx = back.getContext('2d');
  var fx = front.getContext('2d');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rnd = Math.random;
  var W = 0, H = 0, dpr = 1, vh = 1;
  var flakes = [], bokeh = [], stars = [], bulbs = [];
  var BOKEH = ['243, 212, 140', '247, 185, 196', '160, 190, 255', '233, 199, 123', '168, 230, 207', '255, 150, 170'];
  var BULB = ['#FFF3D0', '#FF8FA3', '#F3D48C', '#8FE3C0', '#FFE6A8', '#9CC4FF', '#F7B9C4', '#FFD36B'];

  function pick(a) { return a[Math.floor(rnd() * a.length)]; }

  function flake(anywhere) {
    var z = rnd();
    return {
      x: rnd() * W, y: anywhere ? rnd() * H : -10 - rnd() * 40,
      r: (0.12 + z * z * 0.5) * vh, vy: (1.6 + z * 6) * vh, a: 0.3 + z * 0.5,
      sw: rnd() * 6.28, sws: 0.4 + rnd() * 0.8, swa: (0.6 + z * 1.8) * vh
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight; vh = H / 100;
    [back, front].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    flakes = [];
    var n = Math.round(W * H / 9000);
    for (var i = 0; i < n; i++) flakes.push(flake(true));
    bokeh = [];
    for (var j = 0; j < 18; j++) {
      bokeh.push({ x: rnd() * W, y: rnd() * H, r: vh * (4 + rnd() * 10), vx: (rnd() - 0.5) * vh * 0.8, vy: (rnd() - 0.5) * vh * 0.5,
        col: pick(BOKEH), a: 0.09 + rnd() * 0.13, ph: rnd() * 6.28 });
    }
    stars = [];
    for (var k = 0; k < 26; k++) stars.push({ x: rnd() * W, y: rnd() * H, s: vh * (0.5 + rnd() * 0.9), ph: rnd() * 6.28, sp: 0.6 + rnd() * 1.2 });
    // лампочки — по внешней линии рамки (.frame: inset 2vh), без углов (там золотые ромбы)
    bulbs = [];
    var m = 2 * vh, step = 4.2 * vh;
    function side(x0, y0, x1, y1) {
      var len = Math.hypot(x1 - x0, y1 - y0), n2 = Math.max(2, Math.round(len / step));
      for (var i2 = 1; i2 < n2; i2++) {
        var t = i2 / n2;
        bulbs.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, col: BULB[bulbs.length % BULB.length], ph: bulbs.length * 0.55 });
      }
    }
    side(m, m, W - m, m); side(W - m, m, W - m, H - m); side(W - m, H - m, m, H - m); side(m, H - m, m, m);
  }

  function drawBack(dt, t) {
    bx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bx.clearRect(0, 0, W, H);
    bx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < bokeh.length; i++) {
      var b = bokeh[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.ph += dt * 0.5;
      if (b.x < -b.r) b.x = W + b.r; if (b.x > W + b.r) b.x = -b.r;
      if (b.y < -b.r) b.y = H + b.r; if (b.y > H + b.r) b.y = -b.r;
      var a = b.a * (0.7 + 0.3 * Math.sin(b.ph));
      var g = bx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, 'rgba(' + b.col + ',' + a + ')');
      g.addColorStop(0.7, 'rgba(' + b.col + ',' + a * 0.55 + ')');
      g.addColorStop(1, 'rgba(' + b.col + ',0)');
      bx.fillStyle = g;
      bx.beginPath(); bx.arc(b.x, b.y, b.r, 0, 6.2832); bx.fill();
    }
    // звёздочки-искры: четырёхлучевые, вспыхивают и гаснут
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var k = Math.sin(t * st.sp + st.ph);
      if (k < 0.2) { if (k < -0.98) { st.x = rnd() * W; st.y = rnd() * H; } continue; }
      var al = (k - 0.2) / 0.8, r = st.s * (0.6 + al);
      bx.globalAlpha = al * 0.9;
      bx.fillStyle = '#FFF3D0';
      bx.beginPath();
      bx.moveTo(st.x, st.y - r * 2); bx.quadraticCurveTo(st.x, st.y, st.x + r * 2, st.y);
      bx.quadraticCurveTo(st.x, st.y, st.x, st.y + r * 2); bx.quadraticCurveTo(st.x, st.y, st.x - r * 2, st.y);
      bx.quadraticCurveTo(st.x, st.y, st.x, st.y - r * 2); bx.fill();
    }
    bx.globalAlpha = 1;
    bx.globalCompositeOperation = 'source-over';
    for (var f = 0; f < flakes.length; f++) {
      var p = flakes[f];
      p.y += p.vy * dt; p.sw += p.sws * dt;
      if (p.y - p.r > H) { flakes[f] = flake(false); continue; }
      bx.fillStyle = 'rgba(255, 250, 238,' + p.a + ')';
      bx.beginPath(); bx.arc(p.x + Math.sin(p.sw) * p.swa, p.y, p.r, 0, 6.2832); bx.fill();
    }
  }

  function drawFront(t) {
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.clearRect(0, 0, W, H);
    var br = 0.42 * vh;
    fx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < bulbs.length; i++) {
      var b = bulbs[i];
      // бегущая волна + лёгкое мерцание каждой лампочки
      var tw = 0.5 + 0.5 * Math.sin(t * 2.2 - b.ph);
      tw = 0.35 + 0.65 * tw * (0.85 + 0.15 * Math.sin(t * 7 + i * 3.1));
      var g = fx.createRadialGradient(b.x, b.y, 0, b.x, b.y, br * 5);
      g.addColorStop(0, b.col);
      g.addColorStop(0.2, b.col);
      g.addColorStop(0.32, 'rgba(255, 236, 190,' + 0.4 * tw + ')');
      g.addColorStop(1, 'rgba(255, 236, 190, 0)');
      fx.globalAlpha = 0.3 + 0.7 * tw;
      fx.fillStyle = g;
      fx.beginPath(); fx.arc(b.x, b.y, br * 5, 0, 6.2832); fx.fill();
    }
    fx.globalAlpha = 1;
    fx.globalCompositeOperation = 'source-over';
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    drawBack(dt, now / 1000);
    drawFront(now / 1000);
    if (!reduce) requestAnimationFrame(frame);
  }
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
