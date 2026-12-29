const ui = (s) => `<span class="ui">${s}</span>`;

export default [
// =============================================================================
{
  slug: 'settings',
  title: 'Settings',
  lead: 'Every tab of Settings, card by card, in the order the tabs appear: Business, Invoices, Print & PDF, Your fields, Data & Backups, Features, Privacy & Security, Appearance and App & updates. Each card in the app has a ? next to its title that opens the matching part of this page.',
  body: `
<section id="save-bar">
<h2>Settings tabs and the Save all changes bar</h2>
<p>Open ${ui('Settings')} from the sidebar. Settings is split into nine <b>tabs</b>, a row of buttons at the top of the page. Each tab shows its cards one under the other:</p>
<div class="table-wrap"><table>
  <tr><th>Tab</th><th>Cards in it</th></tr>
  <tr><td>${ui('Business')}</td><td><a href="#company-details">Business details</a> (with payment accounts and branding; Region, drug licence, godown, GSTR filing details, LUT and IEC under ${ui('More options')}), Business type, <a href="#business-profiles">Your businesses</a></td></tr>
  <tr><td>${ui('Invoices')}</td><td><a href="#invoice-numbers">Invoice number format</a> (with the prefix per document type), <a href="#new-invoice">New invoice starts with</a>, <a href="#terms">Terms and conditions</a>, <a href="#tax-rates">Your own tax rates</a>, <a href="#round-off">Round off</a></td></tr>
  <tr><td>${ui('Print &amp; PDF')}</td><td>Print and PDF settings (the rarely changed ones under ${ui('More print options')})</td></tr>
  <tr><td>${ui('Your fields')}</td><td><a href="#your-fields">Your fields</a>: boxes of your own on clients, suppliers, products, invoices and purchase bills</td></tr>
  <tr><td>${ui('Data &amp; Backups')}</td><td>One <a href="#backups">Backups</a> card (daily backups by year and month, a backup ZIP, and under ${ui('More ways to back up and restore')} export or import of the parts you choose and one company), Where your data is, <a href="backup.html#close-books">Close the books</a> and the edit history, Google Drive backup</td></tr>
  <tr><td>${ui('Features')}</td><td>Features (switches grouped by what they are for), Cost centres (when turned on), Stock alerts, <a href="#reminders">Reminders</a></td></tr>
  <tr><td>${ui('Privacy &amp; Security')}</td><td>App lock (PIN), Staff logins, <a href="phone.html">Use on phone or tablet</a>, Privacy &amp; internet</td></tr>
  <tr><td>${ui('Appearance')}</td><td><a href="#appearance">App colour, Text size, Compact lists, the menu's red dots, What's new on each screen, Dark mode and Accessibility</a></td></tr>
  <tr><td>${ui('App &amp; updates')}</td><td><a href="#updates">This copy of the app and its updates</a>, <a href="#app-buttons">Restart, stop or remove the app</a> (the Control Panel's buttons, moved here in version 1.10.86)</td></tr>
</table></div>
<p>Click a tab to show it; the tab you are on is filled in blue. On a phone or a small screen the buttons wrap onto two lines; nothing is hidden.</p>
<p><b>More options.</b> From version 1.10.90 the settings few people need sit under a ${ui('More options')} line at the bottom of their card (on Print &amp; PDF: ${ui('More print options')}). Click it to open it; the app remembers it is open. Every setting is still there.</p>
<p id="search"><b>Search Settings.</b> The box above the tabs finds a setting without knowing its tab. Type an everyday word, for example <i>logo</i>, <i>bank</i>, <i>GSTIN</i>, <i>backup</i>, <i>invoice number</i>, <i>dark</i> or <i>phone</i>: a list shows the matching cards and settings, each with its tab. Click one (or press <kbd>Enter</kbd> for the first): its tab opens, a More options fold it is in opens, the page scrolls to it and it is outlined for a moment. <kbd>Esc</kbd> clears the box. Searching with ${ui('Ctrl + K')} anywhere in the app finds the same settings.</p>
<p>The app remembers the tab you had open until you close the browser tab, so coming back to Settings opens the same tab.</p>
<p><b>The ? buttons.</b> The ${ui('?')} beside the Settings title opens the help for the tab you are on. Every card inside a tab also has its own small ${ui('?')} next to its title, which opens the help for just that card, here or on the <a href="print-settings.html">Print and PDF</a> and <a href="backup.html">Backups</a> pages. They open in your web browser and need internet.</p>
<h3>The Save all changes bar</h3>
<p>One bar is fixed to the bottom of the screen on every tab. It shows one of two things:</p>
<ul>
  <li><b>✓ All changes saved</b>, in grey: nothing is waiting to be saved.</li>
  <li><b>● Unsaved changes in …</b>, in amber, with the names of the cards you changed, for example <i>Unsaved changes in Business details, Low-stock alerts</i>. Two buttons appear: ${ui('Discard')} throws away every unsaved change and puts the cards back as they were saved, and ${ui('Save all changes')} saves them all in one click.</li>
</ul>
<p>You can change things on several tabs and save once at the end: switching tabs never loses what you typed.</p>
<h3 id="preview-invoice">Preview invoice</h3>
<p>${ui('Preview invoice')}, beside ${ui('Save all changes')} on every tab, opens a sample of your next invoice: your logo, signature, design, columns, terms, bank account, paper size and next number. Business details you have typed but not saved are shown too; a new business type, number format or terms template shows after you save it. Nothing is saved or printed by looking.</p>
<h3>What waits for a save, and what saves by itself</h3>
<p>Every card says it under its title, in a small grey line: <i>Saves as you change it</i>, <i>Click Save all changes at the bottom</i>, or the name of its own button.</p>
<div class="table-wrap"><table>
  <tr><th>Saves the moment you change it</th><th>Waits for ${ui('Save all changes')} (or its own button)</th></tr>
  <tr><td>Region, payment accounts (add, edit, delete, default, order, on or off), Your businesses (Switch, Hide, Delete, Save to this list), the prefix per document type, New invoice starts with, quick-start Terms templates, Your own tax rates, Round off, Print &amp; PDF, Cost centres, Use on phone or tablet, Privacy &amp; internet, Appearance, Customise menu</td><td>Business details, GSTR filing details, PAN, logo, signature, stamp and the Google Drive boxes (own button: ${ui('Save business details')}); Invoice number format (${ui('Save number format')}); Low-stock alerts (${ui('Save')}); a Terms template you are writing (${ui('Save template')}); Business type and Features (no button of their own)</td></tr>
  <tr><td colspan="2">Cards with buttons only, such as Backups, Close the books and App &amp; updates, do their job when you click; the App lock saves with its own ${ui('Save PIN')}.</td></tr>
</table></div>
<h3>Something wrong?</h3>
<ul>
  <li><b>The bar still says unsaved after I saved</b>: one card may have refused to save. Look for a message at the top of the screen (for example an invoice number that is too long) and fix what it says, then click ${ui('Save all changes')} again.</li>
  <li><b>The Business details form is greyed out</b>: it stays locked for a moment while your saved details load, so nothing you type is lost. Wait a second; on a slow computer it can take a few seconds.</li>
  <li><b>I closed the app without saving</b>: unsaved changes are lost. Saved ones are on your computer and come back next time.</li>
</ul>
</section>

<section id="business-type">
<h2>Business type</h2>
<p>The second card on the ${ui('Business')} tab (the first before version 1.10.90). Pick what kind of business you run, and the app shows the screens and features that business needs and hides the rest, so the menu stays short. Use it when you first set the app up, or when the menu shows things you never use.</p>
<p>The card shows <b>Your business type:</b> with the type that is saved now, or <b>Not chosen yet</b>.</p>
<figure><img src="assets/img/settings-business-type.png" alt="Settings, Business tab: the row of Settings tabs at the top, then the Business type card with seven business type cards, Everything picked, and Business details starting below it." loading="lazy"><figcaption>The Business type card at the top of the Business tab. The saved type is shown in blue; the Save all changes bar is at the bottom.</figcaption></figure>
<ol class="steps">
  <li><strong>Pick a type</strong>Click one of the seven cards. Each says in one line who it is for.</li>
  <li><strong>Check what will change</strong>A yellow box, <b>Not saved yet</b>, lists what will be turned on (<i>Turn on: …</i>) and turned off (<i>Turn off: …</i>). The tick boxes on the Features tab are filled in to match.</li>
  <li><strong>Save</strong>Click ${ui('Save all changes')} at the bottom. The message <i>Features saved. The menu now shows your choices.</i> appears and the sidebar changes. ${ui('Discard')} instead puts everything back.</li>
</ol>
<p><b>Nothing is ever deleted.</b> A business type only changes what you see. Your invoices, products and purchases stay, and come back the moment the feature is shown again. You can switch any single feature back on in <a href="#features">Features</a>.</p>
<div class="table-wrap"><table>
  <tr><th>Business type</th><th>Hidden (everything else is shown)</th></tr>
  <tr><td>Retail shop / kirana</td><td>Recurring, TDS / TCS, E-way bill, E-invoicing, Purchase orders, Manufacturing, Cost centres</td></tr>
  <tr><td>Freelancer / consultant</td><td>Products, Purchases, E-way bill, E-invoicing, Purchase orders, GSTR-2B matching, Manufacturing, Cost centres</td></tr>
  <tr><td>Restaurant / cafe</td><td>Recurring, TDS / TCS, E-way bill, E-invoicing, Purchase orders, GSTR-2B matching, Manufacturing, Cost centres</td></tr>
  <tr><td>Wholesale / trading</td><td>Recurring, E-invoicing, Manufacturing, Cost centres</td></tr>
  <tr><td>Manufacturing</td><td>Recurring, E-invoicing</td></tr>
  <tr><td>Service / repair shop</td><td>TDS / TCS, E-way bill, E-invoicing, Purchase orders, GSTR-2B matching, Manufacturing, Cost centres</td></tr>
  <tr><td>Everything</td><td>Nothing: every feature is shown</td></tr>
</table></div>
<p>Every type keeps Dashboard, New invoice, Clients, Settings, Support &amp; About, User guide, Notifications and Dark mode. E-invoicing is only for businesses with a yearly turnover above ₹5 crore, so only <b>Everything</b> turns it on; tick it in Features if you need it.</p>
<p>Each business you run in the app has its own type, kept on this computer. The type also decides which boxes <a href="invoices.html#order-details">More invoice details</a> shows on an invoice.</p>
<p id="business-type-print">Saving a business type also:</p>
<ul>
  <li>sets the matching <a href="print-settings.html#business-type">print style</a> (Print &amp; PDF shows <b>Print style: … (from your business type)</b>); Everything leaves your print settings alone;</li>
  <li>rewords the <b>Standard Terms</b> a new install starts with to the matching ready-made <a href="#terms">terms</a>: <i>Goods &amp; Products</i> for a shop or wholesale, <i>Restaurant / Cafe</i>, <i>Manufacturing &amp; Trading</i>, <i>Freelancer (Simple)</i>, or <i>Service / Repair Shop</i>. Only while those terms are still word for word as they came: terms you wrote, edited or renamed are never changed;</li>
  <li>for <b>Retail shop / kirana</b> and <b>Restaurant / cafe</b>, switches on <b>Start with "Cash Sale"</b> (<a href="#features">Features</a>), so a new invoice starts with the walk-in customer.</li>
</ul>
<p>With more than one business, each has its own business type; see <a href="#multiple-businesses">Separate books</a>.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>A screen I use has gone from the menu</b>: open the <a href="#features">Features</a> tab, tick it, and click ${ui('Save all changes')}.</li>
  <li><b>I picked a type but nothing changed</b>: you have not saved yet. The bottom bar shows <i>Unsaved changes in Business type</i>; click ${ui('Save all changes')}.</li>
  <li><b>It says Not chosen yet</b>: you used the app before this tab existed. Your switches stay exactly as they are until you pick a type and save.</li>
</ul>
<p id="business-type-invoices">Choosing <b>Freelancer / consultant</b> also sets how new invoices start: in <b>Services</b> mode, without the unit next to the quantity, and due in 15 days. Invoices you already made are not changed, and you can change any of it on the invoice.</p>
</section>

<section id="company-details">
<h2>Business details</h2>
<p>The first card on the ${ui('Business')} tab (called Company Details before version 1.10.88): your business name and address, printed at the top of every invoice. Fill it in once when you start. Change it if you move, get a GSTIN, or change your phone number.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to put</th></tr>
  <tr><td>Business name *</td><td>Your shop or company name, as it should print. The only field you must fill.</td></tr>
  <tr><td>Address</td><td>Street, building and area. Two lines are enough.</td></tr>
  <tr><td>City, PIN Code</td><td>Your town and 6-digit PIN code.</td></tr>
  <tr><td>State</td><td><b>The one to get right.</b> GST depends on it: a sale inside your state is charged CGST + SGST, a sale to another state IGST. Pick it from the list.</td></tr>
  <tr><td>Country</td><td>India for most users. The list follows your <a href="#region">Region</a> (under More options). Changing the country changes the names of the fields below (for example VAT number instead of GSTIN).</td></tr>
  <tr><td>GSTIN</td><td>Your 15-character GST number, such as <code>22AAAAA0000A1Z5</code>. Leave it blank if you are not registered. Typing all 15 characters fills in an empty <b>State</b> and <b>PAN</b> from it (a state or PAN you typed is never changed). When you click out of the box, the app checks the pattern and shows <i>GSTIN format looks unusual</i> in orange if a character looks wrong. It is only a warning; you can still save.</td></tr>
  <tr><td>PAN</td><td>Next to the GSTIN, for Indian businesses: your 10-character PAN, such as <code>AAAAA1234A</code>. A full GSTIN fills it in when it is empty. It prints in the bank details block.</td></tr>
  <tr><td>Phone, Email</td><td>Printed on the invoice so clients can reach you.</td></tr>
</table></div>
<p id="business-more">From version 1.10.90 the boxes few businesses need are under ${ui('More options')} at the bottom of these fields. Click it to open it; it stays open next time. Searching Settings for one of them opens it too.</p>
<div class="table-wrap"><table>
  <tr><th>Under More options</th><th>What to put</th></tr>
  <tr><td>Region</td><td>India only, International or Both. It saves as soon as you pick it; see <a href="#region">Region</a>.</td></tr>
  <tr><td>Drug licence no. (optional)</td><td>For medical shops and medicine distributors, such as <code>20B/1234, 21B/1235</code>. When filled in, it prints under your GSTIN as <b>DL No</b>.</td></tr>
  <tr><td>E-way bill dispatch address</td><td>Only when goods leave from a godown: see <a href="invoices.html#eway-bill">E-way bill</a>.</td></tr>
  <tr><td>GSTR filing details, LUT and IEC</td><td>See <a href="#gstr-details">GSTR filing details</a> and <a href="#lut">LUT for exports</a>.</td></tr>
</table></div>
<p>Below the fields come <a href="#payment-accounts">Payment accounts (bank and UPI)</a> and <a href="#branding">Branding</a>. Invoice number format is on the <a href="#invoice-numbers">Invoices</a> tab.</p>
<ol class="steps">
  <li><strong>Type your details</strong>Fill in the fields. The bottom bar turns amber: <i>Unsaved changes in Business details</i>.</li>
  <li><strong>Save</strong>Click ${ui('Save business details')} at the bottom of the card, or ${ui('Save all changes')} in the bar. The message <i>Business details saved!</i> appears.</li>
</ol>
<p>The next invoice you make uses the new details. Invoices already saved keep the details they were made with.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>GST is split wrongly (IGST instead of CGST + SGST, or the other way)</b>: your State is wrong or empty. Pick the right one and save. If it is empty, the invoice screen warns you once rather than guess.</li>
  <li><b>The GSTIN warning will not go away</b>: check for the letter O typed instead of the digit 0, or a missing character. A GSTIN has 15 characters.</li>
  <li><b>My new address is not on an old invoice</b>: that is on purpose. Saved invoices never change. Open the invoice and save it again if you need the new details on it.</li>
</ul>
</section>

<section id="gstr-details">
<h2>GSTR filing details</h2>
<p>A grey box under ${ui('More options')} in Business details, shown only when the country is India. It is used for the <a href="gst-returns.html#json-checks">GSTR-1 and GSTR-3B files</a> you upload to the GST portal, and for the <a href="gst-returns.html#e-invoice-checks">e-invoice checks</a>.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What it does</th></tr>
  <tr><td>Turnover last year ₹10 crore or more</td><td>For e-invoicing. Tick it if last year's total sales (all GSTINs on one PAN) were ₹10 crore or more. The e-invoice portal then refuses an invoice reported more than 30 days after its date, so the <a href="gst-returns.html#e-invoice-checks">e-invoice checks</a> warn about such an invoice. It changes nothing else.</td></tr>
  <tr><td>Turnover (AATO) is above ₹5 crore</td><td>Tick it if your total sales last year, for all your GSTINs together on one PAN, were more than ₹5 crore. The line below then says <b>6 digits</b>: every item needs an HSN code of at least 6 digits. Unticked, 4 digits are enough. The GST portal refuses a GSTR-1 where an HSN is too short.</td></tr>
</table></div>
<p>Save with ${ui('Save business details')} or ${ui('Save all changes')}. (Older versions also asked for last year's and this year's turnover. The GSTR-1 file no longer carries them: those fields were only for 2017-18 returns.)</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>GSTR-1 upload fails on HSN length</b>: check whether the tick box matches your turnover, then lengthen the HSN codes on your <a href="products.html">products</a>.</li>
  <li><b>I do not see this box</b>: the country in Business details is not India.</li>
</ul>
</section>

<section id="lut">
<h2>LUT for exports and SEZ supplies</h2>
<p>A second grey box inside Business details, shown only when the country is India. Fill it in if you export, or sell to units in a Special Economic Zone (SEZ), <b>without charging IGST</b>.</p>
<p><b>What a LUT is.</b> A Letter of Undertaking (form <b>GST RFD-11</b>) is a promise to the GST department that you will follow the export rules. With a LUT, exports and SEZ supplies are billed without IGST (they are "zero-rated"), so you do not pay the tax and then wait months for a refund. Without one, you must charge IGST and claim it back. It is free, filed online in a few minutes, and valid for <b>one financial year</b>: file a fresh one every April, before your first export of the year. How to file it, step by step: <a href="gst-basics.html#lut">GST basics: LUT</a>.</p>
<figure><img src="assets/img/settings-lut.png" alt="The LUT for exports and SEZ supplies box: LUT ARN AD290426123456X, financial year FY 2026-27 and the date filed." loading="lazy"><figcaption>The LUT box in Settings, Business, filled in.</figcaption></figure>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to put in</th></tr>
  <tr><td>LUT ARN (acknowledgement number)</td><td>The ARN the GST portal gave you when you filed the LUT, such as <code>AD290426123456X</code>: usually 15 letters and digits starting with AD. Spaces are removed and letters made capital for you. If it does not look like an ARN, an amber note asks you to check it, but it is still saved.</td></tr>
  <tr><td>Financial year it covers</td><td>The year you chose on the portal under <b>LUT Applied for Financial Year</b>, such as FY 2026-27.</td></tr>
  <tr><td>Date filed (optional)</td><td>The date on the acknowledgement, for your records.</td></tr>
  <tr><td>IEC (Import Export Code, optional)</td><td>Your 10-character code from DGFT. It prints on export invoices, with the <a href="invoices.html#export-details">export details</a>.</td></tr>
</table></div>
<p>Save with ${ui('Save business details')} or ${ui('Save all changes')}. Each business in <a href="#business-profiles">Your businesses</a> has its own LUT, because a LUT belongs to one GSTIN.</p>
<p><b>What it does.</b> On a new invoice for a client abroad or an SEZ client, dated in that financial year, <b>Export under LUT (no IGST)</b> is ticked for you: no IGST is charged and the invoice prints the Rule 46 declaration with your ARN. See <a href="invoices.html#lut">Exports and SEZ supplies under a LUT</a>.</p>
<div class="note tip"><strong>Something wrong?</strong><p>"This LUT is for FY 2025-26; today is in FY 2026-27": your LUT has run out. File a new one on the portal, then type its ARN and choose the new year here. Older invoices keep the ARN they were made with. I do not see this box: the country in Business details is not India.</p></div>
</section>

<section id="payment-accounts">
<h2>Payment accounts (bank and UPI)</h2>
<p>The bank accounts and UPI IDs your clients pay into. The default one prints in the bank details block of every new invoice; with a UPI ID, rupee invoices also carry a QR code the client scans to pay the exact amount. Add every account you use: you pick which one goes on each invoice.</p>
<ol class="steps">
  <li><strong>Add the first account</strong>Click ${ui('+ Add account')}. A form opens; see <a href="#add-account">Add account</a> for each field.</li>
  <li><strong>Save the account</strong>Click ${ui('Save account')}. The account appears in the list. The first account is marked ⭐, the default.</li>
  <li><strong>Add more if you have them</strong>Each one you add is listed under the first.</li>
</ol>
<p>Accounts save themselves straight away: you do not need ${ui('Save business details')} for them.</p>
<p>Each account in the list shows its name, bank, the last digits of the account number, IFSC and UPI ID, with these buttons on the right:</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>⭐</td><td>Makes this the default account, used on every new invoice. Only shown on accounts that are not the default.</td></tr>
  <tr><td>↑ ↓</td><td>Moves the account up or down the list. The order is the order in the account picker on the invoice.</td></tr>
  <tr><td>∅ / ✓</td><td>Switches the account off (it turns pale and says <b>Inactive</b>) or back on. Switched-off accounts are not offered on new invoices.</td></tr>
  <tr><td>Pencil</td><td>Opens the account to edit it.</td></tr>
  <tr><td>Bin</td><td>Deletes the account after asking. Invoices already made with it keep the bank details they were saved with.</td></tr>
</table></div>
<p>To use a different account on one invoice, pick it under <a href="invoice-options.html#tds-tcs-account">Customise</a> on the invoice screen.</p>
<p><b>PAN</b> is next to the GSTIN at the top of <a href="#company-details">Business details</a> (it was under this list before version 1.10.88). Unlike the accounts, it needs ${ui('Save business details')} or ${ui('Save all changes')}.</p>
<p>If you entered bank details in an older version, a yellow box says <b>Your existing bank details are still on this profile</b>. Click ${ui('Import &amp; continue →')} to turn them into your first account.</p>
<figure><img src="assets/img/app-settings-accounts.png" alt="A payment account, and the invoice number format with its preview." loading="lazy"><figcaption>A payment account, and the invoice number format with its preview.</figcaption></figure>
<h3>Something wrong?</h3>
<ul>
  <li><b>No QR code on the invoice</b>: the account used on that invoice has no UPI ID, the invoice is not in rupees, or <b>UPI QR code</b> is switched off in <a href="#features">Features</a>.</li>
  <li><b>The wrong bank prints</b>: make the right account the default (⭐), or pick it under Customise on that invoice.</li>
  <li><b>Clients get "beneficiary name mismatch" on NEFT or RTGS</b>: fill in <b>Account Holder Name</b> exactly as the bank has it.</li>
</ul>
</section>

<section id="add-account">
<h3>Add account and Edit account</h3>
<p>The form that opens from ${ui('+ Add account')} or the pencil on an account.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to put</th></tr>
  <tr><td>Label (shown in the dropdown)</td><td>Your own name for the account, such as <i>HDFC Current — 1234</i>. Only you see it, in the account picker.</td></tr>
  <tr><td>Account Holder Name</td><td>The name the bank has on the account. Leave it blank to use your business name. Fill it in when they differ, for example a proprietor's own name.</td></tr>
  <tr><td>Bank Name</td><td>Such as State Bank of India.</td></tr>
  <tr><td>Account Type</td><td>Optional: Savings, Current, Cash Credit (CC), Overdraft (OD), NRE or NRO.</td></tr>
  <tr><td>Account Number</td><td>The full number. The list shows only the last digits. Outside India it also takes an IBAN.</td></tr>
  <tr><td>IFSC Code</td><td>The 11-character branch code on your cheque book, such as <code>SBIN0001234</code>. Outside India this is the local bank code (Sort Code, Routing Number, IBAN…).</td></tr>
  <tr><td>SWIFT / BIC (optional)</td><td>Only for payments from abroad, such as <code>HDFCINBB</code>.</td></tr>
  <tr><td>UPI ID (optional — drives the QR for this account)</td><td>Such as <code>yourbusiness@hdfcbank</code> or <code>9876543210@paytm</code>. If it does not look like a UPI ID (it needs an @), an orange warning appears when you click out of the box.</td></tr>
  <tr><td>Internal notes (not printed on the PDF)</td><td>A reminder for yourself, such as <i>Use for export clients only</i>.</td></tr>
  <tr><td>⭐ Set as default account</td><td>Tick to use this account on every new invoice. Only one account can be the default.</td></tr>
</table></div>
<p>Click ${ui('Save account')} to keep it, or ${ui('Cancel')} to close without changes. The message <i>Account added</i> or <i>Account updated</i> appears.</p>
</section>

<section id="paid-from-abroad">
<h3>Getting paid from abroad</h3>
<p>Two optional boxes in a payment account help clients outside India pay you:</p>
<ul>
  <li><b>SWIFT / BIC</b>: the code a foreign bank needs to send money to your bank. Ask your bank for it; it is printed with the bank details.</li>
  <li><b>IBAN</b>: Indian banks do not use IBANs. Fill this only if you have an account abroad that has one (for example a Wise or Payoneer euro account). It prints under SWIFT.</li>
  <li><b>Purpose code</b>: the RBI code for what the money is for. The bank asks for it on every payment from abroad: the client's bank when sending, or your bank when it credits you and issues the FIRC / e-BRC. Pick from the list or type your own, for example <code>P0802</code> software consultancy, <code>P0807</code> off-site software exports, <code>P1006</code> business and management consultancy, <code>P1007</code> advertising and market research, <code>P1101</code> audio-visual work, or <code>P1099</code> other services. It prints with the bank details on invoices to clients abroad or in a foreign currency, so the client can quote it on the transfer. One invoice can use another code: type it in <b>Purpose code (RBI)</b> on the invoice. Your bank decides which code is right, so check with them once.</li>
  <li><b>Payment link</b>: a PayPal.me, Wise or Payoneer link. It prints as <b>PAY ONLINE</b> on invoices in a foreign currency, in place of the UPI QR code (UPI only takes rupees). It does not print on rupee invoices.</li>
</ul>
<p>Money for an export of services should come in convertible foreign exchange (or in rupees where the RBI allows it). Ask your bank for the FIRC or e-BRC for each payment and note its number when you <a href="dashboard.html#payment-foreign">record the payment</a>.</p>
</section>

<section id="invoice-numbers">
<h2>Invoice number format</h2>
<p>The first card on the ${ui('Invoices')} tab (on the Company tab before version 1.10.88). How your invoice numbers look, and where they start. Set it before your first real invoice. You can change it later; numbers already given never change.</p>
<p>The box at the top, <b>Next tax invoice:</b>, shows exactly the number your next tax invoice will get, and changes as you change the settings below. With a brand prefix it also shows the next quotation, delivery challan and credit note.</p>
<h3>Format Style</h3>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>Looks like</th><th>When to use it</th></tr>
  <tr><td>Branded Sequential</td><td><code>INV/2026-27/0001</code></td><td>The default. Numbers start again each financial year.</td></tr>
  <tr><td>Simple Sequential</td><td><code>INV/0001</code></td><td>One running number, no year.</td></tr>
  <tr><td>Random</td><td><code>INV/A3X9K2</code></td><td>Numbers nobody can guess. Not in order, so most shops do not use it.</td></tr>
</table></div>
<h3>Start numbering from</h3>
<p>For tax invoices. If you used a paper bill book up to 1000, type <b>1001</b>: the next tax invoice is <code>.../1001</code>, then 1002 and so on. When you save, the app asks <b>Start tax invoices from 1001?</b> because numbers never go back down; skipped numbers cannot be used later. If you have already gone past the number, numbering simply continues; a number already used is never given again. Quotations, challans, credit notes and receipts keep their own count. Hidden for Random.</p>
<p><b>A number you type yourself</b> on the invoice is kept. If it is written like your series (same prefix and year) and is higher than the last number, the next invoice carries on after it: type <code>.../0049</code> and the next one is <code>.../0050</code>. A lower one, such as an old paper bill entered late, leaves the series alone.</p>
<ol class="steps">
  <li><strong>Pick a style</strong>Click ${ui('Branded Sequential')}, ${ui('Simple Sequential')} or ${ui('Random')}.</li>
  <li><strong>Set the first number</strong>Type it in <b>Start numbering from</b>, or leave 1.</li>
  <li><strong>Change the details if you like</strong>Open ${ui('⚙ Customise prefix, separator &amp; padding')}: see <a href="#number-customize">below</a>.</li>
  <li><strong>Check the preview, then save</strong>Click ${ui('Save number format')} (or ${ui('Save all changes')}). The message <i>Invoice number settings saved!</i> appears.</li>
</ol>
<div class="note warn"><strong>16 characters at most</strong>
<p>GST allows invoice and credit note numbers of up to 16 characters (letters, digits, <code>-</code> and <code>/</code>), and GSTR-1 refuses longer ones. If the prefix, year and number together would be longer, a red line under the preview says so and the format will not save. Use a shorter prefix, the short year, or fewer digits.</p></div>
<p>Each document type keeps its own count, and a type can have its own prefix: see <a href="#type-prefixes">Prefix per document type</a>, at the bottom of this card.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>The red line says the number is too long</b>: shorten the Brand Prefix, choose the short year (26-27), or fewer padding digits.</li>
  <li><b>I typed 10001 instead of 1001</b>: choose ${ui('No')} when the app asks to confirm. Once saved, numbers cannot go back down.</li>
  <li><b>Changing one business changed another's numbers</b>: they share numbering. Give the business <a href="#own-numbering">its own numbering</a>.</li>
</ul>
</section>

<section id="own-numbering">
<h3>Shared numbering or own numbering for this business</h3>
<p><b>Since version 1.10.90 each business numbers on its own.</b> When you have two or more businesses, the one with the most invoices keeps the shared numbering, and every other business gets its own series with its initials at the front (for example <code>DR</code> for DiceCodes Retail). It is told once when it opens; change the prefix under <b>Prefix for this business</b>. With each business on its own series, the Shared/Own buttons below no longer show: there is nothing to choose.</p>
<p>The buttons show only while two businesses still share one series. <b>Numbering for <i>your business</i></b> then names who shares it, such as <i>Shared by Firm 1, Firm 2</i>; saving a change asks <b>Change numbering for all 2 businesses?</b></p>
<p>To keep one business's numbers separate:</p>
<ol class="steps">
  <li><strong>Select the business</strong>Pick it at the top of the sidebar.</li>
  <li><strong>Choose own numbering</strong>Click ${ui('Own numbering for this business')}.</li>
  <li><strong>Give it a prefix</strong>Type a <b>Prefix for this business</b>, such as its initials <code>KS</code>. It is required and must differ from every other business's, because two invoices can never share a number.</li>
  <li><strong>Save</strong>Set <b>Start numbering from</b> if you like, then click ${ui('Save number format')}.</li>
</ol>
<p>Its invoices then run <code>KS/26-27/0502</code>, <code>0503</code>… whatever the other businesses do. It starts with the short year, so its credit notes, <code>KS-CN/26-27/0001</code>, fit the 16 characters. Its receipts follow its numbering too, and it keeps its numbering when you change its name or add its GSTIN. ${ui('Shared numbering')} puts it back on the shared series after asking; invoices it already made keep their numbers.</p>
</section>

<section id="number-customize">
<h3>Customise prefix, separator &amp; padding</h3>
<p>Click ${ui('⚙ Customise prefix, separator &amp; padding')} under the format to open it. The defaults are fine for most businesses.</p>
<div class="table-wrap"><table>
  <tr><th>Setting</th><th>What it does</th></tr>
  <tr><td>Brand Prefix</td><td>Up to 10 capital letters and digits, such as <code>ACME</code>. Tax invoices print it alone (<code>ACME/2026-27/0001</code>); every other document adds its type (<code>ACME-QUO/…</code>, <code>ACME-DC/…</code>, <code>ACME-CN/…</code>). Leave it empty to use each type's own prefix: INV, QUO, EST, BOS, COMP, CN and DC. With own numbering, the business's prefix is set above instead.</td></tr>
  <tr><td>Separator</td><td>The mark between the parts: <code>/</code>, <code>-</code> or <code>#</code>.</td></tr>
  <tr><td>Include Financial Year</td><td><b>Yes</b> (<code>2026-27</code>), <b>Short</b> (<code>26-27</code>) or <b>No</b>. Not shown for Random.</td></tr>
  <tr><td>Number Padding</td><td>How many digits: 3 (<code>001</code>), 4 (<code>0001</code>), 5 or 6. Not shown for Random.</td></tr>
</table></div>
</section>

<section id="type-prefixes">
<h3>Prefix per document type</h3>
<p>At the bottom of Invoice number format (it was on the Print &amp; PDF tab, as <i>Custom prefix per invoice type</i>, before version 1.10.88). Each document type numbers with a built-in prefix: INV for Tax Invoice, QUO for Quotation, EST for Proforma / Estimate, BOS for Bill of Supply, COMP for Composition, CN for Credit Note, DC for Delivery Challan and SO for Sales Order. Type your own in the box next to a type: letters, numbers, hyphens and underscores, up to 8 characters. Leave it empty to keep the built-in one. It saves as you type.</p>
<p><b>Which prefix wins.</b> A prefix typed here is used for that type <b>instead of</b> your Brand Prefix. With Brand Prefix <code>ACME</code> and <code>RTL</code> typed for Tax Invoice, tax invoices are numbered <code>RTL/2026-27/0001</code>, not <code>ACME/2026-27/0001</code>; the line under the type's name shows both, so you see the difference. A business with <a href="#own-numbering">its own numbering</a> does not use these boxes: its own prefix is used for every document, and the card says so.</p>
<p>A new prefix starts its own count from 1. The rest of the number (year, separator, digits) follows the format above.</p>
</section>

<section id="branding">
<h2>Branding: logo, signature and stamp</h2>
<p>The last part of Business details, on the ${ui('Business')} tab. Your logo prints at the top of the invoice, and your signature and company stamp (seal) at the bottom, above the signatory line.</p>
<ol class="steps">
  <li><strong>Upload</strong>Click ${ui('Upload Logo')}, ${ui('Upload Signature')} or ${ui('Upload Stamp')} and pick a picture from your computer: PNG or JPG, any size (the app makes it small enough for an invoice). The message says <i>Logo uploaded. Click Save business details to keep it.</i></li>
  <li><strong>Set the size</strong>Drag the slider under the picture between S and L. Logo 24 to 80 pixels high (48 to start), signature 30 to 110 (60), stamp 30 to 120 (70).</li>
  <li><strong>Save</strong>Click ${ui('Save business details')} or ${ui('Save all changes')}. Until you save, the pictures are not kept.</li>
</ol>
<p>${ui('Change Logo')}, ${ui('Change Signature')} and ${ui('Change Stamp')} pick a new picture; the red bin on a picture removes it (save to keep the change). Saving a logo or signature also ticks <b>Show logo</b> and <b>Show signature</b> for new invoices.</p>
<p><b>Tips for good pictures.</b> A picture of any size is made smaller for you, still sharp where it prints: up to 800 pixels for a logo and 600 for a signature or stamp (about 300 dpi at their printed size). A picture with a see-through background stays a PNG, so the paper shows through; any other picture becomes a high-quality JPG on white. Sign on white paper, photograph it in good light, and crop it close.</p>
<p><b>Pictures saved before v1.10.90.</b> The first time the new version opens, a logo, signature or stamp that is too big (in your business details, each company, and old invoices) is made smaller the same way, once. The daily backups keep the old pictures.</p>
<p>On a long invoice the signature and stamp always move to the next page together, never split.</p>
<p><b>Your name and logo in the menu.</b> Tick <b>Show my business name and logo in the app's menu</b> under the logo, then save: the top of the menu shows your logo (or your first letter) and business name instead of "GST Billing". With several businesses, it shows the one that is open. "by DiceCodes" stays under it. New installs ask this during the first setup.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>"Could not decode this image"</b>: often an iPhone photo in HEIC format. Share it as JPEG first, or set the iPhone camera to <i>Most Compatible</i>.</li>
  <li><b>"over the 5MB cap"</b> (v1.10.89 and earlier): update the app; it now takes a picture of any size.</li>
  <li><b>The logo is not on the invoice</b>: check you clicked ${ui('Save business details')}, and that <b>Show logo</b> is ticked under Customise on the invoice.</li>
</ul>
</section>

<section id="sign-layout">
<h3>Signature and stamp layout</h3>
<p>Appears under the stamp once both a signature and a stamp are uploaded. It decides where the stamp goes:</p>
<ul>
  <li><b>Side by side</b>: the signature and stamp next to each other. The default.</li>
  <li><b>Stamp above the signature</b>: the stamp on top, the signature under it.</li>
  <li><b>Stamp on the signature</b>: the stamp printed over the signature, as a real rubber stamp often is.</li>
  <li><b>Signature on the stamp</b>: the signature printed over the centre of the stamp. Use a signature image with a transparent background so the stamp remains visible.</li>
</ul>
<p>The white <b>Preview</b> box below shows the result at the sizes you set. Save with ${ui('Save business details')} or ${ui('Save all changes')}.</p>
</section>

<section id="business-profiles">
<h2>Your businesses</h2>
<p>The last card on the ${ui('Business')} tab (called Business Profiles before version 1.10.88). If you run more than one business, or more than one GSTIN, keep each one here and switch between them. Each business keeps its own name, address, GSTIN, bank accounts, logo, signature and stamp. Every button here saves at once.</p>
<p>Each saved business is a card with its name, state and GSTIN, and its address. The one in use has a blue border and an <b>Active</b> badge.</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('+ Add another business')}</td><td>Saves the business now in Business details into the list first (so it is never lost), then empties Business details for the new business.</td></tr>
  <tr><td>${ui('Save to this list')} (called Save as another business before version 1.10.90)</td><td>Saves Business details as they are into the list, or updates that business's card if it is already there.</td></tr>
  <tr><td>${ui('Switch')}</td><td>Makes that business the active one. The current one is saved first. Every screen then shows the new business. The active card shows ${ui('Current')} instead.</td></tr>
  <tr><td>${ui('Hide with PIN')}</td><td>Leaves the business out of the business list until its own PIN is typed (see below). ${ui('Stop hiding')} puts it back, after its PIN.</td></tr>
  <tr><td>Bin</td><td>Removes the business from the list after asking. Its invoices stay.</td></tr>
</table></div>
<h3 id="hidden-company">Hiding a business behind a PIN</h3>
<p>For a business other people at the same PC should not see. Click ${ui('Hide with PIN')} on its card and type a 6 or 8 digit PIN twice (use one different from the app lock). The business then leaves the business list at the top of the sidebar, Your businesses and the <b>Billing from</b> choice on New Invoice.</p>
<ul>
  <li><b>To open it</b>: click the business name at the top of the sidebar, then ${ui('Open a hidden business...')}, and type its PIN. The list never shows the names of hidden businesses.</li>
  <li><b>It hides again</b> when you switch to another business, or when the app is opened again.</li>
  <li>Keep at least one business that is not hidden, so the app always has one to open.</li>
  <li>Five wrong PINs in a row make the next try wait 30 seconds.</li>
  <li><b>Forgot the PIN?</b> It cannot be read back. Restore a backup made before the business was hidden, or ask for help on GitHub.</li>
</ul>
<p>This hides a business from view. It does not encrypt it: its invoices stay in the books folder and in backups as before. To keep everyone out of the whole app, use the <a href="#lock">App lock</a>.</p>
<h3>Adding a second business</h3>
<ol class="steps">
  <li><strong>Save the first</strong>Make sure the first business's Business details are filled in and saved.</li>
  <li><strong>Start the new one</strong>In Your businesses, click ${ui('+ Add another business')}. The message says the first business is safe in Your businesses, and Business details opens empty.</li>
  <li><strong>Fill it in</strong>Type the new business's details, accounts, logo and so on.</li>
  <li><strong>Save it</strong>Click ${ui('Save business details')}, then ${ui('Save to this list')} in Your businesses. Both businesses are now in the list.</li>
</ol>
<p>You can also change business from the name at the top of the sidebar.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>No saved businesses yet</b>: fill in Business details and click ${ui('Save to this list')}.</li>
  <li><b>Two cards for the same business</b>: delete the older one with the bin. Invoices are not affected.</li>
  <li><b>The invoice numbers of two businesses run together</b>: give one <a href="#own-numbering">its own numbering</a>.</li>
</ul>
</section>

<section id="multiple-businesses">
<h3>More than one business: separate books</h3>
<p>Each business has its <b>own books</b>. Invoices, totals, purchases, expenses, receipts, recurring invoices, reports and GST returns all follow the business selected at the top of the sidebar. ${ui('+ Add another business')} there opens an empty Business details form for a new one (the same as ${ui('Add another business')} in Your businesses), and ${ui('Manage businesses…')} opens Your businesses.</p>
<p id="settings-per-business">Each business also keeps its <b>own settings</b> for these, and they change when you switch business: the <a href="#business-type">business type</a>, the <a href="#features">Features</a> switches, everything in <a href="print-settings.html">Print &amp; PDF</a>, what a <a href="#new-invoice">new invoice starts with</a>, and the <a href="#terms">terms</a> a new invoice starts with. A business you have not set up yet starts with the settings in use, and from then on keeps its own. The menu order, price level names, region and your terms templates are shared by all.</p>
<p id="own-clients-products"><b>Clients, products, suppliers and stock are each business's own</b> (since version 1.10.90). A sale in one business changes only that business's stock, and the stock report, product history and balance sheet count only its own. Close the books (Settings, Data &amp; Backups) and the edit history are per business too. A phone or staff login sees and changes only the business open on it.</p>
<p><b>On the first start of version 1.10.90</b> with two or more businesses, the app sorts out the books you already have, once:</p>
<ul>
  <li>A client, product or supplier used by more than one business gets a copy for each. Each copy's stock is worked out from that business's own bills and purchases, so the stocks add up to what you had. A business that only sold an item can start below zero for it, and the business that bought it has that much more.</li>
  <li>One nobody has used yet goes to the business with the most invoices.</li>
  <li>Old receipts go to the business of the invoice they settle, and saved templates to the business whose products they use.</li>
  <li>Every file it changes is first copied, as it was, to the <code>backups</code> folder, in a folder named <code>before-separate-…</code>. If the stock would not add up, it changes nothing.</li>
</ul>
<p>Records made before you had several businesses, which name no business, show under all of them until you <a href="purchases.html#unassigned">assign them</a>.</p>
</section>

<section id="terms">
<h2>Terms and conditions</h2>
<p>On the ${ui('Invoices')} tab. The terms you print at the bottom of invoices, such as payment due dates, interest on late payment and returns, kept as templates so you pick one instead of typing it each time. A new invoice starts with the template marked <b>New invoices start with this</b> (the first one until you choose); see <a href="invoices.html#terms-notes">Terms and notes on an invoice</a>.</p>
<p>A new install starts with one template, <b>Standard Terms</b>. Choosing your <a href="#business-type">business type</a> rewords it to the matching Quick Start terms while it is still unchanged.</p>
<h3>Ready-made terms</h3>
<p>Under <b>Ready-made terms: click one to add it to your list</b> (called Quick Start before version 1.10.90), one click adds a ready-made set of Indian terms: <b>Services (IT, Consulting, Freelance)</b>, <b>Goods &amp; Products (Retail, Wholesale)</b>, <b>Manufacturing &amp; Trading</b>, <b>Export / International</b>, <b>Freelancer (Simple)</b>, <b>Restaurant / Cafe</b> or <b>Service / Repair Shop</b>. It is saved straight away; clicking the same one again says <i>You already have this template</i>. Edit it afterwards to put in your own city, days and rates.</p>
<h3>Your own template</h3>
<ol class="steps">
  <li><strong>Start</strong>Click ${ui('+ Write your own')} (called New Template before version 1.10.90).</li>
  <li><strong>Name it</strong>Type a <b>Template Name</b>, such as <i>Standard Terms</i> or <i>Export Terms</i>. A name is required.</li>
  <li><strong>Write or paste the terms</strong>Into <b>Content (paste your terms here)</b>. One point per line reads best. The small toolbar makes words bold, adds lists and more. You can also save terms straight from an invoice: see <a href="invoices.html#terms-notes">Save your own terms</a>.</li>
  <li><strong>Save</strong>Click ${ui('Save template')} (or ${ui('Save all changes')}). ${ui('Cancel')} closes without saving.</li>
</ol>
<p><b>Which one new invoices start with:</b> click ${ui('Use for new invoices')} on a template. With more than one business, each can start with a different one: switch to the business first, then click it.</p>
<p>Each saved template is listed with its text. The pencil edits it; the bin deletes it after asking. Deleting or changing a template never changes invoices that already used it.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>The terms run onto a second page</b>: turn on <a href="print-settings.html#terms-page">Print T&amp;C on a separate page</a>, or shorten them.</li>
  <li><b>A different template loads on new invoices</b>: click ${ui('Use for new invoices')} on the one you want. On one invoice, pick another with <b>Load saved template</b>.</li>
</ul>
</section>

<section id="new-invoice">
<h2>New invoice starts with</h2>
<p>On the ${ui('Invoices')} tab, under Invoice number format. What a new invoice is filled in with, so you do not change the same things on every bill. Each choice is saved as soon as you pick it.</p>
<div class="table-wrap"><table>
  <tr><th>Choice</th><th>What a new invoice gets</th></tr>
  <tr><td>Document type</td><td><b>The last one used</b> (the default), or always one type, such as Tax Invoice or Bill of Supply. See <a href="invoices.html#invoice-types">Document type</a>.</td></tr>
  <tr><td>Due in</td><td>No due date, 7, 15 or 30 days after the invoice date, or another number of days. Until you choose, a freelancer's invoice is due in 15 days and others have none.</td></tr>
  <tr><td>GST % on a new line</td><td>The GST rate each new item line starts at: 18% unless you choose another rate from your list (including <a href="#tax-rates">your own tax rates</a>).</td></tr>
  <tr><td>"Received now" paid by</td><td>How a payment taken with the invoice is marked (<a href="invoices.html#received-now">Received now</a>): the last one used, or always Cash, UPI, Bank transfer, Cheque, Card or Other.</td></tr>
  <tr><td>Goods or services</td><td>The last one used (Services for a freelancer), or always <a href="invoices.html#goods-services">Goods, Services or Mixed</a>.</td></tr>
</table></div>
<p>Everything can still be changed on the invoice itself. Invoices already made keep their own: opening, editing or duplicating one never applies these choices.</p>
</section>

<section id="tax-rates">
<h2>Your own tax rates</h2>
<p>On the ${ui('Invoices')} tab (it was on Print &amp; PDF, as <i>Custom tax rate presets</i>, before version 1.10.88). The built-in GST rates are 0, 0.1, 0.25, 1.5, 3, 5, 18 and 40%, then 12% and 28% marked <b>(old)</b> at the end of the list. 12% went for goods on 22 September 2025 and 28% on 1 February 2026; they stay for older invoices (see <a href="gst-basics.html#which-rate">GST basics: what rate do I charge?</a>). Add your own, such as 7.5%: type the numbers separated by commas, such as <code>6, 7.5</code>, and click ${ui('Add')}. Each must be between 0 and 100. They appear in the rate list on every invoice and in <a href="#new-invoice">GST % on a new line</a>. The × next to a rate removes it. It saves as you change it.</p>
</section>

<section id="round-off">
<h2>Round off</h2>
<p>On the ${ui('Invoices')} tab (it was on Print &amp; PDF, under Totals, before version 1.10.88). <b>Round off invoice totals</b>: when on, new invoices round the grand total to the nearest rupee and print the difference as a <b>Round-off</b> line, such as −0.40. It is on for new installs and saves as soon as you click. You can still turn it off for one invoice in <a href="invoice-options.html#show-hide">Customise invoice</a>, under Totals. Changing it never alters invoices you have already saved.</p>
<p><b>Rounding</b> (under the tick box, from version 1.10.90): <b>Nearest rupee</b> (100.21 becomes 100, 100.50 becomes 101), <b>Always up</b> (100.21 becomes 101) or <b>Always down</b> (100.79 becomes 100). New invoices start with it; one invoice can round another way, or take an amount you type, in <a href="invoice-options.html#show-totals">Customise invoice, Totals</a>.</p>
</section>

<section id="your-fields">
<h2>Your fields</h2>
<p>From version 1.10.90. Every business notes something different: a pharmacy the client's FSSAI no., a transporter the vehicle no., an optician the eye readings, a garment shop the size and colour. Instead of a box for every kind of business, you make the boxes you need on the ${ui('Your fields')} tab. Until you make one, every form looks as before.</p>
<h3>Where a field can go</h3>
<div class="table-wrap"><table>
  <tr><th>Place</th><th>Where you fill it in</th><th>Where it shows</th></tr>
  <tr><td><b>Clients</b></td><td>The <a href="clients.html#client-form">client form</a></td><td>Printed under <b>Bill to</b> on their invoices, small, such as <i>FSSAI no.: 12345678901234</i></td></tr>
  <tr><td><b>Suppliers</b></td><td>The supplier form (Purchases, Suppliers)</td><td>The Suppliers list, if you choose</td></tr>
  <tr><td><b>Products</b></td><td>The <a href="products.html#add-product">product form</a></td><td>The Products list, its search, export and import</td></tr>
  <tr><td><b>Invoice details</b></td><td>New Invoice, <b>More invoice details</b>, once per invoice</td><td>Printed with the order details, in every design and on the thermal receipt</td></tr>
  <tr><td><b>Invoice lines</b></td><td>Each item line of an invoice</td><td>Printed under the item name (see <a href="invoices.html#line-fields">Fields on invoice lines</a>)</td></tr>
  <tr><td><b>Purchase bills</b></td><td>The purchase bill form, once per bill</td><td>Kept on the bill only; not printed</td></tr>
</table></div>
<h3>The tab at a glance</h3>
<p>A line at the top says what Your fields are. Below it come the <b>Ready-made sets</b>, then <b>Your list</b>: your fields grouped by place (Clients, Products, Invoice details and so on). A place with no fields is not shown. Until you have a field, the list says <i>No fields yet. Start with a ready-made set above, or add your own.</i></p>
<h3 id="field-sets">Ready-made sets</h3>
<p>Sets of fields for 25 kinds of business, many of them asked for by users, ready to add. Each card shows the set's name, who it is for, and its fields as small tags grouped by place; a tag in green is already in your list. Up to six sets for your <a href="#business-type">business type</a> come first, under <b>For your business</b>, the most used first (for Services: repair, transport, clinic, school, hotel, construction); the others are under <b>More sets</b>, the rest for your type at the top, with a box to find one by name or field (for example <i>clinic</i> or <i>HUID</i>). With no business type, or <b>Everything</b>, all sets are in one list.</p>
<p>The sets leave out what the app already has: MRP, batch and expiry, Vehicle No, e-way bill, transport and L.R. no., drug licence no., IEC, shipping bill, serial no. / IMEI, agent, ship to, size billing, free quantity, Buyer's Order No, Service period and the product's brand.</p>
<div class="table-wrap"><table>
  <tr><th>Set</th><th>For</th><th>Fields</th></tr>
  <tr><td><b>Pharma / medical</b></td><td>Medicine wholesale and chemists</td><td>FSSAI no., client code and narcotics licence no. on clients; FSSAI no. and CIN on suppliers; manufacturer, marketed by, composition, PTR and PTS on products; pack on lines; no. of cases, weight and billed by on invoices</td></tr>
  <tr><td><b>Optician</b></td><td>Spectacles and lenses with the prescription</td><td>Patient name, age, doctor, R and L SPH, CYL and AXIS, ADD, PD and delivery date on invoices; lens type on lines</td></tr>
  <tr><td><b>Mobile / electronics</b></td><td>Phones, laptops, appliances with warranty</td><td>Model on products; colour, storage, warranty (months) and seal on lines</td></tr>
  <tr><td><b>Garments / footwear</b></td><td>Size and colour on each line</td><td>Size and colour on lines; style no. and fabric on products</td></tr>
  <tr><td><b>Repair / service</b></td><td>A job card from device received to billed</td><td>Device / model, serial no., charger and accessories received, problem reported, technician, job status and delivery date on invoices</td></tr>
  <tr><td><b>E-commerce seller</b></td><td>Marketplace orders and couriers</td><td>Marketplace, order ID, AWB / tracking no. and courier on invoices</td></tr>
  <tr><td><b>Clearing agent (CHA)</b></td><td>Customs clearing and forwarding</td><td>Extended name, exporter type, IEC no. and constitution on clients; job no., B/E or S/B no., container no. and BL / AWB no. on invoices</td></tr>
  <tr><td><b>Transport / logistics</b></td><td>Trips, drivers and routes</td><td>Driver name, driver phone, from and to on invoices</td></tr>
  <tr><td><b>Hotel / guest house</b></td><td>Rooms and stay dates</td><td>Room no., check-in, check-out and guests on invoices</td></tr>
  <tr><td><b>Construction / contractor</b></td><td>Sites and running bills</td><td>Site / project, work order no. and running bill no. on invoices; site address on clients</td></tr>
  <tr><td><b>Jewellery</b></td><td>Gold and silver with purity, HUID and weights</td><td>Purity, HUID, gross, net and stone weight and making charges on lines (a note: it never changes the amount)</td></tr>
  <tr><td><b>Restaurant / cafe</b></td><td>Tables, waiters and order type</td><td>Table no., waiter, covers and order type (dine-in, takeaway, delivery) on invoices</td></tr>
  <tr><td><b>Freelancer / consultant</b></td><td>Projects, milestones and hours</td><td>Project and milestone on invoices; hours on lines; contact person on clients</td></tr>
  <tr><td><b>Clinic / doctor</b></td><td>Patients, OPD and the next visit</td><td>Patient name, age, gender, doctor, OPD no. and next visit on invoices</td></tr>
  <tr><td><b>School / tuition / coaching</b></td><td>Students, classes and fee months</td><td>Student name, class, roll no. and fee month on invoices; parent phone on clients</td></tr>
  <tr><td><b>Automobile workshop / dealer</b></td><td>Vehicles in for service or sold</td><td>Make and model, chassis no., engine no., KM reading and next service on invoices (the registration no. goes in the Vehicle No box the app already has)</td></tr>
  <tr><td><b>Hardware / building material</b></td><td>Grades and sizes of steel, pipes, tiles</td><td>Grade on products; size on lines (the brand is on every product already)</td></tr>
  <tr><td><b>Furniture</b></td><td>Material, finish and dimensions</td><td>Material on products; finish and dimensions on lines</td></tr>
  <tr><td><b>Printing / flex / signage</b></td><td>Print jobs from proof to delivery</td><td>Job name and proof approved on invoices; material and finish on lines</td></tr>
  <tr><td><b>Event / caterer</b></td><td>Event date, venue and guests</td><td>Event date, venue, guests and event type on invoices</td></tr>
  <tr><td><b>Travel agency</b></td><td>Tickets and tours</td><td>Passenger name, PNR, travel date, from and to on lines</td></tr>
  <tr><td><b>Gym / fitness</b></td><td>Members and plans</td><td>Member ID on clients; plan and valid till on invoices</td></tr>
  <tr><td><b>Salon / spa</b></td><td>Stylists and memberships</td><td>Stylist on lines; membership no. on clients</td></tr>
  <tr><td><b>Rental</b></td><td>Things given on rent and taken back</td><td>Deposit, item condition and ID proof on invoices (the rental dates go in Service period from / to, which the app already has)</td></tr>
  <tr><td><b>Agriculture / fertiliser</b></td><td>Farmers, crops and villages</td><td>Farmer ID / Kisan card and village on clients; crop on invoices</td></tr>
  <tr><td><b>Petrol pump</b></td><td>Vehicle, indent slip and nozzle on each fuel bill</td><td>Vehicle no. and indent / slip no. printed on invoices; driver, odometer, nozzle and shift kept but not printed; the vehicles of a fleet customer on the client</td></tr>
</table></div>
<ol class="steps">
  <li><strong>Open a set</strong>Click its card or ${ui('Preview and add')}. A window shows the set on a sample invoice for DiceCodes, with made-up values.</li>
  <li><strong>See where each field goes</strong><b>On the invoice</b>: the client's fields printed under <b>Bill to</b>, the invoice fields with the order details, the line fields under each item name, and a short <i>Not printed</i> note for the fields kept on the forms only. <b>On the forms</b>, below: how the boxes look on the client, supplier, product, purchase bill and invoice forms.</li>
  <li><strong>Pick only what you need</strong>Every field has a tick box, all ticked to start. Untick the ones you do not want; the sample invoice changes as you tick. A field already in your list shows <b>Added</b>.</li>
  <li><strong>Add</strong>Click ${ui('Add 8 fields')} (the number follows your ticks). A message confirms it, and the fields appear in Your list, ready on the forms. Change or delete any of them afterwards. Adding a set again never adds a field twice.</li>
</ol>
<h3>Making a field</h3>
<ol class="steps">
  <li><strong>Open the tab</strong>${ui('Settings')}, then the ${ui('Your fields')} tab.</li>
  <li><strong>Add</strong>Click ${ui('Add a field')} above your list, or ${ui('Add here')} beside a place.</li>
  <li><strong>Name, where and type</strong>Type the <b>Name</b> (as it prints, up to 40 letters), pick <b>Where</b> it goes and the <b>Type</b>: Text, Long text, Number, Date, Pick from a list or Yes / No. For <b>Pick from a list</b>, type each choice and press <kbd>Enter</kbd>; each becomes a tag, and its × removes it.</li>
  <li><strong>More options</strong>Open <b>More options</b> for the rest (below), then ${ui('Save')}. It is on the forms straight away.</li>
</ol>
<p><b>The live preview.</b> Beside the form (below it on a small screen) you see the field as you make it. <b>On the form</b> shows its box with a sample value; type in it to try it, nothing is saved. <b>On the invoice</b> shows exactly where it prints, marked in yellow: under <b>Bill to</b> for a client field, with the order details for an invoice field, under the item name for a line field. A field that does not print says <i>Not printed</i>; supplier, product and purchase bill fields say <i>Shows on the form only</i>.</p>
<ul>
  <li><b>Print on invoices</b> (clients, invoice details, invoice lines): printed when filled in. Untick it for a note only you see, such as the accessories received with a repair.</li>
  <li><b>Required</b>: the form is not saved until it is filled in. The message names the field, such as <i>Fill in Vehicle no.</i></li>
  <li><b>Show in the list</b> (clients, suppliers, products): its value shows in the list (a column for suppliers and products, on the card for clients).</li>
  <li><b>From the product</b> (invoice lines only): products get the box too, and picking the product fills the line.</li>
  <li><b>Only on these invoice types</b> (invoice details and lines): for example only on Delivery Challans. None ticked: every type.</li>
  <li><b>Only for these businesses</b> (with more than one business): the field shows only while that business is open. None ticked: all of them.</li>
</ul>
<h3>Your list</h3>
<p>Each field is one row: its name, its type and small tags for what it does (<b>Prints</b>, <b>Required</b>, <b>In list</b>, <b>From product</b>). The arrows move it up or down; that is the order on the form and on paper. The pencil opens it to rename or change it; the bin deletes it, after asking.</p>
<p><b>Preview all my fields</b>, above the list, shows every field you have on one sample invoice, and the boxes on each form, so you see the whole printed result at once.</p>
<h3>Good to know</h3>
<ul>
  <li>Your fields only record and print. They never change the GST, the totals or the stock.</li>
  <li>An invoice keeps what it printed when it was saved: renaming or deleting a field later never changes an invoice already saved. The client's fields are taken from the saved client when a new invoice is saved.</li>
  <li><b>Deleting a field</b>: what was filled in stays in your records but no longer shows on the forms; invoices already saved still print it.</li>
  <li>The searches find your values: the Clients and Products search boxes, and the Invoices search (the invoice details and the client's printed fields).</li>
  <li>The client and product <b>Import CSV</b> sample files get a column for each of your fields, and the import reads them. The Products export has them too.</li>
  <li>The list is kept in your books, so it is in every backup, export and copy of the books, the one-company backup too. One list serves all your businesses, as clients and products do.</li>
  <li>Fields you typed on invoices before version 1.10.90 (<b>Your own fields</b> under More invoice details) are moved into the list as invoice details fields the first time the app opens. Old invoices print their own as before.</li>
  <li>Up to 60 fields in all.</li>
</ul>
</section>

<section id="print-settings">
<h2>Print &amp; PDF</h2>
<p>The ${ui('Print &amp; PDF')} tab sets the look of every printed invoice and PDF: designs, thermal receipts, watermarks, copies, colours, languages and formats. It has its own page with a section for each card: <a href="print-settings.html">Print and PDF settings</a>.</p>
</section>

<section id="features">
<h2>Features</h2>
<p>The ${ui('Features')} tab: what shows in the menu and on the screens, and in what order. Turn off what you never use to keep the app simple, or turn on extras such as Purchase orders or E-invoicing.</p>
<ol class="steps">
  <li><strong>Switch on or off</strong>Click the switch beside a feature. It works at once: a message says what happened and where to find it, for example <i>Counter is on: find it under Sales in the menu</i>. Each switch shows <b>On</b> or <b>Off</b> beside its name.</li>
  <li><strong>Nothing to save</strong>From version 1.10.90 switches and the menu order save at once. Only the <a href="#business-type">business type</a> and price level names wait for ${ui('Save all changes')}.</li>
</ol>
<p>Switched-off things disappear from the menu and the screens. <b>Nothing is deleted</b>: your data is kept, and switching it on again brings it all back. Each switch has a line saying what it does.</p>
<p id="features-groups">From version 1.10.90 the box at the top, <b>On now</b>, lists what is switched on. Below it, every switch is shown once, in groups by what it is for: <b>Billing</b>, <b>Stock</b>, <b>Money</b>, <b>Staff and work</b>, <b>GST and tax</b> and <b>Extras</b>, each with a line saying what the group covers. A switch that shows a screen in the menu says <i>In the menu</i>. The order of the menu is under ${ui('Order of the menu')} at the bottom.</p>
<figure><img src="assets/img/settings-features.png" alt="Settings, Features tab: tick boxes for the top of the menu, the bottom of the menu and the The bell and the gear menu (top right) (the bell and the gear menu), each with arrows to change the order." loading="lazy"><figcaption>The Features tab. Tick what you want in the menu, and use the arrows to change its order.</figcaption></figure>
<p>${ui('Reset to my business type')}, at the top right, sets every switch back to what your <a href="#business-type">business type</a> gives, at once, and says what it switched on and off. Before a business type is chosen, the button is ${ui('Reset to default')}.</p>
<p><b>Start with "Cash Sale"</b> (off to start) makes every new invoice start with the customer <b>Cash Sale</b>, for walk-in counter sales; type or pick a name to bill someone else. It is not added to your Clients.</p>
<p>When <b>Cost centres</b> is on, a <b>Cost centres</b> card appears under Features on this tab, to add your branches, sites or projects: see <a href="reports.html#cost-centres">Cost centres</a>.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>I switched it on but it is not in the menu</b>: it may have been taken out of the menu in ${ui('Customise menu')} (the message says so). Put it back there, or find it with Ctrl+K.</li>
  <li><b>Recurring invoices still arrive after I hid Recurring</b>: hiding a screen does not stop recurring invoices being made, and the switch says so. Pause them on the Recurring screen.</li>
  <li><b>A switch is missing</b>: India-only switches (TDS / TCS, E-way bill, E-invoicing, UPI QR code, GSTR-2B matching) are not listed when <a href="#region">Region</a> is International.</li>
</ul>
</section>

<section id="features-menu">
<h3>Menu: show, hide and reorder</h3>
<p>Click ${ui('Order of the menu')} at the bottom of the Features card to open it. The <b>Menu</b> part lists every item of the sidebar in two boxes, <b>Top of the menu</b> (in its groups: Sales, Stock &amp; buying, Money &amp; reports) and <b>Bottom of the menu</b>, in the order they appear, and a third box, <b>The bell and the gear menu (top right)</b>: <b>Notifications</b> is the 🔔 bell, and <b>User guide</b> (User guide and Keyboard shortcuts), <b>Pair a phone</b>, <b>Offline mode</b> and <b>Dark mode</b> are rows in the <a href="shortcuts.html#gear-menu">gear menu</a>. The gear itself, with <b>All settings</b> and Accessibility, is always there.</p>
<ul>
  <li>The tick box shows or hides the item.</li>
  <li>The ${ui('▲')} and ${ui('▼')} arrows on the left move the item up or down. In the top box an item at the top or bottom of a group moves on into the next group, and the arrows beside a group's name move the whole group. ${ui('Reset menu')}, shown once you have moved something, puts back the usual groups and order.</li>
  <li>${ui('Customise menu…')} opens the same window as the pencil at the top of the sidebar: open or close the groups, and take items out of the menu without switching the feature off. An item taken out says <b>Not in the menu</b> here. See <a href="shortcuts.html#sidebar">Customise menu</a>. Both always show the same order.</li>
  <li><b>Dashboard</b>, <b>New invoice</b>, <b>Clients</b>, <b>Settings</b>, and <b>Support &amp; About</b> say <b>(always shown)</b> and have no tick box. You can still move them.</li>
</ul>
<p>Quick search (<kbd>Ctrl</kbd> + <kbd>K</kbd>) leaves out anything unticked here, but still finds a screen only taken out of the menu. Save the ticks and arrows with ${ui('Save all changes')}; Customise menu saves straight away.</p>
</section>

<section id="features-inside-screens">
<h3>Features inside screens</h3>
<p>Switches for parts of a screen. On the tab they are in the groups above (for example E-way bill under GST and tax); here they are listed by the screen they appear on:</p>
<div class="table-wrap"><table>
  <tr><th>Screen</th><th>Switch</th><th>What it shows</th></tr>
  <tr><td rowspan="7">Invoice screen</td><td>TDS / TCS</td><td>Tax deducted or collected at source on an invoice. See <a href="invoices.html#tds-tcs">TDS and TCS</a>.</td></tr>
  <tr><td>E-way bill</td><td>The button to download the e-way bill file for goods you send.</td></tr>
  <tr><td>E-invoicing (IRN)</td><td>Only if your yearly turnover is above ₹5 crore. <b>Off</b> to start. See <a href="gst-returns.html#e-invoice">E-invoicing</a>.</td></tr>
  <tr><td>Sales orders</td><td>The Sales Order document and a ${ui('Sales orders')} tab on the Dashboard: send an order in parts with delivery challans, then invoice it. <b>Off</b> to start (on for Wholesale, Manufacturing and Everything). See <a href="invoices.html#sales-orders">Sales orders</a>.</td></tr>
  <tr><td>Online orders: returns and RTO</td><td>For Amazon, Flipkart, Meesho and courier orders: the scan card's ${ui('RTO / return')} window (RTO or customer return, quantity and condition of each item), claims for damaged or lost items, and a ${ui('Returns')} tab on the Dashboard with the loss. <b>Off</b> to start (on for Everything). See <a href="dashboard.html#returns-and-rto">Online orders: returns and RTO</a>.</td></tr>
  <tr><td>UPI QR code</td><td>The scan-to-pay QR code on invoices.</td></tr>
  <tr><td>Agents and commission</td><td>An agent (name, phone, commission %) on clients and invoices, printed when set, and Reports, By agent. <b>Off</b> to start. See <a href="clients.html#agents">Agents and commission</a>.</td></tr>
  <tr><td>Price levels</td><td>Up to 3 price lists, such as Retail, Wholesale and Dealer. <b>Off</b> to start. See <a href="#price-levels">Price levels</a>.</td></tr>
  <tr><td rowspan="2">Purchases screen</td><td>Purchase orders</td><td>Orders to suppliers, turned into bills when goods arrive. <b>Off</b> to start. See <a href="purchases.html#purchase-orders">Purchase orders</a>.</td></tr>
  <tr><td>GSTR-2B matching</td><td>Matching your purchase bills with GSTR-2B, a tab on GST returns.</td></tr>
  <tr><td>Products screen</td><td>Manufacturing (bill of materials)</td><td>What goes into a product, and ${ui('Make')} to move the stock. <b>Off</b> to start. See <a href="products.html#manufacturing">Manufacturing</a>.</td></tr>
  <tr><td>Reports screen</td><td>Cost centres</td><td>Tag bills, purchases and expenses with a branch, site or project, and see profit for each. <b>Off</b> to start.</td></tr>
  <tr><td>Integrations</td><td>Google Drive</td><td>Saving invoice PDFs and backups to your Google Drive.</td></tr>
</table></div>
</section>

<section id="price-levels">
<h3>Price levels</h3>
<p>For a business that sells the same product at different prices to different customers: shop customers, wholesalers, dealers.</p>
<ol class="steps">
  <li><strong>Turn it on</strong>Tick <b>Price levels</b> under <b>Billing</b>. Three boxes appear under it with the level names: <b>Retail</b>, <b>Wholesale</b> and <b>Dealer</b>. Change them to your own names, or empty one to use only two levels. Click ${ui('Save all changes')}.</li>
  <li><strong>Prices</strong>On the <a href="products.html#add-product">product form</a>, <b>Price for each level (optional)</b> has a box per level, besides the <b>Selling Price</b>. Leave a box empty where that level pays the selling price.</li>
  <li><strong>Clients</strong>On the <a href="clients.html#client-form">client form</a>, pick their <b>Price level</b>. <b>Selling price (no level)</b> is the default.</li>
  <li><strong>Invoices</strong>On New Invoice, pick the client, then the products: each product comes in at the client's level price, or at its selling price when it has none for that level. You can still change the rate on the line.</li>
</ol>
<p>The Products <a href="products.html#import">CSV import</a> reads a <code>&lt;level name&gt; price</code> column for each level (such as <code>Wholesale price</code>), and the Products export writes them, so the file goes out and comes back the same. A name that would read as another column is refused when you save, such as Selling, Sale, Purchase, MRP, Rate or Level 2, and so are two levels with the same name. With <b>Tax inclusive</b> = Y in the file, the level prices lose the GST like the selling price. A <code>... price</code> column that is not one of your levels (for example after renaming one) is named as an error on each row that fills it; <code>Level 1 price</code> to <code>Level 3 price</code> always work. Renaming a level keeps every price and client on it. Turning the feature off hides the boxes and invoices use the selling price again; the level prices stay saved for when you turn it back on.</p>
</section>

<section id="stock">
<h2>Low-stock alerts</h2>
<p>On the ${ui('Features')} tab. Warns you when a product is running out, so you reorder in time. It powers the 🔔 bell at the top right and the low-stock list on the Dashboard, and the Products screen colours a product amber when it is at or below the number you set.</p>
<ol class="steps">
  <li><strong>Turn it on or off</strong><b>Show low-stock alerts</b> is ticked to start.</li>
  <li><strong>Pick the threshold</strong>Click a chip: <b>0</b> (only when fully out), <b>3</b> (very tight), <b>5</b> (recommended) or <b>10</b> (loose), or type any number from 0 in the box. The line above says <i>Alert when stock ≤ 5</i>.</li>
  <li><strong>Save</strong>Click ${ui('Save')} on the card, or ${ui('Save all changes')}. The message <i>Low-stock alert settings saved</i> appears.</li>
</ol>
<p>It is one threshold for every product. With alerts off, stock is still counted; you are just not warned.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>No alerts at all</b>: check the box is ticked and saved, and that your products have a stock quantity.</li>
  <li><b>Too many alerts</b>: pick a lower threshold, such as 3 or 0.</li>
</ul>
</section>

<section id="reminders">
<h2>Reminders</h2>
<p>On the ${ui('Features')} tab, under Low-stock alerts. One tick box for each kind of reminder in the 🔔 <a href="shortcuts.html#notifications">bell</a>, in groups: <b>Sales</b> (overdue invoices, invoices due soon, recurring invoices not made, made today, coming up and ending, quotations waiting, challans and sales orders not invoiced), <b>Money</b> (clients over their credit limit, bank lines to match, return claims waiting), <b>Stock</b> (low stock, batches expiring and expired), <b>Backups</b> (the backup copy reminder) and <b>Tax dates</b> (GST return dates, TDS / TCS deposit, the quarterly TDS return, advance tax dates and the new financial year).</p>
<p>Untick one and it no longer shows in the bell, nor as a <a href="shortcuts.html#menu-dots">red dot</a> in the menu. Tick it again and it comes back at the next check. Point at a row to read what it does. It saves as you click, on this computer (it comes back after a browser clears its data, like your other settings).</p>
<p>Every kind starts ticked, except three tax ones: <b>TDS / TCS deposit</b> and <b>Quarterly TDS return</b> start ticked only while TDS / TCS is on in <a href="#features">Features</a>, and <b>Advance tax dates</b> only while the Income tax screen is on. Even when ticked, a TDS reminder shows only when you actually deducted TDS (or collected TCS) in that month or quarter.</p>
<p>To hide all the red dots but keep the bell, untick <b>Red dots in the menu</b> in <a href="#appearance">Appearance</a> instead.</p>
</section>

<section id="region">
<h2>Region</h2>
<p>In <a href="#company-details">Business details</a> on the ${ui('Business')} tab, next to Country (its own card on Print &amp; PDF before version 1.10.88). Choose whether you bill only in India, only abroad, or both. It changes the country lists and which features you see. Your data is not touched, and you can change it any time.</p>
<div class="table-wrap"><table>
  <tr><th>Choice</th><th>What you get</th></tr>
  <tr><td>🇮🇳 India only</td><td>GST, rupees first, GSTR-1 and 3B, e-way bill, UPI QR code.</td></tr>
  <tr><td>🌍 International</td><td>VAT and other tax names, several currencies, no India-only features or switches.</td></tr>
  <tr><td>🌐 Both / Auto</td><td>All countries, chosen on each invoice. The default.</td></tr>
</table></div>
<p>Pick one in the list: it saves straight away, with the message <i>Region preference: …</i>. No Save button is needed, even though the rest of Business details waits for ${ui('Save business details')}.</p>
<p>Region, Print &amp; PDF and your other display choices are also kept in the app's data folder, so they come back even if the browser clears its saved data.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>My country is missing from Business details</b>: choose 🌐 Both / Auto.</li>
  <li><b>GST features disappeared</b>: Region is International. Choose 🇮🇳 India only or 🌐 Both / Auto.</li>
</ul>
</section>

<section id="lock">
<h2>App lock (PIN)</h2>
<p>On the ${ui('Privacy &amp; Security')} tab. For a computer other people also use: the app asks for a 6 or 8 digit PIN each time it opens. It is off to start. The card says whether it is on.</p>
<h3>Turning it on</h3>
<ol class="steps">
  <li><strong>Start</strong>Click ${ui('Turn on PIN lock')}.</li>
  <li><strong>Choose the length</strong>Under <b>Digits</b>, pick 6 or 8.</li>
  <li><strong>Type the PIN twice</strong>In <b>New PIN</b> and <b>New PIN again</b>. Only digits are accepted.</li>
  <li><strong>Save</strong>Click ${ui('Save PIN')}. The message <i>PIN saved. It is asked each time the app opens.</i> appears. This browser tab stays unlocked; other tabs and the next start ask for it.</li>
</ol>
<h3>When it is on</h3>
<ul>
  <li>${ui('Lock now')} locks the app straight away, when you step away. So do ${ui('Lock')} on the Dashboard and <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>L</kbd> anywhere. Anything you were typing is still there after you unlock.</li>
  <li>${ui('Change PIN')} and ${ui('Turn off')} ask for the <b>Current PIN</b> first. ${ui('Cancel')} closes the form.</li>
  <li>After five wrong tries in a row, wait 30 seconds before the next.</li>
</ul>
<p>It locks the screen only; it does not encrypt your files. Keep your backups safe as before. Backup files never contain the PIN, and restoring a backup keeps the PIN you have now.</p>
<p>The PIN is also what a phone or tablet must type to pair with the app (<a href="phone.html">Use on phone or tablet</a>). Turning the PIN off turns phone access off too.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>"The two PINs do not match"</b> or <b>"The PIN must be 6 digits"</b>: type the same PIN, of the length you chose, in both boxes.</li>
  <li><b>"Current PIN is wrong"</b>: check Caps Lock is not the problem (PINs are digits only) and try again; after five tries, wait 30 seconds.</li>
  <li><b>Forgot the PIN?</b> Open the Free-GST-Billing folder (where you start the app), make a new empty file there named <code>RESET-PIN</code>, and reload the app. The PIN is removed and the file deleted. Your invoices are not touched.</li>
</ul>
</section>

<section id="staff-logins">
<h2>Staff logins</h2>
<p>On the ${ui('Privacy &amp; Security')} tab, under App lock. For a shop where staff use the app too: each staff member gets their own PIN, and you tick what they may do. You keep everything with your own PIN. It is off to start, and it needs your PIN first: until the app lock is on, the card shows ${ui('Set your PIN')}.</p>
<h3>Adding a staff member</h3>
<ol class="steps">
  <li><strong>Start</strong>Click ${ui('Add staff')}.</li>
  <li><strong>Name and PIN</strong>Type their <b>Name</b>, pick 6 or 8 <b>Digits</b>, and type their PIN in <b>Their PIN</b> and <b>Their PIN again</b>. Each person needs a different PIN.</li>
  <li><strong>Tick what they may do</strong>Under <b>What they may do</b>, ${ui('Billing only')} ticks Make invoices; ${ui('View only')} ticks Reports and Clients' balances. Change the ticks as you like: the ticks are what count.</li>
  <li><strong>Save</strong>Type <b>Your own PIN</b> and click ${ui('Add staff')}.</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Tick</th><th>What it lets them do</th></tr>
  <tr><td>Make invoices, receipts and quotations</td><td>New invoices, quotations, receipts and payments, printing, sharing. Saved invoices open read-only unless they also have the next tick.</td></tr>
  <tr><td>Edit or cancel saved invoices</td><td>Change, cancel or bring back an invoice that is already saved.</td></tr>
  <tr><td>Delete anything</td><td>Delete, only in the parts their other ticks open.</td></tr>
  <tr><td>Purchases and expenses</td><td>Purchases, suppliers, expenses, cash book, staff salaries.</td></tr>
  <tr><td>Products and stock</td><td>Add and change products, prices and stock.</td></tr>
  <tr><td>Reports and GST returns</td><td>The Reports, GST filing and Income tax screens.</td></tr>
  <tr><td>Clients' balances and statements</td><td>The Clients screen: balances, statements, follow-ups, and a client's opening balance and credit limit. Without it, billing staff can still add a client and change their other details.</td></tr>
  <tr><td>Settings</td><td>Settings, except the PIN, staff logins, phone access and closing the books (those stay yours).</td></tr>
  <tr><td>Backups and restore</td><td>Backups, export, import and restore.</td></tr>
</table></div>
<h3>Day to day</h3>
<ul>
  <li>Staff type their own PIN on the lock screen and the app opens as them; the ${ui('Lock')} button shows their name. To switch person, lock the app and type the other PIN.</li>
  <li>Things their login can't do are hidden, or say <i>Your login can't do this.</i></li>
  <li>New invoices, receipts and purchases remember who made them: point at the client's name in the invoice list to see it.</li>
  <li>${ui('Edit')} changes a login (leave the new PIN empty to keep theirs); ${ui('Remove')} stops that PIN opening the app and unpairs their phones. Both ask for your PIN.</li>
</ul>
<p><b>What it does and does not stop.</b> On this PC it keeps staff to their work inside the app; it does not stop someone who opens the books folder directly. A phone or tablet paired with a staff PIN is limited by the app's server itself, so the limits on <b>changes</b> hold there too (<a href="phone.html#pair">Use on phone or tablet</a>). It can still <b>see</b> all the books: invoices, clients, reports. And a phone stays whoever last typed a PIN on it, until someone types another one.</p>
<p>Turning your PIN off (or the <code>RESET-PIN</code> file) turns staff logins off too; they come back when you set a PIN again. Staff PINs are stored the same safe way as yours and are never in backups.</p>
</section>

<section id="privacy-internet">
<h2>Privacy &amp; internet</h2>
<p>On the ${ui('Privacy &amp; Security')} tab, the <b>Privacy &amp; internet</b> card says, in one table, everything the app uses the internet for and when. Tick <b>Offline mode</b> and the app never goes online by itself: no update check, no supporters list, no automatic copy of each PDF to Google Drive. ${ui('Check for Updates')} and other things you click still work when you click them. It also tells you how to check this yourself in two minutes. The full answer is on <a href="security.html#offline-mode">Is it safe?</a>.</p>
</section>

<section id="backups">
<h2>Backups</h2>
<p>The first card on the ${ui('Data &amp; Backups')} tab. Since version 1.10.88 it is <b>one card with three rows</b> (it was three cards: Backup Management + Trash Bin, Backup files (ZIP) and Data Management). Each row is explained on the Backups page:</p>
<div class="table-wrap"><table>
  <tr><th>Row</th><th>What it does</th></tr>
  <tr><td><a href="backup.html#automatic-backups">Daily automatic backups</a></td><td>${ui('Backup now')}, the list of daily backups with ${ui('Restore')} and ${ui('Delete')}, and <a href="backup.html#backup-copy">a folder on another drive</a> for a second copy of each.</td></tr>
  <tr><td><a href="backup.html#backup-zip">Backup file (ZIP)</a></td><td>${ui('Create Backup')} and ${ui('Choose Backup ZIP')}: your whole data folder as one ZIP, and back.</td></tr>
  <tr><td><a href="backup.html#export-import">Choose what to export or import</a></td><td>Under ${ui('More ways to back up and restore')} (from version 1.10.90): ${ui('Export Backup…')} and ${ui('Import Backup…')}, a file with just the parts you tick.</td></tr>
  <tr><td><a href="backup.html#one-company">One company</a></td><td>Under ${ui('More ways to back up and restore')}, with more than one business: ${ui('Back up this company')} and ${ui('Restore one company…')}, a file for one company only.</td></tr>
</table></div>
<p>Click ${ui('More ways to back up and restore')} to open those two rows; the app remembers it is open. In the Backup file (ZIP) row, ${ui('Restore Backup')} is last, as it replaces your data.</p>
<p>Deleted invoices are in the <a href="backup.html#trash">Trash</a> tab of the invoice list; ${ui('Open the Trash on the Invoices screen')}, under the daily backups, takes you there.</p>
</section>

<section id="google-drive">
<h2>Google Drive backup</h2>
<p>On the ${ui('Data &amp; Backups')} tab. Keeps a copy of your invoice PDFs in your own Google Drive, so you can open them from your phone or another computer, and they survive if this computer is lost.</p>
<h3>Easiest Way — Google Drive for Desktop (Recommended)</h3>
<p>No setup in the app is needed.</p>
<ol class="steps">
  <li><strong>Install Google Drive</strong>Click ${ui('Download Google Drive for Desktop')} on the card (free, from Google) and install it.</li>
  <li><strong>Sign in</strong>With your Google account. A <b>Google Drive (G:)</b> drive appears on your computer.</li>
  <li><strong>Sync the PDFs</strong>Set your browser to save downloads in a folder in Google Drive, or set Google Drive to back up your Downloads folder.</li>
  <li><strong>Done</strong>Every PDF you download is now in your Drive too, at drive.google.com.</li>
</ol>
<div class="note warn"><strong>PDFs only, not your data folder</strong>
<p>Sync the folder your PDFs download to, never the app's data folder: two computers writing the same data files can damage them. For your data, use <a href="backup.html#backup-copy">a backup folder</a> or <a href="backup.html#export-backup">Export Backup</a>.</p></div>
<h3>Something wrong?</h3>
<ul>
  <li><b>PDFs do not appear in Drive</b>: check Google Drive for Desktop is running (its icon near the clock) and signed in, and that you moved the right folder.</li>
  <li><b>"Google Drive not configured" when exporting</b>: that tick box needs the Advanced setup below. The backup file still downloads to your computer.</li>
</ul>
</section>

<section id="google-drive-api">
<h3>For experts: upload straight to Google Drive</h3>
<p>For people comfortable with Google Cloud. Click <b>For experts: upload straight to Google Drive</b> (called Advanced: Direct API Upload before version 1.10.90) to open it. It lets the app upload each invoice PDF itself, and save a copy of an exported backup to Drive.</p>
<ol class="steps">
  <li><strong>Make a Client ID</strong>Click ${ui('Open Google Cloud Console')}, create a project, enable the Drive API, and create an OAuth Client ID of type <i>Web application</i>, with the app's address as an allowed origin. The card shows that address in grey; it is the one in your browser's address bar, such as <code>http://localhost:…</code>.</li>
  <li><strong>Paste it</strong>Into <b>Google client ID (OAuth)</b>. It ends in <code>.apps.googleusercontent.com</code>.</li>
  <li><strong>Name the folder</strong><b>Drive Folder Name</b> is <i>GST Billing Invoices</i> to start. Backups go to a folder of the same name ending in <i>- Backups</i>.</li>
  <li><strong>Save</strong>Click ${ui('Save all changes')}: these boxes are saved with Business details.</li>
  <li><strong>Connect</strong>Click ${ui('Connect Google Drive')} and allow access in the Google window. <b>Status</b> then says <b>Connected</b>; ${ui('Disconnect')} undoes it.</li>
</ol>
<p>After that, ${ui('Save &amp; Download')} on an invoice also uploads its PDF, and <b>Also save a copy to my Google Drive</b> works in <a href="backup.html#export-backup">Export Backup</a>. If it stops working, connect again.</p>
<p><b>"Enter your Google OAuth Client ID first"</b> means the Client ID box is empty.</p>
</section>

<section id="data">
<h2>Choose what to export or import</h2>
<p>In the <a href="#backups">Backups</a> card, under ${ui('More ways to back up and restore')} (the Data Management card before version 1.10.88). ${ui('Export Backup…')} saves your data to one file you keep anywhere; ${ui('Import Backup…')} brings a file back. Your data stays on your computer: nothing is sent to us. Step by step: <a href="backup.html#export-import">Export Backup and Import Backup</a>.</p>
</section>

<section id="appearance">
<h2>Appearance: App colour, Text size, Compact lists, Accessibility</h2>
<p>On the ${ui('Appearance')} tab. How the app's screens look on this computer. Each choice changes the screen at once and is remembered; there is nothing to save. Your invoices, PDFs and prints never change: their colour, font size and row height are in <a href="print-settings.html">Print and PDF</a>.</p>
<div class="table-wrap"><table>
  <tr><th>Setting</th><th>What it does</th></tr>
  <tr><td>${ui('App colour')}</td><td>The colour of the buttons, the open item in the menu, links, focus outlines and progress bars. Pick one of the eight colours (blue is the default), or the rainbow circle for a colour of your own. A very light or very dark colour is made a little darker or lighter by itself, so the white writing on buttons stays easy to read, in light and in dark mode.</td></tr>
  <tr><td>${ui('Text size')}</td><td>${ui('Smaller')}, ${ui('Normal')}, ${ui('Larger')} or ${ui('Largest')}. Everything on the screens grows or shrinks together: the menu, lists, forms, buttons and windows. The invoice preview keeps the size the invoice will print at.</td></tr>
  <tr><td>${ui('Compact lists')}</td><td>Shorter rows in the Invoices, Purchases, Expenses and Products lists (and the reports), and smaller client cards, so more fit on the screen without scrolling.</td></tr>
  <tr><td>${ui('Red dots in the menu')}</td><td>On to start. A red dot on a menu item when something there needs you: overdue invoices, low stock, a GST return due, a recurring invoice, an update, or a screen with something new. See <a href="shortcuts.html#menu-dots">Red dots in the menu</a>. Untick it to hide the dots; the 🔔 bell keeps working.</td></tr>
  <tr><td>${ui("Show what's new on each screen after an update")}</td><td>On to start. After an update, the first time you open a screen that changed, a small <a href="support.html#whats-new">New on this screen</a> window lists what is new there. Untick it to stop the window; the What's new slides still show once after each update.</td></tr>
  <tr><td>${ui('Dark mode')}</td><td>Light writing on a dark background. The same switch is in the <a href="shortcuts.html#gear-menu">gear menu</a> at the top right of every screen: switching one switches the other. See <a href="shortcuts.html#dark-mode">Dark mode</a>.</td></tr>
</table></div>
<p><b>Accessibility</b>: four tick switches. They are also in the <a href="shortcuts.html#gear-menu">gear menu</a> at the top right of every screen, and ticking one there or here changes both. Your invoices, PDFs and prints do not change.</p>
<div class="table-wrap"><table>
  <tr><th>Switch</th><th>What it does</th></tr>
  <tr><td>${ui('High contrast')}</td><td>Darker text and stronger borders, easier to read on a dim or bright screen.</td></tr>
  <tr><td>${ui('Bigger buttons and spacing')}</td><td>Larger buttons, boxes and list rows, easier to click or tap.</td></tr>
  <tr><td>${ui('Reduce motion')}</td><td>No sliding, fading or scrolling text.</td></tr>
  <tr><td>${ui('Always show keyboard focus')}</td><td>A thick outline on whatever the <kbd>Tab</kbd> key is on, and underlined links.</td></tr>
</table></div>
<p>${ui('Back to the default look')} (shown once something was changed) puts back blue, Normal and the usual row height.</p>
<p>These are kept for this browser, and a copy goes in the app's data folder, so they come back if the browser clears its data or you move to the Windows Setup's window. A phone or tablet starts with the computer's choices and can change its own.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>Text is too big and things wrap</b>: choose ${ui('Larger')} instead of ${ui('Largest')}, or use the browser's own zoom (<kbd>Ctrl</kbd> + <kbd>-</kbd>).</li>
  <li><b>The PDF has the old blue</b>: that is on purpose. Change the invoice colour in <a href="print-settings.html">Print and PDF</a>.</li>
</ul>
</section>

<section id="updates">
<h2>App &amp; updates</h2>
<p>The ${ui('App &amp; updates')} tab: this copy of the app, its updates, and the buttons to restart, stop or remove it. (They were on the Control Panel screen until version 1.10.86.)</p>
<p>At the top it says how this copy was installed (for example <i>Installed from the ZIP</i> or <i>Installed with the Windows Setup</i>), then <b>Computer</b>, <b>Version</b> and <b>Data folder size</b>. <b>Technical details (for support)</b>, closed at first, shows the Node.js version, the port the app runs on and its folders: copy them when someone helps you.</p>
<ol class="steps">
  <li><strong>Check</strong>Click ${ui('Check for Updates')}. It needs internet. Next to the button you see <i>Current: v… | Latest: v…</i>, and a green box says <b>New version v… is available!</b> when there is one.</li>
  <li><strong>Update</strong>Click ${ui('Update Now')}. There is one Update Now button here; the ${ui('Update to v…')} button in the sidebar opens the same update.</li>
  <li><strong>Wait</strong>A window in the middle of the app, <b>Updating Free GST Billing…</b>, shows each step (backing up, downloading, unpacking, putting the new version in place) with a progress bar. It takes about a minute; do not close the app. On Windows a black updater window may open behind the app: leave it, it closes by itself.</li>
  <li><strong>Done</strong>The page reloads by itself on the new version. If something went wrong, the window says what: click ${ui('Close')}. What the updater printed is in <a href="#result">the result panel</a> under the card.</li>
</ol>
<p>Every update first saves a backup of your data, <code>pre-update-<i>date</i>.zip</code> (Mac and Linux: <code>.tar.gz</code>), in <code>Documents\\FreeGSTBill Backups</code>. The newest 3 are kept; older ones are removed by the next update (your daily backups cover those days). The update also removes the app's own old files and leftovers it no longer uses, never your books, backups or PDFs. Your invoices, data and saved PDFs are never touched; on Mac and Linux, if an update fails half way, the old app files are put back. The .deb, AppImage, Docker and Mac app copies update by installing the new package: after a check the card says how, with a download link. For the other ways to update, see <a href="backup.html#update">Updating</a>.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>"Could not check for updates"</b>: check your internet connection and try again.</li>
  <li><b>"Update failed"</b>: the message gives the reason. See <a href="troubleshooting.html#update-failed">an update went wrong</a> (Linux or Mac: <a href="troubleshooting.html#linux-update-failed">the Linux update stopped</a>), or update from the launcher.</li>
  <li><b>Still the old version after updating</b>: see <a href="troubleshooting.html#update-not-showing">the old version is still there</a>.</li>
  <li><b>The button says Not available here</b>: <a href="#scripts-missing">scripts not found</a>.</li>
</ul>
</section>

<section id="update-from-file">
<h3>Update from a file (no internet on this PC)</h3>
<p>From version 1.10.90, a computer with no internet can be updated with a file copied from another computer. On the ${ui('App &amp; updates')} tab, under Update Now, is ${ui('Update from a file')}.</p>
<ol class="steps">
  <li><strong>Download</strong>On a computer with internet, open the <a href="https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest">GitHub Releases page</a> and download the file for your copy. Installed with the Windows Setup (the card says <i>Installed with the Windows Setup</i>): <code>Free-GST-Billing-Windows-Setup.exe</code>. Installed from the ZIP: <code>Free-GST-Billing.zip</code>.</li>
  <li><strong>Copy</strong>Copy the file to this computer, for example with a USB stick.</li>
  <li><strong>Pick</strong>Click ${ui('Update from a file')} and pick the file. The app checks it first: the right file for this copy, a version not older than yours, and a size that makes sense. It then asks <b>Update to version …?</b> and shows the file's SHA-256: it should match the <code>sha256:</code> GitHub shows next to that file on the Releases page.</li>
  <li><strong>Update</strong>Click ${ui('Update')}. A small window opens on the computer: <b>Install Free GST Billing version … from the file you picked?</b> Click ${ui('Yes')}. Then the same window as Update Now shows the steps, and the app opens again on the new version.</li>
</ol>
<p>The same version again (<b>Install version … again?</b>) repairs the app on Windows. Your books are not touched, and a ZIP copy backs them up first, as with Update Now.</p>
<p><b>Only use a file from the official GitHub Releases page.</b> Update Now checks the Setup it downloads against GitHub (its size and SHA-256 fingerprint); a file you pick cannot be checked that way, so the app asks you to confirm where it came from. The Yes window on the computer is there so that no other program can install a file without you; ${ui('No')}, or no answer within two minutes, cancels and changes nothing. A Linux computer with no screen cannot show it: update there by hand.</p>
<p>Not offered on the .deb, AppImage, Docker and Mac app copies: install their new package as usual. On a paired phone or tablet, do this on the computer.</p>
<h4>No internet and the app stays on "Starting..."</h4>
<p>A Setup copy of a version before 1.10.90, installed with no internet, could not download Microsoft's WebView2 Runtime and may never open. On a computer with internet, open <a href="https://developer.microsoft.com/microsoft-edge/webview2/">Microsoft's WebView2 page</a>, download the <b>Evergreen Standalone Installer</b> (x64), copy it over with the Setup, run it, then run the new <code>Free-GST-Billing-Windows-Setup.exe</code>. See <a href="troubleshooting.html#cannot-connect">the app does not open</a>.</p>
<h4>Something wrong?</h4>
<ul>
  <li><b>"This is a ZIP. This copy was installed with the Windows Setup"</b> (or the other way round): download the other file.</li>
  <li><b>"older than the version you have"</b>: download the latest file again.</li>
  <li><b>"too small"</b> or <b>"damaged"</b>: the copy did not finish. Copy the file again, or download it again.</li>
</ul>
</section>

<section id="app-buttons">
<h2>Restart, stop or remove the app</h2>
<p>The second card on the ${ui('App &amp; updates')} tab.</p>
<div class="table-wrap"><table>
  <tr><th>Card</th><th>Button</th><th>What it does</th></tr>
  <tr><td><a href="#restart">Restart the App</a></td><td>${ui('Restart')}</td><td>Restarts the app when something is not working, then reloads the page.</td></tr>
  <tr><td><a href="#stop">Stop Server</a></td><td>${ui('Stop Server')}</td><td>Stops the app. Open it again from its icon or launcher. Not in the Windows Setup's app: use Quit on its icon near the clock.</td></tr>
  <tr><td><a href="#remove">Remove the App</a></td><td>${ui('Remove…')}</td><td>Uninstalls the app. You tick whether your data, PDFs and backups are deleted too. Where it cannot remove itself, the button reads ${ui('How to remove it')} and opens the steps.</td></tr>
</table></div>
<p>These buttons, and the <a href="backup.html#backup-zip">backup ZIP</a> buttons, act on the computer the app runs on. On a paired phone or tablet the cards say to do it on the computer.</p>
</section>

<section id="restart">
<h3>Restart the App</h3>
<p><b>What it does.</b> Turns the app off and on again in a few seconds, then reloads the page by itself.</p>
<p><b>When to use it.</b> When something is not working: a page will not load, a button does nothing, or after an update or restore.</p>
<ol>
  <li>Save any bill you are typing. Then click ${ui('Restart')}. The button shows <b>Restarting...</b>.</li>
  <li>After a few seconds the page reloads with the app running again, on the same address.</li>
</ol>
<p><b>Is it safe?</b> Yes. Everything is saved as you work. A bill still being typed and not saved is not kept.</p>
<p><b>Something wrong?</b> If it says the app did not come back within 30 seconds, open it again from its Desktop icon or launcher. See <a href="troubleshooting.html#cannot-connect">Failed to fetch, App Not Running</a>.</p>
</section>

<section id="stop">
<h3>Stop Server</h3>
<p><b>What it does.</b> Turns the app off. The page stops answering until you open the app again.</p>
<p><b>In the app installed with the Windows Setup:</b> this card is not there. Right-click the app's icon near the clock and choose ${ui('Quit (stop the app)')}: it closes the window and stops the app.</p>
<p><b>When to use it.</b> After an update or restore, so the new version or data is loaded when you start it again. Also when the app seems stuck, or you want to shut it down cleanly.</p>
<ol>
  <li>Finish and save any bill you are typing. Then click ${ui('Stop Server')}.</li>
  <li><b>Windows:</b> it finds the app's process on your port and ends it. <b>Mac and Linux:</b> the app stops itself a moment after replying; the result panel says <b>Stopped. Open the app again from its icon or launcher.</b></li>
  <li>The browser page will then show errors such as "Failed to fetch". That is normal.</li>
  <li>Open the app again: double-click <b>Free GST Billing</b> on your Desktop (Mac: <b>Free GST Billing - MAC</b>; Linux: your start command).</li>
</ol>
<p><b>Is it safe?</b> Yes. Everything is saved as you work, so nothing already saved is lost. A bill still being typed and not saved is not kept. If the app runs as a service or in Docker, it may start again by itself.</p>
<p><b>Something wrong?</b> If it will not start again, see <a href="troubleshooting.html#cannot-connect">Failed to fetch, App Not Running</a> and <a href="troubleshooting.html#not-answered">the server has not answered</a>. Mac and Linux: <a href="troubleshooting.html#mac">Mac</a>, <a href="troubleshooting.html#linux">Linux and NAS</a>.</p>
</section>

<section id="remove">
<h3>Remove the App</h3>
<p><b>What it does.</b> Uninstalls Free GST Billing from this computer in one go: the app, its Desktop and Start-menu icons (Mac: the app in Applications; Linux: the menu entry) and the start-with-computer entry. You choose what else goes.</p>
<p><b>In the app installed with the Windows Setup:</b> the button is ${ui('Open Windows Apps')}. It opens Windows' <b>Settings → Apps → Installed apps</b>: find Free GST Billing, click the three dots, then <b>Uninstall</b>. It asks whether to delete your books too; the answer is No unless you choose Yes.</p>
<ol>
  <li>Click ${ui('Remove…')}. A list opens below the card. (On Windows the launcher window has the same: <b>More options</b> → ${ui('Remove the app...')}.)</li>
  <li>Tick what to delete as well. Nothing is ticked at first, so by default <b>only the program goes and your books stay</b>:
    <ul>
      <li><b>My invoices, clients, products and settings</b>: the data folder, with the daily backups inside it.</li>
      <li><b>Saved invoice PDFs</b>: the <code>Saved Invoices</code> and <code>Trash</code> folders.</li>
      <li><b>All backup files</b> in <code>Documents\\FreeGSTBill Backups</code>.</li>
    </ul>
    ${ui('Select everything')} ticks all three, for a computer you are giving away.</li>
  <li>Click ${ui('Remove the app')}. If your data is ticked, it asks once more. The app closes and the page says it is being removed. Close the window.</li>
</ol>
<p><b>Is it safe?</b> If you delete your data but keep the backups, a last copy, <code>before-removal-<i>date</i>.zip</code> (Mac and Linux: <code>.tar.gz</code>), is saved in <code>Documents\\FreeGSTBill Backups</code> first. If that copy cannot be made, your data is kept. Whatever you keep stays in the app folder; install the app into the same folder again and it is all there. Other files you put in the app folder yourself are not touched, and neither is a second backup folder you chose in Settings.</p>
<p><b>Something wrong?</b> If the button reads ${ui('How to remove it')}, the app is running from source code or an old ZIP and cannot remove itself; the button opens <a href="install.html#uninstall">Removing the app</a> with the other ways. On Windows, if a file is in use, a message names the folder to delete by hand after a restart.</p>
</section>

<section id="result">
<h3>The result panel</h3>
<p>After you click a button, a panel appears under the card with a green tick and <b>OK</b>, or a red mark and <b>Failed</b>, next to the action's name. A short pop-up message appears too.</p>
<ul>
  <li><b>Output</b>: what the script printed, such as where a backup file was saved.</li>
  <li><b>Errors</b>: shown only when something went wrong. Copy this text when you <a href="troubleshooting.html#report-problem">report a problem</a>.</li>
  <li>A red line of text: the reason in plain words, for example that the script is not in the app folder.</li>
</ul>
<p>The panel is cleared each time you click another button, so it only describes the last action.</p>
<p><b>Something wrong?</b> Check <a href="troubleshooting.html#scripts-not-found">"Not available here"</a>, <a href="troubleshooting.html#restore-failed">a backup or restore failed</a> and <a href="troubleshooting.html#update-failed">an update went wrong</a>.</p>
</section>

<section id="scripts-missing">
<h3>"Update and backup scripts not found"</h3>
<p>The buttons in App &amp; updates and in the Backup file (ZIP) row of the Backups card run scripts that come with the downloaded ZIP, in the <code>_system</code> folder. This message appears when they are missing, for example when the app was started from source code or copied without them. Install from the <a href="install.html#download">downloaded ZIP</a> to get them, or use <a href="backup.html#export-import">Export Backup</a> in Settings for your data.</p>
<p>Versions 1.10.44 to 1.10.71 showed this message, then called "Launcher scripts not detected", on every installed copy by mistake. Update to 1.10.72 or later using the launcher's <b>Update to the latest version</b>.</p>
<p>On Linux and macOS only Update and Backup have scripts, so Restore, Move and Stop show <b>Not available here</b>.</p>
</section>
`,
},

// =============================================================================
{
  slug: 'backup',
  title: 'Backups, updates and moving PC',
  nav: 'Backups and updates',
  lead: 'Your data is plain files on your own computer. Here is how it is backed up, how to keep a copy somewhere safe, update the app, and move to a new computer.',
  body: `
<section id="where-data-lives">
<h2>Where your data is</h2>
<p>With the ZIP, everything is in the <code>_system\\data</code> folder inside the app's folder. The installer hides <code>_system</code> to keep things tidy; in File Explorer, turn on <b>View, Show, Hidden items</b> to see it. With the Windows Setup, it is in the folder you chose during setup, normally <code>Documents\\Free GST Billing\\data</code>.</p>
<p>Since version 1.10.90, Settings, ${ui('Data &amp; Backups')} tab, has a card <b>Where your data is</b>, under the Backups card. Each line has an ${ui('Open folder')} button:</p>
<div class="table-wrap"><table>
  <tr><th>Line</th><th>What it shows</th></tr>
  <tr><td><b>Your books</b></td><td>The folder with your invoices, clients, products and settings, and how big it is.</td></tr>
  <tr><td><b>Daily backups</b></td><td>The folder with the <a href="#automatic-backups">daily backups</a> (<code>data\\backups</code>) and how many days are kept.</td></tr>
  <tr><td><b>Backup copy folder</b></td><td>The folder on another drive that gets a copy of every daily backup, if you set one (<a href="#backup-copy">Keeping a copy somewhere else</a>), and an error in red if the last copy failed.</td></tr>
  <tr><td><b>Saved Invoices</b></td><td>Only when you <a href="invoices.html#pdf-copies">keep a copy of every PDF</a>: the folder with the copies, by company, year and month, and how to download a month's PDFs as one ZIP. The daily backups leave it out.</td></tr>
  <tr><td><b>Each company's own backup folder</b></td><td>One line per business: its backup folder, the date of its last backup and any error. See <a href="#company-folder">A backup folder for each company</a>.</td></tr>
</table></div>
<p>A folder that Windows can empty by itself, such as the Temp folder or a ZIP opened without extracting it, has a red <b>Temporary folder</b> badge. If your books are in one, every screen shows a red banner with the steps to move them: see <a href="troubleshooting.html#temp-folder">Your books are in a temporary folder</a>.</p>
<p>Invoice PDFs you download go to your Downloads folder. To keep a copy of each in the app's <code>Saved Invoices</code> folder too, see <a href="invoices.html#pdf-copies">Keeping a copy of every PDF</a>. PDFs older versions kept there, one folder per client, stay there.</p>
</section>

<section id="automatic-backups">
<h2>The Backups card and the daily backups</h2>
<p>Every day the app copies all your data, invoices, clients, products, purchases, expenses, settings and the trash, into a dated backup. It keeps the last 14 days, and the last backup of each month for a year. The first backup of the day is made a few seconds after the app starts, and a computer left on overnight makes the next one soon after midnight. You do not have to do anything.</p>
<p>In Settings, on the ${ui('Data &amp; Backups')} tab, the <b>Backups</b> card has everything for backups in three rows (since version 1.10.88; before, they were three cards): <b>Daily automatic backups</b>, <a href="#backup-zip">Backup file (ZIP)</a> and <a href="#export-import">Choose what to export or import</a>. The first row:</p>
<div class="table-wrap"><table>
  <tr><th>Part of the row</th><th>What it does</th></tr>
  <tr><td>${ui('Backup now')}</td><td>Makes today's backup straight away, for example before a big change. The message says <i>Manual backup triggered</i>.</td></tr>
  <tr><td><b>Also keep a copy of every daily backup in this folder</b></td><td>A second copy on another drive. See <a href="#backup-copy">Keeping a copy somewhere else</a>.</td></tr>
  <tr><td><b>📅 Daily backups</b></td><td>The list of backups by year, then month, then day, newest first, with ${ui('Restore')} and a 🗑 delete button on each day. See <a href="#restore-daily-backup">Restoring a daily backup</a>.</td></tr>
  <tr><td>${ui('Open the Trash on the Invoices screen')}</td><td>Deleted invoices, kept for 30 days, are in the Trash tab of the invoice list: this button opens it. See <a href="#trash">Trash</a>.</td></tr>
</table></div>
<div class="note warn"><strong>These are on the same computer</strong>
<p>Daily backups protect you from mistakes, not from a broken hard disk or a lost laptop. Keep a copy somewhere else too.</p></div>
</section>

<section id="restore-daily-backup">
<h3>Restoring a daily backup</h3>
<p>From version 1.10.90 <b>📅 Daily backups</b> is grouped by year and month, each with how many backups it holds, for example <b>2026 (15)</b> and <b>December (15)</b>. The newest year and month are open; click another to open it (the app remembers until you close the browser tab). Each day shows its date the Indian way, such as <b>Tue 22 Dec</b>, the time it was made, and <i>also in your backup folder</i> when a second copy exists. The folders on disk keep their names (<code>data/backups/2026-12-22</code>). Use ${ui('Restore')} when something went badly wrong, for example many records deleted by mistake, and you want <b>all</b> your data back as it was on that day.</p>
<ol class="steps">
  <li><strong>Pick the day</strong>Find the last day your data was right and click ${ui('Restore')} on its row.</li>
  <li><strong>Confirm</strong>The app asks <b>Restore all data from the backup of …?</b> and explains that it replaces your current data. Click ${ui('Restore backup')}.</li>
  <li><strong>Reload</strong>When it says <i>Backup restored — please reload the page</i>, press <kbd>F5</kbd>.</li>
</ol>
<p>Before restoring, the app saves your data as it is now in <code>data/backups/pre-restore-…</code>, so you can go back if the restore looks wrong.</p>
<p>The 🗑 button (Delete) removes one backup after asking, to free space; the copy in your backup folder stays. A row marked <i>in your backup folder only</i> has no Delete button.</p>
<div class="note tip"><strong>Only one invoice is wrong?</strong>
<p>Restoring a day puts <b>everything</b> back to that day, including work done since. For one deleted invoice, use the <a href="#trash">Trash</a> instead.</p></div>
</section>

<section id="backup-zip">
<h2>Backup file (ZIP)</h2>
<p>On the ${ui('Data &amp; Backups')} tab of Settings, the second row of the Backups card, <b>Backup file (ZIP)</b>, saves your whole data folder as one ZIP file, to keep on a pen drive or carry to a new computer. (These buttons were on the Control Panel screen until version 1.10.86.)</p>
<div class="table-wrap"><table>
  <tr><th>Card</th><th>Button</th><th>What it does</th></tr>
  <tr><td><a href="#backup">Backup Data</a></td><td>${ui('Create Backup')}</td><td>Saves your data as a dated ZIP in <code>Documents\\FreeGSTBill Backups</code>.</td></tr>
  <tr><td><a href="#restore">Restore Backup</a></td><td>${ui('Choose Backup ZIP')}</td><td>Pick a backup ZIP to restore. What you have now is saved first, as a safety net.</td></tr>
  <tr><td><a href="#move">Move to Another PC</a></td><td>${ui('Export for Move')}</td><td>Saves your data and settings as one ZIP on your Desktop. See <a href="#move-pc">Moving to a new computer</a>.</td></tr>
  <tr><td>Open Data Folder</td><td>${ui('Open')}</td><td>Opens the folder with your bills, clients, products and settings.</td></tr>
  <tr><td>Open Backups Folder</td><td>${ui('Open')}</td><td>Opens the folder with your newest backup ZIP, normally <code>Documents\\FreeGSTBill Backups</code>.</td></tr>
</table></div>
<p>Three kinds of backup, three rows of the same card: ${ui('Backup now')} in the daily backups row above makes today's daily backup inside the app's data folder; ${ui('Create Backup')} here makes a ZIP outside it; <a href="#export-backup">Export Backup</a> saves a <code>.json</code> file with the parts you choose. After each button here a panel shows whether it worked: see <a href="settings.html#result">The result panel</a>.</p>
</section>

<section id="backup">
<h3>Backup Data</h3>
<p><b>What it does.</b> Saves all your bills, clients, products and settings as one dated ZIP file, <code>backup-<i>date_time</i>.zip</code>, in the <code>Documents\\FreeGSTBill Backups</code> folder (Mac and Linux: <code>Documents/FreeGSTBill Backups</code>).</p>
<p><b>When to use it.</b> Before a big change, at the end of the month, or any time you want a copy to keep on a pen drive. The app also makes its own daily backup; this is an extra one at a moment you choose.</p>
<ol>
  <li>Click ${ui('Create Backup')}. A bar shows how far it is and the folder it is saving to. You can go to another screen; the backup carries on.</li>
  <li>When it is done, the file's full name, its size and the folder are shown, with an ${ui('Open folder')} button.</li>
  <li>Copy that ZIP to a pen drive or cloud storage so it survives if this computer breaks. ${ui('Open Backups Folder')}, on the same card, opens the folder.</li>
</ol>
<p><b>Where is it?</b> Normally in <code>Documents\\FreeGSTBill Backups</code>. If Windows does not let the app write there (Windows Security, <b>Controlled folder access</b>), the ZIP goes into a <code>backups</code> folder next to your books, and the app says so.</p>
<p><b>What is in it?</b> Your bills, clients, products, purchases and settings. The 30 daily copies and the list of paired phones stay on this computer, and a restore leaves them as they are. On a new computer, pair your phone again.</p>
<p><b>Is it safe?</b> Yes. It only reads your data and writes a new file. Old backups are never replaced.</p>
<p><b>Something wrong?</b> If it says "No data folder found - nothing to back up", or fails with a disk or permission message, see <a href="troubleshooting.html#restore-failed">a backup or restore failed</a>, <a href="troubleshooting.html#disk-full">the disk is full</a> and <a href="troubleshooting.html#no-permission">the app is not allowed to write</a>. More ways to back up: <a href="backup.html">Backups and updates</a>.</p>
</section>

<section id="restore">
<h3>Restore Backup</h3>
<p><b>What it does.</b> Replaces the data in the app with the data from a backup ZIP you choose.</p>
<p><b>When to use it.</b> After moving to a new computer, or to go back to how things were on an earlier day. It works with ZIPs made by ${ui('Create Backup')} or ${ui('Export for Move')}.</p>
<ol>
  <li><b>Windows.</b> Click ${ui('Choose Backup ZIP')}. A file window opens in your <code>FreeGSTBill Backups</code> folder. Pick the ZIP and click <b>Open</b>. (Close the window to cancel; nothing changes.) The window opens in front of the app; if you cannot see it, look on the taskbar for <b>Select a Free GST Billing backup ZIP</b>.</li>
  <li>The app checks the ZIP first. If it is not a backup, or it holds another ZIP (Google Drive packs a <i>folder</i> download that way), it says so and nothing changes: unzip the download and choose the <code>backup-<i>date</i>.zip</code> that was inside.</li>
  <li>The app first saves what you have now as <code>pre-restore-<i>date</i>.zip</code> in the same folder. This is your way back if you chose the wrong file.</li>
  <li>It then replaces the data with the backup's contents and shows <b>[OK] Restore complete!</b> Press <b>Enter</b> to close the black window.</li>
  <li>Restart the app (<a href="settings.html#restart">Restart the App</a>) to see the restored data.</li>
</ol>
<p><b>Mac and Linux:</b> this button says <b>Not available here</b>. To bring data back there, use ${ui('Import Backup…')} in the Backups card (Settings, Data &amp; Backups) with a file saved by Export Backup (see <a href="backup.html#export-import">Export and import</a>).</p>
<p><b>Is it safe?</b> Your current data is replaced by the backup, so what you entered after that backup was made will not be there. That is why a <code>pre-restore</code> copy is saved first. Keep it until you are happy.</p>
<p><b>Something wrong?</b> See <a href="troubleshooting.html#restore-failed">a backup or restore failed</a>. If the old data still shows, restart the app; if it will not open, see <a href="troubleshooting.html#not-answered">the server has not answered</a>.</p>
</section>

<section id="move">
<h3>Move to Another PC</h3>
<p><b>From v1.10.86 there is no separate card:</b> use ${ui('Create Backup')} on the old computer and ${ui('Restore Backup')} on the new one; see <a href="backup.html#move-pc">Moving to a new computer</a>. The launcher (ZIP install on Windows) still has <b>More options → Move to another PC</b>, which does the following.</p>
<p><b>What it does.</b> Saves your data as one ZIP on your Desktop named <code>MOVE-FreeGSTBill-<i>date_time</i>.zip</code>, ready to carry to a new computer.</p>
<p><b>When to use it.</b> When you buy a new computer, or want the same books on a second one.</p>
<ol>
  <li><b>Windows:</b> in the launcher, ${ui('More options')} → ${ui('Move to another PC')}. A black window shows the progress and the size, then a folder window opens with the ZIP highlighted on your Desktop.</li>
  <li>Copy the ZIP to a pen drive, or send it to yourself by email or cloud storage.</li>
  <li>On the new PC, install the app (<a href="install.html">Install guide</a>), open Settings → Data &amp; Backups and use ${ui('Choose Backup ZIP')} (<a href="#restore">Restore Backup</a>) to pick this file.</li>
</ol>
<p><b>Mac and Linux:</b> follow <a href="backup.html#move-pc">Moving to a new computer</a>.</p>
<p><b>Is it safe?</b> Yes. It only makes a copy; your data here stays as it is. Keep the ZIP private, since it holds your business records.</p>
<p><b>Something wrong?</b> If it says "No data folder to export", or the disk is full, see <a href="troubleshooting.html#disk-full">the disk is full</a>; for the restore step see <a href="troubleshooting.html#restore-failed">a backup or restore failed</a>.</p>
</section>

<section id="backup-copy">
<h2>Keeping a copy somewhere else</h2>
<p><strong>Every day, automatically, on another drive.</strong> In the Backups card of Settings (Data &amp; Backups tab), under <b>Also keep a copy of every daily backup in this folder</b>:</p>
<ol class="steps">
  <li><strong>Choose a folder</strong>Type it, or click ${ui('Browse')} to pick it in a folder window (since version 1.10.90). Choose one on another drive, a USB disk or a synced folder, such as <code>D:\\FreeGSTBill</code> or <code>E:\\</code>. A temporary folder (Temp, a ZIP opened without extracting it, the Recycle Bin) is refused, because Windows can empty it.</li>
  <li><strong>Save it</strong>Click ${ui('Save folder')}. The app checks it can write there and copies today's backup at once. The message says where the copies go.</li>
</ol>
<p>Each daily backup is then also copied into <code>FreeGSTBill Backups\\<i>date</i></code> inside that folder, keeping the last 14 days and one a month for a year. The line under the box shows where. If a copy fails (a USB disk not plugged in), the card says so in red. ${ui('Stop copying')} turns it off; copies already made stay.</p>
<p><b>If the computer fails</b>: install the app again, set the same folder here, and its backups appear in the list with ${ui('Restore')}.</p>
<p>Or by hand:</p>
<ul>
  <li><strong>One click</strong>: ${ui('Create Backup')} under <a href="#backup-zip">Backup file (ZIP)</a>, or ${ui('Back up my data')} in the launcher under ${ui('More options')}, saves a ZIP in <code>Documents\\FreeGSTBill Backups</code>. Copy it to a pen drive or cloud storage.</li>
  <li><strong>One file you choose</strong>: see <a href="#export-import">Export Backup</a>.</li>
  <li><strong>Google Drive</strong>: see <a href="settings.html#google-drive">Google Drive backup</a>.</li>
</ul>
<h3>Something wrong?</h3>
<ul>
  <li><b>"Could not use that folder"</b>: the folder does not exist, or the app may not write there. Make the folder first in File Explorer, or pick another drive.</li>
  <li><b>"copying today's backup failed"</b>: the folder was saved, but the drive was not ready. Plug the disk in; the next daily backup tries again.</li>
</ul>
</section>

<section id="export-import">
<h2>Choose what to export or import (Export Backup and Import Backup)</h2>
<p>On the ${ui('Data &amp; Backups')} tab of Settings, the third row of the Backups card, <b>Choose what to export or import</b> (the Data Management card before version 1.10.88), saves the parts of your data you tick to one file, or brings a file back. Use it to keep a copy on a pen drive, to move data to another computer, or to bring back just your clients or products from an older backup.</p>
<p>Your data is on this computer only. Nothing is uploaded to us or anyone else; the only time anything leaves your computer is when you tick <b>Also save a copy to my Google Drive</b>, which goes to <b>your own</b> Drive. The file is plain text (JSON) you can keep anywhere.</p>
<ul>
  <li>${ui('Export Backup…')}: see <a href="#export-backup">Export Backup</a>.</li>
  <li>${ui('Import Backup…')}: see <a href="#restore-from-backup">Restore from Backup</a>.</li>
</ul>
</section>

<section id="export-backup">
<h3>Export Backup</h3>
<ol class="steps">
  <li><strong>Open it</strong>Click ${ui('Export Backup…')}. A window lists every part of your data, all ticked.</li>
  <li><strong>Choose what to include</strong>Untick anything you do not want. ${ui('Select all')} and ${ui('Clear all')} tick or untick every one.</li>
  <li><strong>Google Drive copy (optional)</strong>Tick <b>Also save a copy to my Google Drive</b> if you set up <a href="settings.html#google-drive-api">Direct API Upload</a>.</li>
  <li><strong>Download</strong>Click ${ui('Download Backup')}. The file <code>freegstbill-backup-<i>date</i>.json</code> goes to your Downloads folder. Copy it somewhere safe.</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Part</th><th>What is in it</th></tr>
  <tr><td>Business details</td><td>This business: name, address, GSTIN, bank, logo, signature</td></tr>
  <tr><td>All your businesses</td><td>Every business in <a href="settings.html#business-profiles">Your businesses</a></td></tr>
  <tr><td>Invoices / bills</td><td>Tax invoices, proforma, credit notes and the rest</td></tr>
  <tr><td>Clients</td><td>Your client list</td></tr>
  <tr><td>Products / Inventory</td><td>Products with HSN, rate and stock</td></tr>
  <tr><td>Expenses</td><td>Expense entries and the cash book</td></tr>
  <tr><td>Purchase bills</td><td>Supplier bills used for ITC, and purchase orders</td></tr>
  <tr><td>Recurring invoices</td><td>Repeat-billing schedules</td></tr>
  <tr><td>Receipts</td><td>Payment receipts</td></tr>
  <tr><td>Terms templates</td><td>Your terms and conditions templates</td></tr>
  <tr><td>App settings</td><td>Region, features, invoice number format, display options</td></tr>
  <tr><td>Local preferences</td><td>Custom units, theme, last region choice</td></tr>
</table></div>
</section>

<section id="restore-from-backup">
<h3>Restore from Backup</h3>
<ol class="steps">
  <li><strong>Pick the file</strong>Click ${ui('Import Backup…')} and choose a <code>.json</code> backup file.</li>
  <li><strong>Check what is in it</strong>The <b>Restore from Backup</b> window shows when the file was made and, for each part, how many items it holds. Parts the file has are ticked; empty parts say <i>empty</i> and cannot be ticked.</li>
  <li><strong>Choose what to restore</strong>Untick anything you want to keep as it is now. ${ui('Select all (with data)')} and ${ui('Clear all')} help.</li>
  <li><strong>Restore</strong>Click ${ui('Restore selected')}. The message lists what came back, such as <i>Restored: 120 invoice(s), 45 client(s)</i>.</li>
</ol>
<p>Records in the file <b>replace the matching records</b> in the app; records the file does not have are left alone, and parts you did not tick are untouched. Export your current data first, just in case.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>"This file doesn't look like a Free GST Billing backup"</b>: you picked a different file. Backups are named <code>freegstbill-backup-<i>date</i>.json</code>. A backup ZIP is restored with ${ui('Choose Backup ZIP')} under <a href="#backup-zip">Backup file (ZIP)</a>.</li>
  <li><b>Restored, but I do not see it</b>: reload the page, and check the business selected at the top of the sidebar.</li>
</ul>
</section>

<section id="one-company">
<h3>Back up or restore one company</h3>
<p>Since version 1.10.90, with more than one business in <a href="settings.html#business-profiles">Your businesses</a>, the Backups card has a row <b>One company</b>. It keeps a backup of each company in its own file, and brings one company back without touching the others.</p>
<ol class="steps">
  <li><strong>Back up</strong>Pick the company in the list and click ${ui('Back up this company')}. The file, such as <code>DiceCodes backup 2026-12-26.json</code>, goes to your Downloads folder. Keep it in a folder of its own for that company.</li>
  <li><strong>Restore</strong>Click ${ui('Restore one company…')} and pick such a file. The app says which company and how many records it holds; click ${ui('Restore')}.</li>
  <li><strong>Replace or keep</strong>${ui('Replace them')}: a record in the file replaces the same record in the app. ${ui('Keep mine')}: only records missing in the app are added.</li>
</ol>
<p>Before restoring, the app downloads a full backup of all your data, <code>Full backup before restore <i>date</i>.json</code>, so you can go back with ${ui('Import Backup…')}.</p>
<div class="table-wrap"><table>
  <tr><th>In the file</th><th>On restore</th></tr>
  <tr><td>The company's invoices, receipts, expenses, purchase bills and orders, purchase returns, suppliers, recurring invoices, production entries, cash book, bank statements and transfers</td><td>Brought back for that company only. Other companies' records are never changed.</td></tr>
  <tr><td>The company's business details, its invoice number series and its own settings</td><td>Added when missing. Number counters only go up, so no invoice number is used twice.</td></tr>
  <tr><td>The company's own clients, products and stock adjustments, and their pictures</td><td>Brought back for that company only, like its other records.</td></tr>
</table></div>
<p>Records made after the backup stay. Old records saved before businesses were kept apart (they show under every company) are not in a one-company file: they are in the full backup. Restore a one-company file with ${ui('Restore one company…')}, not ${ui('Import Backup…')}.</p>
</section>

<section id="company-folder">
<h3>A backup folder for each company</h3>
<p>Since version 1.10.90, each business can have a backup folder of its own. Every day, with the daily backup, the app saves a backup file of that company alone there, the same file ${ui('Back up this company')} makes, so ${ui('Restore one company…')} can bring it back.</p>
<ol class="steps">
  <li><strong>When you add a business</strong>The last step of the first setup has a tick box, <b>Also back up … to a folder every day (optional)</b>. After you save a new business in Settings, the app asks <b>Back up … to a folder?</b>. Both start with <code>Documents\\Free GST Billing Backups</code> filled in: change it, or click ${ui('Browse')} to pick one, then ${ui('Back up here')}. ${ui('Not now')} skips it.</li>
  <li><strong>Later</strong>In Settings, ${ui('Data &amp; Backups')}, <b>Where your data is</b>, find the company and click ${ui('Back up to a folder')} (or ${ui('Change folder')}). Choose the folder and click ${ui('Save folder')}. The first file is made at once.</li>
</ol>
<p>The files go in a folder named after the company inside the one you chose, then in a folder for the year and the month, for example <code>D:\\Backups\\DiceCodes\\2026\\12 December\\DiceCodes backup 2026-12-26.json</code>, so several companies can share one folder. Files made before, loose in the company's folder, are still counted and cleared the same way. The last 14 days and the last file of each month for a year are kept. ${ui('Stop')} ends the daily file; the files already there stay.</p>
<p>The line shows the date of the last file. If one company's backup fails (a USB disk not plugged in), its line says so in red; the other companies and the daily backup still run. The folder is checked like the <a href="#backup-copy">backup copy folder</a>: a full path, one the app can write to, outside the app's data folder, and not a temporary folder. It is set on the PC only, and a restore or import keeps the folders as they are on this PC.</p>
</section>

<section id="trash">
<h2>Trash</h2>
<p>Invoices deleted from a client's account on the <a href="clients.html#ledger">Clients</a> screen, or from the invoice list, go to the trash for 30 days, then are removed for good. They are listed in the <b>Trash</b> tab above the invoice list on the <a href="dashboard.html">Dashboard</a>, with the invoice number, client and date deleted. In Settings, ${ui('Open the Trash on the Invoices screen')} in the Backups card takes you there. (Until version 1.10.88 Settings also had its own trash list.)</p>
<ul>
  <li>${ui('Restore')} puts the invoice back where it was. The stock its delete returned is taken out again. The message says <i>Invoice restored</i>.</li>
  <li>${ui('Delete forever')} removes it and its PDF straight away, after asking. This cannot be undone.</li>
</ul>
<p>For an invoice already given to a client, <a href="dashboard.html#cancel">cancel it</a> instead of deleting it, so its number stays in your records.</p>
</section>

<section id="close-books">
<h2>Close the books</h2>
<p>After you file a month's GST returns, close the books up to its last day, so nothing in a filed month changes by mistake. In Settings, on the ${ui('Data & Backups')} tab, under <b>Close the books</b>, pick the last day (for example 31 October 2026) and click ${ui('Close the books')}. With more than one business, each closes its own books: this closes the business open now (a date set before version 1.10.90 holds for all of them until one sets its own).</p>
<ul>
  <li>Invoices, purchase bills, expenses, debit notes, stock adjustments and cash book entries dated on or before that day can no longer be <b>added</b>, <b>deleted</b>, or <b>changed</b> in their date, number, items, amounts, GST (including SEZ, export and reverse charge) or cancellation. The message says why, for example <i>the books are closed up to 2026-10-31</i>.</li>
  <li>What does not change the accounts still works: recording a <b>payment</b> or a <b>receipt</b> against an old invoice or purchase bill, printing, sharing and notes.</li>
  <li>With the <a href="#lock">App lock</a> on, closing or opening the books asks for its PIN. It is done on the PC itself, not from a paired phone.</li>
  <li>A deleted invoice dated in a closed month cannot be restored from the Trash until the books are opened.</li>
  <li>To correct a filed month, ${ui('Open the books')}, make the change (your GST return may need an amendment: ask your CA), and close them again. Closing and opening are written in the edit history.</li>
  <li>The server checks every save, so a phone or tablet cannot change a closed month either. A restore from a backup or an import keeps the books closed (or open) as they are now, and keeps this PC's edit history; the restore itself is written in it.</li>
</ul>
</section>

<section id="edit-history">
<h2>Edit history</h2>
<p>Under <b>Close the books</b>, ${ui('Show the edit history')} lists the latest changes, newest first: when, what (an invoice added, a purchase bill changed, an expense deleted...), its number, its date, and the amount (before and after when it changed). A change made from a phone says <i>(phone)</i>. Pick one kind in the list to see only those. The history starts with this version: earlier changes are not in it. It is kept in your books folder (<code>data/edit-history</code>, one file a month) and copied with the automatic backups.</p>
</section>

<section id="move-pc">
<h2>Moving to a new computer</h2>
<ol class="steps">
  <li><strong>On the old computer</strong>Click ${ui('Create Backup')} under <a href="#backup-zip">Settings → Data &amp; Backups → Backups → Backup file (ZIP)</a>, then ${ui('Open Backups Folder')}. The newest ZIP holds your data and settings. Copy it to a pen drive or cloud storage.</li>
  <li><strong>On the new computer</strong><a href="install.html">Install the app</a> as usual.</li>
  <li><strong>Bring your data in</strong>In the new copy, open Settings → Data &amp; Backups, click ${ui('Choose Backup ZIP')} under <b>Restore Backup</b> and pick the file.</li>
</ol>
<p>You can use an exported backup file instead: <a href="#export-backup">export</a> on the old computer, and <a href="#restore-from-backup">import</a> it in Settings on the new one.</p>
<div class="note warn"><strong>One computer at a time</strong>
<p>Do not run the same data on two computers at once, for example through a shared OneDrive or Dropbox folder. Two copies writing the same files can damage them.</p></div>
</section>

<section id="update">
<h2>Updating</h2>
<p>Any of these installs the newest version:</p>
<ul>
  <li>The ${ui('Update to v…')} button that appears in the sidebar when a new version is out. It shows what changed, with ${ui('Update Now')}, ${ui('Remind me later')} and ${ui('Skip this version')}.</li>
  <li>${ui('Update Now')} in <a href="settings.html#updates">Settings → App &amp; updates</a>.</li>
  <li>In the launcher, ${ui('More options')}, then ${ui('Update to the latest version')}.</li>
</ul>
<p>Every update first saves a backup of your data in <code>Documents\\FreeGSTBill Backups</code>, then replaces the app. It never touches your data folder or your saved PDFs. It takes about a minute: a window shows each step, and the page reloads on the new version by itself.</p>
<p>To update by hand instead: download the ZIP, stop the app, extract the ZIP over your app folder replacing the files, and open the launcher again.</p>
<p>If you extract a new ZIP into a different folder by mistake, its launcher does not install a second copy. It shows <b>Already installed on this computer</b>, with the folder, version and number of invoices, and offers ${ui('Update the installed copy')} and ${ui('Open the installed copy')}. The update uses the files in the folder you extracted, so it needs no download and works without internet; your invoices, saved PDFs and trash stay as they are. The new folder can then be deleted.</p>
<p>Updating also removes files that older versions left behind, such as launchers under their old names, once their replacements are in place. Your data, backups and Node.js are never touched.</p>
</section>
`,
},

// =============================================================================
{
  slug: 'control-panel',
  title: 'Control Panel (moved to Settings)',
  nav: 'Control Panel (moved)',
  lead: 'Since version 1.10.86 the Control Panel is part of Settings and no longer in the menu. Every button is still there.',
  body: `
<section id="where-it-went">
<h2>Where everything went</h2>
<div class="table-wrap"><table>
  <tr><th>Was in the Control Panel</th><th>Now in</th></tr>
  <tr id="about"><td>Computer, Version, Data folder size, Technical details</td><td><a href="settings.html#updates">Settings → App &amp; updates</a></td></tr>
  <tr id="update"><td>Update Software (${ui('Update Now')})</td><td><a href="settings.html#updates">Settings → App &amp; updates</a></td></tr>
  <tr id="restart"><td>Restart the App</td><td><a href="settings.html#restart">Settings → App &amp; updates</a></td></tr>
  <tr id="stop"><td>Stop Server</td><td><a href="settings.html#stop">Settings → App &amp; updates</a></td></tr>
  <tr id="remove"><td>Remove the App</td><td><a href="settings.html#remove">Settings → App &amp; updates</a></td></tr>
  <tr id="backup"><td>Backup Data (${ui('Create Backup')})</td><td><a href="backup.html#backup">Settings → Data &amp; Backups → Backups → Backup file (ZIP)</a></td></tr>
  <tr id="restore"><td>Restore Backup (${ui('Choose Backup ZIP')})</td><td><a href="backup.html#restore">Settings → Data &amp; Backups → Backups → Backup file (ZIP)</a></td></tr>
  <tr id="move"><td>Move to Another PC (now ${ui('Create Backup')}, then Restore on the new PC)</td><td><a href="backup.html#move">Settings → Data &amp; Backups → Backups → Backup file (ZIP)</a></td></tr>
  <tr id="actions"><td>Open Data Folder, Open Backups Folder</td><td><a href="backup.html#backup-zip">Settings → Data &amp; Backups → Backups → Backup file (ZIP)</a></td></tr>
  <tr id="result"><td>The result panel</td><td><a href="settings.html#result">Under each card</a></td></tr>
  <tr id="scripts-missing"><td>"Update and backup scripts not found"</td><td><a href="settings.html#scripts-missing">Settings → App &amp; updates</a></td></tr>
</table></div>
<p>The green or red dot on the Control Panel's menu button went too: when the app is not running, the app shows its own <b>not running</b> screen instead. See <a href="troubleshooting.html#cannot-connect">Failed to fetch, App Not Running</a>.</p>
</section>
`,
},
];
