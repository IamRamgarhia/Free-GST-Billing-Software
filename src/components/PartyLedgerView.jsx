import { useState, useEffect, useMemo, useRef } from 'react';
import { BookOpen, ArrowLeft, Download, Camera, FileText } from 'lucide-react';
import { getAllBills, getAllClients, getAllReceipts, getProfile } from '../store';
import { formatCurrency, SALES_INVOICE_TYPES, isCancelledBill } from '../utils';
import PageHeader from './PageHeader';
import { toast } from './Toast';

function fmtDate(d) {
  if (!d) return '-';
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])}/${Number(m[2])}/${m[1]}` : d;
}

function daysOld(d) {
  if (!d) return null;
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - dt.getTime()) / 86400000));
}

export default function PartyLedgerView() {
  const [bills, setBills] = useState([]);
  const [clients, setClients] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [profile, setProfile] = useState(null);
  const [selectedParty, setSelectedParty] = useState(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(null);
  const ledgerRef = useRef(null);

  useEffect(() => {
    Promise.all([
      getAllBills().catch(() => []),
      getAllClients().catch(() => []),
      getAllReceipts().catch(() => []),
      getProfile().catch(() => ({})),
    ]).then(([b, c, r, p]) => {
      setBills(Array.isArray(b) ? b : []);
      setClients(Array.isArray(c) ? c : []);
      setReceipts(Array.isArray(r) ? r : []);
      setProfile(p || {});
    });
  }, []);

  const partySummaries = useMemo(() => {
    const map = new Map();
    const ensure = (name) => {
      const key = name.trim();
      if (!map.has(key)) map.set(key, { name: key, opening: 0, invoiced: 0, paid: 0, bills: [], payments: [] });
      return map.get(key);
    };

    for (const c of clients) {
      if (!c?.name) continue;
      const row = ensure(c.name);
      const ob = Number(c.openingBalance ?? c.opening ?? 0) || 0;
      row.opening += ob;
    }

    const linkedBillIds = new Set();
    for (const r of receipts) {
      if (!r) continue;
      if (profile?.id && r.profileId && r.profileId !== profile.id) continue;
      const name = (r.clientName || r.partyName || r.client?.name || '').trim();
      if (!name) continue;
      const row = ensure(name);
      const amt = Number(r.amount ?? 0) || 0;
      if (amt > 0) {
        row.paid += amt;
        if (r.billId) linkedBillIds.add(String(r.billId));
        if (r.invoiceId) linkedBillIds.add(String(r.invoiceId));
        if (r.invoiceNumber) linkedBillIds.add(String(r.invoiceNumber));
        if (r.billNo) linkedBillIds.add(String(r.billNo));
        if (r.againstInvoice) linkedBillIds.add(String(r.againstInvoice));
        row.payments.push({
          date: r.date || '',
          amount: amt,
          ref: r.receiptNumber || r.mode || '',
        });
      }
    }

    for (const b of bills) {
      if (!b || isCancelledBill(b)) continue;
      const bd = b.data || b;
      if (profile?.id && b.profileId && b.profileId !== profile.id) continue;
      if (!SALES_INVOICE_TYPES.includes(bd.invoiceType || b.invoiceType || 'tax-invoice')) continue;
      const name = (bd.client?.name || b.client?.name || bd.clientName || b.clientName || '').trim();
      if (!name) continue;
      const row = ensure(name);
      const amt = Number(bd.totals?.grandTotal ?? bd.totals?.total ?? b.totals?.grandTotal ?? b.totals?.total ?? bd.grandTotal ?? b.grandTotal ?? bd.total ?? b.total ?? 0) || 0;
      const paidNow = Number(bd.paidAmount ?? b.paidAmount ?? bd.paid ?? b.paid ?? 0) || 0;
      row.invoiced += amt;
      row.bills.push({
        id: b.id,
        date: b.invoiceDate || bd.invoiceDate || bd.date || b.date || '',
        invNo: bd.invoiceNumber || b.invoiceNumber || '-',
        amount: amt,
        items: Array.isArray(bd.items || b.items) ? (bd.items || b.items) : [],
      });
      const invNo = String(bd.invoiceNumber || b.invoiceNumber || '');
      if (paidNow > 0 && !linkedBillIds.has(String(b.id)) && (!invNo || !linkedBillIds.has(invNo))) {
        row.paid += paidNow;
        row.payments.push({
          date: b.date || '',
          amount: paidNow,
          ref: b.invoiceNumber || '',
        });
      }
    }

    return [...map.values()]
      .map((p) => {
        const totalBilled = p.opening + p.invoiced;
        const balance = Math.max(0, totalBilled - p.paid);
        p.bills.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
        p.payments.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
        return { ...p, totalBilled, balance };
      })
      .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  }, [bills, clients, receipts, profile]);

  const totalOutstanding = useMemo(
    () => partySummaries.reduce((s, p) => s + p.balance, 0),
    [partySummaries],
  );

  const activeParty = useMemo(
    () => partySummaries.find((p) => p.name === selectedParty) || null,
    [partySummaries, selectedParty],
  );

  const ledgerRows = useMemo(() => {
    if (!activeParty) return [];
    const left = [];
    if (activeParty.opening > 0) {
      left.push({ date: '', invNo: 'OLD BALANCE', amount: activeParty.opening, isOpening: true });
    }
    for (const b of activeParty.bills) left.push(b);

    let pool = activeParty.paid;
    const leftWithStatus = left.map((item) => {
      const covered = pool >= item.amount - 0.01;
      if (covered) pool -= item.amount;
      else pool = 0;
      return { ...item, covered, days: covered || item.isOpening ? null : daysOld(item.date) };
    });

    const maxLen = Math.max(leftWithStatus.length, activeParty.payments.length);
    const combined = [];
    for (let i = 0; i < maxLen; i++) {
      combined.push({
        bill: leftWithStatus[i] || null,
        pay: activeParty.payments[i] || null,
      });
    }
    return combined;
  }, [activeParty]);

  const formatItemsText = (items) => (items || []).map((it) => {
    const name = it.name || it.description || 'Item';
    const qtyPart = it.unit !== 'NA' && it.quantity
      ? ` (${it.quantity}${it.unit ? ` ${it.unit}` : ''} x ${(Number(it.rate) || 0).toFixed(2)})`
      : '';
    return `${name}${qtyPart}`;
  }).join('; ');

  const exportCsv = () => {
    if (!activeParty) return;
    const header = ['Bill Date', 'Inv. No.', 'Items', 'Bill Amount', 'Status', 'Payment Date', 'Payment Amount'];
    const lines = [header.join(',')];
    for (const row of ledgerRows) {
      const itemsStr = row.bill ? formatItemsText(row.bill.items).replace(/"/g, '""') : '';
      lines.push([
        row.bill ? fmtDate(row.bill.date) : '',
        row.bill ? `"${row.bill.invNo}"` : '',
        row.bill ? `"${itemsStr}"` : '',
        row.bill ? row.bill.amount : '',
        row.bill ? (row.bill.covered ? 'Covered' : 'Unpaid') : '',
        row.pay ? fmtDate(row.pay.date) : '',
        row.pay ? row.pay.amount : '',
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeParty.name.replace(/[^a-z0-9]/gi, '_')}-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    if (!activeParty || !payForm.amount || Number(payForm.amount) <= 0) {
      toast('Enter a valid payment amount.', 'error');
      return;
    }
    setSavingPay(true);
    try {
      const receiptNumber = await reserveReceiptNo().catch(() => `REC-${Date.now()}`);
      await saveReceipt({
        id: `rec_${Date.now()}`,
        receiptNumber,
        clientName: activeParty.name,
        amount: Number(payForm.amount),
        date: payForm.date || new Date().toISOString().slice(0, 10),
        mode: payForm.mode || 'Cash',
        notes: payForm.note.trim(),
        profileId: profile?.id,
      });
      setPayForm({ amount: '', date: new Date().toISOString().slice(0, 10), mode: 'Cash', note: '' });
      toast(`Payment recorded for ${activeParty.name}`);
      loadData();
    } catch (err) {
      toast(err?.message || 'Failed to save payment.', 'error');
    } finally {
      setSavingPay(false);
    }
  };

  const filteredParties = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return partySummaries;
    return partySummaries.filter((p) => p.name.toLowerCase().includes(q));
  }, [partySummaries, search]);

  const captureLedgerCanvas = async () => {
    if (!ledgerRef.current) return null;
    const { default: html2canvas } = await import('html2canvas');
    const bg = getComputedStyle(document.body).backgroundColor || '#ffffff';
    return html2canvas(ledgerRef.current, {
      scale: 2,
      useCORS: true,
      backgroundColor: bg,
      logging: false,
    });
  };

  const handleScreenshot = async () => {
    if (!activeParty || busy) return;
    setBusy('img');
    try {
      const canvas = await captureLedgerCanvas();
      if (!canvas) return;
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Could not create image');
      let copied = false;
      try {
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          copied = true;
        }
      } catch { /* clipboard may be blocked; still download */ }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeParty.name.replace(/[^a-z0-9]/gi, '_')}_Ledger.png`;
      a.click();
      URL.revokeObjectURL(url);
      toast(copied ? 'Screenshot copied to clipboard & downloaded!' : 'Screenshot downloaded!', 'success');
    } catch (err) {
      toast(err?.message || 'Failed to capture screenshot.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeParty || busy) return;
    setBusy('pdf');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const m = 10;
      const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      // Header
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text(`${activeParty.name} LEDGER`, m, 14);
      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(`Date: ${fmtDate(now.toISOString().slice(0, 10))}, ${timeStr}`, pageW - m, 14, { align: 'right' });

      // 3 Summary boxes (matching the app)
      const boxW = (pageW - m * 2 - 4) / 3;
      const boxes = [
        ['Total Balance', `Rs. ${fmtNum(activeParty.totalBilled)}`, [30, 41, 59]],
        ['Total Payments Received', `Rs. ${fmtNum(activeParty.paid)}`, [22, 163, 74]],
        ['Total Outstanding Balance', `Rs. ${fmtNum(activeParty.balance)}`, [220, 38, 38]],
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

      // Table columns: Date(20), Inv & Items(86), Amount(28), Pay Date(22), Payment(28) = 184mm
      const cols = [m, m + 20, m + 106, m + 134, m + 156, pageW - m];
      const drawGridRow = (yPos, h, fillCols = []) => {
        pdf.setDrawColor(203, 213, 225);
        for (let c = 0; c < 5; c++) {
          const x = cols[c];
          const w = cols[c + 1] - x;
          if (fillCols[c]) {
            pdf.setFillColor(...fillCols[c]);
            pdf.rect(x, yPos, w, h, 'FD');
          } else {
            pdf.rect(x, yPos, w, h, 'D');
          }
        }
      };
      const drawTableHeader = (yPos) => {
        drawGridRow(yPos, 7.5, [[241, 245, 249], [241, 245, 249], [241, 245, 249], [241, 245, 249], [241, 245, 249]]);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.5);
        pdf.setTextColor(15, 23, 42);
        pdf.text('Date', cols[0] + 1.5, yPos + 5);
        pdf.text('Inv. No. & Items', cols[1] + 1.5, yPos + 5);
        pdf.text('Amount', cols[3] - 1.5, yPos + 5, { align: 'right' });
        pdf.text('Pay Date', cols[3] + 1.5, yPos + 5);
        pdf.text('Payment', cols[5] - 1.5, yPos + 5, { align: 'right' });
        return yPos + 7.5;
      };

      let y = drawTableHeader(35);
      pdf.setFontSize(8);

      for (const r of ledgerRows) {
        const invTitle = r.bill ? `${r.bill.invNo}` : '';
        const itemLines = r.bill?.items?.length
          ? pdf.splitTextToSize(
            r.bill.items.map((it) => {
              const nm = it.name || it.description || 'Item';
              const qp = it.unit !== 'NA' && it.quantity ? ` (${it.quantity}${it.unit ? ` ${it.unit}` : ''} x ${fmtNum(it.rate)})` : '';
              return `- ${nm}${qp}`;
            }).join('\n'),
            82
          )
          : [];
        const lineCount = (invTitle ? 1 : 0) + itemLines.length;
        const rowH = Math.max(6.5, lineCount * 3.8 + 2.5);

        if (y + rowH > pageH - 12) {
          pdf.addPage();
          y = drawTableHeader(12);
        }

        const green = r.bill?.covered ? [220, 252, 231] : null;
        drawGridRow(y, rowH, [green, green, green, null, null]);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(15, 23, 42);
        if (r.bill) {
          if (r.bill.covered) pdf.setTextColor(22, 101, 52);
          pdf.text(r.bill.isOpening ? '-' : fmtDate(r.bill.date), cols[0] + 1.5, y + 4.5);
          pdf.setFont('helvetica', 'bold');
          pdf.text(invTitle, cols[1] + 1.5, y + 4.5);
          pdf.setFont('helvetica', 'normal');
          if (itemLines.length) {
            pdf.text(itemLines, cols[1] + 1.5, y + 8.3);
          }
          pdf.text(fmtNum(r.bill.amount), cols[3] - 1.5, y + 4.5, { align: 'right' });
        }
        pdf.setTextColor(15, 23, 42);
        if (r.pay) {
          pdf.text(fmtDate(r.pay.date), cols[3] + 1.5, y + 4.5);
          pdf.text(fmtNum(r.pay.amount), cols[5] - 1.5, y + 4.5, { align: 'right' });
        }
        y += rowH;
      }

      pdf.save(`${activeParty.name.replace(/[^a-z0-9]/gi, '_')}_Ledger.pdf`);
      toast('Ledger PDF downloaded!', 'success');
    } catch (err) {
      toast(err?.message || 'Failed to generate PDF.', 'error');
    } finally {
      setBusy(null);
    }
  };

  if (activeParty) {
    return (
      <div className="dashboard-container">
        <PageHeader
          title={activeParty.name}
          subtitle="Detailed Side-by-Side Party Ledger (FIFO)"
          primary={
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={handleScreenshot} disabled={!!busy}>
                <Camera size={14} /> {busy === 'img' ? 'Capturing…' : 'Screenshot'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleDownloadPdf} disabled={!!busy}>
                <FileText size={14} /> {busy === 'pdf' ? 'Generating…' : 'Download PDF'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={exportCsv}>
                <Download size={14} /> Export CSV
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedParty(null)}>
                <ArrowLeft size={14} /> All Parties
              </button>
            </div>
          }
        />

        <div ref={ledgerRef} style={{ padding: '0.25rem' }}>
          <div style={{ marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ fontSize: '1.05rem' }}>{activeParty.name} LEDGER</strong>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{fmtDate(new Date().toISOString().slice(0, 10))}</span>
          </div>

          <div className="stats-grid" style={{ marginBottom: '1.25rem' }}>
            <div className="stat-card">
              <div style={{ flex: 1 }}><p className="stat-label">Total Balance</p><h3 className="stat-value" style={{ fontSize: '1.15rem' }}>{formatCurrency(activeParty.totalBilled)}</h3></div>
            </div>
            <div className="stat-card">
              <div style={{ flex: 1 }}><p className="stat-label">Total Payments Received</p><h3 className="stat-value" style={{ fontSize: '1.15rem', color: 'var(--success, #16a34a)' }}>{formatCurrency(activeParty.paid)}</h3></div>
            </div>
            <div className="stat-card">
              <div style={{ flex: 1 }}><p className="stat-label">Total Outstanding Balance</p><h3 className="stat-value" style={{ fontSize: '1.15rem', color: 'var(--danger, #dc2626)' }}>{formatCurrency(activeParty.balance)}</h3></div>
            </div>
          </div>

          <div className="glass-panel p-4 mb-6" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
            <div className="table-scroll">
              <table className="data-table" style={{ borderCollapse: 'collapse', border: '1px solid var(--border)' }}>
                <thead>
                  <tr>
                    <th style={{ border: '1px solid var(--border)' }}>Date</th>
                    <th style={{ border: '1px solid var(--border)' }}>Inv. No.</th>
                    <th className="col-right" style={{ border: '1px solid var(--border)' }}>Amount</th>
                    <th style={{ border: '1px solid var(--border)' }}>Payment Date</th>
                    <th className="col-right" style={{ border: '1px solid var(--border)' }}>Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerRows.map((r, idx) => (
                    <tr key={idx}>
                      <td style={{ border: '1px solid var(--border)', ...(r.bill?.covered ? { background: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)' } : {}) }}>
                        {r.bill ? (r.bill.isOpening ? '-' : fmtDate(r.bill.date)) : ''}
                      </td>
                      <td style={{ border: '1px solid var(--border)', ...(r.bill?.covered ? { background: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)' } : {}) }}>
                        {r.bill ? (
                          <>
                            <strong>{r.bill.invNo}</strong>
                            {r.bill.items?.length > 0 && (
                              <div style={{ marginTop: 4, fontSize: '0.74rem', opacity: 0.85, lineHeight: 1.4 }}>
                                {r.bill.items.map((it, i) => (
                                  <div key={i}>
                                    • {it.name || it.description || 'Item'}
                                    {it.unit !== 'NA' && it.quantity ? ` (${it.quantity}${it.unit ? ` ${it.unit}` : ''} × ${formatCurrency(Number(it.rate) || 0)})` : ''}
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        ) : ''}
                      </td>
                      <td className="col-right" style={{ border: '1px solid var(--border)', ...(r.bill?.covered ? { background: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)' } : {}) }}>
                        {r.bill ? formatCurrency(r.bill.amount) : ''}
                      </td>
                      <td style={{ border: '1px solid var(--border)' }}>{r.pay ? fmtDate(r.pay.date) : ''}</td>
                      <td className="col-right" style={{ border: '1px solid var(--border)' }}>{r.pay ? formatCurrency(r.pay.amount) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Party Ledger"
        subtitle="Click any party to view their detailed side-by-side ledger"
      />

      <div className="stats-grid" style={{ marginBottom: '1rem' }}>
        <div className="stat-card">
          <div className="stat-icon stat-icon-purple"><BookOpen size={22} /></div>
          <div style={{ flex: 1 }}>
            <p className="stat-label">Total Party Balance</p>
            <h2 className="stat-value stat-value-purple">{formatCurrency(totalOutstanding)}</h2>
          </div>
        </div>
      </div>

      <div className="glass-panel p-4 mb-6" style={{ padding: '0.85rem 1.25rem', marginBottom: '1rem' }}>
        <input
          type="text"
          className="form-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search parties..."
          style={{ maxWidth: 320 }}
        />
      </div>

      {filteredParties.length === 0 ? (
        <div className="glass-panel p-4 mb-6" style={{ padding: '1.25rem' }}>
          <p className="text-muted">No party balances found yet.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '0.85rem' }}>
          {filteredParties.map((p) => (
            <div key={p.name} className="glass-panel" style={{ padding: '1rem 1.15rem', cursor: 'pointer', border: '1px solid var(--border)' }}
              onClick={() => setSelectedParty(p.name)}>
              <div style={{ paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                <strong style={{ fontSize: '0.98rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {p.bills.length} invoice{p.bills.length === 1 ? '' : 's'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', paddingTop: '0.75rem' }}>
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>TOTAL</div>
                  <strong style={{ fontSize: '0.88rem' }}>{formatCurrency(p.totalBilled)}</strong>
                </div>
                <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: '0.5rem' }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>PAID</div>
                  <strong style={{ fontSize: '0.88rem', color: 'var(--success, #16a34a)' }}>{formatCurrency(p.paid)}</strong>
                </div>
                <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: '0.5rem' }}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>BALANCE</div>
                  <strong style={{ fontSize: '0.88rem', color: p.balance > 0 ? 'var(--danger, #dc2626)' : 'var(--success, #16a34a)' }}>
                    {formatCurrency(p.balance)}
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
