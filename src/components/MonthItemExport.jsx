// v1.10.88 (#223) - Reports -> Product Performance: pick a month, get every
// item sold that month as an Excel file (utils/monthItemSales.js).
import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { getAllClients } from '../store';
import { localToday } from '../utils';
import { buildXlsx } from '../utils/xlsx';
import { monthItemRows } from '../utils/monthItemSales';
import { toast } from './Toast';

export default function MonthItemExport({ bills, businessName }) {
  const [month, setMonth] = useState(() => localToday().slice(0, 7));
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const clients = await getAllClients().catch(() => []);
      const rows = monthItemRows(bills, month, clients);
      if (rows.length < 2) { toast('No sales in that month', 'warning'); return; }
      const blob = new Blob([buildXlsx(rows, `Item sales ${month}`)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const who = String(businessName || '').replace(/[^A-Za-z0-9 _.-]+/g, '-').replace(/\s+/g, '_').slice(0, 40);
      a.href = url; a.download = `${who ? `${who}_` : ''}Item_sales_${month}.xlsx`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast(`Could not make the Excel file: ${err.message}`, 'error');
    } finally { setBusy(false); }
  };

  return (
    <span style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
      <input type="month" className="form-input" style={{ width: 'auto' }} aria-label="Month for the item sales Excel"
        value={month} onChange={(e) => setMonth(e.target.value)} max={localToday().slice(0, 7)} />
      <button type="button" className="btn btn-secondary" onClick={download} disabled={busy || !month}
        title="Download every item sold in this month as an Excel file: date, invoice, customer, mobile, GSTIN, qty, taxable value and GST">
        <FileSpreadsheet size={16} /> {busy ? 'Making…' : 'Month-wise item sales (Excel)'}
      </button>
    </span>
  );
}
