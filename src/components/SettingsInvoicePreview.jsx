// v1.10.89 - Settings -> Preview invoice, beside Save all changes (asked for by
// the maintainer: after adding a logo or a design you had to open New Invoice to
// see it). One sample invoice, made the way New Invoice makes a blank one, with
// the business details as they are typed now, saved or not.
import { useEffect, useState } from 'react';
import PrintPreviewModal from './PrintPreviewModal';
import { toast } from './Toast';
import { getInvoiceDisplayOptions, getTermsTemplates, getDefaultTermsId, getLastTermsPreset, getNextInvoiceNumber, getBusinessType } from '../store';
import { INVOICE_TYPES, TERMS_PRESETS, businessKeyOf, computeInvoiceTotals, getCountryConfig, localToday } from '../utils';
import { DEFAULT_OPTIONS, sampleLines, sampleBuyer } from '../utils/invoiceSample';
import { START_KEY, lastInvoiceType, startTypeFor, startOptionsPatch, startDueDate, startTaxRate } from '../utils/invoiceStart';
import { startTermsOf } from '../utils/termsDefaults';
import { getPrintSettings } from '../utils/printSettings';

async function loadStart(profile) {
  const [saved, templates, defId, last] = await Promise.all([
    getInvoiceDisplayOptions(), getTermsTemplates(), getDefaultTermsId(), getLastTermsPreset(),
  ]);
  const start = saved?.[START_KEY] || {};
  const type = startTypeFor(start, lastInvoiceType());
  const ownPrefix = (getPrintSettings().customPrefixes?.[type] || '').trim();
  const number = await getNextInvoiceNumber(ownPrefix || INVOICE_TYPES[type].prefix, {
    peek: true, explicitPrefix: !!ownPrefix, invoiceType: type, businessKey: businessKeyOf(profile),
  });
  return {
    type, number,
    terms: startTermsOf(templates, defId, last, TERMS_PRESETS).text,
    // The account is the one these settings pick, not one copied onto an old invoice.
    options: { ...DEFAULT_OPTIONS, ...saved, ...startOptionsPatch(saved || {}, type, lastInvoiceType(), getBusinessType()), paymentAccountSnapshot: undefined },
    begin: start,
  };
}

export default function SettingsInvoicePreview({ profile, unsaved, onClose }) {
  const [start, setStart] = useState(null);
  useEffect(() => {
    let open = true;
    loadStart(profile).then((s) => { if (open) setStart(s); }).catch((err) => {
      console.error('Invoice preview failed:', err);
      if (open) { toast('The preview could not be made. Check the app is running and try again.', 'error'); onClose(); }
    });
    return () => { open = false; };
    // Once per opening: nothing in Settings can change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!start) return null;

  const today = localToday();
  const rates = [...(getCountryConfig(profile?.country).taxRates || []), ...(getPrintSettings().customTaxRates || []).map(Number)].sort((a, b) => a - b);
  const items = sampleLines(startTaxRate(start.begin, rates));
  const client = { ...sampleBuyer(profile?.state), country: profile?.country || 'India' };
  const details = { invoiceNumber: start.number, invoiceDate: today, dueDate: startDueDate(today, start.begin, getBusinessType()), placeOfSupply: profile?.state || '' };
  const totals = computeInvoiceTotals({ items, profile, client, details, showGST: start.options.showGST, taxInclusive: false, invoiceOptions: start.options });
  return (
    <PrintPreviewModal isOpen onClose={onClose} title="Invoice preview" help="settings#preview-invoice"
      note={`a new invoice with sample items${unsaved ? '. Includes business details you have not saved yet' : ''}`}
      profile={profile} client={client} details={details} items={items} totals={totals} invoiceType={start.type}
      customTerms={start.terms} customNotes="" extraSections={[]} invoiceOptions={start.options} madeAt={new Date().toISOString()} />
  );
}
