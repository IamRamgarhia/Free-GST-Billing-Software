// v1.10.90 (#311) - IMEI / serial stock (src/utils/serialStock.js): status
// of each serial, counts, search, and the billing suggestions and warnings.
//
// Run: `node scripts/imei-stock-test.mjs`
import assert from 'node:assert/strict';
import { splitSerials, serialStock, serialCounts, serialRowMatches, serialIndex, serialChoicesFor, withSerialPicked, serialWarning, serialCountsOn } from '../src/utils/serialStock.js';

const purchases = [
  { id: 'p1', date: '2026-12-01', supplierName: 'DiceCodes Mobiles', invoiceNumber: 'DC-101',
    items: [{ name: 'DiceCodes Phone X', productId: 'px', quantity: 3, rate: 10000, taxPercent: 18, serialNo: 'IMEI111, imei222\nIMEI333 ' }] },
  { id: 'p2', date: '2026-12-02', supplierName: 'DiceCodes Mobiles', invoiceNumber: 'DC-102',
    items: [{ name: 'DiceCodes Phone Y', quantity: 2, rate: 8000, discount: 10, discountType: 'percent', taxPercent: 18, serialNo: 'Y1,Y2' }] },
];
const inv = (id, date, items, extra = {}) => ({ id, invoiceNumber: id, invoiceDate: date, invoiceType: 'tax-invoice', clientName: 'Asha', data: { items }, ...extra });
const bills = [
  inv('INV-1', '2026-12-05', [{ name: 'DiceCodes Phone X', productId: 'px', quantity: 1, rate: 12000, taxPercent: 18, serialNo: ' imei111 ' }]),
  inv('INV-2', '2026-12-06', [{ name: 'DiceCodes Phone X', productId: 'px', quantity: 1, rate: 12500, taxPercent: 18, serialNo: 'IMEI222' }]),
  inv('CN-1', '2026-12-07', [{ name: 'DiceCodes Phone X', productId: 'px', quantity: 1, rate: 12500, taxPercent: 18, serialNo: 'IMEI222', returnCondition: 'Good' }], { invoiceType: 'credit-note' }),
  inv('INV-3', '2026-12-08', [{ name: 'DiceCodes Phone Y', quantity: 1, rate: 9000, taxPercent: 18, serialNo: 'Y1' }]),
  inv('CN-2', '2026-12-09', [{ name: 'DiceCodes Phone Y', quantity: 1, rate: 9000, taxPercent: 18, serialNo: 'y1', returnCondition: 'Damaged' }], { invoiceType: 'credit-note' }),
  inv('Q-1', '2026-12-09', [{ name: 'DiceCodes Phone X', quantity: 1, rate: 1, serialNo: 'IMEI333' }], { invoiceType: 'proforma' }),
  inv('INV-4', '2026-12-10', [{ name: 'DiceCodes Phone X', quantity: 1, rate: 1, serialNo: 'IMEI333' }], { status: 'cancelled' }),
  inv('INV-5', '2026-12-11', [{ name: 'Charger', quantity: 1, rate: 500, serialNo: 'CH9' }]),
];

assert.deepEqual(splitSerials(' a, b\n\n c ,'), ['a', 'b', 'c']);

const rows = serialStock({ purchases, bills });
const by = Object.fromEntries(rows.map((r) => [r.key, r]));
assert.equal(rows.length, 6);
assert.equal(by.imei111.status, 'sold');
assert.equal(by.imei111.sale.docNo, 'INV-1');
assert.equal(by.imei111.sale.price, 12000);
assert.equal(by.imei111.cost, 10000);
assert.equal(by.imei111.supplier, 'DiceCodes Mobiles');
assert.equal(by.imei222.status, 'in', 'returned Good is back in stock');
assert.match(by.imei222.notes.join(), /CN-1/);
assert.equal(by.imei333.status, 'in', 'a quote and a cancelled invoice sell nothing');
assert.equal(by.y1.status, 'returned', 'returned Damaged');
assert.equal(by.y2.cost, 7200, 'cost after the line discount');
assert.equal(by.ch9.bought, false);
assert.equal(by.ch9.status, 'sold');

// Sold twice, and sent back to the supplier on a debit note.
const twice = serialStock({ purchases, bills: [...bills, inv('INV-9', '2026-12-12', [{ name: 'DiceCodes Phone X', quantity: 1, rate: 1, serialNo: 'IMEI111' }])],
  debitNotes: [{ id: 'd1', dnNumber: 'DN-1', date: '2026-12-12', items: [{ name: 'DiceCodes Phone Y', serialNo: 'Y2' }] }] });
assert.ok(twice.find((r) => r.key === 'imei111').notes.includes('Sold twice'));
assert.equal(twice.find((r) => r.key === 'y2').status, 'supplier', 'v1.10.90: returned to the supplier, apart from client returns');

const counts = serialCounts(rows);
assert.deepEqual(counts.find((c) => c.product === 'DiceCodes Phone X'), { product: 'DiceCodes Phone X', in: 2, sold: 1, returned: 0, supplier: 0, total: 3 });
assert.ok(serialRowMatches(by.imei111, 'asha'));
assert.ok(serialRowMatches(by.imei111, 'DC-101'));
assert.ok(!serialRowMatches(by.y2, 'asha'));

// Billing.
const idx = serialIndex(rows);
const lineX = { name: 'DiceCodes Phone X', productId: 'px', serialNo: '' };
assert.deepEqual(serialChoicesFor(idx, lineX), ['imei222', 'IMEI333']);
assert.deepEqual(serialChoicesFor(idx, { ...lineX, serialNo: '33' }), ['IMEI333'], 'typing narrows them');
assert.deepEqual(serialChoicesFor(idx, lineX, serialCountsOn([{ serialNo: 'IMEI333' }])), ['imei222'], 'one on another line is left out');
assert.deepEqual(serialChoicesFor(idx, { name: 'DiceCodes Phone Y' }), ['Y2'], 'by name when there is no product id');
assert.equal(withSerialPicked('IMEI222, 33', 'IMEI333'), 'IMEI222, IMEI333');
assert.equal(withSerialPicked('IMEI222,', 'IMEI333'), 'IMEI222, IMEI333');
assert.equal(withSerialPicked('', 'IMEI333'), 'IMEI333');

assert.match(serialWarning(idx, { ...lineX, serialNo: 'IMEI111' }), /already sold on INV-1 to Asha/);
assert.match(serialWarning(idx, { ...lineX, serialNo: 'NOPE' }), /not on any purchase bill/);
assert.equal(serialWarning(idx, { name: 'Cover', serialNo: 'NOPE' }), '', 'a product with no serials on purchases is not checked');
assert.equal(serialWarning(idx, { ...lineX, serialNo: 'IMEI222' }), '');
const two = [{ ...lineX, serialNo: 'IMEI222, imei222' }];
assert.match(serialWarning(idx, two[0], serialCountsOn(two)), /more than once/);
assert.match(serialWarning(idx, { name: 'DiceCodes Phone Y', serialNo: 'Y1' }), /Damaged/);

console.log('imei-stock-test: all passed');
