// Подготовка фото на телефоне: поворот по EXIF, уменьшение, золотая рамка Gala.
// Перерисовка через canvas заодно удаляет из файла все метаданные (в т.ч. геолокацию).

const MAX_SIDE = 1600;
const MAX_BYTES = 1_400_000;

export async function loadImage(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (e) {
      // ниже — запасной путь через <img>
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

// Рисует фото (и рамку) на canvas, возвращает его размеры
export function render(canvas, src, withFrame) {
  const sw = src.width, sh = src.height;
  const k = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const w = Math.round(sw * k), h = Math.round(sh * k);
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  g.drawImage(src, 0, 0, w, h);
  if (withFrame) drawFrame(g, w, h);
  return { w, h };
}

function goldGradient(g, x0, x1) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, '#B8873A');
  gr.addColorStop(0.3, '#F3D48C');
  gr.addColorStop(0.5, '#FFF3D0');
  gr.addColorStop(0.7, '#E9C77B');
  gr.addColorStop(1, '#B8873A');
  return gr;
}

function drawFrame(g, w, h) {
  const u = Math.min(w, h) / 100; // единица масштаба
  // Затемнение снизу под подпись
  const band = g.createLinearGradient(0, h - u * 30, 0, h);
  band.addColorStop(0, 'rgba(7,10,22,0)');
  band.addColorStop(1, 'rgba(7,10,22,.85)');
  g.fillStyle = band;
  g.fillRect(0, h - u * 30, w, u * 30);

  // Двойная золотая рамка
  const gold = goldGradient(g, 0, w);
  g.strokeStyle = gold;
  g.lineWidth = Math.max(2, u * 0.6);
  g.strokeRect(u * 3, u * 3, w - u * 6, h - u * 6);
  g.globalAlpha = 0.55;
  g.lineWidth = Math.max(1, u * 0.3);
  g.strokeRect(u * 4.4, u * 4.4, w - u * 8.8, h - u * 8.8);
  g.globalAlpha = 1;
  // Уголки-ромбы
  g.fillStyle = gold;
  for (const [x, y] of [[u * 3, u * 3], [w - u * 3, u * 3], [u * 3, h - u * 3], [w - u * 3, h - u * 3]]) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI / 4);
    g.fillRect(-u * 1.1, -u * 1.1, u * 2.2, u * 2.2);
    g.restore();
  }

  // Подпись: SHINTREE · Gala · дата
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = goldGradient(g, w * 0.3, w * 0.7);
  g.shadowColor = 'rgba(0,0,0,.5)';
  g.shadowBlur = u * 1.2;
  g.font = `${u * 8.5}px "Great Vibes", cursive`;
  g.fillText('Gala', w / 2, h - u * 11.5);
  g.font = `500 ${u * 2.6}px Cinzel, serif`;
  g.letterSpacing = `${u * 0.8}px`;
  g.fillText('SHINTREE', w / 2, h - u * 20.5);
  g.font = `500 ${u * 2.6}px "Cormorant Garamond", serif`;
  g.letterSpacing = '0px';
  g.fillText('27 декабря 2026', w / 2, h - u * 5.9);
  g.shadowBlur = 0;
}

// JPEG с подбором качества под предел размера
export async function toJpeg(canvas) {
  for (const q of [0.86, 0.78, 0.7, 0.6]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error('too_large');
}
