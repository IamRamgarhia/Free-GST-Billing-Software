import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Command, ExternalLink, HelpCircle, BookOpen } from 'lucide-react';
import { getAllBills, getAllClients, getAllProducts, getProfile } from '../store';
import { docsLink, trackedStock, belongsToProfile } from '../utils';
import { HOW_TO, VIEW_LABELS, matchHowTo, matchHelp, whereLabel } from '../utils/howTo';
import HELP_INDEX from '../utils/helpIndex.json';
import { openCustomiseMenu } from './MenuCustomise';
import { toast } from './Toast';
import HelpButton from './HelpButton';
import { spotlight } from '../utils/spotlight';
import { SETTINGS_ITEMS, tabName } from '../utils/settingsIndex';

/*
 * v1.10.86 - the quick search (Ctrl+K, and the "Search…" box),
 * moved out of App.jsx. Besides screens, Settings sections, invoices,
 * clients and products it now answers "How do I…" questions
 * (src/utils/howTo.js): Enter / click takes you there in the app, the Guide
 * button opens that part of the online guide. "Help pages" searches the
 * guide's page and section titles (src/utils/helpIndex.json).
 */

const openGuide = (doc) => window.open(docsLink(doc), '_blank', 'noopener,noreferrer');
const RECORDS_PER_KIND = 10;
const GUIDE_LABEL = 'Read the guide (opens in your browser, needs internet)';

