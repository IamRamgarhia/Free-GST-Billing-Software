// The line a product makes on a bill. v1.10.85 (#137) - shared by picking it
// from the suggestions and by scanning its barcode, so both fill the same fields.
// v1.10.90 (#288 counter) - moved here from InvoiceGenerator so the counter
// screen fills its lines exactly the same way.
// opts: { level (client's price level), defaultTaxRate, batchRows (Map or null),
// lineDefs (Your fields for lines), products, sizeOn, step }.
import { itemWithUnit } from './glass.js';
import { lineInUnit } from './stock.js';
import { priceForLevel, lineDiscountFromProduct } from './priceLevels.js';
import { kitLineFields } from './manufacturing.js';
import { pickBatch, lineWithBatch, tracksBatches } from './batches.js';
import { fillFromProduct } from './lineFields.js';

export const buildProductLine = (item, product, { level = '', defaultTaxRate, batchRows = null, lineDefs = [], products = [], sizeOn = false, step = 0 } = {}) => ({
  // #148 - lineInUnit with no product drops a box factor left from before.
  ...itemWithUnit(lineInUnit(item, null, item.unit), product.unit || item.unit || 'Nos', { sizeOn, step }),
  name: product.name,
  hsn: product.hsn || '',
  // v1.10.29 — Prefer sellingPrice for sales invoices (falls back to
  // legacy `rate` for pre-v1.10.29 products).
  rate: priceForLevel(product, level), // v1.10.85 - or the client's level price
  taxPercent: product.taxPercent ?? defaultTaxRate,
  // v1.10.84 - nil-rated / exempt / non-GST, for GSTR-1 Table 8.
  gstTreatment: product.gstTreatment || '',
  productId: product.id,
  ...kitLineFields(product), // v1.10.88 (#244) - a kit's items leave stock, not the kit
  isCharge: false, // a product picked on the delivery line makes it a product line
  // v1.10.86 - (#189, #192) the product's MRP comes along (editable on the line).
  mrp: Number(product.mrp) > 0 ? Number(product.mrp) : '',
  // v1.10.87 (#219) - the product's default discount, if the line has none typed yet.
  ...lineDiscountFromProduct(item, product),
  // v1.10.88 (#229) - the batch that expires first (FEFO); its MRP if it has one.
  ...(batchRows ? (tracksBatches(product) ? lineWithBatch({}, pickBatch(batchRows.get(product.id))) : { batch: undefined, expiry: undefined }) : {}),
  // v1.10.90 - the product's values fill the line's empty Your fields (a new snapshot prints).
  ...(lineDefs.some((f) => f.fromProduct) ? {
    custom: fillFromProduct(lineDefs, item.custom, product, item.productId ? products.find((p) => p.id === item.productId) : null),
    printFields: undefined,
  } : {}),
});
