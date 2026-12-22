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

// The same word can stand at the same left edge on many lines, in other sizes
// (an item's name and its description): take the one on the line drawn at `y`.
export function widthOnLine(places, y) {
  const on = (places || []).filter((p) => y >= p.top && y <= p.top + p.height);
  const off = (p) => Math.abs(p.top + p.height * 0.8 - y); // letters stand at about 0.8
  return on.reduce((best, p) => (!best || off(p) < off(best) ? p : best), null)?.width || 0;
}

// html2canvas asks the copy of the page where each word is, with a Range; the
// width of each answer is kept for the drawing.
function noteWidths(doc, widths) {
  const make = doc.createRange.bind(doc);
  doc.createRange = () => {
    const range = make();
    const rects = range.getClientRects.bind(range);
    range.getClientRects = () => {
      const list = rects();
      if (list.length === 1) {
        const { left, top, width, height } = list[0];
        const key = keyOf(range.toString(), left + doc.defaultView.pageXOffset);
        widths.set(key, [...(widths.get(key) || []), { top: top + doc.defaultView.pageYOffset, width, height }]);
      }
      return list;
    };
    return range;
  };
}

const original = typeof CanvasRenderingContext2D === 'undefined' ? null : CanvasRenderingContext2D.prototype.fillText;
// Widths of the captures now running (normally one).
const captures = new Set();

function roomFor(text, x, y) {
  for (const widths of captures) {
    const width = widthOnLine(widths.get(keyOf(text, x)), y);
    if (width) return width;
  }
  return 0;
}

function fillTextEvenly(text, x, y, ...rest) {
  const size = /(\d+(?:\.\d+)?)px/.exec(this.font);
  if (!size || rest.length) return original.call(this, text, x, y, ...rest);
  const room = roomFor(text, x, y) || this.measureText(text).width;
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

// v1.10.90 (#313) - a canvas past the browser's limit comes back blank, and so
// did the PDF pages drawn from it: a long invoice at a high scale (about 10 A4
// pages at 3x, 5 in HD on a sharp screen; 2 on an iPhone). The scale is lowered
// just enough to fit. Phones and tablets allow far less (iOS: 16.7 million px).
const MAX_SIDE = 32000;
export function fitScale(scale, width, height, maxArea) {
  const w = Math.max(1, width || 1);
  const h = Math.max(1, height || 1);
  return Math.min(scale, MAX_SIDE / w, MAX_SIDE / h, Math.sqrt(maxArea / (w * h)));
}
const maxArea = () => (globalThis.matchMedia?.('(pointer: coarse)').matches ? 16e6 : 100e6);

export default async function invoiceCanvas(element, options = {}) {
  const widths = new Map();
  captures.add(widths);
  CanvasRenderingContext2D.prototype.fillText = fillTextEvenly;
  try {
    // v1.10.90 (ERR-122) - a saved invoice's logo, signature and stamp are now
    // addresses, loaded like any picture: drawn before they arrive, they were
    // blank on the PDF. A broken one does not hold the PDF up.
    await Promise.all([...element.querySelectorAll('img')].map((img) => (img.complete ? null
      : new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 5000); }))));
    return await html2canvas(element, {
      ...options,
      scale: fitScale(options.scale || window.devicePixelRatio || 1, options.width || element.scrollWidth, options.height || element.scrollHeight, maxArea()),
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
