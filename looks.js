// Конкурс «Лучший образ»: одно фото с устройства (можно удалить и загрузить другое),
// один голос (можно сменить, пока голосование открыто), итоги — после команды админа.
// Устройство узнаётся по случайному ключу в localStorage (без входа и без личных данных).
import { API, LOOK_ERRORS } from './config.js?v=5';
import { loadImage, render, toJpeg } from './frame.js?v=3';

const $ = (id) => document.getElementById(id);
const GUEST_KEY = 'galaGuest';
const POLL_MS = 10000;

function guestKey() {
  let k = '';
  try { k = localStorage.getItem(GUEST_KEY) || ''; } catch (e) {}
  if (!/^[a-f0-9]{32}$/.test(k)) {
    const b = crypto.getRandomValues(new Uint8Array(16));
    k = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(GUEST_KEY, k); } catch (e) {}
  }
  return k;
}
const GUEST = guestKey();

const STATE_TEXT = {
  idle: 'Голосование откроется на празднике. Пока можно загрузить своё фото.',
  open: 'Голосование открыто! Нажми ♥ под лучшим образом. Передумаешь — выбери другой.',
  closed: 'Голосование завершено. Итоги — скоро на большом экране!',
  shown: ''
};

let data = { vote: 'idle', looks: [], winners: [], looks_open: 'on' };
let me = { look: null, vote: null };
let source = null;
let size = null;
let busy = false;
let sig = '';

function say(text, kind = '') {
  const st = $('lkStatus');
  st.textContent = text;
  st.dataset.kind = kind;
}

async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    cache: 'no-store',
    ...opts,
    headers: { 'X-Guest': GUEST, ...(opts.headers || {}) }
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'network');
  return body;
}

async function load() {
  try {
    const [d, m] = await Promise.all([api('/api/looks'), api('/api/me')]);
    data = d;
    me = m;
    draw();
  } catch (e) {
    // нет связи — попробуем позже
  }
}

function draw() {
  const s = JSON.stringify([data.vote, data.looks_open, data.looks.map((l) => l.id), data.winners, me]);
  if (s === sig) return;
  sig = s;
  const open = data.vote === 'idle' || data.vote === 'open';

  const st = $('lkState');
  st.textContent = STATE_TEXT[data.vote] || '';
  st.dataset.s = data.vote;

  // Победители
  const win = $('lkWinners');
  win.textContent = '';
  win.hidden = !(data.vote === 'shown' && data.winners.length);
  for (const w of data.winners) {
    const fig = document.createElement('figure');
    fig.className = 'winner';
    const lab = document.createElement('span');
    lab.className = 'crown-label';
    lab.textContent = '👑 Лучший образ вечера';
    const img = document.createElement('img');
    img.src = `${API}/api/look-img/${w.id}`;
    img.alt = w.name ? `Победитель: ${w.name}` : 'Победитель';
    const cap = document.createElement('figcaption');
    cap.textContent = w.name || '';
    fig.append(lab, img, cap);
    win.appendChild(fig);
  }

  // Моё фото / загрузка
  const mine = me.look;
  $('myLook').hidden = !mine;
  if (mine) {
    $('myLookImg').src = mine.status === 'live' ? `${API}/api/look-img/${mine.id}` : '';
    $('myLookImg').hidden = mine.status !== 'live';
    $('myLookNote').textContent = (mine.name ? mine.name : '')
      + (mine.status === 'hidden' ? ' — фото скрыто модератором, загрузите другое' : '');
    $('myLookDel').hidden = !open;
  }
  $('lkForm').hidden = !!mine || !open || data.looks_open !== 'on';

  // Галерея с кнопками голоса
  const grid = $('lkGrid');
  grid.textContent = '';
  const winIds = new Set(data.winners.map((w) => w.id));
  for (const l of data.looks) {
    if (winIds.has(l.id)) continue;
    const fig = document.createElement('figure');
    fig.className = 'look';
    const img = document.createElement('img');
    img.src = `${API}/api/look-img/${l.id}`;
    img.alt = l.name ? `Образ: ${l.name}` : 'Образ гостя';
    img.loading = 'lazy';
    img.decoding = 'async';
    const cap = document.createElement('figcaption');
    cap.textContent = l.name || '';
    fig.append(img, cap);
    if (data.vote === 'open') {
      if (mine && mine.id === l.id) {
        const p = document.createElement('p');
        p.className = 'mine';
        p.textContent = 'Это вы';
        fig.appendChild(p);
      } else {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'vote';
        const chosen = me.vote === l.id;
        b.setAttribute('aria-pressed', String(chosen));
        b.textContent = chosen ? '♥ Ваш голос' : '♡ Голосовать';
        b.addEventListener('click', () => vote(l.id, b));
        fig.appendChild(b);
      }
    }
    grid.appendChild(fig);
  }
}

