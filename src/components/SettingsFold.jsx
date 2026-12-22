// v1.10.90 (easy settings) - the "More options" fold on a Settings card: the
// rare or risky settings, closed until opened. Opened once, it stays open
// (this browser remembers it). The Settings search and Ctrl+K open a fold
// themselves when what they point at is inside one (utils/spotlight.js).
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';

const KEY = 'fgsb_settingsFold_';
const foldOpen = (id, defaultOpen, store) => {
  try { const v = (store || localStorage).getItem(KEY + id); return v == null ? defaultOpen : v === '1'; } catch { return defaultOpen; }
};

// store: localStorage (default) or sessionStorage (open for this session only).
export default function SettingsFold({ id, title = 'More options', hint, defaultOpen = false, store, tone, children }) {
  const [open] = useState(() => foldOpen(id, defaultOpen, store));
  const remember = (e) => {
    try { (store || localStorage).setItem(KEY + id, e.currentTarget.open ? '1' : '0'); } catch { /* storage blocked */ }
  };
  return (
    <details className={`settings-fold${tone === 'danger' ? ' settings-fold-danger' : ''}`} open={open} onToggle={remember} data-fold={id}>
      <summary>
        <ChevronRight size={16} className="settings-fold-arrow" aria-hidden="true" />
        <span className="settings-fold-title">{title}</span>
        {hint && <span className="settings-fold-hint">{hint}</span>}
      </summary>
      <div className="settings-fold-body">{children}</div>
    </details>
  );
}
