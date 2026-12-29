// Run: node scripts/short-year-test.mjs - a two-digit year in a date box means 20xx (#333).
import assert from 'assert';
import { fixShortYear } from '../src/utils/shortYear.js';
assert.equal(fixShortYear('0026-12-29'), '2026-12-29', 'typed 26');
assert.equal(fixShortYear('0002-01-05'), '2002-01-05', 'typed 2');
assert.equal(fixShortYear('0026-05'), '2026-05', 'a month box');
for (const v of ['2026-12-29', '0202-01-01', '1999-03-31', '', undefined, '2026-05']) assert.equal(fixShortYear(v), v, `left alone: ${v}`);
console.log('short year: ok');
