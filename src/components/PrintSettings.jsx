import { useState, useEffect, useRef } from 'react';
import { Printer, TestTube, RotateCcw, Info, Save as SaveIcon, Trash2 } from 'lucide-react';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import InvoicePreview from './InvoicePreview';
import { getProfile, getBusinessType, getInvoiceDisplayOptions } from '../store';
import { DEFAULT_PRINT_SETTINGS, getPrintSettings, savePrintSettings, buildSampleInvoice, BUSINESS_PRESETS, applyBusinessPreset, LABEL_PRESETS, PRINT_SETTINGS_EVENT } from '../utils/printSettings';
import HelpButton from './HelpButton';
import { addCanvasAsA4Pages } from '../utils/billPdf';
import { shrinkPicture } from '../utils/shrinkPicture';
import { patchInvoiceDefaults, saveProfile, saveBusinessProfile, getAllProfilesWithHidden, visibleProfiles } from '../store';
import { businessKeyOf, invoiceOptionOn } from '../utils';
import SettingsFold from './SettingsFold';

// v1.9.9 — Visual design presets. Each is a starting point that flips
// the pdfTemplate + color palette + thermal typography + a couple of
// layout tweaks in one click. Users can still edit every individual
// setting below afterwards (the preset just seeds sensible defaults for
// the vibe they picked).
//
// v1.9.10 — presets now shape BOTH the PDF and the thermal render.
// Colors are PDF-only (thermal printers are B&W by physics), but font
// family / weight / spacing / all-caps / header alignment / content
// toggles all apply to both, so switching preset visibly changes the
// thermal preview too.
// v1.10.36 — Design presets rewrite. Reported: "current ones are not
// good at all". Prior set had 9 designs with ~3 near-duplicate pairs
// (Modern/Enterprise/IT Services all used pdfTemplate:'modern' with
// tiny palette tweaks — hard to tell apart from the swatch bar), a
// yellow-on-navy Corporate that looked dated, and no real editorial
// or brand-forward direction. Refreshed to 8 SHARPLY DIFFERENT designs
// with intentional palettes drawn from modern invoice design references
// (Stripe, Vercel, Linear, Ramp, boutique retail, editorial press).
//
// Each preset keeps the same `id` where the ID slot mapped to a
// pdfTemplate the codebase already renders — no template code changes,
// only palette + typographic pairing shifts. That way users with
// activePresetId already in localStorage continue to see something
// active, and any per-invoice pdfStyle overrides keep working.
//
// The `mockup` array on each preset drives the new mini-preview render
// (see the DESIGN_PRESETS.map(...) block below) — a proper little
// invoice thumbnail instead of the old 3-color strip.
const DESIGN_PRESETS = [
  {
    id: 'modern',
    name: 'Aurora',
    icon: '✦',
    description: 'Cool slate + electric blue. Modern SaaS invoice.',
    tag: 'Freelancers · Tech',
    settings: {
      pdfTemplate: 'modern',
      userColorsEnabled: true,
      pdfPrimaryText: '#0f172a', pdfMutedText: '#64748b',
      pdfAccent: '#2563eb', pdfAccentText: '#ffffff',
      pdfHeaderBg: '#f8fafc', pdfDividerColor: '#e2e8f0',
      fontFamily: 'sans', fontWeight: 'bold', fontSize: 'medium',
      lineSpacing: 'normal', allCaps: false,
      headerAlign: 'left', headerCaps: true, contrast: 'high',
    },
  },
  {
    id: 'classic',
    name: 'Editorial',
    icon: '❋',
    description: 'Deep charcoal on warm ivory. Newspaper-authority feel.',
    tag: 'Law · Consulting',
    settings: {
      pdfTemplate: 'classic',
      userColorsEnabled: true,
      pdfPrimaryText: '#1c1917', pdfMutedText: '#78716c',
      pdfAccent: '#1c1917', pdfAccentText: '#f5f5f4',
      pdfHeaderBg: '#f5f5f4', pdfDividerColor: '#d6d3d1',
      fontFamily: 'mono', fontWeight: 'ultra', fontSize: 'medium',
      lineSpacing: 'compact', allCaps: true,
      headerAlign: 'center', headerCaps: true, contrast: 'ultra',
    },
  },
  {
    id: 'corporate',
    name: 'Executive',
    icon: '◆',
    description: 'Deep navy + soft champagne. Boardroom serious.',
    tag: 'Enterprise · B2B',
    settings: {
      pdfTemplate: 'corporate',
      userColorsEnabled: true,
      pdfPrimaryText: '#0c1e3d', pdfMutedText: '#475569',
      pdfAccent: '#0c1e3d', pdfAccentText: '#e8dcc4',
      pdfHeaderBg: '#f4f2ed', pdfDividerColor: '#c4b896',
      fontFamily: 'sans', fontWeight: 'bold', fontSize: 'medium',
      lineSpacing: 'comfortable', allCaps: false,
      headerAlign: 'center', headerCaps: true, contrast: 'high',
    },
  },
  {
    id: 'minimalist',
    name: 'Whisper',
    icon: '○',
    description: 'Off-white, single hairline, zero clutter.',
    tag: 'Designers · Studios',
    settings: {
      pdfTemplate: 'minimalist',
      userColorsEnabled: true,
      pdfPrimaryText: '#171717', pdfMutedText: '#a3a3a3',
      pdfAccent: '#171717', pdfAccentText: '#ffffff',
      pdfHeaderBg: '#fafafa', pdfDividerColor: '#e5e5e5',
      fontFamily: 'sans', fontWeight: 'normal', fontSize: 'medium',
      lineSpacing: 'comfortable', allCaps: false,
      headerAlign: 'left', headerCaps: false, contrast: 'normal',
    },
  },
  {
    id: 'colorful',
    name: 'Sunset',
    icon: '❉',
    description: 'Warm terracotta on cream. Boutique, cafe, salon.',
    tag: 'Retail · Cafe',
    settings: {
      pdfTemplate: 'modern',
      userColorsEnabled: true,
      pdfPrimaryText: '#7c2d12', pdfMutedText: '#9a3412',
      pdfAccent: '#ea580c', pdfAccentText: '#ffffff',
      pdfHeaderBg: '#fef3ec', pdfDividerColor: '#fdba74',
      fontFamily: 'sans', fontWeight: 'bold', fontSize: 'medium',
      lineSpacing: 'normal', allCaps: false,
      headerAlign: 'center', headerCaps: true, contrast: 'high',
      showTagline: true,
    },
  },
  {
    id: 'minimal',
    name: 'Monoline',
    icon: '⌘',
    description: 'Editorial mono, dense rows, developer aesthetic.',
    tag: 'Dev · Agency',
    settings: {
      pdfTemplate: 'minimal',
      userColorsEnabled: true,
      pdfPrimaryText: '#0a0a0a', pdfMutedText: '#525252',
      pdfAccent: '#16a34a', pdfAccentText: '#ffffff',
      pdfHeaderBg: '#ffffff', pdfDividerColor: '#0a0a0a',
      pdfFontScale: 0.9,
      fontFamily: 'mono', fontWeight: 'ultra', fontSize: 'small',
      lineSpacing: 'compact', allCaps: true,
      headerAlign: 'left', headerCaps: true, contrast: 'ultra',
      showRateLine: false,
    },
  },
  {
    id: 'enterprise',
    name: 'Nordic',
    icon: '❄',
    description: 'Cool teal on frosted white. Calm, professional.',
    tag: 'SaaS · Studios',
    settings: {
      pdfTemplate: 'modern',
      userColorsEnabled: true,
      pdfPrimaryText: '#134e4a', pdfMutedText: '#0f766e',
      pdfAccent: '#0d9488', pdfAccentText: '#ffffff',
      pdfHeaderBg: '#f0fdfa', pdfDividerColor: '#99f6e4',
      pdfDarkenOnPrint: true,
      fontFamily: 'sans', fontWeight: 'bold', fontSize: 'medium',
      lineSpacing: 'normal', allCaps: false,
      headerAlign: 'left', headerCaps: true, contrast: 'high',
      showHSN: true,
    },
  },
  {
    id: 'retail',
    name: 'Bold Retail',
    icon: '▲',
    description: 'Aggressive black + red pop. Fashion, sports, street.',
    tag: 'Fashion · Sports',
    settings: {
      pdfTemplate: 'minimalist',
      userColorsEnabled: true,
      pdfPrimaryText: '#0a0a0a', pdfMutedText: '#404040',
      pdfAccent: '#dc2626', pdfAccentText: '#ffffff',
      pdfHeaderBg: '#ffffff', pdfDividerColor: '#0a0a0a',
      pdfDarkenOnPrint: true,
      fontFamily: 'sans', fontWeight: 'bold', fontSize: 'medium',
      lineSpacing: 'normal', allCaps: true,
      headerAlign: 'left', headerCaps: true, contrast: 'high',
      showHSN: true,
    },
  },
];

// ============================================================================
// Print Settings — app-wide defaults for the thermal printer render.
// Persisted to localStorage key `gst_printSettings`. InvoicePreview merges
// these with per-invoice overrides from invoiceOptions.
//
// Per user feedback (v1.8.3): existing thermal output had inconsistent
// darkness (some gray, some black), Large font size didn't scale properly,
// and users need dedicated controls to match their specific printer.
// Reference receipts from SMART BAZAAR / Reliance show the ideal style:
//   ALL CAPS · BOLD everywhere · consistent dark ink · monospace font
// ============================================================================

