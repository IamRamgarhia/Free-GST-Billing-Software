// v1.10.90 - "Browse" next to a folder box: the server opens the system's own
// folder window on the PC (POST /api/control-panel/pick-folder) and the chosen
// folder goes in the box. Where there is no such window (a Linux server, a
// paired phone), the button goes away and the box is typed in as before.
import { useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { pickFolder } from '../store';
import { toast } from './Toast';

let unavailable = false; // for this page load, once the server said so

export default function BrowseButton({ start = '', onPicked, disabled = false }) {
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(unavailable);
  if (gone) return null;
  const browse = async () => {
    setBusy(true);
    try {
      const r = await pickFolder(start);
      if (r.unavailable) {
        unavailable = true;
        setGone(true);
        toast(r.error, 'info', 7000);
      } else if (r.path) {
        onPicked(r.path);
      }
    } catch (err) {
      // A paired phone: the folder window is only on the PC.
      if (err.code === 'pc-only') { unavailable = true; setGone(true); }
      toast(err.message || 'Could not open the folder window.', 'error', 7000);
    }
    setBusy(false);
  };
  return (
    <button type="button" className="btn btn-secondary" onClick={browse} disabled={disabled || busy}
      title={busy ? 'A folder window is open. Cannot see it? Look on the taskbar.' : 'Choose the folder in a window'}>
      <FolderOpen size={16} /> {busy ? 'Choose in the window…' : 'Browse'}
    </button>
  );
}
