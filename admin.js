// Модерация фотостены. Ключ хранится только в sessionStorage этой вкладки
// и уходит лишь в заголовке X-Admin-Key к API (не в адресе страницы).
import { API } from './config.js?v=3';

const $ = (id) => document.getElementById(id);
const KEY = 'galaAdminKey';
let key = sessionStorage.getItem(KEY) || '';
// Вход по личной ссылке …/admin.php#key=… — ключ сразу убираем из адресной строки
const fromLink = location.hash.match(/^#key=([A-Za-z0-9]{16,200})$/);
if (fromLink) {
  key = fromLink[1];
  sessionStorage.setItem(KEY, key);
  history.replaceState(null, '', location.pathname + location.search);
}
let level = '';
const LEVEL_NAMES = { owner: 'владелец', host: 'ведущий', mod: 'модератор' };
let photos = [];
let wishes = [];
let looks = [];
let voters = 0;
let stage = { state: 'idle', t: 0 };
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
  const [me, data, wd, sd, ld] = await Promise.all([
    api('/api/admin/me').then((r) => r.json()),
    api('/api/admin/list').then((r) => r.json()),
    api('/api/admin/wishes').then((r) => r.json()),
    fetch(API + '/api/stage', { cache: 'no-store' }).then((r) => r.json()).catch(() => stage),
    api('/api/admin/looks').then((r) => r.json())
  ]);
  if (me.level !== level) {
    level = me.level;
    document.body.dataset.level = level;
    $('whoami').textContent = 'Вы: ' + me.name + ' · ' + (LEVEL_NAMES[level] || level);
    $('whoami').hidden = false;
    if (level === 'owner') loadMods();
    showScreens(me.stage);
  }
  looks = ld.looks;
  voters = ld.voters;
  showVote(data.settings.vote);
  $('optRoles').checked = data.settings.roles === 'on';
  $('optLooks').checked = data.settings.looks !== 'off';
  $('nLooks').textContent = looks.filter((l) => l.status === 'live').length;
  photos = data.photos;
  wishes = wd.wishes;
  stage = sd;
  showStage();
  $('optManual').checked = data.settings.mode === 'manual';
  $('optUploads').checked = data.settings.uploads === 'on';
  $('optWishes').checked = data.settings.wishes !== 'off';
  $('nWishes').textContent = wishes.filter((w) => w.status === 'live' && w.src !== 'org').length;
  const n = { pending: 0, live: 0, hidden: 0 };
  for (const p of photos) n[p.status]++;
  $('nPending').textContent = n.pending;
  $('nLive').textContent = n.live;
  $('nHidden').textContent = n.hidden;
  if (!filter) filter = n.pending ? 'pending' : 'live';
  const s = photos.map((p) => p.id + p.status).join() + wishes.map((w) => w.id + w.status).join() + looks.map((l) => l.id + l.status + l.votes).join() + filter;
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
  const id = img.dataset.path;
  if (!blobs.has(id)) {
    try {
      const res = await api(id);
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
  grid.className = filter === 'wishes' ? 'wishes' : 'grid';
  if (filter === 'wishes') return drawWishes(grid);
  if (filter === 'looks') return drawLooks(grid);
  const list = photos.filter((p) => p.status === filter);
  say(list.length ? '' : 'Здесь пусто.');
  for (const p of list) {
    const item = document.createElement('div');
    item.className = 'item';
    const pic = document.createElement('div');
    pic.className = 'pic';
    const img = document.createElement('img');
    img.alt = p.name || 'Фото';
    img.dataset.path = `/api/admin/img/${p.id}`;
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

// ---------- Фразы 2027 ----------
// Готовые варианты для «Фраз от организаторов» (те же, что в демо экрана номера)
const ORG_SUGGEST = ['Отпуск на Иссык-Куле', 'Премию 💰', 'Повышение зарплаты', 'Новый iPhone', 'Меньше созвонов',
  'Чтобы склад не терял коробки', 'Сдать на права', 'Выйти замуж 💍', 'Похудеть к лету', 'Свою квартиру',
  'Поездку в Дубай', 'Больше выходных', 'Здоровья маме', 'Выучить английский', 'Закрыть план к 20-му',
  'Тишины в чатах по ночам', 'Новых клиентов', 'Чтобы 1С не зависала', 'Котика 🐱', 'Кофемашину в офис',
  'Корпоратив летом', 'Мира и добра', 'Новую машину 🚗', 'Путешествие в Японию', 'Сбычи мечт',
  'Спокойствия', 'Закончить ремонт', 'Курьеров без опозданий', 'Много смеха', 'Любви ❤️',
  'Стабильности', 'Горы по выходным ⛰️', 'Наконец-то выспаться', 'Командного духа 💪', 'Рост продаж x2',
  'Отпуск на море', 'Здоровья близким', 'Путешествий', 'Меньше отчётов', 'Повышения', 'Мира и тепла',
  'Своё жильё', 'Удачи', 'Чудес', 'Новых друзей'];

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

async function addOrg(text, btn) {
  if (btn) btn.disabled = true;
  try {
    await api('/api/admin/org-wish', { text });
    sig = '';
    await refresh();
  } catch (e) {
    say('Не получилось добавить фразу (от 2 до 60 символов).');
    if (btn) btn.disabled = false;
  }
}

function drawOrg(grid) {
  const org = wishes.filter((w) => w.src === 'org');
  const box = el('div', 'org');
  box.dataset.need = 'host';
  box.appendChild(el('h3', '', 'Фразы от организаторов — ' + org.length));
  box.appendChild(el('p', 'hint', 'Покажутся на экране номера вместе с фразами сотрудников. Нажмите на готовый вариант или впишите свою.'));
  const form = el('form', 'org-add');
  const inp = el('input');
  inp.type = 'text';
  inp.maxLength = 60;
  inp.placeholder = 'Своя фраза, например: Отпуск всем отделом';
  inp.setAttribute('aria-label', 'Своя фраза');
  const add = el('button', '', 'Добавить');
  add.type = 'submit';
  form.append(inp, add);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (inp.value.trim()) addOrg(inp.value.trim(), add);
  });
  box.appendChild(form);
  for (const w of org) {
    const row = el('div', 'wish');
    const b = el('button', 'ghost', 'Убрать');
    b.type = 'button';
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await api('/api/admin/org-wish/delete', { id: w.id });
        sig = '';
        await refresh();
      } catch (e) {
        say('Не получилось убрать, попробуйте ещё раз.');
        b.disabled = false;
      }
    });
    row.append(el('div', 'text', w.text), b);
    box.appendChild(row);
  }
  const have = new Set(org.map((w) => w.text.toLowerCase()));
  const rest = ORG_SUGGEST.filter((t) => !have.has(t.toLowerCase()));
  if (rest.length) {
    box.appendChild(el('p', 'hint', 'Готовые варианты — нажмите, чтобы добавить:'));
    const chips = el('div', 'chips');
    for (const t of rest) {
      const c = el('button', 'chip', '+ ' + t);
      c.type = 'button';
      c.addEventListener('click', () => addOrg(t, c));
      chips.appendChild(c);
    }
    box.appendChild(chips);
  }
  grid.appendChild(box);
}

