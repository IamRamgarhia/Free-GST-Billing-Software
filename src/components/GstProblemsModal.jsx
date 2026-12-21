// v1.10.88 - GST Returns: the banner shows the first three problems; "See all"
// opens this list of every one, each with its invoice and Open (to fix it on
// the invoice), and Fix HSN in Products when an item has no HSN/SAC code.
// Esc or a click outside closes it (App's Esc clicks the overlay).
import { AlertTriangle, Edit3, Table2, X } from 'lucide-react';

export default function GstProblemsModal({ title, problems, onClose, onOpen, onFixHsn }) {
  const hsn = problems.some(p => p.hsn);
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="gst-problems-title"
        onClick={e => e.stopPropagation()} style={{ maxWidth: '760px', maxHeight: 'calc(90vh / var(--ui-zoom, 1))', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <h3 className="section-title" id="gst-problems-title" style={{ margin: 0 }}>
            <AlertTriangle size={16} style={{ verticalAlign: '-2px', marginRight: '0.35rem' }} />{title} ({problems.length})
          </h3>
          {hsn && onFixHsn && (
            <button type="button" className="btn btn-secondary" style={{ marginLeft: 'auto', fontSize: '0.8rem' }} onClick={onFixHsn}
              title="Open Products in Bulk edit, to type the missing HSN/SAC codes on the products">
              <Table2 size={14} /> Fix HSN in Products
            </button>
          )}
          <button type="button" className="icon-btn" onClick={onClose} title="Close" aria-label="Close" style={hsn && onFixHsn ? undefined : { marginLeft: 'auto' }}><X size={16} /></button>
        </div>
        <div className="table-scroll" style={{ overflow: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr><th>Invoice</th><th>Problem</th><th className="col-center">Fix</th></tr>
            </thead>
            <tbody>
              {problems.map((p, i) => (
                <tr key={i}>
                  <td>{p.bill ? <span className="invoice-badge">{p.bill.invoiceNumber}</span> : '-'}</td>
                  <td style={{ fontSize: '0.82rem', whiteSpace: 'normal' }}>{p.msg}</td>
                  <td className="col-center">
                    {p.bill && onOpen && (
                      <button type="button" className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }} onClick={() => onOpen(p.bill)}
                        title={`Open invoice ${p.bill.invoiceNumber} to change it`}><Edit3 size={13} /> Open</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
