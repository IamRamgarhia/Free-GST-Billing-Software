import { useState, useEffect, Fragment } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { FEATURE_GROUPS, MENU_ITEMS, isModuleEnabled, belongsToProfile } from '../utils';
import { BUSINESS_TYPES, businessTypeById, applyBusinessType, featureChanges, moduleLabel, orderedMenu, moveMenuItem, invoiceDefaultsForType, printStyleForType } from '../utils/businessTypes';
import { getPrintSettings, savePrintSettings, PRINT_SETTINGS_EVENT } from '../utils/printSettings';
import { menuGroups, normalOrder, stepGroup, hiddenItems } from '../utils/menuGroups';
import { openCustomiseMenu } from './MenuCustomise';
import { getEnabledModules, setEnabledModules, getBusinessType, setBusinessType, getMenuOrder, setMenuOrder, onMenuChanged, setMenuClosed, getMenuHidden, setMenuHidden, getAllRecurring, getProfile, patchInvoiceDefaults, getPriceLevelNames, setPriceLevelNames, applyTypeTerms } from '../store';
import { BUSINESS_SETTINGS_EVENT } from '../utils/businessSwitch';
import { PriceLevelNames } from './PriceLevelFields';
import { levelNameProblem } from '../utils/listCsv';
import { toast } from './Toast';
import HelpButton from './HelpButton';
import SettingsFold from './SettingsFold';

// v1.10.83 - Settings → Business type and Settings → Features.
// Both only change what is shown; nothing is ever deleted.
//
// Asked for: "just checkbox and save button to apply". Ticking, the arrows
// and picking a business type only change a draft; the page's one
// "Save all changes" bar applies it (and lists it as unsaved until then,
// like the Company form). The sidebar follows the saved copy only.
// v1.10.90 - a feature switch and the menu arrows now work at once and say
// what changed and where to find it (asked for: "easy to enable disable ...
// so they know what they are doing"). Business type and price level names
// still wait for Save all changes.

// What a switch just did, in words: where the screen is now, or that it went.
export const switchMessage = (id, on, order, hidden = []) => {
  const label = moduleLabel(id);
  const item = MENU_ITEMS.find((m) => m.module === id && !m.core);
  if (!on) return `${label} is off${item ? ': it left the menu' : ''}. Nothing is deleted; switch it on again any time.`;
  if (!item) return `${label} is on.`;
  if (hidden.includes(item.id)) return `${label} is on, but taken out of the menu in Customise menu: put it back there, or find it with Ctrl+K.`;
  const group = item.section === 'main' ? menuGroups(order).find((g) => g.items.includes(item.id))?.label : '';
  const where = group ? `under ${group} in the menu` : item.section === 'bottom' ? 'at the bottom of the menu' : item.section === 'top' ? 'at the top right' : 'in the menu';
  return `${label} is on: find it ${where}.`;
};

const muted = { fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 };
// v1.10.85 - levels: the price level names (shown under Price levels).
const readSaved = () => ({ modules: getEnabledModules(), type: getBusinessType(), order: getMenuOrder(), levels: getPriceLevelNames() });
// v1.10.86 - groups included (utils/menuGroups.js).
const orderKey = (order) => normalOrder(order).join();

