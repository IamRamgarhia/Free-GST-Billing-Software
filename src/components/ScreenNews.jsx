// v1.10.88 - "New on this screen": after an update, the first time a screen
// that changed is opened, a small window lists what is new there. The bullets
// are in utils/screenNews.js (update them every release). Mounted once in App
// with the screen on show. Rules:
// - once per screen per version in this browser; never on the first day the
//   app is used (utils/weeklyAsk.js keeps that day);
// - never over another window, the What's new slides, the weekly ask, the
//   update window or the PIN screen: it waits for a clear screen;
// - never on the screen where the What's new slides showed: the next one;
// - one window per screen visit. A paired phone gets it too.
import { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { readScreenNews, writeScreenNews, screenNewsDue } from '../utils/screenNews';
import { readAsk, ASK_EVENT } from '../utils/weeklyAsk';
import { localDay } from '../utils/supporters';
import { APP_VERSION } from '../utils/problemLog';
import { parseChangelog } from '../utils/changelog';
import WhatsNewSlides, { whatsNewShownThisSession } from './WhatsNewSlides';

const BUSY = '.modal-overlay, [role="dialog"], [aria-modal="true"], .app-lock-screen';
const FIRST_LOOK_MS = 3500; // on opening: the slides and the weekly ask (3 s) go first
const LOOK_MS = 1200;
const RETRY_MS = 2000;
let opened = false;

const due = (screen) => screenNewsDue(readScreenNews(), screen,
  { firstDay: readAsk().firstDay, today: localDay(), appVersion: APP_VERSION });

export default function ScreenNews({ screen, onOpenSupport }) {
  const [items, setItems] = useState(null);
  const [slides, setSlides] = useState(null);
  const okBtn = useRef(null);

  useEffect(() => {
    const wait = opened ? LOOK_MS : FIRST_LOOK_MS;
    opened = true;
    // Never under automation (the smoke and design runs click through screens).
    if (!screen || navigator.webdriver || !due(screen)) return undefined;
    const slidesBefore = whatsNewShownThisSession();
    let askAt = 0;
    const onAsk = () => { askAt = Date.now(); };
    window.addEventListener(ASK_EVENT, onAsk);
    let timer = null;
    const tryShow = () => {
      const d = due(screen);
      if (!d) return;
      if (!d.items) { writeScreenNews(d.state); return; } // first day: nothing is "new"
      if (whatsNewShownThisSession() && !slidesBefore) return; // the slides had this screen
      if (document.querySelector(BUSY) || Date.now() - askAt < RETRY_MS) { timer = setTimeout(tryShow, RETRY_MS); return; }
      writeScreenNews(d.state);
      setItems(d.items);
    };
    timer = setTimeout(tryShow, wait);
    return () => { clearTimeout(timer); window.removeEventListener(ASK_EVENT, onAsk); };
  }, [screen]);

  useEffect(() => {
    if (!items) return undefined;
    const prev = document.activeElement;
    okBtn.current?.focus();
    return () => { try { prev?.focus?.(); } catch { /* element gone */ } };
  }, [items]);

  const close = () => setItems(null);
  const seeAll = () => {
    close();
    fetch('/api/changelog')
      .then((r) => (r.ok ? r.json() : { text: '' }))
      .then(({ text }) => {
        const e = parseChangelog(text, 20).find((x) => x.version === APP_VERSION);
        if (e) setSlides(e); else onOpenSupport();
      })
      .catch(() => onOpenSupport());
  };

  if (slides) return <WhatsNewSlides entry={slides} onClose={() => setSlides(null)} onOpenSupport={onOpenSupport} />;
  if (!items) return null;
  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal-content screen-news" role="dialog" aria-modal="true" aria-labelledby="screen-news-title"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }} style={{ maxWidth: 460 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <Sparkles size={20} style={{ color: 'var(--primary)', flexShrink: 0 }} aria-hidden="true" />
          <h2 id="screen-news-title" style={{ margin: 0, fontSize: '1.15rem', flex: 1 }}>New on this screen</h2>
          <button type="button" className="wns-close" onClick={close} aria-label="Close" title="Close (Esc)"><X size={18} /></button>
        </div>
        <ul style={{ margin: '0 0 1.25rem', paddingLeft: '1.2rem', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
          {items.map((t) => <li key={t} style={{ marginBottom: '0.3rem' }}>{t}</li>)}
        </ul>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={seeAll} title="Show the main news of this update as slides">
            See all changes
          </button>
          <button ref={okBtn} type="button" className="btn btn-primary" onClick={close} title="Close; this screen will not show it again">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
