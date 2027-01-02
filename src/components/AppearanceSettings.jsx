// v1.10.86 - Settings -> Appearance: App colour, Text size and Compact lists
// (utils/appLook.js). They change only the app's screens on this computer;
// invoices, PDFs and prints keep Print & PDF's own colour, font scale and
// row density. Each choice applies and is remembered at once (no Save).
import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import HelpButton from './HelpButton';
import {
  APP_COLOURS, DEFAULT_COLOUR, getAppColour, setAppColour,
  TEXT_SIZES, getTextSize, setTextSize, getCompact, setCompact,
  A11Y, A11Y_EVENT, getA11y, setA11y, THEME_EVENT, THEME_MODES, getThemeMode, setThemeMode,
} from '../utils/appLook';
import { getMenuDots, setMenuDots } from '../store';
import { screenNewsOn, setScreenNewsOn } from '../utils/screenNews';

export default function AppearanceSettings() {
  const [colour, setColour] = useState(getAppColour);
  const [size, setSize] = useState(getTextSize);
  const [compact, setCompactState] = useState(getCompact);
  const [dots, setDots] = useState(getMenuDots);
  const [news, setNews] = useState(screenNewsOn);
  const readA11y = () => Object.fromEntries(A11Y.map((a) => [a.id, getA11y(a.id)]));
  const [a11y, setA11yState] = useState(readA11y);
  const [themeMode, setThemeModeState] = useState(getThemeMode);
<<<<<<< HEAD
  const isWindowsApp = typeof window !== 'undefined' && !!window.chrome?.webview;
  const [trayOnClose, setTrayOnClose] = useState(true);
  useEffect(() => {
    const wv = window.chrome?.webview;
    if (!wv) return;
    const onMsg = (e) => {
      if (e?.data === 'trayOnClose:1') setTrayOnClose(true);
      else if (e?.data === 'trayOnClose:0') setTrayOnClose(false);
    };
    wv.addEventListener?.('message', onMsg);
    try { wv.postMessage('trayOnClose:get'); } catch { }
    return () => wv.removeEventListener?.('message', onMsg);
  }, []);
=======
>>>>>>> origin/main
  // The gear menu at the top switches these too.
  useEffect(() => {
    const sync = () => setA11yState(readA11y());
    const syncDark = (e) => {
      const d = e.detail;
      if (d === 'light' || d === 'dark' || d === 'amoled') setThemeModeState(d);
      else setThemeModeState(d ? 'dark' : 'light');
    };
    window.addEventListener(A11Y_EVENT, sync);
    window.addEventListener(THEME_EVENT, syncDark);
    return () => { window.removeEventListener(A11Y_EVENT, sync); window.removeEventListener(THEME_EVENT, syncDark); };
  }, []);
  const preset = APP_COLOURS.some((c) => c.hex === colour);
  const changed = colour !== DEFAULT_COLOUR || size !== 'md' || compact;

  const pickColour = (hex) => setColour(setAppColour(hex));
  const resetAll = () => {
    setColour(setAppColour(DEFAULT_COLOUR));
    setSize(setTextSize('md'));
    setCompactState(setCompact(false));
  };

  return (
    <>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Appearance <HelpButton title="Appearance" doc="settings#appearance" size={16} style={{ marginLeft: 6 }} /></h3>
      <p className="save-note">Saves as you change it.</p>
      <p className="page-subtitle" style={{ margin: '0 0 1rem', maxWidth: '72ch' }}>
        How the app looks on this computer. Your invoices, PDFs and prints do not change: their colour and size are in Print &amp; PDF.
      </p>

      <div className="look-row">
        <div className="look-row-label">
          <b id="look-colour">App colour</b>
          <span>Buttons, the open menu item, links and progress bars.</span>
        </div>
        <div className="colour-swatches" role="radiogroup" aria-labelledby="look-colour">
          {APP_COLOURS.map((c) => (
            <button key={c.hex} type="button" role="radio" aria-checked={colour === c.hex} aria-label={c.name} title={c.name}
              className={`colour-swatch${colour === c.hex ? ' on' : ''}`} style={{ background: c.hex }} onClick={() => pickColour(c.hex)}>
              {colour === c.hex && <Check size={16} strokeWidth={3} aria-hidden="true" />}
            </button>
          ))}
          <label className={`colour-swatch colour-swatch-custom${preset ? '' : ' on'}`} title="Your own colour"
            style={preset ? undefined : { background: colour }}>
            {!preset && <Check size={16} strokeWidth={3} aria-hidden="true" />}
            <input type="color" value={colour} aria-label="Your own colour" onChange={(e) => pickColour(e.target.value)} />
          </label>
        </div>
      </div>

      <div className="look-row">
        <div className="look-row-label">
          <b id="look-size">Text size</b>
          <span>Makes everything on the screens bigger or smaller: menu, lists, forms and windows.</span>
        </div>
        <div className="seg" role="group" aria-labelledby="look-size">
          {TEXT_SIZES.map((t) => (
            <button title={`Use ${t.name.toLowerCase()} text`} key={t.id} type="button" className="btn btn-secondary" aria-pressed={size === t.id} onClick={() => setSize(setTextSize(t.id))}>
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="look-row">
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={compact} onChange={(e) => setCompactState(setCompact(e.target.checked))}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Compact lists</b>
            <span>Shorter rows in the Invoices, Purchases, Expenses and Products lists and smaller client cards, so more fit on the screen.</span>
          </span>
        </label>
      </div>

      {/* v1.10.86 - the red dots in the menu (utils/attention.js); the bell stays. */}
      <div className="look-row">
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={dots} onChange={(e) => { setMenuDots(e.target.checked); setDots(e.target.checked); }}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Red dots in the menu</b>
            <span>A red dot on a menu item when something there needs you: overdue invoices, low stock, a GST return due, a recurring invoice, an update, or a screen with something new. Point at a dot to see why. The bell at the top keeps working when this is off. To stop one kind of reminder, use Features → Reminders.</span>
          </span>
        </label>
      </div>

      {/* v1.10.88 - "New on this screen" after an update (utils/screenNews.js). */}
      <div className="look-row">
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}
          title="Untick to stop the small New on this screen window after updates">
          <input type="checkbox" checked={news} onChange={(e) => setNews(setScreenNewsOn(e.target.checked))}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Show what&apos;s new on each screen after an update</b>
            <span>The first time you open a screen that changed, a small window lists what is new there. Once per screen.</span>
          </span>
        </label>
      </div>

      <div className="look-row">
        <div className="look-row-label">
          <b id="look-theme">Theme</b>
          <span>Light, Dark, or pure-black AMOLED. Also in the gear menu at the top right of every screen.</span>
        </div>
        <div className="seg" role="group" aria-labelledby="look-theme">
          {THEME_MODES.map((m) => (
            <button key={m.id} type="button" className="btn btn-secondary" aria-pressed={themeMode === m.id}
              onClick={() => setThemeModeState(setThemeMode(m.id))}>
              {m.name}
            </button>
          ))}
        </div>
      </div>

      {isWindowsApp && (
        <div className="look-row">
          <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
            <input type="checkbox" checked={trayOnClose} onChange={(e) => {
              const on = e.target.checked;
              setTrayOnClose(on);
              try { window.chrome?.webview?.postMessage(`trayOnClose:${on ? '1' : '0'}`); } catch { }
            }} style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
            <span style={{ margin: 0 }}>
              <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Minimize to system tray when closing (Windows app)</b>
              <span>When ticked, clicking X keeps the app running in the system tray. Untick to close the app completely when you click X.</span>
            </span>
          </label>
        </div>
      )}

      {/* v1.10.88 - Accessibility: also in the gear menu at the top of every screen. */}
      <h3 className="section-title" id="look-a11y" style={{ marginTop: '1.5rem' }}>Accessibility</h3>
      <p className="page-subtitle" style={{ margin: '0 0 0.5rem', maxWidth: '72ch' }}>
        Also in the gear menu at the top right of every screen. Your invoices, PDFs and prints do not change.
      </p>
      {A11Y.map((a) => (
        <div className="look-row" key={a.id}>
          <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
            <input type="checkbox" checked={a11y[a.id]} onChange={(e) => setA11y(a.id, e.target.checked)}
              style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
            <span style={{ margin: 0 }}>
              <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>{a.name}</b>
              <span>{a.hint}</span>
            </span>
          </label>
        </div>
      ))}

      {changed && (
        <div className="look-row">
          <button title="Put the colour, text size and spacing back to how they came" type="button" className="btn btn-secondary" onClick={resetAll}>
            <RotateCcw size={15} /> Back to the default look
          </button>
        </div>
      )}
    </>
  );
}
