// v1.10.89 - the settings window of the invoice screen (Customise invoice in
// the top bar; a card's ⋯ menu opens it at its own part); the options are on one side and a
// small live preview of the invoice on the other, so a change is seen at once.
// Asked for by the maintainer (12 Dec 2026): "all panels should have their
// settings ... open a modal and it will show a small preview". It replaced the
// long Customise list inside the Document type card.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import HelpButton from './HelpButton';
import InvoicePreview from './InvoicePreview';

// [id, label, the part of the invoice the preview shows first ('' = the top)]
const PANEL_TABS = [
  ['look', 'Look & paper', ''],
  ['client', 'Client', '.inv-parties'],
  ['items', 'Items & totals', 'table.inv-table'],
  ['details', 'Details & tax', ''],
  ['terms', 'Terms & footer', '.inv-footer, .inv-rich, .inv-footer-block'],
];

export default function InvoicePanelSettings({ tab, onTab, onClose, onUndo, canUndo, actions, sample, preview, children }) {
  const dialog = useRef(null);
  const page = useRef(null);
  const box = useRef(null);
  const [zoom, setZoom] = useState(0.5);

  useEffect(() => {
    const before = document.activeElement;
    dialog.current?.focus();
    return () => before?.focus?.();
  }, []);
  // Esc closes it, unless a question or a help page is open on top.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const open = [...document.querySelectorAll('.modal-overlay, [role="dialog"]')];
      if (open.some((m) => !m.contains(dialog.current) && !dialog.current?.contains(m) && m.offsetParent !== null)) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The whole width of the paper fits the box (never larger than printed).
  const fit = useCallback(() => {
    const paper = page.current?.firstElementChild;
    if (!paper || !box.current) return;
    const room = box.current.clientWidth - 24;
    if (room > 0 && paper.offsetWidth > 0) setZoom(Math.min(1, room / paper.offsetWidth));
  }, []);
  useLayoutEffect(() => {
    fit();
    if (typeof ResizeObserver === 'undefined' || !box.current) return undefined;
    const ro = new ResizeObserver(fit);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [fit, preview.options.paperSize, preview.options.customPaperWidth]);

  // The preview opens at the part this panel changes.
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const part = PANEL_TABS.find(([id]) => id === tab)?.[2];
    const el = part && page.current?.querySelector(part);
    b.scrollTop = el ? Math.max(0, el.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 48) : 0;
  }, [tab, zoom]);

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialog} tabIndex={-1} className="modal-content panel-settings" role="dialog" aria-modal="true" aria-labelledby="panel-settings-title"
        data-testid="panel-settings" onKeyDown={(e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); }}>
        <div className="panel-settings-head">
          <h3 id="panel-settings-title" className="section-title" style={{ margin: 0 }}>Customise invoice <HelpButton title="Customise invoice" doc="invoice-options#remembered" size={16} /></h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close" title="Close this window"><X size={18} /></button>
        </div>
        <div className="panel-settings-tabs" role="tablist" aria-label="Part of the invoice">
          {PANEL_TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} title={`${label} settings`}
              className={`type-chip ${tab === id ? 'type-chip-active' : ''}`} onClick={() => onTab(id)}>{label}</button>
          ))}
        </div>
        <div className="panel-settings-body">
          <div className="panel-settings-options" id="invoice-options-panel" key={tab}>{children}</div>
          <div className="panel-settings-preview">
            <div ref={box} className="panel-settings-page" data-testid="panel-preview">
              <div ref={page} style={{ zoom, width: 'fit-content', margin: '0 auto', background: '#fff' }}>
                <InvoicePreview previewOnly {...preview} />
              </div>
            </div>
            <small className="text-muted">{sample ? 'Sample items are shown until you add yours.' : 'This is your invoice. It changes as you choose.'}</small>
          </div>
        </div>
        <div className="panel-settings-foot">
          {actions}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-secondary" disabled={!canUndo} onClick={onUndo} title="Put the options back as they were when you opened this window">Undo changes</button>
          <button type="button" className="btn btn-primary" onClick={onClose} title="Close and keep these choices">Done</button>
        </div>
      </div>
    </div>
  );
}
