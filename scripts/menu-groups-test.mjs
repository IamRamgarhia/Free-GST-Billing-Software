// v1.10.86 - sidebar groups (open / close, drag to any place): the pure
// order logic in src/utils/menuGroups.js.
//
// Run: `node scripts/menu-groups-test.mjs`

import {
  MENU_GROUPS, menuGroups, normalOrder, orderedMenu, moveItem, moveGroup,
  stepItem, stepGroup, moveMenuItem, groupOfItem, closedGroups, toggleGroup,
  canHide, hiddenItems, toggleHidden,
} from '../src/utils/menuGroups.js';
import { MENU_ITEMS } from '../src/utils.js';

let passed = 0, failed = 0;
function eq(actual, expected, label) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { passed++; console.log(`  ok ${label}`); }
  else { failed++; console.log(`  FAIL ${label}\n     expected: ${JSON.stringify(expected)}\n     actual:   ${JSON.stringify(actual)}`); }
}
const shape = (order) => menuGroups(order).map(g => `${g.id}:${g.items.join(',')}`);
const items = (order, gid) => menuGroups(order).find(g => g.id === gid).items;
const MAIN = MENU_ITEMS.filter(m => m.section === 'main').map(m => m.id);
const DEFAULT = MENU_GROUPS.map(g => `${g.id}:${g.items.join(',')}`);

console.log('Default groups');
eq(shape([]), DEFAULT, 'no saved order = the default groups');
eq(shape(undefined), DEFAULT, 'bad saved order is safe');
eq(shape('nonsense'), DEFAULT, 'a saved string is safe');
eq(MENU_GROUPS.flatMap(g => g.items).sort(), [...MAIN].sort(), 'every top-part item is in exactly one default group');
eq(orderedMenu([]).map(m => m.id), MENU_ITEMS.map(m => m.id), 'MENU_ITEMS is listed in the default group order');
eq(normalOrder([]).filter(x => x.startsWith('group:')), ['group:sales', 'group:stock', 'group:money'], 'markers in the saved list');

console.log('Old saved orders (v1.10.83 - v1.10.85, no groups)');
// v1.10.86 - 'controlpanel' (moved into Settings) in an old saved order is ignored too.
const old = ['reports', 'dashboard', 'expenses', 'inventory', 'clients', 'settings', 'controlpanel', 'support', 'ghost'];
eq(items(old, 'sales').slice(0, 2), ['dashboard', 'clients'], 'items keep their saved order inside their default group');
eq(items(old, 'stock'), ['inventory', 'purchases', 'suppliers', 'jobwork'], 'saved order first, the rest after');
// v1.10.88 - Expenses is in Money & reports now; there it keeps its saved place.
// v1.10.90 - Staff & salary (#298) goes after Expenses, Job work (#297) after Suppliers.
eq(items(old, 'money'), ['reports', 'expenses', 'staff', 'cashbook', 'filing', 'incometax'], 'Expenses joins Money & reports in its saved order');
eq(items(old, 'money')[0], 'reports', 'Reports first in Money & reports, as saved');
eq(orderedMenu(old).filter(m => m.section === 'bottom').map(m => m.id), ['settings', 'support'], 'bottom part keeps its saved order');
eq(orderedMenu(old).length, MENU_ITEMS.length, 'unknown ids ignored, nothing lost');

console.log('Move inside a group');
let o = moveItem([], 'recurring', 'sales', 'dashboard');
eq(items(o, 'sales'), ['recurring', 'dashboard', 'new', 'counter', 'clients', 'receipts'], 'Recurring dragged to the top of Sales');
o = moveItem(o, 'recurring', 'sales', null);
eq(shape(o), DEFAULT, 'and back to the end');
eq(shape(moveItem([], 'clients', 'sales', 'clients')), DEFAULT, 'dropped on itself: no change');