// Draft + saved copy for both tabs. SettingsView adds `unsaved` to its bar
// and calls save() / discard() from "Save all changes" / "Discard".
export function useFeatureDraft() {
  const [saved, setSaved] = useState(readSaved);
  const [draft, setDraft] = useState(saved);
  const changes = featureChanges(saved.modules, draft.modules);
  const typeChanged = draft.type !== saved.type;
  const levelsChanged = draft.levels.join('|') !== saved.levels.join('|');
  const featuresChanged = changes.turnOn.length > 0 || changes.turnOff.length > 0 || orderKey(draft.order) !== orderKey(saved.order) || levelsChanged;
  const unsaved = [typeChanged && 'Business type', featuresChanged && 'Features'].filter(Boolean);
  const save = () => {
    // v1.10.85 - a level name that would clash in the Products CSV is refused.
    const levelProblem = isModuleEnabled('priceLevels', draft.modules) ? levelNameProblem(draft.levels) : '';
    if (featuresChanged && levelProblem) { toast(`Features not saved. ${levelProblem}`, 'error'); return; }
    if (featuresChanged) {
      setEnabledModules(draft.modules); setMenuOrder(draft.order); setPriceLevelNames(draft.levels);
      // v1.10.86 - Reset menu also opens every group and shows every item.
      if (!draft.order.length && orderKey(saved.order) !== orderKey([])) { setMenuClosed([]); setMenuHidden([]); }
    }
    if (typeChanged && draft.type) {
      setBusinessType(draft.type);
      patchInvoiceDefaults(invoiceDefaultsForType(draft.type, saved.type));
      // v1.10.86 - one Business type picker: it also sets the print style
      // (Print & PDF shows which) and rewords the starting Standard Terms.
      savePrintSettings(printStyleForType(getPrintSettings(), draft.type));
      window.dispatchEvent(new Event(PRINT_SETTINGS_EVENT));
      applyTypeTerms(draft.type).catch(() => {});
    }
    setSaved(draft);
    toast('Features saved. The menu now shows your choices.', 'success');
  };
  const discard = () => setDraft(saved);
  // v1.10.90 - switches apply at once. `canApply` is false for a business that is
  // added but not saved yet (its features would change the previous one's).
  // `draftOf` gives the draft's switches after the change (by default the same).
  const applyModules = (modules, canApply, message, draftOf = () => modules) => {
    if (!canApply) { toast('Save the new business first: each business keeps its own features.', 'warning', 6000); return; }
    setEnabledModules(modules);
    setSaved((sv) => ({ ...sv, modules }));
    setDraft((d) => ({ ...d, modules: draftOf(d.modules) }));
    toast(message, 'success', 6000);
  };
  const apply = (id, canApply = true) => {
    const on = !isModuleEnabled(id, draft.modules);
    // A business type picked but not saved keeps its draft: only this switch changes in it.
    applyModules({ ...saved.modules, [id]: on }, canApply, switchMessage(id, on, saved.order, hiddenItems(getMenuHidden())),
      (dm) => ({ ...dm, [id]: on }));
  };
  const applyOrder = (order) => {
    setMenuOrder(order);
    if (!order.length) { setMenuClosed([]); setMenuHidden([]); } // Reset menu also opens every group and shows every item
    setSaved((sv) => ({ ...sv, order }));
    setDraft((d) => ({ ...d, order }));
  };
  // v1.10.86 - the menu can now be arranged in Customise menu; this list follows
  // it straight away, unless the order here has unsaved changes of its own.
  useEffect(() => onMenuChanged(() => {
    const order = getMenuOrder();
    if (orderKey(order) === orderKey(saved.order)) return;
    if (orderKey(draft.order) === orderKey(saved.order)) setDraft(d => ({ ...d, order }));
    setSaved(sv => ({ ...sv, order }));
  }), [saved.order, draft.order]);
  // v1.10.89 (#279) - another business opened: show its type and features. What
  // is ticked but not saved stays when they are the same (a business just added).
  useEffect(() => {
    const reload = () => {
      const now = readSaved();
      if (JSON.stringify(now) === JSON.stringify(saved)) return;
      setSaved(now);
      setDraft(now);
    };
    window.addEventListener(BUSINESS_SETTINGS_EVENT, reload);
    return () => window.removeEventListener(BUSINESS_SETTINGS_EVENT, reload);
  }, [saved]);
  return { draft, setDraft, saved, changes, unsaved, save, discard, apply, applyModules, applyOrder };
}

