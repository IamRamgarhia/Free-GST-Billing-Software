// v1.10.89 (#290, ERR-112) - html2canvas, with letters that never overlap.
// On some PCs (font smoothing off, some Firefox set-ups) the browser gives each
// small letter a whole number of pixels: E takes 7 instead of 7.66, M 10
// instead of 9.56. On the screen that is hidden; enlarged for a PDF, letters
// and words run into each other. Such a word is drawn from a large size, where
// the rounding does not matter, and fitted to the room the page gave it. Where
// the two agree (every other PC) nothing changes. All invoice captures go
// through here, never html2canvas directly.
import html2canvas from 'html2canvas';

const BIG = 8;

// How much to narrow or widen a word drawn from the large size; 0 = leave it.
export function letterFit(width, bigWidth, big = BIG) {
  const real = bigWidth / big;
  if (!(width > 0) || !(real > 0)) return 0;
  const fit = width / real;
  return Math.abs(fit - 1) < 0.02 ? 0 : fit;
}

const keyOf = (text, left) => `${text.toUpperCase()}@${left.toFixed(1)}`;

// html2canvas asks the copy of the page where each word is, with a Range; the
// width of each answer is kept for the drawing.
function noteWidths(doc, widths) {
  const make = doc.createRange.bind(doc);
  doc.createRange = () => {
    const range = make();
    const rects = range.getClientRects.bind(range);
    range.getClientRects = () => {
      const list = rects();
      if (list.length === 1) widths.set(keyOf(range.toString(), list[0].left + doc.defaultView.pageXOffset), list[0].width);
      return list;
    };
    return range;
  };
}

const original = typeof CanvasRenderingContext2D === 'undefined' ? null : CanvasRenderingContext2D.prototype.fillText;
// Widths of the captures now running (normally one).
const captures = new Set();

function roomFor(text, x) {
  for (const widths of captures) {
    const width = widths.get(keyOf(text, x));
    if (width) return width;
  }
  return 0;
}

function fillTextEvenly(text, x, y, ...rest) {
  const size = /(\d+(?:\.\d+)?)px/.exec(this.font);
  if (!size || rest.length) return original.call(this, text, x, y, ...rest);
  const room = roomFor(text, x) || this.measureText(text).width;
  this.save();
  try {
    this.font = this.font.replace(size[0], `${Number(size[1]) * BIG}px`);
    const fit = letterFit(room, this.measureText(text).width);
    if (fit) {
      this.translate(x, y);
      this.scale(fit / BIG, 1 / BIG);
      return original.call(this, text, 0, 0);
    }
  } finally {
    this.restore();
  }
  return original.call(this, text, x, y);
}

export default async function invoiceCanvas(element, options = {}) {
  const widths = new Map();
  captures.add(widths);
  CanvasRenderingContext2D.prototype.fillText = fillTextEvenly;
  try {
    return await html2canvas(element, {
      ...options,
      onclone: async (doc, node) => {
        noteWidths(doc, widths);
        await options.onclone?.(doc, node);
      },
    });
  } finally {
    captures.delete(widths);
    if (!captures.size) CanvasRenderingContext2D.prototype.fillText = original;
  }
}
