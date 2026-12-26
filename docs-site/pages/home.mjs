// The site's front door (index.html): a product page for people who searched
// for free GST billing software, not a doc page. build.mjs gives it its own
// layout (landing: true): no sidebar, and the full list of guides.
//
// Written answer-first for search engines and AI answers: every heading is a
// question people search, answered in its first sentence or two. QA holds
// those questions; build.mjs turns the same text into the FAQPage data, so
// what search engines read is exactly what the page shows.
//
// The ids what-it-does, requirements, your-data, is-it-free and get-help were
// the old welcome page's; older apps' quick search still links to
// index#<id>, so keep them.
import { SITE } from '../site.mjs';

const img = (f) => `assets/img/${f}`;
const RELEASES = `${SITE.repo}/releases/latest`;

export const ANSWER = 'Free GST Billing Software is a free, open-source app for making GST invoices in India. It runs on your own Windows, Mac or Linux computer and works offline. There is no subscription and no signup, and your invoices, clients and stock stay on your PC, not in the cloud.';

// Questions answered in their own section: [id, question, answer].
// The answer is the section's first paragraph, word for word.
const Q = {
  whatItDoes: ['what-it-does', 'What can it do?', 'It makes GST invoices, keeps track of payments and stock, and prepares your GSTR-1 and GSTR-3B files for the GST portal. It also keeps your purchases, expenses, cash book and reports, so one free app covers the daily billing work of a small business.'],
  gst: ['gst-invoices', 'Can I make GST invoices with CGST, SGST and IGST?', 'Yes. Set your state once, and the app works out CGST and SGST for a sale inside your state, IGST for a sale to another state, and UTGST in a union territory. You do not choose the tax yourself.'],
  free: ['is-it-free', 'Is it really free?', 'Yes. It is open source under the MIT licence, with no subscription, no trial that runs out, no limit on invoices, no paid version and no ads. The code is public on GitHub, so anyone can check what it does.'],
  offline: ['works-offline', 'Does it work without internet?', 'Yes. It needs the internet only to install and to update. Making invoices, reports and GST return files all works offline, and with Offline mode turned on the app never goes online by itself.'],
  data: ['your-data', 'Where is my data stored?', 'On your own computer, as plain files in the app\'s data folder. There is no account and no cloud: your invoices leave your computer only if you turn on the optional copy to your own Google Drive.'],
  tally: ['tally-alternative', 'Is it a free alternative to Tally or Vyapar?', 'For billing, GST returns, stock and payments, yes. It is free and open source, and you can bring your clients and products in from Tally and Vyapar exports, or from Excel and CSV files.'],
  who: ['who-its-for', 'Who is it for?', 'Shop owners, freelancers, traders and other small businesses in India, whether or not they are registered for GST. When you first open the app, you pick your kind of business and it shows only the screens you need.'],
  needs: ['requirements', 'What do I need to run it?', 'A computer with Windows 10 or 11, macOS or Linux, and a web browser such as Chrome, Edge, Firefox or Brave. You need the internet only for the install. There is no account to make.'],
  start: ['how-to-start', 'How do I start?', 'Download it, install it and make your first invoice. On Windows the install takes about 2 minutes, and your first invoice about 5.'],
};

// More questions, in a list people open one at a time: [id, question, answer html].
const MORE = [
  ['how-to-update', 'How do I update it?', 'Click <b>Update to v…</b> in the app\'s sidebar, then <b>Update Now</b>. The app backs up your data first and keeps every invoice, client and setting. New features come once a month and bug fixes every week. Step by step: <a href="update.html">Updating the app</a>.'],
  ['file-returns', 'Can it file my GST returns for me?', 'No. It makes the GSTR-1 and GSTR-3B JSON files in the GST portal\'s format, and you upload them on the portal yourself. Filing straight from the app would need a paid GST provider and would send your data out. See <a href="gst-returns.html">GST returns</a>.'],
  ['e-invoice', 'Does it do e-way bills and e-invoices?', 'It makes the JSON files for the e-way bill portal and for e-invoicing. You upload the file on the government portal, which gives the e-way bill number or the IRN. See <a href="gst-returns.html#e-invoice">E-invoicing</a>.'],
  ['phone', 'Is there a mobile app?', 'Not a separate one. You can use the app on your phone or tablet on the same Wi-Fi as your computer. It is off until you turn it on, and only devices you pair with a QR code and your PIN can open it. See <a href="phone.html">Use on a phone or tablet</a>.'],
  ['several-businesses', 'Can I run more than one business?', 'Yes. Each business keeps its own name, GSTIN, bank accounts, logo and numbering, and you switch between them from the sidebar. See <a href="settings.html#business-profiles">Your businesses</a>.'],
  ['exports', 'Can I bill clients abroad?', 'Yes, in 20 currencies. Exports under a LUT are billed without IGST, with the declaration printed for you. See <a href="settings.html#lut">LUT for exports</a>.'],
  ['accounting', 'Is it full accounting software?', 'Not yet. It has no double-entry ledger or journal entries. It covers invoicing, payments, purchases, expenses, stock and GST, with a cash book and bank statement matching; for the rest, give your CA the Excel or CSV exports. See <a href="limitations.html">What the app does not do</a>.'],
];

