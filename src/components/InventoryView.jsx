import { useState, useEffect, useMemo } from 'react';
import { Package, Search, Plus, Edit3, Trash2, X, Save, Upload, FileUp, Table2, Factory, Barcode, SlidersHorizontal, ClipboardList, History } from 'lucide-react';
import { getAllProducts, saveProduct, deleteProduct, getProfile, getStockAlertSettings, getEnabledModules, activePriceLevels } from '../store';
import { cleanLevelPrices, levelCsvHeaders, levelCsvCells, productDiscountFields, productDiscountProblem, discountCell } from '../utils/priceLevels';
import { PriceLevelPrices } from './PriceLevelFields';
import { getAllUnits, getCountryConfig, formatCurrency, isModuleEnabled, isServiceProduct, trackedStock, filterUnitsByMode, getDefaultUnitForMode } from '../utils';
import { productsCsvToList, PRODUCTS_SAMPLE, sampleWithFields } from '../utils/listCsv';
import CsvListImport from './CsvListImport';
import { bomError, unitCost, isKit, kitAvailable } from '../utils/manufacturing';
import { BomEditor, MakeModal, ProductionList } from './Manufacturing';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import HelpButton from './HelpButton';
import PageHeader, { BarButton } from './PageHeader';
import ProductBulkEdit from './ProductBulkEdit';
import { takeBulkEdit } from '../utils/openBulkEdit';
import TableExport from './TableExport';
import ProductUpdateImport from './ProductUpdateImport';
import BarcodeLabels from './BarcodeLabels';
import { barcodeProblem, normaliseBarcode, nextInternalCode } from '../utils/barcode';
import { normaliseCategory, categoryProblem, altUnitProblem, altUnitText, hasAltUnit, productMatches, reorderLines } from '../utils/stock';
import { putReorderDraft } from '../utils/reorderDraft';
// v1.10.86 - sort by a column header, remembered in this browser.
import { useListSort, sortRows } from '../utils/listPrefs';
import SortTh from './SortTh';

const SORT_GETTERS = {
  name: (p) => p.name,
  hsn: (p) => p.hsn,
  rate: (p) => Number(p.rate) || 0,
  gst: (p) => Number(p.taxPercent) || 0,
  stock: (p) => trackedStock(p),
};
import { CategoryBrandFields, AltUnitFields, ProductFilters, StockAdjustModal } from './StockFields';
// v1.10.88 (#229) - Batch and expiry (Settings -> Features); nothing shows while it is off.
import { useBatchDocs } from './useBatchStock';
import { BatchListModal } from './BatchFields';
import ProductHistory from './ProductHistory'; // v1.10.90 (#283)
import { batchMoves, productBatches, tracksBatches } from '../utils/batches';
// v1.10.90 - Your fields on invoice lines that products carry (size, pack, ...).
import { ProductLineFields } from './LineFields';
import { useFieldDefs } from './useFieldDefs';
import { productLineFields } from '../utils/customFields';
import { mergeValues } from '../utils/lineFields';
// v1.10.90 - Your fields for products (place 'product'): form, list, search and CSV.
import CustomFieldInputs from './CustomFieldInputs';
import { fieldsFor, firstProblem, formatValue, searchText, csvHeaders, csvCells } from '../utils/customFields';
import { liveBusiness } from '../utils/bizKeys';

// v1.10.29 — reported: "here purchase price and selling price need".
// Product now carries BOTH: `purchasePrice` (what we paid the supplier) and
// `sellingPrice` (what we charge the customer). Legacy `rate` field is
// still written on save (mirrors sellingPrice) so any pre-v1.10.29 reader
// still gets a valid number, but the form no longer edits it directly —
// dead state removed for clarity.
// The Barcode column of the export: only while Barcodes is on.
const barcodeCols = (on) => (on ? ['Barcode'] : []);

const emptyForm = {
  // kind: v1.10.83 (#121) - 'goods' or 'service' (a service has no stock).
  kind: 'goods', name: '', hsn: '', purchasePrice: '', sellingPrice: '', taxPercent: '', gstTreatment: '', unit: 'Pcs', stock: '', description: '',
  mrp: '', // v1.10.86 - (#189, #192) optional printed price (information only)
  defaultDiscount: '', defaultDiscountType: 'percent', // v1.10.87 (#219) - optional, filled on invoice lines
  madeHere: false, bom: [], kit: false, // kit: v1.10.88 (#244) - sold from its items
  barcode: '', // v1.10.85 (#137) - optional, one per product
  levelPrices: {}, // v1.10.85 - price per level, { '1': 90 } (Price levels on)
  // v1.10.85 (#142, #148) - category path, brand, and a second unit (Box = 12 Pcs).
  category: '', brand: '', altUnit: '', altFactor: '', altPrice: '',
  trackBatches: false, // v1.10.88 (#229) - only shown with Batch and expiry on
  custom: {}, // v1.10.90 - Your fields values, { [fieldId]: value }
};

