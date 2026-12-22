// v1.10.77 (#84) - shared by the PIN lock screen and its Settings panel.
export const UNLOCKED_KEY = 'gst_unlocked';
export const LOCK_EVENT = 'freegstbill-lock';

// Ask for the PIN again now (Settings > App lock > Lock now).
export const lockNow = () => {
  try { sessionStorage.removeItem(UNLOCKED_KEY); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(LOCK_EVENT));
};

// v1.10.80 (#98) - the PIN was turned on, changed or off: Lock buttons
// elsewhere on screen show or hide themselves.
export const LOCK_CHANGED_EVENT = 'freegstbill-lock-changed';
export const lockSettingsChanged = () => window.dispatchEvent(new Event(LOCK_CHANGED_EVENT));

// v1.10.90 (#288) - who opened the app in this tab: null = the owner (the main
// PIN, or no PIN), else { id, name, can } of the staff member whose PIN opened
// it (what each tick allows: staffAccess.js). Kept for the tab like the
// unlocked mark; a different PIN at the lock screen reloads the app as that
// person (AppLock.jsx), so it does not change while the app is on screen.
// On a paired phone the server says who it is (GET /api/lock `me`).
export const STAFF_KEY = 'gst_staff';
let staffNow;
const asStaff = (v) => (v && typeof v === 'object' && typeof v.id === 'string' && v.id
  ? { id: v.id, name: String(v.name || ''), can: Array.isArray(v.can) ? v.can.filter((t) => typeof t === 'string') : [] } : null);
export const currentStaff = () => {
  if (staffNow === undefined) {
    try { staffNow = asStaff(JSON.parse(sessionStorage.getItem(STAFF_KEY) || 'null')); } catch { staffNow = null; }
  }
  return staffNow;
};
export const setCurrentStaff = (staff) => {
  staffNow = asStaff(staff);
  try {
    if (staffNow) sessionStorage.setItem(STAFF_KEY, JSON.stringify(staffNow));
    else sessionStorage.removeItem(STAFF_KEY);
  } catch { /* storage blocked: this page still knows */ }
};
