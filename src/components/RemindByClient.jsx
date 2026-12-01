// v1.10.88 - Remind All (and "Send reminders" for ticked invoices) on the
// Dashboard: one WhatsApp message per client with all their invoices
// (clientLedger.js balanceReminderMessage, as Clients sends), one client at
// a time with Next.
import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import HelpButton from './HelpButton';
import { formatCurrency, localToday } from '../utils';
import { balanceReminderMessage } from '../utils/clientLedger';
import { openWhatsAppShare } from '../utils/share';

// groups: clientLedger.js remindersByClient().
export default function RemindByClient({ groups, profile, onClose }) {
  const [at, setAt] = useState(0);
  const [sent, setSent] = useState(() => new Set());
  const g = groups[at];
  const last = at >= groups.length - 1;
  const msg = g ? balanceReminderMessage(g.clientName, g.unpaid, profile, localToday(), g.currency) : '';
  const total = g ? g.unpaid.reduce((s, u) => s + u.outstanding, 0) : 0;
  const send = () => {
    openWhatsAppShare(g.phone, msg);
    setSent((prev) => new Set(prev).add(at));
  };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '550px' }}>
        <h3 className="section-title">Send Payment Reminders <HelpButton title="Send Payment Reminders" doc="dashboard#remind-all" size={16} /></h3>
        {!g ? <p className="text-muted">No invoices with money owed.</p> : (
          <>
            <p className="text-muted" style={{ marginBottom: '0.5rem', fontSize: '0.85rem' }}>
              Client {at + 1} of {groups.length}: one message with all their unpaid invoices.
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              <span>
                <strong>{g.clientName || 'No name'}</strong>
                <span className="text-muted" style={{ marginLeft: 8, fontSize: '0.8rem' }}>{g.phone || 'no phone saved: WhatsApp asks who to send to'}</span>
              </span>
              <strong style={{ color: 'var(--danger)' }}>{formatCurrency(total, g.currency)}</strong>
            </div>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.82rem', margin: 0, padding: '0.6rem', borderRadius: 6, border: '1px solid var(--border)', maxHeight: 260, overflow: 'auto' }}>{msg}</pre>
            {sent.has(at) && <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.78rem' }}>Opened in WhatsApp. Press Send there, then Next here.</p>}
          </>
        )}
        <div className="flex gap-2 justify-end mt-4" style={{ flexWrap: 'wrap' }}>
          <button title="Close the reminders" className="btn btn-secondary" onClick={onClose}>Close</button>
          {g && (
            <button title={`Open WhatsApp with this message for ${g.clientName || 'this client'}`} className="btn btn-primary" onClick={send}>
              <MessageCircle size={14} /> {sent.has(at) ? 'Send again' : 'Send on WhatsApp'}
            </button>
          )}
          {g && !last && (
            <button title="Go to the next client" className="btn btn-secondary" onClick={() => setAt(at + 1)}>Next</button>
          )}
        </div>
      </div>
    </div>
  );
}
