// SHINTREE Gala — первый экран: хрустальные подвески люстры на Three.js
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { API } from './config.js?v=5';

// ---------- Роль и пожелание на 2027 год ----------
// Роль — звание (выпадает один раз и сохраняется на телефоне), пожелание — из отдельного списка
const ROLES = [
  'Звезда вечера', 'Королева отчётов', 'Мастер образа', 'Любимец публики', 'Режиссёр праздника',
  'Звезда антракта', 'Прима склада', 'Голос премьеры', 'Хранитель сияния', 'Открытие года',
  'Душа коллектива', 'Мастер дедлайна', 'Звезда планёрки', 'Легенда чата', 'Капитан продаж',
  'Гений таблиц', 'Хозяин бала', 'Дипломат года', 'Икона стиля', 'Генератор идей',
  'Повелитель кофе', 'Вдохновитель года', 'Любимец удачи', 'Хранитель премии',
  // бухгалтерия
  'Повелитель баланса', 'Звезда закрытия года', 'Хранитель первички', 'Магистр сверки', 'Любимец налоговой'
];

const WISHES = [
  'Пусть весь 2027-й софиты будут направлены на тебя, а лицо сияет само.',
  'Пусть цифры сходятся под аплодисменты, а квартальный идёт на бис.',
  'Пусть клиенты пишут только «спасибо» и «а можно ещё».',
  'Пусть год идёт по твоему сценарию. Без дублей.',
  'Пусть отпуск будет длинным, тёплым и без звонков.',
  'Пусть всё нужное находится с первого раза — от файлов до ключей.',
  'Пусть твои идеи слышат с первого прослушивания.',
  'SPF от проблем, увлажнение для души — и так весь год.',
  'Удиви всех, включая себя. Критики будут в восторге.',
  'Пусть понедельники ощущаются как пятницы.',
  'Пусть премия приходит чаще, чем дедлайны.',
  'Пусть совещания будут короткими, а выводы — гениальными.',
  'Пусть кофе всегда горячий, а очередь к кофемашине — короткая.',
  'Пусть пробки рассосутся, лифт приедет сразу, а принтер не зажуёт.',
  'Пусть год будет щедрым. Особенно в декабре.',
  'Пусть дебет с кредитом сходятся с первого раза. И в жизни тоже.',
  'Расхождение — ноль. Настроение — плюс сто.',
  'Пусть любой спор заканчивается словами «вы оба правы».',
  'Пусть рядом будут люди, с которыми смешно даже в аврал.',
  'Пусть 2027-й принесёт повод для гордости — и не один.',
  'Пусть зарплата растёт быстрее цен.',
  'Пусть «срочно» случается редко, а «спасибо» — часто.',
  'Пусть сбудется всё, что загадаешь под куранты.',
  'Пусть путешествий в 2027-м будет больше, чем отчётов.',
  'Пусть здоровье будет крепким, а сон — долгим.',
  'Пусть задачи решаются с первой попытки.',
  'Пусть в 2027-м тебя ждёт приятный сюрприз — прямо на работе.',
  'Пусть рабочий чат молчит, когда ты в отпуске.',
  'Пусть каждая пятница заканчивается вовремя.',
  'Пусть в новом году будет меньше суеты и больше поводов для тостов.'
];

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Карточка роли ----------
const card = $('card');
const STORE = 'gala2027';
const pick = (list) => list[Math.floor(Math.random() * list.length)];
let lastFocus = null;

// Сохранённая на этом телефоне судьба; чужие/устаревшие значения не принимаем
function loadFate() {
  try {
    const f = JSON.parse(localStorage.getItem(STORE));
    if (f && ROLES.includes(f.role)) {
      if (!WISHES.includes(f.wish)) f.wish = pick(WISHES);
      return f;
    }
  } catch (e) {
    // нет доступа к хранилищу или битые данные — вытянем заново
  }
  return null;
}
let fate = loadFate();

// Роли открываются тумблером в модерации: сайт рассылаем заранее, а роли — сюрприз на празднике.
// Нет связи с API — роли сами откроются с начала праздника (27.12.2026, 17:00 по Бишкеку = 11:00 UTC).
const PARTY_START = Date.UTC(2026, 11, 27, 11, 0);
let rolesOpen = false;
function setGate(open) {
  if (open === rolesOpen) return;
  rolesOpen = open;
  if (open && fate) showPlaque();
  if (!open) {
    // выключили обратно (например, после репетиции) — прячем плашку
    $('myRole').hidden = true;
    document.body.classList.remove('has-role');
  }
  dispatchEvent(new Event('resize'));
}
function checkGate() {
  fetch(API + '/api/config', { cache: 'no-store' })
    .then((r) => r.json())
    .then((c) => setGate(c.roles === 'on'))
    .catch(() => setGate(Date.now() >= PARTY_START));
}
checkGate();
setInterval(checkGate, 30000);