function drawWishes(grid) {
  drawOrg(grid);
  const guests = wishes.filter((w) => w.src !== 'org');
  grid.appendChild(el('h3', '', 'Фразы сотрудников — ' + guests.filter((w) => w.status === 'live').length));
  say('');
  if (!guests.length) grid.appendChild(el('p', 'hint', 'Сотрудники пока ничего не написали.'));
  for (const w of guests) {
    const row = document.createElement('div');
    row.className = 'wish' + (w.status === 'hidden' ? ' hidden' : '');
    const text = document.createElement('div');
    text.className = 'text';
    text.textContent = w.text;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = new Date(w.created).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const b = document.createElement('button');
    b.type = 'button';
    const next = w.status === 'live' ? 'hidden' : 'live';
    b.textContent = next === 'hidden' ? 'Скрыть' : 'Вернуть';
    if (next === 'hidden') b.className = 'ghost';
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await api('/api/admin/wish-status', { id: w.id, status: next });
        await refresh();
      } catch (e) {
        say('Не получилось, попробуйте ещё раз.');
        b.disabled = false;
      }
    });
    row.append(text, meta, b);
    grid.appendChild(row);
  }
}

// ---------- Конкурс образов ----------
function drawLooks(grid) {
  say(looks.length ? 'Сверху — лидеры. Скрытые не участвуют в подсчёте.' : 'Фото на конкурсе пока нет.');
  for (const l of looks) {
    const item = document.createElement('div');
    item.className = 'item' + (l.status === 'hidden' ? ' hidden' : '');
    const pic = document.createElement('div');
    pic.className = 'pic';
    const img = document.createElement('img');
    img.alt = l.name || 'Образ';
    img.dataset.path = `/api/admin/look-img/${l.id}`;
    pic.appendChild(img);
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = l.name || '';
    const votes = document.createElement('div');
    votes.className = 'votes';
    votes.textContent = '♥ ' + l.votes;
    const acts = document.createElement('div');
    acts.className = 'acts';
    const b = document.createElement('button');
    b.type = 'button';
    const next = l.status === 'live' ? 'hidden' : 'live';
    b.textContent = next === 'hidden' ? 'Скрыть' : 'Вернуть';
    if (next === 'hidden') b.className = 'ghost';
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await api('/api/admin/look-status', { id: l.id, status: next });
        await refresh();
      } catch (e) {
        say('Не получилось, попробуйте ещё раз.');
        b.disabled = false;
      }
    });
    acts.appendChild(b);
    item.append(pic, name, votes, acts);
    grid.appendChild(item);
    io.observe(img);
  }
}

