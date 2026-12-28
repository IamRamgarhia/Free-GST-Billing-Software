// v1.10.88 - the weekly "star or support" window on a morning opening, which
// replaced the slim StarBanner line (rules in utils/weeklyAsk.js). Mounted once
// in App. It waits for a clear screen: never over the What's new slides, the
// update window, the PIN screen or any other window, and never on a paired
// phone. Esc, a click outside and "Later" all mean later (next week).
import { useEffect, useRef, useState } from 'react';
import { Star, Heart, Share2, Check } from 'lucide-react';
import { REPO_URL, WHATSAPP_SHARE_URL, localDay } from '../utils/supporters';
import { readAsk, writeAsk, askDue, ASK_EVENT } from '../utils/weeklyAsk';
import { isPcPage } from '../utils/share';

const BUSY = '.modal-overlay, [role="dialog"], [aria-modal="true"], .app-lock-screen';
const FIRST_LOOK_MS = 3000; // lets the What's new slides load first
const RETRY_MS = 2000;

export default function WeeklyAsk({ onOpenSupport }) {
  const [shown, setShown] = useState(null); // the state when it opened
  const firstBtn = useRef(null);

  useEffect(() => {
    if (!isPcPage()) return undefined;
    if (!askDue(readAsk())) return undefined;
    let timer = null;
    const tryShow = () => {
      const s = readAsk();
      if (!askDue(s)) return; // the morning is over, or another tab showed it
      if (document.querySelector(BUSY)) { timer = setTimeout(tryShow, RETRY_MS); return; }
      const next = { ...s, shownOn: localDay() };
      writeAsk(next);
      window.dispatchEvent(new Event(ASK_EVENT));
      setShown(next);
    };
    timer = setTimeout(tryShow, FIRST_LOOK_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!shown) return undefined;
    const prev = document.activeElement;
    firstBtn.current?.focus();
    return () => { try { prev?.focus?.(); } catch { /* element gone */ } };
  }, [shown]);

  if (!shown) return null;
  const close = (patch) => {
    if (patch) writeAsk({ ...readAsk(), ...patch });
    setShown(null);
  };
  const starred = !!shown.starDone;
  const btn = { fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' };

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal-content weekly-ask" role="dialog" aria-modal="true" aria-labelledby="weekly-ask-title" aria-describedby="weekly-ask-text"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }} style={{ maxWidth: 600 }}>
        <h2 id="weekly-ask-title" style={{ margin: '0 0 0.5rem', fontSize: '1.25rem' }}>Enjoying Free GST Billing?</h2>
        <p id="weekly-ask-text" style={{ margin: '0 0 1.25rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          {starred
            ? 'Any amount by UPI keeps it free for every business.'
            : 'A star on GitHub or any amount by UPI keeps it free for every business.'}
        </p>
        {/* v1.10.90 - one row of equal buttons (Share on WhatsApp used to wrap onto a line of its own); stacked on phones. */}
        <div className="weekly-ask-actions">
          {!starred && (
            <a ref={firstBtn} className="btn btn-primary" href={REPO_URL} target="_blank" rel="noopener noreferrer" style={btn}
              onClick={() => close({ starDone: true })} title="Open the project on GitHub and click Star (a free GitHub account is needed)">
              <Star size={15} /> Star on GitHub
            </a>
          )}
          <button ref={starred ? firstBtn : undefined} type="button" className={starred ? 'btn btn-primary' : 'btn btn-secondary'} style={btn}
            onClick={() => { close(); onOpenSupport(); }} title="Open Support & About to support the app by UPI, any amount">
            <Heart size={15} /> Support with UPI
          </button>
          <a className="btn btn-secondary" href={WHATSAPP_SHARE_URL} target="_blank" rel="noopener noreferrer" style={btn}
            onClick={() => close()} title="Tell another business about the app on WhatsApp">
            <Share2 size={15} /> Share on WhatsApp
          </a>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
          {!starred && (
            <button type="button" className="btn btn-secondary" style={btn} onClick={() => close({ starDone: true })}
              title="I have already starred it: stop asking for a star (a support note still comes once a month)">
              Already did <Check size={15} />
            </button>
          )}
          <button type="button" className="btn btn-secondary" style={btn} onClick={() => close()} title="Close; ask again next week">Later</button>
        </div>
      </div>
    </div>
  );
}