function showPlaque() {
  if (!rolesOpen) return;
  $('myRoleName').textContent = fate.role;
  $('myRole').hidden = false;
  document.body.classList.add('has-role');
}
if (fate) showPlaque();

function showRole() {
  // До включения — только тизер, роль не тянем
  const locked = !rolesOpen;
  $('cardDivider').hidden = locked;
  $('wishEyebrow').hidden = locked;
  if (locked) {
    $('roleTitle').textContent = 'Скоро…';
    $('roleDesc').textContent = 'Свою роль и пожелание на 2027 узнаешь на празднике 27 декабря ✨';
    openCard();
    return;
  }
  if (!fate) {
    fate = { role: pick(ROLES), wish: pick(WISHES) };
    try {
      localStorage.setItem(STORE, JSON.stringify(fate));
    } catch (e) {
      // приватный режим — роль просто не запомнится
    }
    showPlaque();
    // плашка под датой сдвигает свободное место — пересчитать подвески
    dispatchEvent(new Event('resize'));
  }
  $('roleTitle').textContent = fate.role;
  $('roleDesc').textContent = fate.wish;
  openCard();
}
function openCard() {
  if (card.hidden) {
    lastFocus = document.activeElement;
    card.hidden = false;
    $('closeCard').focus();
  }
}
function hideRole() {
  card.hidden = true;
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
$('myRole').addEventListener('click', showRole);
$('closeCard').addEventListener('click', hideRole);
$('hintBtn').addEventListener('click', showRole);
card.addEventListener('click', (e) => { if (e.target === card) hideRole(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !card.hidden) hideRole(); });

// ---------- Искры (DOM-слой параллакса) ----------
const glitter = $('glitter');
for (let i = 0; i < 30; i++) {
  const s = document.createElement('span');
  s.style.left = Math.random() * 100 + '%';
  s.style.top = Math.random() * 100 + '%';
  // Своя длительность и фаза у каждой искры — мерцают вразнобой
  s.style.animationDuration = (2 + Math.random() * 4).toFixed(2) + 's';
  s.style.animationDelay = (-Math.random() * 6).toFixed(2) + 's';
  glitter.appendChild(s);
}

// ---------- Ввод: мышь и гироскоп ----------
const target = { x: 0, y: 0 };
const cur = { x: 0, y: 0 };
let gyroOn = false;

addEventListener('pointermove', (e) => {
  if (gyroOn || e.pointerType === 'touch') return;
  target.x = (e.clientX / innerWidth) * 2 - 1;
  target.y = (e.clientY / innerHeight) * 2 - 1;
});
function onOrient(e) {
  if (e.gamma == null || e.beta == null) return;
  gyroOn = true;
  target.x = clamp(e.gamma / 25, -1, 1);
  target.y = clamp((e.beta - 45) / 25, -1, 1);
}
// iOS требует разрешения на гироскоп по жесту пользователя
function enableGyro() {
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) return;
  if (typeof DOE.requestPermission === 'function') {
    DOE.requestPermission().then((s) => { if (s === 'granted') addEventListener('deviceorientation', onOrient); }).catch(() => {});
  } else {
    addEventListener('deviceorientation', onOrient);
  }
}
addEventListener('pointerdown', enableGyro, { once: true });

const hero = $('hero');
const glow = $('glow');
const canvas = $('scene');

