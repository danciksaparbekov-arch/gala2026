// Адрес API фотостены (Cloudflare Worker gala-photos, личный аккаунт)
export const API = 'https://gala-photos.danislam2003.workers.dev';

// Сообщения об ошибках загрузки — по коду ответа API
export const UPLOAD_ERRORS = {
  closed: 'Приём фото закрыт.',
  too_large: 'Фото слишком большое — попробуйте другое.',
  rate_limited: 'Слишком много фото подряд — подождите немного.',
  bad_type: 'Этот формат не подошёл — попробуйте другое фото.',
  full: 'Фотостена переполнена.',
  forbidden: 'Загрузка доступна только с сайта праздника.'
};
