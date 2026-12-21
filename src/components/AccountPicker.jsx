// v1.10.88 (#245) - on a payment form: which bank account the money went
// into or came out of. Shown only when the mode is not Cash and the business
// has more than one bank account in Settings; left at "Usual account", the
// Cash & bank screen uses the invoice's account, else the default one
// (utils/accounts.js accountFor).
import { useEffect, useState } from 'react';
import { getProfile } from '../store';
import { getActiveAccounts } from '../utils';
import { isCash } from '../utils/cashBook';

export default function AccountPicker({ mode, value, onChange, id = 'pay-account', label = 'Bank account', style }) {
  const [banks, setBanks] = useState([]);
  useEffect(() => {
    let live = true;
    getProfile().then((p) => { if (live) setBanks(getActiveAccounts(p)); }).catch(() => {});
    return () => { live = false; };
  }, []);
  if (isCash(mode) || banks.length < 2) return null;
  return (
    <div className="form-group" style={style}>
      <label className="form-label" htmlFor={id}>{label}</label>
      <select id={id} className="form-input" value={value || ''} onChange={(e) => onChange(e.target.value)}
        title="Which of your bank accounts this money went into or came out of (Cash & bank)">
        <option value="">Usual account</option>
        {banks.map((a) => <option key={a.id} value={a.id}>{a.label || a.bankName || 'Bank account'}</option>)}
      </select>
    </div>
  );
}
