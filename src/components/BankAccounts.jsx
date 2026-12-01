// v1.10.88 (#245, #148, #189) - Cash & bank -> Accounts: cash in hand and
// each bank account (the payment accounts in Settings) with its balance and
// opening balance; Move money (cash to bank, bank to cash, bank to bank, the
// owner's money in and out); and the ledger of one account for a period,
// each line opening the screen it was made on. The maths is utils/accounts.js.
import { useState, useEffect } from 'react';
import { Banknote, Landmark, ArrowLeftRight, ExternalLink, Edit3 } from 'lucide-react';
import { getAllBankStatements, saveTransfer, deleteTransfer } from '../store';
import { formatCurrency, localToday, parseLocalDate } from '../utils';
import { balancesOn, accountLedger, statementCounts, defaultBankId, CASH, NO_BANK } from '../utils/accounts';
import { validateTransfer } from '../utils/transfers';
import { periodRange } from '../utils/cashBook';
import { useMoneyBook } from './useMoneyBook';
import { toast } from './Toast';
import { toastUndo } from './undoToast';
import { confirmAction } from './ConfirmModal';
import HelpButton from './HelpButton';
import PageHeader from './PageHeader';
import TableExport from './TableExport';
import EditDialog from './EditDialog';

const PERIODS = [['month', 'This month'], ['lastMonth', 'Last month'], ['fy', 'This financial year'], ['all', 'All dates'], ['custom', 'Choose dates']];
const SOURCE_SCREEN = { receipts: 'Receipts', dashboard: 'the Dashboard', expenses: 'Expenses', purchases: 'Purchases' };
const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// What Move money can do, and the transfer kind each saves as.
const MOVES = [
  ['deposit', 'Cash to bank (deposit)', 'transfer'],
  ['withdraw', 'Bank to cash (withdrawal)', 'transfer'],
  ['bank2bank', 'Bank to bank', 'transfer'],
  ['capital', 'Owner put money in', 'capital'],
  ['drawings', 'Owner took money out', 'drawings'],
];
const moveOf = (t) => (t.kind !== 'transfer' ? t.kind : t.from === CASH ? 'deposit' : t.to === CASH ? 'withdraw' : 'bank2bank');

// The From / To a kind of move starts with.
function startFor(what, banks) {
  const bank = defaultBankId(banks);
  const other = banks.find((b) => b.id !== bank)?.id || bank;
  return {
    deposit: { from: CASH, to: bank }, withdraw: { from: bank, to: CASH }, bank2bank: { from: bank, to: other },
    capital: { from: '', to: CASH }, drawings: { from: CASH, to: '' },
  }[what];
}

function AccountSelect({ id, label, value, options, onChange }) {
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>{label}</label>
      <select id={id} className="form-input" value={value} onChange={(e) => onChange(e.target.value)} title={label}>
        {options.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </div>
  );
}

