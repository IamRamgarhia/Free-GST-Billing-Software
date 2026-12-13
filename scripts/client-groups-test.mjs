// (#300) - client groups: the options offered back, each client's group
// by name key, and keeping only one group's bills for the reports.
//
// Run: `node scripts/client-groups-test.mjs`

import { groupKey, groupOptions, groupByClientKey, billsInGroup } from '../src/utils/clientGroups.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  if (actual === expected) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.log(`  ✗ ${label}\n     expected: ${JSON.stringify(expected)}\n     actual:   ${JSON.stringify(actual)}`); }
}

const clients = [
  { name: 'ABC Traders', group: 'Dealer' },
  { name: 'City Stores', group: 'retail' },
  { name: 'Metro Mart', group: 'DEALER' },
  { name: 'North Point', group: 'North  Dealer' },
  { name: 'No Group Co' },
  { name: 'Blank Group', group: '  ' },
];

console.log('\n[#300] Groups in use');
eq(groupOptions(clients).join('|'), 'Dealer|North Dealer|retail', 'sorted, other capitals count once, extra spaces tidied, blanks left out');
eq(groupOptions([]).length, 0, 'no clients, no groups');
eq(groupOptions(undefined).length, 0, 'undefined is safe');
eq(groupKey(' North   Dealer '), 'north dealer', 'the group key folds case and spaces, like the client name key');

console.log('\n[#300] Each client\'s group by name key');
const byKey = groupByClientKey(clients);
eq(byKey.get('abc traders'), 'Dealer', 'looked up by the client key');
eq(byKey.get('north point'), 'North Dealer', 'extra spaces in the group are tidied');
eq(byKey.get('no group co'), '', 'saved without a group');
eq(byKey.get('never saved'), undefined, 'not a saved client');
eq(groupByClientKey([{ name: 'ABC Traders', group: 'Dealer' }, { name: 'abc traders', group: 'Retail' }]).get('abc traders'),
  'Dealer', 'two saved clients with one name: the first group counts');

console.log('\n[#300] One group\'s bills');
const bills = [
  { clientName: 'ABC Traders', totalAmount: 100 },
  { clientName: 'Metro Mart', totalAmount: 200 },
  { clientName: 'City Stores', totalAmount: 300 },
  { clientName: 'Walk-in', totalAmount: 400 },
  { clientName: 'No Group Co', totalAmount: 500 },
];
eq(billsInGroup(bills, clients, 'dealer').map((b) => b.totalAmount).join(','), '100,200', 'only that group, any capitals');
eq(billsInGroup(bills, clients, 'North Dealer').length, 0, 'a group with no bills in the period keeps nothing');
eq(billsInGroup(bills, clients, '').length, 5, 'no group picked, every bill');
eq(billsInGroup(bills, clients, 'Wholesale').length, 0, 'a group nobody is in keeps nothing');

console.log('\n────────────────────────────────────────');
console.log(`Passed: ${passed}   Failed: ${failed}`);
if (failed) process.exit(1);
