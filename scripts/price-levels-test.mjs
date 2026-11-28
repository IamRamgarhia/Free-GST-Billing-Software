// v1.10.85 - price levels: names, the price used for a client's level, what
// a product saves, and the level columns of the Products CSV import / export.
//
// Run: `node scripts/price-levels-test.mjs`

import {
  DEFAULT_LEVEL_NAMES, priceLevelList, normaliseLevelNames, priceForLevel, cleanLevelPrices,
  levelCsvHeaders, levelCsvCells,
  productDiscountFields, productDiscountProblem, discountCell, parseDiscountCell, lineDiscountFromProduct,
} from '../src/utils/priceLevels.js';
import { bulkRowToProduct } from '../src/utils/products.js';
import { productsCsvToList, levelNameProblem } from '../src/utils/listCsv.js';
import { toCsvLine } from '../src/utils.js';

let passed = 0, failed = 0;
function ok(cond, label, got) {
  if (cond) { passed++; console.log(`  ok ${label}`); }
  else { failed++; console.log(`  FAIL ${label}\n${JSON.stringify(got, null, 1)}`); }
}

const levels = priceLevelList(DEFAULT_LEVEL_NAMES);
ok(levels.map((l) => `${l.id}:${l.name}`).join() === '1:Retail,2:Wholesale,3:Dealer', 'default levels', levels);
ok(priceLevelList(['Shop', '', 'Bulk']).map((l) => l.id).join() === '1,3', 'a blank name is a level not used (ids stay)', priceLevelList(['Shop', '', 'Bulk']));
ok(normaliseLevelNames([' A ', null]).join('|') === 'A||', 'names: always three, trimmed', normaliseLevelNames([' A ', null]));
ok(priceLevelList(['a', 'b', 'c', 'd']).length === 3, 'at most 3 levels', '');

const chair = { name: 'Steel chair', sellingPrice: 1500, levelPrices: { 2: 1300, 3: '' } };
ok(priceForLevel(chair, '2') === 1300, 'a client on Wholesale gets the Wholesale price', priceForLevel(chair, '2'));
ok(priceForLevel(chair, '3') === 1500, 'no price for that level: the selling price', priceForLevel(chair, '3'));
ok(priceForLevel(chair, '') === 1500, 'no level: the selling price', priceForLevel(chair, ''));
ok(priceForLevel({ rate: 99 }, '1') === 99, 'an old product with only rate', priceForLevel({ rate: 99 }, '1'));

ok(JSON.stringify(cleanLevelPrices({ 1: '90.505', 2: '', 3: '-4', 4: 7 })) === '{"1":90.51}', 'saved level prices: real prices only, levels 1-3', cleanLevelPrices({ 1: '90.505', 2: '', 3: '-4', 4: 7 }));

ok(levelCsvHeaders(levels).join() === 'Retail price,Wholesale price,Dealer price', 'export headings', levelCsvHeaders(levels));
ok(levelCsvCells(chair, levels).join() === ',1300,', 'export cells (blank where none)', levelCsvCells(chair, levels));

// Import: a file with level columns (as the export writes them), and a saved
// product that gets the level price it does not have yet.
const csv = [
  toCsvLine(['Name', 'Selling Price', 'GST %', 'Retail price', 'Wholesale price', 'Dealer price']),
  toCsvLine(['DiceCodes Pen', 20, 18, '', 16, 14]),
  toCsvLine(['DiceCodes Pad', 50, 18, 'abc', '', '']),
  toCsvLine(['DiceCodes Saved', 30, 18, '', 25, '']),
].join('\n');
const existing = [{ id: 'p1', name: 'DiceCodes Saved', sellingPrice: 30, taxPercent: 18, hsn: '9608', unit: 'Nos', description: 'x', stock: 1, purchasePrice: 10, levelPrices: { 3: 22 } }];
const r = productsCsvToList(csv, existing, levels);
ok(JSON.stringify(r.products[0]?.levelPrices) === '{"2":16,"3":14}', 'imported level prices', r.products[0]);
ok(r.errors.length === 1 && /Retail price must be a number/.test(r.errors[0]), 'a level price that is not a number is an error', r.errors);
ok(JSON.stringify(r.updates[0]?.levelPrices) === '{"2":25,"3":22}', 'a saved product gets the missing level price, keeps its own', r.updates[0]);
const off = productsCsvToList(csv, [], []);
ok(off.products.every((p) => !p.levelPrices) && off.errors.length === 0, 'with Price levels off the columns are ignored', off);
const byNumber = productsCsvToList([toCsvLine(['Name', 'Selling Price', 'Level 2 price']), toCsvLine(['DiceCodes Ink', 40, 35])].join('\n'), [], levels);
ok(byNumber.products[0]?.levelPrices?.['2'] === 35, '"Level 2 price" works too', byNumber.products[0]);