// Move money: a new entry, or one being changed (`entry`).
function MoveDialog({ entry, accounts, profile, onSaved, onDeleted, onClose }) {
  const usable = accounts.filter((a) => a.active || (entry && (a.id === entry.from || a.id === entry.to)));
  const banks = usable.filter((a) => a.kind === 'bank');
  const [form, setForm] = useState(() => (entry
    ? { what: moveOf(entry), from: entry.from || '', to: entry.to || '', amount: String(entry.amount), date: entry.date, note: entry.note || '' }
    : { what: 'deposit', ...startFor('deposit', banks), amount: '', date: localToday(), note: '' }));
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const pickWhat = (what) => setForm((f) => ({ ...f, what, ...startFor(what, banks) }));
  const choices = MOVES.filter(([id]) => id !== 'bank2bank' || banks.length > 1);
  const save = async () => {
    const t = {
      ...(entry ? { id: entry.id, createdAt: entry.createdAt } : {}),
      kind: MOVES.find(([id]) => id === form.what)[2],
      date: form.date, amount: Number(form.amount), from: form.from, to: form.to, note: form.note,
      ownerGstin: entry ? entry.ownerGstin || '' : profile?.gstin || '',
      ownerName: entry ? entry.ownerName || '' : profile?.businessName || '',
    };
    const problem = validateTransfer(t);
    if (problem) { toast(problem, 'warning'); return; }
    setSaving(true);
    try {
      onSaved(await saveTransfer(t));
      toast(entry ? 'Entry updated' : `${MOVES.find(([id]) => id === form.what)[1]}: ${formatCurrency(t.amount)} saved`, 'success');
      onClose();
    } catch (err) {
      toast(err?.message && err.status === 400 ? err.message : 'Could not save. Try again.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const remove = entry ? async () => { if (await onDeleted(entry)) onClose(); } : undefined;
  const fromList = form.what === 'deposit' ? usable.filter((a) => a.id === CASH) : form.what === 'drawings' ? usable : banks;
  const toList = form.what === 'withdraw' ? usable.filter((a) => a.id === CASH) : form.what === 'capital' ? usable : banks;
  return (
    <EditDialog title={entry ? 'Change money moved' : 'Move money'} help="cash-book#move-money" onClose={onClose} onSave={save} onDelete={remove} saving={saving}>
      <div className="ed-grid">
        <div className="form-group ed-wide">
          <label className="form-label" htmlFor="move-what">What happened</label>
          <select id="move-what" className="form-input" value={form.what} onChange={(e) => pickWhat(e.target.value)} title="Choose what kind of money movement this is">
            {choices.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        {form.what !== 'capital' && <AccountSelect id="move-from" label="Out of" value={form.from} options={fromList} onChange={(v) => set('from', v)} />}
        {form.what !== 'drawings' && <AccountSelect id="move-to" label="Into" value={form.to} options={toList} onChange={(v) => set('to', v)} />}
        <div className="form-group">
          <label className="form-label" htmlFor="move-amount">Amount *</label>
          <input id="move-amount" type="number" inputMode="decimal" min="0" step="0.01" className="form-input" placeholder="0.00" data-autofocus
            value={form.amount} onChange={(e) => set('amount', e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="move-date">Date *</label>
          <input id="move-date" type="date" className="form-input" value={form.date} onChange={(e) => set('date', e.target.value)} />
        </div>
        <div className="form-group ed-wide">
          <label className="form-label" htmlFor="move-note">Note</label>
          <input id="move-note" type="text" className="form-input" maxLength={300} placeholder="Optional, e.g. deposit slip no." value={form.note} onChange={(e) => set('note', e.target.value)} />
        </div>
      </div>
    </EditDialog>
  );
}

// An account's balance as on a date. Money of the account dated before it
// is taken as already in this balance.
function OpeningDialog({ account, entry, profile, onSaved, onDeleted, onClose }) {
  const [amount, setAmount] = useState(entry ? String(entry.amount) : '');
  const [date, setDate] = useState(entry?.date || localToday());
  const [saving, setSaving] = useState(false);
  const save = async () => {
    const t = {
      ...(entry ? { id: entry.id, createdAt: entry.createdAt, note: entry.note || '' } : {}),
      kind: 'opening', to: account.id, date, amount: String(amount).trim() === '' ? NaN : Number(amount),
      ownerGstin: entry ? entry.ownerGstin || '' : profile?.gstin || '',
      ownerName: entry ? entry.ownerName || '' : profile?.businessName || '',
    };
    const problem = validateTransfer(t);
    if (problem) { toast(problem, 'warning'); return; }
    setSaving(true);
    try {
      onSaved(await saveTransfer(t));
      toast(`Opening balance of ${account.name} saved`, 'success');
      onClose();
    } catch (err) {
      toast(err?.message && err.status === 400 ? err.message : 'Could not save. Try again.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const remove = entry ? async () => { if (await onDeleted(entry)) onClose(); } : undefined;
  return (
    <EditDialog title={`Opening balance: ${account.name}`} help="cash-book#account-opening" onClose={onClose} onSave={save} onDelete={remove} saving={saving}>
      <div className="ed-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="open-amount">Balance *</label>
          <input id="open-amount" type="number" inputMode="decimal" step="0.01" className="form-input" placeholder="0.00" data-autofocus
            value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="open-date">As on *</label>
          <input id="open-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <p className="text-muted ed-wide" style={{ margin: 0, fontSize: '0.8rem' }}>
          The money in this account at the start of that day, as your {account.kind === 'cash' ? 'cash drawer' : 'passbook or bank statement'} shows it. Payments of this account dated before it are taken as already in it. Overdrawn? Type the amount with a minus.
        </p>
      </div>
    </EditDialog>
  );
}

export default function BankAccounts({ tabs, onOpenView }) {
  const { book, lines, patch } = useMoneyBook();
  const [statements, setStatements] = useState([]);
  const [moving, setMoving] = useState(null); // {} = new, or the transfer being changed
  const [opening, setOpening] = useState(null); // the account whose opening balance is open
  const [selected, setSelected] = useState(CASH);
  const [period, setPeriod] = useState('month');
  const [custom, setCustom] = useState(() => periodRange('month'));
  useEffect(() => { getAllBankStatements().then((s) => setStatements(s || [])).catch(() => {}); }, []);
  if (!book) return <div className="dashboard-container"><PageHeader title="Cash & bank" extras={tabs} /><div className="glass-panel p-4">Loading…</div></div>;

  const { profile, accounts } = book;
  const transfers = book.records.transfers;
  const balances = balancesOn(lines, accounts, localToday()).filter((a) => a.active || Math.abs(a.balance) >= 0.005);
  const account = accounts.find((a) => a.id === selected) || accounts[0];
  const range = period === 'custom' ? custom : periodRange(period);
  const ledger = accountLedger(lines, account.id, range);
  const periodLabel = period === 'custom'
    ? [range.from && `from ${showDate(range.from)}`, range.to && `to ${showDate(range.to)}`].filter(Boolean).join(' ') || 'All dates'
    : PERIODS.find(([k]) => k === period)[1];
  const openingOf = (id) => transfers.filter((t) => t.kind === 'opening' && t.to === id).sort((a, b) => b.date.localeCompare(a.date))[0] || null;

  const saved = (t) => patch('transfers', (prev) => [...prev.filter((x) => x.id !== t.id), t]);
  const removeTransfer = async (t) => {
    const ok = await confirmAction({
      title: t.kind === 'opening' ? 'Delete this opening balance?' : 'Delete this entry?',
      message: `${formatCurrency(Math.abs(t.amount))} on ${showDate(t.date)} is removed, and the balances change by that much.`,
      confirmLabel: 'Delete', tone: 'danger',
    });
    if (!ok) return false;
    try {
      await deleteTransfer(t.id);
      patch('transfers', (prev) => prev.filter((x) => x.id !== t.id));
      // v1.10.88 - Undo saves it again as it was (same id).
      toastUndo(`${t.kind === 'opening' ? 'Opening balance' : 'Entry'} of ${formatCurrency(Math.abs(t.amount))} deleted`, async () => saved((await saveTransfer(t)) || t));
      return true;
    } catch {
      toast('Could not delete. Try again.', 'error');
      return false;
    }
  };
  const openLine = (l) => {
    if (l.source !== 'transfer') { onOpenView?.(l.view); return; }
    if (l.kind === 'opening') setOpening(accounts.find((a) => a.id === l.accountId) || account);
    else setMoving(l.transfer);
  };

  const exportRows = [
    ...(range.from ? [[range.from, 'Opening balance (brought forward)', '', '', '', ledger.opening]] : []),
    ...ledger.rows.map((l) => [l.date, [l.name || l.label, l.note].filter(Boolean).join(' · '), l.source === 'own' ? 'Cash book' : l.label, l.type === 'in' ? r2(l.amount) : '', l.type === 'out' ? r2(l.amount) : '', l.balance]),
    ['', 'Closing balance', '', ledger.totals.in, ledger.totals.out, ledger.closing],
  ];
  const muted = { color: 'var(--text-muted)', fontSize: '0.8rem' };
  const money = (type) => ({ textAlign: 'right', fontWeight: 600, color: type === 'in' ? 'var(--success)' : 'var(--danger)', whiteSpace: 'nowrap' });

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Cash & bank"
        help={{ title: 'Cash & bank accounts', doc: 'cash-book#accounts' }}
        subtitle="Cash in hand and each bank account, money moved between them, and their ledgers"
        extras={tabs}
        primary={<button type="button" className="btn btn-primary" onClick={() => setMoving({})} title="Record cash put in the bank, cash taken out, a bank-to-bank transfer, or the owner's money in or out"><ArrowLeftRight size={18} /> Move money</button>}
      />

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        {balances.map((a) => {
          const counts = a.kind === 'bank' ? statementCounts(statements, a) : null;
          const open = openingOf(a.id);
          return (
            <div className="stat-card" key={a.id}>
              <div className={`stat-icon ${a.kind === 'cash' ? 'stat-icon-green' : 'stat-icon-blue'}`}>{a.kind === 'cash' ? <Banknote size={22} /> : <Landmark size={22} />}</div>
              <div style={{ minWidth: 0 }}>
                <p className="stat-label">{a.name}</p>
                <h2 className="stat-value" style={{ color: a.balance < 0 ? 'var(--danger)' : undefined }}>{formatCurrency(a.balance)}</h2>
                <div style={muted}>
                  {a.id === NO_BANK
                    ? 'Add your bank accounts in Settings, Payment accounts'
                    : (
                      <button type="button" className="link-btn" style={{ fontSize: '0.8rem' }}
                        onClick={() => setOpening(a)} title="The money in this account on the day you start keeping it here">
                        {open ? `Opening ${formatCurrency(open.amount)} on ${showDate(open.date)}` : 'Set opening balance'}
                      </button>
                    )}
                  {counts && <div title="Lines of your bank statement in Bank matching">Statement: {counts.done} matched, {counts.open} to match</div>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {moving && <MoveDialog key={moving.id || 'new'} entry={moving.id ? moving : null} accounts={accounts} profile={profile} onSaved={saved} onDeleted={removeTransfer} onClose={() => setMoving(null)} />}
      {opening && <OpeningDialog key={opening.id} account={opening} entry={openingOf(opening.id)} profile={profile} onSaved={saved} onDeleted={removeTransfer} onClose={() => setOpening(null)} />}

      <div className="glass-panel p-4 mb-6">
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="filter-select" value={account.id} onChange={(e) => setSelected(e.target.value)} aria-label="Account" title="Choose the account to see its ledger">
            {accounts.filter((a) => a.active || balances.some((b) => b.id === a.id)).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select className="filter-select" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Dates" title="Choose the dates of the ledger">
            {PERIODS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
          {period === 'custom' && (
            <>
              <input type="date" className="form-input" style={{ width: 'auto' }} value={custom.from} aria-label="From" title="From"
                onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
              <input type="date" className="form-input" style={{ width: 'auto' }} value={custom.to} aria-label="To" title="To"
                onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
            </>
          )}
          <HelpButton title="An account's ledger" doc="cash-book#ledger" size={16} />
        </div>
      </div>

      <div className="glass-panel">
        <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3>{account.name} · {periodLabel} <span style={muted}>· In {formatCurrency(ledger.totals.in)} · Out {formatCurrency(ledger.totals.out)}</span></h3>
          <TableExport title={`Ledger: ${account.name}`} filename={`Ledger-${account.name}-${periodLabel}`}
            subtitle={[profile?.businessName, periodLabel].filter(Boolean).join(', ')}
            headers={['Date', 'Details', 'From', 'Money in', 'Money out', 'Balance']} rows={ledger.rows.length || range.from ? exportRows : []} />
        </div>
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: '680px' }}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Details</th>
                <th style={{ textAlign: 'right' }}>Money in</th>
                <th style={{ textAlign: 'right' }}>Money out</th>
                <th style={{ textAlign: 'right' }}>Balance</th>
              </tr>
            </thead>
            <tbody>
              {range.from && (
                <tr style={muted}>
                  <td>{showDate(range.from)}</td>
                  <td colSpan={3} style={{ fontStyle: 'italic' }}>Opening balance (brought forward)</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(ledger.opening)}</td>
                </tr>
              )}
              {ledger.rows.length === 0 && (
                <tr><td colSpan={5} className="text-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>Nothing in these dates.</td></tr>
              )}
              {ledger.rows.map((l) => (
                <tr key={l.key}>
                  <td className="text-muted" style={{ whiteSpace: 'nowrap' }}>{showDate(l.date)}</td>
                  <td style={{ whiteSpace: 'normal', wordBreak: 'break-word', maxWidth: 360 }}>
                    <div className="font-medium">{l.name || l.label || (l.type === 'in' ? 'Money in' : 'Money out')}</div>
                    {(l.note || l.category) && <div style={muted}>{[l.category, l.note].filter(Boolean).join(' · ')}</div>}
                    {l.source !== 'own' && (
                      <button type="button" className="type-badge" onClick={() => openLine(l)}
                        title={l.source === 'transfer' ? 'Change or delete this entry' : `Made on ${SOURCE_SCREEN[l.view]}: open it there`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', border: '1px dashed var(--border-color)', marginTop: 2 }}>
                        {l.source === 'transfer' ? <>Change <Edit3 size={11} /></> : <>{l.label} <ExternalLink size={11} /></>}
                      </button>
                    )}
                  </td>
                  <td style={money('in')}>{l.type === 'in' ? formatCurrency(l.amount) : ''}</td>
                  <td style={money('out')}>{l.type === 'out' ? formatCurrency(l.amount) : ''}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: l.balance < 0 ? 'var(--danger)' : undefined }}>{formatCurrency(l.balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 'bold', borderTop: '2px solid var(--border)' }}>
                <td colSpan={2}>Closing balance</td>
                <td style={money('in')}>{formatCurrency(ledger.totals.in)}</td>
                <td style={money('out')}>{formatCurrency(ledger.totals.out)}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatCurrency(ledger.closing)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
