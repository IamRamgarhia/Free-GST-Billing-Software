// v1.10.87 (maintainer) - the money icon of an invoice's own currency: the
// Payment button showed ₹ on a USD invoice. Other currencies get a plain note.
import { IndianRupee, DollarSign, Euro, PoundSterling, JapaneseYen, Banknote } from 'lucide-react';

const ICONS = { INR: IndianRupee, USD: DollarSign, AUD: DollarSign, CAD: DollarSign, SGD: DollarSign, NZD: DollarSign, HKD: DollarSign, EUR: Euro, GBP: PoundSterling, JPY: JapaneseYen };

export default function CurrencyIcon({ currency, size = 15 }) {
  const Icon = ICONS[String(currency || 'INR').toUpperCase()] || Banknote;
  return <Icon size={size} aria-hidden="true" />;
}
