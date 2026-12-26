// v1.10.90 - Your fields: a small sample invoice showing where fields print,
// laid out like the A4 invoice (InvoicePreview.jsx): the client's fields under
// Bill to, the invoice fields with the order details, the line fields under
// the item name. Values are the fields' `sample`s; nothing is saved. The
// paper is white in every theme, as the real invoice is (.yf-mock in index.css).
import { lineFieldsText } from '../utils';
import { FIELD_PLACES, PRINT_PLACES, printSnapshot } from '../utils/customFields';

const ITEMS = [['Sample item A', 2, 450], ['Sample item B', 1, 280]];
const rupees = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const placeWord = (id) => FIELD_PLACES.find((p) => p.id === id)?.label.toLowerCase() || id;

// fields: cleaned fields, each with `sample`. highlight: a field id to mark.
export default function InvoiceMock({ fields, highlight = '' }) {
  const values = Object.fromEntries(fields.map((f) => [f.id, f.sample]));
  // The label stands in while a new field has no name yet.
  const printed = (place) => printSnapshot(fields.filter((f) => f.place === place).map((f) => ({ ...f, label: f.label || 'Field name' })), values);
  const client = printed('client');
  const details = printed('invoice');
  const line = printed('line');
  const lineText = lineFieldsText({ printFields: line });
  const notPrinted = fields.filter((f) => !PRINT_PLACES.includes(f.place) || !f.print)
    .map((f) => (PRINT_PLACES.includes(f.place) ? f.label : `${f.label} (${placeWord(f.place)})`));
  const mark = (id, text) => (id === highlight ? <mark className="yf-mock-mark">{text}</mark> : text);
  const sub = ITEMS.reduce((s, [, q, r]) => s + q * r, 0);

  return (
    <div className="yf-mock" role="img" aria-label="Sample invoice with your fields">
      <div className="yf-mock-head">
        <div>
          <div className="yf-mock-title">Tax invoice</div>
          <div className="yf-mock-small">Invoice no. INV-0042 · 26 Dec 2026</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="yf-mock-biz">DiceCodes</div>
          <div className="yf-mock-small">GSTIN: 29ABCDE1234F1ZW · Bengaluru</div>
        </div>
      </div>
      <div className="yf-mock-box">
        <div className="yf-mock-label">Bill to</div>
        <div className="yf-mock-party">Sample client</div>
        <div className="yf-mock-small">Bengaluru, Karnataka</div>
        {client.map((f) => <div key={f.id} className="yf-mock-small">{mark(f.id, `${f.label}: ${f.value}`)}</div>)}
      </div>
      {details.length > 0 && (
        <div className="yf-mock-details">
          {details.map((f) => <div key={f.id}>{mark(f.id, <><span>{f.label}: </span><strong>{f.value}</strong></>)}</div>)}
        </div>
      )}
      <table className="yf-mock-table">
        <thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
        <tbody>
          {ITEMS.map(([name, q, r], i) => (
            <tr key={name}>
              <td>{i + 1}</td>
              <td>
                <div>{name}</div>
                {lineText && <div className="yf-mock-line">{line.some((f) => f.id === highlight) ? <mark className="yf-mock-mark">{lineText}</mark> : lineText}</div>}
              </td>
              <td>{q}</td><td>{rupees(r)}</td><td>{rupees(q * r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="yf-mock-total">Sub total <strong>{rupees(sub)}</strong></div>
      {notPrinted.length > 0 && <p className="yf-mock-note">Not printed: {notPrinted.join(', ')}.</p>}
    </div>
  );
}
