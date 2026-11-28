// v1.10.88 (#229, #192) - is Batch and expiry on (Settings -> Features), and
// the documents batch stock is worked out from (utils/batches.js). Nothing is
// loaded while the switch is off, so screens without it change nothing.
import { useState, useEffect, useCallback } from 'react';
import { getAllProducts, getAllBills, getAllPurchases, getAllDebitNotes, getEnabledModules } from '../store';
import { isModuleEnabled } from '../utils';
import { BATCH_MODULE } from '../utils/batches';

export const batchesOn = () => isModuleEnabled(BATCH_MODULE, getEnabledModules());

// { on, docs: { products, bills, purchases, debitNotes } | null, reload }.
export function useBatchDocs() {
  const [on] = useState(batchesOn);
  const [docs, setDocs] = useState(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    Promise.all([getAllProducts(), getAllBills(), getAllPurchases(), getAllDebitNotes().catch(() => [])])
      .then(([products, bills, purchases, debitNotes]) => {
        if (live) setDocs({ products: products || [], bills: bills || [], purchases: purchases || [], debitNotes: debitNotes || [] });
      })
      .catch(() => { /* batch lists stay empty; stock itself is unaffected */ });
    return () => { live = false; };
  }, [on, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { on, docs, reload };
}
