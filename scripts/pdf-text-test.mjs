// v1.10.90 (PDF text) - which jsPDF text is drawn as a picture (Indian
// scripts, ₹) and which keeps jsPDF's own Helvetica text (plain English).
// Run: `node scripts/pdf-text-test.mjs`
import assert from 'node:assert/strict';
import { needsTextImage, withPdfText } from '../src/utils/pdfText.js';

// Plain English and the Windows-1252 extras Helvetica has: unchanged.
for (const s of ['Page 2 of 3', 'CANCELLED', 'REPRINT · Copy #2', 'Rs. 2,50,000.00', 'Café ©®°±×÷',
  'E — Advance Tax', 'it’s “quoted” – ok… €5 • ™', '', 'Line 1\nLine 2']) {
  assert.equal(needsTextImage(s), false, s);
}
// Indian scripts, the rupee sign and other Unicode: a picture.
for (const s of ['मेसर्स शर्मा ट्रेडर्स', 'શાહ એન્ટરપ્રાઇઝ', 'தமிழ் கடை', 'ਸਿੰਘ ਸਟੋਰ', 'বাংলা',
  'ಕನ್ನಡ', 'తెలుగు', 'മലയാളം', '₹ 500', 'Total ₹1,180.00', '≤ 5%', 'DiceCodes 🙂', 'دبي']) {
  assert.equal(needsTextImage(s), true, s);
}
// Lines from splitTextToSize: any line that needs it.
assert.equal(needsTextImage(['DiceCodes', 'Ludhiana']), false);
assert.equal(needsTextImage(['DiceCodes', 'लुधियाना']), true);
// Not text (old jsPDF argument order, numbers): left to jsPDF.
assert.equal(needsTextImage(12), false);
assert.equal(needsTextImage(null), false);

// Without a browser (node, the scripts) the document is left as it is.
const doc = { text() { return 'orig'; }, getTextWidth() { return 1; } };
assert.equal(withPdfText(doc), doc);
assert.equal(doc.text('x', 1, 2), 'orig');

// In a browser, plain text keeps the exact same doc.text call.
globalThis.document = { createElement: () => { throw new Error('no canvas for plain text'); } };
const calls = [];
const doc2 = { text(...a) { calls.push(a); return this; }, getTextWidth: () => 7 };
withPdfText(doc2);
doc2.text('Page 2 of 3', 200, 290, { align: 'right' });
assert.deepEqual(calls, [['Page 2 of 3', 200, 290, { align: 'right' }]]);
assert.equal(doc2.getTextWidth('Original'), 7);
assert.equal(withPdfText(doc2), doc2, 'wrapping twice is harmless');
doc2.text('Page 3 of 3', 200, 290);
assert.equal(calls.length, 2);

console.log('pdf-text-test: all passed');
