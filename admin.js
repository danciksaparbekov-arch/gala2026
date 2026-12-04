// Модерация фотостены. Ключ хранится только в sessionStorage этой вкладки
// и уходит лишь в заголовке X-Admin-Key к API (не в адресе страницы).
import { API } from './config.js?v=3';

const $ = (id) => document.getElementById(id);
const KEY = 'galaAdminKey';
let key = sessionStorage.getItem(KEY) || '';
let photos = [];
let filter = null;
let sig = '';
const blobs = new Map(); // id -> blob URL

async function api(path, body) {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-Admin-Key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store'
  });
  if (res.status === 401) throw new Error('unauthorized');
  if (!res.ok) throw new Error('network');
  return res;
}

function say(text) { $('msg').textContent = text; }

// ---------- Вход ----------
$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  key = $('key').value.trim();
  $('key').value = '';
  $('loginErr').textContent = '';
  try {
    await load();
    sessionStorage.setItem(KEY, key);
    start();
  } catch (err) {
    key = '';
    $('loginErr').textContent = err.message === 'unauthorized' ? 'Неверный ключ.' : 'Нет связи с API.';
  }
});

$('logout').addEventListener('click', () => {
  sessionStorage.removeItem(KEY);
  location.reload();
});

// ---------- Данные ----------
async function load() {
  const data = await (await api('/api/admin/list')).json();
  photos = data.photos;
  $('optManual').checked = data.settings.mode === 'manual';
  $('optUploads').checked = data.settings.uploads === 'on';
  const n = { pending: 0, live: 0, hidden: 0 };
  for (const p of photos) n[p.status]++;
  $('nPending').textContent = n.pending;
  $('nLive').textContent = n.live;
  $('nHidden').textContent = n.hidden;
  if (!filter) filter = n.pending ? 'pending' : 'live';
  const s = photos.map((p) => p.id + p.status).join() + filter;
  if (s !== sig) {
    sig = s;
    draw();
  }
}

async function refresh() {
  try {
    await load();
  } catch (err) {
    if (err.message === 'unauthorized') {
      sessionStorage.removeItem(KEY);
      location.reload();
    } else {
      say('Нет связи с API, повторим позже.');
    }
  }
}

// ---------- Картинки по ключу (через fetch, т.к. <img> не умеет слать заголовок) ----------
const io = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    io.unobserve(en.target);
    showImg(en.target);
  }
}, { rootMargin: '300px' });

async function showImg(img) {
  const id = img.dataset.id;
  if (!blobs.has(id)) {
    try {
      const res = await api(`/api/admin/img/${id}`);
      blobs.set(id, URL.createObjectURL(await res.blob()));
    } catch (e) {
      return;
    }
  }
  img.src = blobs.get(id);
}

// ---------- Отрисовка ----------
const ACTIONS = {
  pending: [['live', 'На стену'], ['hidden', 'Скрыть']],
  live: [['hidden', 'Скрыть']],
  hidden: [['live', 'Вернуть']]
};

function draw() {
  for (const b of document.querySelectorAll('.tabs button')) {
    b.setAttribute('aria-selected', String(b.dataset.f === filter));
  }
  const grid = $('grid');
  grid.textContent = '';
  const list = photos.filter((p) => p.status === filter);
  say(list.length ? '' : 'Здесь пусто.');
  for (const p of list) {
    const item = document.createElement('div');
    item.className = 'item';
    const pic = document.createElement('div');
    pic.className = 'pic';
    const img = document.createElement('img');
    img.alt = p.name || 'Фото';
    img.dataset.id = p.id;
    pic.appendChild(img);
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = p.name || '';
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = new Date(p.created).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
      + ' · ' + Math.round(p.size / 1024) + ' КБ';
    const acts = document.createElement('div');
    acts.className = 'acts';
    for (const [status, label] of ACTIONS[p.status]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (status === 'hidden') b.className = 'ghost';
      b.addEventListener('click', () => setStatus(p, status, acts));
      acts.appendChild(b);
    }
    item.append(pic, name, meta, acts);
    grid.appendChild(item);
    io.observe(img);
  }
}

async function setStatus(p, status, acts) {
  for (const b of acts.querySelectorAll('button')) b.disabled = true;
  try {
    await api('/api/admin/status', { id: p.id, status });
    await refresh();
  } catch (e) {
    say('Не получилось, попробуйте ещё раз.');
    for (const b of acts.querySelectorAll('button')) b.disabled = false;
  }
}

for (const b of document.querySelectorAll('.tabs button')) {
  b.addEventListener('click', () => {
    filter = b.dataset.f;
    sig = '';
    refresh();
  });
}

async function saveSettings(body, input) {
  input.disabled = true;
  try {
    await api('/api/admin/settings', body);
    await refresh();
  } catch (e) {
    say('Настройка не сохранилась.');
    input.checked = !input.checked;
  } finally {
    input.disabled = false;
  }
}
$('optManual').addEventListener('change', (e) => saveSettings({ mode: e.target.checked ? 'manual' : 'auto' }, e.target));
$('optUploads').addEventListener('change', (e) => saveSettings({ uploads: e.target.checked ? 'on' : 'off' }, e.target));

let timer = null;
function start() {
  $('login').hidden = true;
  $('panel').hidden = false;
  if (!timer) timer = setInterval(refresh, 15000);
}

if (key) {
  refresh().then(() => { if (photos.length || filter) start(); });
}