export default function InventoryView({ onOpenPurchases }) {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  // v1.10.77 (#85) - edit many products at once (see ProductBulkEdit).
  // v1.10.88 - or straight away, from GST Returns -> Fix HSN in Products.
  const [bulkEdit, setBulkEdit] = useState(takeBulkEdit);
  // v1.10.84 (#177) - tick products, then delete them in one go.
  const [picked, setPicked] = useState(() => new Set());
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [units, setUnits] = useState(getAllUnits());
  const [profileCountry, setProfileCountry] = useState('India');
  const profileCurrency = getCountryConfig(profileCountry).currency;
  // The colour-coded stock badge in the table respects the user's threshold
  // — defaults to 5 if no setting saved yet. When alerts are disabled
  // entirely, items at or below threshold render in the same plain colour
  // as everything else (still "Out of Stock" red for 0 — that's a hard fact,
  // not an alert preference).
  const [stockAlerts, setStockAlerts] = useState({ enabled: true, threshold: 5 });
  // v1.10.83 (#115) - manufacturing (Settings -> Features). When off, nothing
  // below changes: no Make button, no BOM in the form, no production list.
  const mfgOn = isModuleEnabled('manufacturing', getEnabledModules());
  // v1.10.85 - [] unless Settings -> Features -> Price levels is on.
  const levels = activePriceLevels();
  const [showMake, setShowMake] = useState(false);
  const [mfgReload, setMfgReload] = useState(0);
  const afterProduction = () => { setShowMake(false); setMfgReload((n) => n + 1); loadProducts(); };
  // v1.10.85 (#137, #158) - barcodes (Settings -> Features). When off, the
  // form, list and selection bar show nothing about them.
  const barcodesOn = isModuleEnabled('barcodes', getEnabledModules());
  const [labelIds, setLabelIds] = useState(null);
  // v1.10.85 (#142, #148) - list filters, and the product whose stock is being adjusted.
  const [filters, setFilters] = useState({ category: '', brand: '', lowStock: false });
  const [adjusting, setAdjusting] = useState(null);
  const poOn = isModuleEnabled('purchaseOrders', getEnabledModules());
  // v1.10.88 (#229) - stock by batch, worked out from the bills (utils/batches.js).
  const { on: batchOn, docs: batchDocs } = useBatchDocs();
  const [batchesOf, setBatchesOf] = useState(null);
  // v1.10.90 (#283) - the product whose history is open.
  const [historyOf, setHistoryOf] = useState(null);
  const moves = useMemo(() => (batchOn && batchDocs ? batchMoves({ ...batchDocs, products }) : null), [batchOn, batchDocs, products]);
  const fieldDefs = useFieldDefs(); // v1.10.90
  const productFields = fieldsFor(fieldDefs, 'product', { businessKey: liveBusiness() });
  const listFields = productFields.filter((f) => f.inList);

  const loadProducts = async () => {
    try {
      const data = await getAllProducts();
      setProducts(data);
    } catch {
      toast('Failed to load products', 'error');
    }
  };

  useEffect(() => {
    loadProducts();
    setUnits(getAllUnits());
    getProfile().then(p => { if (p?.country) setProfileCountry(p.country); }).catch(() => {});
    getStockAlertSettings().then(setStockAlerts).catch(() => {});
  }, []);

  const isLow = (p) => trackedStock(p) !== null && trackedStock(p) <= Number(stockAlerts.threshold ?? 5);
  const filtered = (search.trim()
    ? products.filter(p =>
        (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.hsn || '').toLowerCase().includes(search.toLowerCase()) ||
        (barcodesOn && (p.barcode || '').toLowerCase().includes(search.trim().toLowerCase())) || // #137
        searchText(productFields, p.custom).toLowerCase().includes(search.trim().toLowerCase()) // v1.10.90
      )
    : products)
    // #142 - category (with its sub-levels) and brand; low stock at the alert level.
    .filter((p) => productMatches(p, filters) && (!filters.lowStock || isLow(p)));
  // Low stock -> a purchase order for what the list shows, opened on Purchases.
  const makeReorderPo = () => {
    const lines = reorderLines(filtered.filter(isLow), stockAlerts.threshold ?? 5);
    if (!lines.length) { toast('No low-stock goods in the list', 'info'); return; }
    putReorderDraft(lines);
    onOpenPurchases?.();
  };
  const pickedShown = filtered.filter((p) => picked.has(p.id));
  const { sort, toggle: toggleSort } = useListSort('products', Object.keys(SORT_GETTERS));
  const sortedProducts = sortRows(filtered, sort, SORT_GETTERS);

  const openAdd = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(true);
  };

  const openEdit = (product) => {
    // v1.10.29 — Backward-compat: pre-v1.10.29 products only had `rate`.
    // Read `sellingPrice` if set, else fall back to `rate`. `purchasePrice`
    // is new — starts empty for legacy products until the user fills it.
    setForm({
      kind: isServiceProduct(product) ? 'service' : 'goods',
      name: product.name || '',
      hsn: product.hsn || '',
      purchasePrice: product.purchasePrice ?? '',
      sellingPrice: product.sellingPrice ?? product.rate ?? '',
      mrp: product.mrp ?? '',
      defaultDiscount: product.defaultDiscount ?? '',
      defaultDiscountType: product.defaultDiscountType || 'percent',
      taxPercent: product.taxPercent || '',
      gstTreatment: product.gstTreatment || '',
      unit: product.unit || 'Nos',
      stock: product.stock ?? '', // v1.10.74 - was `|| ''`, which blanked a stock of 0
      description: product.description || '',
      madeHere: !!product.madeHere,
      kit: !!product.kit,
      bom: (product.bom || []).map((l) => ({ productId: l.productId, qty: String(l.qty ?? '') })),
      barcode: product.barcode || '',
      levelPrices: product.levelPrices || {},
      category: product.category || '',
      brand: product.brand || '',
      altUnit: product.altUnit || '',
      altFactor: product.altFactor ?? '',
      altPrice: product.altPrice ?? '',
      trackBatches: !!product.trackBatches,
      custom: product.custom || {},
    });
    setEditingId(product.id);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast('Product name is required', 'warning');
      return;
    }
    // v1.10.74 - the input's min/max are not enforced by the browser on save.
    const gst = form.taxPercent === '' ? 0 : Number(form.taxPercent);
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
      toast('GST % must be between 0 and 100', 'warning');
      return;
    }
    // v1.10.83 (#115) - a raw materials list must be complete, positive and loop-free.
    const bom = form.bom.map((l) => ({ productId: l.productId, qty: Number(l.qty) }));
    if (mfgOn && form.madeHere && form.kind !== 'service') {
      const err = bomError(editingId || '_new', bom, products);
      if (err) { toast(err, 'warning'); return; }
    }
    // v1.10.85 (#137) - a barcode another product has is refused (a scan must
    // find one product).
    const barcode = normaliseBarcode(form.barcode);
    if (barcodesOn) {
      // Checked against the latest list too: two devices pressing Make one at
      // the same moment would otherwise both get the same code.
      const latest = barcode ? await getAllProducts().catch(() => products) : products;
      const problem = barcodeProblem(barcode, latest, editingId);
      if (problem) { toast(problem, 'warning'); return; }
    }
    // v1.10.85 (#142, #148) - category levels and the second unit.
    const catProblem = categoryProblem(form.category);
    if (catProblem) { toast(catProblem, 'warning'); return; }
    const altProblem = form.kind === 'service' ? '' : altUnitProblem(form);
    if (altProblem) { toast(altProblem, 'warning'); return; }
    const discProblem = productDiscountProblem(form.defaultDiscount, form.defaultDiscountType);
    if (discProblem) { toast(discProblem, 'warning'); return; }
    const fieldProblem = firstProblem(productFields, form.custom); // v1.10.90
    if (fieldProblem) { toast(fieldProblem, 'warning'); return; }
    const alt = form.kind !== 'service' && String(form.altUnit || '').trim();
    try {
      // v1.10.29 — Persist both prices. `rate` mirrors sellingPrice so any
      // old caller reading .rate still gets the right number.
      const sellingPrice = form.sellingPrice ? parseFloat(form.sellingPrice) : 0;
      const purchasePrice = form.purchasePrice ? parseFloat(form.purchasePrice) : 0;
      const service = form.kind === 'service';
      const custom = mergeValues([...productLineFields(fieldDefs), ...productFields], form.custom);
      const product = {
        // Fields this form does not show (cess % from purchase bills, etc.)
        // are kept: the record used to be rebuilt from the form alone.
        ...(editingId ? (products.find(p => p.id === editingId) || {}) : {}),
        ...(editingId ? { id: editingId } : {}),
        name: form.name.trim(),
        hsn: form.hsn.trim(),
        purchasePrice,
        sellingPrice,
        rate: sellingPrice, // mirror for legacy readers
        // v1.10.86 - (#189) blank MRP: the field goes (undefined is not saved).
        mrp: Number(form.mrp) > 0 ? Number(form.mrp) : undefined,
        // v1.10.87 (#219) - blank or 0: no default discount (the fields go).
        ...productDiscountFields(form.defaultDiscount, form.defaultDiscountType),
        taxPercent: form.taxPercent ? parseFloat(form.taxPercent) : 0,
        gstTreatment: form.gstTreatment || '',
        unit: form.unit,
        kind: service ? 'service' : 'goods',
        // #121 - a service has no stock; blank stock is "not tracked" (it used
        // to save 0, which showed Out of Stock for things never counted).
        // #244 - a kit has no stock of its own: its items' stock is what counts.
        stock: service || form.stock === '' || (mfgOn && form.madeHere && form.kit) ? undefined : parseFloat(form.stock),
        description: form.description.trim(),
        // Only written while the feature is on; otherwise the fields a product
        // already has are kept as they are (spread above).
        ...(mfgOn ? (form.madeHere && !service ? { madeHere: true, bom, kit: form.kit ? true : undefined } : { madeHere: false, kit: undefined }) : {}),
        // Same rule: written only while Barcodes is on.
        ...(barcodesOn ? { barcode } : {}),
        ...(levels.length ? { levelPrices: cleanLevelPrices(form.levelPrices) } : {}),
        category: normaliseCategory(form.category),
        brand: String(form.brand || '').trim(),
        // Blank second unit: the fields go (undefined is not saved).
        altUnit: alt || undefined,
        altFactor: alt ? Number(form.altFactor) : undefined,
        altPrice: alt && String(form.altPrice ?? '').trim() !== '' ? Number(form.altPrice) : undefined,
        // v1.10.88 (#229) - written only while Batch and expiry is on.
        ...(batchOn ? { trackBatches: !service && form.trackBatches ? true : undefined } : {}),
        // v1.10.90 - the line fields' values cleaned; values of other fields kept.
        custom: Object.keys(custom).length ? custom : undefined,
      };
      await saveProduct(product);
      toast(editingId ? 'Product updated' : 'Product added', 'success');
      closeForm();
      loadProducts();
    } catch {
      toast('Failed to save product', 'error');
    }
  };

  const handleDelete = async (id) => {
    // v1.10.83 (#115) - say so when a made product uses it as a raw material.
    const usedIn = mfgOn ? products.filter((p) => p.madeHere && (p.bom || []).some((l) => l.productId === id)).map((p) => p.name) : [];
    if (await confirmAction({
      title: 'Delete this product?',
      message: 'Existing invoices that used this product keep their line items unchanged. This just removes the product from your catalog.'
        + (usedIn.length ? ` It is a raw material of ${usedIn.join(', ')}: remove it from their raw materials list too.` : ''),
      confirmLabel: 'Delete',
      tone: 'danger',
    })) {
      try {
        await deleteProduct(id);
        toast('Product deleted', 'success');
        loadProducts();
      } catch {
        toast('Failed to delete', 'error');
      }
    }
  };

  // #177 - only ticked products the list shows now (the search) are deleted.
  const deletePicked = async (list) => {
    if (!list.length) return;
    const ids = new Set(list.map((p) => p.id));
    const usedIn = mfgOn ? products.filter((p) => p.madeHere && !ids.has(p.id) && (p.bom || []).some((l) => ids.has(l.productId))).map((p) => p.name) : [];
    if (!(await confirmAction({
      title: `Delete ${list.length} product${list.length === 1 ? '' : 's'}?`,
      message: `${list.slice(0, 5).map((p) => p.name).join(', ')}${list.length > 5 ? ` and ${list.length - 5} more` : ''}. `
        + 'Existing invoices that used them keep their line items unchanged. This just removes them from your catalog.'
        + (usedIn.length ? ` Some are raw materials of ${usedIn.join(', ')}: remove them from their raw materials list too.` : ''),
      confirmLabel: 'Delete',
      tone: 'danger',
    }))) return;
    let done = 0;
    for (const p of list) {
      try { await deleteProduct(p.id); done += 1; } catch { /* counted below */ }
    }
    toast(done === list.length ? `${done} product${done === 1 ? '' : 's'} deleted` : `${done} of ${list.length} deleted; the rest could not be deleted`, done === list.length ? 'success' : 'error');
    setPicked(new Set());
    loadProducts();
  };

  const updateField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };
  // A service starts on a service unit (Hrs) unless its unit is one already.
  const serviceUnits = filterUnitsByMode(units, 'services');
  const setKind = (kind) => setForm(prev => ({
    ...prev, kind,
    ...(kind === 'service' && !serviceUnits.some(u => u.label === prev.unit) ? { unit: getDefaultUnitForMode('services') } : {}),
  }));
  const [showImport, setShowImport] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);

  return (
    <div className="dashboard-container">
      {/* v1.10.86 - in the top bar: Import CSV, Bulk edit and Make as icons. */}
      <PageHeader
        title="Products"
        help={{ title: 'Products — how to use', doc: 'products' }}
        subtitle="Manage your products and services catalog"
        secondary={<>
          <BarButton icon={Upload} label="Import CSV" onClick={() => setShowImport(true)}
            title="Import CSV: add products from a CSV, an Excel file (.xlsx, such as Vyapar's) or Tally's masters export (.xml)" />
          {/* v1.10.86 (#208, PR #215) - change prices, HSN/SAC and stock of saved products from an edited CSV. */}
          <BarButton icon={FileUp} label="Import product updates" onClick={() => { setShowImport(false); setShowUpdates(true); }} disabled={!products.length || bulkEdit}
            title="Import product updates: change prices, HSN/SAC and (optional) stock of products you already have, from an edited CSV" />
          <BarButton icon={Table2} label="Bulk edit" onClick={() => setBulkEdit(true)} disabled={!products.length || bulkEdit}
            title="Bulk edit: change name, HSN, prices, GST %, unit and stock of many products at once" />
          {mfgOn && (
            <BarButton icon={Factory} label="Make" onClick={() => setShowMake(true)} disabled={bulkEdit}
              title="Make: record production - uses up raw materials and adds the finished product to stock" />
          )}
        </>}
        primary={<button className="btn btn-primary" onClick={openAdd} title="Add a new product or service to your list"><Plus size={18} /> Add Product</button>}
      />
      {showUpdates && <ProductUpdateImport onClose={() => setShowUpdates(false)} onDone={(result) => { setShowUpdates(false); loadProducts(); toast(`${result.updated} products updated`, 'success'); }} />}
      {showImport && (
        <CsvListImport what="products" sample={sampleWithFields(PRODUCTS_SAMPLE, productFields)} sampleName="Products-sample.csv" doc="products#import"
          intro={`One product or service per row: Name (required), Type (Goods or Service), HSN/SAC, Unit, Purchase Price, Selling Price, MRP (optional), Default Discount (optional: 10% or an amount), GST %, Stock (leave Stock blank for a service), Description, Category, Brand and Barcode (optional).${levels.length ? ` With price levels: ${levelCsvHeaders(levels).join(', ')}.` : ''}${productFields.length ? ` Your fields: ${csvHeaders(productFields).join(', ')}.` : ''} For a product already saved, details that are empty on it are filled in from the file; nothing already filled is changed.`}
          parse={(rows) => { const r = productsCsvToList(rows, products, levels, { barcodes: barcodesOn, defs: productFields }); return { list: r.products, updates: r.updates, skipped: r.skipped, errors: r.errors }; }}
          save={saveProduct} onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); loadProducts(); }} />
      )}
      {adjusting && <StockAdjustModal product={adjusting} onClose={() => setAdjusting(null)} onSaved={() => { setAdjusting(null); loadProducts(); }} />}
      {labelIds && <BarcodeLabels productIds={labelIds} onClose={() => setLabelIds(null)} onSaved={loadProducts} />}
      {showMake && <MakeModal products={products} currency={profileCurrency} onClose={() => setShowMake(false)} onSaved={afterProduction} />}

      {/* Search, and the filters (#142) */}
      <div className="glass-panel p-4 mb-6" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-box" style={{ maxWidth: '400px', flex: '1 1 260px' }}>
          <Search size={16} className="search-icon" />
          <input type="text" placeholder={barcodesOn ? 'Search by name, HSN or barcode...' : 'Search by name or HSN...'} value={search}
            onChange={e => setSearch(e.target.value)} className="search-input" disabled={bulkEdit}
            title={bulkEdit ? 'Save or cancel the bulk edit first' : undefined} />
          {search && <button className="icon-btn" onClick={() => setSearch('')} title="Clear search" aria-label="Clear search"><X size={14} /></button>}
        </div>
        {!bulkEdit && <ProductFilters products={products} value={filters} onChange={setFilters} />}
        {filters.lowStock && poOn && !bulkEdit && filtered.some(isLow) && (
          <button type="button" className="btn btn-secondary" onClick={makeReorderPo}
            title="A purchase order for these products, enough to reach twice the low-stock level; you check it before saving">
            <ClipboardList size={15} /> Make purchase order
          </button>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={closeForm}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="section-title">{editingId ? 'Edit Product' : 'Add Product'} <HelpButton title="Adding a product or service" doc="products#add-product" size={16} /></h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Product / Service Name *</label>
                <input type="text" className="form-input" value={form.name}
                  onChange={e => updateField('name', e.target.value)} placeholder="e.g. Web Development" />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <span className="form-label" id="product-kind-label">This is a <HelpButton title="Goods or service" doc="products#goods-or-service" size={14} /></span>
                <div role="radiogroup" aria-labelledby="product-kind-label" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {[['goods', 'Goods (stock counted)'], ['service', 'Service (no stock)']].map(([id, label]) => (
                    <button key={id} type="button" role="radio" aria-checked={form.kind === id} title={id === 'goods' ? 'Goods: stock is counted when you buy and sell' : 'Service: no stock is kept, e.g. a repair or a fee'}
                      className={`type-chip ${form.kind === id ? 'type-chip-active' : ''}`} onClick={() => setKind(id)}>{label}</button>
                  ))}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">{form.kind === 'service' ? 'SAC Code' : 'HSN / SAC Code'}</label>
                <input type="text" className="form-input" value={form.hsn}
                  onChange={e => updateField('hsn', e.target.value)} placeholder={form.kind === 'service' ? 'e.g. 998314' : 'e.g. 4802'} />
              </div>
              {/* v1.10.29 — Purchase price + selling price side by side.
                  Selling price seeds the invoice rate; purchase price seeds
                  the purchase-bill rate. Legacy `rate` field kept invisible
                  for backward compat — writes through to sellingPrice. */}
              <div className="form-group">
                <label className="form-label">Purchase Price</label>
                <input type="number" className="form-input" value={form.purchasePrice}
                  onChange={e => updateField('purchasePrice', e.target.value)}
                  placeholder="0.00" min="0" step="any"
                  title="What you pay the supplier. Auto-fills on new Purchase Bills." />
              </div>
              <div className="form-group">
                <label className="form-label">Selling Price</label>
                <input type="number" className="form-input" value={form.sellingPrice}
                  onChange={e => updateField('sellingPrice', e.target.value)}
                  placeholder="0.00" min="0" step="any"
                  title="What you charge the customer. Auto-fills on new Invoices." />
              </div>
              {/* v1.10.86 - (#189, #192) MRP: printed on the invoice only if the MRP column is on. */}
              <div className="form-group">
                <label className="form-label">MRP (optional)</label>
                <input type="number" className="form-input" value={form.mrp}
                  onChange={e => updateField('mrp', e.target.value)}
                  placeholder="0.00" min="0" step="any"
                  title="Maximum retail price printed on the pack. Comes onto the invoice line; it never changes the rate or GST." />
              </div>
              {/* v1.10.87 (#219) - filled in as the line's discount when this product is picked on an invoice. */}
              <div className="form-group">
                <label className="form-label" htmlFor="product-default-discount">Default discount <HelpButton title="Default discount" doc="products#default-discount" size={14} /></label>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input id="product-default-discount" type="number" className="form-input" value={form.defaultDiscount}
                    onChange={e => updateField('defaultDiscount', e.target.value)}
                    placeholder="None" min="0" step="any" style={{ flex: 1, minWidth: 0 }}
                    title="Put on the invoice line when this product is picked. You can still change it on the line." />
                  <select className="form-input" value={form.defaultDiscountType} aria-label="Default discount in % or amount"
                    onChange={e => updateField('defaultDiscountType', e.target.value)} style={{ width: 58 }}>
                    <option value="percent">%</option>
                    <option value="fixed">{getCountryConfig(profileCountry).currencySymbol || profileCurrency}</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">GST %</label>
                <input type="number" className="form-input" value={form.taxPercent}
                  onChange={e => updateField('taxPercent', e.target.value)} placeholder="18" min="0" max="100" />
              </div>
              {/* v1.10.84 - for GSTR-1 Table 8: only matters at 0% or on a bill of supply. */}
              <div className="form-group">
                <label className="form-label" htmlFor="gst-treatment">If no GST is charged</label>
                <select id="gst-treatment" className="form-input" value={form.gstTreatment}
                  onChange={e => updateField('gstTreatment', e.target.value)}
                  title="How GSTR-1 reports this item when it is sold at 0% or on a bill of supply">
                  <option value="">Automatic (0% = nil-rated, bill of supply = exempt)</option>
                  <option value="nil">Nil-rated</option>
                  <option value="exempt">Exempt</option>
                  <option value="nongst">Non-GST supply</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Unit</label>
                <select className="form-input" value={form.unit}
                  onChange={e => updateField('unit', e.target.value)}>
                  {form.unit && !units.some(u => u.label === form.unit) && (
                    <option value={form.unit}>{form.unit}</option>
                  )}
                  {(form.kind === 'service' ? serviceUnits : units).map(u => <option key={u.label} value={u.label}>{u.label}{u.custom ? ' ★' : ''}</option>)}
                </select>
              </div>
              {form.kind !== 'service' && !(mfgOn && form.madeHere && form.kit) && (
                <div className="form-group">
                  <label className="form-label">Stock Quantity</label>
                  <input type="number" className="form-input" value={form.stock}
                    onChange={e => updateField('stock', e.target.value)} placeholder="Blank = not counted" min="0" />
                </div>
              )}
              {batchOn && form.kind !== 'service' && (
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!form.trackBatches} onChange={e => updateField('trackBatches', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--primary)', marginTop: 2 }} />
                    <span>
                      <strong>Track batches</strong> <HelpButton title="Batch and expiry" doc="products#batches" size={14} />
                      <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Purchase bills take the batch no. and expiry of this product, and invoices pick the batch that expires first. Stock you have now counts as Unbatched.
                      </span>
                    </span>
                  </label>
                </div>
              )}
              {barcodesOn && (
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label" htmlFor="product-barcode">Barcode (optional) <HelpButton title="Barcodes" doc="products#barcodes" size={14} /></label>
                  {/* #137 - scan the code printed on the goods into this box, or Make one. */}
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input id="product-barcode" type="text" className="form-input" value={form.barcode} maxLength={40}
                      onChange={e => updateField('barcode', e.target.value)}
                      placeholder="Scan or type the code on the pack" autoComplete="off" />
                    {!form.barcode.trim() && (
                      <button type="button" className="btn btn-secondary" style={{ whiteSpace: 'nowrap' }}
                        title="Gives this product the next code of the shop's own (20000001, 20000002, ...), to print on labels"
                        onClick={() => updateField('barcode', nextInternalCode(products))}>
                        <Barcode size={15} /> Make one
                      </button>
                    )}
                  </div>
                </div>
              )}
              <CategoryBrandFields form={form} products={products} onChange={updateField} />
              {form.kind !== 'service' && <AltUnitFields form={form} units={units} onChange={updateField} />}
              <PriceLevelPrices levels={levels} prices={form.levelPrices} onChange={(v) => updateField('levelPrices', v)} />
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Description (optional)</label>
                <input type="text" className="form-input" value={form.description}
                  onChange={e => updateField('description', e.target.value)} placeholder="Brief description..." />
              </div>
              {/* v1.10.90 - Your fields: product fields (Settings -> Your fields, Products). */}
              <CustomFieldInputs defs={productFields} values={form.custom} idPrefix="product-cf" onChange={(v) => updateField('custom', v)} />
              <ProductLineFields defs={fieldDefs} values={form.custom} onChange={(v) => updateField('custom', v)} />
              {mfgOn && form.kind !== 'service' && (
                <BomEditor productId={editingId} madeHere={form.madeHere} kit={form.kit} bom={form.bom} products={products} currency={profileCurrency}
                  onChange={({ madeHere, kit, bom }) => setForm((prev) => ({ ...prev, madeHere, kit, bom }))} />
              )}
            </div>
            <div className="flex gap-2 justify-end mt-4">
              <button className="btn btn-secondary" onClick={closeForm} title="Close without saving">Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} title={editingId ? 'Save the changes to this product' : 'Save this product'}>
                <Save size={16} /> {editingId ? 'Update' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Table */}
      <div className="glass-panel">
        <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3>Products & Services <HelpButton title="The product list" doc="products#product-list" size={16} /></h3>
          {!bulkEdit && (
            <TableExport title="Products" filename="Products"
              headers={['Name', 'Type', 'HSN/SAC', 'Purchase price', 'Selling price', 'MRP', 'Default Discount', 'GST %', 'Unit', 'Stock', ...barcodeCols(barcodesOn), 'Category', 'Brand', ...levelCsvHeaders(levels), ...csvHeaders(productFields)]}
              rows={filtered.map((p) => [p.name, isServiceProduct(p) ? 'Service' : 'Goods', p.hsn || '', Number(p.purchasePrice) || 0, Number(p.sellingPrice ?? p.rate) || 0, Number(p.mrp) > 0 ? Number(p.mrp) : '', discountCell(p), Number(p.taxPercent) || 0, p.unit || 'Nos', trackedStock(p) ?? '', ...(barcodesOn ? [p.barcode || ''] : []), p.category || '', p.brand || '', ...levelCsvCells(p, levels), ...csvCells(productFields, p.custom)])} />
          )}
        </div>
        {bulkEdit && filtered.length > 0 ? (
          <ProductBulkEdit products={filtered} units={units} onDone={(saved) => { setBulkEdit(false); if (saved) loadProducts(); }} />
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <Package size={48} />
            <p>{products.length === 0 ? 'No products yet. Add your first product.' : 'No products match your search or filters.'}</p>
            {products.length === 0 && (
              <button className="btn btn-primary" onClick={openAdd} title="Add your first product or service"><Plus size={18} /> Add Product</button>
            )}
          </div>
        ) : (
          <div className="table-scroll">
            {pickedShown.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '0.5rem 0.75rem', margin: '0 0 0.5rem', background: 'var(--primary-light)', borderRadius: 8 }}>
                <strong style={{ fontSize: '0.88rem' }}>{pickedShown.length} selected</strong>
                <button type="button" className="btn btn-secondary" style={{ color: '#dc2626', borderColor: '#dc2626' }} onClick={() => deletePicked(pickedShown)} title="Delete the ticked products">
                  <Trash2 size={14} /> Delete selected
                </button>
                {barcodesOn && (
                  <button type="button" className="btn btn-secondary" onClick={() => setLabelIds(pickedShown.map((p) => p.id))}
                    title="Barcode labels for the ticked products: choose how many of each">
                    <Barcode size={14} /> Print labels
                  </button>
                )}
                <button type="button" className="btn btn-secondary" onClick={() => setPicked(new Set())} title="Untick all products">Clear</button>
              </div>
            )}
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <input type="checkbox" aria-label="Select all products shown"
                      checked={pickedShown.length === filtered.length}
                      onChange={(e) => setPicked(e.target.checked ? new Set(filtered.map((p) => p.id)) : new Set())} />
                  </th>
                  <SortTh col="name" label="Name" sort={sort} onSort={toggleSort} />
                  <SortTh col="hsn" label="HSN/SAC" sort={sort} onSort={toggleSort} />
                  <SortTh col="rate" label="Rate" sort={sort} onSort={toggleSort} />
                  <SortTh col="gst" label="GST %" sort={sort} onSort={toggleSort} />
                  <th>Unit</th>
                  <SortTh col="stock" label="Stock" sort={sort} onSort={toggleSort} />
                  {listFields.map((f) => <th key={f.id}>{f.label}</th>)}
                  <th className="col-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedProducts.map(product => (
                  <tr key={product.id}>
                    <td>
                      <input type="checkbox" aria-label={`Select ${product.name}`} checked={picked.has(product.id)}
                        onChange={(e) => setPicked((prev) => { const next = new Set(prev); if (e.target.checked) next.add(product.id); else next.delete(product.id); return next; })} />
                    </td>
                    <td className="font-medium" title={product.description || ''}>
                      {product.name}
                      {(product.category || product.brand) && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>{[product.category, product.brand].filter(Boolean).join(' · ')}</div>
                      )}
                      {barcodesOn && product.barcode && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>{product.barcode}</div>
                      )}
                      {mfgOn && product.madeHere && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                          {product.kit ? 'Kit, sold from its items' : 'Made here'} · cost {formatCurrency(unitCost(product, products), profileCurrency)} per {product.unit || 'unit'}
                        </div>
                      )}
                    </td>
                    <td className="text-muted">{product.hsn || '-'}</td>
                    <td className="font-bold">
                      {product.rate ? formatCurrency(product.rate, profileCurrency) : '-'}
                      {Number(product.mrp) > 0 && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>MRP {formatCurrency(product.mrp, profileCurrency)}</div>}
                    </td>
                    <td>{product.taxPercent ? `${product.taxPercent}%` : '-'}</td>
                    <td className="text-muted">
                      {product.unit || 'Nos'}
                      {hasAltUnit(product) && <div style={{ fontSize: '0.72rem' }}>{altUnitText(product)}</div>}
                    </td>
                    <td>
                      {/* #121 - a service, or stock never entered, is not counted: never "Out of Stock". */}
                      {isServiceProduct(product) ? (
                        <span className="text-muted" title="A service has no stock">Service</span>
                      ) : isKit(product) ? (
                        <span title="How many kits the stock of its items allows">{kitAvailable(product, products) === null ? '-' : `${kitAvailable(product, products)} kits`}</span>
                      ) : trackedStock(product) === null ? (
                        <span className="text-muted" title="No stock entered, so it is not counted">-</span>
                      ) : trackedStock(product) <= 0 ? (
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>Out of Stock</span>
                      ) : (stockAlerts.enabled !== false && trackedStock(product) <= Number(stockAlerts.threshold ?? 5)) ? (
                        <span style={{ color: '#d97706', fontWeight: 600 }}>{product.stock}</span>
                      ) : (
                        product.stock
                      )}
                      {moves && tracksBatches(product) && (
                        <div>
                          <button type="button" className="link-btn" style={{ fontSize: '0.72rem' }} title="See this product's stock by batch, with the expiry of each"
                            onClick={() => setBatchesOf(product)}>Batches</button>
                        </div>
                      )}
                    </td>
                    {listFields.map((f) => <td key={f.id} className="text-muted">{formatValue(f, product.custom?.[f.id]) || '-'}</td>)}
                    <td>
                      <div className="table-actions">
                        <button className="icon-btn icon-btn-blue" onClick={() => openEdit(product)} title="Edit">
                          <Edit3 size={15} />
                        </button>
                        {!isServiceProduct(product) && !isKit(product) && (
                          <button className="icon-btn" onClick={() => setAdjusting(product)} title="Adjust stock (damaged, lost, found...)" aria-label={`Adjust stock of ${product.name}`}>
                            <SlidersHorizontal size={15} />
                          </button>
                        )}
                        {!isServiceProduct(product) && !isKit(product) && (
                          <button className="icon-btn" onClick={() => setHistoryOf(product)} title="History: purchases, sales and stock moves" aria-label={`History of ${product.name}`}>
                            <History size={15} />
                          </button>
                        )}
                        <button className="icon-btn icon-btn-red" onClick={() => handleDelete(product.id)} title="Delete">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {historyOf && (
        <div className="modal-overlay" onClick={() => setHistoryOf(null)}>
          <div className="modal-content" style={{ maxWidth: 1100, width: '96vw' }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`History of ${historyOf.name}`}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="icon-btn" onClick={() => setHistoryOf(null)} title="Close" aria-label="Close"><X size={18} /></button>
            </div>
            <ProductHistory productId={historyOf.id} />
          </div>
        </div>
      )}
      {batchesOf && <BatchListModal product={batchesOf} rows={productBatches(batchesOf, moves)} onClose={() => setBatchesOf(null)} />}
      {mfgOn && <ProductionList products={products} currency={profileCurrency} reloadKey={mfgReload} onChanged={afterProduction} />}
    </div>
  );
}
