import { toast } from './Toast';

// v1.10.88 - "Deleted · Undo": the toast after a delete carries an Undo button
// (a toast with buttons stays up about 10 seconds). Undo runs `restore` once;
// a second click does nothing. `message` should name the record, so two
// deletes in a row make two toasts (Toast merges toasts with the same text).
export function toastUndo(message, restore) {
  let used = false;
  toast(message, 'success', 8000, [{
    label: 'Undo',
    onClick: async () => {
      if (used) return;
      used = true;
      try {
        await restore();
        toast('Brought back', 'success');
      } catch (e) {
        toast(`Could not bring it back${e?.message ? `: ${e.message}` : ''}`, 'error');
      }
    },
  }]);
}
