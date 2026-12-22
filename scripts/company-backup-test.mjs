// v1.10.90 (#294) - a backup of one company and its restore plan. Pure
// functions, no server.
//
// Run: `node --test scripts/company-backup-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickCompany, planCompanyRestore, readCompanyBackup, companyFileName, restoreCounts, COMPANY_MARK } from '../src/utils/companyBackup.js';

const DICE = { id: 'p1', businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW', hideLock: { hash: 'x' } };
const OTHER = { id: 'p2', businessName: 'Other Traders', gstin: '27ZZZZZ9999Z1Z5' };
const PIC = 'a'.repeat(32) + '.png';
const all = {
  profiles: [DICE, OTHER],
  bills: [
    { id: 'b1', clientName: 'Asha Stores', data: { profile: { gstin: DICE.gstin, logo: `/api/pictures/${PIC}` }, items: [{ productId: 'kit' }] } },
    { id: 'b2', clientName: 'Zed Ltd', data: { profile: { gstin: OTHER.gstin } } },
    { id: 'b3', clientName: 'Old Client', data: {} }, // names no seller: no one company's
  ],
  receipts: [{ id: 'r1', clientName: 'asha stores ', ownerGstin: DICE.gstin }, { id: 'r2', ownerGstin: OTHER.gstin }],
  expenses: [{ id: 'e1', ownerName: 'DiceCodes' }],
  clients: [{ id: 'c1', name: 'Asha Stores' }, { id: 'c2', name: 'Zed Ltd' }, { id: 'c3', name: 'Old Client' }],
  products: [{ id: 'kit', kit: true, items: [{ productId: 'part' }] }, { id: 'part' }, { id: 'other' }],
  meta: {
    invoiceNumberSeries: { [DICE.gstin]: { prefix: 'DC' }, [OTHER.gstin]: { prefix: 'OT' } },
    [`counter_INV@${DICE.gstin}`]: 7, [`counter_INV@${OTHER.gstin}`]: 9, counter_INV: 3,
    [`invoiceDisplayOptions@@${DICE.gstin}`]: { a: 1 }, appLock: { hash: 'pin' },
  },
  pictures: { [PIC]: 'AAAA', ['b'.repeat(32) + '.png']: 'BBBB' },
};
const prefs = { [`gst_printSettings@@${DICE.gstin}`]: '{}', [`gst_printSettings@@${OTHER.gstin}`]: '{}', gst_theme: 'dark' };

test('a company backup holds that company only, with the shared things it uses', () => {
  const f = pickCompany(all, DICE, prefs);
  assert.equal(f[COMPANY_MARK].key, DICE.gstin);
  assert.deepEqual(f.bills.map((b) => b.id), ['b1']);
  assert.deepEqual(f.receipts.map((r) => r.id), ['r1']);
  assert.deepEqual(f.expenses.map((e) => e.id), ['e1']);
  assert.deepEqual(f.clients.map((c) => c.id), ['c1']);
  assert.deepEqual(f.products.map((p) => p.id).sort(), ['kit', 'part']);
  assert.equal(f.profiles.length, 1);
  assert.equal(f.profiles[0].hideLock, undefined);
  assert.deepEqual(Object.keys(f.meta).sort(), ['counter_INV@29ABCDE1234F1ZW', 'invoiceDisplayOptions@@29ABCDE1234F1ZW', 'invoiceNumberSeries']);
  assert.deepEqual(Object.keys(f.meta.invoiceNumberSeries), [DICE.gstin]);
  assert.deepEqual(Object.keys(f.settings), [`gst_printSettings@@${DICE.gstin}`]);
  assert.deepEqual(Object.keys(f.pictures), [PIC]);
});

test('a restore lets through only the company\'s records, and never replaces another company\'s', () => {
  const file = readCompanyBackup(JSON.stringify(pickCompany(all, DICE, prefs)));
  // A changed file: another company's bill, and a DiceCodes bill whose id is taken here by Other Traders.
  file.bills.push({ id: 'b2', data: { profile: { gstin: DICE.gstin } } }, { id: 'x', data: { profile: { gstin: OTHER.gstin } } });
  const merge = planCompanyRestore(file, all, false);
  assert.deepEqual(merge.own.bills.map((b) => b.id), ['b1', 'b2']); // b2 is skipped by the server (it exists)
  const replace = planCompanyRestore(file, all, true);
  assert.deepEqual(replace.own.bills.map((b) => b.id), ['b1']);
  assert.ok(replace.dropped >= 2);
  assert.equal(replace.own.profiles, undefined); // the company's entry goes with the add-only lists
  assert.deepEqual(replace.shared.profiles.map((p) => p.id), ['p1']);
  assert.deepEqual(replace.shared.clients.map((c) => c.id), ['c1']);
  assert.equal(replace.shared.meta.appLock, undefined);
});

test('the file name and the wrong file', () => {
  assert.equal(companyFileName('Dice: Codes / Pvt', '2026-12-26'), 'Dice Codes Pvt backup 2026-12-26.json');
  assert.throws(() => readCompanyBackup('{"bills":[]}'), /Import Backup/);
  assert.throws(() => readCompanyBackup('nope'), /not a backup/);
  assert.deepEqual(restoreCounts({ billCount: 2, billSkipped: 1 }, { clientCount: 1, hasProfile: false }), { done: 3, kept: 1 });
});