export default function PrintSettings() {
  const [settings, setSettings] = useState(getPrintSettings);
  const [showTestPreview, setShowTestPreview] = useState(false);
  const [profile, setProfile] = useState(null);
  const previewRef = useRef(null);
  // v1.9.8 — preview mode toggle so users see the right layout for the
  // change they're making. Sticky preview on the right stays in view as
  // they scroll settings on the left.
  const [previewMode, setPreviewMode] = useState('pdf'); // 'pdf' | 'thermal' | 'both'

  useEffect(() => { getProfile().then(setProfile).catch(() => {}); }, []);
  // v1.10.88 - the signature moved to Branding: the preview and the note follow.
  useEffect(() => {
    const take = (e) => { if (e.detail?.signature) setProfile((p) => (p ? { ...p, signature: p.signature || e.detail.signature } : p)); };
    window.addEventListener('fgsb:signature-moved', take);
    return () => window.removeEventListener('fgsb:signature-moved', take);
  }, []);
  // v1.10.86 - Settings → Company → Business type sets the print style too.
  useEffect(() => {
    const reload = () => setSettings(getPrintSettings());
    window.addEventListener(PRINT_SETTINGS_EVENT, reload);
    return () => window.removeEventListener(PRINT_SETTINGS_EVENT, reload);
  }, []);

  const set = (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    // v1.10.90 (#322) - the browser's storage full (a big letterhead): say so.
    if (!savePrintSettings(next)) toast('This setting could not be saved: the browser storage is full. Remove the letterhead and pick it again.', 'error', 8000);
  };

  // v1.10.36 — Business-type awareness for "Recommended for" tags AND
  // for actually HIDING options that are irrelevant to the active
  // business type. Reported: "if I have selected freelance why it is
  // still showing me retails or other option — thermal etc should also
  // hide according to business type."
  //
  // Two helpers:
  //   isRecommendedForActive([...]) → shows a ★ badge on the option.
  //   isVisibleFor([...])           → returns true if the option should
  //                                   render AT ALL. Any option not
  //                                   listed here is always visible.
  //
  // Empty activeBiz (user hasn't picked a preset yet) shows everything
  // — no premature hiding.
  const activeBiz = settings.activeBusinessPresetId || '';
  const isRecommendedForActive = (recommendedList) => {
    if (!activeBiz) return false;
    return recommendedList.includes(activeBiz);
  };
  const isVisibleFor = (relevantList) => {
    if (!activeBiz) return true;              // no preset → show everything
    return relevantList.includes(activeBiz);  // preset picked → only show if listed
  };
  // Reusable "hidden by business type" note so users understand WHY an
  // option isn't there when their picked preset doesn't need it.
  const HIDDEN_HINT = activeBiz ? (
    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
      Some options are hidden because they don't apply to your "{BUSINESS_PRESETS[activeBiz]?.label}" print style. Click Show all options to see everything.
    </span>
  ) : null;

  const reset = () => {
    setSettings({ ...DEFAULT_PRINT_SETTINGS });
    savePrintSettings({ ...DEFAULT_PRINT_SETTINGS });
    toast('Print settings reset to defaults', 'info');
  };

  const runTestPrint = async () => {
    // Render a sample invoice with current settings, then trigger browser print.
    setShowTestPreview(true);
    // Wait for React to render the preview + fonts to load, then generate PDF.
    setTimeout(async () => {
      try {
        const { jsPDF } = await import('jspdf');
        const html2canvas = (await import('../utils/invoiceCanvas')).default;
        if (!previewRef.current) { toast('Preview not ready', 'error'); return; }

        // v1.10.3 — await fonts + capped scale + blob leak fix.
        if (document.fonts && document.fonts.ready) {
          try { await document.fonts.ready; } catch { /* non-fatal */ }
        }
        // v1.10.11 — buffer-safe mode lowers the scale + JPEG quality
        // and grayscales the capture so old thermal printers with
        // small buffers can accept it.
        const bufSafe = !!settings.thermalBufferSafe;
        const capScale = bufSafe
          ? 2
          : Math.min(6, Math.max(2, Math.round((window.devicePixelRatio || 1) * 1.5)));
        // v1.10.87 (#228) - the A4 preview is shown at half size with CSS
        // zoom, which html2canvas does not understand: every line landed on
        // top of the one before. Captured at full size, then put back.
        const zoomHost = previewMode === 'pdf' ? previewRef.current.parentElement : null;
        const prevZoom = zoomHost ? zoomHost.style.zoom : '';
        if (zoomHost) zoomHost.style.zoom = '1';
        let canvas;
        try {
          canvas = await html2canvas(previewRef.current, {
            scale: capScale,
            backgroundColor: '#ffffff', useCORS: false, logging: false,
          });
        } finally {
          if (zoomHost) zoomHost.style.zoom = prevZoom;
        }
        // Grayscale the canvas in-place when buffer-safe is on. This
        // simplifies the raster the printer driver needs to process.
        if (bufSafe) {
          try {
            const ctx = canvas.getContext('2d');
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const d = img.data;
            for (let i = 0; i < d.length; i += 4) {
              // Luminosity method; also boost contrast so grays snap to B/W.
              const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
              const v = gray < 180 ? 0 : 255;   // hard threshold for dot-matrix feel
              d[i] = d[i + 1] = d[i + 2] = v;
            }
            ctx.putImageData(img, 0, 0);
          } catch { /* CORS-tainted canvas can't be read; fall back to raw */ }
        }
        // v1.10.87 (#228) - an A4 layout prints on A4 pages (it was always an
        // 80 mm strip, the thermal size); thermal stays 80 mm wide.
        let pdf;
        if (previewMode === 'pdf') {
          pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
          addCanvasAsA4Pages(pdf, canvas, false);
        } else {
          const width = 80;
          const height = (canvas.height * width) / canvas.width;
          pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [width, Math.max(150, height)] });
          const jpegQ = bufSafe ? 0.72 : 0.95;
          pdf.addImage(canvas.toDataURL('image/jpeg', jpegQ), 'JPEG', 0, 0, width, height, undefined, 'FAST');
        }

        // v1.10.3 — blob URL revoked in `finally`-equivalent (timer +
        // load handler both trigger cleanup once). Prior code only
        // revoked in onload; if the iframe never loaded (blocked, bad
        // PDF), the blob URL leaked forever.
        const blob = pdf.output('blob');
        const url = URL.createObjectURL(blob);
        let cleaned = false;
        const cleanup = () => { if (!cleaned) { cleaned = true; URL.revokeObjectURL(url); } };
        const timer = setTimeout(cleanup, 90_000);
        let frame = document.getElementById('fgsb-print-frame');
        if (!frame) {
          frame = document.createElement('iframe');
          frame.id = 'fgsb-print-frame';
          frame.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:0;height:0;border:0;';
          document.body.appendChild(frame);
        }
        frame.src = url;
        frame.onload = () => {
          try { frame.contentWindow.focus(); frame.contentWindow.print(); }
          catch { window.open(url, '_blank'); }
          setTimeout(() => { clearTimeout(timer); cleanup(); }, 60_000);
        };
        frame.onerror = () => { clearTimeout(timer); cleanup(); };
        toast('Test print sent to your default printer', 'success');
      } catch (e) {
        console.error('Test print failed', e);
        toast('Test print failed — try Download PDF instead', 'error');
      }
    }, 300);
  };

  // Build the invoiceOptions that flows into the InvoicePreview for the test
  // preview. All the user's chosen print settings map into the thermal-specific
  // invoiceOptions fields that InvoicePreview already reads.
  const previewInvoiceOptions = {
    paperSize: 'thermal80',
    showGST: true,
    showBankDetails: settings.showBankDetails,
    showUPI: settings.showUPI,
    showAmountWords: settings.showAmountWords,
    showTerms: false, showNotes: false,
    thermalFontSize: settings.fontSize,
    thermalCompact: !settings.showRateLine && !settings.showHSN,
    thermalCutMark: settings.cutMark,
    // Custom fields wired in the InvoicePreview thermal render
    thermalFontFamily: settings.fontFamily,
    thermalFontWeight: settings.fontWeight,
    thermalAllCaps: settings.allCaps,
    thermalLineSpacing: settings.lineSpacing,
    thermalContrast: settings.contrast,
    thermalHeaderAlign: settings.headerAlign,
    thermalHeaderCaps: settings.headerCaps,
    thermalShowLogo: settings.showLogo,
    thermalShowHSN: settings.showHSN,
    thermalShowRate: settings.showRateLine,
    thermalQrSize: settings.qrSize,
    thermalFooterMessage: settings.footerMessage,
    thermalFeedLines: settings.feedLines,
    thermalTagline: settings.showTagline ? settings.tagline : '',
  };

  const sample = buildSampleInvoice(profile);

  return (
    <div className="glass-panel p-6 mb-6">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>
            <Printer size={18} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />
            Print &amp; PDF settings
            <span style={{ marginLeft: 6, verticalAlign: -2, display: 'inline-block' }}>
              <HelpButton title="Print & PDF settings" doc="print-settings#how-it-saves" size={16} />
            </span>
          </h3>
          <p className="save-note">Saves as you change it.</p>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
            How every printed and PDF invoice looks. One invoice can still be changed in its Customise invoice panel.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {/* v1.10.86 - "Run setup wizard" removed with the wizard: the business
              type is in Settings → Company, paper and language are on this page. */}
          <button title="Put every print setting back to how it came" className="btn btn-secondary" style={{ fontSize: '0.82rem' }} onClick={reset}>
            <RotateCcw size={14} /> Reset defaults
          </button>
          <button title="Print a sample invoice with these settings" className="btn btn-primary" style={{ fontSize: '0.82rem' }} onClick={runTestPrint}>
            <TestTube size={14} /> Test Print
          </button>
        </div>
      </div>

      {/* v1.9.8 — Split layout: settings scroll on the left, preview stays sticky on the right */}
      <div className="print-settings-layout" style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(340px, 460px)',
        gap: '1.25rem',
        marginTop: '1.25rem',
        alignItems: 'flex-start',
      }}>
        <div className="print-settings-body" style={{ minWidth: 0 }}>

      {/* v1.10.88 - one "Invoice design" card: Print style, the design, saved
           setups and the colours and fonts (see InvoiceDesign below). */}
      <InvoiceDesign settings={settings} set={set} activeBiz={activeBiz}
        replace={(next) => { setSettings(next); savePrintSettings(next); }} />

      {/* v1.10.36 — Info banner shown when a business preset is active,
           explaining that some options are hidden as irrelevant to the
           picked workflow. Users can un-pick the preset to see the full
           menu. */}
      {HIDDEN_HINT && (
        <div style={{ padding: '0.55rem 0.85rem', background: 'var(--primary-light, rgba(30,64,175,0.06))', border: '1px solid var(--border)', borderRadius: 8, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.85rem' }}>ℹ</span>
          {HIDDEN_HINT}
          <button type="button" className="btn btn-secondary"
            style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem', marginLeft: 'auto' }}
            onClick={() => set({ activeBusinessPresetId: '' })}
            title="Clear business type to see every option regardless of relevance">
            Show all options
          </button>
        </div>
      )}

      {/* v1.10.36 — Reported: "if I have selected freelance why it is
           still showing me retails or other option ... thermal etc
           should also hide according to business type". This entire
           thermal-typography/layout/content/footer block is hidden for
           A4-first businesses (freelancer / service / manufacturer /
           wholesale). Retail + restaurant see it. When no biz preset is
           picked, everyone sees it. */}
      {isVisibleFor(['retail_shop', 'restaurant']) ? (
      // v1.10.90 - folded: about 1500px most people set once, if ever.
      <SettingsFold id="print-thermal" title="Thermal receipt options" hint="Font, layout, what prints, footer and cut mark">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
        {/* TYPOGRAPHY — thermal-only since v1.10.9 */}
        <SettingGroup title="Typography (Thermal receipts)" doc="print-settings#thermal-typography">
          <SelectRow label="Font family" value={settings.fontFamily} onChange={v => set({ fontFamily: v })}
            options={[
              ['mono', 'Monospace (Courier) — thermal-optimized'],
              ['sans', 'Sans-serif (Arial-like)'],
            ]}
            hint="Applies to THERMAL receipts only. For A4/A5 PDFs use the 'PDF FONT FAMILY' section below." />
          <SelectRow label="Font size" value={settings.fontSize} onChange={v => set({ fontSize: v })}
            options={[
              ['small', 'Small (fits more per receipt)'],
              ['medium', 'Medium (recommended)'],
              ['large', 'Large'],
              ['xlarge', 'Extra Large (easier for older customers)'],
            ]} />
          <SelectRow label="Font weight" value={settings.fontWeight} onChange={v => set({ fontWeight: v })}
            options={[
              ['normal', 'Normal'],
              ['bold', 'Bold (recommended)'],
              ['ultra', 'Ultra bold (darkest print)'],
            ]}
            hint="Thermal print heads render bold weights much darker than normal — pick bold or ultra for consistent legibility." />
          <ToggleRow label="ALL CAPS mode" value={settings.allCaps} onChange={v => set({ allCaps: v })}
            hint="Renders every text element in UPPERCASE — matches the SMART BAZAAR / Reliance receipt style. Best for high legibility." />
        </SettingGroup>

        {/* LAYOUT */}
        <SettingGroup title="Layout" doc="print-settings#thermal-layout">
          <SelectRow label="Line spacing" value={settings.lineSpacing} onChange={v => set({ lineSpacing: v })}
            options={[
              ['compact', 'Compact (save paper)'],
              ['normal', 'Normal'],
              ['comfortable', 'Comfortable (easier to read)'],
            ]} />
          <SelectRow label="Header alignment" value={settings.headerAlign} onChange={v => set({ headerAlign: v })}
            options={[
              ['center', 'Center (default)'],
              ['left', 'Left-aligned'],
            ]} />
          {/* v1.10.36 — renamed from "Print contrast" — the internal
              `contrast` label + normal/high/ultra options were jargon.
              Users think of thermal fade as "darkness", not "contrast",
              so the label + option names now match the mental model. */}
          <SelectRow label="Thermal ink darkness" value={settings.contrast} onChange={v => set({ contrast: v })}
            options={[
              ['normal', 'Standard'],
              ['high', 'Dark (recommended for older printers)'],
              ['ultra', 'Extra-dark (max)'],
            ]}
            hint="Applies grayscale + contrast filter to logo / QR so faded prints come out darker." />
          <ToggleRow label="Force ALL CAPS in header" value={settings.headerCaps} onChange={v => set({ headerCaps: v })}
            hint="Business name always uppercase (independent of ALL CAPS mode)." />
        </SettingGroup>

        {/* CONTENT */}
        <SettingGroup title="Content" doc="print-settings#thermal-content">
          <ToggleRow label="Show business logo" value={settings.showLogo} onChange={v => set({ showLogo: v })} />
          <ToggleRow label="Show HSN code per item" value={settings.showHSN} onChange={v => set({ showHSN: v })}
            hint="Required for GST compliance if you're printing tax invoices. Turn off for informal counter receipts." />
          <ToggleRow label='Show "Qty × Rate" line per item' value={settings.showRateLine} onChange={v => set({ showRateLine: v })} />
          <ToggleRow label="Show amount in words" value={settings.showAmountWords} onChange={v => set({ showAmountWords: v })} />
          <ToggleRow label="Show bank details" value={settings.showBankDetails} onChange={v => set({ showBankDetails: v })} />
          <ToggleRow label="Show UPI QR code" value={settings.showUPI} onChange={v => set({ showUPI: v })} />
          {settings.showUPI && (
            <SelectRow label="UPI QR size" value={settings.qrSize} onChange={v => set({ qrSize: v })}
              options={[
                ['small', 'Small (60 × 60 px)'],
                ['medium', 'Medium (90 × 90 px)'],
                ['large', 'Large (120 × 120 px)'],
              ]} />
          )}
        </SettingGroup>

        {/* FOOTER */}
        <SettingGroup title="Footer" doc="print-settings#thermal-footer">
          <TextRow label="Custom footer message" value={settings.footerMessage} onChange={v => set({ footerMessage: v })}
            placeholder="Thank you for your business!"
            hint='Appears above the cut mark. Leave blank to hide.' />
          <ToggleRow label='Show cut mark ("✂ cut here")' value={settings.cutMark} onChange={v => set({ cutMark: v })}
            hint="For thermal printers without auto-cutters. Turn off if your printer feeds paper automatically." />
          <SelectRow label="Feed lines after cut" value={String(settings.feedLines)} onChange={v => set({ feedLines: parseInt(v, 10) })}
            options={[['0', 'No extra feed'], ['1', '1 line'], ['2', '2 lines (default)'], ['3', '3 lines'], ['4', '4 lines'], ['6', '6 lines']]}
            hint="Extra blank lines after the cut mark so the tear is clean." />
          <ToggleRow label="Show tagline" value={settings.showTagline} onChange={v => set({ showTagline: v })}
            hint="Optional tagline printed below business name." />
          {settings.showTagline && (
            <TextRow label="Tagline text" value={settings.tagline} onChange={v => set({ tagline: v })}
              placeholder="e.g. Fresh & Local Since 2010" />
          )}
        </SettingGroup>
      </div>
      </SettingsFold>
      ) : (
        /* v1.10.36 — Thermal block hidden for non-thermal presets.
           Show a subtle note so the user knows it's not missing. */
        <div style={{ padding: '0.75rem 1rem', background: 'var(--bg-secondary)', borderRadius: 8, marginBottom: '1rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          🖨 Thermal receipt settings (font, cut mark, feed lines, contrast) are hidden — the <strong>{BUSINESS_PRESETS[activeBiz]?.label}</strong> print style uses A4/A5 PDFs. Use another print style (at the top) if you also print thermal receipts.
        </div>
      )}

      {/* ============================================================ */}
      {/* PDF & UNIVERSAL PRINT FEATURES (v1.9.0) */}
      {/* ============================================================ */}
      <div style={{ marginTop: '1.75rem', padding: '1rem 1.25rem', background: 'var(--bg-secondary)', borderRadius: 8 }}>
        <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', color: 'var(--primary)' }}>
          📄 For every invoice, PDF and paper <HelpButton title="PDF & universal print features" doc="print-settings#pdf-features" size={16} style={{ marginLeft: 6 }} />
        </h4>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 1rem' }}>
          For every paper size, thermal receipts too. Turn any of these on or off at any time.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '1rem' }}>

          {/* AUTO-PRINT */}
          <SettingGroup title="Auto-print" doc="print-settings#auto-print">
            <ToggleRow label="Auto-print on save" value={settings.autoPrintOnSave} onChange={v => set({ autoPrintOnSave: v })}
              hint="Send to your default printer immediately after Save PDF. Perfect for POS counters — no manual click needed." />
          </SettingGroup>

          {/* v1.10.90 - INVOICE PDFS: a copy in Saved Invoices too, or not (components/PdfCopies.jsx). */}
          <SettingGroup title="Invoice PDFs" doc="invoices#pdf-copies">
            <SelectRow label="Where invoice PDFs go" value={settings.pdfCopies === 'copy' ? 'copy' : 'downloads'} onChange={v => set({ pdfCopies: v })}
              options={[['downloads', 'Downloads folder only'], ['copy', 'Also keep a copy in my books folder']]}
              hint={settings.pdfCopies === 'copy'
                ? 'A copy goes in Saved Invoices in your books folder, by company, year and month. Daily backups leave that folder out.'
                : 'Each PDF goes only to your browser\'s Downloads folder. Pick the other choice to also keep a copy with your books.'} />
          </SettingGroup>

          {/* WATERMARK */}
          {/* v1.10.36 — Merged custom-watermark controls (previously in
              their own section ~450 lines below) into this master group.
              Prior split had users toggling on "Use custom text" in one
              place without realising the master "Show watermark" needed
              to be on in the other place. See the deleted duplicate
              section further down + the "warning banner" the v1.10.10
              comment described. */}
          <SettingGroup title="Watermark" doc="print-settings#watermark">
            <ToggleRow label="Show watermark" value={settings.watermarkEnabled} onChange={v => set({ watermarkEnabled: v })}
              hint="Big diagonal stamp across the PDF (e.g. PAID / DUPLICATE / DRAFT)." />
            {settings.watermarkEnabled && (
              <>
                <ToggleRow label="Use custom text instead of preset" value={settings.watermarkUseCustomText}
                  onChange={v => set({ watermarkUseCustomText: v })}
                  hint="Type your own text below (e.g. 'FOR INTERNAL USE'). Turn off to use the PAID/DUPLICATE/etc. preset picker." />
                {settings.watermarkUseCustomText ? (
                  <TextRow label="Custom watermark text" value={settings.watermarkCustomText}
                    onChange={v => set({ watermarkCustomText: v })}
                    placeholder="e.g. FOR INTERNAL USE" />
                ) : (
                  <SelectRow label="Watermark text" value={settings.watermarkText} onChange={v => set({ watermarkText: v })}
                    options={[
                      ['PAID', 'PAID'], ['DUPLICATE', 'DUPLICATE'], ['DRAFT', 'DRAFT'],
                      ['OVERDUE', 'OVERDUE'], ['COPY', 'COPY'], ['ORIGINAL', 'ORIGINAL'],
                      ['CANCELLED', 'CANCELLED'], ['REPRINT', 'REPRINT'],
                    ]} />
                )}
                <SelectRow label="Opacity" value={String(settings.watermarkOpacity)} onChange={v => set({ watermarkOpacity: parseInt(v, 10) })}
                  options={[['5', 'Very faint (5%)'], ['10', 'Faint (10%)'], ['15', 'Medium (15%)'], ['25', 'Strong (25%)'], ['40', 'Very strong (40%)']]} />
              </>
            )}
          </SettingGroup>

          {/* MULTI-COPY — v1.10.36: goods-invoice-only businesses (whole-
              sale, manufacturer) see this. Freelancer / service / retail
              typically don't need GST Rule 48 multi-copy print. */}
          {isVisibleFor(['wholesale', 'manufacturer']) && (
          <SettingGroup title="Multi-copy (GST rule 48)" doc="print-settings#copies">
            <ToggleRow label="Print multiple copies with labels" value={settings.multiCopyEnabled} onChange={v => set({ multiCopyEnabled: v })}
              tag={isRecommendedForActive(['wholesale', 'manufacturer']) ? 'Recommended for your business' : null}
              hint="Prints your invoice N times with corner labels (ORIGINAL FOR RECIPIENT / DUPLICATE FOR TRANSPORTER / etc.). GST rule 48 requires 3 copies for goods, 2 for services. Quotations, proformas and sales orders print one copy with no label." />
            {settings.multiCopyEnabled && (
              <SelectRow label="Number of copies" value={String(settings.multiCopyCount)} onChange={v => set({ multiCopyCount: parseInt(v, 10) })}
                options={[['2', '2 (Original + Duplicate — services)'], ['3', '3 (Original + Duplicate + Triplicate — goods)']]} />
            )}
          </SettingGroup>
          )}

          {/* v1.10.88 - the signature is set in Settings → Business → Branding (see SignatureNote). */}
          <SettingGroup title="Signature" doc="print-settings#signature">
            <SignatureDefault />
            <SignatureNote settings={settings} set={set} profile={profile} />
          </SettingGroup>

          {/* T&C SEPARATE PAGE */}
          <SettingGroup title="Terms &amp; Conditions" doc="print-settings#terms-page">
            <ToggleRow label="Print T&amp;C on a separate page" value={settings.termsSeparatePage} onChange={v => set({ termsSeparatePage: v })}
              hint="For long terms — puts them on page 2 instead of squishing on page 1. Only affects invoices with T&amp;C enabled." />
          </SettingGroup>

          {/* COMPANY LETTERHEAD */}
          <SettingGroup title="Company letterhead" doc="print-settings#letterhead">
            <ToggleRow label="Use pre-printed letterhead image" value={settings.letterheadEnabled} onChange={v => set({ letterheadEnabled: v })}
              hint="Your letterhead fills every page of the PDF and the print, and the invoice prints on top, inside the margins. Best for businesses with formal branded stationery." />
            {settings.letterheadEnabled && (
              <>
                {/* v1.10.91 (#343) - printing on stationery that already has the letterhead. */}
                <ToggleRow label="My paper already has the letterhead printed on it" value={settings.letterheadOnPaper} onChange={v => set({ letterheadOnPaper: v })}
                  hint="Nothing is printed for the letterhead: the invoice goes in the space below it. Set the top and bottom margins under More print options. A picture of your paper, if you upload one, only shows on screen to line things up." />
                {settings.letterheadImage ? (
                  <>
                    <div style={{ padding: '0.5rem', background: '#fff', borderRadius: 4, textAlign: 'center', marginBottom: '0.4rem' }}>
                      <img src={settings.letterheadImage} alt="letterhead" style={{ maxHeight: 100, maxWidth: '100%' }} />
                    </div>
                    <button title="Remove the letterhead from printed invoices" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}
                      onClick={() => set({ letterheadImage: '' })}>
                      Remove letterhead
                    </button>
                  </>
                ) : (
                  <>
                    {/* v1.10.10 — reported: "letterhead not working". Root
                         cause: enabling the toggle without uploading an
                         image left `letterheadImage = ''` which silently
                         does nothing at render time. Warn the user
                         instead of letting them think it's on. */}
                    {!settings.letterheadOnPaper && <div style={{ padding: '0.5rem 0.75rem', background: 'var(--warn-bg)', border: '1px solid var(--warn-border)', color: 'var(--warn-text)', borderRadius: 6, fontSize: '0.78rem', marginBottom: '0.6rem' }}>
                      ⚠ Letterhead is enabled but no image is uploaded yet. Upload a PNG or JPG below (A4 recommended) — the toggle does nothing until an image is set.
                    </div>}
                    <label style={{ fontSize: '0.78rem', display: 'block', marginBottom: 3 }}>Upload letterhead (PNG / JPG, A4 recommended)</label>
                    <input type="file" accept="image/png,image/jpeg,image/webp"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        // v1.10.90 (#322) - any size: made small enough here (1600 px JPEG).
                        shrinkPicture(file, 'letterhead')
                          .then((dataUrl) => set({ letterheadImage: dataUrl }))
                          .catch(() => toast('Could not read this picture. Try a PNG or JPG.', 'warning'));
                      }}
                      style={{ fontSize: '0.78rem' }} />
                  </>
                )}
                <ToggleRow label="Hide invoice header block" value={settings.letterheadHideHeader} onChange={v => set({ letterheadHideHeader: v })}
                  hint="When letterhead already has your business info, hide the generated header block to avoid duplication." />
              </>
            )}
          </SettingGroup>

        </div>

        {/* v1.10.90 (easy settings) - the settings few people change, in one fold. */}
        <SettingsFold id="print-more" title="More print options" hint="Margins, page numbers, QR codes, PDF quality, printer fixes, date and number format">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '1rem' }}>

          {/* PAGE NUMBERS + HEADER */}
          <SettingGroup title="Multi-page invoices" doc="print-settings#multi-page">
            {/* v1.10.74 - the PDF numbers page 2 onwards only; page 1 has no number */}
            <ToggleRow label="Page numbers on pages 2+" value={settings.pageNumbersEnabled} onChange={v => set({ pageNumbersEnabled: v })}
              hint='Shows "Page 2 of 5" bottom-right on pages 2+. The first page is not numbered.' />
            <ToggleRow label="Business name header on pages 2+" value={settings.pageHeaderEnabled} onChange={v => set({ pageHeaderEnabled: v })}
              hint="Repeats your business name at the top so multi-page invoices look professional." />
          </SettingGroup>

          {/* MARGINS */}
          <SettingGroup title="Print margins (mm)" doc="print-settings#margins">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
              <NumInput label="Top" value={settings.marginTop} onChange={v => set({ marginTop: v })} />
              <NumInput label="Bottom" value={settings.marginBottom} onChange={v => set({ marginBottom: v })} />
              <NumInput label="Left" value={settings.marginLeft} onChange={v => set({ marginLeft: v })} />
              <NumInput label="Right" value={settings.marginRight} onChange={v => set({ marginRight: v })} />
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '3px 0 0' }}>
              For users printing on pre-printed letterhead — shift content down to avoid your logo, or in from the edge to fit binding.
            </p>
          </SettingGroup>

          {/* BARCODE + QR */}
          <SettingGroup title="Verification codes" doc="print-settings#verification-codes">
            <ToggleRow label="Invoice number as QR" value={settings.invoiceQrEnabled} onChange={v => set({ invoiceQrEnabled: v })}
              tag={isRecommendedForActive(['manufacturer', 'wholesale']) ? 'Recommended for your business' : null}
              hint="Prints a QR of the invoice number (or verification URL if set below) in the bottom-right corner." />
            {settings.invoiceQrEnabled && (
              <TextRow label="Verification URL (optional)" value={settings.invoiceQrUrl} onChange={v => set({ invoiceQrUrl: v })}
                placeholder="https://mycompany.com/verify/{invoice_number}"
                hint="{invoice_number} gets replaced with the actual invoice #. Leave blank to encode just the number." />
            )}
            <ToggleRow label="Invoice number as barcode text" value={settings.invoiceBarcodeEnabled} onChange={v => set({ invoiceBarcodeEnabled: v })}
              hint="Prints the invoice number in large monospace at the bottom-left for warehouse scanning / filing." />
          </SettingGroup>

          {/* FEEDBACK QR — v1.10.36: consumer-facing "how was your
              service" QR only meaningful for retail counters and
              restaurants. Freelancer / service / wholesale / manufacturer
              don't send this to their B2B clients. */}
          {isVisibleFor(['retail_shop', 'restaurant']) && (
          <SettingGroup title="Customer feedback QR" doc="print-settings#feedback-qr">
            <ToggleRow label="Feedback / review QR" value={settings.feedbackQrEnabled} onChange={v => set({ feedbackQrEnabled: v })}
              tag={isRecommendedForActive(['retail_shop', 'restaurant']) ? 'Recommended for your business' : null}
              hint="Adds a QR at the bottom-left of the PDF that opens a URL — Google Reviews, feedback form, WhatsApp chat, anything you want." />
            {settings.feedbackQrEnabled && (
              <>
                <TextRow label="URL to encode" value={settings.feedbackQrUrl} onChange={v => set({ feedbackQrUrl: v })}
                  placeholder="e.g. https://g.page/r/YOUR_ID/review" />
                <TextRow label="Label above QR" value={settings.feedbackQrLabel} onChange={v => set({ feedbackQrLabel: v })}
                  placeholder="Rate us · Give feedback" />
              </>
            )}
          </SettingGroup>
          )}

          {/* v1.10.11 — COMPACT HEADER + THERMAL BUFFER-SAFE MODE */}
          <SettingGroup title="Layout &amp; printer compatibility" doc="print-settings#thermal-compatibility">
            <ToggleRow label="Compact upper header (fit more items on page 1)"
              value={settings.headerCompact} onChange={v => set({ headerCompact: v })}
              hint="Shrinks the header, billing block, and Place-of-Supply spacing so the items table starts higher up. Best when your invoices routinely spill to page 2 because of large headers." />
            <ToggleRow label="Thermal buffer-safe mode (for old / low-memory receipt printers)"
              value={settings.thermalBufferSafe} onChange={v => set({ thermalBufferSafe: v })}
              tag={isRecommendedForActive(['retail_shop', 'restaurant']) ? 'Recommended for your business' : null}
              hint="Uses grayscale, drops render scale for thermal captures, and lowers JPEG quality. Helps ₹800–₹2000 thermal printers with small internal buffers avoid stuck B/W print jobs." />
            {/* v1.10.42 — Thermal delivery mode (Direct HTML vs PDF). */}
            <SelectRow label="Thermal print method"
              value={settings.thermalPrintMode || 'direct'}
              onChange={v => set({ thermalPrintMode: v })}
              options={[
                ['direct', 'Direct HTML — sharper, faster (recommended)'],
                ['pdf',    'Via PDF — safer fallback for finicky printers'],
              ]}
              hint="Direct sends invoice text as vector to the printer — 203-dpi thermal renders it sharply. If your printer or browser mis-handles the direct path, switch to Via PDF for the pre-v1.10.42 raster behaviour." />
          </SettingGroup>

          {/* v1.10.88 - Custom prefix per invoice type moved to Settings -> Invoices (InvoiceDefaults.jsx). */}

          {/* REPRINT INDICATOR — v1.10.36: POS-reprint counter only
              meaningful for retail counters (customer wants a duplicate
              of yesterday's bill). B2B invoicing rarely reprints. */}
          {isVisibleFor(['retail_shop', 'restaurant']) && (
          <SettingGroup title="Reprint tracking" doc="print-settings#reprint">
            <ToggleRow label="Show REPRINT badge on reprints" value={settings.reprintLabelEnabled} onChange={v => set({ reprintLabelEnabled: v })}
              tag={isRecommendedForActive(['retail_shop', 'restaurant']) ? 'Recommended for your business' : null}
              hint="Automatic red badge in the top-left of the PDF when an invoice has been printed before. Tracks how many times each bill was printed." />
          </SettingGroup>
          )}

          {/* PRINT QUALITY */}
          <SettingGroup title="PDF quality vs file size" doc="print-settings#pdf-quality">
            <SelectRow label="Print quality" value={settings.pdfQuality} onChange={v => set({ pdfQuality: v })}
              options={[
                ['draft', 'Draft — smallest file (email-friendly)'],
                ['standard', 'Standard — balanced'],
                ['hd', 'HD — sharpest, largest file (default)'],
              ]}
              hint="Draft = ~50% smaller PDFs, fine for emailing. HD = crisper text at 100% zoom, larger file, better for physical archive." />
          </SettingGroup>

          {/* DUAL CURRENCY (foreign clients) — v1.10.36: only relevant
              for freelancer / service businesses billing foreign clients
              in INR + USD/EUR/GBP. Retail/restaurant/wholesale/manuf
              are domestic-only in the vast majority of cases. */}
          {isVisibleFor(['freelancer', 'service']) && (
          <SettingGroup title="Dual currency display" doc="print-settings#dual-currency">
            <ToggleRow label="Show foreign-currency equivalent" value={settings.dualCurrencyEnabled} onChange={v => set({ dualCurrencyEnabled: v })}
              tag={isRecommendedForActive(['freelancer', 'service']) ? 'Recommended for your business' : null}
              hint="For INR invoices to foreign clients, shows the total in a second currency next to the ₹ amount, at the rate set here. For invoices billed in USD, EUR... it adds the ₹ total to the exchange rate line, at that invoice's own rate. No live conversion." />
            {settings.dualCurrencyEnabled && (
              <>
                <SelectRow label="Secondary currency" value={settings.dualCurrencyCode} onChange={v => set({ dualCurrencyCode: v })}
                  options={[
                    ['USD', 'USD ($)'], ['EUR', 'EUR (€)'], ['GBP', 'GBP (£)'],
                    ['AED', 'AED (د.إ)'], ['SGD', 'SGD (S$)'], ['AUD', 'AUD (A$)'], ['JPY', 'JPY (¥)'],
                  ]} />
                <NumInput label={`Rate (1 ${settings.dualCurrencyCode} = ? INR)`} value={settings.dualCurrencyRate}
                  onChange={v => set({ dualCurrencyRate: v })} min={0.01} max={10000} />
                <SelectRow label="Display position" value={settings.dualCurrencyPosition} onChange={v => set({ dualCurrencyPosition: v })}
                  options={[
                    ['below', 'On a line below the ₹ amount'],
                    ['inline', 'Inline in parentheses'],
                  ]} />
              </>
            )}
          </SettingGroup>
          )}

          {/* v1.9.2 — DARKEN ON PRINT */}
          <SettingGroup title="Print darkness" doc="print-settings#print-darkness">
            <ToggleRow label="Force darker text on printed PDF" value={settings.pdfDarkenOnPrint} onChange={v => set({ pdfDarkenOnPrint: v })}
              hint="Fixes light-gray labels + addresses fading on paper printers. Applies automatically when generating the PDF (screen view is unchanged). Turn off if your printer already prints greys crisply." />
          </SettingGroup>
        </div>

      {/* -- FORMATTING (date, number, currency) -- */}
      <div style={{ marginTop: '1.5rem', padding: '1rem 1.25rem', background: 'var(--bg-secondary)', borderRadius: 8 }}>
        <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.95rem', color: 'var(--primary)' }}>
          📅 Date, number and currency format <HelpButton title="Formatting: date, number, currency" doc="print-settings#formats" size={16} style={{ marginLeft: 6 }} />
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
          <SelectRow label="Date format" value={settings.dateFormat} onChange={v => set({ dateFormat: v })}
            options={[
              ['dd-mon-yyyy', '02 Apr 2026 (Indian)'],
              ['dd-mmm-yyyy', '02-Apr-2026'],
              ['dd-mm-yyyy', '02/04/2026'],
              ['mm-dd-yyyy', '04/02/2026 (US)'],
              ['yyyy-mm-dd', '2026-04-02'],
              ['iso', 'ISO 8601'],
            ]} />
          <SelectRow label="Number grouping" value={settings.numberFormat} onChange={v => set({ numberFormat: v })}
            options={[
              ['indian', '1,00,000.00 (Indian)'],
              ['western', '100,000.00 (Western)'],
              ['european', '100.000,00 (European)'],
            ]} />
          <SelectRow label="Decimal places" value={String(settings.decimalPlaces)} onChange={v => set({ decimalPlaces: parseInt(v, 10) })}
            options={[['0', '0 (no decimals)'], ['2', '2 (default)'], ['3', '3'], ['4', '4']]} />
          <SelectRow label="Currency symbol position" value={settings.currencyPosition} onChange={v => set({ currencyPosition: v })}
            options={[['before', '₹100 (before number)'], ['after', '100₹ (after number)']]} />
        </div>
      </div>
        </SettingsFold>
      </div>

      {/* ============================================================ */}
      {/* v1.9.3 — Full user control: 14 new dynamic sections */}
      {/* ============================================================ */}

      {/* v1.10.36 — DELETED the duplicate business-type-preset block that
           lived here. Was rendering the same picker twice — once buried
           way down, once (as of v1.10.36) hoisted to the top of the
           panel where it belongs. Moved above the Visual style picker
           to establish a "first pick your business, then style" order. */}

      {/* -- SECTION LABELS (multi-language + custom text) -- */}
      <div style={{ marginTop: '1.5rem', padding: '1rem 1.25rem', background: 'var(--bg-secondary)', borderRadius: 8 }}>
        <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.95rem', color: 'var(--primary)' }}>
          🌐 Section labels: language and your own words <HelpButton title="Section labels and language" doc="print-settings#labels-language" size={16} style={{ marginLeft: 6 }} />
        </h4>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 0.75rem' }}>
          Print the invoice words in Hindi, Tamil, Marathi or Bengali, or type your own word for any of them (it wins over the language).
        </p>
        <SelectRow label="Language preset" value={settings.labelLanguage} onChange={v => set({ labelLanguage: v })}
          options={[
            ['en', 'English'],
            ['hi', 'हिन्दी (Hindi)'],
            ['ta', 'தமிழ் (Tamil)'],
            ['mr', 'मराठी (Marathi)'],
            ['bn', 'বাংলা (Bengali)'],
          ]} />
        <div style={{ marginTop: '0.75rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem' }}>
          <TextRow label='"BILL TO" label' value={settings.labelBillTo} onChange={v => set({ labelBillTo: v })}
            placeholder={LABEL_PRESETS[settings.labelLanguage]?.billTo || LABEL_PRESETS.en.billTo} />
          <TextRow label='"PLACE OF SUPPLY" label' value={settings.labelPlaceOfSupply} onChange={v => set({ labelPlaceOfSupply: v })}
            placeholder={LABEL_PRESETS[settings.labelLanguage]?.placeOfSupply || LABEL_PRESETS.en.placeOfSupply} />
          <TextRow label='"BANK DETAILS" label' value={settings.labelBankDetails} onChange={v => set({ labelBankDetails: v })}
            placeholder={LABEL_PRESETS[settings.labelLanguage]?.bankDetails || LABEL_PRESETS.en.bankDetails} />
          <TextRow label='"AMOUNT IN WORDS" label' value={settings.labelAmountInWords} onChange={v => set({ labelAmountInWords: v })}
            placeholder={LABEL_PRESETS[settings.labelLanguage]?.amountInWords || LABEL_PRESETS.en.amountInWords} />
          <TextRow label='"TERMS & CONDITIONS" label' value={settings.labelTerms} onChange={v => set({ labelTerms: v })}
            placeholder={LABEL_PRESETS[settings.labelLanguage]?.terms || LABEL_PRESETS.en.terms} />
          <TextRow label='"NOTES" label' value={settings.labelNotes} onChange={v => set({ labelNotes: v })}
            placeholder={LABEL_PRESETS[settings.labelLanguage]?.notes || LABEL_PRESETS.en.notes} />
          {/* v1.10.36 — Removed "Authorized Signatory" override row.
              InvoicePreview.jsx never calls getLabel(_, 'authorizedSignatory')
              — the signature block uses a hardcoded label. Row was
              silently doing nothing when users typed in it. */}
        </div>
      </div>

      {/* v1.10.88 - Round off moved to Settings -> Invoices (InvoiceDefaults.jsx). */}

      {/* v1.10.88 (#246) - Row density is now "Row spacing" in the Invoice design card. */}

      {/* v1.10.36 — DELETED the duplicate "Custom watermark text"
           section. Its two controls (watermarkUseCustomText + custom
           text input) are now inside the master Watermark SettingGroup
           above, gated by `watermarkEnabled` so users can't turn on
           custom text without also turning on the master toggle. Kills
           the cross-panel bug the v1.10.10 comment referenced. */}

      {/* v1.10.88 - Custom tax rate presets moved to Settings -> Invoices (InvoiceDefaults.jsx). */}

      {/* v1.10.5 — audit M25. Three unwired UI sections deleted here:
           * "Custom fields (default on every invoice)" — customInvoiceFields
             was saved but never rendered on the invoice.
           * "Items table column widths" — columnWidths were saved but no
             code applied them to .inv-table columns.
           * "Payment reminder scheduling" (below saved-templates) —
             reminderTemplate + reminderDaysAfter* had no send-side wiring.
         The setting defaults stay in printSettings.js so existing
         localStorage payloads still parse (extra keys are ignored). If
         someone wants these features, the settings shape is ready — the
         missing piece is the consumer code. */}

      {/* v1.10.5 — reminder-scheduling UI removed. See M25 audit note
           above the SAVED TEMPLATES section. Notification bell still
           surfaces overdue bills using `reminderEnabled` alone. */}

        </div>{/* end .print-settings-body */}

        {/* v1.9.8 — Sticky preview pane. Stays in view while user scrolls
             settings on the left. Tab toggle at top switches between the
             PDF (A4) and Thermal (80mm) render. Split view shows both. */}
        <div className="print-settings-preview-pane" style={{
          position: 'sticky', top: '1rem',
          maxHeight: 'calc(100vh / var(--ui-zoom, 1) - 2rem)',
          padding: '1rem',
          background: 'var(--bg-secondary)',
          borderRadius: 8,
          display: 'flex', flexDirection: 'column', gap: '0.75rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <strong style={{ fontSize: '0.9rem' }}>
              <Info size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} />
              Live preview <HelpButton title="Live preview" doc="print-settings#preview" size={16} style={{ marginLeft: 6 }} />
            </strong>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Updates as you type</span>
          </div>

          {/* Preview mode tabs */}
          <div style={{ display: 'flex', gap: '0.25rem', background: 'var(--card)', padding: '0.25rem', borderRadius: 6 }}>
            {[
              ['pdf', '📄 PDF (A4)'],
              ['thermal', '🖨 Thermal (80mm)'],
              ['both', '⊞ Split view'],
            ].map(([key, label]) => (
              <button title={{ pdf: 'Show the A4 PDF preview', thermal: 'Show the 80mm thermal receipt preview', both: 'Show both previews side by side' }[key]} key={key} type="button"
                onClick={() => setPreviewMode(key)}
                style={{
                  flex: 1, padding: '0.35rem', border: 'none', borderRadius: 4,
                  background: previewMode === key ? 'var(--primary)' : 'transparent',
                  color: previewMode === key ? '#fff' : 'var(--text)',
                  fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
                }}>
                {label}
              </button>
            ))}
          </div>

          {/* Preview canvas — scrolls internally so left settings scroll independently.
              CSS transform: scale doesn't shrink the layout box, so we wrap the
              scaled invoice in a container sized to the post-scale dimensions.
              Otherwise the 210mm A4 pushes out of the pane and content clips. */}
          <div style={{ overflow: 'auto', flex: 1, background: '#fff', padding: '0.75rem', borderRadius: 6, minHeight: 200 }}>
            {previewMode === 'both' ? (
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ zoom: 0.42, minWidth: 0 }}>
                  <InvoicePreview
                    profile={sample.profile}
                    client={sample.client}
                    details={sample.details}
                    items={sample.items}
                    totals={sample.totals}
                    invoiceType={sample.invoiceType}
                    options={{ ...previewInvoiceOptions, paperSize: 'a4' }}
                    customTerms="" customNotes="" extraSections={[]}
                  />
                </div>
                <div style={{ zoom: 0.85, minWidth: 0 }}>
                  <InvoicePreview
                    profile={sample.profile}
                    client={sample.client}
                    details={sample.details}
                    items={sample.items}
                    totals={sample.totals}
                    invoiceType={sample.invoiceType}
                    options={{ ...previewInvoiceOptions, paperSize: 'thermal80' }}
                    customTerms="" customNotes="" extraSections={[]}
                  />
                </div>
              </div>
            ) : previewMode === 'pdf' ? (
              <div style={{ zoom: 0.5, minWidth: 0 }}>
                <InvoicePreview
                  ref={previewRef}
                  profile={sample.profile}
                  client={sample.client}
                  details={sample.details}
                  items={sample.items}
                  totals={sample.totals}
                  invoiceType={sample.invoiceType}
                  options={{ ...previewInvoiceOptions, paperSize: 'a4' }}
                  customTerms="" customNotes="" extraSections={[]}
                />
              </div>
            ) : (
              <div style={{ margin: '0 auto', width: 'fit-content' }}>
                <InvoicePreview
                  ref={previewRef}
                  profile={sample.profile}
                  client={sample.client}
                  details={sample.details}
                  items={sample.items}
                  totals={sample.totals}
                  invoiceType={sample.invoiceType}
                  options={{ ...previewInvoiceOptions, paperSize: 'thermal80' }}
                  customTerms="" customNotes="" extraSections={[]}
                />
              </div>
            )}
          </div>
        </div>
      </div>{/* end .print-settings-layout */}

      {/* Hidden preview for the actual test-print rendering */}
      {showTestPreview && null}
    </div>
  );
}

