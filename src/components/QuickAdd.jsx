// v1.10.88 - the windows App opens on top of whatever screen is showing:
// a new payment receipt (Clients "Record payment", Ctrl+K "Record payment")
// and a new client (Ctrl+K "New client"). The screens that list them read
// again when one is saved (RECEIPTS_CHANGED_EVENT, CLIENTS_CHANGED_EVENT).
import { useEffect, useState } from 'react';
import ReceiptForm from './ReceiptForm';
import ClientModal from './ClientModal';
import { saveClient, getAllClients } from '../store';
import { businessKeyOf } from '../utils';
import { toast } from './Toast';

export const CLIENTS_CHANGED_EVENT = 'fgsb:clients-changed';

// open: { kind: 'receipt', clientName } or { kind: 'client' }.
export default function QuickAdd({ open, profile, onClose }) {
  // (#300) - the saved clients, so the new client's Group box offers the
  // groups already used, as it does on the Clients and invoice screens.
  const [clients, setClients] = useState([]);
  const addingClient = open?.kind === 'client';
  useEffect(() => {
    if (addingClient) getAllClients().then((c) => setClients(c || [])).catch(() => {});
  }, [addingClient]);
  if (open?.kind === 'receipt') return <ReceiptForm clientName={open.clientName || ''} onClose={onClose} />;
  if (!addingClient) return null;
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
  return <ClientModal show onClose={onClose} onSave={save} client={null} isEditing={false} defaultCountry={profile?.country} businessKey={businessKeyOf(profile || {})} clients={clients} />;
}
