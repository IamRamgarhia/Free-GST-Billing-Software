// v1.10.91 (#333) - "when entering date we have to enter full year in YYYY
// mode, just go with YY: 26 means 2026". A date box takes the year as typed,
// so "26" was the year 0026. When you leave a date (or month) box, a year
// under 100 becomes 20xx. Only on leaving: while you type 2026 the box passes
// through 0002, 0020 and 0202 on the way.

// Pure: '0026-12-29' -> '2026-12-29', '0026-05' -> '2026-05'; else unchanged.
export const fixShortYear = (value) => {
  const m = /^0{2}(\d{2})(-.*)$/.exec(String(value || ''));
  return m ? `20${m[1]}${m[2]}` : value;
};

export function startShortYear(doc = document) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  doc.addEventListener('focusout', ({ target: el }) => {
    if (!el.matches?.('input[type="date"], input[type="month"]')) return;
    const fixed = fixShortYear(el.value);
    if (fixed === el.value) return;
    // The way React notices a value set from outside: the native setter, then an input event.
    setValue.call(el, fixed);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