const VOTE_NAMES = { idle: 'ещё не открыто', open: 'ИДЁТ голосование', closed: 'закрыто', shown: 'победитель на экране' };
function showVote(state) {
  $('voteNow').textContent = VOTE_NAMES[state] || state;
  $('voteCount').textContent = voters;
}
const VOTE_ASK = {
  closed: 'Закрыть голосование? Голосовать больше будет нельзя.',
  shown: 'Показать победителя на экране и на сайте?',
  idle: 'Вернуть конкурс в ожидание? Голоса сохранятся.'
};
for (const b of document.querySelectorAll('[data-vote]')) {
  b.addEventListener('click', async () => {
    const state = b.dataset.vote;
    if (VOTE_ASK[state] && !confirm(VOTE_ASK[state])) return;
    b.disabled = true;
    try {
      const r = await (await api('/api/admin/vote', { state })).json();
      showVote(r.state);
      refresh();
    } catch (e) {
      say('Команда не дошла — нажмите ещё раз.');
    } finally {
      b.disabled = false;
    }
  });
}

// ---------- Пульт экрана сцены ----------
const STAGE_NAMES = { idle: 'ожидание', run: 'идёт «Deploying…»', final: 'финал' };
function showStage() {
  $('stageNow').textContent = STAGE_NAMES[stage.state] || stage.state;
}
for (const b of document.querySelectorAll('[data-stage]')) {
  b.addEventListener('click', async () => {
    const state = b.dataset.stage;
    if (state === 'idle' && !confirm('Сбросить экран сцены в ожидание?')) return;
    b.disabled = true;
    try {
      stage = await (await api('/api/admin/stage', { state })).json();
      showStage();
      if (state === 'glitch') say('Сбой отправлен — экран покажет его за 1–2 секунды.');
    } catch (e) {
      say('Команда не дошла — нажмите ещё раз.');
    } finally {
      b.disabled = false;
    }
  });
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
$('optRoles').addEventListener('change', (e) => saveSettings({ roles: e.target.checked ? 'on' : 'off' }, e.target));
$('optLooks').addEventListener('change', (e) => saveSettings({ looks: e.target.checked ? 'on' : 'off' }, e.target));
$('optWishes').addEventListener('change', (e) => saveSettings({ wishes: e.target.checked ? 'on' : 'off' }, e.target));

// ---------- Ссылки на экраны ----------
// На korshop.kg страницы — .php, на GitHub Pages — .html. Адрес экрана номера приходит от API (только ведущему/владельцу).
function showScreens(stagePath) {
  const ext = location.pathname.endsWith('.php') ? '.php' : '.html';
  $('lnkWall').href = new URL('wall' + ext, location.href).href;
  if (stagePath && /^[a-z0-9-]+\/$/.test(stagePath)) {
    $('lnkStage').href = new URL(stagePath + '?min=3', location.href).href;
    $('lnkDemo').href = new URL(stagePath + '?demo=1', location.href).href;
    $('lnkStage').hidden = false;
    $('lnkDemo').hidden = false;
  }
}

// ---------- Модераторы (только владелец) ----------
async function loadMods() {
  try {
    const d = await (await api('/api/admin/mods')).json();
    const list = $('modList');
    list.textContent = '';
    for (const m of d.mods) {
      const row = document.createElement('div');
      row.className = 'mod-row' + (m.revoked ? ' off' : '');
      const n = document.createElement('span');
      n.className = 'n';
      n.textContent = m.name;
      const meta = document.createElement('span');
      meta.className = 'm';
      meta.textContent = (LEVEL_NAMES[m.level] || m.level) + (m.revoked ? ' · отозван' : '');
      row.append(n, meta);
      if (!m.revoked) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ghost';
        b.textContent = 'Отозвать';
        b.addEventListener('click', async () => {
          if (!confirm('Отозвать доступ у «' + m.name + '»? Ссылка перестанет работать сразу.')) return;
          b.disabled = true;
          try {
            await api('/api/admin/mods/revoke', { id: m.id });
          } catch (e) {
            say('Не получилось отозвать, попробуйте ещё раз.');
          }
          loadMods();
        });
        row.appendChild(b);
      }
      list.appendChild(row);
    }
  } catch (e) {
    say('Не получилось загрузить список модераторов.');
  }
}

$('modAdd').addEventListener('click', async () => {
  const name = $('modName').value.trim();
  if (!name) {
    $('modName').focus();
    return;
  }
  $('modAdd').disabled = true;
  try {
    const r = await (await api('/api/admin/mods', { name, level: $('modLevel').value })).json();
    $('modLink').value = location.origin + location.pathname + '#key=' + r.key;
    $('modLinkBox').hidden = false;
    $('modName').value = '';
    loadMods();
  } catch (e) {
    say('Не получилось создать ссылку.');
  } finally {
    $('modAdd').disabled = false;
  }
});

$('modCopy').addEventListener('click', async () => {
  const inp = $('modLink');
  try {
    await navigator.clipboard.writeText(inp.value);
    $('modCopy').textContent = 'Скопировано ✔';
  } catch (e) {
    inp.select();
    $('modCopy').textContent = 'Выделено — Ctrl+C';
  }
  setTimeout(() => { $('modCopy').textContent = 'Копировать'; }, 2500);
});

let timer = null;
function start() {
  $('login').hidden = true;
  $('panel').hidden = false;
  if (!timer) timer = setInterval(refresh, 15000);
}

if (key) {
  refresh().then(() => { if (photos.length || filter) start(); });
}