// ---- small building blocks -------------------------------------------------

// `doc` is the docs section about this group (its ? button).
function SettingGroup({ title, doc, children }) {
  return (
    <div>
      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: 4 }}>
        {title}
        {doc && <HelpButton title={title} doc={doc} size={16} style={{ width: 24, height: 24 }} />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        {children}
      </div>
    </div>
  );
}

// v1.10.36 — ToggleRow gained an optional `tag` prop for the
// "Recommended for retail" / "Recommended for wholesale" etc. badges.
// Kept optional so unrelated toggles render exactly as before.
function ToggleRow({ label, value, onChange, hint, tag }) {
  return (
    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer', fontSize: '0.82rem' }}>
      <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)}
        style={{ marginTop: 2, accentColor: 'var(--primary)' }} />
      <span style={{ flex: 1 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        {tag && <span style={{
          display: 'inline-block', marginLeft: 6,
          fontSize: '0.6rem', fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: '0.04em',
          padding: '1px 6px', borderRadius: 999,
          background: 'var(--primary-light, rgba(30,64,175,0.1))',
          color: 'var(--primary)',
        }}>★ {tag}</span>}
        {hint && <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>{hint}</span>}
      </span>
    </label>
  );
}

function SelectRow({ label, value, onChange, options, hint }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 3 }}>{label}</label>
      <select className="form-input" style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem' }}
        value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {hint && <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>{hint}</p>}
    </div>
  );
}

