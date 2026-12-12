// Run: node scripts/spelling-test.mjs - which boxes get the spell check (v1.10.89).
import assert from 'assert';
import { spellOn } from '../src/utils/spelling.js';
for (const label of ['Item', 'Description (optional, shown under this line in the PDF)', 'Notes (supports rich formatting)', 'Product name', 'Terms', 'Category', 'Expense description', '']) assert.equal(spellOn(label), true, `on: ${label}`);
for (const label of ['GSTIN', 'Client name', 'Business Name *', 'Address', 'HSN / SAC', 'Invoice No.', 'Search client, invoice, order no', 'UPI ID', 'Email', 'Product code', 'City', 'Vehicle number']) assert.equal(spellOn(label), false, `off: ${label}`);
console.log('spelling: ok');
