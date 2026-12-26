// v1.10.90 (support) - "Report a problem" (the gear menu). Every line of the
// report goes through scrubText before it is shown, copied or put in a GitHub
// link: a report is public, so nothing that names a person, a business or a
// folder on this PC may survive. Pure (one import, itself pure) so the server
// uses it on its logs and scripts/report-scrub-test.mjs tests it in Node.
//
// On top of errorReport.js redact() (email, UPI id, GSTIN, PAN, IFSC, phone,
// long numbers, the user name in C:\Users\<name>):
//   - the books folder, the app folder and the home folder -> <books>, <app>, <user>
//   - any other drive or network path -> <folder>\file.ext (the file name stays)
//   - the computer's name and the Windows user name -> <pc>, <user>
//   - numbers written in groups (1234 5678 9012: Aadhaar, cards, accounts)
// The server imports it, so the release ZIP ships it (build-release-zip.mjs).
import { redact, ISSUE_NEW_URL } from './errorReport.js';

export const MAX_REPORT_URL = 7000;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// C:\Users\Ram\Books matches c:/users/ram/books too (Windows ignores case, and
// a file:/// address uses forward slashes).
const pathRe = (p) => new RegExp(
  String(p).replace(/[\\/]+$/, '').split(/[\\/]+/).map(escapeRe).join('[\\\\/]+'),
  'gi',
);
const wordRe = (w) => new RegExp(`(?<![A-Za-z0-9_-])${escapeRe(w)}(?![A-Za-z0-9_-])`, 'gi');

// opts: { paths: [[folder, '<books>'], ...], words: [[name, '<pc>'], ...] }.
// Longer folders first, so the books inside the home folder become <books>.
export function makeScrubber({ paths = [], words = [] } = {}) {
  const folderRules = paths
    .filter(([p, to]) => typeof p === 'string' && p.replace(/[\\/]/g, '').length >= 3 && to)
    .sort((a, b) => b[0].length - a[0].length)
    .map(([p, to]) => [pathRe(p), to]);
  const wordRules = words
    .filter(([w, to]) => typeof w === 'string' && w.trim().length >= 3 && to)
    .map(([w, to]) => [wordRe(w.trim()), to]);
  return (text) => {
    let s = String(text ?? '');
    for (const [re, to] of folderRules) s = s.replace(re, to);
    // Any other drive path (D:\Sharma Traders\...) or network path
    // (\\server\share\...): the folders go, the file name stays.
    s = s.replace(/(?:\b[A-Za-z]:[\\/]|\\\\)(?:[^\\/\r\n"'`|<>]*[\\/])+/g, '<folder>\\');
    for (const [re, to] of wordRules) s = s.replace(re, to);
    s = s.replace(/\b\d{4}(?:[ -]\d{4}){2,4}\b/g, '[number]');
    return redact(s);
  };
}

export const scrubText = (text, opts) => makeScrubber(opts)(text);

// Each line on its own, so one bad line cannot run into the next.
export const scrubLines = (text, opts) => {
  const scrub = makeScrubber(opts);
  return String(text ?? '').split(/\r?\n/).map(scrub).join('\n');
};

// The bug form's "Computer" dropdown (.github/ISSUE_TEMPLATE/bug_report.yml):
// one of its options exactly, or '' for the user to pick.
export function computerOption({ platform, osName, phone } = {}) {
  if (phone) return 'Phone or tablet (browser)';
  if (platform === 'win32') return /Windows 11/.test(osName) ? 'Windows 11' : /Windows 10/.test(osName) ? 'Windows 10' : 'Windows (older)';
  if (platform === 'darwin') return 'Mac';
  if (platform === 'linux') return 'Linux';
  return '';
}

// Windows 11 still says "10.0" in its version: build 22000 and up is 11.
export function windowsName(release) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(release || ''));
  if (!m) return 'Windows';
  if (m[1] === '10') return Number(m[3]) >= 22000 ? 'Windows 11' : 'Windows 10';
  return 'Windows (older)';
}

const section = (title, lines) => (lines && lines.length ? `\n${title}:\n${lines.join('\n')}\n` : '');

// The whole report as plain text, scrubbed line by line. `server` is
// GET /api/report-details (already scrubbed there with this PC's folders),
// `client` what the browser knows, `problems` the Problem log entries.
export function reportText({ what = '', server = {}, client = {}, problems = [] } = {}) {
  const text = [
    'What happened:',
    String(what).trim() || '(not filled in)',
    '',
    `App version: ${server.version || client.version || 'unknown'}`,
    `Install type: ${server.installType || 'unknown'}`,
    `Computer: ${server.os || 'unknown'}`,
    `Browser: ${client.browser || 'unknown'}`,
    `Screen: ${client.screen || 'unknown'}`,
    section(`Problem log (last ${problems.length})`, problems.map((e) => [
      e.time, e.view, e.kind, e.api ? `${e.api.method} ${e.api.path} -> ${e.api.status || 'no answer'}` : '', e.message,
    ].filter(Boolean).join(' | '))),
    section(`errors.log (last ${server.errors?.length || 0} lines)`, server.errors),
    section('startup-problem.txt', server.startupProblem),
    section(`startup-errors.log (last ${server.startupErrors?.length || 0} lines)`, server.startupErrors),
  ].join('\n');
  return scrubLines(text.replace(/\n{3,}/g, '\n\n').trim());
}

// The GitHub link with the form filled in. Too long for a link (browsers and
// GitHub refuse long ones): the details go on the clipboard instead and the
// link says to paste them. { url, pasteDetails }.
export function reportIssueUrl({ title, version, computer, what, details }, maxLen = MAX_REPORT_URL) {
  const make = (body) => {
    const p = [['template', 'bug_report.yml'], ['title', `[Problem] ${String(title || 'Something went wrong').replace(/\s+/g, ' ').slice(0, 80)}`], ['version', version || '']];
    if (computer) p.push(['system', computer]);
    p.push(['what', body]);
    return `${ISSUE_NEW_URL}?${p.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
  };
  // A ``` typed in the box would end the code block early.
  const full = make(`\`\`\`\n${String(details).replace(/```/g, "'''")}\n\`\`\``);
  if (full.length <= maxLen) return { url: full, pasteDetails: false };
  const short = String(what || '').trim().slice(0, 1500);
  return { url: make(`${short}\n\n(The details are on the clipboard: paste them here.)`), pasteDetails: true };
}
