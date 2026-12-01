import { useState } from 'react';
import EditDialog from './EditDialog';

// v1.10.88 - "Save it to Products" from an invoice line: a small window with
// the line's name, HSN, rate, GST % and unit filled in, and the two things a
// line does not have: the stock in hand and the purchase price (both optional).
// A SAC code (99...) is a service: no stock.
export default function SaveLineProduct({ line, units, onSave, onClose, saving }) {
  const [form, setForm] = useState(() => ({
    name: String(line.name || '').trim(), hsn: line.hsn || '', rate: Number(line.rate) || '',
    taxPercent: Number(line.taxPercent) || 0, unit: line.unit || 'Nos', stock: '', purchasePrice: '',
  }));
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const service = /^99/.test(String(form.hsn).trim());
  const unitList = units.some((u) => u.label === form.unit) ? units : [{ label: form.unit }, ...units];
  const box = (key, label, title, props = {}) => (
    <div className="form-group">
      <label className="form-label" htmlFor={`slp-${key}`}>{label}</label>
      <input id={`slp-${key}`} className="form-input" value={form[key]} onChange={set(key)} title={title} {...props} />
    </div>
  );
  return (
    <EditDialog title="Save to Products" help="products#add-product" onClose={onClose} saving={saving}
      saveLabel="Save product" saveTitle="Save this item to your Products list"
      onSave={() => onSave({ ...form, name: form.name.trim(), service })}>
      <div className="grid grid-cols-2 gap-4">
        <div className="form-group" style={{ gridColumn: 'span 2' }}>
          <label className="form-label" htmlFor="slp-name">Name</label>
          <input id="slp-name" className="form-input" value={form.name} onChange={set('name')} required title="The product's name, as it is picked on invoices" />
        </div>
        {box('hsn', 'HSN / SAC', 'HSN code for goods, SAC (starts with 99) for a service')}
        {box('rate', 'Selling price', 'What you charge the customer. Fills in on new invoices.', { type: 'number', min: 0, step: 'any' })}
        {box('taxPercent', 'GST %', 'The GST rate of this item', { type: 'number', min: 0, max: 100, step: 'any' })}
        <div className="form-group">
          <label className="form-label" htmlFor="slp-unit">Unit</label>
          <select id="slp-unit" className="form-input" value={form.unit} onChange={set('unit')} title="The unit it is sold in">
            {unitList.map((u) => <option key={u.label} value={u.label}>{u.label}</option>)}
          </select>
        </div>
        {!service && box('stock', 'Stock in hand (optional)', 'How many you have now, before this invoice. Blank: stock is not counted.', { type: 'number', min: 0, step: 'any', placeholder: 'Not counted' })}
        {box('purchasePrice', 'Purchase price (optional)', 'What you pay the supplier. Fills in on purchase bills and shows the profit.', { type: 'number', min: 0, step: 'any', placeholder: '0.00' })}
      </div>
    </EditDialog>
  );
}
