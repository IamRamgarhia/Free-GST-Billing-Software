// v1.10.89 - settings kept per business (#279), the signature with the
// system-generated note (#285), how a receipt says it was paid (#271) and the
// opening balance that leaves an expense out (#273). Pure functions, no server.
//
// Run: `node --test scripts/business-settings-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import { planSwitch, copyKey, hasCopy, isBizCopy, BASE } from '../src/utils/bizKeys.js';
import { signatureBlockOn, copyOfBusiness } from '../src/utils.js';
import { paidByText } from '../src/utils/clientLedger.js';
import { openingAfter } from '../src/utils/accounts.js';
import { detailFieldsForType, lineExtraShown, shownDetailFields, usedDetailFields, usedLineExtras, DETAIL_CHOICES } from '../src/utils/detailFields.js';

const A = '29ABCDE1234F1ZW';
const B = '29ABCDE1234F2ZV';
const shop = { gst_businessType: 'retail', gst_enabledModules: '{"stock":true}', gst_printSettings: null };
const apply = (saved, plan) => {
  const next = { ...saved, ...plan.set };
  plan.remove.forEach((k) => delete next[k]);
  return next;
};

test('a business with no copy starts with the settings in use, and both are kept', () => {
  const plan = planSwitch({ from: A, to: B, live: shop, saved: {} });
  assert.equal(plan.load, null);
  assert.equal(plan.set[copyKey('gst_businessType', A)], 'retail');
  assert.equal(plan.set[copyKey('gst_businessType', B)], 'retail');
  assert.ok(Object.keys(plan.set).every(isBizCopy));
});

test('changing one business leaves the other as it was', () => {
  const saved = apply({}, planSwitch({ from: A, to: B, live: shop, saved: {} }));
  saved[copyKey('gst_businessType', B)] = 'freelancer';
  const back = planSwitch({ from: B, to: A, live: { ...shop, gst_businessType: 'freelancer' }, saved });
  assert.equal(back.load.gst_businessType, 'retail');
  assert.equal(back.load.gst_printSettings, null);
  assert.equal(apply(saved, back)[copyKey('gst_businessType', B)], 'freelancer');
});

test('after the update, a business that was already there opens with the settings all had', () => {
  let saved = apply({}, planSwitch({ from: '', to: B, live: shop, saved: {} }));
  assert.ok(hasCopy(saved, BASE) && hasCopy(saved, B));
  const changed = { ...shop, gst_businessType: 'freelancer' }; // B is changed, then A opened for the first time
  saved = { ...saved, [copyKey('gst_businessType', B)]: 'freelancer' };
  const plan = planSwitch({ from: B, to: A, live: changed, saved });
  assert.equal(plan.load.gst_businessType, 'retail');
  assert.equal(apply(saved, plan)[copyKey('gst_businessType', A)], 'retail');
  // One just added starts with the settings on screen instead.
  const added = planSwitch({ from: B, to: 'NAME:new', live: changed, saved, fresh: true });
  assert.equal(added.load, null);
  assert.equal(added.set[copyKey('gst_businessType', 'NAME:new')], 'freelancer');
});

test('two entries with one GSTIN never replace each other', () => {
  const north = { id: 'n', businessName: 'DiceCodes North', gstin: A };
  const south = { id: 's', businessName: 'DiceCodes South', gstin: A };
  assert.equal(copyOfBusiness([north, south], { businessName: 'dicecodes  south', gstin: A })?.id, 's');
  assert.equal(copyOfBusiness([north, south], { businessName: 'Another', gstin: A }), null);
  assert.equal(copyOfBusiness([north], { businessName: 'North renamed', gstin: A })?.id, 'n');
});

test('the same business under a new GSTIN keeps its settings', () => {
  const plan = planSwitch({ from: A, to: B, live: shop, saved: {}, keep: true });
  assert.equal(plan.load, null);
  assert.equal(plan.set[copyKey('gst_businessType', B)], 'retail');
});

