// v1.10.88 - GST Returns -> "Fix HSN in Products": the flag a freshly opened
// Products screen takes to start in Bulk edit (components/InventoryView.jsx).
const KEY = 'gst_openBulkEdit';

export const askBulkEdit = () => {
  try { sessionStorage.setItem(KEY, '1'); } catch { /* storage blocked */ }
};

// Reads and clears the flag: true once per request.
export const takeBulkEdit = () => {
  try {
    const on = sessionStorage.getItem(KEY) === '1';
    sessionStorage.removeItem(KEY);
    return on;
  } catch { return false; }
};
