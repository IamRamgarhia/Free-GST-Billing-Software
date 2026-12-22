// v1.10.90 (#294) - Settings -> Data & Backups, a row shown only with more
// than one company: a backup file of one company, named after it, and the
// restore of such a file into that company alone. What is in the file and
// what a restore may change: utils/companyBackup.js.
import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { exportAllData, exportCompanyData, importCompanyData } from '../store';
import { companyFileName, companyOf, readCompanyBackup, recordCount, restoreCounts } from '../utils/companyBackup';
import { businessKeyOf, localToday } from '../utils';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import HelpButton from './HelpButton';

const download = (text, name) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
};
const nameOf = (c) => c?.businessName || c?.gstin || 'this company';

export default function CompanyBackup({ companies, active, onRestored }) {
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const list = (companies || []).filter((c) => !c.hidden && businessKeyOf(c));
  if (list.length < 2) return null;
  const chosen = list.find((c) => c.id === pick) || list.find((c) => businessKeyOf(c) === businessKeyOf(active)) || list[0];

  const backUp = async () => {
    setBusy(true);
    try {
      download(await exportCompanyData(chosen), companyFileName(nameOf(chosen), localToday()));
      toast(`Backup of ${nameOf(chosen)} downloaded`, 'success');
    } catch (err) {
      toast(`Backup failed: ${err.message || 'unknown error'}`, 'error');
    }
    setBusy(false);
  };

  const restore = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    let file;
    try { file = readCompanyBackup(await picked.text()); } catch (err) { toast(err.message, 'error', 9000); return; }
    const name = nameOf(companyOf(file));
    const made = file.exportedAt ? ` from ${String(file.exportedAt).slice(0, 10)}` : '';
    if (!await confirmAction({
      title: `Restore ${name} from this file?`,
      message: `This backup of ${name}${made} has ${recordCount(file)} records. Other companies are not touched. A full backup of all your data is downloaded first.`,
      confirmLabel: 'Restore',
      tone: 'warning',
    })) return;
    const overwrite = await confirmAction({
      title: `Replace ${name}'s records that are here now?`,
      message: 'Replace: a record in the file replaces the same record here. Keep: only records missing here are added. Either way, records made after the backup stay, and clients and products are only added, never changed.',
      confirmLabel: 'Replace them',
      cancelLabel: 'Keep mine',
      tone: 'warning',
    });
    setBusy(true);
    try {
      download(await exportAllData(), `Full backup before restore ${localToday()}.json`);
      const res = await importCompanyData(file, overwrite);
      const { done, kept } = restoreCounts(res.own, res.shared);
      const left = kept + res.dropped;
      toast(`${name} restored: ${done} records ${overwrite ? 'added or replaced' : 'added'}${left ? `, ${left} left as they were` : ''}.`, 'success', 9000);
      if (onRestored) onRestored();
    } catch (err) {
      toast(`Restore failed: ${err.message || 'unknown error'}`, 'error', 9000);
    }
    setBusy(false);
  };

  return (
    <div id="section-companybackup" className="settings-row">
      <h4 className="settings-row-title">One company <HelpButton title="One company" doc="backup#one-company" size={16} style={{ marginLeft: 6 }} /></h4>
      <p className="page-subtitle mb-4">
        A backup file of one company only, named after it. Restore one brings back that company&apos;s records and leaves the other companies as they are.
      </p>
      <div className="flex gap-4" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="form-input" style={{ width: 'auto', minWidth: 220 }} aria-label="Company to back up" value={chosen.id} onChange={(e) => setPick(e.target.value)} disabled={busy}>
          {list.map((c) => <option key={c.id} value={c.id}>{nameOf(c)}</option>)}
        </select>
        <button title="Save a backup file of this company only" type="button" className="btn btn-primary" onClick={backUp} disabled={busy}><Download size={18} /> Back up this company</button>
        <button title="Pick a one-company backup file to restore" type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()} disabled={busy}><Upload size={18} /> Restore one company…</button>
        <input ref={fileRef} type="file" accept=".json" onChange={restore} style={{ display: 'none' }} />
      </div>
    </div>
  );
}
