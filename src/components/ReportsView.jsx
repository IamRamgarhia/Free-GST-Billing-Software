import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Wallet, BarChart3, Clock, Search, X, Users, Package, Boxes, Building2, Percent, LayoutDashboard, ArrowLeftRight, Scale, ListChecks, BookOpen, History, UserCheck, Smartphone } from 'lucide-react';
import { getAllBills, getAllExpenses, getAllProducts, getProfile, getAllPurchases, getAllClients, getEnabledModules } from '../store';
import { costOfGoodsSold, costOfGoodsSoldIn } from '../utils/products';
import { formatCurrency, getFYOptions, belongsToProfile, isCancelledBill, salesSign, parseLocalDate, amountDue, clientKey, isModuleEnabled } from '../utils';
import { toast } from './Toast';
import HelpButton from './HelpButton';
import PageHeader from './PageHeader';
import PartyOutstandingReport from './PartyOutstandingReport';
import StockReport from './StockReport';
import TableExport from './TableExport';
import { billCurrency } from '../utils/partyOutstanding';
import { billsInInr, baseCurrencyOf, billRate } from '../utils/fx';
import CostCentreReport from './CostCentreReport';
import AgentReport from './AgentReport';
import { costCentresOn } from './useCostCentres';
import TdsTcsReport from './TdsTcsReport';
import { productSales, categoryOptions, brandOptions, serialTrail } from '../utils/stock';
import { groupOptions, groupByClientKey, billsInGroup } from '../utils/clientGroups';
import { agingRows } from '../utils/overview';
import ReportsOverview from './ReportsOverview';
import MonthItemExport from './MonthItemExport';
import CashFlowReport from './CashFlowReport';
import BalanceSheetReport from './BalanceSheetReport';
import CheckBooks from './CheckBooks';
// v1.10.90 (#275, #283) - Day book and Product history.
import DayBook from './DayBook';
import ProductHistory from './ProductHistory';
// v1.10.90 (#311) - IMEI / serial stock.
import SerialStockReport from './SerialStockReport';
import { creditNotesOn } from '../utils/creditNoteApply';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// v1.10.6 — audit L4: local copy removed, imported from utils above.

const getBillCurrency = billCurrency;
// v1.10.83 - "All, in ₹": every invoice, a foreign-currency one at the
// exchange rate saved on it. The default for an Indian business that bills in
// more than one currency (export income is income).
const ALL_INR = 'ALL_INR';

// The ? at the end of the tab row opens the guide at the tab on screen.
const TAB_HELP = {
  overview: ['Overview', 'reports#overview'],
  pl: ['Profit & Loss', 'reports#profit-loss'],
  aging: ['Outstanding & Aging', 'reports#outstanding'],
  party: ['Party Outstanding', 'reports#party-outstanding'],
  clients: ['Client Analytics', 'reports#clients'],
  products: ['Product Performance', 'reports#products'],
  stock: ['Stock', 'reports#stock'],
  costcentres: ['By cost centre', 'reports#cost-centres'],
  agents: ['Sales by agent', 'clients#agents'],
  tds: ['TDS & TCS', 'reports#tds-tcs'],
  cashflow: ['Cash flow', 'reports#cash-flow'],
  balance: ['Balance sheet', 'reports#balance-sheet'],
  checks: ['Check my books', 'reports#check-my-books'],
  daybook: ['Day book', 'reports#day-book'],
  history: ['Product history', 'reports#product-history'],
  serials: ['IMEI / serial stock', 'reports#imei-serial-stock'],
};