console.log('Move across groups');
o = moveItem([], 'cashbook', 'sales', 'clients');
eq(items(o, 'sales'), ['dashboard', 'new', 'counter', 'cashbook', 'clients', 'receipts', 'recurring'], 'Cash book dragged into Sales');
eq(items(o, 'money'), ['expenses', 'staff', 'reports', 'filing', 'incometax'], 'and gone from Money & reports');
eq(groupOfItem(o, 'cashbook'), 'sales', 'groupOfItem follows');
eq(shape(normalOrder(o)), shape(o), 'saved list reads back the same');
o = moveItem([], 'inventory', 'money', null);
o = moveItem(o, 'purchases', 'money', null);
o = moveItem(o, 'suppliers', 'money', null);
o = moveItem(o, 'jobwork', 'money', null);
eq(items(o, 'stock'), [], 'a group can be emptied');
eq(menuGroups(o).map(g => g.id), ['sales', 'stock', 'money'], 'the empty group stays (so items can go back)');
eq(items(moveItem(o, 'expenses', 'stock'), 'stock'), ['expenses'], 'an item dragged into the empty group');
eq(normalOrder(moveItem([], 'settings', 'sales')), normalOrder([]), 'bottom-part items cannot go into a group');
eq(normalOrder(moveItem([], 'reports', 'nope')), normalOrder([]), 'unknown group: no change');

console.log('Reorder groups');
o = moveGroup([], 'money', 'sales');
eq(menuGroups(o).map(g => g.id), ['money', 'sales', 'stock'], 'Money & reports dragged to the top');
eq(orderedMenu(o)[0].id, 'expenses', 'and its items lead the menu'); // v1.10.88 - Expenses leads Money & reports
eq(menuGroups(moveGroup(o, 'money', null)).map(g => g.id), ['sales', 'stock', 'money'], 'and back to the end');
eq(menuGroups(stepGroup([], 'stock', -1)).map(g => g.id), ['stock', 'sales', 'money'], 'group up one');
eq(menuGroups(stepGroup([], 'stock', 1)).map(g => g.id), ['sales', 'money', 'stock'], 'group down one');
eq(normalOrder(stepGroup([], 'sales', -1)), normalOrder([]), 'first group cannot go up');
eq(normalOrder(stepGroup([], 'money', 1)), normalOrder([]), 'last group cannot go down');

console.log('Arrows / keyboard (one step)');
eq(items(stepItem([], 'new', -1), 'sales').slice(0, 2), ['new', 'dashboard'], 'up one');
eq(items(stepItem([], 'new', 1), 'sales').slice(0, 3), ['dashboard', 'counter', 'new'], 'down one'); // v1.10.90 (#288) - Counter after New invoice
o = stepItem([], 'inventory', -1);
eq([items(o, 'sales').at(-1), items(o, 'stock')[0]], ['inventory', 'purchases'], 'top of a group: up goes to the end of the group above');
o = stepItem([], 'recurring', 1);
eq(items(o, 'stock')[0], 'recurring', 'bottom of a group: down goes to the start of the group below');
eq(normalOrder(stepItem([], 'dashboard', -1)), normalOrder([]), 'very first item cannot go up');
eq(normalOrder(stepItem([], 'incometax', 1)), normalOrder([]), 'very last item cannot go down');
eq(items(moveMenuItem([], 'new', 1), 'sales').slice(0, 3), ['dashboard', 'counter', 'new'], 'Settings -> Features arrows use the same steps');
o = moveMenuItem(moveItem([], 'cashbook', 'sales'), 'settings', -1);
eq([groupOfItem(o, 'cashbook'), orderedMenu(o).filter(m => m.section === 'bottom').map(m => m.id)], ['sales', ['settings', 'support']], 'moving a bottom item keeps the groups');

console.log('Switched-off items');
const shown = (id) => id !== 'receipts'; // Receipts switched off
eq(items(stepItem([], 'recurring', -1, shown), 'sales'), ['dashboard', 'new', 'counter', 'recurring', 'clients', 'receipts'], 'up jumps over a hidden item');
eq(items(stepItem([], 'clients', 1, shown), 'sales'), ['dashboard', 'new', 'counter', 'receipts', 'recurring', 'clients'], 'down jumps over a hidden item');
eq(items(moveItem([], 'reports', 'stock', 'inventory'), 'stock')[0], 'reports', 'a hidden item never blocks a drop');

