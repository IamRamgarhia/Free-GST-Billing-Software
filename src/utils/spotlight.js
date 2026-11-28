// v1.10.86 (moved here from QuickSearch.jsx in v1.10.88, for the Settings
// search too) - after "Take me there": scroll to and briefly outline the box
// the answer is about (a lazy screen may take a moment to appear, so look for
// ~3 s).
const SPOT_TARGETS = 'h1, h2, h3, h4, h5, label, legend, summary, button, [role="tab"], .section-title, .form-label';
const visible = (el) => !!el && el.offsetParent !== null;
const findByText = (text) => {
  const want = text.toLowerCase();
  const root = document.querySelector('.main-content') || document.body;
  const els = [...root.querySelectorAll(SPOT_TARGETS)].filter(visible);
  // Leading icons and emoji ("🗑 Trash bin") do not count.
  const norm = (el) => el.textContent.replace(/\s+/g, ' ').trim().toLowerCase().replace(/^[^a-z0-9]+/, '');
  return els.find((el) => norm(el) === want) || els.find((el) => norm(el).startsWith(want));
};
const mark = (el) => {
  el.classList.add('qs-spot');
  setTimeout(() => el.classList.remove('qs-spot'), 2600);
};
// `fallbackId`: the Settings section, outlined when the box is not shown
// (for example Pair a phone while phone access is off).
export function spotlight({ id, text, click, fallbackId }) {
  const started = Date.now();
  const tick = () => {
    const el = id ? document.getElementById(id) : findByText(text);
    if (!visible(el)) {
      if (Date.now() - started < 3000) setTimeout(tick, 150);
      else if (fallbackId) spotlight({ id: fallbackId });
      return;
    }
    if (click) {
      el.click();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // The tab redraws with its new look; outline it after that.
      setTimeout(() => mark(findByText(text) || el), 250);
      return;
    }
    // Settings scrolls to its own sections; a box inside one is scrolled to
    // here, a moment later so Settings' own scroll does not undo it.
    if (!id) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350);
    mark(el);
  };
  setTimeout(tick, 150);
}