async function vote(id, btn) {
  if (busy || me.vote === id) return;
  busy = true;
  btn.disabled = true;
  try {
    await api('/api/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    me.vote = id;
    say('Голос принят! Можно передумать, пока голосование открыто.', 'ok');
    draw();
  } catch (e) {
    say(LOOK_ERRORS[e.message] || 'Нет связи. Попробуйте ещё раз.', 'error');
    btn.disabled = false;
    if (e.message === 'vote_closed' || e.message === 'not_found') load();
  } finally {
    busy = false;
  }
}

// ---------- Загрузка своего фото ----------
$('lkFile').addEventListener('change', async () => {
  const file = $('lkFile').files && $('lkFile').files[0];
  if (!file) return;
  say('Готовим фото…');
  $('lkSend').disabled = true;
  try {
    source = await loadImage(file);
    size = render($('lkCanvas'), source, false);
    $('lkPreview').hidden = false;
    $('lkSend').disabled = false;
    say('');
  } catch (e) {
    source = null;
    $('lkPreview').hidden = true;
    say('Не получилось открыть это фото. Попробуйте другое.', 'error');
  }
});

$('lkForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!source || busy) return;
  busy = true;
  $('lkSend').disabled = true;
  say('Отправляем…');
  try {
    const blob = await toJpeg($('lkCanvas'));
    await api('/api/look', {
      method: 'POST',
      body: blob,
      headers: {
        'Content-Type': 'image/jpeg',
        'X-Name': encodeURIComponent($('lkName').value.trim().slice(0, 40)),
        'X-W': String(size.w),
        'X-H': String(size.h)
      }
    });
    source = null;
    $('lkFile').value = '';
    $('lkPreview').hidden = true;
    say('Готово! Ваш образ участвует в конкурсе.', 'ok');
    sig = '';
    await load();
  } catch (err) {
    say(LOOK_ERRORS[err.message] || 'Нет связи. Попробуйте ещё раз.', 'error');
    $('lkSend').disabled = !source;
    if (err.message === 'exists') load();
  } finally {
    busy = false;
  }
});

$('myLookDel').addEventListener('click', async () => {
  if (busy) return;
  if (!confirm('Удалить фото с конкурса? Голоса за него пропадут.')) return;
  busy = true;
  try {
    await api('/api/look/delete', { method: 'POST' });
    say('Фото удалено — можно загрузить другое.', 'ok');
    sig = '';
    await load();
  } catch (e) {
    say(LOOK_ERRORS[e.message] || 'Нет связи. Попробуйте ещё раз.', 'error');
  } finally {
    busy = false;
  }
});

// Опрос — только пока раздел на экране
let timer = null;
new IntersectionObserver(([en]) => {
  if (en.isIntersecting && !timer) {
    load();
    timer = setInterval(load, POLL_MS);
  } else if (!en.isIntersecting && timer) {
    clearInterval(timer);
    timer = null;
  }
}).observe($('looks'));
load();