function applyDomParallax() {
  glitter.style.transform = `translate(${cur.x * -14}px, ${cur.y * -14}px)`;
  glow.style.transform = `translate(${cur.x * -8}px, ${cur.y * -6}px)`;
}
function startDomLoop() {
  const loop = () => {
    cur.x += (target.x - cur.x) * 0.06;
    cur.y += (target.y - cur.y) * 0.06;
    applyDomParallax();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

// Ждём шрифты, чтобы раскладка подвесок считалась по финальным размерам текста
const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
fontsReady.then(() => {
  if (!webglOk()) {
    document.body.classList.add('no-3d');
    startDomLoop();
    return;
  }
  try {
    initScene();
  } catch (err) {
    console.error(err);
    document.body.classList.add('no-3d');
    startDomLoop();
  }
});

// Мягкое пятно света для боке
function softSprite(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
// Четырёхлучевая звёздочка — искра на гранях хрусталя
function starSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 20);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[128, 3], [3, 128]]) {
    const lg = w > h ? g.createLinearGradient(0, 0, 128, 0) : g.createLinearGradient(0, 0, 0, 128);
    lg.addColorStop(0, 'rgba(255,230,180,0)');
    lg.addColorStop(0.5, 'rgba(255,255,255,.95)');
    lg.addColorStop(1, 'rgba(255,230,180,0)');
    g.fillStyle = lg;
    g.fillRect(64 - w / 2, 64 - h / 2, w, h);
  }
  return new THREE.CanvasTexture(c);
}

