// v1.10.42 — Vector-HTML thermal print. Clones the on-screen invoice-preview
// element + the document's stylesheets into a hidden iframe, sets
// @page: size WIDTHmm auto, and calls iframe.contentWindow.print(). Text stays
// VECTOR all the way to the printer driver — 203-dpi thermal rasterises at
// native resolution → sharp glyphs regardless of font size, smaller print
// jobs, faster buffer fill on cheap thermal printers with tiny buffers.
// v1.10.90 (#288 counter) - moved here from InvoiceGenerator so the counter
// screen prints its receipt the same way.
//
// root: the element holding #invoice-preview (or the receipt itself).
// Returns true on success, false if the browser blocked programmatic iframe
// print, so the caller can fall back (New Invoice: to the PDF path).
export async function printReceiptHtml(root, widthMm = 80) {
  if (!root) return false;
  const receipt = root.querySelector('#invoice-preview') || root;
  if (!receipt) return false;

  // Collect the document's CSS text so the iframe renders identically.
  // Cross-origin stylesheets (Google Fonts, etc.) throw on cssRules
  // access — skip those; thermal renders fine with system fonts.
  const collectStyles = () => {
    const parts = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = sheet.cssRules;
        if (!rules) continue;
        for (const rule of Array.from(rules)) parts.push(rule.cssText);
      } catch { /* cross-origin, skip */ }
    }
    return parts.join('\n');
  };

  const doc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Print Receipt</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; }
    #invoice-preview {
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
      box-shadow: none !important;
      background: #fff !important;
      color: #000 !important;
      min-height: 0 !important;
    }
    ${collectStyles()}
  </style>
</head>
<body>${receipt.outerHTML}</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;left:-99999px;top:0;width:0;height:0;border:0;';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  try {
    await new Promise((resolve) => {
      iframe.onload = resolve;
      iframe.srcdoc = doc;
    });
    // Wait for images (logo, QR) inside the iframe. 3s safety per image.
    const imgs = iframe.contentDocument?.querySelectorAll('img') || [];
    await Promise.all(Array.from(imgs).map(img => (
      img.complete
        ? Promise.resolve()
        : new Promise(r => { img.onload = r; img.onerror = r; setTimeout(r, 3000); })
    )));
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    // Give the driver ~8s to grab the buffer before we tear down.
    setTimeout(() => { try { iframe.remove(); } catch { /* ignore */ } }, 8000);
    return true;
  } catch (err) {
    console.warn('Direct thermal print failed, will fall back to PDF:', err);
    try { iframe.remove(); } catch { /* ignore */ }
    return false;
  }
}