// v1.10.88 - onOpenView(view): opens another screen (App's setCurrentView), for
// the Overview's click-throughs.
export default function ReportsView({ onOpenView } = {}) {
  const [bills, setBills] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [products, setProducts] = useState([]);
  // v1.10.88 - Reports open on the Overview, the first tab.
  const [activeTab, setActiveTab] = useState('overview');
  const [filterMode, setFilterMode] = useState('fy');
  const [fyFilter, setFyFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [agingSearch, setAgingSearch] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState(ALL_INR);
  const [businessName, setBusinessName] = useState('');
  // v1.10.83 (#112) - the By cost centre tab needs the business itself.
  const [ownerProfile, setOwnerProfile] = useState(null);
  const [ccOn] = useState(costCentresOn);
  const [agentsOn] = useState(() => isModuleEnabled('agents', getEnabledModules())); // v1.10.90 (#265)
  // v1.10.85 (#142) - Product Performance filters, and the purchases a serial
  // number is looked up in (every business's: products are shared).
  const [prodFilter, setProdFilter] = useState({ item: '', category: '', brand: '', serial: '' });
  const [purchases, setPurchases] = useState([]);
  // (#300) - the saved clients and the group picked for Client Analytics and
  // Product Performance ('' = all groups), as the brand filter is for items.
  const [clients, setClients] = useState([]);
  const [groupFilter, setGroupFilter] = useState('');

  const fyOptions = getFYOptions();
  const currentYear = new Date().getFullYear();
  const yearOptions = [];
  for (let y = currentYear; y >= currentYear - 5; y--) yearOptions.push(y);

  const loadData = async () => {
    try {
      const [billData, expData, prof, productData] = await Promise.all([
        getAllBills(), getAllExpenses(), getProfile().catch(() => null), getAllProducts().catch(() => []),
      ]);
      setProducts(productData || []);
      getAllPurchases().then((p) => setPurchases(p || [])).catch(() => {});
      getAllClients().then((c) => setClients(c || [])).catch(() => {});
      // v1.10.64 (#55) — reports are per business. Mixing two companies'
      // turnover into one profit figure is simply a wrong number.
      // v1.10.67 (#66 item 12) — cancelled invoices earned nothing.
      setBills((billData || []).filter(b => belongsToProfile(b, prof) && !isCancelledBill(b)));
      // v1.10.66 (#64) — expenses too. Filtering only the invoices left every
      // company's expenses in each company's profit and loss.
      setExpenses((expData || []).filter(e => belongsToProfile(e, prof)));
      setBusinessName(prof?.businessName || '');
      setOwnerProfile(prof);
    } catch {
      toast('Failed to load data', 'error');
    }
  };

  useEffect(() => {
    const now = new Date();
    const fy = fyOptions[0];
    if (fy) setFyFilter(fy.value);
    setYearFilter(String(now.getFullYear()));
    setMonthFilter(String(now.getMonth()));
    loadData();
  }, []);

  const filterByPeriod = (date) => {
    if (!date) return false;
    if (filterMode === 'fy') {
      const fy = fyOptions.find(f => f.value === fyFilter);
      return fy ? date >= fy.from && date <= fy.to : true;
    } else {
      const d = parseLocalDate(date); // local date: UTC midnight is the previous day west of Greenwich
      return d.getFullYear() === parseInt(yearFilter) && d.getMonth() === parseInt(monthFilter);
    }
  };

  // Only real sales and credit notes, the same rule as the Dashboard: a
  // proforma is a quote and a challan moves goods without selling them, so
  // neither is revenue; a credit note reduces revenue (salesSign -1).
  const allFilteredBills = bills.filter(bill => bill.data && salesSign(bill) !== 0 && filterByPeriod(bill.invoiceDate));
  // v1.10.1 — Filter expenses by the same currency as the P&L view.
  // Prior code left this unfiltered, so USD-invoice revenue got INR
  // expenses subtracted → nonsense net profit. Expenses without a
  // `currency` field are assumed INR (legacy records).
  // All distinct currencies in the filtered period
  const allCurrencies = [...new Set(allFilteredBills.map(getBillCurrency))].sort();
  const allInInrOffered = allCurrencies.length > 1 && (ownerProfile?.country || 'India') === 'India';
  const currencyChoices = allInInrOffered ? [ALL_INR, ...allCurrencies] : allCurrencies;
  // Set currency filter to first available if current selection not in list
  useEffect(() => {
    if (currencyChoices.length > 0 && !currencyChoices.includes(currencyFilter)) {
      setCurrencyFilter(currencyChoices[0]);
    }
  }, [currencyChoices.join(',')]);
  const allInInr = currencyFilter === ALL_INR;
  // The currency amounts are shown in.
  const shownCurrency = allInInr ? 'INR' : currencyFilter;
  const converted = allInInr ? billsInInr(allFilteredBills) : null;
  const filteredExpenses = expenses.filter(exp =>
    filterByPeriod(exp.date) && ((exp.currency || 'INR') === shownCurrency));
  // The invoices of the chosen currency (all of them, in rupees, for ALL_INR).
  const billsShown = allInInr ? converted.bills : allFilteredBills.filter(b => getBillCurrency(b) === currencyFilter);

  // v1.10.77 (#85) - the period in words, for exported reports.
  const periodLabel = filterMode === 'fy'
    ? (fyOptions.find(f => f.value === fyFilter)?.label || '')
    : `${MONTHS[parseInt(monthFilter)] || ''} ${yearFilter}`;
  // The same period as dates, both days included (By cost centre).
  const periodRange = (() => {
    if (filterMode === 'fy') {
      const fy = fyOptions.find(f => f.value === fyFilter);
      return fy ? { from: fy.from, to: fy.to } : { from: '', to: '' };
    }
    const y = parseInt(yearFilter), m = parseInt(monthFilter) + 1;
    if (!y || !m) return { from: '', to: '' };
    const mm = String(m).padStart(2, '0');
    return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}` };
  })();
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const exportSubtitle = (extra = '') => [businessName, periodLabel, allInInr ? 'all currencies in INR' : (currencyFilter !== 'INR' ? currencyFilter : ''), extra].filter(Boolean).join(', ');

  // Bills for P&L — only selected currency
  const plBills = billsShown;

  // P&L
  // TCS on an invoice is collected for the government, like GST: it is in the
  // invoice total but is not income, so it is counted with the tax.
  const tcsOf = (b) => Number(b.data?.totals?.tcsAmount) || 0;
  const totalRevenue = plBills.reduce((s, b) => s + salesSign(b) * (b.totalAmount || 0), 0);
  const totalTaxCollected = plBills.reduce((s, b) => s + salesSign(b) * ((b.totalTaxAmount || 0) + tcsOf(b)), 0);
  const revenueExTax = totalRevenue - totalTaxCollected;
  const totalExpenseAmount = filteredExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const totalExpenseGST = filteredExpenses.reduce((s, e) => s + (e.gstAmount || 0), 0);
  const expenseExGST = totalExpenseAmount - totalExpenseGST;
  // v1.10.84 (#146) - the cost of the goods sold (quantity x Purchase price,
  // utils/products.js) is subtracted too; profit used to be sales minus
  // Expenses only. Purchase prices are in the business's own currency, so the
  // cost is worked out only when the report is shown in that currency.
  // v1.10.85 - shown in another currency: each invoice's cost at the exchange
  // rate saved on it (an invoice with no rate is counted apart, see noRate).
  const cogsShown = shownCurrency === baseCurrencyOf(ownerProfile);
  const cogsOf = (list) => (cogsShown
    ? costOfGoodsSold(list, products)
    : costOfGoodsSoldIn(list, products, baseCurrencyOf(ownerProfile), billRate));
  const cogs = cogsOf(plBills);
  const grossProfit = revenueExTax - cogs.cost;
  const staffSalaryExpense = useMemo(() => {
    try {
      const raw = localStorage.getItem('gst_employee_management_v1');
      if (!raw) return 0;
      const empData = JSON.parse(raw);
      const employees = Array.isArray(empData.employees) ? empData.employees : [];
      const attendance = empData.attendance || {};
      const paidMonths = empData.paidMonths || {};
      let total = 0;
      for (const [key, isPaid] of Object.entries(paidMonths)) {
        if (!isPaid) continue;
        const idx = key.indexOf('_');
        if (idx === -1) continue;
        const month = key.slice(0, idx);
        const empId = key.slice(idx + 1);
        const emp = employees.find((e) => e.id === empId);
        if (!emp) continue;
        const [yr, mo] = month.split('-').map(Number);
        const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;
        let presentDays = 0;
        for (const [dateStr, dayMap] of Object.entries(attendance)) {
          if (!dateStr.startsWith(month)) continue;
          const st = dayMap?.[empId];
          if (st === 'P') presentDays += 1;
          else if (st === 'H') presentDays += 0.5;
        }
        total += Math.round((emp.salary / daysInMonth) * presentDays);
      }
      return total;
    } catch {
      return 0;
    }
  }, []);
  const jobWorkExpense = useMemo(() => {
    try {
      const raw = localStorage.getItem('gst_job_work_v1');
      if (!raw) return 0;
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list.reduce((s, j) => s + (Number(j.cost) || 0), 0) : 0;
    } catch {
      return 0;
    }
  }, []);
  const netProfit = grossProfit - expenseExGST - staffSalaryExpense - jobWorkExpense;
  // v1.10.87 - the statement's amounts: zero is plain ₹0.00 (no minus, no colour);
  // a deduction shows its minus in red, GST claimed back on expenses in green.
  const plMoney = (v) => (Math.abs(v) < 0.005 ? formatCurrency(0, shownCurrency) : v < 0 ? `-${formatCurrency(-v, shownCurrency)}` : formatCurrency(v, shownCurrency));
  const plTone = (v, credit = false) => (Math.abs(v) < 0.005 ? '' : credit ? 'pl-credit' : 'pl-debit');

  // Monthly breakdown — per selected currency
  const monthlyPL = {};
  plBills.forEach(b => {
    if (!b.invoiceDate) return;
    const key = b.invoiceDate.substring(0, 7);
    if (!monthlyPL[key]) monthlyPL[key] = { revenue: 0, tax: 0, expense: 0, expGst: 0, cogs: 0 };
    monthlyPL[key].cogs += cogsOf([b]).cost;
    monthlyPL[key].revenue += salesSign(b) * (b.totalAmount || 0);
    monthlyPL[key].tax += salesSign(b) * ((b.totalTaxAmount || 0) + tcsOf(b));
  });
  filteredExpenses.forEach(e => {
    if (!e.date) return;
    const key = e.date.substring(0, 7);
    if (!monthlyPL[key]) monthlyPL[key] = { revenue: 0, tax: 0, expense: 0, expGst: 0, cogs: 0 };
    monthlyPL[key].expense += e.amount || 0;
    monthlyPL[key].expGst += e.gstAmount || 0;
  });
  const monthlyKeys = Object.keys(monthlyPL).sort();

  // ========== Outstanding & Aging ==========
  const today = new Date();
  // Money owed to you: only on sales (a quote, a challan or a credit note is
  // never a receivable). v1.10.88 - worked out in utils/overview.js agingRows,
  // which the Overview tab's "What clients owe" uses too.
  const agingData = agingRows(bills, today);

  const agingFiltered = agingSearch.trim()
    ? agingData.filter(r => r.clientName.toLowerCase().includes(agingSearch.toLowerCase()))
    : agingData;

  // Aging summary — group by currency
  const agingByCurrency = {};
  agingFiltered.forEach(r => {
    if (!agingByCurrency[r.currency]) agingByCurrency[r.currency] = { total: 0, current: 0, '31to60': 0, '61to90': 0, '90plus': 0 };
    agingByCurrency[r.currency].total += r.outstanding;
    agingByCurrency[r.currency][r.bucket] += r.outstanding;
  });
  // Keep INR-first ordering for display
  const agingCurrencies = Object.keys(agingByCurrency).sort((a, b) => a === 'INR' ? -1 : b === 'INR' ? 1 : a.localeCompare(b));

  const agingSorted = [...agingFiltered].sort((a, b) => b.daysOverdue - a.daysOverdue);

  // (#300) - the group picker of Client Analytics and Product Performance,
  // shown only once a client has a group.
  const groups = groupOptions(clients);
  const groupSelect = groups.length > 0 && (
    <select className="form-input" style={{ width: 'auto' }} aria-label="Client group" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
      <option value="">All client groups</option>
      {groups.map((g) => <option key={g} value={g}>{g}</option>)}
    </select>
  );

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Reports"
        help={{ title: 'Reports — how to use', doc: 'reports' }}
        subtitle="Financial reports and receivables analysis"
      />

      {/* Tab Selector — v1.9.5 adds Client + Product tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <button className={`btn ${activeTab === 'overview' ? 'btn-primary' : 'btn-secondary'}`} title="See the whole business on one page"
          onClick={() => setActiveTab('overview')}>
          <LayoutDashboard size={16} /> Overview
        </button>
        <button className={`btn ${activeTab === 'pl' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('pl')} title="Show profit and loss for the period">
          <BarChart3 size={16} /> Profit & Loss
        </button>
        <button className={`btn ${activeTab === 'aging' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('aging')} title="Show unpaid invoices and how long they are overdue">
          <Clock size={16} /> Outstanding & Aging
        </button>
        <button className={`btn ${activeTab === 'party' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('party')} title="Show what each client owes you and what you owe suppliers">
          <Users size={16} /> Party Outstanding
        </button>
        <button className={`btn ${activeTab === 'clients' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('clients')} title="Show sales and payments by client">
          <Users size={16} /> Client Analytics
        </button>
        <button className={`btn ${activeTab === 'products' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('products')} title="Show which products sell the most">
          <Package size={16} /> Product Performance
        </button>
        <button className={`btn ${activeTab === 'stock' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('stock')} title="Show the stock report">
          <Boxes size={16} /> Stock
        </button>
        <button className={`btn ${activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('history')} title="Show every purchase, sale and stock move of one product, with running stock and average cost">
          <History size={16} /> Product history
        </button>
        {/* v1.10.90 (#311) - each serial no. / IMEI bought: in stock, sold or returned. */}
        <button className={`btn ${activeTab === 'serials' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('serials')} title="Show each serial number or IMEI you bought: in stock, sold or returned">
          <Smartphone size={16} /> IMEI / serial
        </button>
        <button className={`btn ${activeTab === 'daybook' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('daybook')} title="Show everything entered on a day: invoices, bills, expenses and money in and out">
          <BookOpen size={16} /> Day book
        </button>
        <button className={`btn ${activeTab === 'tds' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('tds')} title="Show TDS and TCS on your invoices and bills">
          <Percent size={16} /> TDS &amp; TCS
        </button>
        {/* v1.10.88 (#245, #148) - money in and out of cash and bank, and the balance sheet. */}
        <button className={`btn ${activeTab === 'cashflow' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('cashflow')} title="Show money in and out of cash and each bank account for a period">
          <ArrowLeftRight size={16} /> Cash flow
        </button>
        <button className={`btn ${activeTab === 'balance' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('balance')} title="Show what the business owns and owes on a date, worked out from your books">
          <Scale size={16} /> Balance sheet
        </button>
        {/* v1.10.88 - things to fix in the books, each with a button to the place that fixes it. */}
        <button className={`btn ${activeTab === 'checks' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('checks')} title="List the gaps in your books to fix: missing HSN codes, client states, opening balances and more">
          <ListChecks size={16} /> Check my books
        </button>
        {ccOn && (
          <button className={`btn ${activeTab === 'costcentres' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('costcentres')} title="Show income and spending by cost centre">
            <Building2 size={16} /> By cost centre
          </button>
        )}
        {agentsOn && (
          <button className={`btn ${activeTab === 'agents' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('agents')} title="Show sales and commission for each agent">
            <UserCheck size={16} /> By agent
          </button>
        )}
        <HelpButton title={TAB_HELP[activeTab][0]} doc={TAB_HELP[activeTab][1]} size={16} style={{ alignSelf: 'center' }} />
      </div>

      {/* v1.10.74 - Period + Currency Selector, shared by P&L, Client Analytics
          and Product Performance (they all read the same period/currency). */}
      {activeTab !== 'overview' && activeTab !== 'aging' && activeTab !== 'party' && activeTab !== 'stock' && activeTab !== 'history' && activeTab !== 'serials' && activeTab !== 'daybook' && activeTab !== 'tds' && activeTab !== 'cashflow' && activeTab !== 'balance' && activeTab !== 'checks' && (
          <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Filter By</label>
                <select className="form-input" value={filterMode} onChange={e => setFilterMode(e.target.value)}>
                  <option value="fy">Fiscal Year</option>
                  <option value="month">Month / Year</option>
                </select>
              </div>
              {filterMode === 'fy' ? (
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Fiscal Year</label>
                  <select className="form-input" value={fyFilter} onChange={e => setFyFilter(e.target.value)}>
                    {fyOptions.map(fy => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
                  </select>
                </div>
              ) : (
                <>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Month</label>
                    <select className="form-input" value={monthFilter} onChange={e => setMonthFilter(e.target.value)}>
                      {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Year</label>
                    <select className="form-input" value={yearFilter} onChange={e => setYearFilter(e.target.value)}>
                      {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                </>
              )}
              {allCurrencies.length > 1 && (
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Currency</label>
                  <select className="form-input" value={currencyFilter} onChange={e => setCurrencyFilter(e.target.value)}>
                    {currencyChoices.map(c => <option key={c} value={c}>{c === ALL_INR ? 'All, in ₹' : c}</option>)}
                  </select>
                </div>
              )}
              <HelpButton title="Period and currency" doc="reports#period" size={16} style={{ marginBottom: 7 }} />
            </div>
          </div>
      )}

      {activeTab === 'pl' && (
        <>
          {/* P&L Summary Cards */}
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))', marginBottom: '1.5rem' }}>
            <div className="stat-card">
              <div className="stat-icon stat-icon-green"><TrendingUp size={22} /></div>
              <div><p className="stat-label">Revenue (ex. tax)</p><h2 className="stat-value stat-value-green">{formatCurrency(revenueExTax, shownCurrency)}</h2></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon stat-icon-amber"><Package size={22} /></div>
              <div><p className="stat-label">Cost of goods sold</p><h2 className="stat-value">{formatCurrency(cogs.cost, shownCurrency)}</h2></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon stat-icon-purple"><TrendingDown size={22} /></div>
              <div><p className="stat-label">Expenses (ex. GST)</p><h2 className="stat-value stat-value-purple">{formatCurrency(expenseExGST, shownCurrency)}</h2></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: netProfit >= 0 ? 'var(--success-light)' : 'var(--danger-light)', color: netProfit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                <Wallet size={22} />
              </div>
              <div>
                <p className="stat-label">Net {netProfit >= 0 ? 'Profit' : 'Loss'}</p>
                {/* v1.10.74 - a loss shows a minus sign, not just red colour */}
                <h2 className="stat-value" style={{ color: netProfit >= 0 ? 'var(--success)' : 'var(--danger)' }}>{formatCurrency(netProfit, shownCurrency)}</h2>
                {/* v1.10.84 - the margin moved here to make room for Cost of goods sold */}
                <p className="text-muted" style={{ margin: 0, fontSize: '0.78rem' }}>Margin {revenueExTax > 0 ? Math.round((netProfit / revenueExTax) * 100) : 0}%</p>
              </div>
            </div>
          </div>

          {/* P&L Statement */}
          <div className="glass-panel" style={{ marginBottom: '1.5rem' }}>
            <div className="table-header">
              <h3>Profit & Loss Statement<HelpButton title="Profit & Loss Statement" doc="reports#pl-statement" size={16} /></h3>
              {allCurrencies.length > 1 && (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                  {allInInr ? 'All invoices, in ₹ at each invoice\'s exchange rate' : `Showing ${currencyFilter} invoices only`}
                </span>
              )}
            </div>
            {/* v1.10.87 (maintainer: "this panel is not good looking") - the
                statement in three groups with tinted subtotals and a coloured
                result band; how it is worked out and any warning sit in a
                Notes column beside it (they were squeezed into the table);
                zero is plain ₹0.00, never a red or green "-₹0.00". */}
            <div className="pl-wrap">
              <div className="pl-statement">
                <div className="pl-section">Income</div>
                <div className="pl-row"><span>Sales (with GST)</span><span>{plMoney(totalRevenue)}</span></div>
                <div className="pl-row"><span>Less: GST collected</span><span className={plTone(-totalTaxCollected)}>{plMoney(-totalTaxCollected)}</span></div>
                <div className="pl-row pl-sub"><span>Net revenue</span><span>{plMoney(revenueExTax)}</span></div>

                <div className="pl-section">Cost of sales</div>
                <div className="pl-row"><span>Less: Cost of goods sold</span><span className={plTone(-cogs.cost)}>{plMoney(-cogs.cost)}</span></div>
                <div className="pl-row pl-sub"><span>Gross profit{revenueExTax > 0 && <small> · margin {Math.round((grossProfit / revenueExTax) * 100)}%</small>}</span><span>{plMoney(grossProfit)}</span></div>

                <div className="pl-section">Expenses</div>
                <div className="pl-row"><span>Expenses (with GST)</span><span>{plMoney(totalExpenseAmount)}</span></div>
                <div className="pl-row"><span>Less: GST on expenses (input credit)</span><span className={plTone(-totalExpenseGST, true)}>{plMoney(-totalExpenseGST)}</span></div>
                <div className="pl-row pl-sub"><span>Net expenses</span><span>{plMoney(expenseExGST)}</span></div>
                {staffSalaryExpense > 0 && (
                  <div className="pl-row"><span>Staff salaries (paid)</span><span>{plMoney(staffSalaryExpense)}</span></div>
                )}
                {jobWorkExpense > 0 && (
                  <div className="pl-row"><span>Job work &amp; outsourcing</span><span>{plMoney(jobWorkExpense)}</span></div>
                )}

                <div className={`pl-result ${netProfit >= 0 ? 'pl-result-profit' : 'pl-result-loss'}`}>
                  <span>Net {netProfit >= 0 ? 'profit' : 'loss'}{revenueExTax > 0 && <small> · margin {Math.round((netProfit / revenueExTax) * 100)}%</small>}</span>
                  <span>{formatCurrency(netProfit, shownCurrency)}</span>
                </div>
              </div>

              <aside className="pl-notes" aria-label="How this is worked out">
                <h4>How it is worked out</h4>
                <p>Net revenue is your sales before GST. Cost of goods sold is {cogsShown ? 'the quantity sold × the purchase price of each product (Products page), less goods returned on credit notes' : `the quantity sold × purchase price, from ${baseCurrencyOf(ownerProfile)} at the exchange rate saved on each invoice`}. Expenses count without the GST you claim back.</p>
                {allInInr && converted.missing.length > 0 && (
                  <div className="notice notice-warn pl-note"><span>{converted.missing.length} invoice{converted.missing.length !== 1 ? 's are' : ' is'} left out: no exchange rate ({converted.missing.slice(0, 3).map(b => b.invoiceNumber).join(', ')}). Open {converted.missing.length !== 1 ? 'each' : 'it'} and add the rate next to the currency.</span></div>
                )}
                {cogs.noRate > 0 && (
                  <div className="notice notice-warn pl-note"><span>{cogs.noRate} invoice{cogs.noRate !== 1 ? 's have' : ' has'} no exchange rate, so {cogs.noRate !== 1 ? 'their' : 'its'} cost is left out. Open the invoice and add the exchange rate next to its currency.</span></div>
                )}
                {cogs.missing.length > 0 && (
                  <div className="notice notice-warn pl-note"><span><strong>{cogs.missing.length} item{cogs.missing.length !== 1 ? 's' : ''} sold with no purchase price</strong> are counted at ₹0 cost, so profit looks higher than it is: {cogs.missing.slice(0, 3).join(', ')}{cogs.missing.length > 3 ? ` and ${cogs.missing.length - 3} more` : ''}. Fill in the purchase price on the Products page (services can stay at 0).</span></div>
                )}
              </aside>
            </div>
          </div>

          {/* Monthly Breakdown */}
          {monthlyKeys.length > 0 && (
            <div className="glass-panel">
              <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>Monthly Breakdown<HelpButton title="Monthly Breakdown" doc="reports#monthly-breakdown" size={16} /></h3>
                <TableExport title="Profit and loss by month" filename={`Profit-and-loss-${periodLabel}`} subtitle={exportSubtitle('before tax, GST left out')}
                  headers={['Month', 'Revenue', 'Cost of goods sold', 'Expenses', 'Profit/Loss']}
                  rows={[
                    ...monthlyKeys.map(key => {
                      const m = monthlyPL[key];
                      const [y, mo] = key.split('-');
                      return [`${MONTHS[parseInt(mo) - 1]} ${y}`, r2(m.revenue - m.tax), r2(m.cogs), r2(m.expense - m.expGst), r2((m.revenue - m.tax) - m.cogs - (m.expense - m.expGst))];
                    }),
                    ['Total', r2(revenueExTax), r2(cogs.cost), r2(expenseExGST), r2(netProfit)],
                  ]} />
              </div>
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: '600px' }}>
                  <thead><tr>
                    <th>Month</th>
                    <th style={{ textAlign: 'right' }}>Revenue</th>
                    <th style={{ textAlign: 'right' }}>Cost of goods sold</th>
                    <th style={{ textAlign: 'right' }}>Expenses</th>
                    <th style={{ textAlign: 'right' }}>Profit/Loss</th>
                  </tr></thead>
                  <tbody>
                    {monthlyKeys.map(key => {
                      const m = monthlyPL[key];
                      const rev = m.revenue - m.tax;
                      const exp = m.expense - m.expGst;
                      const pl = rev - m.cogs - exp;
                      const [y, mo] = key.split('-');
                      return (
                        <tr key={key}>
                          <td className="font-medium">{MONTHS[parseInt(mo) - 1]} {y}</td>
                          <td style={{ textAlign: 'right' }}>{formatCurrency(rev, shownCurrency)}</td>
                          <td style={{ textAlign: 'right' }}>{formatCurrency(m.cogs, shownCurrency)}</td>
                          <td style={{ textAlign: 'right' }}>{formatCurrency(exp, shownCurrency)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: pl >= 0 ? '#059669' : '#dc2626' }}>
                            {formatCurrency(pl, shownCurrency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'overview' && (
        <ReportsOverview bills={bills} expenses={expenses} purchases={purchases} products={products} profile={ownerProfile}
          onOpenView={onOpenView} onOpenTab={setActiveTab} />
      )}

      {activeTab === 'party' && <PartyOutstandingReport bills={bills} businessName={businessName} />}

      {activeTab === 'costcentres' && ccOn && (
        <CostCentreReport bills={bills} expenses={expenses} profile={ownerProfile}
          from={periodRange.from} to={periodRange.to} currency={shownCurrency}
          subtitle={exportSubtitle('before tax, GST left out')} periodLabel={periodLabel} />
      )}

      {activeTab === 'agents' && agentsOn && (
        <AgentReport bills={bills} from={periodRange.from} to={periodRange.to} currency={shownCurrency}
          subtitle={exportSubtitle('commission on sales before GST')} periodLabel={periodLabel} />
      )}

      {activeTab === 'stock' && <StockReport businessName={businessName} />}
      {activeTab === 'history' && <ProductHistory businessName={businessName} />}
      {activeTab === 'serials' && <SerialStockReport businessName={businessName} />}
      {activeTab === 'daybook' && <DayBook businessName={businessName} />}

      {activeTab === 'tds' && <TdsTcsReport bills={bills} businessName={businessName} onBillsChanged={loadData} />}

      {activeTab === 'cashflow' && <CashFlowReport businessName={businessName} />}

      {activeTab === 'balance' && <BalanceSheetReport businessName={businessName} />}

      {activeTab === 'checks' && <CheckBooks onOpenView={onOpenView} />}

      {activeTab === 'aging' && (
        <>
          {/* Aging Summary Cards — per currency */}
          {agingCurrencies.map(cur => (
            <div key={cur} style={{ marginBottom: '1rem' }}>
              {agingCurrencies.length > 1 && (
                <p style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>{cur}</p>
              )}
              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))' }}>
                <div className="stat-card">
                  <div className="stat-icon stat-icon-blue"><Wallet size={22} /></div>
                  <div><p className="stat-label">Total Outstanding</p><h2 className="stat-value">{formatCurrency(agingByCurrency[cur].total, cur)}</h2></div>
                </div>
                <div className="stat-card">
                  <div><p className="stat-label">Current (0-30d)</p><h2 className="stat-value stat-value-green">{formatCurrency(agingByCurrency[cur].current, cur)}</h2></div>
                </div>
                <div className="stat-card">
                  <div><p className="stat-label">31-60 days</p><h2 className="stat-value stat-value-amber">{formatCurrency(agingByCurrency[cur]['31to60'], cur)}</h2></div>
                </div>
                <div className="stat-card">
                  <div><p className="stat-label">61-90 days</p><h2 className="stat-value stat-value-purple">{formatCurrency(agingByCurrency[cur]['61to90'], cur)}</h2></div>
                </div>
                <div className="stat-card">
                  <div><p className="stat-label">90+ days</p><h2 className="stat-value" style={{ color: '#dc2626' }}>{formatCurrency(agingByCurrency[cur]['90plus'], cur)}</h2></div>
                </div>
              </div>
            </div>
          ))}
          {agingCurrencies.length === 0 && (
            <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))', marginBottom: '1.5rem' }}>
              {['Total Outstanding', 'Current (0-30d)', '31-60 days', '61-90 days', '90+ days'].map(label => (
                <div key={label} className="stat-card">
                  <div><p className="stat-label">{label}</p><h2 className="stat-value">{formatCurrency(0)}</h2></div>
                </div>
              ))}
            </div>
          )}

          {/* Search */}
          <div className="glass-panel p-4 mb-6" style={{ marginTop: '1rem', marginBottom: '1rem' }}>
            <div className="search-box" style={{ maxWidth: '350px' }}>
              <Search size={16} className="search-icon" />
              <input type="text" placeholder="Filter by client name..." value={agingSearch}
                onChange={e => setAgingSearch(e.target.value)} className="search-input" />
              {agingSearch && <button className="icon-btn" onClick={() => setAgingSearch('')} title="Clear the search"><X size={14} /></button>}
            </div>
          </div>

          {/* Aging Table */}
          <div className="glass-panel">
            <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>Outstanding Receivables<HelpButton title="Outstanding Receivables" doc="reports#outstanding-receivables" size={16} /></h3>
              <TableExport title="Outstanding receivables" filename="Outstanding-receivables" landscape
                subtitle={[businessName, `unpaid as on ${today.toLocaleDateString('en-IN')}`].filter(Boolean).join(', ')}
                headers={['Client', 'Invoice No', 'Date', 'Due date', 'Currency', 'Amount', 'Paid', 'Outstanding', 'Days overdue']}
                rows={agingSorted.map(a => [a.clientName, a.invoiceNumber || '', a.invoiceDate || '', a.dueDate || '', a.currency, r2(a.totalAmount), r2(a.paidAmount), r2(a.outstanding), a.daysOverdue])} />
            </div>
            {agingSorted.length === 0 ? (
              <div className="empty-state">
                <Wallet size={48} />
                <p>No outstanding receivables found.</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: '850px' }}>
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Invoice No</th>
                      <th>Date</th>
                      <th>Due Date</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                      <th style={{ textAlign: 'right' }}>Paid</th>
                      <th style={{ textAlign: 'right' }}>Outstanding</th>
                      <th style={{ textAlign: 'right' }}>Days Overdue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agingSorted.map((r, i) => (
                      <tr key={i} className={r.daysOverdue > 90 ? 'row-overdue' : r.daysOverdue > 30 ? 'row-warning' : ''}>
                        <td className="font-medium">{r.clientName}</td>
                        <td><span className="invoice-badge">{r.invoiceNumber}</span></td>
                        <td className="text-muted">{r.invoiceDate ? new Date(r.invoiceDate).toLocaleDateString('en-IN') : '-'}</td>
                        <td className="text-muted">{r.dueDate ? new Date(r.dueDate).toLocaleDateString('en-IN') : '-'}</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(r.totalAmount, r.currency)}</td>
                        <td style={{ textAlign: 'right' }} className="text-muted">{r.paidAmount > 0 ? formatCurrency(r.paidAmount, r.currency) : '-'}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#dc2626' }}>{formatCurrency(r.outstanding, r.currency)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <span style={{
                            padding: '0.15rem 0.5rem', borderRadius: 4, fontSize: '0.75rem', fontWeight: 600,
                            background: r.daysOverdue > 90 ? 'rgba(220,38,38,0.15)' : r.daysOverdue > 60 ? 'rgba(139,92,246,0.15)' : r.daysOverdue > 30 ? 'rgba(217,119,6,0.15)' : 'rgba(5,150,105,0.15)',
                            color: r.daysOverdue > 90 ? '#dc2626' : r.daysOverdue > 60 ? '#8b5cf6' : r.daysOverdue > 30 ? '#d97706' : '#059669',
                          }}>
                            {r.daysOverdue === 0 ? 'Current' : `${r.daysOverdue}d`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ============================================================ */}
      {/* v1.9.5 — CLIENT ANALYTICS (revenue by client, aging, retention) */}
      {/* ============================================================ */}
      {activeTab === 'clients' && (() => {
        // (#300) - one client group's sales only, when a group is picked.
        const filteredBills = billsInGroup(billsShown, clients, groupFilter);
        // Aggregate revenue + outstanding + count per client
        const byClient = {};
        filteredBills.forEach(b => {
          const name = b.clientName || '—';
          if (!byClient[name]) byClient[name] = { name, revenue: 0, paid: 0, outstanding: 0, count: 0, lastInvoiceDate: '' };
          const sign = salesSign(b);
          byClient[name].revenue += sign * (b.totalAmount || 0);
          if (sign > 0) {
            // v1.10.90 (#304) - less credit notes used on it (no money; the credit note took off revenue).
            byClient[name].paid += (b.paidAmount || 0) - creditNotesOn(b.payments).reduce((x, c) => x + c.amount, 0);
            byClient[name].outstanding += b.status === 'paid' ? 0 : Math.max(0, amountDue(b) - (b.paidAmount || 0));
            byClient[name].count += 1;
          }
          if (!byClient[name].lastInvoiceDate || b.invoiceDate > byClient[name].lastInvoiceDate) {
            byClient[name].lastInvoiceDate = b.invoiceDate;
          }
        });
        const clientArr = Object.values(byClient);
        const groupByKey = groupByClientKey(clients);
        const topByRevenue = [...clientArr].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
        const worstPayers = clientArr.filter(c => c.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding).slice(0, 10);
        return (
          <div className="report-grid">
            {groupSelect && (
              <div className="glass-panel" style={{ padding: '0.75rem 1rem', gridColumn: '1 / -1', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {groupSelect}
              </div>
            )}
            <div className="glass-panel" style={{ padding: '1.25rem' }}>
              <h3 style={{ marginTop: 0, fontSize: '1rem' }}>🏆 Top clients by revenue<HelpButton title="Top clients by revenue" doc="reports#top-clients" size={16} /></h3>
              {topByRevenue.length === 0 ? <p className="text-muted">No client data for this period.</p> : (
                <table className="data-table" style={{ marginBottom: 0 }}>
                  <thead><tr><th>Client</th><th style={{ textAlign: 'right' }}>Revenue</th><th style={{ textAlign: 'right' }}>Invoices</th></tr></thead>
                  <tbody>
                    {topByRevenue.map((c, i) => (
                      <tr key={i}>
                        <td className="font-medium">{c.name}</td>
                        <td style={{ textAlign: 'right', color: '#059669', fontWeight: 600 }}>{formatCurrency(c.revenue, shownCurrency)}</td>
                        <td style={{ textAlign: 'right' }}>{c.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="glass-panel" style={{ padding: '1.25rem' }}>
              <h3 style={{ marginTop: 0, fontSize: '1rem' }}>⚠️ Highest outstanding (worst payers)<HelpButton title="Highest outstanding" doc="reports#worst-payers" size={16} /></h3>
              {worstPayers.length === 0 ? <p className="text-muted">Everyone is up to date. 🎉</p> : (
                <table className="data-table" style={{ marginBottom: 0 }}>
                  <thead><tr><th>Client</th><th style={{ textAlign: 'right' }}>Outstanding</th><th style={{ textAlign: 'right' }}>% Unpaid</th></tr></thead>
                  <tbody>
                    {worstPayers.map((c, i) => (
                      <tr key={i}>
                        <td className="font-medium">{c.name}</td>
                        <td style={{ textAlign: 'right', color: '#dc2626', fontWeight: 700 }}>{formatCurrency(c.outstanding, shownCurrency)}</td>
                        <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{c.revenue > 0 ? `${Math.round((c.outstanding / c.revenue) * 100)}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="glass-panel" style={{ padding: '1.25rem', gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>📊 All clients breakdown ({clientArr.length})<HelpButton title="All clients breakdown" doc="reports#all-clients" size={16} /></h3>
                <TableExport title="Client analytics" filename={`Clients-${periodLabel}`} subtitle={exportSubtitle(groupFilter ? `group: ${groupFilter}` : '')}
                  headers={['Client', ...(groups.length ? ['Group'] : []), 'Invoices', 'Revenue', 'Paid', 'Outstanding', 'Last invoice']}
                  rows={[...clientArr].sort((a, b) => b.revenue - a.revenue).map(c => [c.name, ...(groups.length ? [groupByKey.get(clientKey(c.name)) || ''] : []), c.count, r2(c.revenue), r2(c.paid), r2(c.outstanding), c.lastInvoiceDate || ''])} />
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ marginBottom: 0 }}>
                  <thead><tr>
                    <th>Client</th>
                    {groups.length > 0 && <th>Group</th>}
                    <th style={{ textAlign: 'right' }}>Invoices</th>
                    <th style={{ textAlign: 'right' }}>Revenue</th>
                    <th style={{ textAlign: 'right' }}>Paid</th>
                    <th style={{ textAlign: 'right' }}>Outstanding</th>
                    <th>Last Invoice</th>
                  </tr></thead>
                  <tbody>
                    {clientArr.sort((a, b) => b.revenue - a.revenue).map((c, i) => (
                      <tr key={i}>
                        <td className="font-medium">{c.name}</td>
                        {groups.length > 0 && <td className="text-muted">{groupByKey.get(clientKey(c.name)) || '—'}</td>}
                        <td style={{ textAlign: 'right' }}>{c.count}</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(c.revenue, shownCurrency)}</td>
                        <td style={{ textAlign: 'right', color: '#059669' }}>{formatCurrency(c.paid, shownCurrency)}</td>
                        <td style={{ textAlign: 'right', color: c.outstanding > 0 ? '#dc2626' : 'var(--text-muted)', fontWeight: c.outstanding > 0 ? 600 : 400 }}>
                          {c.outstanding > 0 ? formatCurrency(c.outstanding, shownCurrency) : '—'}
                        </td>
                        <td className="text-muted">{c.lastInvoiceDate ? new Date(c.lastInvoiceDate).toLocaleDateString('en-IN') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ============================================================ */}
      {/* v1.9.5 — PRODUCT PERFORMANCE (best sellers, revenue per SKU) */}
      {/* ============================================================ */}
      {activeTab === 'products' && (() => {
        // v1.10.85 (#142) - worked out in utils/stock.js productSales: quantity
        // (in the base unit, #148), revenue before tax (credit notes take off),
        // filtered by item, category (with its sub-levels) and brand.
        // (#300) - and, when a client group is picked, only that group's bills.
        const productArr = productSales(billsInGroup(billsShown, clients, groupFilter), products, prodFilter);
        const cats = categoryOptions(products);
        const brands = brandOptions(products);
        const setPF = (k, v) => setProdFilter((prev) => ({ ...prev, [k]: v }));
        const trail = serialTrail(prodFilter.serial, purchases, bills);
        const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN') : '-');
        const bestSellers = [...productArr].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
        const mostSoldByUnits = [...productArr].sort((a, b) => b.qty - a.qty).slice(0, 10);
        return (
          <div className="report-grid">
            <div className="glass-panel" style={{ padding: '0.75rem 1rem', gridColumn: '1 / -1', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <input type="text" className="form-input" style={{ width: 200 }} aria-label="Item" placeholder="Item name..." value={prodFilter.item} onChange={(e) => setPF('item', e.target.value)} />
              {cats.length > 0 && (
                <select className="form-input" style={{ width: 'auto', maxWidth: 260 }} aria-label="Category" value={prodFilter.category} onChange={(e) => setPF('category', e.target.value)}>
                  <option value="">All categories</option>
                  {cats.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
              {brands.length > 0 && (
                <select className="form-input" style={{ width: 'auto' }} aria-label="Brand" value={prodFilter.brand} onChange={(e) => setPF('brand', e.target.value)}>
                  <option value="">All brands</option>
                  {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              )}
              {groupSelect}
              <input type="text" className="form-input" style={{ width: 210 }} aria-label="Serial number" placeholder="Serial no. / IMEI..." value={prodFilter.serial} onChange={(e) => setPF('serial', e.target.value)} />
              <HelpButton title="Filtering the product report" doc="reports#product-filters" size={16} />
              {/* v1.10.88 (#223) - every item sold in a chosen month, as Excel (all invoices of that month, not the period above). */}
              <span style={{ marginLeft: 'auto' }}><MonthItemExport bills={bills} businessName={businessName} /></span>
            </div>
            {prodFilter.serial.trim().length >= 3 && (
              <div className="glass-panel" style={{ padding: '1rem 1.25rem', gridColumn: '1 / -1' }} aria-label="Serial number trail">
                <h3 style={{ marginTop: 0, fontSize: '1rem' }}>Serial number {prodFilter.serial.trim()}</h3>
                {!trail.bought.length && !trail.sold.length ? <p className="text-muted" style={{ margin: 0 }}>Not found on any purchase bill or invoice.</p> : (
                  <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.88rem' }}>
                    {trail.bought.map((t, i) => <li key={`b${i}`}>Bought {day(t.date)} from <strong>{t.supplierName || '-'}</strong>, bill {t.invoiceNumber || '-'} ({t.name}; S/N {t.serialNo})</li>)}
                    {trail.sold.map((t, i) => <li key={`s${i}`}>{t.creditNote ? 'Returned on credit note' : 'Sold'} {day(t.date)} to <strong>{t.clientName || '-'}</strong>, {t.invoiceNumber} ({t.name})</li>)}
                    {!trail.sold.length && <li className="text-muted">No invoice line names it yet.</li>}
                  </ul>
                )}
              </div>
            )}
            <div className="glass-panel" style={{ padding: '1.25rem' }}>
              <h3 style={{ marginTop: 0, fontSize: '1rem' }}>💰 Top revenue producers<HelpButton title="Top revenue producers" doc="reports#top-products" size={16} /></h3>
              {bestSellers.length === 0 ? <p className="text-muted">No product data for this period.</p> : (
                <table className="data-table" style={{ marginBottom: 0 }}>
                  <thead><tr><th>Product</th><th style={{ textAlign: 'right' }}>Revenue</th><th style={{ textAlign: 'right' }}>Qty sold</th></tr></thead>
                  <tbody>
                    {bestSellers.map((p, i) => (
                      <tr key={i}>
                        <td className="font-medium" title={p.hsn ? `HSN ${p.hsn}` : ''}>{p.name}</td>
                        <td style={{ textAlign: 'right', color: '#059669', fontWeight: 600 }}>{formatCurrency(p.revenue, shownCurrency)}</td>
                        <td style={{ textAlign: 'right' }}>{p.qty}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="glass-panel" style={{ padding: '1.25rem' }}>
              <h3 style={{ marginTop: 0, fontSize: '1rem' }}>📦 Most units sold<HelpButton title="Most units sold" doc="reports#most-units" size={16} /></h3>
              {mostSoldByUnits.length === 0 ? <p className="text-muted">No product data.</p> : (
                <table className="data-table" style={{ marginBottom: 0 }}>
                  <thead><tr><th>Product</th><th style={{ textAlign: 'right' }}>Qty sold</th><th style={{ textAlign: 'right' }}>Txns</th></tr></thead>
                  <tbody>
                    {mostSoldByUnits.map((p, i) => (
                      <tr key={i}>
                        <td className="font-medium">{p.name}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{p.qty}</td>
                        <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{p.txns}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="glass-panel" style={{ padding: '1.25rem', gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>📋 All products ({productArr.length})<HelpButton title="All products" doc="reports#all-products" size={16} /></h3>
                <TableExport title="Product performance" filename={`Products-sold-${periodLabel}`} subtitle={exportSubtitle(['revenue before tax', groupFilter && `group: ${groupFilter}`].filter(Boolean).join(', '))}
                  headers={['Product', 'HSN', 'Qty sold', 'Revenue', 'Avg rate', 'Txns', 'Last sold']}
                  rows={[...productArr].sort((a, b) => b.revenue - a.revenue).map(p => [p.name, p.hsn || '', p.qty, r2(p.revenue), p.qty > 0 ? r2(p.revenue / p.qty) : 0, p.txns, p.lastSold || ''])} />
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ marginBottom: 0 }}>
                  <thead><tr>
                    <th>Product</th><th>HSN</th>
                    <th style={{ textAlign: 'right' }}>Qty sold</th>
                    <th style={{ textAlign: 'right' }}>Revenue</th>
                    <th style={{ textAlign: 'right' }}>Avg rate</th>
                    <th style={{ textAlign: 'right' }}>Txns</th>
                    <th>Last sold</th>
                  </tr></thead>
                  <tbody>
                    {productArr.sort((a, b) => b.revenue - a.revenue).map((p, i) => (
                      <tr key={i}>
                        <td className="font-medium">{p.name}</td>
                        <td className="text-muted" style={{ fontSize: '0.78rem' }}>{p.hsn || '—'}</td>
                        <td style={{ textAlign: 'right' }}>{p.qty}</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(p.revenue, shownCurrency)}</td>
                        <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{p.qty > 0 ? formatCurrency(p.revenue / p.qty, shownCurrency) : '—'}</td>
                        <td style={{ textAlign: 'right' }}>{p.txns}</td>
                        <td className="text-muted">{p.lastSold ? new Date(p.lastSold).toLocaleDateString('en-IN') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