// Every question on the page, for the FAQPage structured data.
const FAQ = [...Object.values(Q).map(([id, q, a]) => ({ id, q, a })), ...MORE.map(([id, q, a]) => ({ id, q, a }))];

const h2 = ([id, q, a], cls = '') => `<section id="${id}"${cls ? ` class="${cls}"` : ''}>
<h2>${q}</h2>
<p class="answer">${a}</p>`;

const FEATURES = [
  ['E-way bill and e-invoice files', 'JSON files to upload on the government portals.', 'gst-returns.html#e-invoice'],
  ['Exports under LUT', 'Bill in 20 currencies, without IGST, with the declaration printed.', 'settings.html#lut'],
  ['Several businesses', 'Each with its own GSTIN, bank accounts, logo and numbering.', 'settings.html#business-profiles'],
  ['Thermal and A4 printing', '58 mm and 80 mm receipt printers, PDF, WhatsApp and email.', 'thermal-printing.html'],
  ['Purchases and expenses', 'Purchase bills, purchase orders, returns to the supplier.', 'purchases.html'],
  ['Import from Tally, Vyapar, Excel', 'Clients, products, invoices and purchases.', 'clients.html#import-csv'],
  ['Bills in your language', 'Printed headings in English, Hindi, Tamil, Marathi or Bengali.', 'print-settings.html#labels-language'],
  ['Backups every day', 'A daily backup, backup ZIPs and a trash bin for deleted invoices.', 'backup.html'],
];

const WHO = [
  ['Retail shops and kirana stores', 'Counter bills, stock and buying from suppliers.'],
  ['Freelancers and consultants', 'Bills for your time or services, no stock to keep.'],
  ['Restaurants and cafes', 'Quick bills, UPI payments and thermal receipts.'],
  ['Wholesale and trading', 'Bulk buying and selling, with e-way bill files.'],
  ['Manufacturers', 'Making products from raw material.'],
  ['Service and repair shops', 'Repairs, spare parts in stock and yearly contracts.'],
];

