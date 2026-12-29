// v1.10.91 (#343) - "pre printed letterhead doesn't work, as well as the print
// margins". The letterhead was the invoice's own background, captured with the
// invoice: stretched over the invoice's height (cut off on a short bill, one
// image across every page of a long one) and moved and shrunk by the margins
// with the text. Now each PDF page is drawn on the letterhead: the picture
// fills the whole page, and the invoice lands inside the margins on top of it.
// jsPDF has no blend modes, so the page is put together on a canvas: the
// letterhead first, then the invoice "multiplied" over it (its white paper
// lets the letterhead show through; its text stays dark).

export const loadPicture = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('The letterhead picture could not be loaded.'));
  img.src = src;
});

// Where a content image goes on the page (mm) -> one full-page image on the
// letterhead, or the content as it was when there is no letterhead.
// Returns { img, x, y, w, h } in mm, the shape of a PDF page recipe.
export function placeOnLetterhead({ canvas, letterhead, x, y, w, h, pageW, pageH, mime, quality }) {
  if (!letterhead) return { img: canvas.toDataURL(mime, quality), x, y, w, h };
  const pxPerMm = Math.min(12, canvas.width / w); // ~300 dpi at most
  const page = document.createElement('canvas');
  page.width = Math.round(pageW * pxPerMm);
  page.height = Math.round(pageH * pxPerMm);
  const ctx = page.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, page.width, page.height);
  ctx.drawImage(letterhead, 0, 0, page.width, page.height);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(canvas, x * pxPerMm, y * pxPerMm, w * pxPerMm, h * pxPerMm);
  return { img: page.toDataURL(mime, quality), x: 0, y: 0, w: pageW, h: pageH };
}