// ---- review fixes (v1.10.85) ----
// 2. "Tax inclusive = Y": the level prices lose the tax too, like the selling price.
const incl = productsCsvToList([toCsvLine(['Name', 'Selling Price', 'GST %', 'Tax Inclusive', 'Wholesale price']), toCsvLine(['DiceCodes Mug', 118, 18, 'Y', 59])].join('\n'), [], levels);
ok(incl.products[0]?.sellingPrice === 100 && incl.products[0]?.levelPrices?.['2'] === 50, 'tax-inclusive file: selling 118 -> 100, Wholesale 59 -> 50', incl.products[0]);

// 5. "Level N price" always works; a "... price" column that is no level is a row error.
const renamed = priceLevelList(['Retail', 'Bulk', 'Dealer']);
const old = productsCsvToList([toCsvLine(['Name', 'Selling Price', 'Level 2 price']), toCsvLine(['DiceCodes Tape', 40, 30])].join('\n'), [], renamed);
ok(old.products[0]?.levelPrices?.['2'] === 30, '"Level 2 price" works whatever level 2 is called', old.products[0]);
const strayFile = [toCsvLine(['Name', 'Selling Price', 'Wholesale price']), toCsvLine(['DiceCodes Clip', 10, 8]), toCsvLine(['DiceCodes Pin', 5, ''])].join('\n');
const stray = productsCsvToList(strayFile, [], renamed);
ok(stray.errors.length === 1 && /Row 2 \(DiceCodes Clip\): "Wholesale price" is not one of your price levels/.test(stray.errors[0]), 'a "Wholesale price" column after Wholesale was renamed: the row that fills it is an error', stray.errors);
ok(stray.products.length === 1 && stray.products[0].name === 'DiceCodes Pin', 'a row that leaves it empty imports', stray.products);
ok(productsCsvToList(strayFile, [], []).errors.length === 0, 'with Price levels off, other price columns are ignored as before', '');

// 5. Level names that clash with a product column, or each other, are refused.
for (const bad of ['Selling', 'Sale', 'Purchase', 'MRP', 'Rate', 'cost', 'Level 2', 'Price']) {
  ok(levelNameProblem(['Retail', bad, '']) !== '', `"${bad}" is refused as a level name`, levelNameProblem(['Retail', bad, '']));
}
ok(/both called "Retail"/.test(levelNameProblem(['Retail', 'retail', ''])), 'two levels with the same name are refused', '');
ok(levelNameProblem(DEFAULT_LEVEL_NAMES) === '' && levelNameProblem(['Shop', '', 'Distributor']) === '', 'ordinary names are fine', '');