function ExtraFieldsEditor({ fields, onChange }) {
  const [label, setLabel] = useState('');
  return (
    <div>
      {(fields || []).map((f, i) => (
        <div key={i} style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.35rem' }}>
          <input type="text" value={f.label} className="form-input"
            style={{ fontSize: '0.82rem', padding: '0.35rem', flex: 1 }}
            onChange={e => {
              const next = [...fields];
              next[i] = { ...next[i], label: e.target.value };
              onChange(next);
            }} />
          <button type="button" className="icon-btn icon-btn-red"
            onClick={() => onChange(fields.filter((_, j) => j !== i))}
            title="Remove"><Trash2 size={14} /></button>
        </div>
      ))}
      {(fields || []).length < 5 && (
        <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem' }}>
          <input type="text" value={label} onChange={e => setLabel(e.target.value)}
            placeholder="e.g. PO Reference"
            className="form-input" style={{ fontSize: '0.82rem', padding: '0.35rem', flex: 1 }} />
          <button title="Add this field to your invoices" type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem' }}
            onClick={() => {
              if (!label.trim()) return;
              onChange([...(fields || []), { label: label.trim(), value: '' }]);
              setLabel('');
            }}>Add field</button>
        </div>
      )}
    </div>
  );
}

// ---- v1.10.88 - Invoice design ---------------------------------------------
// Asked for: one "Invoice design" card instead of five pickers (Print style,
// Visual style, PDF template style, PDF Style Editor, My saved templates).
// Only the screen changed: every setting keeps its key and its values.
//   Print style       -> activeBusinessPresetId + that type's print settings
//                        (what prints: HSN, copies, receipt footer ...).
//   Design (cards)    -> DESIGN_PRESETS: pdfTemplate + colours + receipt type;
//                        activePresetId marks the card.
//   Layout only       -> pdfTemplate alone (was the "Template" list).
//   My saved setups   -> savedTemplates (every print setting, by name).
//   Colours and fonts -> userColorsEnabled, pdf* colours, pdfFontFamily, pdfFontScale.
// A new invoice takes its design from the invoice screen (invoiceOptions.pdfStyle,
// kept with the invoice defaults); pdfTemplate is used only when that is ''.
const LAYOUTS = [
  ['modern', 'Modern', 'a coloured header'],
  ['classic', 'Classic', 'professional and plain'],
  ['minimal', 'Minimal', 'clean, lots of white space'],
  ['corporate', 'Corporate', 'formal blue'],
  ['minimalist', 'Minimalist', 'grey, no colour'],
  ['boxed', 'Boxed grid', 'ruled boxes, like a quotation pad'],
  ['tally', 'Tally style', 'order boxes, HSN tax summary, declaration'],
  ['compact-gst', 'Compact GST', 'compact layout with GST columns'],
];
const layoutName = (id) => LAYOUTS.find(([v]) => v === id)?.[1] || id;
// Values as saved since v1.9.3 ('comfortable' is shown as Roomy).
const ROW_SPACING = [
  ['compact', 'Compact', 'Tighter item rows: more items on a page, less paper'],
  ['normal', 'Normal', 'The usual space between item rows'],
  ['comfortable', 'Roomy', 'More space between item rows: easier to read'],
];
const CARD_HEAD = { fontSize: '0.82rem', fontWeight: 700, margin: '0 0 0.45rem', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' };
const LINK_BTN = { background: 'none', border: 0, color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', padding: 0 };

// The design new invoices start with, as the invoice screen reads it: the
// server copy of the invoice defaults, else this browser's. Missing = none of
// its own (v1.10.90: new invoices then use the design chosen here).
const newInvoiceDesignOf = (o) => ({ pdfStyle: o?.pdfStyle || '', accentColor: o?.accentColor || '' });
function useNewInvoiceDesign() {
  const [saved, setSaved] = useState(() => {
    try { return newInvoiceDesignOf(JSON.parse(localStorage.getItem('freegstbill_invoiceOptions') || '{}')); } catch { return newInvoiceDesignOf({}); }
  });
  useEffect(() => { getInvoiceDisplayOptions().then((o) => { if (o) setSaved(newInvoiceDesignOf(o)); }).catch(() => {}); }, []);
  return [saved, setSaved];
}

function InvoiceDesign({ settings, set, replace, activeBiz }) {
  const [newInv, setNewInv] = useNewInvoiceDesign();
  const stopOverride = async () => {
    const patch = { pdfStyle: '', ...(newInv.accentColor ? { accentColor: '' } : {}) };
    const ok = await patchInvoiceDefaults(patch);
    setNewInv((s) => ({ ...s, ...patch }));
    toast(ok ? 'New invoices now use the design chosen here' : 'Saved on this computer only: the app could not be reached. Try again when it is running.', ok ? 'success' : 'warning');
  };
  const pickDesign = (preset) => {
    set({ ...preset.settings, activePresetId: preset.id });
    toast(`Applied "${preset.name}" design. You can still change anything.`, 'success');
  };
  const loadSetup = async (tpl) => {
    if (!await confirmAction({
      title: `Use your saved setup "${tpl.name}"?`,
      message: 'This replaces all your print settings with the ones saved in it. Save the current setup first if you want to come back to it.',
      confirmLabel: 'Use this setup',
      tone: 'warning',
    })) return;
    // The list of saved setups stays as it is now (an older setup held an
    // older copy of the list).
    replace({ ...tpl.settings, savedTemplates: settings.savedTemplates || [] });
    toast(`Now using "${tpl.name}"`, 'success');
  };
  return (
    <div style={{ padding: '0.85rem 1rem', background: 'linear-gradient(135deg, var(--bg-secondary), var(--card))', border: '1px solid var(--border)', borderRadius: 10, marginBottom: '1rem' }}>
      <h4 style={{ margin: '0 0 0.2rem', fontSize: '0.95rem', color: 'var(--primary)', display: 'flex', alignItems: 'center' }}>
        🎨 Invoice design <HelpButton title="Invoice design" doc="print-settings#invoice-design" size={16} />
      </h4>
      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 0.75rem' }}>
        How your invoices and receipts look. The preview on the right shows each change.
      </p>
      {/* Only when it really differs from the layout chosen here: most people
          never saved one, and Classic on both sides is no conflict. */}
      {newInv.pdfStyle && (newInv.pdfStyle !== (settings.pdfTemplate || 'classic') || newInv.accentColor) && (
        <div style={{ padding: '0.55rem 0.8rem', background: 'var(--warn-bg)', border: '1px solid var(--warn-border)', color: 'var(--warn-text)', borderRadius: 8, fontSize: '0.8rem', marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ flex: '1 1 260px' }}>
            New invoices use the design you saved from the invoice screen (<strong>{layoutName(newInv.pdfStyle)}</strong>{newInv.accentColor ? ' and its colour' : ''}), not the one chosen here.
          </span>
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }} onClick={stopOverride}
            title="New invoices will use the design chosen on this page. Invoices you already saved do not change.">
            Stop using it
          </button>
        </div>
      )}
      <PrintStyleRow settings={settings} set={set} activeBiz={activeBiz} />
      <div style={{ ...CARD_HEAD, marginTop: '0.9rem' }}>
        Design <HelpButton title="Design" doc="print-settings#visual-style" size={16} />
        <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.72rem' }}>colours and type for PDFs and receipts, or one of your saved setups</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
        {DESIGN_PRESETS.map((preset) => (
          <DesignCard key={preset.id} preset={preset} active={settings.activePresetId === preset.id} onPick={() => pickDesign(preset)} />
        ))}
        {(settings.savedTemplates || []).map((tpl, i) => (
          <SavedSetupCard key={`saved-${i}`} tpl={tpl} onLoad={() => loadSetup(tpl)}
            onDelete={() => set({ savedTemplates: settings.savedTemplates.filter((_, j) => j !== i) })} />
        ))}
      </div>
      <SaveSetupRow settings={settings} set={set} />
      <div style={{ ...CARD_HEAD, marginTop: '0.9rem' }}>
        Layout only <HelpButton title="Layout only" doc="print-settings#template" size={16} />
        <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.72rem' }}>keeps your colours; for A4 and A5 PDFs (receipts have their own)</span>
      </div>
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        {LAYOUTS.map(([id, label, desc]) => (
          <button key={id} type="button" className={`type-chip ${settings.pdfTemplate === id ? 'type-chip-active' : ''}`}
            onClick={() => set({ pdfTemplate: id, activePresetId: '' })}
            title={`Use the ${label} layout (${desc}) and keep your colours`}>{label}</button>
        ))}
      </div>
      {/* v1.10.88 (#246) - rowDensity (was "Row density", further down the page). */}
      <div style={{ ...CARD_HEAD, marginTop: '0.9rem' }}>
        Row spacing <HelpButton title="Row spacing" doc="print-settings#row-density" size={16} />
        <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.72rem' }}>space between the item rows on A4 and A5 PDFs; Compact saves paper (receipts have their own)</span>
      </div>
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        {ROW_SPACING.map(([id, label, tip]) => (
          <button key={id} type="button" className={`type-chip ${(settings.rowDensity || 'normal') === id ? 'type-chip-active' : ''}`}
            onClick={() => set({ rowDensity: id })} title={tip}>{label}</button>
        ))}
      </div>
      <ColoursAndFonts settings={settings} set={set} />
    </div>
  );
}

