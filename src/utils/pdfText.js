// v1.10.90 - text drawn straight onto a jsPDF page (page header, "Page x of y",
// watermark, copy labels, statement / purchase / ITR PDFs) uses jsPDF's
// built-in Helvetica, which has only the Windows-1252 letters: a Hindi,
// Gujarati, Tamil or Punjabi name, or a ₹, printed as garbage. A string the
// font can't print is drawn as a small picture instead, with the browser's own
// fonts (it has the Indian ones), at the same place, size, colour, alignment
// and angle. Plain English keeps the exact same doc.text call, so those PDFs
// don't change. No fonts are added to the bundle.

// The non-Latin-1 characters Helvetica does have (jsPDF maps them to WinAnsi):
// € ‚ ƒ „ … † ‡ ˆ ‰ Š ‹ Œ Ž ' ' " " • – — ˜ ™ š › œ ž Ÿ
const WIN_ANSI_EXTRA = new Set([402, 8211, 8212, 8216, 8217, 8218, 8220, 8221, 8222, 8224, 8225, 8226,
  8230, 8364, 8240, 8249, 8250, 710, 8482, 338, 339, 732, 352, 353, 376, 381, 382]);

// True when jsPDF's built-in fonts can't print the text (string or lines).
export function needsTextImage(text) {
  if (Array.isArray(text)) return text.some(needsTextImage);
  if (typeof text !== 'string') return false;
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (c > 255 && !WIN_ANSI_EXTRA.has(c)) return true;
  }
  return false;
}

const FAMILY = {
  helvetica: "Inter, system-ui, 'Segoe UI', 'Nirmala UI', sans-serif",
  times: "'Times New Roman', 'Nirmala UI', serif",
  courier: "'Courier New', 'Nirmala UI', monospace",
};
const PX_PER_PT = 4;      // ~288 dpi, sharp when printed
const MAX_CANVAS = 8000;  // a long 90pt watermark is drawn smaller, not dropped

function canvasFont(doc, px) {
  const { fontName, fontStyle = '' } = doc.getFont();
  const style = `${/italic|oblique/i.test(fontStyle) ? 'italic ' : ''}${/bold/i.test(fontStyle) ? 'bold ' : ''}`;
  return `${style}${px}px ${FAMILY[String(fontName).toLowerCase()] || FAMILY.helvetica}`;
}

function toLines(text) {
  return (Array.isArray(text) ? text : [text]).flatMap(t => String(t).split(/\r\n|\r|\n/));
}

// Lay the lines out the way jsPDF does: line 1 starts at x shifted left by its
// width (right) or half of it (center), the turn by `angle` (degrees,
// anticlockwise) is around that point, and every line keeps the alignment.
function layout(ctx, doc, lines, align, angle, pxPerPt) {
  const px = doc.getFontSize() * pxPerPt;
  ctx.font = canvasFont(doc, px);
  const widths = lines.map(l => ctx.measureText(l).width);
  const shift = (w) => (align === 'right' ? -w : align === 'center' ? -w / 2 : 0);
  const starts = widths.map(w => shift(w) - shift(widths[0]));
  const lead = px * (doc.getLineHeightFactor?.() || 1.15);
  const pad = px * 0.25;
  const left = Math.min(...starts) - pad;
  const right = Math.max(...starts.map((s, i) => s + widths[i])) + pad;
  const top = -px * 1.25;  // room for Indian vowel signs above and below
  const bottom = (lines.length - 1) * lead + px * 0.6;
  const rad = (-angle * Math.PI) / 180;  // anticlockwise on a y-down canvas
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const corners = [[left, top], [right, top], [left, bottom], [right, bottom]]
    .map(([cx, cy]) => [cx * cos - cy * sin, cx * sin + cy * cos]);
  const minX = Math.min(...corners.map(c => c[0])), minY = Math.min(...corners.map(c => c[1]));
  const w = Math.ceil(Math.max(...corners.map(c => c[0])) - minX);
  const h = Math.ceil(Math.max(...corners.map(c => c[1])) - minY);
  return { px, lead, starts, rad, minX, minY, w, h, shift0: shift(widths[0]) };
}

function drawTextImage(doc, text, x, y, options) {
  const lines = toLines(text);
  const align = options.align || 'left';
  const angle = Number(options.angle) || 0;
  const ctx = document.createElement('canvas').getContext('2d');
  let pxPerPt = PX_PER_PT;
  let L = layout(ctx, doc, lines, align, angle, pxPerPt);
  if (Math.max(L.w, L.h) > MAX_CANVAS) {
    pxPerPt *= MAX_CANVAS / Math.max(L.w, L.h);
    L = layout(ctx, doc, lines, align, angle, pxPerPt);
  }
  if (!L.w || !L.h) return doc;
  const canvas = ctx.canvas;
  canvas.width = L.w; canvas.height = L.h;
  ctx.font = canvasFont(doc, L.px);  // resizing the canvas resets the context
  ctx.fillStyle = doc.getTextColor();
  ctx.textBaseline = 'alphabetic';
  ctx.translate(-L.minX, -L.minY);
  ctx.rotate(L.rad);
  lines.forEach((line, i) => ctx.fillText(line, L.starts[i], i * L.lead));
  const pxPerUnit = pxPerPt * doc.internal.scaleFactor;  // 1 unit = scaleFactor pt
  const ax = x + L.shift0 / pxPerUnit;  // jsPDF shifts line 1 along the page, then turns
  doc.addImage(canvas.toDataURL('image/png'), 'PNG',
    ax + L.minX / pxPerUnit, y + L.minY / pxPerUnit, L.w / pxPerUnit, L.h / pxPerUnit, undefined, 'FAST');
  return doc;
}

// Text width the way the picture will draw it, so boxes around a label fit.
function textImageWidth(doc, text) {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = canvasFont(doc, doc.getFontSize() * PX_PER_PT);
  const px = Math.max(...toLines(text).map(l => ctx.measureText(l).width));
  return px / (PX_PER_PT * doc.internal.scaleFactor);
}

// Make every doc.text / doc.getTextWidth on this document go through the
// check above. Call once on a new jsPDF: `const doc = withPdfText(new jsPDF(...))`.
export function withPdfText(doc) {
  if (typeof document === 'undefined' || doc.__pdfText) return doc;
  const text = doc.text.bind(doc);
  const getTextWidth = doc.getTextWidth.bind(doc);
  doc.text = (value, x, y, ...rest) => {
    if (needsTextImage(value) && typeof x === 'number' && typeof y === 'number') {
      // A canvas that fails must not cost the whole PDF: jsPDF's text then.
      try { return drawTextImage(doc, value, x, y, (rest[0] && typeof rest[0] === 'object') ? rest[0] : {}); } catch { /* below */ }
    }
    return text(value, x, y, ...rest);
  };
  doc.getTextWidth = (value) => (needsTextImage(value) ? textImageWidth(doc, value) : getTextWidth(value));
  doc.__pdfText = true;
  return doc;
}
