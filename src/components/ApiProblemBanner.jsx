// v1.10.90 - when the app's engine fails to answer (a 5xx), say so on screen:
// what failed, the known fix if there is one, and Copy details / Report this
// problem, so the user can paste it into a GitHub issue. Before, the screen
// just stayed empty (ERR-122) and the reason was only in errors.log.
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { copyText, openReport } from '../utils/problemLog';
import { knownProblemFor, reportText } from '../utils/errorReport';

export default function ApiProblemBanner() {
  const [entry, setEntry] = useState(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    const show = (e) => { setEntry(e.detail); setCopied(''); };
    window.addEventListener('fgsb:api-problem', show);
    return () => window.removeEventListener('fgsb:api-problem', show);
  }, []);

  if (!entry) return null;
  const known = knownProblemFor(entry);
  const copy = async () => setCopied((await copyText(reportText(entry))) ? 'Copied' : 'Could not copy');

  return (
    <div className="glass-panel problem-panel problem-banner" role="alert">
      <button type="button" className="problem-banner-close" onClick={() => setEntry(null)} title="Close" aria-label="Close"><X size={16} /></button>
      <h2>Something could not be loaded or saved</h2>
      <p>The app's engine answered with an error. Nothing saved is lost. Try again; if it keeps happening, copy the details into a report.</p>
      {known && (
        <div className="problem-known">
          <a href={known.url} target="_blank" rel="noopener noreferrer">This is a known problem: how to fix it</a>
          <div>{known.fix}</div>
        </div>
      )}
      <code>{entry.api ? `${entry.api.method} ${entry.api.path} -> ${entry.api.status}: ` : ''}{String(entry.message)}</code>
      <div className="problem-panel-actions">
        <button type="button" className="btn btn-secondary" onClick={copy} title="Copy the problem details to paste in a report">{copied || 'Copy details'}</button>
        <button type="button" className="btn btn-primary" onClick={() => openReport(entry)} title="Open GitHub to report this problem">Report this problem</button>
      </div>
    </div>
  );
}