// ---------- 3D-сцена ----------
function initScene() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.02).texture;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  scene.add(new THREE.AmbientLight(0x2a3570, 1.2));
  const key = new THREE.DirectionalLight(0xffe2b0, 2.6);
  key.position.set(-2, 6, 7);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8fa4ff, 1.2);
  fill.position.set(5, -2, 4);
  scene.add(fill);

  // Хрусталь: гранёный, с переливом; блики от окружения и света
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfe0ff, metalness: 0.1, roughness: 0.02,
    clearcoat: 1, clearcoatRoughness: 0.02,
    iridescence: 1, iridescenceIOR: 1.8,
    envMapIntensity: 3, transparent: true, opacity: 0.42, depthWrite: false, flatShading: true
  });
  // Светящиеся рёбра граней — главный признак хрусталя на тёмном фоне
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8b36a, metalness: 1, roughness: 0.28 });
  const chainMat = new THREE.MeshBasicMaterial({ color: 0xe9c77b, transparent: true, opacity: 0.45 });

  const pendantGeo = new THREE.OctahedronGeometry(1, 0);
  const pendantEdges = new THREE.EdgesGeometry(pendantGeo);
  const beadGeo = new THREE.OctahedronGeometry(0.055, 0);
  const capGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.06, 12);
  const starTex = starSprite();

  const strandsGroup = new THREE.Group();
  scene.add(strandsGroup);
  let strands = [];
  let pendants = [];

  // Подвеска: цепочка с бусинами, внизу гранёная капля с искрой
  function makeStrand(x, y, z, size, phase) {
    const TOP = 6;
    const pivot = new THREE.Group();
    pivot.position.set(x, TOP, z);
    const len = TOP - y;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, len, 5), chainMat);
    chain.position.y = -len / 2;
    pivot.add(chain);
    for (let i = 1; i <= 4; i++) {
      const bead = new THREE.Mesh(beadGeo, crystalMat);
      bead.position.y = -len + i * 0.14 + 0.05;
      bead.rotation.y = i;
      pivot.add(bead);
    }
    const drop = new THREE.Group();
    drop.position.y = -len - size * 1.6;
    const cap = new THREE.Mesh(capGeo, goldMat);
    cap.position.y = size * 1.55;
    drop.add(cap);
    const gem = new THREE.Mesh(pendantGeo, crystalMat);
    gem.scale.set(size * 0.62, size * 1.5, size * 0.62);
    drop.add(gem);
    const edges = new THREE.LineSegments(pendantEdges, edgeMat);
    edges.scale.copy(gem.scale);
    drop.add(edges);
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff0d0 }));
    star.scale.setScalar(size * 2.6);
    star.position.set(size * 0.25, size * 0.35, size * 0.5);
    drop.add(star);
    pivot.add(drop);
    strandsGroup.add(pivot);
    gem.userData.idx = pendants.length;
    pendants.push(gem);
    return { pivot, drop, gem, star, phase, pop: -1, spin: 0.4 + (phase % 1) * 0.5 };
  }

  function clearStrands() {
    strandsGroup.traverse((o) => {
      if (o.isMesh && o.geometry !== pendantGeo && o.geometry !== beadGeo && o.geometry !== capGeo) o.geometry.dispose();
      if (o.isSprite) o.material.dispose();
    });
    strandsGroup.clear();
    strands = [];
    pendants = [];
  }

  // Слой точек; у каждой точки свой ритм мерцания (фаза и скорость),
  // яркость — через цвет вершины (при аддитивном смешении это и есть прозрачность)
  function pointsLayer(count, spread, zMin, zMax, size, tint, tex, blending) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
      pos[i * 3 + 2] = zMin + Math.random() * (zMax - zMin);
      phase[i] = Math.random() * Math.PI * 2;
      speed[i] = 0.4 + Math.random() * 1.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      size, map: tex, transparent: true, depthWrite: false,
      blending, vertexColors: true
    }));
    pts.userData = { phase, speed, tint: new THREE.Color(tint) };
    scene.add(pts);
    return pts;
  }
  // Мерцание: каждая точка разгорается и гаснет независимо
  function twinkle(pts, t, minB, maxB, sharp) {
    const { phase, speed, tint } = pts.userData;
    const c = pts.geometry.attributes.color.array;
    for (let i = 0; i < phase.length; i++) {
      const s = (Math.sin(t * speed[i] + phase[i]) + 1) / 2;
      const b = minB + (maxB - minB) * Math.pow(s, sharp);
      c[i * 3] = tint.r * b;
      c[i * 3 + 1] = tint.g * b;
      c[i * 3 + 2] = tint.b * b;
    }
    pts.geometry.attributes.color.needsUpdate = true;
  }
  const isWide = innerWidth > innerHeight;
  // Боке люстр вдали, золотые искры ближе, снег — по всей глубине
  const bokehFar = pointsLayer(46, 26, -14, -6, 1.1, 0xffd9a0, softSprite('rgba(255,225,170,.9)', 'rgba(255,190,110,.35)'), THREE.AdditiveBlending);
  const dust = pointsLayer(160, 12, -3, 3, 0.08, 0xffe9bf, softSprite('rgba(255,245,215,1)', 'rgba(233,199,123,.5)'), THREE.AdditiveBlending);
  const snow = pointsLayer(isWide ? 260 : 140, 16, -5, 4, 0.14, 0xffffff, softSprite('rgba(255,255,255,1)', 'rgba(235,242,255,.55)'), THREE.AdditiveBlending);
  const snowFall = new Float32Array(snow.userData.speed.length);
  for (let i = 0; i < snowFall.length; i++) snowFall[i] = 0.22 + Math.random() * 0.35;

  // Раскладка: телефон — «бахрома люстры» между датой и кнопками, ПК — по бокам от надписи
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    const pxToWorld = visH / h;

    clearStrands();
    // Свободно ли по бокам от надписи? Иначе — дуга под датой, как на телефоне
    const titleHalf = (document.querySelector('.hero-in h1').getBoundingClientRect().width / 2 + 40) * pxToWorld;
    const sideInner = Math.max(titleHalf, visW * 0.12);
    const sideOuter = visW / 2 - 1.4;
    const heroTop = hero.getBoundingClientRect().top;
    // Верх свободной зоны — плашка роли (если уже есть) или дата; низ — подсказка или вкладки
    const above = $('myRole').hidden ? document.querySelector('.date') : $('myRole');
    const below = $('hintBtn').offsetParent ? $('hintBtn') : document.querySelector('.tabs');
    const dateBottom = above.getBoundingClientRect().bottom - heroTop;
    const hintTop = below.getBoundingClientRect().top - heroTop;
    const yTop = visH / 2 - (dateBottom + 24) * pxToWorld;
    const yBot = visH / 2 - (hintTop - 16) * pxToWorld;

    if (camera.aspect >= 1 && sideOuter - sideInner < 1.4) {
      // Средний экран: по две подвески с каждой стороны от даты и кнопок, текст не перекрывают
      const tabsHalf = document.querySelector('.tabs').getBoundingClientRect().width / 2;
      const clearHalf = (tabsHalf + 50) * pxToWorld;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const x = side * Math.min(clearHalf + i * 0.8, visW / 2 - 0.6);
          const size = i ? 0.2 : 0.25;
          const bottom = yBot + 0.2 + i * 0.5;
          strands.push(makeStrand(x, bottom + size * 3.1, i ? -0.4 : 0.4, size, i * 0.9 + (side > 0 ? 0.4 : 0)));
        }
      }
    } else if (camera.aspect < 1) {
      // Телефон: пять подвесок дугой между датой и кнопкой, как низ люстры
      const n = 5;
      const span = visW * 0.7;
      const sizes = [0.17, 0.22, 0.28, 0.22, 0.17];
      const depth = [0.2, -0.3, 0.8, -0.3, 0.2];
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const x = -span / 2 + span * k;
        // Дуга: к центру подвески длиннее, как низ люстры; низ капли не ниже кнопки
        const curve = Math.sin(k * Math.PI);
        const bottom = yTop - (yTop - yBot) * (0.35 + 0.65 * curve);
        const y = bottom + sizes[i] * 3.1;
        strands.push(makeStrand(x, y, depth[i], sizes[i], i * 0.73));
      }
    } else {
      // По обе стороны от центральной надписи
      const inner = sideInner;
      const outer = sideOuter;
      const perSide = clamp(Math.round((outer - inner) / 1.1), 2, 3);
      const ys = [0.9, -0.6, 1.8, -1.6, 0.2, -2.3];
      for (const side of [-1, 1]) {
        for (let i = 0; i < perSide; i++) {
          const k = perSide === 1 ? 0 : i / (perSide - 1);
          const x = side * (inner + (outer - inner) * k);
          const size = 0.24 + ((i * 7) % 3) * 0.05;
          strands.push(makeStrand(x, ys[i % ys.length], ((i * 5) % 3) * 0.5 - 0.5, size, i * 0.9 + (side > 0 ? 0.4 : 0)));
        }
      }
    }
  }
  layout();
  addEventListener('resize', layout);

  // Выбор подвески
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const res = ray.intersectObjects(pendants, false);
    return res.length ? strands[res[0].object.userData.idx] : null;
  }
  canvas.addEventListener('click', (e) => {
    const s = hit(e);
    if (s && s.pop < 0) s.pop = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    canvas.classList.toggle('pointer', !!hit(e));
  });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }).observe(hero);

  const clock = new THREE.Clock();
  let slow = 0, frames = 0;
  const sway = reduceMotion ? 0.012 : 0.045;

  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // Слабое устройство — снижаем чёткость
    if (frames < 120) {
      frames++;
      if (dt > 0.034) slow++;
      if (frames === 120 && slow > 60 && pixelRatio > 1) {
        pixelRatio = 1;
        renderer.setPixelRatio(1);
        layout();
      }
    }

    cur.x += (target.x - cur.x) * 0.06;
    cur.y += (target.y - cur.y) * 0.06;
    camera.position.x = cur.x * 0.9;
    camera.position.y = -cur.y * 0.6;
    camera.lookAt(0, 0, 0);
    applyDomParallax();

    const sy = scrollY;
    if (sy < innerHeight) canvas.style.transform = `translateY(${sy * 0.35}px)`;

    for (const s of strands) {
      s.pivot.rotation.z = Math.sin(t * 0.8 + s.phase) * sway;
      s.pivot.rotation.x = Math.sin(t * 0.55 + s.phase) * sway * 0.5;
      // Искра вспыхивает и гаснет в своём ритме
      const tw = Math.max(0, Math.sin(t * 1.7 + s.phase * 3));
      s.star.material.opacity = Math.pow(tw, 6);
      if (s.pop >= 0) {
        // Тап: капля делает два оборота и ярко вспыхивает, потом карточка
        s.pop += dt;
        const k = Math.min(s.pop / 0.9, 1);
        const ease = 1 - Math.pow(1 - k, 3);
        s.drop.rotation.y = ease * Math.PI * 4;
        s.drop.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.35);
        s.star.material.opacity = Math.sin(k * Math.PI);
        if (k >= 1) {
          s.pop = -1;
          s.drop.scale.setScalar(1);
          showRole();
        }
      } else {
        s.drop.rotation.y += dt * s.spin;
      }
    }

    // Искры и огни мерцают вразнобой
    twinkle(bokehFar, t, 0.05, 0.45, 2);
    twinkle(dust, t, 0, 1, 4);

    // Снег: медленно падает и покачивается, у каждой снежинки своя скорость
    const sp = snow.geometry.attributes.position.array;
    const ph = snow.userData.phase;
    for (let i = 0, j = 0; j < snowFall.length; i += 3, j++) {
      sp[i + 1] -= snowFall[j] * dt * (reduceMotion ? 0.3 : 1);
      sp[i] += Math.sin(t * 0.7 + ph[j]) * 0.12 * dt;
      if (sp[i + 1] < -5.5) {
        sp[i + 1] = 5.5;
        sp[i] = (Math.random() - 0.5) * 16;
      }
    }
    snow.geometry.attributes.position.needsUpdate = true;
    twinkle(snow, t * 0.3, 0.4, 0.9, 1);

    renderer.render(scene, camera);
  });
}
