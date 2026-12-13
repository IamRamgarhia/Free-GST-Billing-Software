// v1.10.86 (#188) - keeping an A4 / A5 invoice inside its paper.
//
// The item table is laid out by the browser (table-layout: auto), and amount
// columns never wrap. With every column on (HSN, qty, rate, discount, CGST %
// and amount, SGST % and amount) and large amounts, the columns need more
// room than the sheet has: the table ran into the right margin, or past the
// sheet, and the PDF of a too-wide sheet was shrunk as a whole, leaving the
// invoice small with a blank strip down the right. Now the table steps down
// to tighter padding and a smaller figure size, only as far as it has to.

export const TABLE_FIT_LEVELS = 2;
// The item name column is never squeezed narrower than this (CSS px) while
// a tighter level is still available.
export const MIN_NAME_WIDTH = 160;

// measure(level) -> { table, room, name } in CSS px, after applying `level`
// (0 = as designed). Returns the first level at which the table fits.
export function pickTableFitLevel(measure) {
  for (let level = 0; level <= TABLE_FIT_LEVELS; level++) {
    const { table = 0, room = Infinity, name = Infinity } = measure(level) || {};
    if (table <= room + 1 && name >= MIN_NAME_WIDTH) return level;
  }
  return TABLE_FIT_LEVELS;
}

// The room an item table has inside its parent (unscaled layout px, so the
// preview's zoom transform does not matter).
function tableRoom(table) {
  const parent = table.parentElement;
  if (!parent) return Infinity;
  const p = getComputedStyle(parent);
  const t = getComputedStyle(table);
  const px = (v) => parseFloat(v) || 0;
  return parent.clientWidth - px(p.paddingLeft) - px(p.paddingRight) - px(t.marginLeft) - px(t.marginRight);
}

// Sets data-table-fit on the invoice root (removed when the table fits as
// designed). Safe to call on every render: it only reads and writes one
// attribute.
export function fitItemTable(root) {
  if (!root || typeof getComputedStyle === 'undefined') return 0;
  // The item table, and the HSN tax summary of the grid designs.
  const tables = [...root.querySelectorAll('table.inv-table, table.inv-hsn-summary')];
  if (!tables.length) { root.removeAttribute('data-table-fit'); return 0; }
  const level = pickTableFitLevel((lvl) => {
    if (lvl) root.setAttribute('data-table-fit', String(lvl)); else root.removeAttribute('data-table-fit');
    const name = tables[0].querySelector('tbody .inv-td-name');
    // The table that overflows the most decides.
    const over = tables.map((t) => ({ table: t.offsetWidth, room: tableRoom(t) })).sort((a, b) => (b.table - b.room) - (a.table - a.room))[0];
    return { ...over, name: name ? name.offsetWidth : Infinity };
  });
  if (level) root.setAttribute('data-table-fit', String(level)); else root.removeAttribute('data-table-fit');
  return level;
}

// PDF font scale above 100% used to enlarge the page picture past the paper
// (140% cut 20% off each side). Above 100% the invoice is now laid out on a
// narrower sheet (paper width / scale) and that picture fills the paper
// width, so the text is larger and nothing leaves the page.
// v1.10.88 (#259) - below 100% the same way: laid out on a wider sheet that
// fills the paper width. It used to be placed smaller and centred, leaving a
// blank strip down each side (80%: the invoice took 3/4 of the A4 width).
export function pdfScalePlan(paperWidthMm, scale) {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return { layoutWidthMm: paperWidthMm / s, placeScale: 1 };
}

// v1.10.89 (#290) - the PDF picture (html2canvas) draws the borders of both
// neighbouring cells of a ruled table side by side, so every inner line came
// out twice as thick as the outer ones. In its copy of the page, a cell whose
// left / top neighbour already draws the line between them leaves its own
// out; the table is laid out the same. `root` is in that copy, not on screen.
export function singleTableLines(root) {
  const view = root?.ownerDocument?.defaultView;
  if (!view) return;
  const on = (style, side) => style[`border${side}Style`] !== 'none' && parseFloat(style[`border${side}Width`]) > 0;
  const near = (a, b) => Math.abs(a - b) <= 1.5;
  const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
  const extra = [];
  root.querySelectorAll('table').forEach((table) => {
    if (view.getComputedStyle(table).borderCollapse !== 'collapse') return;
    // ponytail: compares every pair of cells; index by edge if tables reach thousands of rows.
    const cells = [...table.querySelectorAll('th, td')].filter((el) => el.closest('table') === table)
      .map((el) => ({ el, r: el.getBoundingClientRect(), style: view.getComputedStyle(el) }))
      .map((c) => ({ ...c, left: on(c.style, 'Left'), right: on(c.style, 'Right'), top: on(c.style, 'Top'), bottom: on(c.style, 'Bottom') }));
    for (const c of cells) {
      const drawn = (hits, size) => hits.reduce((sum, n) => sum + n, 0) >= size - 2;
      if (c.left && drawn(cells.filter((n) => n.right && near(n.r.right, c.r.left)).map((n) => overlap(n.r.top, n.r.bottom, c.r.top, c.r.bottom)), c.r.height)) extra.push([c.el, 'border-left-style']);
      if (c.top && drawn(cells.filter((n) => n.bottom && near(n.r.bottom, c.r.top)).map((n) => overlap(n.r.left, n.r.right, c.r.left, c.r.right)), c.r.width)) extra.push([c.el, 'border-top-style']);
    }
  });
  extra.forEach(([el, side]) => el.style.setProperty(side, 'none', 'important'));
}
