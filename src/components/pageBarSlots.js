// v1.10.86 - one line at the top of every screen (maintainer, 15 Nov: "all
// things in one in top bar"). App.jsx owns the top bar and puts two empty
// boxes in it; each screen's PageHeader fills them through a portal:
// { title, actions } are those two elements (null until the bar has mounted).
import { createContext } from 'react';

export const PageBarSlots = createContext(null);

// The steps the bar takes, in order, while its contents are wider than it:
// the search box becomes a search icon, then the title's own controls take a
// second line beside the buttons, and only then may the whole bar wrap.
// (v1.10.88 - the screen's other buttons are always in the gear menu.)
const STEPS = ['fit-search-icon', 'fit-wrap', 'fit-wrap-all'];

export function fitPageBar(bar) {
  if (!bar) return;
  bar.classList.remove(...STEPS);
  // A phone has its own top bar (search, bell and gear); this row keeps the
  // title and the main button.
  let from = 0;
  if (window.matchMedia('(max-width: 768px)').matches) {
    bar.classList.add(STEPS[0]);
    from = 1;
  }
  for (const step of STEPS.slice(from)) {
    if (bar.scrollWidth <= bar.clientWidth + 1) return;
    bar.classList.add(step);
  }
}
