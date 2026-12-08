// Ключ устройства гостя: случайные 32 hex в localStorage, без входа и личных данных.
// По нему сервер узнаёт «это то же устройство»: своё фото на стене / образ на конкурсе / голос.
const GUEST_KEY = 'galaGuest';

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

export const GUEST = guestKey();