// Recurring invoices are made by the server (server.js processDueRecurring)
// whether or not the Recurring screen is shown, so say so where it is hidden.
function useActiveRecurringCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    // v1.10.90 - the open business's only: each business has its own features.
    Promise.all([getAllRecurring(), getProfile().catch(() => null)])
      .then(([list, prof]) => setCount((list || []).filter(t => t && t.active !== false && belongsToProfile(t, prof)).length)).catch(() => {});
  }, []);
  return count;
}
const recurringNote = (n) => `You have ${n} recurring invoice${n === 1 ? '' : 's'}; ${n === 1 ? 'it keeps' : 'they keep'} being made while Recurring is hidden. Pause ${n === 1 ? 'it' : 'them'} on the Recurring screen to stop.`;

// "Not saved yet: Turn on … Turn off …" - shown on both tabs while the draft differs.
function PendingChanges({ features }) {
  if (!features.unsaved.length) return null;
  const { turnOn, turnOff } = features.changes;
  return (
    <div className="notice notice-warn" style={{ fontSize: '0.8rem', margin: '0.85rem 0' }}>
      <div>
        <div><strong>Not saved yet.</strong> Click <strong>Save all changes</strong> at the bottom to apply.</div>
        {turnOn.length > 0 && <div>Turn on: {turnOn.map(moduleLabel).join(', ')}</div>}
        {turnOff.length > 0 && <div>Turn off: {turnOff.map(moduleLabel).join(', ')}</div>}
        <div style={{ opacity: 0.85 }}>Nothing is deleted; this only changes what you see.</div>
      </div>
    </div>
  );
}