console.log('Saved list survives anything');
const odd = ['group:money', 'reports', 'group:money', 'dashboard', 'group:nope', 'clients', 'new', 'group:sales', 'reports', 'ghost'];
eq(menuGroups(odd).map(g => g.id), ['money', 'sales', 'stock'], 'duplicate / unknown markers ignored, missing groups added');
eq(menuGroups(odd).flatMap(g => g.items).sort(), [...MAIN].sort(), 'every item once');
eq([items(odd, 'money').includes('reports'), items(odd, 'sales').includes('reports')], [true, false], 'first place wins');
eq(MAIN.filter(id => !menuGroups(['group:sales', 'dashboard']).some(g => g.items.includes(id))), [], 'items new in a later version join their default group');
eq(items(['group:stock', 'group:sales', 'dashboard'], 'sales'), ['dashboard', 'new', 'counter', 'clients', 'receipts', 'recurring'], 'missing items go to the end of their default group');

console.log('v1.10.88: Suppliers added, Expenses moved');
const grouped87 = ['group:sales', 'dashboard', 'new', 'clients', 'receipts', 'recurring', 'group:stock', 'inventory', 'purchases', 'expenses', 'group:money', 'cashbook', 'reports', 'filing', 'incometax', 'settings', 'support'];
eq(shape(grouped87), DEFAULT, 'a saved menu with the old Stock & buying group gets the new groups');
eq(items(grouped87, 'sales'), ['dashboard', 'new', 'counter', 'clients', 'receipts', 'recurring'], 'v1.10.90 (#288): Counter joins a saved menu just after New invoice');
const money87 = ['group:money', 'reports', 'cashbook', 'filing', 'incometax', 'group:sales', 'dashboard', 'group:stock', 'inventory', 'purchases', 'expenses'];
eq(items(money87, 'money').slice(0, 4), ['reports', 'expenses', 'staff', 'cashbook'], 'Expenses goes just before Cash & bank in a rearranged Money & reports');
const mine87 = ['group:stock', 'expenses', 'inventory', 'purchases', 'group:sales', 'dashboard', 'group:money', 'cashbook'];
eq(items(mine87, 'stock'), ['expenses', 'inventory', 'purchases', 'suppliers', 'jobwork'], 'a Stock & buying group arranged by hand keeps Expenses; Suppliers after Purchases');
const first87 = ['group:stock', 'purchases', 'inventory', 'expenses'];
eq(items(first87, 'stock'), ['purchases', 'suppliers', 'jobwork', 'inventory', 'expenses'], 'Suppliers goes straight after Purchases wherever it is');
const now88 = moveItem([], 'expenses', 'stock', null);
eq(items(now88, 'stock'), ['inventory', 'purchases', 'suppliers', 'jobwork', 'expenses'], 'Expenses dragged back to Stock & buying stays there');
eq(items(moveItem(now88, 'suppliers', 'sales', null), 'stock'), ['inventory', 'purchases', 'jobwork', 'expenses'], 'and is never moved again, even when the group looks old');

console.log('Reset');
eq(shape(normalOrder([])), DEFAULT, 'Reset menu (empty saved order) = default groups and order');

console.log('Open / closed');
eq(closedGroups(['money', 'ghost', 3]), ['money'], 'unknown closed ids ignored');
eq(closedGroups('x'), [], 'bad saved value is safe');
eq(toggleGroup([], 'sales'), ['sales'], 'close');
eq(toggleGroup(['sales', 'money'], 'sales'), ['money'], 'open');

console.log('Taken out of the menu (Customise menu)');
eq(hiddenItems(undefined), [], 'nothing saved (older versions) = everything shown');
eq(hiddenItems('x'), [], 'bad saved value is safe');
eq(['dashboard', 'new', 'clients', 'settings', 'support'].filter(canHide), [], 'core screens, Support & About and Settings can never be taken out');
eq(['inventory', 'reports'].every(canHide), true, 'other screens can');
eq(['guide', 'darkMode', 'ghost'].filter(canHide), [], 'top-right buttons and unknown ids are not menu items here');
eq(hiddenItems(['reports', 'settings', 'ghost', 'reports', 'dashboard', 'controlpanel']), ['reports'], 'saved list cleaned: unknown (also the old controlpanel), locked and repeated ids dropped');
eq(toggleHidden([], 'reports'), ['reports'], 'take out');
eq(toggleHidden(['reports', 'expenses'], 'reports'), ['expenses'], 'put back');
eq(toggleHidden([], 'settings'), [], 'Settings cannot be taken out');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
