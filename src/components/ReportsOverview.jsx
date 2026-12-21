import { useState, useEffect, useMemo } from 'react';
import { Printer, LayoutDashboard } from 'lucide-react';
import { getAllReceipts, getAllDebitNotes, getStockAlertSettings } from '../store';
import { formatCurrency, toLocalIsoDate } from '../utils';
import { showInvoicesList } from '../utils/listPrefs';
import * as ov from '../utils/overview';
import HelpButton from './HelpButton';

/*
 * v1.10.88 - Reports -> Overview: the business on one page. Every figure is
 * worked out in utils/overview.js (pure, tested in scripts/overview-test.mjs)
 * from the rules the other reports use; this file only draws it. Charts are
 * plain HTML/CSS bars and one inline SVG line (no chart library), in the
 * app's colour variables so dark mode follows.
 */

const PERIODS = [['month', 'This month'], ['quarter', 'This quarter'], ['fy', 'Financial year'], ['custom', 'Custom']];
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longMonth = (ym) => `${MONTH_LONG[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const monthDates = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return { from: `${ym}-01`, to: `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}` };
};
const pct = (v, max) => (max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0);
const DONUT = { upi: 'var(--primary)', bank: 'var(--purple)', cash: 'var(--success)', card: 'var(--ov-amber)', cheque: 'var(--ov-cyan)', other: 'var(--text-muted)' };

// ▲ 12% / ▼ 5% against last year. Green when the change is good news.
function Change({ now, before, upIsGood = true }) {
  const c = ov.changePct(now, before);
  if (c === null) return <span className="ov-change">Nothing last year</span>;
  const good = c === 0 ? null : (c > 0) === upIsGood;
  return (
    <span className={`ov-change ${good === null ? '' : good ? 'ov-good' : 'ov-bad'}`}>
      {c > 0 ? '▲' : c < 0 ? '▼' : ''} {Math.abs(c)}% vs last year
    </span>
  );
}

function Card({ label, value, note, change, onClick, tone }) {
  return (
    <button type="button" className="stat-card ov-card" onClick={onClick} title={`Open the list behind ${label}`}>
      <span className="ov-card-body">
        <span className="stat-label">{label}</span>
        <span className={`stat-value ${tone || ''}`}>{value}</span>
        {note && <span className="ov-note">{note}</span>}
        {change}
      </span>
    </button>
  );
}

function Panel({ title, help, wide, children }) {
  return (
    <section className={`glass-panel ov-panel ${wide ? 'ov-wide' : ''}`}>
      <h3 className="ov-title">{title}{help && <HelpButton title={title} doc={`reports#${help}`} size={14} />}</h3>
      {children}
    </section>
  );
}

