// v1.10.89 - spell check (asked for by the maintainer). Windows does the work:
// Edge, Chrome and the app's own window underline a misspelled word while you
// type, and a right-click offers the right spelling. This only chooses the
// boxes: on where words are written (also in Firefox, which leaves one-line
// boxes out), off where a red line means nothing (GSTIN, codes, people's names).
const CODES = /gstin|\bpan\b|ifsc|\bupi\b|hsn|\bsac\b|sku|barcode|code|\bno\b|number|prefix|serial|\bimei\b|batch|e-?mail|phone|mobile|website|url|search|password|\bpin\b|\bid\b|\birn\b|date|unit/i;
const WORDS = /descri|note|remark|terms|reason|subject|message|title|item|product|service|categor|narration|purpose|tagline|declaration|footer|work/i;
const NAMES = /name|client|customer|supplier|party|address|city|state|country|bank|branch|account|place|vehicle|transport|person|signator/i;

// Pure: is `label` a box to write words in?
export const spellOn = (label) => !CODES.test(label) && (WORDS.test(label) || !NAMES.test(label));

const labelOf = (el) => el.getAttribute('aria-label') || el.labels?.[0]?.textContent
  || el.closest('.form-group')?.querySelector('label, .form-label')?.textContent || el.placeholder || '';

export function startSpelling(doc = document) {
  doc.addEventListener('focusin', ({ target: el }) => {
    // A box that says so itself (spellCheck in its own code) is left alone.
    if (!el.matches?.('input, textarea, [contenteditable="true"]') || el.hasAttribute('spellcheck')) return;
    el.setAttribute('spellcheck', String(spellOn(labelOf(el))));
  });
}