// 6. v1.10.87 (#219) - a product's default discount.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok(same(productDiscountFields('10', 'percent'), { defaultDiscount: 10, defaultDiscountType: 'percent' }), 'form: 10 % is saved', productDiscountFields('10', 'percent'));
ok(same(productDiscountFields('', 'percent'), {}) && same(productDiscountFields('0', 'fixed'), {}), 'form: blank or 0 saves no discount', productDiscountFields('', 'percent'));
ok(productDiscountProblem('120', 'percent') !== '' && productDiscountProblem('-1', 'fixed') !== '' && productDiscountProblem('120', 'fixed') === '', 'over 100 % and minus amounts are refused', '');
ok(discountCell({ defaultDiscount: 10, defaultDiscountType: 'percent' }) === '10%' && discountCell({ defaultDiscount: 50, defaultDiscountType: 'fixed' }) === 50 && discountCell({}) === '', 'cell: 10% / 50 / blank', '');
ok(same(parseDiscountCell('12.5 %'), { defaultDiscount: 12.5, defaultDiscountType: 'percent' }) && same(parseDiscountCell('₹ 1,000'), { defaultDiscount: 1000, defaultDiscountType: 'fixed' }), 'cell read back: percent and amount', parseDiscountCell('12.5 %'));
ok(!!parseDiscountCell('abc').error && !!parseDiscountCell('150%').error, 'a bad cell is an error', parseDiscountCell('abc'));
const discounted = { id: 'p1', name: 'DiceCodes Dice', defaultDiscount: 10, defaultDiscountType: 'percent' };
ok(same(lineDiscountFromProduct({ discount: 0 }, discounted), { discount: 10, discountType: 'percent', discountFromProduct: 'p1' }), 'invoice line: the product discount fills an empty discount (marked as from that product)', lineDiscountFromProduct({ discount: 0 }, discounted));
// v1.10.87 (review) - picking another product on the line: its default replaces the old one, or none clears it.
const filled = { discount: 10, discountType: 'percent', discountFromProduct: 'p1' };
ok(same(lineDiscountFromProduct(filled, { id: 'p2', name: 'Plain' }), { discount: 0, discountFromProduct: undefined }), 'invoice line: another product with no default clears the old product discount', lineDiscountFromProduct(filled, { id: 'p2' }));
ok(lineDiscountFromProduct(filled, { id: 'p3', defaultDiscount: 5, defaultDiscountType: 'fixed' }).discount === 5, 'invoice line: the default of another product replaces it', '');
ok(same(lineDiscountFromProduct({ discount: 7, discountType: 'percent' }, { id: 'p2' }), {}), 'invoice line: a discount typed by hand stays when the product changes', '');
ok(same(lineDiscountFromProduct({ discount: 5, discountType: 'fixed' }, discounted), {}), 'invoice line: a typed discount is kept', '');
ok(same(lineDiscountFromProduct({ discount: '' }, { name: 'Plain' }), {}), 'invoice line: no product discount, nothing changes', '');
const dcsv = productsCsvToList('Name,Selling Price,Default Discount,GST %\nDiceCodes Dice,100,5%,18\nDiceCodes Box,50,20,18\nDiceCodes Bad,50,lots,18\n', [], []);
ok(dcsv.products[0].defaultDiscount === 5 && dcsv.products[0].defaultDiscountType === 'percent' && dcsv.products[1].defaultDiscountType === 'fixed' && dcsv.errors.length === 1, 'CSV: Default Discount column is read, a bad one is named', dcsv);
const dfill = productsCsvToList('Name,Default Discount\nDiceCodes Dice,7%\n', [{ id: 'x', name: 'DiceCodes Dice', sellingPrice: 100 }], []);
ok(dfill.updates[0]?.defaultDiscount === 7 && dfill.updates[0]?.defaultDiscountType === 'percent', 'CSV: a saved product without one gets it (with its type)', dfill);
const bulk = bulkRowToProduct({ ...discounted, sellingPrice: 100, taxPercent: 18 }, { defaultDiscount: '25' });
ok(bulk.product.defaultDiscount === 25 && bulk.product.defaultDiscountType === 'fixed', 'Bulk edit: "25" is an amount', bulk);
ok(bulkRowToProduct({ ...discounted, sellingPrice: 100 }, { defaultDiscount: '' }).product.defaultDiscount === undefined, 'Bulk edit: blank removes it', '');
ok(!!bulkRowToProduct({ ...discounted, sellingPrice: 100 }, { defaultDiscount: 'x' }).error, 'Bulk edit: a bad cell is refused', '');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
