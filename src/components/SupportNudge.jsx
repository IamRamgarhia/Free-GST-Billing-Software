// v1.10.80 - the support card on the Dashboard (was a 50-invoice milestone
// card every 120 days). Once a business has made a few invoices it shows with
// the live supporters total. v1.10.88 (maintainer): WEEKLY, was daily - it
// comes up on one day, then not for 7 days; "Not now" hides it for the rest of
// that day, "Hide for 30 days" (was 7) for a month. Also v1.10.88: right after
// a happy moment (utils/happyMoments.js - first GSTR-1 file, 100 invoices, a
// backup restored, the books closed) a one-time thank-you card shows instead,
// and counts as that week's card, so there are never two. Never a popup,
// never blocks work, never printed on an invoice. Per browser (localStorage,
// mirrored by utils/prefsMirror.js): losing it only means one more card.
// v1.10.88 - on a day the weekly window (WeeklyAsk) shows, or is about to,
// neither card shows: one ask a day at most.
import { useEffect, useState } from 'react';
import { Heart, Sparkles, Share2 } from 'lucide-react';
import useSupporters from './useSupporters';
import HelpButton from './HelpButton';
import { shouldShowSupportNudge, localDay, SNOOZE_DAYS, WHATSAPP_SHARE_URL } from '../utils/supporters';
import { askHoldsToday, ASK_EVENT } from '../utils/weeklyAsk';
import { MOMENTS, HAPPY_EVENT, pending, dismiss, record } from '../utils/happyMoments';

export const HAPPY_INVOICES = 100;

const KEY = 'freegstbill_supportNudge';

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } };
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// A different line each week, so the card doesn't read as the same banner.
const LINES = [
  'Free GST Billing is free, with no ads and no paid version. It keeps going because users chip in.',
  'One developer builds this app in spare hours. A small UPI payment pays for the next fix.',
  'No subscription, no locked features. If the app saves you time, help keep it free for everyone.',
  'Every bug you report and every rupee you send goes into the next update.',
];

export default function SupportNudge({ invoiceCount, salesCount = 0, onOpen }) {
  const [state, setState] = useState(read);
  const [happy, setHappy] = useState(pending);
  const [askHolds, setAskHolds] = useState(() => askHoldsToday());
  useEffect(() => {
    const sync = () => { setHappy(pending()); setAskHolds(askHoldsToday()); };
    window.addEventListener(HAPPY_EVENT, sync);
    window.addEventListener(ASK_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(HAPPY_EVENT, sync); window.removeEventListener(ASK_EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  // Tax invoices and bills of supply for this business, not cancelled (Dashboard counts them).
  useEffect(() => { if (salesCount >= HAPPY_INVOICES) record('invoices100'); }, [salesCount]);
  const visible = !askHolds && !happy && shouldShowSupportNudge(invoiceCount, state);
  const today = localDay();
  // The weekly card remembers the day it came up, so it stays away for 7 days.
  useEffect(() => {
    if (visible && state.shownOn !== today) { const v = { ...state, shownOn: today }; write(v); setState(v); }
  }, [visible, state, today]);
  const tracker = useSupporters(visible);
  const save = (v) => { write(v); setState(v); };
  const hideToday = () => save({ ...state, hiddenOn: today });
  if (askHolds) return null;
  if (happy && MOMENTS[happy]) {
    const close = () => { dismiss(happy); save({ ...state, hiddenOn: today, shownOn: today }); setHappy(pending()); };
    const m = MOMENTS[happy];
    return (
      <div className="glass-panel" role="note" aria-label="Thank you for using Free GST Billing"
        style={{ padding: '0.9rem 1.25rem', marginBottom: '1.25rem', display: 'flex', gap: '0.9rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <Sparkles size={22} style={{ color: '#d97706', flexShrink: 0 }} />
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div style={{ fontWeight: 700 }}>{m.title} <HelpButton title="The support card" doc="dashboard#support-card" size={16} /></div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{m.line}</div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { close(); onOpen(); }} title="Open Support & About to support the app by UPI, any amount"
          style={{ fontSize: '0.82rem' }}>Support with any amount</button>
        <a className="btn btn-secondary" href={WHATSAPP_SHARE_URL} target="_blank" rel="noopener noreferrer" onClick={close}
          title="Tell another business about the app on WhatsApp" style={{ fontSize: '0.82rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
          <Share2 size={14} /> Share on WhatsApp
        </a>
        <button type="button" className="btn btn-secondary" onClick={close} title="Close this note; it will not come back"
          style={{ fontSize: '0.82rem' }}>Not now</button>
      </div>
    );
  }
  if (!visible) return null;
  const now = new Date();
  const line = LINES[Math.floor(now.getTime() / (7 * 86400000)) % LINES.length];
  const goal = tracker?.goal;
  return (
    <div className="glass-panel" role="note" aria-label="Support Free GST Billing"
      style={{ padding: '0.9rem 1.25rem', marginBottom: '1.25rem', display: 'flex', gap: '0.9rem', alignItems: 'center', flexWrap: 'wrap' }}>
      <Heart size={22} style={{ color: '#e11d48', flexShrink: 0 }} />
      <div style={{ flex: '1 1 300px', minWidth: 0 }}>
        <div style={{ fontWeight: 700 }}>{invoiceCount} invoices made with Free GST Billing <HelpButton title="The support card" doc="dashboard#support-card" size={16} /></div>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{line}</div>
        {tracker && tracker.totalReceived > 0 && (
          <div style={{ fontSize: '0.8rem', marginTop: '0.4rem' }}>
            {goal
              ? <>{inr(tracker.totalReceived)} of {inr(goal.amount)} raised{goal.label ? ` for ${goal.label}` : ''}</>
              : <>{inr(tracker.totalReceived)} received so far{tracker.supporters ? ` from ${tracker.supporters} supporters` : ''}</>}
            {goal && (
              <div role="progressbar" aria-label="Progress towards the goal" aria-valuemin={0} aria-valuemax={goal.amount}
                aria-valuenow={Math.min(tracker.totalReceived, goal.amount)}
                style={{ height: 6, maxWidth: 360, marginTop: 4, background: 'var(--border-color, #e5e7eb)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, (tracker.totalReceived / goal.amount) * 100)}%`, height: '100%', background: 'var(--primary)' }} />
              </div>
            )}
          </div>
        )}
      </div>
      <button type="button" className="btn btn-primary" onClick={() => { hideToday(); onOpen(); }} title="Open the page to support the app by UPI"
        style={{ fontSize: '0.82rem' }}>Support with UPI</button>
      <button type="button" className="btn btn-secondary" onClick={hideToday} title="Hide this card for today; it comes back next week"
        style={{ fontSize: '0.82rem' }}>Not now</button>
      <button type="button" onClick={() => save({ ...state, snoozedUntil: now.getTime() + SNOOZE_DAYS * 86400000 })}
        title={`Hide this card for the next ${SNOOZE_DAYS} days`}
        style={{ background: 'none', border: 0, color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem', fontSize: '0.78rem', textDecoration: 'underline' }}>
        Hide for {SNOOZE_DAYS} days
      </button>
    </div>
  );
}
