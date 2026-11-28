// v1.10.37 - Reusable page header (was a gradient card with an icon badge,
// a title, a subtitle line and the action buttons on the right).
//
// v1.10.86 - the header is the top bar now (maintainer, 15 Nov: "what if we
// have all things in one in top bar", chosen: one line, some icons). It is
// drawn into App.jsx's top bar through two portals (components/pageBarSlots.js):
//   [title (?) meta extras]   [search]   [secondary icons][primary]   [? bell ...]
//
// Props:
//   title      the page name (plain words; the (?) is added from `help`)
//   help       { title, doc } for the (?) button next to the title
//   subtitle   the line that was under the title: now the (?) button's tooltip
//   meta       a short count or note after the title ("26 invoices")
//   extras     controls that belong to the title (Dashboard's "Totals for",
//              a Year box, Cash / Bank tabs); they keep their words
//   secondary  the screen's other buttons, as <BarButton>s (an icon and its
//              words); v1.10.88 - the top rows of the gear menu (GearMenu.jsx)
//   primary    the screen's main button, with its words ("New Invoice")
import { useContext } from 'react';
import { createPortal } from 'react-dom';
import HelpButton from './HelpButton';
import { PageBarSlots } from './pageBarSlots';

// An icon button for the top bar. `label` is its name (what it said before it
// became an icon, so screen readers and the tests find it the same way); it is
// shown again as words inside the ⋯ menu. With `href` it is a link.
export function BarButton({ icon, label, title, ...rest }) {
  const Icon = icon;
  const Tag = rest.href ? 'a' : 'button';
  return (
    <Tag type={rest.href ? undefined : 'button'} className="topbar-btn page-bar-btn" title={title || label} aria-label={label} {...rest}>
      <Icon size={18} aria-hidden="true" /><span className="pb-label">{label}</span>
    </Tag>
  );
}

export default function PageHeader({ title, help, subtitle, meta, extras, secondary, primary }) {
  const slots = useContext(PageBarSlots);
  // The bar mounts in the same render as the first screen; the portals follow
  // straight after (before anything is painted).
  if (!slots?.title || !slots?.actions) return null;
  return (
    <>
      {createPortal(
        <div className="page-bar-head">
          <h1 className="page-title">
            {title}
            {help && <HelpButton title={help.title} doc={help.doc} hint={subtitle} size={16} />}
          </h1>
          {meta ? <span className="page-bar-meta">{meta}</span> : null}
          {extras}
        </div>,
        slots.title,
      )}
      {primary && createPortal(primary, slots.actions)}
      {/* v1.10.88 - the screen's other buttons are the top rows of the gear menu. */}
      {secondary && slots.menu && createPortal(secondary, slots.menu)}
    </>
  );
}
