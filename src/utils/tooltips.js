// v1.10.88 - one designed tooltip for every button (asked for: "all button
// should have a designed tool tip ... matching dark or light mode").
// Components keep writing a plain `title` (or `data-tip`); this takes over the
// hover: the browser's own grey tooltip is held back (the title is lifted off
// while the mouse is on the element and put back when it leaves) and a styled
// bubble (.app-tip in index.css) shows instead. Keyboard focus shows it too.
// Buttons and links with only an aria-label show that.
// Not an iframe: its title names it for screen readers, and once the mouse is
// inside it the page never hears it leave, so the title was never put back.
const SEL = '[title]:not(iframe), [data-tip], button[aria-label], a[aria-label], [role="button"][aria-label]';
const GAP = 8, EDGE = 6, DELAY = 350;

let tip, anchor, saved, timer;
const watch = new MutationObserver(() => {
  // React put the title back (its text changed, e.g. "Copy" -> "Copied"): take it again.
  if (!anchor?.hasAttribute('title')) return;
  saved = anchor.getAttribute('title');
  anchor.removeAttribute('title');
  if (tip.classList.contains('show')) place(saved);
});

const textOf = (el) => (saved ?? el.getAttribute('title') ?? el.dataset.tip ?? el.getAttribute('aria-label') ?? '').trim();

function place(text) {
  if (!anchor?.isConnected || !text) return hideBubble();
  tip.textContent = text;
  tip.classList.add('show');
  const r = anchor.getBoundingClientRect();
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const below = r.top - h - GAP < EDGE;
  const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, EDGE), window.innerWidth - w - EDGE);
  tip.style.left = `${left}px`;
  tip.style.top = `${below ? r.bottom + GAP : r.top - h - GAP}px`;
  tip.style.setProperty('--tip-arrow', `${Math.min(Math.max(r.left + r.width / 2 - left, 10), w - 10)}px`);
  tip.dataset.place = below ? 'bottom' : 'top';
}

function hideBubble() {
  clearTimeout(timer);
  tip?.classList.remove('show');
}

function release() {
  hideBubble();
  watch.disconnect();
  if (anchor && saved != null && !anchor.hasAttribute('title')) anchor.setAttribute('title', saved);
  anchor = null;
  saved = null;
}

function take(el, hover) {
  if (el === anchor) return;
  release();
  if (!el) return;
  const text = textOf(el);
  // An aria-label that only repeats the button's own words needs no bubble.
  if (!text || (!el.hasAttribute('title') && !el.dataset.tip && text === el.textContent.trim())) return;
  anchor = el;
  if (hover && el.hasAttribute('title')) {
    saved = el.getAttribute('title');
    el.removeAttribute('title');
    watch.observe(el, { attributes: true, attributeFilter: ['title'] });
  }
  clearTimeout(timer);
  timer = setTimeout(() => place(textOf(el)), hover ? DELAY : 0);
}

export function startTooltips() {
  if (tip || typeof document === 'undefined') return;
  tip = document.createElement('div');
  tip.className = 'app-tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return; // phones have no hover; a tap is the action
    take(e.target.closest?.(SEL), true);
  });
  document.addEventListener('pointerout', (e) => {
    if (anchor && !anchor.contains(e.relatedTarget)) release();
  });
  document.addEventListener('focusin', (e) => {
    const el = e.target.closest?.(SEL);
    if (el && e.target.matches(':focus-visible')) take(el, false);
  });
  document.addEventListener('focusout', () => { if (!saved) release(); });
  document.addEventListener('pointerdown', hideBubble, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideBubble(); }, true);
  window.addEventListener('scroll', hideBubble, true);
  window.addEventListener('resize', hideBubble);
  window.addEventListener('blur', release);
}
