// v1.10.88 - Settings -> Features -> Reminders: one switch for each kind of
// reminder in the 🔔 bell (utils/attention.js REMINDER_KINDS). Off hides it
// in the bell and its red dot in the menu. Saves as you change it, on this
// computer (store.js setReminderSwitch, mirrored to the data folder).
import { useState } from 'react';
import HelpButton from './HelpButton';
import { getReminderSwitches, setReminderSwitch, getEnabledModules } from '../store';
import { REMINDER_KINDS, reminderOn } from '../utils/attention';

const MODULE_NAMES = { tdsTcs: 'TDS / TCS', incomeTax: 'Income tax' };

export default function ReminderSettings() {
  const [saved, setSaved] = useState(getReminderSwitches);
  const modules = getEnabledModules();
  const groups = [...new Set(REMINDER_KINDS.map((k) => k.group))];
  return (
    <>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Reminders <HelpButton title="Reminders" doc="settings#reminders" size={16} style={{ marginLeft: 6 }} /></h3>
      <p className="save-note">Saves as you change it.</p>
      <p className="page-subtitle" style={{ margin: '0 0 0.75rem', maxWidth: '72ch' }}>
        What the 🔔 bell at the top reminds you about. Untick one to stop it in the bell and its red dot in the menu. The tax reminders start on only when you use that feature.
      </p>
      {groups.map((g) => (
        <div key={g} style={{ marginBottom: '0.75rem' }}>
          <b style={{ fontSize: '0.85rem' }}>{g}</b>
          {REMINDER_KINDS.filter((k) => k.group === g).map((k) => {
            const on = reminderOn(k.id, saved, modules);
            const hint = k.module && saved[k.id] === undefined ? `${k.hint} On to start when ${MODULE_NAMES[k.module] || k.module} is on in Features.` : k.hint;
            return (
              <div className="look-row" key={k.id}>
                <label className="look-row-label" title={on ? `Stop reminding me: ${k.label.toLowerCase()}` : `Remind me: ${k.label.toLowerCase()}`}
                  style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
                  <input type="checkbox" checked={on} data-reminder-kind={k.id}
                    onChange={(e) => setSaved(setReminderSwitch(k.id, e.target.checked))}
                    style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
                  <span style={{ margin: 0 }}>
                    <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>{k.label}</b>
                    <span>{hint}</span>
                  </span>
                </label>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
