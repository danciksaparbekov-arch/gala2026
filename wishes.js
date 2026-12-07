// «Чего ждёшь от 2027»: короткая анонимная фраза → API фотостены (для финала на экране)
import { API, WISH_ERRORS } from './config.js?v=4';

const $ = (id) => document.getElementById(id);
const form = $('wishForm');
const input = $('wishText');
const btn = $('wishSend');
const status = $('wishStatus');
let busy = false;

function say(text, kind = '') {
  status.textContent = text;
  status.dataset.kind = kind;
}

// Если приём закрыт — прячем поле сразу
fetch(API + '/api/config', { cache: 'no-store' })
  .then((r) => r.json())
  .then((c) => {
    if (c.wishes === 'off') {
      input.hidden = true;
      btn.hidden = true;
      say(WISH_ERRORS.closed);
    }
  })
  .catch(() => {});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.replace(/\s+/g, ' ').trim();
  if ([...text].length < 2) {
    say(WISH_ERRORS.bad_length, 'error');
    input.focus();
    return;
  }
  if (busy) return;
  busy = true;
  btn.disabled = true;
  say('Отправляем…');
  try {
    const res = await fetch(API + '/api/wish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 60) })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'network');
    input.value = '';
    say('Записали! Можно добавить ещё.', 'ok');
  } catch (err) {
    say(WISH_ERRORS[err.message] || 'Нет связи. Попробуйте ещё раз.', 'error');
  } finally {
    busy = false;
    btn.disabled = false;
  }
});
