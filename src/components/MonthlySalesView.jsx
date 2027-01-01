import { useState, useEffect, useMemo } from 'react';
import { BarChart3, ArrowLeft, Download, FileText } from 'lucide-react';
import { getAllBills, getProfile } from '../store';
import { formatCurrency, SALES_INVOICE_TYPES, isCancelledBill, belongsToProfile, getFYOptions } from '../utils';
import PageHeader from './PageHeader';
import { toast } from './Toast';

function fmtDate(d) {
  if (!d) return '-';
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])}/${Number(m[2])}/${m[1]}` : d;
}

export default function MonthlySalesView() {
  const [bills, setBills] = useState([]);
  const [profile, setProfile] = useState(null);
  const [selectedYm, setSelectedYm] = useState(null);
  const fyOptions = useMemo(() => getFYOptions(), []);
  const [fyFilter, setFyFilter] = useState(() => getFYOptions()[0]?.value || 'all');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      getAllBills().catch(() => []),
      getProfile().catch(() => ({})),
    ]).then(([b, p]) => {
      setBills(Array.isArray(b) ? b : []);
      setProfile(p || {});
    });
  }, []);

  const monthlySummaries = useMemo(() => {
    const map = new Map();
    for (const b of bills) {
      if (!b || isCancelledBill(b)) continue;
      if (profile && !belongsToProfile(b, profile)) continue;
      const bd = b.data || b;
      if (!SALES_INVOICE_TYPES.includes(bd.invoiceType || b.invoiceType || 'tax-invoice')) continue;
      const dateStr = String(b.invoiceDate || bd.invoiceDate || bd.date || b.date || '');
      if (fyFilter !== 'all') {
        const fy = fyOptions.find((f) => f.value === fyFilter);
        if (fy && (dateStr < fy.from || dateStr > fy.to)) continue;
      }
      const ym = dateStr.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) continue;
      if (!map.has(ym)) {
        const [y, m] = ym.split('-').map(Number);
        const label = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        map.set(ym, { ym, label, total: 0, gst: 0, paid: 0, bills: [] });
      }
      const row = map.get(ym);
      const t = bd.totals || b.totals || {};
      const total = Number(t.grandTotal ?? t.total ?? bd.grandTotal ?? b.grandTotal ?? bd.total ?? b.total ?? 0) || 0;
      const gst = (Number(t.cgst) || 0) + (Number(t.sgst) || 0) + (Number(t.igst) || 0) + (Number(t.utgst) || 0);
      const paid = Math.min(Number(bd.paidAmount ?? b.paidAmount ?? bd.paid ?? b.paid ?? 0) || 0, total);
      const clientName = (bd.client?.name || b.client?.name || bd.clientName || b.clientName || '-').trim();
      row.total += total;
      row.gst += gst;
      row.paid += paid;
      row.bills.push({
        id: b.id,
        date: dateStr,
        invNo: bd.invoiceNumber || b.invoiceNumber || '-',
        clientName,
        amount: total,
        paid,
        pending: Math.max(0, total - paid),
      });
    }
    return [...map.values()]
      .map((r) => ({
        ...r,
        pending: Math.max(0, r.total - r.paid),
        bills: r.bills.sort((a, b) => String(a.date).localeCompare(String(b.date))),
      }))
      .sort((a, b) => b.ym.localeCompare(a.ym));
  }, [bills, profile, fyFilter, fyOptions]);

  const activeMonth = useMemo(
    () => monthlySummaries.find((m) => m.ym === selectedYm) || null,
    [monthlySummaries, selectedYm]
  );

  const overallTotal = useMemo(() => monthlySummaries.reduce((s, m) => s + m.total, 0), [monthlySummaries]);
  const bestMonth = useMemo(
    () => monthlySummaries.reduce((best, m) => (!best || m.total > best.total ? m : best), null),
    [monthlySummaries]
  );

  const exportCsv = () => {
    if (!activeMonth) return;
    const header = ['Date', 'Inv. No.', 'Client Name', 'Amount', 'Paid', 'Pending'];
    const lines = [header.join(',')];
    for (const b of activeMonth.bills) {
      lines.push([
        fmtDate(b.date),
        `"${b.invNo}"`,
        `"${b.clientName.replace(/"/g, '""')}"`,
        b.amount.toFixed(2),
        b.paid.toFixed(2),
        b.pending.toFixed(2),
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMonth.label.replace(/[^a-z0-9]/gi, '_')}_Sales.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async () => {
    if (!activeMonth || busy) return;
    setBusy(true);
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const m = 10;
      const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text(`${activeMonth.label.toUpperCase()} SALES`, m, 14);
      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(`Date: ${fmtDate(now.toISOString().slice(0, 10))}, ${timeStr}`, pageW - m, 14, { align: 'right' });

      const boxW = (pageW - m * 2 - 4) / 3;
      const boxes = [
        ['Total Sales', `Rs. ${fmtNum(activeMonth.total)}`, [30, 41, 59]],
        ['Total Paid', `Rs. ${fmtNum(activeMonth.paid)}`, [22, 163, 74]],
        ['Total Pending', `Rs. ${fmtNum(activeMonth.pending)}`, [220, 38, 38]],
      ];
      boxes.forEach(([lbl, val, rgb], idx) => {
        const bx = m + idx * (boxW + 2);
        pdf.setDrawColor(203, 213, 225);
        pdf.setFillColor(248, 250, 252);
        pdf.rect(bx, 18, boxW, 13, 'FD');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text(lbl, bx + 2.5, 22.5);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(...rgb);
        pdf.text(val, bx + 2.5, 28);
      });
      pdf.setTextColor(15, 23, 42);

      // Columns: Date(22), Inv(32), Client(62), Amount(26), Paid(24), Pending(24) = 190mm
      const cols = [m, m + 22, m + 54, m + 116, m + 142, m + 166, pageW - m];
      const drawHeader = (yPos) => {
        pdf.setDrawColor(203, 213, 225);
        pdf.setFillColor(241, 245, 249);
        for (let c = 0; c < 6; c++) {
          pdf.rect(cols[c], yPos, cols[c + 1] - cols[c], 7.5, 'FD');
        }
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.text('Date', cols[0] + 1.5, yPos + 5);
        pdf.text('Inv. No.', cols[1] + 1.5, yPos + 5);
        pdf.text('Client Name', cols[2] + 1.5, yPos + 5);
        pdf.text('Amount', cols[4] - 1.5, yPos + 5, { align: 'right' });
        pdf.text('Paid', cols[5] - 1.5, yPos + 5, { align: 'right' });
        pdf.text('Pending', cols[6] - 1.5, yPos + 5, { align: 'right' });
        return yPos + 7.5;
      };

      let y = drawHeader(35);
      pdf.setFontSize(8);
      for (const b of activeMonth.bills) {
        if (y + 7 > pageH - 12) {
          pdf.addPage();
          y = drawHeader(12);
        }
        pdf.setDrawColor(203, 213, 225);
        for (let c = 0; c < 6; c++) {
          pdf.rect(cols[c], y, cols[c + 1] - cols[c], 7, 'D');
        }
        pdf.setFont('helvetica', 'normal');
        pdf.text(fmtDate(b.date), cols[0] + 1.5, y + 4.8);
        pdf.setFont('helvetica', 'bold');
        pdf.text(String(b.invNo), cols[1] + 1.5, y + 4.8);
        pdf.setFont('helvetica', 'normal');
        pdf.text(pdf.splitTextToSize(b.clientName, 58)[0] || '', cols[2] + 1.5, y + 4.8);
        pdf.text(fmtNum(b.amount), cols[4] - 1.5, y + 4.8, { align: 'right' });
        pdf.text(fmtNum(b.paid), cols[5] - 1.5, y + 4.8, { align: 'right' });
        pdf.text(fmtNum(b.pending), cols[6] - 1.5, y + 4.8, { align: 'right' });
        y += 7;
      }

      pdf.save(`${activeMonth.label.replace(/[^a-z0-9]/gi, '_')}_Sales.pdf`);
      toast('Monthly Sales PDF downloaded!', 'success');
    } catch (err) {
      toast(err?.message || 'Failed to generate PDF.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (activeMonth) {
    return (
      <div className="dashboard-container">
        <PageHeader
          title={activeMonth.label}
          subtitle={`${activeMonth.bills.length} invoice${activeMonth.bills.length === 1 ? '' : 's'}`}
          primary={
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={handleDownloadPdf} disabled={busy}>
                <FileText size={14} /> {busy ? 'Generating…' : 'Download PDF'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={exportCsv}>
                <Download size={14} /> Export CSV
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedYm(null)}>
                <ArrowLeft size={14} /> All Months
              </button>
            </div>
          }
        />

        <div className="stats-grid" style={{ marginBottom: '1.25rem' }}>
          <div className="stat-card">
            <div style={{ flex: 1 }}><p className="stat-label">Total Sales</p><h3 className="stat-value" style={{ fontSize: '1.15rem' }}>{formatCurrency(activeMonth.total)}</h3></div>
          </div>
          <div className="stat-card">
            <div style={{ flex: 1 }}><p className="stat-label">Total Paid</p><h3 className="stat-value" style={{ fontSize: '1.15rem', color: 'var(--success, #16a34a)' }}>{formatCurrency(activeMonth.paid)}</h3></div>
          </div>
          <div className="stat-card">
            <div style={{ flex: 1 }}><p className="stat-label" style={{ color: 'var(--danger, #dc2626)' }}>Total Pending</p><h3 className="stat-value" style={{ fontSize: '1.15rem', color: 'var(--danger, #dc2626)' }}>{formatCurrency(activeMonth.pending)}</h3></div>
          </div>
        </div>

        <div className="glass-panel p-4 mb-6" style={{ padding: '1.25rem' }}>
          <div className="table-scroll">
            <table className="data-table" style={{ borderCollapse: 'collapse', border: '1px solid var(--border)' }}>
              <thead>
                <tr>
                  <th style={{ border: '1px solid var(--border)' }}>Date</th>
                  <th style={{ border: '1px solid var(--border)' }}>Inv. No.</th>
                  <th style={{ border: '1px solid var(--border)' }}>Client Name</th>
                  <th className="col-right" style={{ border: '1px solid var(--border)' }}>Amount</th>
                  <th className="col-right" style={{ border: '1px solid var(--border)' }}>Paid</th>
                  <th className="col-right" style={{ border: '1px solid var(--border)' }}>Pending</th>
                </tr>
              </thead>
              <tbody>
                {activeMonth.bills.map((b) => (
                  <tr key={b.id}>
                    <td style={{ border: '1px solid var(--border)' }}>{fmtDate(b.date)}</td>
                    <td style={{ border: '1px solid var(--border)' }}><strong>{b.invNo}</strong></td>
                    <td style={{ border: '1px solid var(--border)' }}>{b.clientName}</td>
                    <td className="col-right" style={{ border: '1px solid var(--border)' }}><strong>{formatCurrency(b.amount)}</strong></td>
                    <td className="col-right" style={{ border: '1px solid var(--border)', color: 'var(--success, #16a34a)' }}>{formatCurrency(b.paid)}</td>
                    <td className="col-right" style={{ border: '1px solid var(--border)', color: b.pending > 0 ? 'var(--danger, #dc2626)' : 'var(--success, #16a34a)' }}>
                      <strong>{formatCurrency(b.pending)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Monthly Sales"
        subtitle="Click any month to view client-wise sales details"
        primary={
          <select className="filter-select" value={fyFilter} onChange={(e) => setFyFilter(e.target.value)}>
            <option value="all">All Years</option>
            {fyOptions.map((fy) => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
          </select>
        }
      />

      <div className="stats-grid" style={{ marginBottom: '1rem' }}>
        <div className="stat-card">
          <div className="stat-icon stat-icon-purple"><BarChart3 size={22} /></div>
          <div style={{ flex: 1 }}>
            <p className="stat-label">{fyFilter === 'all' ? 'Total Sales (All Years)' : `Total Sales (${fyOptions.find((f) => f.value === fyFilter)?.label || fyFilter})`}</p>
            <h2 className="stat-value stat-value-purple">{formatCurrency(overallTotal)}</h2>
          </div>
        </div>
        {bestMonth && (
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setSelectedYm(bestMonth.ym)}>
            <div style={{ flex: 1 }}>
              <p className="stat-label">Best Sales Month</p>
              <h2 className="stat-value" style={{ color: 'var(--success, #16a34a)' }}>{bestMonth.label}</h2>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {formatCurrency(bestMonth.total)} ({bestMonth.bills.length} invoice{bestMonth.bills.length === 1 ? '' : 's'})
              </div>
            </div>
          </div>
        )}
      </div>

      {monthlySummaries.length === 0 ? (
        <div className="glass-panel p-4 mb-6" style={{ padding: '1.25rem' }}>
          <p className="text-muted">No sales invoices found yet.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(420px, 1fr))', gap: '0.85rem' }}>
          {monthlySummaries.map((m) => (
            <div key={m.ym} className="glass-panel" style={{ padding: '1rem 1.15rem', cursor: 'pointer', border: '1px solid var(--border)' }}
              onClick={() => setSelectedYm(m.ym)}>
              <div style={{ paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                <strong style={{ fontSize: '0.98rem', display: 'block' }}>{m.label}</strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {m.bills.length} invoice{m.bills.length === 1 ? '' : 's'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem', paddingTop: '0.75rem' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>TOTAL</div>
                  <strong style={{ fontSize: '0.88rem', whiteSpace: 'nowrap' }}>{formatCurrency(m.total)}</strong>
                </div>
                <div style={{ minWidth: 0, borderLeft: '1px solid var(--border)', paddingLeft: '0.5rem' }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>PAID</div>
                  <strong style={{ fontSize: '0.88rem', color: 'var(--success, #16a34a)', whiteSpace: 'nowrap' }}>{formatCurrency(m.paid)}</strong>
                </div>
                <div style={{ minWidth: 0, borderLeft: '1px solid var(--border)', paddingLeft: '0.5rem' }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>PENDING</div>
                  <strong style={{ fontSize: '0.88rem', color: m.pending > 0 ? 'var(--danger, #dc2626)' : 'var(--success, #16a34a)', whiteSpace: 'nowrap' }}>
                    {formatCurrency(m.pending)}
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
