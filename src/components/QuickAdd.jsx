// v1.10.88 - the windows App opens on top of whatever screen is showing:
// a new payment receipt (Clients "Record payment", Ctrl+K "Record payment")
// and a new client (Ctrl+K "New client"). The screens that list them read
// again when one is saved (RECEIPTS_CHANGED_EVENT, CLIENTS_CHANGED_EVENT).
import ReceiptForm from './ReceiptForm';
import ClientModal from './ClientModal';
import { saveClient } from '../store';
import { businessKeyOf } from '../utils';
import { toast } from './Toast';

export const CLIENTS_CHANGED_EVENT = 'fgsb:clients-changed';

// open: { kind: 'receipt', clientName } or { kind: 'client' }.
export default function QuickAdd({ open, profile, onClose }) {
  if (open?.kind === 'receipt') return <ReceiptForm clientName={open.clientName || ''} onClose={onClose} />;
  if (open?.kind !== 'client') return null;
  const save = async (formData) => {
    if (!String(formData.name || '').trim()) { toast('Client name is required', 'warning'); return; }
    try {
      await saveClient({ ...formData });
      toast('Client added', 'success');
      window.dispatchEvent(new Event(CLIENTS_CHANGED_EVENT));
      onClose();
    } catch {
      toast('Failed to save client', 'error');
    }
  };
  return <ClientModal show onClose={onClose} onSave={save} client={null} isEditing={false} defaultCountry={profile?.country} businessKey={businessKeyOf(profile || {})} />;
}
