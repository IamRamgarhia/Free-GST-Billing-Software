// (#300) - client groups: the options offered back, a client's group by
// name, and keeping only one group's bills for the reports.
//
// Run: `node scripts/client-groups-test.mjs`

import { groupOptions, groupOfClient, billsInGroup } from '../src/utils/clientGroups.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  if (actual === expected) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.log(`  ✗ ${label}\n     expected: ${JSON.stringify(expected)}\n     actual:   ${JSON.stringify(actual)}`); }
}

const clients = [
  { name: 'ABC Traders', group: 'Dealer' },
  { name: 'City Stores', group: 'retail' },
  { name: 'Metro Mart', group: 'DEALER' },
  { name: 'No Group Co' },
  { name: 'Blank Group', group: '  ' },
];

console.log('\n[#300] Groups in use');
eq(groupOptions(clients).join('|'), 'Dealer|retail', 'sorted, other capitals count once, blanks left out');
eq(groupOptions([]).length, 0, 'no clients, no groups');
eq(groupOptions(undefined).length, 0, 'undefined is safe');

console.log('\n[#300] A client\'s group by name');
eq(groupOfClient(clients, 'abc  traders'), 'Dealer', 'name matched by the client key (case and spaces)');
eq(groupOfClient(clients, 'No Group Co'), '', 'saved without a group');
eq(groupOfClient(clients, 'Never Saved'), '', 'not a saved client');

console.log('\n[#300] One group\'s bills');
const bills = [
  { clientName: 'ABC Traders', totalAmount: 100 },
  { clientName: 'Metro Mart', totalAmount: 200 },
  { clientName: 'City Stores', totalAmount: 300 },
  { clientName: 'Walk-in', totalAmount: 400 },
  { clientName: 'No Group Co', totalAmount: 500 },
];
eq(billsInGroup(bills, clients, 'dealer').map((b) => b.totalAmount).join(','), '100,200', 'only that group, any capitals');
eq(billsInGroup(bills, clients, '').length, 5, 'no group picked, every bill');
eq(billsInGroup(bills, clients, 'Wholesale').length, 0, 'a group nobody is in keeps nothing');

console.log('\n────────────────────────────────────────');
console.log(`Passed: ${passed}   Failed: ${failed}`);
if (failed) process.exit(1);
