import { TEXT_STYLES, TEXT_SIZES } from '../utils/itemText';

const ROWS = [['Name', 'Item name'], ['Desc', 'Description']];

// v1.10.89 - bold, italic and size of the item name and description.
export default function ItemTextControls({ options, setOptions, thermal = false }) {
  const set = (key, value) => setOptions((prev) => ({ ...prev, [key]: value }));
  return (
    <div className="item-text-controls" data-testid="item-text">
      {ROWS.filter(([part]) => !(thermal && part === 'Desc')).map(([part, label]) => (
        <div key={part} className="item-text-row">
          <span>{label}</span>
          {[['Style', TEXT_STYLES], ['Size', TEXT_SIZES]].map(([what, list]) => (
            <select key={what} className="form-input" aria-label={`${label} ${what.toLowerCase()}`} title={`${label}: ${what.toLowerCase()} on the invoice`}
              value={options[`item${part}${what}`] || ''} onChange={(e) => set(`item${part}${what}`, e.target.value)}>
              {list.map(([v, l]) => <option key={v} value={v}>{v ? l : `${what}: ${l.toLowerCase()}`}</option>)}
            </select>
          ))}
        </div>
      ))}
      {thermal && <p className="text-muted" style={{ fontSize: '0.72rem', margin: 0 }}>A thermal receipt prints the item name only.</p>}
    </div>
  );
}