// Horizontal bars, one row per item; a row is a button when onPick is given.
function HBars({ items, label, onPick, color = 'var(--primary)' }) {
  if (!items.length) return <p className="text-muted ov-empty">Nothing in this period.</p>;
  const max = Math.max(...items.map((x) => x.value));
  return (
    <ul className="ov-hbars" aria-label={label}>
      {items.map((x) => {
        const inner = (
          <>
            <span className="ov-hbar-label">{x.label}{x.sub && <span className="ov-hbar-sub">{x.sub}</span>}</span>
            <span className="ov-hbar-track" aria-hidden="true"><span className="ov-hbar-fill" style={{ width: `${pct(x.value, max)}%`, background: color }} /></span>
            <span className="ov-hbar-value">{x.display}</span>
          </>
        );
        return (
          <li key={x.key || x.label}>
            {onPick
              ? <button type="button" className="ov-hbar" onClick={() => onPick(x)} aria-label={`${x.label}: ${x.display}${x.sub ? `, ${x.sub}` : ''}. ${x.hint || 'Open the list'}`}>{inner}</button>
              : <div className="ov-hbar" aria-label={`${x.label}: ${x.display}${x.sub ? `, ${x.sub}` : ''}`}>{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}

// Two bars per month (a, b) with a line under each; every month is a button.
function MonthColumns({ rows, a, b, under, label, onPick, money }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r[a.key], r[b.key]]));
  return (
    <>
      <div className="ov-legend" aria-hidden="true">
        <span><i style={{ background: a.color }} />{a.label}</span>
        <span><i style={{ background: b.color }} />{b.label}</span>
      </div>
      <div className="ov-scroll">
        <div className="ov-cols" role="group" aria-label={label} style={{ minWidth: rows.length * 64 }}>
          {rows.map((r) => (
            <button key={r.month} type="button" className="ov-col" onClick={() => onPick(r.month)}
              aria-label={`${longMonth(r.month)}: ${a.label} ${money(r[a.key])}, ${b.label} ${money(r[b.key])}, ${under.label} ${money(r[under.key])}. Show this month's invoices`}>
              <span className="ov-col-bars" aria-hidden="true">
                <span className="ov-bar" style={{ height: `${pct(r[a.key], max)}%`, background: a.color }} />
                <span className="ov-bar" style={{ height: `${pct(r[b.key], max)}%`, background: b.color }} />
              </span>
              <span className="ov-col-label">{ov.monthLabel(r.month)}</span>
              <span className={`ov-col-net ${r[under.key] < 0 ? 'ov-bad' : ''}`}>{under.label} {ov.shortMoney(r[under.key], money.sym)}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// This period's sales against the same months last year (inline SVG lines).
function SalesTrend({ now, before, onPick, money }) {
  const n = now.length;
  const max = Math.max(1, ...now.map((x) => x.sales), ...before.map((x) => x.sales));
  const W = n * 60, H = 140;
  const pts = (list) => list.map((x, i) => `${(i + 0.5) * 60},${H - 6 - (Math.max(0, x.sales) / max) * (H - 16)}`).join(' ');
  const total = (list) => list.reduce((s, x) => s + x.sales, 0);
  const summary = `Sales this period ${money(total(now))}, same months last year ${money(total(before))}. `
    + now.map((x, i) => `${ov.monthLabel(x.month)} ${money(x.sales)} (last year ${money(before[i]?.sales || 0)})`).join('; ');
  return (
    <>
      <div className="ov-legend" aria-hidden="true">
        <span><i style={{ background: 'var(--primary)' }} />This period {money(total(now))}</span>
        <span><i style={{ background: 'var(--text-muted)' }} />Last year {money(total(before))}</span>
      </div>
      <div className="ov-scroll">
        <div style={{ minWidth: n * 56 }}>
          <svg className="ov-line" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={summary}>
            <line x1="0" y1={H - 6} x2={W} y2={H - 6} stroke="var(--border-color)" vectorEffect="non-scaling-stroke" />
            <polyline points={pts(before)} fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
            <polyline points={pts(now)} fill="none" stroke="var(--primary)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="ov-xlabels">
            {now.map((x) => (
              <button key={x.month} type="button" className="ov-xlabel" onClick={() => onPick(x.month)}
                aria-label={`${longMonth(x.month)}: ${money(x.sales)}. Show this month's invoices`}>
                {ov.monthLabel(x.month)}<span>{ov.shortMoney(x.sales, money.sym)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export default function ReportsOverview({ bills, expenses, purchases, products, profile, onOpenView, onOpenTab }) {
  const today = toLocalIsoDate(new Date());
  const [kind, setKind] = useState('fy');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [compare, setCompare] = useState(false);
  const [receipts, setReceipts] = useState([]);
  const [debitNotes, setDebitNotes] = useState([]);
  const [stockAlert, setStockAlert] = useState({ enabled: true, threshold: 5 });

  useEffect(() => {
    getAllReceipts().then((r) => setReceipts(Array.isArray(r) ? r : [])).catch(() => setReceipts([]));
    getAllDebitNotes().then((d) => setDebitNotes(Array.isArray(d) ? d : [])).catch(() => setDebitNotes([]));
    getStockAlertSettings().then(setStockAlert).catch(() => {});
  }, []);

  const range = ov.periodFor(kind, today, custom);
  const prev = ov.lastYear(range);
  const prep = useMemo(() => ov.prepare({ bills, purchases, expenses, receipts, products, debitNotes, profile }),
    [bills, purchases, expenses, receipts, products, debitNotes, profile]);
  const data = useMemo(() => {
    const months = ov.monthsOf(range);
    const h = ov.headline(prep, range, today);
    return {
      h,
      ly: ov.headline(prep, prev, today),
      // The GST card's month a year earlier.
      lyGst: ov.gstForRange(prep, ov.lastYear(monthDates(h.gstMonth))).payable,
      owed: ov.owedByAge(prep, new Date()),
      suppliers: ov.owedToSuppliers(prep),
      pay: ov.daysToPay(prep, range),
      cash: ov.cashByMonth(prep, months),
      trendNow: ov.salesByMonth(prep, months),
      trendBefore: ov.salesByMonth(prep, ov.monthsOf(prev)),
      gst: ov.gstByMonth(prep, months),
      clients: ov.topClients(prep, range),
      top: ov.topProducts(prep, range),
      idle: ov.notSelling(prep, today),
      low: stockAlert.enabled ? ov.lowStock(prep, stockAlert.threshold) : [],
      modes: ov.paymentModes(prep, range),
      cats: ov.expensesByCategory(prep, range),
      days: ov.weekdayShares(prep, range),
      states: ov.salesByState(prep, range),
      suppliersBy: ov.purchasesBySupplier(prep, range),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prep, range.from, range.to, today, stockAlert]);

  const sym = formatCurrency(0, prep.base).replace(/[\d.,\s]/g, '') || '₹';
  const money = Object.assign((n) => formatCurrency(n, prep.base), { sym });
  const open = (view) => () => onOpenView?.(view);
  const showMonth = (ym) => { showInvoicesList(monthDates(ym)); onOpenView?.('dashboard'); };

  if (!prep.sales.length) {
    return (
      <div id="reports-overview" className="glass-panel">
        <div className="empty-state">
          <LayoutDashboard size={48} />
          <p>Make your first invoice to see your business here.</p>
          <button type="button" className="btn btn-primary" onClick={open('new')} title="Make your first invoice">New invoice</button>
        </div>
      </div>
    );
  }

  const { h, ly, owed } = data;
  const cmp = (now, before, upIsGood) => (compare ? <Change now={now} before={before} upIsGood={upIsGood} /> : null);
  const donutStops = data.modes.reduce((acc, m) => {
    const end = acc.at + m.share;
    return { at: end, stops: [...acc.stops, `${DONUT[m.id]} ${acc.at}% ${end}%`] };
  }, { at: 0, stops: [] }).stops.join(', ');
  const periodWords = `${range.from.split('-').reverse().join('-')} to ${range.to.split('-').reverse().join('-')}`;

  return (
    <div id="reports-overview">
      <div className="glass-panel ov-toolbar">
        <div className="seg" role="group" aria-label="Period">
          {PERIODS.map(([id, label]) => (
            <button key={id} type="button" className="btn btn-secondary" aria-pressed={kind === id} title={`Show the figures for ${label.toLowerCase()}`}
              onClick={() => { if (id === 'custom' && !custom.from) setCustom(range); setKind(id); }}>{label}</button>
          ))}
        </div>
        {kind === 'custom' && (
          <span className="ov-dates">
            <input type="date" className="form-input" aria-label="From" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
            <input type="date" className="form-input" aria-label="To" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          </span>
        )}
        <label className="ov-switch">
          <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
          Compare with last year (same months)
        </label>
        <span className="ov-period">{periodWords}</span>
        <button type="button" className="btn btn-secondary ov-print" onClick={() => window.print()} title="Print this page, or save it as a PDF"><Printer size={16} /> Print / PDF</button>
        <HelpButton title="Overview" doc="reports#overview" size={16} />
      </div>
      {prep.noRate > 0 && (
        <p className="ov-warn">⚠ {prep.noRate} invoice{prep.noRate !== 1 ? 's are' : ' is'} in another currency with no exchange rate, so left out. Open {prep.noRate !== 1 ? 'them' : 'it'} and add the rate next to the currency.</p>
      )}

      <div className="stats-grid ov-cards">
        <Card label="Sales (before tax)" value={money(h.sales)} change={cmp(h.sales, ly.sales)} onClick={() => { showInvoicesList(range); onOpenView?.('dashboard'); }} />
        <Card label="Received" value={money(h.received)} change={cmp(h.received, ly.received)} onClick={open('receipts')} />
        <Card label="Purchases (before GST)" value={money(h.purchases)} change={cmp(h.purchases, ly.purchases, false)} onClick={open('purchases')} />
        <Card label="Expenses (before GST)" value={money(h.expenses)} change={cmp(h.expenses, ly.expenses, false)} onClick={open('expenses')} />
        <Card label={h.profit >= 0 ? 'Profit' : 'Loss'} value={money(h.profit)} tone={h.profit >= 0 ? 'stat-value-green' : 'ov-bad'}
          note="Sales less cost of goods sold and expenses" change={cmp(h.profit, ly.profit)} onClick={() => onOpenTab('pl')} />
        <Card label="GST to pay" value={money(h.gst)} note={`For ${longMonth(h.gstMonth)}, after input credit`}
          change={cmp(h.gst, data.lyGst, false)} onClick={open('filing')} />
        <Card label="To receive" value={money(owed.total)} note={`${owed.count} invoice${owed.count !== 1 ? 's' : ''}, ${owed.overdue} overdue (today)`} onClick={() => onOpenTab('aging')} />
        <Card label="To pay suppliers" value={money(data.suppliers.amount)} note={`${data.suppliers.count} bill${data.suppliers.count !== 1 ? 's' : ''} (today)`} onClick={open('purchases')} />
      </div>

      <div className="ov-grid">
        <Panel title="Money in vs money out" help="overview-money" wide>
          <MonthColumns rows={data.cash} money={money} onPick={showMonth} label="Money received and paid out by month"
            a={{ key: 'received', label: 'Received', color: 'var(--success)' }}
            b={{ key: 'paidOut', label: 'Paid out', color: 'var(--danger)' }}
            under={{ key: 'left', label: 'left' }} />
        </Panel>

        <Panel title="Sales trend" help="overview-trend" wide>
          <SalesTrend now={data.trendNow} before={data.trendBefore} onPick={showMonth} money={money} />
        </Panel>

        <Panel title="What clients owe, by age" help="overview-owed">
          <HBars label="Money owed by age" color="var(--ov-amber)" onPick={() => onOpenTab('aging')}
            items={owed.buckets.map((x) => ({ key: x.id, label: x.label, value: x.amount, display: money(x.amount), sub: `${x.count} invoice${x.count !== 1 ? 's' : ''}`, hint: 'Open Outstanding & Aging' }))} />
          <ul className="ov-facts">
            {owed.overdue > 0 && (
              <li><button type="button" className="ov-link" title="Open the overdue invoices on the Dashboard" onClick={() => { showInvoicesList({ status: 'overdue' }); onOpenView?.('dashboard'); }}>
                {owed.overdue} invoice{owed.overdue !== 1 ? 's' : ''} overdue: show them</button></li>
            )}
            {data.pay.days !== null && <li>Clients pay in <b>{data.pay.days} days</b> on average ({data.pay.count} paid invoice{data.pay.count !== 1 ? 's' : ''})</li>}
            {owed.mostOwed && <li>Most owed: <b>{owed.mostOwed.name}</b> {money(owed.mostOwed.amount)}</li>}
          </ul>
        </Panel>

        <Panel title="Top 10 clients by sales" help="overview-clients">
          <HBars label="Top clients by sales before tax"
            items={data.clients.map((c) => ({ label: c.name, value: c.amount, display: money(c.amount), sub: `${c.count} invoice${c.count !== 1 ? 's' : ''}` }))} />
        </Panel>

        <Panel title="Top products" help="overview-products">
          <HBars label="Top 5 products by sales before tax" color="var(--purple)" onPick={() => onOpenTab('products')}
            items={data.top.map((p) => ({ label: p.name, value: p.sales, display: money(p.sales), hint: 'Open Product Performance',
              sub: p.profit === null ? 'profit unknown: no purchase price' : `profit ${money(p.profit)}, margin ${p.margin}%` }))} />
          <h4 className="ov-subtitle">Not selling (in stock, no sale in 90 days)</h4>
          {data.idle.length ? (
            <ul className="ov-list">
              {data.idle.map((p) => (
                <li key={p.name}><button type="button" className="ov-row" onClick={() => onOpenTab('stock')} aria-label={`${p.name}: ${p.days === null ? 'never sold' : `${p.days} days since the last sale`}, ${p.stock} in stock. Open Stock`}>
                  <span>{p.name}</span><span className="text-muted">{p.days === null ? 'never sold' : `${p.days} days`}</span><span>{p.stock} in stock</span>
                </button></li>
              ))}
            </ul>
          ) : <p className="text-muted ov-empty">Everything in stock sold in the last 90 days.</p>}
          {stockAlert.enabled && (
            <>
              <h4 className="ov-subtitle">Low stock ({stockAlert.threshold} or less)</h4>
              {data.low.length ? (
                <ul className="ov-list">
                  {data.low.map((p) => (
                    <li key={p.name}><button type="button" className="ov-row" onClick={() => onOpenTab('stock')} aria-label={`${p.name}: ${p.stock} in stock. Open Stock`}>
                      <span>{p.name}</span><span className={p.stock <= 0 ? 'ov-bad' : ''}>{p.stock} in stock</span>
                    </button></li>
                  ))}
                </ul>
              ) : <p className="text-muted ov-empty">No product is low.</p>}
            </>
          )}
        </Panel>

        <Panel title="GST by month" help="overview-gst" wide>
          <MonthColumns rows={data.gst} money={money} onPick={showMonth} label="GST collected and input credit by month"
            a={{ key: 'output', label: 'GST collected', color: 'var(--purple)' }}
            b={{ key: 'itc', label: 'Input credit (ITC)', color: 'var(--success)' }}
            under={{ key: 'payable', label: 'pay' }} />
        </Panel>

        <Panel title="How you were paid" help="overview-modes">
          {data.modes.length ? (
            <div className="ov-donut-wrap">
              <div className="ov-donut" style={{ background: `conic-gradient(${donutStops})` }} role="img"
                aria-label={`Money received by mode: ${data.modes.map((m) => `${m.label} ${m.share}%`).join(', ')}`} />
              <ul className="ov-donut-legend">
                {data.modes.map((m) => <li key={m.id}><i style={{ background: DONUT[m.id] }} />{m.label}<b>{m.share}%</b><span className="text-muted">{money(m.amount)}</span></li>)}
              </ul>
            </div>
          ) : <p className="text-muted ov-empty">No money received in this period.</p>}
        </Panel>

        <Panel title="Expenses by category" help="overview-expenses">
          <HBars label="Expenses by category before GST" color="var(--danger)"
            items={data.cats.map((c) => ({ label: c.name, value: c.amount, display: money(c.amount) }))} />
        </Panel>

        <Panel title="Busiest days" help="overview-days">
          <div className="ov-days" role="img" aria-label={`Invoices by weekday: ${data.days.map((d) => `${d.day} ${d.share}%`).join(', ')}`}>
            {data.days.map((d) => (
              <span key={d.day} className="ov-day">
                <span className="ov-day-bar"><span style={{ height: `${d.share}%` }} /></span>
                <span>{d.day}</span><b>{d.share}%</b>
              </span>
            ))}
          </div>
        </Panel>

        <Panel title="Sales by state" help="overview-states">
          <HBars label="Sales before tax by place of supply"
            items={data.states.map((s) => ({ label: s.name, value: s.amount, display: money(s.amount) }))} />
        </Panel>

        <Panel title="Purchases by supplier" help="overview-suppliers">
          <HBars label="Purchases before GST by supplier" color="var(--ov-cyan)"
            items={data.suppliersBy.map((s) => ({ label: s.name, value: s.amount, display: money(s.amount) }))} />
        </Panel>
      </div>
    </div>
  );
}
