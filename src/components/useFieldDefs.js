// v1.10.90 - Your fields: the field list, loaded once and followed when
// Settings saves it (FIELDS_EVENT). Rules: utils/customFields.js.
import { useEffect, useState } from 'react';
import { loadFields, cachedFields } from '../utils/customFieldsStore';
import { FIELDS_EVENT } from '../utils/customFields';

export function useFieldDefs() {
  const [defs, setDefs] = useState(cachedFields);
  useEffect(() => {
    let live = true;
    loadFields().then((d) => { if (live) setDefs(d); }).catch(() => {});
    const onSaved = () => setDefs(cachedFields());
    window.addEventListener(FIELDS_EVENT, onSaved);
    return () => { live = false; window.removeEventListener(FIELDS_EVENT, onSaved); };
  }, []);
  return defs;
}
