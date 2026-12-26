// v1.10.86 (#188) - keeping an A4 invoice inside its paper: how far the item
// table steps down when its columns do not fit, and how PDF font scale above
// 100% is laid out instead of being cut off at both sides.
//
// Run: `node scripts/invoice-fit-test.mjs`

import { pickTableFitLevel, pdfScalePlan, TABLE_FIT_LEVELS, MIN_NAME_WIDTH } from '../src/utils/invoiceFit.js';
import { readFileSync, readdirSync } from 'node:fs';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed++; console.log(`  ok ${label}`); }
  else { failed++; console.log(`  FAIL ${label}\n     expected: ${JSON.stringify(expected)}\n     actual:   ${JSON.stringify(actual)}`); }
}

// A table whose width drops by `step` px per level.
const table = (w0, step, room, name0 = 300, nameStep = 0) => {
  const tried = [];
  const level = pickTableFitLevel((l) => { tried.push(l); return { table: w0 - l * step, room, name: name0 + l * nameStep }; });
  return { level, tried };
};
eq(table(700, 50, 754), { level: 0, tried: [0] }, 'A table that fits stays as designed (one measurement)');
eq(table(755, 50, 754), { level: 0, tried: [0] }, '1px over is within rounding: stays as designed');
eq(table(790, 50, 754), { level: 1, tried: [0, 1] }, 'Too wide: one step tighter');
eq(table(850, 50, 754), { level: 2, tried: [0, 1, 2] }, 'Much too wide: two steps');
eq(table(1000, 50, 754).level, TABLE_FIT_LEVELS, 'Never more than the last level, even if it still does not fit');
eq(table(700, 50, 754, MIN_NAME_WIDTH - 30, 20).level, 2, 'A squeezed item-name column also steps down until it has room');
eq(table(700, 50, 754, MIN_NAME_WIDTH).level, 0, 'An item-name column at the minimum width is fine');
eq(pickTableFitLevel(() => null), 0, 'Nothing measured: as designed');

eq(pdfScalePlan(210, 1), { layoutWidthMm: 210, placeScale: 1 }, '100%: laid out and placed at paper width');
eq(pdfScalePlan(210, 0.8), { layoutWidthMm: 262.5, placeScale: 1 }, '80%: laid out 262.5mm wide, fills the paper width (#259: no blank strips at the sides)');
eq(pdfScalePlan(210, 1.4), { layoutWidthMm: 150, placeScale: 1 }, '140%: laid out 150mm wide, placed at paper width (never wider than the paper)');
eq(pdfScalePlan(148, 1.25).placeScale <= 1, true, 'A5 at 125%: never placed wider than the paper');
eq(pdfScalePlan(210, NaN), { layoutWidthMm: 210, placeScale: 1 }, 'A bad value means 100%');

// v1.10.89 (#290, ERR-112) - a word whose letters were rounded to whole pixels
// is fitted to its room; any other word is left alone.
const canvasSrc = readFileSync(new URL('../src/utils/invoiceCanvas.js', import.meta.url), 'utf8');
const letterFit = new Function(`const BIG = 8; return ${canvasSrc.match(/export (function letterFit[\s\S]*?\n})/)[1]}`)();
eq(letterFit(38.2, 38.25 * 8), 0, 'A word with the right width is left alone');
eq(letterFit(35, 38.25 * 8) < 0.92, true, 'A word laid out too narrow is narrowed to fit');
eq(letterFit(0, 100), 0, 'No width known: left alone');
const widthOnLine = new Function(`return ${canvasSrc.match(/export (function widthOnLine[\s\S]*?\n})/)[1]}`)();
const twoLines = [{ top: 100, height: 20, width: 64 }, { top: 119, height: 15, width: 50 }];
eq([widthOnLine(twoLines, 116), widthOnLine(twoLines, 131)], [64, 50], 'The same word in a name and its description: each its own width');
eq([widthOnLine(twoLines, 400), widthOnLine(undefined, 1)], [0, 0], 'No such word on that line: not known');
// v1.10.90 (#313) - a canvas past the browser's limit is blank: the scale is lowered to fit.
const fitScale = new Function(`const MAX_SIDE = 32000; return ${canvasSrc.match(/export (function fitScale[\s\S]*?\n})/)[1]}`)();
eq(fitScale(3, 794, 1123, 100e6), 3, 'One A4 page at 3x: scale kept');
eq(fitScale(3, 794, 1123 * 12, 100e6) * 1123 * 12 <= 32000, true, 'Twelve A4 pages: under 32000 px tall');
eq(fitScale(4, 794, 1123 * 2, 16e6) ** 2 * 794 * 1123 * 2 <= 16e6 + 1, true, 'Two pages on a phone: under 16 million px');
const direct = ['../src/components/', '../src/utils/', '../src/'].flatMap((d) => readdirSync(new URL(d, import.meta.url))
  .filter((f) => /\.jsx?$/.test(f) && f !== 'invoiceCanvas.js')
  .filter((f) => /(from|import\()\s*'html2canvas'/.test(readFileSync(new URL(d + f, import.meta.url), 'utf8'))));
eq(direct, [], 'Every PDF goes through invoiceCanvas, never html2canvas directly');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
