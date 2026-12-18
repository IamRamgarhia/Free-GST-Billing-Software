import { useState, useEffect, useMemo } from 'react';
import { BookOpen, ArrowLeft, Download } from 'lucide-react';
import { getAllBills, getAllClients, getAllReceipts, getProfile } from '../store';
import { formatCurrency, SALES_INVOICE_TYPES, isCancelledBill } from '../utils';
import PageHeader from './PageHeader';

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

  const exportCsv = () => {
    if (!activeParty) return;
    const header = ['Bill Date', 'Inv. No.', 'Bill Amount', 'Status', 'Payment Date', 'Payment Amount'];
    const lines = [header.join(',')];
    for (const row of ledgerRows) {
      lines.push([
        row.bill ? fmtDate(row.bill.date) : '',
        row.bill ? `"${row.bill.invNo}"` : '',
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

  if (activeParty) {
    return (
      <div className="dashboard-container">
        <PageHeader
          title={activeParty.name}
          subtitle="Detailed Side-by-Side Party Ledger (FIFO)"
          primary={
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button type="button" className="btn btn-secondary" onClick={exportCsv}>
                <Download size={14} /> Export CSV
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedParty(null)}>
                <ArrowLeft size={14} /> All Parties
              </button>
            </div>
          }
        />

        <div className="stats-grid" style={{ marginBottom: '1.25rem' }}>
          <div className="stat-card">
            <div style={{ flex: 1 }}><p className="stat-label">Total Invoiced (+ Old Bal)</p><h3 className="stat-value" style={{ fontSize: '1.15rem' }}>{formatCurrency(activeParty.totalBilled)}</h3></div>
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
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Inv. No.</th>
                  <th className="col-right">Amount</th>
                  <th>Payment Date</th>
                  <th className="col-right">Payment</th>
                </tr>
              </thead>
              <tbody>
                {ledgerRows.map((r, idx) => (
                  <tr key={idx}>
                    <td style={r.bill?.covered ? { background: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)' } : undefined}>
                      {r.bill ? (r.bill.isOpening ? '-' : fmtDate(r.bill.date)) : ''}
                    </td>
                    <td style={r.bill?.covered ? { background: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)' } : undefined}>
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
                    <td className="col-right" style={r.bill?.covered ? { background: 'var(--success-light, #dcfce7)', color: 'var(--success, #166534)' } : undefined}>
                      {r.bill ? formatCurrency(r.bill.amount) : ''}
                    </td>
                    <td>{r.pay ? fmtDate(r.pay.date) : ''}</td>
                    <td className="col-right">{r.pay ? formatCurrency(r.pay.amount) : ''}</td>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filteredParties.map((p) => (
            <div key={p.name} className="glass-panel" style={{ padding: '1rem 1.25rem', cursor: 'pointer' }}
              onClick={() => setSelectedParty(p.name)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="stat-icon stat-icon-purple" style={{ width: 40, height: 40, fontSize: '1rem', fontWeight: 700 }}>
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <strong style={{ fontSize: '1rem' }}>{p.name}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {p.bills.length} invoice{p.bills.length === 1 ? '' : 's'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TOTAL</div>
                    <strong>{formatCurrency(p.totalBilled)}</strong>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>PAID</div>
                    <strong style={{ color: 'var(--success, #16a34a)' }}>{formatCurrency(p.paid)}</strong>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>BALANCE</div>
                    <strong style={{ color: p.balance > 0 ? 'var(--danger, #dc2626)' : 'var(--success, #16a34a)' }}>
                      {formatCurrency(p.balance)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
