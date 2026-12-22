// v1.10.90 - where a bill's PDF copy goes when Settings -> Print & PDF ->
// Invoice PDFs is "Also keep a copy in my books folder":
// Saved Invoices\<Company>\<YYYY>\<MM Month>\<name>.pdf. Pure, so the tests
// load it in Node (scripts/pdf-copies-test.mjs); the window and the saving are
// in components/PdfCopies.jsx, the folders in server.js (companyPdfFolder).
import { savedPdfNameFor } from '../utils.js';
import { yearMonthFolders } from './backupKeep.js';

// { company, year, month }: the folders, from the bill's own business and date.
// Sent with cancel-mark and trash-pdf too, so they find the copy.
export function pdfCopyWhere(bill) {
  const profile = bill?.data?.profile || {};
  const [year, month] = yearMonthFolders(bill?.invoiceDate || bill?.data?.details?.invoiceDate);
  return { company: profile.businessName || profile.gstin || 'Company', year, month };
}

// The query string for POST /api/save-pdf: the name the editor downloads it
// with (INV-0042.pdf), which is also what cancel-mark looks for.
export function pdfCopyQuery(bill) {
  return new URLSearchParams({ name: savedPdfNameFor(bill).fileName, ...pdfCopyWhere(bill) }).toString();
}

// "Saved Invoices/DiceCodes/2026/12 December/INV-0042.pdf" -> its folder, as
// File Explorer writes it on Windows.
export function copyFolderText(relPath, windows = true) {
  const parts = String(relPath || '').split('/').slice(0, -1);
  return parts.join(windows ? '\\' : '/');
}