// Print style: what prints, set by the business type (v1.10.86).
function PrintStyleRow({ settings, set, activeBiz }) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.88rem' }}>
        <span>
          Print style: <strong>{BUSINESS_PRESETS[activeBiz]?.label.replace(/^\W+\s*/u, '') || 'Standard'}</strong>
          {activeBiz && activeBiz === getBusinessType() && <span style={{ color: 'var(--text-muted)' }}> (from your business type)</span>}
        </span>
        <button title="Go to Settings to change your business type" type="button" className="btn-link" style={LINK_BTN}
          onClick={() => window.dispatchEvent(new CustomEvent('fgsb:settings-open', { detail: 'section-biztype' }))}>
          Change business type
        </button>
        <HelpButton title="Print style" doc="print-settings#business-type" size={16} />
      </div>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>What prints on your bills: receipt or A4, HSN, copies, footer and more.</p>
      <details style={{ marginTop: '0.4rem' }}>
        <summary style={{ cursor: 'pointer', fontSize: '0.78rem', color: 'var(--text-muted)' }}>Use another print style (keeps your business type)</summary>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', marginTop: '0.5rem' }}>
          {Object.entries(BUSINESS_PRESETS).map(([key, preset]) => {
            const active = settings.activeBusinessPresetId === key;
            return (
              <button title={`Use the ${preset.label} print style`} key={key} type="button"
                onClick={async () => {
                  if (!await confirmAction({
                    title: `Apply "${preset.label}" preset?`,
                    message: `This will overwrite ${Object.keys(preset.patch).length} print settings on top of your current setup. You can undo by picking "Reset defaults".`,
                    confirmLabel: 'Apply preset',
                    tone: 'warning',
                  })) return;
                  set({ ...applyBusinessPreset(settings, key), activeBusinessPresetId: key });
                  toast(`Applied "${preset.label}" preset`, 'success');
                }}
                style={{
                  padding: '0.65rem 0.7rem',
                  border: active ? '2px solid var(--primary)' : '1px solid var(--border)',
                  borderRadius: 8,
                  background: active ? 'var(--primary-light, rgba(30,64,175,0.08))' : 'var(--card)',
                  cursor: 'pointer', textAlign: 'left',
                  display: 'flex', flexDirection: 'column', gap: '3px',
                  transition: 'all 0.15s',
                }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                  <strong style={{ fontSize: '0.82rem' }}>{preset.label}</strong>
                  {active && <span style={{ fontSize: '0.62rem', color: 'var(--primary)', fontWeight: 700 }}>IN USE</span>}
                </div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>{preset.hint}</span>
              </button>
            );
          })}
        </div>
      </details>
    </div>
  );
}

