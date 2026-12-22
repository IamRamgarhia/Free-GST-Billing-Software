// v1.10.90 (ERR-122) - any logo, signature or stamp the user picks is made
// small enough for an invoice here, whatever its size: no "too big" refusals,
// and no 4 MB stamp printed at 3 cm. A small SVG stays as it is (sharp at any
// size); anything else becomes a PNG (signature, stamp: see-through kept) or
// a JPEG (logo) no wider or taller than `max`, smaller still if it is heavy.
// v1.10.90 (#322) - and the letterhead (Print & PDF): a whole A4 page, so larger.
export const PICTURE_MAX = { logo: 800, signature: 600, stamp: 600, letterhead: 1600 };
const SMALL_SVG = 150 * 1024;
const TARGET = 300 * 1024; // characters of data URL
const TARGET_OF = { letterhead: 900 * 1024 };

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

function draw(img, longest, keepAlpha) {
  const ratio = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  // White under a JPEG, or see-through parts print black on some printers.
  if (!keepAlpha) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return keepAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
}

// Rejects with Error('decode') when the browser cannot read the picture.
export async function shrinkPicture(file, field) {
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
  if (isSvg && file.size <= SMALL_SVG) return readAsDataUrl(file);
  const url = URL.createObjectURL(file);
  try {
    const img = await decode(url);
    const keepAlpha = field !== 'logo' && field !== 'letterhead';
    let longest = PICTURE_MAX[field] || 800;
    let out = draw(img, longest, keepAlpha);
    const target = TARGET_OF[field] || TARGET;
    while (out.length > target && longest > 200) {
      longest = Math.round(longest * 0.75);
      out = draw(img, longest, keepAlpha);
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
