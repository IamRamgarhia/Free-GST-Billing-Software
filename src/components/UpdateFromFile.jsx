// v1.10.90 (#292) - "Update from a file" (Settings -> App & updates), for a PC
// with no internet: the Setup or ZIP downloaded on another PC and copied
// here (a USB stick). The file is checked here first (the right kind, its
// version, its size) so the user sees which version it is before anything
// runs; the server checks it again, then installs it the online update's way
// (runUpdateFromFile in store.js: the same progress window and reload).
import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { runUpdateFromFile } from '../store';
import { confirmAction } from './ConfirmModal';
import { checkUpdateFile, updateFileKind, sha256Hex, EXE_HEAD_BYTES, FILE_NAMES } from '../utils/updateFile';

const RELEASES = 'github.com/IamRamgarhia/Free-GST-Billing-Software/releases';

export default function UpdateFromFile({ status, busy, setBusy, setLastResult }) {
  const input = useRef(null);
  const kind = updateFileKind(status);
  if (!kind) return null;
  const want = FILE_NAMES[kind];

  const picked = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file can be picked again
    if (!file) return;
    setBusy('update');
    setLastResult(null);
    let check;
    let sha = null;
    try {
      // The Setup's version is near its start; a ZIP's list of files is at its end.
      const bytes = new Uint8Array(await (kind === 'exe' ? file.slice(0, EXE_HEAD_BYTES) : file).arrayBuffer());
      // The Mac / Linux updater stops at "Nothing to do" for the same version.
      check = checkUpdateFile({ kind, bytes, size: file.size, current: status.version, allowSame: kind === 'exe' || status.platform === 'win32' });
      if (check.ok) sha = await sha256Hex(await file.arrayBuffer());
    } catch {
      check = { ok: false, problem: 'The file could not be read. Copy it to this PC again and pick it from there.' };
    }
    if (!check.ok) {
      setLastResult({ action: 'update', ok: false, error: check.problem });
      setBusy(null);
      return;
    }
    const shaLine = sha
      ? ` Its SHA-256 is ${sha}: it should match the one GitHub shows next to ${want} on the Releases page.`
      : '';
    const ok = await confirmAction({
      title: check.same ? `Install version ${check.version} again?` : `Update to version ${check.version}?`,
      message: kind === 'exe'
        ? `The online update checks the download against GitHub (its size and SHA-256). A file cannot be checked that way, so use only a file you downloaded from the official GitHub Releases page (${RELEASES}).${shaLine} A window then opens on this PC: say Yes there to install. Your books are not touched.`
        : `Use only a file you downloaded from the official GitHub Releases page (${RELEASES}).${shaLine} A window then opens on this PC: say Yes there to install. Your books are backed up first and are not touched.`,
      confirmLabel: check.same ? 'Install again' : 'Update',
    });
    if (!ok) { setBusy(null); return; }
    const r = await runUpdateFromFile(file);
    if (!r.ok) setLastResult({ action: 'update', ...r });
    setBusy(null);
  };

  return (
    <div style={{ marginTop: '1rem' }}>
      <button type="button" className="btn btn-secondary" disabled={!!busy || status.actions?.update === false} onClick={() => input.current?.click()}
        title={`Pick ${want} that you copied to this PC`}>
        <Upload size={18} /> Update from a file
      </button>
      <input ref={input} type="file" accept={kind === 'exe' ? '.exe' : '.zip'} hidden onChange={picked} />
      <p className="field-hint" style={{ marginBottom: 0 }}>
        No internet on this PC? On another computer, download <code>{want}</code> from the GitHub Releases page,
        copy it here (a USB stick works), then pick it. On Windows, the same version again repairs the app.
      </p>
    </div>
  );
}