// v1.10.36 - a small invoice in the design's own colours and type, so a
// design can be judged before it is clicked.
function DesignCard({ preset, active, onPick }) {
  const s = preset.settings;
  const mockupFont = s.fontFamily === 'mono'
    ? '"Courier New", ui-monospace, monospace'
    : 'system-ui, -apple-system, "Segoe UI", sans-serif';
  const caps = s.allCaps || s.headerCaps;
  const bar = (w, o) => <div style={{ height: 4, background: s.pdfMutedText || '#94a3b8', width: w, borderRadius: 1, opacity: o }} />;
  return (
    <button type="button" onClick={onPick} title={`Use the ${preset.name} design: ${preset.description}`}
      style={{
        padding: 0, textAlign: 'left', overflow: 'hidden', cursor: 'pointer', borderRadius: 10,
        border: active ? '2px solid var(--primary)' : '1px solid var(--border)',
        background: active ? 'var(--primary-light, rgba(30,64,175,0.06))' : 'var(--card)',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease',
        boxShadow: active ? '0 4px 14px rgba(30,64,175,0.15)' : '0 1px 3px rgba(0,0,0,0.04)',
      }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.transform = 'translateY(-2px)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}>
      <div style={{ height: 110, background: s.pdfHeaderBg || '#ffffff', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, fontFamily: mockupFont, borderBottom: `1px solid ${s.pdfDividerColor || '#e5e5e5'}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: s.pdfPrimaryText || '#0f172a', letterSpacing: caps ? '0.05em' : '0', textTransform: caps ? 'uppercase' : 'none' }}>BUSINESS</span>
          <span style={{ fontSize: 8, fontWeight: 700, color: s.pdfAccent || '#1e40af', letterSpacing: '0.08em' }}>INVOICE</span>
        </div>
        <div style={{ height: 2, background: s.pdfAccent || '#1e40af', width: '35%' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 2 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>{bar('55%', 0.6)}{bar('18%', 0.6)}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>{bar('45%', 0.4)}{bar('15%', 0.4)}</div>
        </div>
        <div style={{ marginTop: 'auto', alignSelf: 'flex-end', background: s.pdfAccent || '#1e40af', color: s.pdfAccentText || '#ffffff', fontSize: 8, fontWeight: 700, padding: '2px 8px', borderRadius: 3, letterSpacing: '0.04em' }}>TOTAL ₹1,250</div>
      </div>
      <div style={{ padding: '0.55rem 0.75rem', display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700 }}><span style={{ marginRight: 5, opacity: 0.7 }}>{preset.icon}</span>{preset.name}</span>
          {active && <span style={{ fontSize: '0.6rem', color: 'var(--primary)', fontWeight: 700, letterSpacing: '0.04em' }}>IN USE</span>}
        </div>
        {preset.tag && <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>{preset.tag}</span>}
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>{preset.description}</span>
      </div>
    </button>
  );
}

// A setup saved under a name (savedTemplates): every print setting at the time.
function SavedSetupCard({ tpl, onLoad, onDelete }) {
  return (
    <div style={{ position: 'relative', border: '1px dashed var(--border)', borderRadius: 10, background: 'var(--card)', minHeight: 110 }}>
      <button type="button" onClick={onLoad} title={`Use the print settings saved as ${tpl.name}`}
        style={{ width: '100%', height: '100%', padding: '0.75rem', paddingRight: '2.2rem', border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 4, color: 'inherit' }}>
        <span style={{ fontSize: '1.2rem', opacity: 0.7 }}>💾</span>
        <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{tpl.name}</span>
        <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>Your saved setup</span>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>Brings back every print setting saved with it.</span>
      </button>
      <button title={`Delete the saved setup ${tpl.name}`} type="button" className="icon-btn icon-btn-red"
        style={{ position: 'absolute', top: 6, right: 6 }} onClick={onDelete}><Trash2 size={13} /></button>
    </div>
  );
}

function SaveSetupRow({ settings, set }) {
  const [name, setName] = useState('');
  const save = () => {
    const n = name.trim();
    if (!n) return;
    // Without the list of setups itself: each would hold a copy of all the others.
    const { savedTemplates: list = [], ...rest } = settings;
    set({ savedTemplates: [...list, { name: n, settings: rest }] });
    setName('');
    toast(`Saved your setup "${n}"`, 'success');
  };
  return (
    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
      <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Name this setup (e.g. Retail v1)"
        className="form-input" style={{ fontSize: '0.82rem', padding: '0.35rem', flex: '1 1 180px' }} />
      <button title={!name.trim() ? 'Type a name for this setup first' : 'Save every print setting in use now under this name'} type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem' }} onClick={save}>
        <SaveIcon size={13} /> Save this setup
      </button>
      <HelpButton title="My saved setups" doc="print-settings#templates" size={16} />
    </div>
  );
}

// Was the "PDF Style Editor", "PDF font family" and "PDF font scale". Folded
// closed: most people only pick a design.
const PDF_COLOURS = [
  ['pdfPrimaryText', 'Primary text', '#0f172a', 'Main body text — client name, item names, totals.'],
  ['pdfMutedText', 'Muted text', '#334155', 'Labels, addresses, meta info (Date, Invoice #).'],
  ['pdfAccent', 'Accent colour', '#1e40af', 'Section titles + table header background.'],
  ['pdfAccentText', 'Accent text', '#ffffff', 'Text on the accent colour (usually white on a coloured header).'],
  ['pdfHeaderBg', 'Header background', '#f8fafc', 'Header block behind the business name / invoice title.'],
  ['pdfDividerColor', 'Divider lines', '#334155', 'Hairlines between sections + table row borders.'],
];
function ColoursAndFonts({ settings, set }) {
  return (
    <details style={{ marginTop: '0.9rem', borderTop: '1px solid var(--border)', paddingTop: '0.6rem' }}>
      <summary style={{ cursor: 'pointer', fontSize: '0.85rem', fontWeight: 700 }}>Colours and fonts</summary>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.75rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <ToggleRow label="Use my own colours" value={settings.userColorsEnabled} onChange={v => set({ userColorsEnabled: v })}
              hint="Match your brand. Every colour you change shows in the preview and goes into your PDFs." />
            <HelpButton title="Colours" doc="print-settings#colours" size={16} />
          </div>
          {settings.userColorsEnabled && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginTop: '0.75rem' }}>
              {PDF_COLOURS.map(([key, label, def, hint]) => (
                <ColorRow key={key} label={label} value={settings[key] || def} onChange={v => set({ [key]: v })} hint={hint} />
              ))}
              <div style={{ gridColumn: '1 / -1' }}>
                <button title="Put the PDF colours back to the usual ones" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }}
                  onClick={() => set(Object.fromEntries(PDF_COLOURS.map(([key, , def]) => [key, def])))}>
                  Reset colours to defaults
                </button>
              </div>
            </div>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
          <SettingGroup title="PDF font family" doc="print-settings#pdf-font">
            <SelectRow label="Font used in generated PDFs" value={settings.pdfFontFamily} onChange={v => set({ pdfFontFamily: v })}
              options={[
                ['helvetica', 'Helvetica (default, cleanest)'],
                ['times', 'Times New Roman (traditional / formal)'],
                ['courier', 'Courier (monospace / retro / receipt style)'],
              ]}
              hint="Applies to the letterhead, table, and totals. Affects sheet formats (A4/A5/Letter/Legal); receipts have their own font under Typography." />
          </SettingGroup>
          <SettingGroup title="PDF font scale" doc="print-settings#pdf-font-scale">
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
              Overall size: <strong>{Math.round((settings.pdfFontScale || 1) * 100)}%</strong>
            </label>
            <input type="range" min="80" max="140" step="5"
              value={Math.round((settings.pdfFontScale || 1) * 100)}
              onChange={e => set({ pdfFontScale: parseInt(e.target.value, 10) / 100 })}
              style={{ width: '100%', accentColor: 'var(--primary)' }} />
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '3px 0 0' }}>
              80% = compact (fits more per page) · 100% = default · 140% = large. The preview always shows 100%; download a PDF to see the size.
            </p>
          </SettingGroup>
        </div>
      </div>
    </details>
  );
}

// v1.10.88 - "Signature on invoices": what NEW invoices start with. Kept in
// the invoice defaults, the same two options Customise -> "Use these for new
// invoices" saves, so whichever was saved last wins. An invoice's own
// Customise choice still wins for that invoice; saved invoices keep theirs.
const SIGNATURE_CHOICES = [
  ['block', 'Signatory block', 'For <business>, the signature or a space to sign, a line and "Authorized Signatory"', { showSignature: true, showSystemGeneratedNote: false }],
  ['none', 'No signatory block', 'Nothing at the bottom right: no signature and no note', { showSignature: false, showSystemGeneratedNote: false }],
  ['both', 'Signature and stamp, with the note', 'Your uploaded signature and stamp, and "This is a system-generated invoice. No signature or stamp is required." With nothing uploaded, only the note prints', { showSignature: true, showSystemGeneratedNote: true, signatureWithNote: true }],
  ['note', 'Computer-generated note only', '"This is a system-generated invoice. No signature or stamp is required." in place of the signature and stamp', { showSignature: true, showSystemGeneratedNote: true, signatureWithNote: false }],
];
const signatureChoiceOf = (o) => (invoiceOptionOn(o, 'showSystemGeneratedNote') ? (invoiceOptionOn(o, 'signatureWithNote') ? 'both' : 'note') : invoiceOptionOn(o, 'showSignature') ? 'block' : 'none');
// v1.10.89 (#285, #280) - 'both' is new, and what an invoice with the note on prints
// unless 'note' is picked. Kept per business, like every invoice default (#279).
function SignatureDefault() {
  const [choice, setChoice] = useState(() => {
    try { return signatureChoiceOf(JSON.parse(localStorage.getItem('freegstbill_invoiceOptions') || '{}')); } catch { return 'block'; }
  });
  useEffect(() => { getInvoiceDisplayOptions().then((o) => { if (o) setChoice(signatureChoiceOf(o)); }).catch(() => {}); }, []);
  const pick = async (id) => {
    setChoice(id);
    const ok = await patchInvoiceDefaults(SIGNATURE_CHOICES.find(([v]) => v === id)[3]);
    toast(ok ? 'Saved: new invoices start with this' : 'Saved on this computer only: the app could not be reached. Try again when it is running.', ok ? 'success' : 'warning');
  };
  const current = SIGNATURE_CHOICES.find(([v]) => v === choice);
  return (
    <div>
      <label htmlFor="ps-signature-default" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 3 }}>Signature on invoices</label>
      <select id="ps-signature-default" className="form-input" style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem' }}
        value={choice} onChange={(e) => pick(e.target.value)}
        title="What new invoices print at the bottom right. Change it for one invoice in Customise invoice. Invoices you saved before do not change.">
        {SIGNATURE_CHOICES.map(([v, label, tip]) => <option key={v} value={v} title={tip}>{label}</option>)}
      </select>
      <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
        {current?.[2]}. For new invoices of this business; Customise invoice can still change it for one invoice.
      </p>
    </div>
  );
}

// v1.10.88 - the signature is set in Settings → Business → Branding. Print & PDF
// had a second upload ("Digital signature") that printed only for a business
// with no Branding signature (InvoicePreview, PurchaseOrders: profile.signature
// first), and its "Signatory name" never printed (the business name wins).
// A picture saved here before keeps printing exactly as it does: on invoices
// already saved (they keep their own copy of the business details, which has
// no signature) and for a business with none in Branding. So moving it to
// Branding copies it and keeps this one; only "Remove it" takes it away.
function SignatureNote({ settings, set, profile }) {
  const old = settings.signatureImage;
  const openBranding = () => {
    window.dispatchEvent(new CustomEvent('fgsb:settings-open', { detail: 'section-company' }));
    // ponytail: Branding has no section id of its own (SettingsView), so find its heading.
    setTimeout(() => [...document.querySelectorAll('#section-company h3')]
      .find((h) => /^Branding/.test(h.textContent.trim()))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  };
  const moveToBranding = async () => {
    if (!await confirmAction({
      title: 'Move this signature to Branding?',
      message: `It becomes this business's signature in Settings → Business → Branding${settings.signatureShow === false ? ' and prints on its new invoices (here it is switched off)' : ''}. A copy stays here for invoices you saved before.`,
      confirmLabel: 'Move it',
      tone: 'warning',
    })) return;
    try {
      const fresh = await getProfile();
      if (fresh?.signature) { toast('Branding already has a signature, so nothing was moved.', 'info'); return; }
      await saveProfile({ ...fresh, signature: old });
      // The saved copy of this company (Business Profiles) too, so switching
      // to another company and back keeps it.
      const key = businessKeyOf(fresh);
      const list = visibleProfiles(await getAllProfilesWithHidden().catch(() => []));
      for (const p of list) if (key && businessKeyOf(p) === key && !p.signature) await saveBusinessProfile({ ...p, signature: old });
      // v1.10.88 (maintainer: no reload) - Settings and the app take the new
      // signature from this event, keeping anything not saved yet.
      window.dispatchEvent(new CustomEvent('fgsb:signature-moved', { detail: { signature: old } }));
      toast('Signature moved to Branding', 'success');
      openBranding();
    } catch { toast('Could not move the signature. It is still saved here.', 'error'); }
  };
  const remove = async () => {
    if (!await confirmAction({
      title: 'Remove the older signature?',
      message: 'Invoices you saved before, and any company with no signature in Branding, will then print without one. This cannot be undone.',
      confirmLabel: 'Remove it',
      tone: 'danger',
    })) return;
    set({ signatureImage: '' });
    toast('Older signature removed', 'success');
  };
  const small = { fontSize: '0.75rem', padding: '0.25rem 0.6rem' };
  return (
    <>
      <p style={{ fontSize: '0.78rem', margin: 0 }}>
        Your signature and stamp are set in Settings → Business → Branding.{' '}
        <button type="button" style={LINK_BTN} onClick={openBranding} title="Open Settings → Business → Branding, where your signature and stamp are">Open Branding</button>
      </p>
      {old && (
        <div style={{ padding: '0.6rem', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <strong style={{ fontSize: '0.8rem' }}>An older signature is saved here</strong>
          <div style={{ padding: '0.4rem', background: '#fff', borderRadius: 4, textAlign: 'center' }}>
            <img src={old} alt="Older signature" style={{ maxHeight: 60, maxWidth: '100%' }} />
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {profile?.signature
              ? 'This company prints its Branding signature. This one still prints on invoices saved before that, and for any company with no signature in Branding.'
              : 'It prints on your invoices because Branding has no signature.'}
          </span>
          <ToggleRow label="Print the older signature" value={settings.signatureShow !== false} onChange={v => set({ signatureShow: v })} />
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {profile && !profile.signature && (
              <button type="button" className="btn btn-primary" style={small} onClick={moveToBranding}
                title="Make this the signature in Business → Branding">Move it to Branding</button>
            )}
            <button type="button" className="btn btn-secondary" style={small} onClick={remove}
              title="Delete this older signature">Remove it</button>
          </div>
        </div>
      )}
    </>
  );
}

function ColorRow({ label, value, onChange, hint }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 4 }}>{label}</label>
      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
        <input type="color" value={value} onChange={e => onChange(e.target.value)}
          style={{ width: 42, height: 32, padding: 0, border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer' }} />
        <input type="text" value={value} onChange={e => onChange(e.target.value)}
          className="form-input" style={{ fontSize: '0.8rem', padding: '0.3rem 0.4rem', fontFamily: 'monospace' }}
          placeholder="#000000" />
      </div>
      {hint && <p style={{ margin: '3px 0 0', fontSize: '0.68rem', color: 'var(--text-muted)' }}>{hint}</p>}
    </div>
  );
}

function NumInput({ label, value, onChange, min = 0, max = 100 }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 2 }}>{label}</label>
      <input type="number" min={min} max={max} step="0.5"
        value={value ?? 0}
        onChange={e => onChange(parseFloat(e.target.value) || 0)}
        className="form-input" style={{ fontSize: '0.8rem', padding: '0.3rem 0.4rem', width: '100%' }} />
    </div>
  );
}

function TextRow({ label, value, onChange, hint, placeholder }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 3 }}>{label}</label>
      <input type="text" className="form-input" style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem' }}
        value={value || ''} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
      {hint && <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>{hint}</p>}
    </div>
  );
}
