// v1.10.86 - one invoice as a PDF Blob, made from its saved data (moved out
// of Dashboard.jsx, where it was made for the WhatsApp button, so the Clients
// account's WhatsApp button sends the same PDF). The A4 page helpers moved
// with it; Dashboard's Bulk PDF imports them from here.
import { INVOICE_TYPES, getPaperSize } from '../utils';
import { singleTableLines } from './invoiceFit';
import { getPrintSettings } from './printSettings';
import { loadPicture, placeOnLetterhead } from './letterheadPage';

// v1.10.91 (#343 review) - as the editor's own PDF: the letterhead is not
// captured with the invoice (stretched over its height) but drawn under each
// page (pdfLetterhead); paper that already has it printed gets none.
export const captureClone = (_doc, el) => {
  singleTableLines(el);
  if (el && getPrintSettings().letterheadEnabled) el.style.backgroundImage = 'none';
};
export async function pdfLetterhead() {
  const ps = getPrintSettings();
  if (!ps.letterheadEnabled || ps.letterheadOnPaper || !ps.letterheadImage) return null;
  try { return await loadPicture(ps.letterheadImage); } catch { return null; }
}

// v1.10.79 - put a captured invoice on A4 pages. It used to be drawn into one
// page whatever its height (`Math.min(h, 297)`), so a long invoice shared on
// WhatsApp or in Bulk PDF came out squashed into a single page. Now each
// 297 mm slice is its own page.
// `breaks` are canvas heights where a page may end (row and block bottoms,
// see safeBreaks): a page ends at the last one that fits, so rows and the
// signature are not cut in half.
// `paper`: another page size (v1.10.89).
export function addCanvasAsA4Pages(doc, canvas, startOnNewPage, breaks = [], { pageW = 210, pageH = 297, letterhead = null } = {}) {
  const slicePx = Math.floor((canvas.width * pageH) / pageW);
  for (let y = 0, page = 0; y < canvas.height; page++) {
    let h = Math.min(slicePx, canvas.height - y);
    // v1.10.89 - a sheet exactly one page tall is a pixel or two over after
    // rounding: it goes on this page whole, not onto a blank second one.
    if (canvas.height - y <= slicePx * 1.01) h = canvas.height - y;
    if (y + h < canvas.height) {
      const cut = breaks.filter((b) => b > y + slicePx * 0.5 && b <= y + slicePx).pop();
      if (cut) h = cut - y;
    }
    if (page > 0 && h < 4) break; // a sliver of white margin is not worth a page
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = h;
    const ctx = slice.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, slice.width, slice.height);
    ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    if (page > 0 || startOnNewPage) doc.addPage();
    const p = placeOnLetterhead({ canvas: slice, letterhead, x: 0, y: 0, w: pageW, h: Math.min(pageH, (h * pageW) / canvas.width), pageW, pageH, mime: 'image/jpeg', quality: 0.92 });
    doc.addImage(p.img, 'JPEG', p.x, p.y, p.w, p.h, undefined, 'FAST');
    y += h;
  }
}

// Heights (in canvas pixels) where a page may end: the bottom of each table
// row and of each block the editor's own PDF also keeps whole.
export function safeBreaks(el, canvas) {
  const top = el.getBoundingClientRect().top;
  const scale = canvas.height / Math.max(1, el.getBoundingClientRect().height);
  return [...el.querySelectorAll('tr, .inv-footer-block, [data-pdf-page-boundary], .inv-signature')]
    .map((n) => Math.round((n.getBoundingClientRect().bottom - top) * scale))
    .filter((b) => b > 0 && b < canvas.height)
    .sort((a, b) => a - b);
}

export async function billPdfBlob(bill) {
  const data = bill.data || {};
  const { jsPDF } = await import('jspdf');
  const html2canvas = (await import('./invoiceCanvas')).default;
  const InvoicePreviewMod = await import('../components/InvoicePreview');
  const { createRoot } = await import('react-dom/client');
  const { createElement } = await import('react');
  // v1.10.89 - on the invoice's own paper: an A5 or thermal one used to be
  // blown up to A4. A thermal receipt is one page as long as the receipt.
  const paper = getPaperSize(data.invoiceOptions?.paperSize, data.invoiceOptions || {});
  const container = document.createElement('div');
  container.style.cssText = `position:fixed;left:-99999px;top:0;width:${Math.ceil((paper.widthMm * 96) / 25.4)}px;background:#fff;`;
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await new Promise((resolve) => {
      root.render(createElement(InvoicePreviewMod.default, {
        profile: data.profile, client: data.client, details: data.details, items: data.items,
        totals: data.totals, invoiceType: data.invoiceType, customTerms: data.customTerms,
        customNotes: data.customNotes, extraSections: data.extraSections, options: data.invoiceOptions,
        cancelled: bill.status === 'cancelled', einvoice: bill.einvoice,
        // v1.10.87 (review) - the Date & time line (#230) prints here too.
        madeAt: bill.createdAt || null, payments: bill.payments,
      }));
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 100)));
    });
    // v1.10.90 (#313) - as Download PDF and Bulk PDF do: drawn before the
    // invoice font arrived, the words were laid out in another font's widths.
    try { await document.fonts?.ready; } catch { /* drawn with what there is */ }
    const capScale = Math.min(4, Math.max(2, Math.round((window.devicePixelRatio || 1) * 1.2)));
    const canvas = await html2canvas(container.firstElementChild || container, {
      scale: capScale, backgroundColor: '#ffffff', useCORS: false, logging: false,
      onclone: captureClone,
    });
    const pageW = paper.widthMm;
    const pageH = paper.kind === 'thermal' ? Math.ceil((canvas.height * pageW) / canvas.width) + 1 : paper.heightMm;
    const doc = new jsPDF({ orientation: pageW > pageH ? 'landscape' : 'portrait', unit: 'mm', format: [pageW, pageH], compress: true });
    const letterhead = paper.kind === 'thermal' ? null : await pdfLetterhead();
    addCanvasAsA4Pages(doc, canvas, false, safeBreaks(container.firstElementChild || container, canvas), { pageW, pageH, letterhead });
    return doc.output('blob');
  } finally {
    root.unmount();
    document.body.removeChild(container);
  }
}

// "Tax Invoice INV-2026-27-0012.pdf": the name the client sees in the chat.
export function billPdfName(bill) {
  const label = INVOICE_TYPES[bill.invoiceType || 'tax-invoice']?.label || 'Invoice';
  return `${label} ${String(bill.invoiceNumber || '').replace(/[\\/:*?"<>|]+/g, '-')}.pdf`;
}