test('signature and stamp with the note, or the note alone', () => {
  const note = { showSystemGeneratedNote: true };
  assert.equal(signatureBlockOn(note, true), true);
  assert.equal(signatureBlockOn(note, false), false);
  assert.equal(signatureBlockOn({ ...note, signatureWithNote: false }, true), false);
  assert.equal(signatureBlockOn({}, false), true);
  assert.equal(signatureBlockOn({ showSignature: false }, true), false);
});

test('paid by: one mode by name, more with amounts, credit moves left out', () => {
  assert.equal(paidByText([]), '');
  assert.equal(paidByText([{ amount: '', mode: 'cash' }]), '');
  assert.equal(paidByText([{ amount: 100, mode: 'upi' }, { amount: 50, mode: 'upi' }]), 'UPI');
  assert.equal(paidByText([{ amount: 200, mode: 'cash' }, { amount: 367, mode: 'upi' }]), 'Cash 200.00, UPI 367.00');
  assert.equal(paidByText([{ amount: 100, mode: 'credit-applied' }]), '');
});

test('an expense before the opening balance is named, one after it is not', () => {
  const accounts = [{ id: 'cash', name: 'Cash in hand' }];
  const transfers = [{ kind: 'opening', to: 'cash', amount: 500, date: '2026-12-12' }];
  assert.equal(openingAfter({ date: '2026-12-10', mode: 'cash' }, transfers, accounts)?.date, '2026-12-12');
  assert.equal(openingAfter({ date: '2026-12-12', mode: 'cash' }, transfers, accounts), null);
});

test('More invoice details: the boxes follow the business type', () => {
  assert.ok(!detailFieldsForType('freelancer').includes('vehicleNo'));
  assert.ok(detailFieldsForType('service', true).includes('vehicleNo'), 'a repair shop notes the vehicle');
  assert.ok(detailFieldsForType('wholesale').includes('deliveryNote'));
  assert.ok(!detailFieldsForType('wholesale', true).includes('deliveryNote'), 'a services invoice sends no goods');
  assert.equal(detailFieldsForType(null).length, DETAIL_CHOICES.length, 'no type chosen: every box');
});

test('a filled box always shows; used before shows; the own choice wins', () => {
  assert.ok(shownDetailFields({ typeId: 'restaurant', details: { vehicleNo: 'KA01' } }).includes('vehicleNo'));
  const used = usedDetailFields([{ data: { details: { destination: 'Pune' } } }, {}]);
  assert.deepEqual(used, ['destination']);
  assert.ok(shownDetailFields({ typeId: 'restaurant', used }).includes('destination'));
  assert.deepEqual(shownDetailFields({ own: ['paymentTerms'], typeId: 'wholesale', used }), ['paymentTerms']);
  assert.deepEqual(shownDetailFields({ own: [], typeId: 'wholesale', used }), []);
});

test('Line Items: what shows under the lines follows the business type', () => {
  const show = (key, o) => lineExtraShown(key, o);
  for (const k of ['delivery', 'receivedNow', 'taxInclusive']) {
    assert.equal(show(k, { typeId: 'freelancer' }), false, k);
    assert.equal(show(k, { typeId: 'retail_shop' }), true, k);
    assert.equal(show(k, { typeId: null }), true, k);
  }
  assert.equal(show('delivery', { typeId: 'service' }), false);
  assert.equal(show('receivedNow', { typeId: 'service' }), true);
  assert.equal(show('delivery', { typeId: 'freelancer', services: true, own: { delivery: true } }), true, 'ticked in Settings');
  assert.equal(show('delivery', { typeId: 'wholesale', own: { delivery: false } }), false, 'unticked in Settings');
  assert.equal(show('delivery', { typeId: 'wholesale', services: true }), false, 'a services invoice');
  const used = usedLineExtras([{ payments: [{ note: 'Received with the invoice' }], data: { items: [{ isCharge: true }] } }, {}]);
  assert.deepEqual(used, ['delivery', 'receivedNow']);
  assert.equal(show('receivedNow', { typeId: 'freelancer', used }), true, 'used before: stays');
});