export default [
{
  slug: 'index',
  landing: true,
  title: 'Free GST Billing Software',
  nav: 'Home',
  lead: ANSWER,
  faq: FAQ,
  body: `
<section class="hero">
  <div class="hero-text">
    <h1>Free GST billing software that works offline</h1>
    <p class="hero-answer">${ANSWER}</p>
    <div class="cta">
      <a class="btn btn-primary" href="${RELEASES}">Download free</a>
      <a class="btn btn-ghost" href="#how-to-start">See how to start</a>
    </div>
    <p class="cta-note">Version ${SITE.version}, for Windows 10 and 11, Mac and Linux. <a href="install.html">Install steps for Windows</a>.</p>
  </div>
  <figure class="hero-shot">
    <img src="${img('app-invoice-editor.png')}" alt="Free GST Billing Software making a tax invoice for DiceCodes: the invoice form on the left and the live preview on the right, with CGST and SGST worked out." fetchpriority="high">
    <p class="stamp" aria-hidden="true"><b>₹0</b><span>free forever</span></p>
  </figure>
</section>

<dl class="facts">
  <div><dt>Price</dt><dd>₹0, no subscription</dd></div>
  <div><dt>Licence</dt><dd>MIT, open source</dd></div>
  <div><dt>Runs on</dt><dd>Windows, macOS, Linux</dd></div>
  <div><dt>Latest version</dt><dd>${SITE.version}</dd></div>
  <div><dt>Your data</dt><dd>On your own computer</dd></div>
  <div><dt>Made by</dt><dd>DiceCodes, India</dd></div>
</dl>

${h2(Q.whatItDoes)}
<div class="screens">
  <figure class="wide"><img src="${img('app-gstr1.png')}" alt="The GST Returns screen for October 2026: GSTR-1 B2B sales with CGST, SGST and IGST, and the JSON Export button for the GST portal." loading="lazy"><figcaption><b>GSTR-1 and GSTR-3B files</b> built from your invoices and purchases, ready to upload. <a href="gst-returns.html">How GST returns work</a></figcaption></figure>
  <figure><img src="${img('app-dashboard.png')}" alt="The Dashboard for DiceCodes: two overdue invoices, total invoiced, tax collected and outstanding amounts, low-stock items and the invoice list." loading="lazy"><figcaption><b>Who owes you</b>: overdue bills, part payments and receipts. <a href="dashboard.html">The Dashboard</a></figcaption></figure>
  <figure><img src="${img('app-stock-report.png')}" alt="The stock report: closing quantity, rate and value of each product, with the total stock value." loading="lazy"><figcaption><b>Stock and reports</b>: stock value, profit and loss, TDS and TCS. <a href="reports.html">All the reports</a></figcaption></figure>
</div>
<ul class="ledger-list">
${FEATURES.map(([t, d, href]) => `  <li><a href="${href}">${t}</a><span>${d}</span></li>`).join('\n')}
</ul>
</section>

${h2(Q.gst)}
<p>Every GST document is there: tax invoice, quotation, sales order, proforma, bill of supply, credit note and delivery challan, with HSN or SAC codes, discounts, reverse charge and a UPI QR code to get paid. Not registered for GST? Use the bill of supply. <a href="first-invoice.html">Make your first invoice, step by step</a>.</p>
</section>

<div class="pair">
${h2(Q.free, 'tile')}
<p>The app runs on your computer, so there are no servers to pay for. The project is kept going by paid custom work for businesses that want it, and by people who choose to <a href="support.html">support it</a>.</p>
</section>
${h2(Q.offline, 'tile')}
<p>Your internet can go down in the middle of billing and nothing stops. <a href="security.html#offline-mode">How Offline mode works</a>.</p>
</section>
${h2(Q.data, 'tile')}
<p>The app makes a backup every day, and you can save a backup ZIP any time. <a href="backup.html#where-data-lives">Where your data is, and how to back it up</a>.</p>
</section>
${h2(Q.tally, 'tile')}
<p>It is not full double-entry accounting yet; your CA gets Excel or CSV exports. <a href="limitations.html">What the app does not do</a>.</p>
</section>
</div>

${h2(Q.who)}
<ul class="who">
${WHO.map(([t, d]) => `  <li><b>${t}</b><span>${d}</span></li>`).join('\n')}
</ul>
</section>

${h2(Q.start)}
<ol class="start-steps">
  <li><h3>Download</h3><p>On Windows, get <b>Free-GST-Billing-Windows-Setup.exe</b> (about 35 MB) from the <a href="${RELEASES}">latest release</a>. On a Mac you paste one line into Terminal; on Linux you use the .deb or the AppImage.</p></li>
  <li><h3>Install</h3><p>Double-click the Setup file. If Windows says "Windows protected your PC", click <b>More info</b>, then <b>Run anyway</b>. Click <b>Install</b>, then <b>Finish</b>. No administrator password is needed.</p></li>
  <li><h3>Make your first invoice</h3><p>Click <b>New Invoice</b>, type the client's name and GSTIN, add what you sold, and click <b>Save &amp; Download</b>. The PDF is ready to print or send on WhatsApp.</p></li>
</ol>
<p class="os-links">Step by step with pictures: <a href="install.html">install on Windows</a>, <a href="install-mac.html">install on a Mac</a>, <a href="install-linux.html">install on Linux or a NAS</a>, <a href="first-invoice.html">your first invoice</a>.</p>
</section>

${h2(Q.needs)}
<div class="table-wrap"><table>
  <tr><th>Computer</th><td>Windows 10 or 11, macOS, or Linux (a NAS works too).</td></tr>
  <tr><th>Browser</th><td>Chrome, Edge, Firefox or Brave. The app opens in it.</td></tr>
  <tr><th>Disk space</th><td>About 600 MB free for the Windows install.</td></tr>
  <tr><th>Internet</th><td>Only to install and to update.</td></tr>
  <tr><th>Account or signup</th><td>None.</td></tr>
</table></div>
</section>

<section id="faq">
<h2>What else do people ask?</h2>
<div class="faq">
${MORE.map(([id, q, a]) => `<details id="${id}"><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
</div>
</section>

<section class="final-cta">
<h2>Download Free GST Billing Software</h2>
<p>Free for every business, with nothing to sign up for. Version ${SITE.version}.</p>
<p class="cta"><a class="btn btn-primary" href="${RELEASES}">Download free</a><a class="btn btn-ghost" href="start.html">Read the guide first</a></p>
</section>

<section id="guides">
<h2>Where is the full guide?</h2>
<p class="answer">Right here: every screen of the app, explained step by step. New here? Begin with <a href="start.html">Start here</a> and <a href="first-invoice.html">your first invoice</a>.</p>
<!--guides-->
</section>

<section id="get-help">
<h2>Where can I get help?</h2>
<p class="answer">In the app, every <b>?</b> button opens the matching part of this guide. Something not working? See <a href="troubleshooting.html">Troubleshooting</a>. A feature you need? <a href="${SITE.repo}/issues">Open an issue on GitHub</a> with a screenshot; many features began as someone's request.</p>
</section>
`,
},
];
