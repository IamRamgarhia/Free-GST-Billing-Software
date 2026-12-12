// v1.10.89 - Customise -> "Name and description text": how the item name and
// its description print (bold, italic, size). Not set = as each design has it,
// so invoices made before print as they did.
export const ITEM_TEXT_KEYS = ['itemNameStyle', 'itemNameSize', 'itemDescStyle', 'itemDescSize'];
export const TEXT_STYLES = [['', 'As in the design'], ['normal', 'Normal'], ['bold', 'Bold'], ['italic', 'Italic'], ['boldItalic', 'Bold italic']];
export const TEXT_SIZES = [['', 'As in the design'], ['small', 'Small'], ['large', 'Large'], ['xlarge', 'Extra large'], ['xxlarge', 'Largest']];
const SCALE = { small: 0.85, large: 1.15, xlarge: 1.3, xxlarge: 1.5 };

// part: 'Name' | 'Desc'. baseEm: the size this design prints that text at;
// boldWeight: how heavy "bold" is there.
export function itemTextStyle(options, part, { baseEm = 1, boldWeight = 800 } = {}) {
  const style = options?.[`item${part}Style`];
  const scale = SCALE[options?.[`item${part}Size`]];
  const bold = style === 'bold' || style === 'boldItalic';
  const italic = style === 'italic' || style === 'boldItalic';
  return {
    ...(TEXT_STYLES.some(([v]) => v && v === style) ? { fontWeight: bold ? boldWeight : 400, fontStyle: italic ? 'italic' : 'normal' } : {}),
    ...(scale ? { fontSize: `${+(baseEm * scale).toFixed(3)}em` } : {}),
  };
}

// The closed section's one-line summary.
export function itemTextSummary(options) {
  const label = (list, v) => (v ? list.find(([k]) => k === v)?.[1].toLowerCase() : '');
  const say = (word, part) => {
    const bits = [label(TEXT_STYLES, options?.[`item${part}Style`]), label(TEXT_SIZES, options?.[`item${part}Size`])].filter(Boolean);
    return bits.length ? `${word}: ${bits.join(', ')}` : '';
  };
  return [say('Name', 'Name'), say('Description', 'Desc')].filter(Boolean).join(' · ') || 'as in the design';
}
