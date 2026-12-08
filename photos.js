// Фотостена на сайте: загрузка фото гостем и галерея опубликованных
import { API, UPLOAD_ERRORS } from './config.js?v=3';
import { loadImage, render, toJpeg } from './frame.js?v=3';
import { GUEST } from './guest.js?v=1';

const $ = (id) => document.getElementById(id);
const form = $('upForm');
const fileIn = $('upFile');
const canvas = $('upCanvas');
const preview = $('upPreview');
const nameIn = $('upName');
const frameIn = $('upFrame');
const sendBtn = $('upSend');
const status = $('upStatus');
const gallery = $('gallery');
const moreBtn = $('moreBtn');

let source = null;
let size = null;
let busy = false;

function say(text, kind = '') {
  status.textContent = text;
  status.dataset.kind = kind;
}

// ---------- Загрузка ----------
// Шрифты подписи на рамке должны быть загружены до рисования на canvas
const fontsForFrame = document.fonts
  ? Promise.all([
      document.fonts.load('40px "Great Vibes"', 'Gala'),
      document.fonts.load('500 20px Cinzel', 'SHINTREE'),
      document.fonts.load('500 20px "Cormorant Garamond"', '27 декабря 2026')
    ]).catch(() => {})
  : Promise.resolve();

// Если приём фото закрыт — сразу говорим об этом
fetch(API + '/api/config', { cache: 'no-store' })
  .then((r) => r.json())
  .then((c) => {
    if (c.uploads !== 'on') {
      form.querySelector('.pick').hidden = true;
      say(UPLOAD_ERRORS.closed);
    }
  })
  .catch(() => {});

fileIn.addEventListener('change', async () => {
  const file = fileIn.files && fileIn.files[0];
  if (!file) return;
  say('Готовим фото…');
  sendBtn.disabled = true;
  try {
    source = await loadImage(file);
    await fontsForFrame;
    size = render(canvas, source, frameIn.checked);
    preview.hidden = false;
    sendBtn.disabled = false;
    say('');
  } catch (e) {
    source = null;
    preview.hidden = true;
    say('Не получилось открыть это фото. Попробуйте другое.', 'error');
  }
});

