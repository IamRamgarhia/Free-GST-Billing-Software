// v1.10.88 - the bell's newer reminders (utils/attention.js findReminders):
// one line per kind, a button to the screen that deals with it. The new
// financial year has three buttons, so it is a box with buttons instead.
// `tab`: the tab or folder to open there (clicked by its name, as Ctrl+K does).

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (rows) => rows.slice(0, 3).map((r) => r.text).join(' · ') + (rows.length > 3 ? ` · +${rows.length - 3} more` : '');
const one = (rows) => rows.length === 1;

// [kind, icon, look, heading, where it goes (button tooltip), view, tab]
const KINDS = [
  ['recurringSoon', '🔁', 'notice-info', (r) => (one(r) ? r[0].text : `${plural(r.length, 'recurring invoice')} will be made in the next 3 days`),
    'Open Recurring to check them before they are made', 'recurring'],
  ['recurringEnding', '🔁', 'notice-warn', (r) => `${plural(r.length, 'recurring invoice')} ending`,
    'Open Recurring to change the end date or switch them off', 'recurring'],
  ['quotesWaiting', '📝', 'notice-note', (r) => `${plural(r.length, 'quotation')} not turned into an invoice after 7 days`,
    'Open the Dashboard to follow up or convert them', 'dashboard'],
  ['notInvoiced', '🚚', 'notice-note', (r) => `${plural(r.length, 'challan or sales order', 'challans and sales orders')} not invoiced after 7 days`,
    'Open the Dashboard to invoice them', 'dashboard', (r) => (r.some((x) => x.order) ? 'Sales orders' : '')],
  ['creditLimit', '💳', 'notice-danger', (r) => `${plural(r.length, 'client')} over the credit limit`,
    'Open Clients to see what they owe', 'clients'],
  ['bankLines', '🏦', 'notice-note', (r) => `${plural(r.length, 'bank line')} to match`,
    'Open Cash & bank, Bank matching, to match them', 'cashbook', () => 'Bank matching'],
  ['returnClaims', '↩', 'notice-warn', (r) => `${plural(r.length, 'return claim')} waiting more than 30 days`,
    'Open the Returns folder on the Dashboard to follow up the claims', 'dashboard', () => 'Returns'],
  ['tdsDeposit', '🧾', 'notice-info', (r) => (one(r) ? r[0].text : r.map((x) => x.text).join(' and ')),
    'Open Reports, TDS & TCS, to see the amounts', 'reports', () => 'TDS & TCS'],
  ['tdsReturn', '🧾', 'notice-info', (r) => r[0].text, 'Open Reports, TDS & TCS, for the summary', 'reports', () => 'TDS & TCS'],
  ['advanceTax', '🧮', 'notice-info', (r) => r[0].text, 'Open Income tax to work out the amount', 'incometax'],
];

export default function ReminderNotices({ att, live, onGo, onSettings }) {
  const rowsOf = (k) => (live(k) && att?.[k]) || [];
  const year = rowsOf('newYear')[0];
  return (
    <>
      {KINDS.map(([kind, icon, cls, heading, title, view, tab]) => {
        const rows = rowsOf(kind);
        if (!rows.length) return null;
        const head = heading(rows);
        return (
          <button key={kind} title={title} type="button" className={`notice ${cls}`} data-reminder={kind}
            onClick={() => onGo(view, tab ? tab(rows) : '')} style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}>
            <span className="notice-icon">{icon}</span>
            <div style={{ flex: 1 }}>
              <strong>{head}</strong>
              {/* the rows, unless the heading already says it all */}
              {!rows.every((r) => head.includes(r.text)) && (
                <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>{list(rows)}</div>
              )}
            </div>
          </button>
        );
      })}
      {year && (
        <div className="notice notice-info" data-reminder="newYear" style={{ textAlign: 'left' }}>
          <span className="notice-icon">📅</span>
          <div style={{ flex: 1 }}>
            <strong>{year.text}</strong>
            <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' }}>
              Invoice numbers restart for the new year: check your prefixes. Close last year&apos;s books, and make a year-end backup.
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.55rem' }}
                title="Open Settings, Invoices, to check the invoice number format" onClick={() => onSettings('section-invnumber')}>Invoice numbers</button>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.55rem' }}
                title="Open Settings, Data & Backups, to close last year's books" onClick={() => onSettings('section-books')}>Close the books</button>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.55rem' }}
                title="Open Settings, Data & Backups, to make a year-end backup" onClick={() => onSettings('section-backups')}>Backups</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
