// Слайд-шоу фотостены для проектора: новые фото — сразу, остальные — по кругу
import { API } from './config.js?v=3';

const SHOW_MS = 8000;   // сколько держится один кадр
const POLL_MS = 8000;   // проверка новых фото
const SYNC_MS = 120000; // полная сверка списка (скрытые модератором уходят)

const slides = [document.getElementById('slideA'), document.getElementById('slideB')];
const empty = document.getElementById('empty');
const tip = document.getElementById('tip');

let pool = [];      // все опубликованные фото
let queue = [];     // свежие, показать вне очереди
let order = [];     // перемешанный круг из pool
let newest = 0;
let cur = 0;        // активный слой
let shownId = null;

async function getPhotos(params) {
  const res = await fetch(`${API}/api/photos?${params}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('network');
  return (await res.json()).photos;
}

// Полный список опубликованных фото (постранично)
async function syncAll() {
  try {
    const all = [];
    let before = 0;
    for (let i = 0; i < 20; i++) {
      const page = await getPhotos(before ? `before=${before}&limit=100` : 'limit=100');
      all.push(...page);
      if (page.length < 100) break;
      before = page[page.length - 1].created;
    }
    const ids = new Set(all.map((p) => p.id));
    pool = all;
    queue = queue.filter((p) => ids.has(p.id));
    order = order.filter((p) => ids.has(p.id));
    for (const p of all) newest = Math.max(newest, p.created);
  } catch (e) {
    // нет связи — оставляем что есть
  }
}

async function pollNew() {
  try {
    const list = await getPhotos(`since=${newest}&limit=50`);
    for (const p of list.reverse()) {
      if (pool.some((x) => x.id === p.id)) continue;
      pool.unshift(p);
      queue.push(p);
      newest = Math.max(newest, p.created);
    }
  } catch (e) {
    // нет связи
  }
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick() {
  if (queue.length) return queue.shift();
  if (!pool.length) return null;
  if (!order.length) order = shuffle(pool.slice());
  let p = order.shift();
  // не повторять тот же кадр подряд
  if (p && p.id === shownId && pool.length > 1) {
    if (!order.length) order = shuffle(pool.slice());
    p = order.shift();
  }
  return p;
}

function load(p) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${API}/api/img/${p.id}`;
  });
}

async function next() {
  const p = pick();
  if (!p) {
    empty.hidden = false;
    slides.forEach((s) => s.classList.remove('on'));
    shownId = null;
    return;
  }
  const img = await load(p);
  if (!img) {
    // фото скрыли или удалили — убираем из круга
    pool = pool.filter((x) => x.id !== p.id);
    return;
  }
  empty.hidden = true;
  if (p.id === shownId) return;
  const nextLayer = slides[1 - cur];
  const el = nextLayer.querySelector('img');
  el.src = img.src;
  el.alt = p.name ? `Фото: ${p.name}` : 'Фото гостя';
  nextLayer.querySelector('.cap').textContent = p.name || '';
  // перезапуск анимации наезда
  nextLayer.classList.remove('on');
  void nextLayer.offsetWidth;
  nextLayer.classList.add('on');
  slides[cur].classList.remove('on');
  cur = 1 - cur;
  shownId = p.id;
}

// Полный экран и скрытие курсора
document.addEventListener('click', () => {
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
});
let idleTimer = null;
function wake() {
  document.body.classList.remove('idle');
  tip.classList.remove('off');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    document.body.classList.add('idle');
    tip.classList.add('off');
  }, 3000);
}
document.addEventListener('mousemove', wake);
wake();

// Экран не гаснет, пока идёт показ (где поддерживается)
async function keepAwake() {
  try {
    if ('wakeLock' in navigator) await navigator.wakeLock.request('screen');
  } catch (e) {
    // не поддерживается — не страшно
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
keepAwake();

(async () => {
  await syncAll();
  await next();
  setInterval(next, SHOW_MS);
  setInterval(pollNew, POLL_MS);
  setInterval(syncAll, SYNC_MS);
})();

// ---------- Конкурс образов: баннер голосования и объявление победителя ----------
const REVEAL_MS = 75000; // сколько держится объявление после «Показать победителя»
const banner = document.getElementById('voteBanner');
const reveal = document.getElementById('reveal');
let revealKey = '';
let revealTimer = null;

function hideReveal() {
  reveal.hidden = true;
  revealKey = '';
}

async function pollVote() {
  let d;
  try {
    const res = await fetch(`${API}/api/looks`, { cache: 'no-store' });
    if (!res.ok) return;
    d = await res.json();
  } catch (e) {
    return;
  }
  const voting = d.vote === 'open';
  banner.hidden = !voting;
  document.getElementById('qrImg').src = voting ? 'wall-qr-looks.png?v=1' : 'wall-qr.png?v=3';
  document.getElementById('qrCap').textContent = voting ? 'Голосуй за образ' : 'Добавь своё фото';

  const left = REVEAL_MS - (d.now - d.vote_t);
  if (d.vote === 'shown' && d.winners.length && left > 0) {
    const key = d.vote_t + ':' + d.winners.map((w) => w.id).join();
    if (key === revealKey) return;
    revealKey = key;
    const box = document.getElementById('revealWin');
    box.textContent = '';
    for (const w of d.winners) {
      const fig = document.createElement('figure');
      const crown = document.createElement('span');
      crown.className = 'crown';
      crown.textContent = '👑 ЛУЧШИЙ ОБРАЗ';
      const img = document.createElement('img');
      img.src = `${API}/api/look-img/${w.id}`;
      img.alt = w.name ? `Победитель: ${w.name}` : 'Победитель';
      const cap = document.createElement('figcaption');
      cap.textContent = w.name || '';
      fig.append(crown, img, cap);
      box.appendChild(fig);
    }
    // перезапуск анимаций
    reveal.hidden = true;
    void reveal.offsetWidth;
    reveal.hidden = false;
    clearTimeout(revealTimer);
    revealTimer = setTimeout(hideReveal, left);
  } else if (!reveal.hidden && d.vote !== 'shown') {
    hideReveal();
  }
}
pollVote();
setInterval(pollVote, 4000);
