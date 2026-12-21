// v1.10.85 - price levels (Settings -> Features -> Price levels, off by
// default). The business names up to 3 levels (Retail, Wholesale, Dealer); a
// product can have a price for each, besides its selling price; a client can
// be given a level. On a new invoice, a product picked for that client takes
// its level price, or the selling price when it has none for that level.
//
// Levels are kept by number ('1' to '3'), so renaming one keeps every client
// and product price on it. Pure functions, tested by scripts/price-levels-test.mjs.

export const DEFAULT_LEVEL_NAMES = ['Retail', 'Wholesale', 'Dealer'];
export const MAX_LEVELS = 3;

// The levels in use: [{ id: '1', name: 'Retail' }, ...]; a blank name is a level not used.
export const priceLevelList = (names = DEFAULT_LEVEL_NAMES) => (Array.isArray(names) ? names : [])
  .slice(0, MAX_LEVELS)
  .map((n, i) => ({ id: String(i + 1), name: String(n ?? '').trim() }))
  .filter((l) => l.name);

// Three names, blanks as '' (what the Settings boxes edit and what is saved).
export const normaliseLevelNames = (names) => Array.from({ length: MAX_LEVELS },
  (_, i) => String((Array.isArray(names) ? names[i] : '') ?? '').trim().slice(0, 30));

const positive = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

// The selling price of a product, or its price for the client's level when
// it has one. `levelId` is '' when the client has no level or the feature is off.
export const priceForLevel = (product, levelId) => {
  const selling = product?.sellingPrice ?? product?.rate ?? 0;
  if (!levelId) return selling;
  return positive(product?.levelPrices?.[levelId]) ?? selling;
};

// The level prices to save on a product: only real prices, keyed '1'-'3'.
export const cleanLevelPrices = (prices) => {
  const out = {};
  for (let i = 1; i <= MAX_LEVELS; i++) {
    const p = positive(prices?.[String(i)]);
    if (p !== null) out[String(i)] = p;
  }
  return out;
};

// ---- Products CSV: one "<level name> price" column per level ----
export const levelCsvHeader = (level) => `${level.name} price`;
export const levelCsvHeaders = (levels) => levels.map(levelCsvHeader);
export const levelCsvCells = (product, levels) => levels.map((l) => positive(product?.levelPrices?.[l.id]) ?? '');

// Extra fields for rowsToRecords: "Wholesale price" or "Level 2 price".
export const levelCsvFields = (levels) => Object.fromEntries(levels.map((l) => [
  `level${l.id}`, [levelCsvHeader(l), `level ${l.id} price`, `price level ${l.id}`],
]));

// The level prices read from one CSV record; NaN for a value that is not a number.
export const levelPricesFromRecord = (record, levels, toNum) => {
  const out = {};
  for (const l of levels) {
    const raw = record[`level${l.id}`];
    if (raw === undefined || String(raw).trim() === '') continue;
    const n = toNum(raw);
    if (!Number.isFinite(n) || n < 0) return { error: `${l.name} price must be a number` };
    if (n > 0) out[l.id] = Math.round(n * 100) / 100;
  }
  return { prices: out };
};

// ---- v1.10.87 (#219) - a product's default discount ----
// Saved on the product as defaultDiscount (a number above 0) and
// defaultDiscountType ('percent' or 'fixed'); no discount: neither field.
// The CSV and Bulk edit write it as one cell: "10%" or "50" (an amount).
export const productDiscountFields = (value, type) => {
  const n = positive(value);
  if (n === null) return { defaultDiscount: undefined, defaultDiscountType: undefined };
  return { defaultDiscount: n, defaultDiscountType: type === 'percent' ? 'percent' : 'fixed' };
};

// The problem with a typed default discount, or ''.
export const productDiscountProblem = (value, type) => {
  if (String(value ?? '').trim() === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 'Default discount must be a number';
  if (type === 'percent' && n > 100) return 'Default discount must be 0 to 100 %';
  return '';
};

export const discountCell = (product) => {
  const n = positive(product?.defaultDiscount);
  if (n === null) return '';
  return product.defaultDiscountType === 'percent' ? `${n}%` : n;
};

// One cell -> { defaultDiscount, defaultDiscountType } (both undefined when
// blank or 0), or { error }.
export const parseDiscountCell = (cell) => {
  const s = String(cell ?? '').replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, '');
  const percent = s.endsWith('%');
  const value = percent ? s.slice(0, -1) : s;
  const problem = productDiscountProblem(value, percent ? 'percent' : 'fixed');
  return problem ? { error: problem } : productDiscountFields(value, percent ? 'percent' : 'fixed');
};

// What a product picked on an invoice line adds to it: its default discount,
// only while the line has no discount typed yet. {} otherwise.
// v1.10.87 (review) - a discount the line got from a product is marked
// (discountFromProduct = that product's id): picking ANOTHER product replaces
// it with that product's default, or clears it when it has none. A discount
// typed by hand (no mark) is never touched.
export const lineDiscountFromProduct = (line, product) => {
  const auto = line?.discountFromProduct;
  const typed = Number(line?.discount) > 0 && !auto;
  if (typed) return {};
  const { defaultDiscount, defaultDiscountType } = productDiscountFields(product?.defaultDiscount, product?.defaultDiscountType);
  if (defaultDiscount) return { discount: defaultDiscount, discountType: defaultDiscountType, discountFromProduct: product?.id || true };
  return auto ? { discount: 0, discountFromProduct: undefined } : {};
};
