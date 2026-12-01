// v1.10.88 - Ctrl+Shift+N and Ctrl+K "New purchase bill" (App.jsx): the flag
// a freshly opened Purchases screen takes, and the event an open one hears
// (components/PurchaseBills.jsx). Kept apart so App does not load that screen.
export const NEW_PURCHASE_KEY = 'gst_newPurchase';
export const NEW_PURCHASE_EVENT = 'fgsb:new-purchase';

// Reads and clears the flag: true once per request.
export const takeNewPurchase = () => {
  try {
    const on = sessionStorage.getItem(NEW_PURCHASE_KEY) === '1';
    sessionStorage.removeItem(NEW_PURCHASE_KEY);
    return on;
  } catch { return false; }
};
