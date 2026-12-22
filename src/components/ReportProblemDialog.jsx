// v1.10.90 (support) - "Report a problem" in the gear menu. The user says
// what happened; the app adds what helps fix it (version, install type,
// Windows version, browser, screen, the Problem log and the last lines of the
// server's logs). Every line is scrubbed (utils/reportScrub.js) and the whole
// text is shown before anything is copied or sent. Nothing leaves the PC
// unless the user clicks Copy details or Open GitHub issue.
import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { getProblems, copyText, APP_VERSION } from '../utils/problemLog';
import { summarizeUA, systemOption } from '../utils/errorReport';
import { reportText, reportIssueUrl, computerOption, scrubText } from '../utils/reportScrub';
import HelpButton from './HelpButton';

const PROBLEMS_SHOWN = 20;

function browserNow() {
  const ua = navigator.userAgent || '';
  const d = navigator.userAgentData;
  const brands = (d?.brands || []).filter((b) => !/not.?a.?brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`).join(', ');
  return {
    browser: `${summarizeUA(ua)}${brands ? ` (${brands})` : ''} | ${ua}`,
    screen: `${window.screen?.width}x${window.screen?.height} at ${window.devicePixelRatio || 1}x, window ${window.innerWidth}x${window.innerHeight}`,
    phone: systemOption(ua) === 'Phone or tablet (browser)',
  };
}

export default function ReportProblemDialog({ onClose }) {
  const [what, setWhat] = useState('');
  const [server, setServer] = useState(null);
  const [client, setClient] = useState(browserNow);
  const [note, setNote] = useState('');
  const [problems] = useState(() => getProblems().slice(-PROBLEMS_SHOWN));

  useEffect(() => {
    let live = true;
    fetch('/api/report-details', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({ installType: 'unknown (the app\'s engine did not answer)' }))
      .then((d) => { if (live) setServer(d); });
    // Chrome and Edge tell the Windows version and the processor on request.
    navigator.userAgentData?.getHighEntropyValues?.(['platformVersion', 'architecture', 'bitness'])
      .then((h) => {
        if (!live || !h?.platform) return;
        const extra = `${h.platform} ${h.platformVersion || ''}, ${h.architecture || ''} ${h.bitness ? `${h.bitness}-bit` : ''}`.replace(/\s+/g, ' ').trim();
        setClient((c) => ({ ...c, browser: `${c.browser} | ${extra}` }));
      }).catch(() => { /* not offered */ });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const text = useMemo(() => reportText({ what, server: server || {}, client: { ...client, version: APP_VERSION }, problems }), [what, server, client, problems]);

  const copy = async () => setNote(await copyText(text) ? 'Copied. Paste it into an email or a GitHub issue.' : 'Could not copy. Select the text below and press Ctrl+C.');
  const openIssue = async () => {
    const said = scrubText(what).trim();
    const { url, pasteDetails } = reportIssueUrl({
      title: said.split('\n')[0] || 'Something went wrong',
      version: server?.version || APP_VERSION,
      computer: computerOption({ platform: server?.platform, osName: server?.os, phone: client.phone }),
      what: said,
      details: text,
    });
    if (pasteDetails) {
      setNote(await copyText(text)
        ? 'The details are too long for the link, so they are on the clipboard: paste them into the issue (Ctrl+V).'
        : 'The details are too long for the link. Click Copy details, then paste them into the issue.');
    }
    try { window.open(url, '_blank', 'noopener,noreferrer'); } catch { /* popup blocked */ }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="report-problem-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h3 id="report-problem-title" className="section-title" style={{ margin: 0 }}>Report a problem <HelpButton title="Report a problem" doc="troubleshooting#report-a-problem" size={16} /></h3>
          <button type="button" className="icon-btn" onClick={onClose} title="Close" aria-label="Close"><X size={18} /></button>
        </div>
        <label className="form-label" htmlFor="report-what">What happened?</label>
        <textarea id="report-what" className="form-input" rows={4} value={what} onChange={(e) => setWhat(e.target.value)} autoFocus
          placeholder={'What you did, step by step, and what you saw.\n1. Opened New Invoice\n2. Clicked Save\n3. It said "..."'} />
        <p className="field-hint" style={{ margin: '0.75rem 0 0.35rem' }}>
          The app adds the details below for you. Folder names, GSTIN, PAN, phone numbers, emails and account numbers are taken out.
          Read it before you send it: nothing is sent until you click a button.
        </p>
        <pre className="problem-log-server" style={{ whiteSpace: 'pre-wrap', maxHeight: 220 }}>{server ? text : 'Collecting the details...'}</pre>
        {note && <p className="field-hint" role="status" style={{ margin: '0.5rem 0 0' }}>{note}</p>}
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: '0.9rem' }}>
          <button type="button" className="btn btn-secondary" onClick={copy} disabled={!server} title="Copy the report to paste in an email or a GitHub issue">Copy details</button>
          <button type="button" className="btn btn-primary" onClick={openIssue} disabled={!server} title="Open a new GitHub issue with this report filled in">Open GitHub issue</button>
        </div>
      </div>
    </div>
  );
}