export default function QuickSearch({
  onClose, navItems, topIds, updateInfo,
  onNewInvoice, onEditInvoice, onView, onSettings, onDarkMode, onShortcuts, onUpdate, onOpenDocs,
  onNewPurchase, onRecordPayment, onNewClient, onNewExpense, onCashEntry,
}) {
  const [query, setQuery] = useState('');
  const [idx, setIdx] = useState(0);
  const listRef = useRef(null);
  // v1.9.4 - invoices, clients and products, read each time the search opens.
  const [corpus, setCorpus] = useState({ bills: [], clients: [], products: [] });
  useEffect(() => {
    let live = true;
    Promise.all([
      getAllBills().catch(() => []), getAllClients().catch(() => []), getAllProducts().catch(() => []), getProfile().catch(() => null),
    ]).then(([bills, clients, products, profile]) => {
      // v1.10.90 - the open business's invoices only.
      const own = bills.filter((b) => belongsToProfile(b, profile));
      if (live) setCorpus({ bills: own.slice(0, 100), clients: clients.slice(0, 200), products: products.slice(0, 200) });
    });
    return () => { live = false; };
  }, []);

  // A screen switched off in Settings -> Features is not opened (App would
  // send it back to the Dashboard): Features opens instead, with a word why.
  const canOpen = (view) => view === 'settings' || view === 'support' || navItems.some((i) => i.id === view);
  const takeMeThere = ({ view, section, find, click, action }) => {
    if (action === 'customise-menu') openCustomiseMenu();
    else if (action === 'dark-mode') onDarkMode();
    else if (action === 'shortcuts') onShortcuts();
    if (!view) return;
    if (!canOpen(view)) {
      onSettings('section-modules');
      toast(`${VIEW_LABELS[view]} is switched off. Turn it on here, under Features.`, 'info', 6000);
      return;
    }
    if (action === 'new-invoice') onNewInvoice();
    else if (view === 'settings') onSettings(section);
    else onView(view);
    if (find || click) spotlight({ text: find || click, click: !!click, fallbackId: section });
    else if (section) spotlight({ id: section });
  };

  const actions = useMemo(() => {
    const acts = [{ label: 'New Invoice', hint: 'Ctrl+N', run: onNewInvoice }];
    // v1.10.88 - the other everyday jobs, when their screen is on.
    const on = (id) => navItems.some((i) => i.id === id);
    if (on('purchases') && onNewPurchase) acts.push({ label: 'New purchase bill', hint: 'Ctrl+Alt+N', run: onNewPurchase });
    if (on('receipts') && onRecordPayment) acts.push({ label: 'Record payment (new receipt)', run: onRecordPayment });
    // v1.10.88 - quick adds: a window over this screen (client, receipt), or
    // the screen with its form ready (expense, cash).
    if (on('clients') && onNewClient) acts.push({ label: 'New client', run: onNewClient });
    if (on('expenses') && onNewExpense) acts.push({ label: 'New expense', run: onNewExpense });
    if (on('cashbook') && onCashEntry) acts.push({ label: 'Cash in / out (cash book entry)', run: onCashEntry });
    if (on('reports')) acts.push({ label: 'Check my books', run: () => { onView('reports'); spotlight({ text: 'Check my books', click: true }); } });
    navItems.forEach((item) => {
      if (item.id !== 'new') acts.push({ label: `Go to ${item.label}`, run: item.onClick || (() => onView(item.id)) });
    });
    acts.push({ label: 'Go to Settings', run: () => onView('settings') });
    // v1.10.86 - 'Go to Control Panel' went: its jobs are Settings jumps (utils/settingsIndex.js).
    acts.push({ label: 'Go to Support & About', run: () => onView('support') });
    if (topIds.includes('guide')) acts.push({ label: 'Open the User Guide', run: onOpenDocs });
    acts.push({ label: 'Toggle dark mode', run: onDarkMode });
    acts.push({ label: 'Show keyboard shortcuts', hint: 'Ctrl+/', run: onShortcuts });
    if (updateInfo?.updateAvailable) acts.push({ label: `View update — v${updateInfo.latest}`, run: onUpdate });
    return acts;
  }, [navItems, topIds, updateInfo, onNewInvoice, onNewPurchase, onRecordPayment, onNewClient, onNewExpense, onCashEntry, onView, onOpenDocs, onDarkMode, onShortcuts, onUpdate]);

  const records = useMemo(() => ({
    // v1.10.5 - an invoice opens for editing, as a Dashboard row click does.
    invoices: corpus.bills.map((b) => ({
      name: b.invoiceNumber || '', label: `📄 ${b.invoiceNumber || 'INV-?'} — ${b.clientName || 'No client'}`,
      hint: b.invoiceDate ? new Date(b.invoiceDate).toLocaleDateString('en-IN') : '', run: () => onEditInvoice(b),
    })),
    clients: corpus.clients.map((c) => ({
      name: c.name || '', label: `👤 ${c.name} — client${c.gstin ? ' · GSTIN: ' + c.gstin : ''}`,
      hint: c.phone || c.email || '', run: () => onView('clients'),
    })),
    // v1.10.83 - a product result opens Products, so none while it is hidden.
    products: navItems.some((i) => i.id === 'inventory') ? corpus.products.map((p) => ({
      name: p.name || '', label: `📦 ${p.name} — product${p.hsn ? ' · HSN: ' + p.hsn : ''}`,
      hint: trackedStock(p) === null ? '' : trackedStock(p) + ' in stock', run: () => onView('inventory'),
    })) : [],
  }), [corpus, navItems, onEditInvoice, onView]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const has = (a) => !q || a.label.toLowerCase().includes(q);
    const screens = actions.filter(has);
    // v1.10.88 - the same list as the search box at the top of Settings.
    const settings = SETTINGS_ITEMS.filter((s) => !q || `${s.label} ${s.k || ''}`.toLowerCase().includes(q))
      .map((s) => ({ label: `⚙️ Settings → ${tabName(s.id)} → ${s.label}`, run: () => takeMeThere({ view: 'settings', section: s.id, find: s.find }) }));
    const howTo = matchHowTo(q).map((h) => ({
      label: h.q, sub: `Opens ${whereLabel(h.go)}`, guide: h.doc, how: true, run: () => takeMeThere(h.go),
    }));
    const shownDocs = new Set(howTo.map((h) => h.guide));
    const help = matchHelp(q, HELP_INDEX).filter((x) => !shownDocs.has(x.doc)).map((x) => ({
      label: x.title, sub: x.page, hint: 'Opens in your browser', doc: true, run: () => openGuide(x.doc),
    }));
    const recs = q ? [
      ['Invoices', records.invoices], ['Clients', records.clients], ['Products', records.products],
    ].map(([title, list]) => [title, list.filter(has).slice(0, RECORDS_PER_KIND)]) : [];
    // An invoice number or a name typed: the records come first.
    const exact = q && (/\d/.test(q) || recs.some(([, list]) => list.some((r) => r.name.toLowerCase().startsWith(q))));
    // Empty box: the popular questions first, so they are seen without scrolling.
    const main = q ? [['Screens', screens], ['How do I…', howTo], ['Settings', settings]]
      : [['How do I…', howTo], ['Screens', screens], ['Settings', settings]];
    const all = exact ? [...recs, ...main, ['Help pages', help]] : [...main, ...recs, ['Help pages', help]];
    return all.filter(([, items]) => items.length);
    // takeMeThere only uses the props listed via actions / records.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, actions, records, onSettings]);
  const flat = useMemo(() => groups.flatMap(([, items]) => items), [groups]);

  const run = (item) => { onClose(); item.run(); };
  const guide = (item) => { onClose(); openGuide(item.guide); };

  // Arrows / Enter / Esc; Shift+Enter on a "How do I…" row opens its guide.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, flat.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
      else if (e.key === 'Enter' && e.target?.tagName !== 'BUTTON') {
        e.preventDefault();
        const item = flat[idx];
        if (item) (e.shiftKey && item.guide ? guide : run)(item);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flat, idx, onClose]);
  useEffect(() => {
    listRef.current?.querySelector('[data-qs-on="1"]')?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  let n = -1;
  return (
    <div className="modal-overlay qs-overlay" onClick={onClose}>
      <div className="modal-content qs-panel" role="dialog" aria-label="Quick search" onClick={(e) => e.stopPropagation()}>
        <div className="qs-head">
          <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input autoFocus type="text" placeholder="Search, or ask: how do I…" aria-label="Search, or ask how do I"
            value={query} onChange={(e) => { setQuery(e.target.value); setIdx(0); }}
            className="form-input qs-input" />
          <button title="Close the search" type="button" className="qs-esc" onClick={onClose} aria-label="Close">Esc</button>
        </div>
        <div className="qs-list" ref={listRef}>
          {flat.length === 0 && (
            <p className="qs-empty">
              Nothing matches "{query}". Try fewer words, or <button title="Search the user guide instead" type="button" className="qs-link" onClick={() => { onClose(); onOpenDocs(); }}>search the user guide</button>.
            </p>
          )}
          {groups.map(([title, items]) => (
            <div key={title} role="group" aria-label={title}>
              <div className="qs-group">{title}</div>
              {items.map((a) => {
                n += 1;
                const i = n;
                const on = i === idx;
                return (
                  <div key={`${title}-${a.label}`} className={`qs-row${on ? ' qs-row-on' : ''}`} data-qs-on={on ? '1' : '0'} onMouseEnter={() => setIdx(i)}>
                    <button title={a.doc ? 'Open this page of the user guide in your browser' : a.how ? 'Take me to the place where this is done' : 'Open this'} type="button" className="qs-main" onClick={() => run(a)}>
                      {a.how && <HelpCircle size={15} className="qs-icon" />}
                      {a.doc && <BookOpen size={15} className="qs-icon" />}
                      <span className="qs-text">
                        <span className="qs-label">{a.label}</span>
                        {a.sub && <span className="qs-sub">{a.sub}</span>}
                      </span>
                      {a.hint && <span className="qs-hint">{a.hint}</span>}
                    </button>
                    {a.guide && (
                      <button type="button" className="qs-guide" onClick={() => guide(a)} title={GUIDE_LABEL} aria-label={`${a.label} ${GUIDE_LABEL}`}>
                        Guide <ExternalLink size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="qs-foot">
          <span><Command size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} /><span className="qs-keys">↑↓ move · Enter open · Shift+Enter guide · </span>{HOW_TO.length} how-to answers <HelpButton title="Quick search" doc="shortcuts#command-palette" size={16} /></span>
          <button title="See all keyboard shortcuts" type="button" className="qs-link" onClick={() => { onClose(); onShortcuts(); }}>All shortcuts (Ctrl+/)</button>
        </div>
      </div>
    </div>
  );
}