export function BusinessTypePanel({ features }) {
  const { draft, setDraft, saved } = features;
  const choose = (type) => setDraft({ ...draft, type: type.id, modules: applyBusinessType(type.id, draft.modules) });
  const chosen = businessTypeById(saved.type);
  return (
    <div id="section-biztype" className="glass-panel p-6 mb-6" style={{ order: 1 }}>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Business type <HelpButton title="Business type" doc="settings#business-type" size={16} style={{ marginLeft: 6 }} /></h3>
      <p className="settings-lead" style={{ marginBottom: '0.35rem' }}>
        Pick what kind of business this is: the app then shows the screens, print style and terms that kind of business needs. Nothing changes until you save.
      </p>
      <p className="save-note">Click Save all changes at the bottom. Each business keeps its own type.</p>
      <p style={{ fontSize: '0.85rem', margin: '0.85rem 0' }}>
        Your business type: <strong>{chosen ? chosen.label : 'Not chosen yet'}</strong>
      </p>
      {!chosen && draft.type === saved.type && (
        <div className="notice notice-info" style={{ fontSize: '0.8rem', marginBottom: '0.85rem' }}>
          Pick one below so the menu shows only what you use. Your current switches stay exactly as they are until you pick and save.
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.6rem' }}>
        {BUSINESS_TYPES.map(type => (
          <button title={`Pick ${type.label} as your business type`} key={type.id} type="button" onClick={() => choose(type)}
            className={`type-chip ${draft.type === type.id ? 'type-chip-active' : ''}`}
            aria-pressed={draft.type === type.id}
            style={{ textAlign: 'left', padding: '0.7rem 0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.2rem' }}>
            <span style={{ fontWeight: 600 }}>{type.label}</span>
            <span style={{ fontSize: '0.72rem', fontWeight: 400, opacity: 0.85 }}>{type.hint}</span>
          </button>
        ))}
      </div>
      <PendingChanges features={features} />
    </div>
  );
}

// v1.10.90 (easy settings) - the Features tab's groups, by what a switch is
// for. A module not listed here (a new one) goes in the last group, Extras.
const PURPOSES = [
  { id: 'billing', label: 'Billing', lead: 'Documents and extra boxes on your invoices.', mods: ['counter', 'receipts', 'recurring', 'phoneFirst', 'cashSaleDefault', 'upiQr', 'pastPrices', 'salesOrders', 'priceLevels', 'freeQty', 'sizeBilling'] },
  { id: 'stock', label: 'Stock', lead: 'Products, buying from suppliers and what is in stock.', mods: ['inventory', 'purchases', 'purchaseOrders', 'barcodes', 'batches', 'manufacturing', 'returnsRto'] },
  { id: 'money', label: 'Money', lead: 'Expenses, cash and bank, and reports.', mods: ['expenses', 'cashBook', 'reports', 'costCentres'] },
  { id: 'staff', label: 'Staff and work', lead: 'People who work for you, agents, and work done by others.', mods: ['staff', 'agents', 'jobWork'] },
  { id: 'gst', label: 'GST and tax', lead: 'GST returns, e-way bills, e-invoices, TDS and income tax.', mods: ['gstReturns', 'gstr2b', 'ewayBill', 'einvoice', 'tdsTcs', 'incomeTax'] },
  { id: 'extras', label: 'Extras', lead: 'Buttons at the top right, the help and Google Drive.', mods: ['notifications', 'darkMode', 'phoneButton', 'offlineButton', 'guide', 'googleDrive'] },
];

// v1.10.90 - an on/off switch (the same one as Customise menu) that works at once.
function Check({ id, label, help, modules, onToggle, note }) {
  const on = isModuleEnabled(id, modules);
  return (
    <label data-feature={id} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.8rem', cursor: 'pointer', flex: 1, minWidth: 0 }}>
      <span className="mc-switch" style={{ marginTop: 1 }}>
        <input type="checkbox" role="switch" checked={on} onChange={() => onToggle(id)} aria-label={`${label}: ${on ? 'on' : 'off'}`} />
        <span className="mc-switch-track" aria-hidden="true" />
      </span>
      <span>
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span style={{ ...muted, marginLeft: '0.4rem', fontWeight: 600, color: on ? 'var(--success, #15803d)' : 'var(--text-muted)' }}>{on ? 'On' : 'Off'}</span>
        {help && <span style={{ ...muted, display: 'block' }}>{help}</span>}
        {!on && note && <span style={{ ...muted, display: 'block', color: 'var(--warn-text)' }}>{note}</span>}
      </span>
    </label>
  );
}

export function FeaturesPanel({ features, regionMode, canApply = true }) {
  const { draft, setDraft, saved } = features;
  const recurring = useActiveRecurringCount();
  // v1.10.86 - items taken out of the menu in Customise menu (menu only, the
  // switch here stays as it is); redrawn when that window changes them.
  const [, setMenuTick] = useState(0);
  useEffect(() => onMenuChanged(() => setMenuTick(t => t + 1)), []);
  const menuHidden = hiddenItems(getMenuHidden());
  const notes = { recurring: recurring > 0 ? recurringNote(recurring) : '' };
  const type = businessTypeById(draft.type);

  // v1.10.90 - each of these works at once (see switchMessage).
  const toggle = (id) => features.apply(id, canApply);
  const move = (id, dir) => features.applyOrder(moveMenuItem(draft.order, id, dir));
  const reset = () => {
    const modules = type ? applyBusinessType(type.id, saved.modules) : {};
    const { turnOn, turnOff } = featureChanges(saved.modules, modules);
    if (!turnOn.length && !turnOff.length) { toast('Already the usual set: nothing changed.', 'info'); return; }
    features.applyModules(modules, canApply, [turnOn.length && `Switched on: ${turnOn.map(moduleLabel).join(', ')}.`,
      turnOff.length && `Switched off: ${turnOff.map(moduleLabel).join(', ')}.`, 'Nothing is deleted.'].filter(Boolean).join(' '));
  };

  // Data-driven: every module in FEATURE_GROUPS and every item in MENU_ITEMS
  // shows up here, so a module added later needs no change to this screen.
  const menu = orderedMenu(draft.order);
  const menuModules = FEATURE_GROUPS.find(g => g.id === 'menu')?.modules || [];
  const moveGroup = (id, dir) => features.applyOrder(stepGroup(draft.order, id, dir));
  // v1.10.86 - the top part in its groups; an item's arrows go on into the
  // next group at the end of one, as in Customise menu.
  const groups = menuGroups(draft.order);
  const renderSection = (section, title) => (
    <div className="surface-card">
      <div style={{ fontWeight: 600, fontSize: '0.82rem', marginBottom: '0.5rem' }}>{title}</div>
      {section === 'main' ? groups.map((g, gi) => (
        <div key={g.id} data-menu-group={g.id} style={{ marginTop: gi ? '0.85rem' : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
            <span style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
              <button type="button" className="icon-btn" disabled={gi === 0} onClick={() => moveGroup(g.id, -1)}
                aria-label={`Move the ${g.label} group up`} title="Move the group up" style={{ padding: 2 }}><ChevronUp size={16} /></button>
              <button type="button" className="icon-btn" disabled={gi === groups.length - 1} onClick={() => moveGroup(g.id, 1)}
                aria-label={`Move the ${g.label} group down`} title="Move the group down" style={{ padding: 2 }}><ChevronDown size={16} /></button>
            </span>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>{g.label}</span>
          </div>
          {g.items.length ? renderItems(g.items.map(id => menu.find(m => m.id === id))) : <div style={{ ...muted, marginLeft: '2.6rem' }}>Empty: move an item here with the arrows.</div>}
        </div>
      )) : renderItems(menu.filter(m => m.section === section))}
    </div>
  );
  // An arrow is off when it would change nothing.
  const stuck = (id, dir) => orderKey(moveMenuItem(draft.order, id, dir)) === orderKey(draft.order);
  function renderItems(items) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {items.map((item) => {
            const mod = menuModules.find(m => m.id === item.module);
            return (
              <div key={item.id} data-menu-item={item.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
                <span style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button type="button" className="icon-btn" disabled={stuck(item.id, -1)} onClick={() => move(item.id, -1)}
                    aria-label={`Move ${item.label} up`} title="Move up" style={{ padding: 2 }}><ChevronUp size={16} /></button>
                  <button type="button" className="icon-btn" disabled={stuck(item.id, 1)} onClick={() => move(item.id, 1)}
                    aria-label={`Move ${item.label} down`} title="Move down" style={{ padding: 2 }}><ChevronDown size={16} /></button>
                </span>
                {/* v1.10.88 - Suppliers has no switch of its own: it follows Purchases. */}
                {mod && !mod.core && mod.label !== item.label ? (
                  <span style={{ fontSize: '0.8rem', flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 600 }}>{item.label}</span>
                    <span style={{ ...muted, marginLeft: '0.4rem' }}>(on with {mod.label})</span>
                    <span style={{ ...muted, display: 'block' }}>{item.help}</span>
                  </span>
                ) : mod && !mod.core ? (
                  <Check id={mod.id} label={item.label} help={item.help} modules={draft.modules} onToggle={toggle} note={notes[mod.id]} />
                ) : (
                  <span style={{ fontSize: '0.8rem', flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 600 }}>{item.label}</span>
                    <span style={{ ...muted, marginLeft: '0.4rem' }}>(always shown)</span>
                    <span style={{ ...muted, display: 'block' }}>{item.help}</span>
                  </span>
                )}
                {menuHidden.includes(item.id) && <span style={{ ...muted, flexShrink: 0, marginTop: 2 }}>Not in the menu</span>}
              </div>
            );
          })}
        </div>
    );
  }

  // v1.10.90 (easy settings) - every switch once, grouped by what it is for,
  // with which are on at the top. The menu order is in a fold below.
  const switches = FEATURE_GROUPS.flatMap((g) => g.modules
    .filter((m) => !m.core && !(g.id !== 'menu' && m.indiaOnly && regionMode === 'international'))
    .map((m) => ({ ...m, inMenu: g.id === 'menu' })));
  const purposeOf = (id) => (PURPOSES.find((p) => p.mods.includes(id)) || PURPOSES[PURPOSES.length - 1]).id;
  const onNow = switches.filter((m) => isModuleEnabled(m.id, draft.modules));

  return (
    <div id="section-modules" className="glass-panel p-6 mb-6" style={{ order: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Features <HelpButton title="Features" doc="settings#features" size={16} style={{ marginLeft: 6 }} /></h3>
          <p className="settings-lead" style={{ marginBottom: '0.35rem' }}>
            Switch on what you use and off what you never use. Each switch works at once and tells you where to find it. What is off leaves the menu and the screens; your data stays.
          </p>
          <p className="save-note">Switches and the menu order save at once. Business type and price level names wait for Save all changes.</p>
        </div>
        <button title="Tick and untick features back to the usual set" type="button" className="btn btn-secondary" onClick={reset} style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem' }}>
          {type ? 'Reset to my business type' : 'Reset to default'}
        </button>
      </div>
      <PendingChanges features={features} />

      <div className="surface-card" data-testid="features-on-now" style={{ margin: '0.85rem 0 1rem' }}>
        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>On now: {onNow.length} of {switches.length}</div>
        <div className="feature-on-list">
          {onNow.map((m) => <span key={m.id} className="feature-on-chip">{m.label}</span>)}
          {!onNow.length && <span style={muted}>Nothing extra is on.</span>}
        </div>
      </div>

      <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>Switches <HelpButton title="Features inside screens" doc="settings#features-inside-screens" size={16} style={{ marginLeft: 6 }} /></h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '0.75rem' }}>
        {PURPOSES.map((group) => {
          const mods = switches.filter((m) => purposeOf(m.id) === group.id)
            .sort((x, y) => (group.mods.indexOf(x.id) + 1 || 99) - (group.mods.indexOf(y.id) + 1 || 99));
          if (!mods.length) return null;
          return (
            <div key={group.id} className="surface-card" data-feature-group={group.id}>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: '0.35rem' }}>{group.label}</div>
              <p className="feature-group-lead">{group.lead}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {mods.map(mod => (
                  <Fragment key={mod.id}>
                    <Check id={mod.id} label={mod.label} help={mod.inMenu ? `In the menu. ${mod.help || ''}` : mod.help} modules={draft.modules} onToggle={toggle} note={notes[mod.id]} />
                    {mod.id === 'priceLevels' && isModuleEnabled(mod.id, draft.modules) && (
                      <PriceLevelNames names={draft.levels} problem={levelNameProblem(draft.levels)} onChange={(levels) => setDraft({ ...draft, levels })} />
                    )}
                  </Fragment>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <SettingsFold id="features-menu" title="Order of the menu" hint="Move screens up or down in the menu and its groups">
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', margin: '0.5rem 0' }}>
          <h4 style={{ margin: 0, fontSize: '0.92rem' }}>Menu <HelpButton title="Menu: show, hide and order" doc="settings#features-menu" size={16} style={{ marginLeft: 6 }} /></h4>
          <span style={muted}>
            {/* v1.10.86 - groups; Customise menu changes this same order. */}
            Use the arrows to change the order and the groups.{' '}
            {draft.order.length > 0 && <button title="Put the menu back in its usual order" type="button" onClick={() => features.applyOrder([])} style={{ fontSize: '0.72rem', background: 'none', border: 0, color: 'var(--primary)', cursor: 'pointer', padding: 0 }}>Reset menu</button>}
          </span>
          {/* v1.10.86 - the same window as the pencil at the top of the menu: open / closed groups and items out of the menu. */}
          <button title="Open the window to group, order and hide menu items" type="button" className="btn btn-secondary" onClick={openCustomiseMenu} style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem', marginLeft: 'auto' }}>Customise menu…</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '0.75rem' }}>
          {renderSection('main', 'Top of the menu')}
          {renderSection('bottom', 'Bottom of the menu')}
          {renderSection('top', 'The bell and the gear menu (top right)')}
        </div>
      </SettingsFold>
    </div>
  );
}