frameIn.addEventListener('change', () => {
  if (source) size = render(canvas, source, frameIn.checked);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!source || busy) return;
  busy = true;
  sendBtn.disabled = true;
  say('Отправляем…');
  try {
    const blob = await toJpeg(canvas);
    const res = await fetch(API + '/api/upload', {
      method: 'POST',
      body: blob,
      headers: {
        'Content-Type': 'image/jpeg',
        'X-Guest': GUEST,
        'X-Name': encodeURIComponent(nameIn.value.trim().slice(0, 40)),
        'X-W': String(size.w),
        'X-H': String(size.h)
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'network');
    if (data.id) mine.add(data.id);
    say(data.status === 'pending'
      ? 'Спасибо! Фото появится на стене после проверки.'
      : 'Готово! Ваше фото уже на стене.', 'ok');
    source = null;
    fileIn.value = '';
    preview.hidden = true;
    refresh();
  } catch (err) {
    say(UPLOAD_ERRORS[err.message] || 'Нет связи с фотостеной. Попробуйте ещё раз.', 'error');
    sendBtn.disabled = !source;
  } finally {
    busy = false;
  }
});

// ---------- Галерея ----------
const shown = new Map(); // id -> элемент
const mine = new Set();  // мои фото (загружены с этого устройства) — их можно удалить

async function loadMine() {
  try {
    const res = await fetch(API + '/api/my-photos', { cache: 'no-store', headers: { 'X-Guest': GUEST } });
    const d = await res.json();
    for (const p of d.photos || []) mine.add(p.id);
    for (const [id, el] of shown) markMine(id, el);
  } catch (e) {
    // нет связи — кнопки появятся позже
  }
}

function markMine(id, fig) {
  if (!mine.has(id) || fig.querySelector('.del')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'del';
  b.textContent = 'Удалить моё фото';
  b.addEventListener('click', () => deletePhoto(id, fig, b));
  fig.appendChild(b);
}

async function deletePhoto(id, fig, b) {
  if (!confirm('Удалить это фото со стены?')) return;
  b.disabled = true;
  try {
    const res = await fetch(API + '/api/photo/delete', {
      method: 'POST',
      headers: { 'X-Guest': GUEST, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    if (!res.ok && res.status !== 404) throw new Error('network');
    fig.remove();
    shown.delete(id);
    mine.delete(id);
    say('Фото удалено со стены.', 'ok');
  } catch (e) {
    b.disabled = false;
    say('Не получилось удалить. Попробуйте ещё раз.', 'error');
  }
}
let newest = 0;
let oldest = 0;

function card(p) {
  const fig = document.createElement('figure');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ph';
  const img = document.createElement('img');
  img.src = `${API}/api/img/${p.id}`;
  img.alt = p.name ? `Фото: ${p.name}` : 'Фото гостя';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.width = p.w;
  img.height = p.h;
  btn.appendChild(img);
  btn.addEventListener('click', () => openLightbox(p));
  fig.appendChild(btn);
  if (p.name) {
    const cap = document.createElement('figcaption');
    cap.textContent = p.name;
    fig.appendChild(cap);
  }
  markMine(p.id, fig);
  return fig;
}

async function fetchPhotos(params) {
  const res = await fetch(`${API}/api/photos?${params}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('network');
  return (await res.json()).photos;
}

// Новые фото — в начало
async function refresh() {
  try {
    const list = await fetchPhotos(`since=${newest}&limit=30`);
    for (const p of list.reverse()) {
      if (shown.has(p.id)) continue;
      const el = card(p);
      gallery.prepend(el);
      shown.set(p.id, el);
      newest = Math.max(newest, p.created);
      if (!oldest || p.created < oldest) oldest = p.created;
    }
    if (!newest && !shown.size) moreBtn.hidden = true;
  } catch (e) {
    // нет связи — попробуем в следующий раз
  }
}

// Более старые — по кнопке
async function loadMore() {
  if (!oldest) return;
  try {
    const list = await fetchPhotos(`before=${oldest}&limit=24`);
    for (const p of list) {
      if (shown.has(p.id)) continue;
      const el = card(p);
      gallery.appendChild(el);
      shown.set(p.id, el);
      oldest = Math.min(oldest, p.created);
    }
    moreBtn.hidden = list.length < 24;
  } catch (e) {
    // нет связи
  }
}
moreBtn.addEventListener('click', loadMore);

async function firstLoad() {
  try {
    const list = await fetchPhotos('limit=24');
    for (const p of list) {
      const el = card(p);
      gallery.appendChild(el);
      shown.set(p.id, el);
      newest = Math.max(newest, p.created);
      oldest = oldest ? Math.min(oldest, p.created) : p.created;
    }
    moreBtn.hidden = list.length < 24;
  } catch (e) {
    // нет связи
  }
}

// Опрос только пока раздел на экране
let timer = null;
new IntersectionObserver(([en]) => {
  if (en.isIntersecting && !timer) {
    refresh();
    timer = setInterval(refresh, 20000);
  } else if (!en.isIntersecting && timer) {
    clearInterval(timer);
    timer = null;
  }
}).observe($('photos'));

firstLoad().then(loadMine);

// ---------- Просмотр фото ----------
const box = $('lightbox');
const boxImg = $('lbImg');
const boxCap = $('lbCap');
let lbFocus = null;
function openLightbox(p) {
  lbFocus = document.activeElement;
  boxImg.src = `${API}/api/img/${p.id}`;
  boxImg.alt = p.name ? `Фото: ${p.name}` : 'Фото гостя';
  boxCap.textContent = p.name || '';
  box.hidden = false;
  $('lbClose').focus();
}
function closeLightbox() {
  box.hidden = true;
  boxImg.removeAttribute('src');
  if (lbFocus && lbFocus.focus) lbFocus.focus();
}
$('lbClose').addEventListener('click', closeLightbox);
box.addEventListener('click', (e) => { if (e.target === box) closeLightbox(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) closeLightbox(); });
