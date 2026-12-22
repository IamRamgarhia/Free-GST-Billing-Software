// v1.10.90 (ERR-122) - any logo, signature or stamp the user picks is made
// small enough for an invoice here, whatever its size: no "too big" refusals,
// and no 4 MB stamp printed at 3 cm. A small SVG stays as it is (sharp at any
// size).
// v1.10.90 (#322) - and the letterhead (Print & PDF): a whole A4 page, so larger.
// Best quality for the size: a picture with see-through parts stays a PNG (so
// it sits on any background); anything else becomes a JPEG, whose quality is
// lowered a little before the picture is made smaller, so it stays sharp.
// The sizes print at about 300 dpi: a logo ~6 cm, a signature or stamp ~5 cm.
export const PICTURE_MAX = { logo: 800, signature: 600, stamp: 600, letterhead: 1600 };
const SMALL_SVG = 150 * 1024;
const TARGET = 300 * 1024; // characters of data URL
const TARGET_OF = { letterhead: 900 * 1024 };
const JPEG_QUALITY = [0.92, 0.86, 0.8];

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(new Error('read'));
  r.readAsDataURL(file);
});

const decode = (src) => new Promise((resolve, reject) => {
  const img = new window.Image();
  img.onload = () => (img.naturalWidth && img.naturalHeight ? resolve(img) : reject(new Error('decode')));
  img.onerror = () => reject(new Error('decode'));
  img.src = src;
});

function render(img, longest) {
  const ratio = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Any pixel not fully solid: a see-through background to keep.
function seeThrough(canvas) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

function asJpeg(canvas, quality) {
  // White under a JPEG, or see-through parts print black on some printers.
  const flat = document.createElement('canvas');
  flat.width = canvas.width;
  flat.height = canvas.height;
  const ctx = flat.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, flat.width, flat.height);
  ctx.drawImage(canvas, 0, 0);
  return flat.toDataURL('image/jpeg', quality);
}

// keep: 'png' or 'jpeg' to stay that kind (a stored picture keeps its name).
async function shrinkSrc(src, field, keep = '', target = TARGET_OF[field] || TARGET) {
  const img = await decode(src);
  let longest = PICTURE_MAX[field] || 800;
  let canvas = render(img, longest);
  const png = keep ? keep === 'png' : field !== 'letterhead' && seeThrough(canvas);
  for (;;) {
    let out = '';
    if (png) out = canvas.toDataURL('image/png');
    else for (const q of JPEG_QUALITY) { out = asJpeg(canvas, q); if (out.length <= target) break; }
    if (out.length <= target || longest <= 200) return out;
    longest = Math.round(longest * 0.8);
    canvas = render(img, longest);
  }
}

// Rejects with Error('decode') when the browser cannot read the picture.
export async function shrinkPicture(file, field) {
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
  if (isSvg && file.size <= SMALL_SVG) return readAsDataUrl(file);
  const url = URL.createObjectURL(file);
  try {
    return await shrinkSrc(url, field);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// v1.10.90 (ERR-122) - a picture saved before this version (a data URL), made
// small the same way when it is too big; anything else is returned unchanged.
// The same job as the shrink-invoice-pictures.ps1 fix sent to a user.
export async function slimPicture(value, field) {
  if (typeof value !== 'string' || !value.startsWith('data:image/')) return value;
  const target = TARGET_OF[field] || TARGET;
  if (value.length <= target * 1.5 || value.startsWith('data:image/svg')) return value;
  try {
    const out = await shrinkSrc(value, field);
    return out.length < value.length ? out : value;
  } catch {
    return value; // a picture this browser cannot read stays as it was
  }
}

// v1.10.90 (ERR-122) - an older picture in <books>/pictures (its address), as
// a smaller copy of the same kind, or null when it cannot be made small enough.
// Under 420 KB, so it is not picked again (SLIM_ABOVE in pictureStore.js).
export async function slimStoredPicture(url, kind) {
  try {
    const out = await shrinkSrc(url, 'logo', kind, kind === 'png' ? 560 * 1024 : TARGET);
    return out.length <= 560 * 1024 ? out : null;
  } catch {
    return null;
  }
}
