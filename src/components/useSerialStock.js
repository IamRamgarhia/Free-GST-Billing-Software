// v1.10.90 (#311) - the IMEI / serial stock the invoice editor suggests from
// and warns with (utils/serialStock.js). Purchases and debit notes load once;
// the invoices are the editor's own list (allBillsForCredit), less the bill
// being edited, so its own serials never count as sold already.
import { useState, useEffect, useMemo } from 'react';
import { getAllPurchases, getAllDebitNotes, getProfile } from '../store';
import { serialStock, serialIndex } from '../utils/serialStock';
import { businessMoves } from '../utils/products';

// null until loaded, or while off (a credit note, a saved bill only viewed).
// ownRef: the editor's savedId ref (the bill's id once saved); read when the
// invoices reload, which they do after every save.
export function useSerialStock(bills, ownRef, on) {
  const [docs, setDocs] = useState(null);
  useEffect(() => {
    if (!on || docs) return undefined;
    let live = true;
    Promise.all([getAllPurchases(), getAllDebitNotes().catch(() => []), getProfile().catch(() => null)])
      .then(([purchases, debitNotes, profile]) => { if (live) setDocs({ ...businessMoves({ purchases, debitNotes }, profile), profile }); })
      .catch(() => { /* no suggestions; billing itself is unaffected */ });
    return () => { live = false; };
  }, [on, docs]);
  return useMemo(() => {
    if (!on || !docs) return null;
    const ownId = ownRef?.current;
    // Only the open business's documents: each keeps its own stock.
    const { bills: mine } = businessMoves({ bills: ownId ? (bills || []).filter((b) => b.id !== ownId) : bills }, docs.profile);
    const index = serialIndex(serialStock({ purchases: docs.purchases, debitNotes: docs.debitNotes, bills: mine }));
    return index.byKey.size ? index : null;
  }, [on, docs, bills, ownRef]);
}
