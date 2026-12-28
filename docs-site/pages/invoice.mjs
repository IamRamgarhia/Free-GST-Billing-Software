const ui = (s) => `<span class="ui">${s}</span>`;
const img = (f) => `assets/img/${f}`;

export default [
// =============================================================================
{
  slug: 'invoices',
  title: 'Making an invoice',
  nav: 'Making an invoice',
  lead: 'Every card of the New Invoice screen, from top to bottom: the toolbar, the document type, the client, invoice details, ship-to and order details, the items, discounts, GST, TDS and TCS, terms, extra pages, and what happens when you save, print or share.',
  body: `
<section id="screen-layout">
<h2>How the screen is laid out</h2>
<p>Open it with ${ui('New Invoice')} in the sidebar, or <kbd>Ctrl</kbd> + <kbd>N</kbd>. The same screen opens when you edit, duplicate or convert an invoice from the Dashboard. The form is on the left and a live preview of the printed invoice is on the right. From top to bottom, the form has these cards (the usual order: you can <a href="#cards">move them</a>):</p>
<ol>
  <li><a href="#invoice-types"><b>Document type</b></a>: the kind of document (a drop-down), and whether it is for goods or services. ${ui('Customise')}, in the bar at the top, opens the <a href="invoice-options.html">Customise window</a>. Every card also has its own ${ui('Settings')} button, which opens that window at the part for that card.</li>
  <li><a href="#billed-to"><b>Billed To</b></a>: the client's name. Their address, state, GSTIN and the <a href="#ship-to">Ship to</a> address are under <b>More client details</b>.</li>
  <li><a href="#items"><b>Line Items</b></a>: what you are selling, with the <a href="#discounts">whole-bill discount</a> and <a href="#received-now">Received now</a> under them.</li>
  <li><a href="#details"><b>Invoice Details</b></a>: number, dates and place of supply. The <a href="#order-details">order, dispatch and reference details</a>, the payment-details switches and the cost centre are under <b>More invoice details</b>.</li>
  <li><b>Terms &amp; notes</b>: <a href="#terms-notes"><b>Terms &amp; Conditions</b></a>, <b>Notes / Remarks</b>, a <a href="#private-note"><b>Private note</b></a> and <a href="#extra-pages"><b>Additional pages / sections</b></a>.</li>
</ol>
<p id="cards"><b>Cards that open, close and move.</b> Click a card's title (or anywhere on its title row) to close it, and again to open it. A closed card shows one line of what is in it, such as <i>Tax Invoice · Goods</i>, <i>Sharma Electronics · Bengaluru, Karnataka · GSTIN 29AAACS…</i>, <i>2 items · ₹6,372.00</i>, <i>INV/2026-27/0012 · 20 Oct 2026 · due 4 Nov 2026</i> or <i>Terms: Standard · Notes: 1 line</i>. To put a card somewhere else, drag it by the ${ui('⋮⋮')} grip at the right of its title row (with the mouse, or your finger on a phone): a blue line shows where it will go. Or click ${ui('⋯')} beside the grip and choose ${ui('Move up')} or ${ui('Move down')}. ${ui('Reset layout')} in the same menu puts the cards back in the usual order with all of them open. The app remembers the order and which cards are closed in this browser. It only changes the screen: the invoice, its number and the PDF stay exactly the same, and what you typed in a closed card is kept and printed.</p>
<p>If you save with something missing (no client name, or no item with a quantity and rate), the app opens the card it is in, even if it was closed, and puts the cursor in the box. Clicking the amber <b>Draft</b> badge does the same.</p>
<p id="folded"><b>Parts that open on click.</b> More client details, More invoice details, Terms, Notes, the Private note and Additional pages are folded to keep the screen short. Click the title (or the arrow before it) to open one. While closed, the line under the title says what is in it, such as <i>Standard (5 lines)</i> for the terms or <i>Bengaluru, Karnataka · GSTIN 29AAP…</i> for the client. Nothing is gone: everything is one click away, and what is filled in still prints.</p>
<p id="total-bar">The totals are not typed anywhere. They are worked out as you type: the <b>Total</b> at the right of the top bar stays on screen as you scroll, with the <b>Balance</b> when you fill in <a href="#received-now">Received now</a>. Point at it for the number of items, the taxable value and the GST (on a phone they all show, under the buttons). The <a href="#preview">live preview</a> shows the whole invoice.</p>
<p>Every card title has a small ${ui('?')} next to it. It opens this guide at the part about that card.</p>
<figure><img src="assets/img/app-invoice-editor.png" alt="The invoice screen: the form on the left, the live preview on the right." loading="lazy"><figcaption>The invoice screen: the form on the left, the live preview on the right.</figcaption></figure>
</section>

<section id="toolbar">
<h2>The toolbar</h2>
<p>The toolbar stays at the top of the screen as you scroll, so Save, Print and the rest are always in reach on a long invoice.</p>
<figure><img src="${img('toolbar.png')}" alt="The invoice toolbar: Save, Save PDF, Print, WhatsApp, E-Way Bill, E-invoice, Hide Preview"></figure>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('←')} ${ui('Back')}</td><td>Leaves the invoice. If you have changed something that is not saved, you are asked first (see <a href="#leaving">Leaving with unsaved changes</a>).</td></tr>
  <tr><td>${ui('?')}</td><td>Opens this guide.</td></tr>
  <tr><td>Save status</td><td>A small coloured badge that tells you whether the invoice is saved. See <a href="#autosave">Saving as you go</a>.</td></tr>
  <tr><td>${ui('Save')}</td><td>Saves the invoice without making a PDF. <kbd>Ctrl</kbd> + <kbd>S</kbd> does the same.</td></tr>
  <tr><td>${ui('Save PDF')}</td><td>Saves the invoice and downloads the PDF. See <a href="#save-download">Save PDF</a>.</td></tr>
  <tr><td>${ui('Print')}</td><td>Saves the invoice, then prints it. See <a href="#print">Printing</a>.</td></tr>
  <tr><td>${ui('WhatsApp')}</td><td>Saves the invoice and sends its PDF on WhatsApp with the invoice details typed in. See <a href="#whatsapp">Sending on WhatsApp</a>.</td></tr>
  <tr><td>${ui('E-Way Bill')}</td><td>Only on tax invoices and delivery challans, and only while <b>E-way bill</b> is on in <a href="settings.html#features">Settings, Features</a>. Downloads the e-way bill file. See <a href="#eway-bill">E-way bill</a>.</td></tr>
  <tr><td>${ui('E-invoice')}</td><td>Only when <b>E-invoicing (IRN)</b> is on in Settings, Features, and only on tax invoices and credit notes. Downloads the e-invoice file and takes back the IRN. A ✓ after the name means this invoice already has an IRN. See <a href="gst-returns.html#e-invoice">E-invoicing</a>.</td></tr>
  <tr id="customize-button"><td>${ui('Customise')}</td><td>Opens the window that controls what prints, the design, paper size, currency and what each card shows, with a small preview beside it. See <a href="invoice-options.html">Customise: what prints and how</a>.</td></tr>
  <tr><td>${ui('Hide Preview')}</td><td>Hides the preview so the form uses the whole width, handy for long invoices. ${ui('Show Preview')} brings it back. The app remembers your choice in this browser. Save PDF and Print still work while it is hidden.</td></tr>
</table></div>
<p>While a save, download or print is running, the buttons are greyed out and while the PDF is being made Save PDF reads <b>Generating...</b> with a thin moving bar along its foot. Wait for it to finish. A saved invoice shows a green <i>Invoice saved</i> message at the top right, with a tick that draws itself (no movement if Windows has animations turned off). After ${ui('Save')} or <kbd>Ctrl</kbd> + <kbd>S</kbd> the message has a ${ui('New invoice')} button, to start the next invoice straight away; if you changed this invoice after saving it, you are asked first.</p>
</section>

<section id="invoice-types">
<h2>Document type: choosing the document</h2>
<p>The <b>Document type</b> drop-down at the top of the first card decides the printed title, the number series, whether GST is charged, and whether the document counts as a sale in your totals and GST returns. A one-line description of the type you picked shows under it.</p>
<p>A new invoice starts as the type you used last. To always start with one type, choose it in <a href="settings.html#new-invoice">Settings, Invoices, New invoice starts with</a>.</p>
<div class="table-wrap"><table>
  <tr><th>Type</th><th>Prints as</th><th>Numbered</th><th>Use it for</th><th>GST</th><th>Counts as a sale?</th></tr>
  <tr><td>Tax Invoice</td><td>TAX INVOICE</td><td>INV…</td><td>A normal sale by a GST-registered business</td><td>Yes</td><td>Yes</td></tr>
  <tr><td>Quotation</td><td>QUOTATION</td><td>QUO…</td><td>A priced offer for work or supply. Convert it to a tax invoice when the client accepts.</td><td>Shown</td><td>No</td></tr>
  <tr><td>Sales Order</td><td>SALES ORDER</td><td>SO…</td><td>The customer's confirmed order, sent in parts with delivery challans and then invoiced. Only when <a href="#sales-orders">Sales orders</a> are turned on.</td><td>Shown</td><td>No</td></tr>
  <tr><td>Proforma / Estimate</td><td>PROFORMA INVOICE</td><td>EST…</td><td>A quote before the sale. Prints "This is not a tax invoice" and a faint ESTIMATE watermark.</td><td>Shown</td><td>No</td></tr>
  <tr><td>Bill of Supply (No GST)</td><td>BILL OF SUPPLY</td><td>BOS…</td><td>Exempt goods or services, where no GST is charged</td><td>No</td><td>Yes</td></tr>
  <tr><td>Composition (Bill of Supply)</td><td>BILL OF SUPPLY</td><td>COMP…</td><td>Sales under the composition scheme (section 10). The declaration required by Rule 46A prints automatically.</td><td>No</td><td>Yes</td></tr>
  <tr><td>Credit Note</td><td>CREDIT NOTE</td><td>CN…</td><td>Returns, a price cut after the sale, or a correction. Its total is subtracted from your sales. See <a href="#credit-note">How to make a credit note</a>.</td><td>Yes</td><td>Subtracted</td></tr>
  <tr><td>Delivery Challan</td><td>DELIVERY CHALLAN</td><td>DC…</td><td>Moving goods without a sale, such as to a job worker or on approval</td><td>No</td><td>No</td></tr>
</table></div>
<p>The prefixes above are the defaults. You can change each one in <a href="settings.html#invoice-numbers">Settings, Invoices, Invoice Number Format</a>, and give one type its own prefix under <a href="settings.html#type-prefixes">Prefix per document type</a>.</p>
<h3>What changes when you pick a type</h3>
<ul>
  <li><strong>The number</strong> moves to that type's own series. Any number you typed is replaced.</li>
  <li><strong>Charge GST on this invoice</strong> is turned on for types with GST and off for the others (bill of supply, composition, delivery challan). <b>Place of Supply</b> is shown or hidden the same way.</li>
  <li><strong>The title</strong> printed at the top changes, unless you typed your own <a href="invoice-options.html#title-currency">Invoice Title</a>.</li>
</ul>
<p><strong>Once an invoice is saved, its type is locked.</strong> The drop-down is greyed out and a note under it says why: the number and the tax already issued to your client must not change. To make a different document from it, use ${ui('Duplicate')} on the <a href="dashboard.html#row-actions">Dashboard</a>. A quotation, proforma or challan is turned into an invoice with ${ui('Convert to Tax Invoice')} (see <a href="#proforma-to-invoice">Turning a quote into an invoice</a>).</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>No GST box on the items, or no tax on a new tax invoice?</b> <b>Charge GST on this invoice</b> is remembered for the next invoice. After making a bill of supply or a challan, the next new invoice can start without it. Pick ${ui('Tax Invoice')} in the drop-down again, or tick <b>Charge GST on this invoice</b> under ${ui('Customise')} (group <b>Tax</b>). See <a href="troubleshooting.html#no-tax">No GST is charged at all</a>.</p>
<p><b>The type is greyed out.</b> The invoice is already saved. Use Duplicate to make a new document of another type.</p></div>
</section>

<section id="goods-services">
<h2>Goods, services or both</h2>
<p>Beside the document type, <b>This invoice is for</b> (Goods, Services or Mixed) sets which units the Unit list offers and which unit a new row starts with. It does not change the tax.</p>
<div class="table-wrap"><table>
  <tr><th>Choice</th><th>Units offered</th><th>Good for</th></tr>
  <tr><td>Goods</td><td>Pcs, Nos, Kg, g, Tonne, Ltr, ml, Mtr, cm, Ft, In, Rft, Sq.ft, Sq.m, Box, Dozen, Pair, Set, Bag, Roll, Bottle and the like. The default.</td><td>Shops, traders, manufacturers</td></tr>
  <tr><td>Services</td><td>Hrs, Day, Week, Month, Year, Visit, Session, Project, Word, Page, plus Nos, Sq.ft and Sq.m. A reminder appears to use a <b>SAC code</b> (the services version of HSN) in the HSN/SAC box. Terms print in the <b>Formatted</b> layout unless you choose otherwise.</td><td>Freelancers, consultants, repair and service businesses</td></tr>
  <tr><td>Mixed</td><td>Every unit, unfiltered.</td><td>Selling goods and doing the work, such as supply and installation</td></tr>
</table></div>
<p>Your own custom units show in every mode. The choice is remembered for your next invoice (a freelancer's always starts in Services), unless <a href="settings.html#new-invoice">Settings, New invoice starts with</a> names one.</p>
<p><b>A service with no quantity (a fixed fee).</b> Keep the line's quantity at 1 and type the fee as the rate. Then click ${ui('Customise')} and untick <b>Qty column</b> (see <a href="invoice-options.html#show-items">Items table</a>): the invoice prints the item and its amount with no Qty column. Untick <b>Rate column</b> too if you want only the amount. Totals and GST do not change. The choice carries on to your next new invoices, so tick it again for an invoice that needs quantities; invoices already saved keep their own setting.</p>
<p>In <b>Services</b> mode the unit list starts with the units services use most: Hrs, Day, Month, Project and Nos. The HSN/SAC box of each line is labelled <b>SAC</b>, and the unit is not printed next to the quantity unless you turn it on (see <a href="invoice-options.html#show-items">Unit next to Qty</a>).</p>
<p><b>A Services invoice shows only what services need.</b> The <b>Freelancer / consultant</b> business type starts every invoice in Services mode. There, the screen leaves out:</p>
<ul>
  <li>the <b>Unit</b> column, while the unit is not printed;</li>
  <li>the ${ui('Delivery charges')} button;</li>
  <li>the <b>Ship to</b> box;</li>
  <li>the goods boxes under <b>More invoice details</b> (vehicle no, delivery note, dispatch, destination, terms of delivery). The PO number, service period and work details stay.</li>
</ul>
<p>The <b>Discount</b> on a line is just an amount or a percent. Anything already filled in still shows. Click <b>Goods</b> or <b>Mixed</b> for an invoice with goods on it.</p>
<p><b>Long item names.</b> The item box grows as you type, so a long name stays readable. Drag its bottom corner to make it taller. Press <kbd>Enter</kbd> to add the next row; a name stays on one line. Use ${ui('+ Add description')} for more detail under the item.</p>
</section>

<section id="billed-to">
<h2>Billed To: the client</h2>
<p>This card says who the invoice is for. Their name, address, state and GSTIN print in the <b>BILL TO</b> block. Only the name is open on the card: the rest is under <b>More client details</b>, whose line shows the city, state, GSTIN and phone that are filled in. Picking a saved client fills them all in; click <b>More client details</b> to check or type them. The <b>state</b> matters most: it decides whether GST is charged as CGST + SGST or as IGST (see <a href="#gst">How GST is worked out</a>).</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to enter</th></tr>
  <tr><td>Client Name</td><td>Click it to see your saved clients, or type to search. Pick one to fill in everything below. You can also bill a name that is not saved.</td></tr>
  <tr><td>Pencil button</td><td>Appears beside the name once a saved client is picked. Opens their full details for editing (see <a href="clients.html#client-form">Adding and editing a client</a>). Typing a different name unlinks the saved client and the pencil goes.</td></tr>
  <tr><td>Billing Address</td><td>Street address and locality.</td></tr>
  <tr><td>Country</td><td>India to start (your own country). Changing it clears the state, since each country has its own list. A client outside India makes the sale an export: see <a href="#gst">How GST is worked out</a>.</td></tr>
  <tr><td>City</td><td>For example Mumbai.</td></tr>
  <tr><td>PIN Code</td><td>The 6-digit PIN. For other countries the label changes, such as ZIP Code or Postcode.</td></tr>
  <tr><td>State</td><td>Pick from the list. Leave it blank if you enter a GSTIN: the app fills it in from the GSTIN (see <a href="#gstin-check">What the GSTIN check tells you</a>). Hidden when <b>Business state</b> is turned off under Customise.</td></tr>
  <tr><td>GSTIN</td><td>The client's 15-character GST number, if they are registered. Optional: leave it blank for a consumer or an unregistered business (a B2C sale). Letters are made capitals for you. Hidden when <b>Tax ID</b> is turned off under Customise.</td></tr>
</table></div>
<p>The client's email, phone and <b>SEZ</b> setting are not on this card. They are kept with the saved client and edited with the pencil. A client marked SEZ is always charged IGST.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>CGST + SGST where it should be IGST, or the other way round?</b> Check the client's State and the <a href="#details">Place of Supply</a>, and your own state in <a href="settings.html#company-details">Settings</a>. See <a href="troubleshooting.html#wrong-tax">The invoice has the wrong tax split</a>.</p>
<p><b>The client list does not open.</b> You have no saved clients yet. Type the name and use <b>Save "name" as new client</b>, or add clients on the <a href="clients.html#client-list">Clients</a> screen.</p></div>
</section>

<section id="client">
<h3>Picking a saved client, or saving a new one</h3>
<ol class="steps">
  <li><strong>Click Client Name</strong>Your saved clients drop down, each with their city and state, and their GSTIN when they have one.</li>
  <li><strong>Type to narrow the list</strong>Any part of the name works. Use <kbd>↓</kbd> <kbd>↑</kbd> to move and <kbd>Enter</kbd> to pick, or click one. <kbd>Esc</kbd> closes the list. Each row has its own pencil to edit that client straight away.</li>
  <li><strong>Check what was filled in</strong>Picking a client fills in their address, country, city, PIN, state and GSTIN, and a message says <i>Loaded client: name</i>.</li>
  <li><strong>Or save someone new</strong>Type their name; at the bottom of the list click <b>Save "name" as new client</b>. The client form opens with what you have typed so far. Save it and the client is picked on this invoice and kept for next time. You do not have to: an invoice can go to a name that is not saved.</li>
</ol>
<p><strong>Client preferences.</strong> A saved client can carry their own paper size (a custom size too), currency and auto-print setting. When you pick them on a <em>new</em> invoice, those are applied. When you save an invoice for a saved client, the paper size and currency it used become that client's preference, so their next invoice starts the same way.</p>
</section>

<section id="client-dues">
<h3>What the client already owes</h3>
<p>When the client you pick owes your business money, a small yellow chip shows under <b>Client Name</b>: <b>Owes ₹12,400 · 3 unpaid</b>. It is the same figure as <b>Outstanding</b> on their card on the <a href="clients.html#client-list">Clients</a> screen: their unpaid invoices less payments, TDS and credit notes, plus what is left of their <a href="clients.html#opening-balance">opening balance</a>, less any advance. Nothing shows when they owe nothing. When you edit a saved invoice, that invoice is not counted in it.</p>
<p>Click the chip to see the list: each unpaid invoice with its number, date, due date and the balance left, the opening balance if any, and their <a href="clients.html#payment-history">payment history</a>. <kbd>Esc</kbd> or the ✕ closes it. The chip only shows; it never stops you saving. The <a href="#credit-limit">credit limit warning</a> works as before.</p>
</section>

<section id="gstin-check">
<h3>What the GSTIN check tells you</h3>
<p>When you leave the GSTIN box, the app reads the number. The first two digits are the state code, and the last character is a check character. This works offline, with no GST portal lookup.</p>
<div class="table-wrap"><table>
  <tr><th>Message under the box</th><th>Meaning</th><th>What to do</th></tr>
  <tr><td>✓ Registered in <i>state</i> — state filled in.</td><td>The State was blank, so it has been filled in from the GSTIN.</td><td>Nothing.</td></tr>
  <tr><td>✓ Registered in <i>state</i>.</td><td>The GSTIN and the State agree.</td><td>Nothing.</td></tr>
  <tr><td>⚠ This GSTIN is registered in <i>state</i>, but the state says <i>other state</i>.</td><td>The two disagree.</td><td>Check which is right. The tax split follows the State and Place of Supply, not the GSTIN.</td></tr>
  <tr><td>⚠ This GSTIN fails its own checksum — check for a typo.</td><td>The check character does not add up, so a character is almost certainly mistyped (0 for O, 1 for I and so on).</td><td>Compare it with the client's GST certificate or their last invoice.</td></tr>
</table></div>
<p>These are warnings only. They never stop you saving. The message clears as soon as you type in the box again.</p>
</section>

<section id="credit-limit">
<h3>Credit limit warning</h3>
<p>When the client has a <a href="clients.html#credit-limit">credit limit</a>, and what they already owe your business plus this invoice goes over it, a yellow warning shows under the line items: <b>Over the credit limit by ₹…</b>, with what they owe, the total with this invoice, and their limit. It is only a warning: you can still save the invoice. It shows for tax invoices, bills of supply and composition bills, not for quotations, challans or credit notes. When you edit a saved invoice, that invoice is counted once, as this invoice.</p>
</section>

<section id="client-credit">
<h3>Using a client's credit</h3>
<p>If the client paid more than they owed on earlier invoices, a blue banner appears at the top of Billed To on a <em>new</em> invoice: <b>💳 Client has ₹… credit</b>, with the invoices the overpayment came from.</p>
<ol class="steps">
  <li><strong>Choose how much to use</strong>Type an amount in the box, or click ${ui('Apply full')} to use as much as this invoice needs. It can never be more than the credit or the invoice total.</li>
  <li><strong>Check the line under it</strong>It says how much will be applied and how much credit will remain.</li>
  <li><strong>Save</strong>The credit is recorded as a payment on this invoice, and taken off the invoices it came from. A message says which ones.</li>
</ol>
<ul>
  <li>${ui('Skip')} (shown once an amount is entered) sets it back to nothing.</li>
  <li>Tick <b>Auto-apply available client credit on future invoices</b> to have the credit used automatically whenever you pick a client who has some.</li>
</ul>
<p>The banner does not show when editing a saved invoice. To see a client's credit and payments, open <a href="clients.html#ledger">their account</a>.</p>
</section>

<section id="details">
<h2>Invoice Details</h2>
<p>The number, the dates and where the supply happens. This card comes after the items. Under it, <b>More invoice details</b> opens the <a href="#order-details">order, dispatch and reference details</a>, the cost centre and the purpose code; its line says what is filled in.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to know</th></tr>
  <tr><td>Invoice Number</td><td>Filled in with the next number for this type. It is only taken when you first save, so an invoice you abandon does not use up a number. If another invoice took it meanwhile, yours gets the next free number and you are told. You can also type your own number, such as the next page of a paper bill book: a number you type is kept. See <a href="settings.html#invoice-numbers">Invoice number format</a>.</td></tr>
  <tr><td>Invoice Date</td><td>Today, unless you change it. A duplicated or converted invoice starts on today's date too.</td></tr>
  <tr><td>Due Date</td><td>Blank unless you set it, or as <a href="settings.html#new-invoice">New invoice starts with</a> says. Picking a client with <a href="clients.html#credit-days">Credit days</a> makes it the invoice date plus those days, unless you already set the due date on this invoice yourself. Once it passes, an unpaid invoice shows as <b>Overdue</b> on the Dashboard.</td></tr>
  <tr><td>Cost centre</td><td>Only when cost centres are turned on. Tags the sale to a branch, project or department for the <a href="reports.html#cost-centres">By cost centre</a> report. It is not printed.</td></tr>
  <tr><td>Place of Supply</td><td>The state where the goods are delivered or the service is supplied. Leave it on <b>Defaults to Client State</b> unless that is a different state from the client's address. The tax split follows it. Not shown for bills of supply, composition bills or delivery challans, or when <b>Place of Supply</b> is turned off under Customise.</td></tr>
  <tr><td>Original Invoice Reference</td><td>Credit notes only: the invoice it is against, such as INV/2025-26/0001. It prints as "Against Invoice".</td></tr>
</table></div>
<h3>Changing the number of a saved invoice</h3>
<p>You can edit the number of an invoice that is already saved. On the next save it moves to the new number, which must not be used by another invoice, and the copy under the old number goes to the <a href="backup.html#trash">Trash</a>. An invoice whose overpayment was used as credit on another invoice cannot be renumbered; the app says so.</p>
<div class="note warn"><strong>Keep GST invoice numbers to 16 characters</strong>
<p>GSTR-1 accepts at most 16 characters (letters, digits, - and /) for tax invoice and credit note numbers. If yours is longer, a warning appears when you save. Shorten the format in <a href="settings.html#invoice-numbers">Settings, Invoice Number Format</a>.</p></div>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Invoice number ... already exists"</b> or <b>"was already used — saved as ... instead"</b>: see <a href="troubleshooting.html#duplicate-number">Invoice number already exists</a>.</p>
<p><b>The number jumped</b>, for example from 0007 to 0009: another invoice, a quotation of the same series or a restored backup used it. Numbers are only taken on save, never by opening the screen.</p></div>
<p id="due-in">Under <b>Due Date</b>, the buttons ${ui('7 days')}, ${ui('15 days')} and ${ui('30 days')} set the due date that many days after the invoice date. If your business type is Freelancer, new invoices start due in 15 days.</p>
<p>The <b>Currency</b> box appears here when you bill abroad; see <a href="#currency">Billing in another currency</a>.</p>
</section>

<section id="lut">
<h3>Exports and SEZ supplies under a LUT</h3>
<p>When the client is <b>abroad</b> (its country is not India) or is an <b>SEZ unit or developer</b> (the SEZ tick on the client), a box appears in Invoice Details: <b>Export under LUT (no IGST)</b>, or <b>SEZ supply under LUT (no IGST)</b>.</p>
<ul>
  <li><strong>Ticked</strong>: the supply is zero-rated. No IGST (and no cess) is charged, the items keep their GST rate for the returns, and the total is the taxable value. The invoice prints, word for word, the declaration Rule 46 requires: <i>SUPPLY MEANT FOR EXPORT/SUPPLY TO SEZ UNIT OR SEZ DEVELOPER FOR AUTHORISED OPERATIONS UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX - LUT ARN AD290426123456X (FY 2026-27)</i>. Every invoice design prints it, the thermal receipt too.</li>
  <li><strong>Not ticked</strong>: IGST is charged ("with payment of IGST"), which you claim back later as a refund. The invoice prints the matching declaration <i>…ON PAYMENT OF INTEGRATED TAX</i>.</li>
</ul>
<figure><img src="assets/img/invoice-lut-export.png" alt="An export invoice to a client in the United States, billed in US dollars: Export under LUT under the place of supply, IGST 0%, and the LUT declaration with the ARN under the total." loading="lazy" style="max-width:min(600px,100%)"><figcaption>An export under a LUT: no IGST, and the Rule 46 declaration with the ARN printed under the total.</figcaption></figure>
<p>On a new invoice the box is ticked for you when your business has a LUT saved in <a href="settings.html#lut">Settings, Business</a> for the financial year of the invoice date. Untick it to charge IGST instead. An invoice saved earlier keeps its own choice. The ARN and year are copied onto the invoice when you tick it, so a new LUT next year never changes an old invoice.</p>
<p>Under the box:</p>
<ul>
  <li><b>Have a LUT?</b> appears when no LUT is saved. It explains why to file one (no tax to pay and wait for), and links to <a href="gst-basics.html#lut">how to file it</a> (form GST RFD-11, free, once a financial year). You can still tick the box if you have a LUT and have not added it yet; the declaration then prints without the ARN.</li>
  <li><b>⚠ Your saved LUT is for FY …</b> appears when the saved LUT is for another year than the invoice date. File the new year's LUT and update Settings.</li>
</ul>
<p><b>No LUT box?</b> Then the app does not see this invoice as an export. A note says why, with a button to fix it:</p>
<ul>
  <li><b>Export under LUT? First set the client's country.</b> You are billing in a foreign currency, but the client is saved in India (the client form starts on India). Click ${ui("Set the client's country")} and choose their country.</li>
  <li><b>Export under LUT? Place of supply is …</b> The client is abroad, but Place of supply is an Indian state. Click ${ui('Make it an export')} to set it back to <b>Outside India (export)</b>.</li>
  <li><b>Export under LUT? GST is turned off on this invoice.</b> The <b>Charge GST on this invoice</b> tick in ${ui('Customise')} switches GST off for the whole invoice, which hides the LUT too. Click ${ui('Turn GST on')}; under the LUT the tax is still 0.</li>
</ul>
<p>The tick also decides the GST returns and the e-invoice: SEZ invoices go in GSTR-1 as <b>SEZ without payment</b> (SEWOP) or <b>with payment</b> (SEWP), and the e-invoice file uses EXPWOP / SEZWOP or EXPWP / SEZWP. Exports abroad go in Table 6A of the GSTR-1 file, with the shipping bill number, date and port code from <a href="#export-details">Export details</a>; for an invoice without them, add them on the portal after uploading, see <a href="gst-returns.html#top-bar">the warnings above the tabs</a>. A client ticked <b>Deemed export</b> goes in GSTR-1 as DE and in the e-invoice file as DEXP. The E-Way Bill file uses 0% rates under a LUT. More on export invoices: <a href="gst-basics.html#export-invoice">What to print on an export or SEZ invoice</a>.</p>
</section>

<section id="export-details">
<h3>Export details: shipping bill, ports and packing</h3>
<p>For a client abroad, <b>Export details</b> appears in Invoice Details. Click it to open. Every box is optional, and only what you fill in prints, with the order details (in the Tally style design, in its reference boxes).</p>
<div class="table-wrap"><table>
  <tr><th>Box</th><th>For example</th></tr>
  <tr><td>Shipping bill no. and date</td><td>1234567, from the shipping bill your customs agent files</td></tr>
  <tr><td>Port code</td><td>INNSA1 (Nhava Sheva), the 6-character code of the port of export</td></tr>
  <tr><td>Port of loading, Port of discharge</td><td>Nhava Sheva, Jebel Ali</td></tr>
  <tr><td>Country of origin, Final destination</td><td>India, United Arab Emirates</td></tr>
  <tr><td>Incoterms</td><td>FOB, CIF, EXW and the others are offered; you can type your own, such as <i>FOB Mumbai</i></td></tr>
  <tr><td>No. of packages, Net weight, Gross weight</td><td>12 cartons, 480 kg, 520 kg: a short packing list on the invoice</td></tr>
</table></div>
<p>Your <b>IEC</b> (Import Export Code) prints with them when it is saved in <a href="settings.html#lut">Settings, Business</a>.</p>
<p>The shipping bill no., date and port code go into Table 6A of the GSTR-1 file when all three are filled and look right (up to 7 digits, a 6-character port code). Otherwise the invoice still goes in Table 6A, and you add them on the portal. Exports of services need none of them.</p>
<p><b>Freight and insurance</b> on a CIF invoice: add each as its own line (type <i>Freight</i> or <i>Insurance</i> in the Item box with the amount as the rate), or rename the ${ui('Delivery charges')} line.</p>
</section>

<section id="ship-to">
<h3>Ship to: a different delivery address</h3>
<p>Under <b>More client details</b> on the Billed To card, <b>Ship to same as bill-to address</b> is ticked to start, so the invoice has only a BILL TO block. When the goods go somewhere else, such as a site, a warehouse or the client's customer, untick it and fill in:</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to enter</th></tr>
  <tr><td>Shipping Address</td><td>The delivery address, warehouse or consignee location. Can run to two lines.</td></tr>
  <tr><td>Shipping City</td><td>The delivery city.</td></tr>
  <tr><td>Shipping PIN</td><td>The 6-digit delivery PIN.</td></tr>
  <tr><td>Shipping State</td><td>The delivery state. <b>Same as billing state</b> leaves it as the client's state.</td></tr>
</table></div>
<p>The invoice then prints a separate <b>SHIP TO</b> block beside BILL TO.</p>
<div class="note info"><strong>The ship-to state does not change the tax</strong>
<p>CGST + SGST or IGST follows <b>Place of Supply</b>, not the shipping state. If the delivery is in another state, set Place of Supply too. For "bill to one party, ship to another" sales, ask your CA which state is the place of supply.</p></div>
</section>

<section id="order-details">
<h3>Order, dispatch and reference details</h3>
<p>At the bottom of Invoice Details, click <b>More invoice details</b> to open a set of optional boxes, the ones a Tally invoice carries. You see the boxes your <a href="settings.html#business-type">business type</a> uses, and any you filled on an earlier invoice: a freelancer gets the service period and the client's order number, a wholesaler gets the vehicle and dispatch boxes. ${ui('Show … more boxes')} opens the rest for this invoice. While closed it says how many are filled. It opens by itself when you have named fields of your own.</p>
<div class="table-wrap"><table>
  <tr><th>Box</th><th>For example</th></tr>
  <tr><td>Work details</td><td>Supply and installation of high mast lights, scope as per annexure</td></tr>
  <tr><td>Revision No</td><td>Rev-1, when you reissue a corrected quotation</td></tr>
  <tr><td>Vehicle No</td><td>TS09AB1234</td></tr>
  <tr><td>Service period from / to</td><td>The period a service bill covers, such as a monthly AMC. A warning appears if the end is before the start.</td></tr>
  <tr><td>Buyer's Order No and Order date</td><td>The client's purchase order (PO) or work order</td></tr>
  <tr><td>Reference No &amp; Date, Other references</td><td>Any other number your client wants quoted</td></tr>
  <tr><td>Delivery Note and Delivery note date</td><td>The delivery challan or note that went with the goods</td></tr>
  <tr><td>Dispatch Doc No, Dispatched through, Destination</td><td>LR or docket number, transporter such as VRL Logistics by road, and the destination town</td></tr>
  <tr><td>Mode / Terms of payment</td><td>30 days, NEFT</td></tr>
  <tr><td>Terms of delivery</td><td>Ex-works, door delivery, FOR destination</td></tr>
</table></div>
<p><b>Choose your own boxes.</b> Click ${ui('Settings')} on the Invoice Details card and tick the boxes you want under <b>Boxes in More invoice details</b>. ${ui('Use these for new invoices')} keeps the choice for this business; ${ui("Use my business type's boxes")} goes back. A box with something in it always shows, so nothing on an old invoice is hidden.</p>
<p>Only what you fill in prints. The <a href="invoice-options.html#style">Tally style</a> design shows them in its reference boxes, Boxed grid prints Work details on its own line, and the other designs list them under Bill To.</p>
<h3 id="own-fields">Your own fields</h3>
<p>Under the boxes, ${ui('Add a field')} adds a box you name yourself: an optician's <b>R SPH</b> and <b>L SPH</b>, a patient name, a job card number. Type the name on the left and the value on the right. A filled one prints with the details above; an empty one does not. The names stay for your next invoice, so you type them once, and the panel opens by itself while you have any. The bin removes a field.</p>
</section>

<section id="items">
<h2>Line Items</h2>
<p>One row for each thing you are selling. The amount for each row and the totals are worked out for you and shown in the preview.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to know</th></tr>
  <tr><td>Grip (⋮⋮)</td><td>Left of the Item box. Drag it to move the line up or down: see <a href="#move-lines">Moving lines</a>.</td></tr>
  <tr><td>Item</td><td>The item name. Typing searches your <a href="products.html">products</a> by name or HSN and shows up to five, with their HSN and price. The first one in the list is highlighted, so <kbd>Enter</kbd> picks it; <kbd>↓</kbd> <kbd>↑</kbd> move the highlight, or click one. To keep the name you typed when it matches a product, press <kbd>Esc</kbd> (or <kbd>↑</kbd> on the first one) and then <kbd>Enter</kbd>. Picking fills in the HSN, selling price, unit and GST rate, and links the row to the product so its stock is counted. With <a href="settings.html#price-levels">Price levels</a> on, a client on a level gets the product's price for that level instead, when it has one. You can also type any name that is not a product.</td></tr>
  <tr><td>HSN/SAC</td><td>The goods (HSN) or services (SAC) code. GST returns need it. For common codes the app knows the usual GST rate since 22 September 2025: from the fourth digit it shows the rate and the item type in green under the box, and if the row's GST is still 18% or 0% it is changed to match. Where the rate depends on the price, size or packing (clothes and shoes up to or above ₹2,500, cars and bikes by engine size, loose or packed food) it shows every possible rate and leaves your GST % alone. Always check it: see <a href="gst-basics.html#which-rate">GST basics: what rate do I charge?</a> Finding your code: see <a href="gst-basics.html#hsn-search">GST basics: HSN and SAC</a>. While the box is blank, up to three codes whose description matches words of the item name show under it (<b>Maybe 9401 7308</b>); point at one to see what it is, click it to fill it in. Nothing is filled in by itself.</td></tr>
  <tr><td>Qty</td><td>1 to start. Clicking the box selects the number, so typing replaces it. Decimals are fine, such as 2.5 kg. With the unit <b>NA</b> there is no quantity: the box shows "-" and the amount is the rate (for a service such as a setup fee). GSTR-1 reports such a line with unit NA and quantity 0, as the portal expects. On a row picked from a product whose stock is counted, <b>Stock N</b> shows under the box: the stock left before this invoice (on a box line, in the product's own unit, such as 120 Pcs; for a kit, how many its items make). It turns red when the row takes more than that. It is a warning only; the invoice still saves. Services and products without a stock figure show nothing.</td></tr>
  <tr id="free-qty"><td>Free</td><td>Only with <b>Free quantity (schemes)</b> turned on in <a href="settings.html#features">Settings → Features</a> (off to start). For schemes like 10 + 1: type the free units here and the billed ones in Qty. Free units have no value and no GST and are not in the totals, but they leave stock with the line (11 in all). The invoice prints a <b>Free</b> column next to Qty only when a line has free units. The GSTR-1 HSN summary and the e-way bill count billed + free units, as the goods that left; the e-invoice file reports them as FreeQty. Not on sales orders.</td></tr>
  <tr><td>Unit</td><td>From the list for Goods, Services or Mixed. A new row starts with the unit of the row above. ${ui('＋ Add custom…')} adds your own unit (up to 20 characters), marked ★ and kept in this browser for later invoices; ${ui('− Remove "unit"')} takes one away again. Invoices already made keep the unit they used. <b>NA</b> is for a service with no quantity (see Qty). With <a href="#size-billing">Size billing</a> on, <b>Sq.ft</b> makes the row a size row.</td></tr>
  <tr><td>Batch</td><td>Only with <a href="products.html#batches">Batch and expiry</a> turned on, on a product that tracks batches. Lists its batches with expiry and stock left, and starts on the one that expires first. An expired batch asks before it is sold. If the line (with any other line on the same batch) takes more than the batch has left, a note says <i>Only N left in batch X.</i> The bill still saves.</td></tr>
  <tr><td>MRP</td><td>Only while <a href="invoice-options.html#show-items">MRP column</a> is on under Customise. The product's MRP comes in when you pick it; change it or leave it blank. On a line in the product's <a href="products.html#alternate-units">second unit</a> (Box = 12 Pcs) it is the piece MRP × 12, and back in pieces the piece MRP again; an MRP you typed yourself stays. For information only: it never changes the rate, the GST or the total.</td></tr>
  <tr><td>Rate</td><td>Price for one unit. Without GST, unless <a href="#tax-inclusive">Prices include tax</a> is ticked.</td></tr>
  <tr><td>Discount</td><td>Opens with ${ui('+ Discount')} under the row. A discount on this row, as an amount or a percentage. See <a href="#discounts">Discounts</a>. Hidden when <b>Discount column</b> is off under Customise.</td></tr>
  <tr><td>GST %</td><td>0, 0.1, 0.25, 1.5, 3, 5, 18 or 40%, then <b>12% (old)</b> and <b>28% (old)</b> at the end of the list, plus any rates you added in <a href="settings.html#tax-rates">Settings, Invoices, Your own tax rates</a>. ${ui('Custom…')} takes any rate from 0 to 100, up to two decimals. New rows start at 18%. Since 22 September 2025 most goods are at 5%, 18% or 40%; 12% and 28% stay for older invoices. <span id="old-rate-note">On an invoice dated on or after the change, a yellow note under the line says so: 12% on goods from 22 September 2025 ("12% was removed for goods from 22 Sep 2025. Check the rate for this item."), and 28% from 1 February 2026. A line with a SAC code (starting 99) at 12% gets no note, since some services may still be at 12%. The note never stops you saving, and a rate already on a saved product or invoice is never changed.</span> Which rate applies to your item: see <a href="gst-basics.html#which-rate">GST basics: what rate do I charge?</a> Hidden when there is no GST on the invoice. Outside India the label is your country's tax, such as VAT %.</td></tr>
  <tr><td>Cess %</td><td>Compensation cess, for tobacco, cars, coal and the like. Hidden until you turn on <b>GST Cess % column</b> under Customise. From 1 February 2026 compensation cess is nil on all goods (Notification 03/2025): a line with cess on an invoice dated then or later gets a yellow note saying so. It does not stop you saving.</td></tr>
  <tr><td>Amount</td><td>At the right end of each row, under the boxes: the row's amount after its discount, worked out for you (not typed). With GST it reads <b>With GST</b> and includes the row's GST; point at it to see the value before GST and the GST. It is the same figure the totals add up.</td></tr>
  <tr><td>Bin</td><td>The red bin beside the amount removes the row. The last remaining row cannot be removed. A message <b>Line 2 removed</b> shows with ${ui('Undo')}, which puts the row back where it was (while the invoice is open). <kbd>Ctrl</kbd> + <kbd>Delete</kbd> removes the row the cursor is in, the same way.</td></tr>
</table></div>
<h3>Buttons under the rows</h3>
<ul>
  <li>${ui('+ Add description')} under a row opens a box for a longer note, such as a model number, size or what the work covered. It prints under the item name.</li>
  <li id="serial">${ui('+ Serial / IMEI')} opens a box for the serial numbers or IMEI of what you sell on that row: one or more, with a comma or a new line between them. They print under the item as <b>S/N: …</b>, and <a href="reports.html">Reports</a> finds the invoice from a serial no. (as it finds the purchase bill), as does the Invoices search. The button shows once you tick <b>Serial no. / IMEI on each line</b> under <a href="#line-extras">While adding items</a>, or after you have used it once; a row without one prints nothing.</li>
  <li>${ui('Add Item')} adds a row and puts the cursor in it. So does pressing <kbd>Enter</kbd> in the last row once it has something in it, or <kbd>Ctrl</kbd> + <kbd>Enter</kbd> anywhere.</li>
  <li><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>D</kbd> copies the row the cursor is in, just below it (the last row when the cursor is in none).</li>
  <li>${ui('Delivery charges')} adds a delivery line: see <a href="#delivery-charges">Delivery charges</a>.</li>
</ul>
<section id="line-extras">
<h3>What shows while adding items</h3>
<p>The options around the lines follow your <a href="settings.html#business-type">business type</a>. A freelancer does not see ${ui('Delivery charges')}, <b>Received now</b> or <b>Prices include tax</b>; a service or repair shop does not see ${ui('Delivery charges')}. One you used on an earlier invoice stays.</p>
<p>To change this, click ${ui('Customise')}, open <b>Items &amp; totals</b> and tick what you need under <b>While adding items</b> (<b>Prices include tax</b> is just above it). Your ticks are kept for the next invoices of this business.</p>
</section>
<section id="move-lines">
<h3>Moving lines</h3>
<p>Each line has a grip (⋮⋮) left of its Item box. Drag it up or down with the mouse or a finger: the line fades and a blue line shows where it will land. Let go to drop it there; <kbd>Esc</kbd> while dragging puts it back. Near the top or bottom of the form, the form scrolls by itself.</p>
<p>From the keyboard: <kbd>Tab</kbd> to the grip, then <kbd>Alt</kbd> + <kbd>↑</kbd> or <kbd>Alt</kbd> + <kbd>↓</kbd> moves the line one place; the grip keeps the focus, so you can press it again.</p>
<p>The line takes everything with it: its description, batch, discount, kit, delivery charge and the hints under it. The invoice, its PDF and its print list the lines in the new order, and saving keeps it. ${ui('Undo')} after removing a line still puts it back.</p>
</section>
<section id="line-fields">
<h3>Fields on invoice lines</h3>
<p>Size, colour, pack, warranty: any detail you want on each item line. Make the fields once in <a href="settings.html#your-fields">Settings → Your fields</a> (place <b>Invoice lines</b>); each line then has a small box for each of them, under the line. Until you make one, the lines look as before.</p>
<ul>
  <li>A box can be text, long text, a number, a date, a pick from your list, or Yes / No.</li>
  <li>The values print under the item name in small text, such as <b>Size: M · Colour: Red</b>, in every design, the thermal receipt too. A field with <b>Print on invoices</b> off is kept on the invoice but not printed; an empty box prints nothing.</li>
  <li>A field marked <b>Required</b> must be filled on every line with an item before a new invoice saves, prints or goes on WhatsApp. The message names the line, such as <i>Line 2 (Cotton shirt): Fill in Size</i>.</li>
  <li>A field marked <b>From the product</b> is also on the product form in <a href="products.html">Products</a>, under <b>For invoice lines</b>. Picking that product on a line (or scanning its barcode) fills the line's empty boxes; change them on the line as you need. Picking another product changes the values the first one filled in, not the ones you typed.</li>
  <li>A field can be limited to some document types or some companies; it then shows only there. Lines of a services invoice and the delivery charges line have none.</li>
  <li>The invoice keeps what it printed: renaming or deleting a field later does not change an invoice already saved. A duplicate, a conversion (quotation, proforma or challan to an invoice), a credit note made from an invoice and a recurring invoice carry the values with them.</li>
  <li>The Invoices search finds an invoice by these values too.</li>
</ul>
<p>Your fields only record and print: they never change the GST, the totals or the stock.</p>
</section>
<h3 id="line-hints">Hints under a row</h3>
<ul>
  <li><b>Last billed to them at ₹Y on 12 Nov · Use</b>: under a product you picked, when you have sold it to this client before (same unit and currency). Click ${ui('Use')} to put that rate on the row. Your latest sale to them counts; cancelled invoices and quotations do not.</li>
  <li><b>Past prices</b>: under a product you picked, click it to see its last 5 sale prices (date, client, quantity, rate). This client's sales come first, in bold. Click ${ui('Use')} to put that rate on the row. To hide the link, turn off <b>Past sale prices</b> in ${ui('Settings')}, Features, Invoice screen.</li>
  <li><b>Stock N</b> under Qty, red when the row takes more (see Qty above).</li>
  <li><b>Maybe 9401</b> under a blank HSN box: codes to click (see HSN/SAC above).</li>
  <li><b>Not in your Products. Save it to Products</b>: under a name that is none of your products. Click it and a small window opens with the name, HSN, selling price, GST % and unit from the row; add the <b>Stock in hand</b> and the <b>Purchase price</b> if you like (both optional; a SAC code saves a service, with no stock), then ${ui('Save product')}. This row is not linked to the new product, so this invoice does not take it out of stock.</li>
</ul>
<ol class="steps">
  <li><strong>Type the item</strong>Start typing in <b>Item</b> and pick your product from the list.</li>
  <li><strong>Set the quantity</strong>Click <b>Qty</b> and type the number. Check the unit.</li>
  <li><strong>Check the rate and GST</strong>They come from the product. Change them for this invoice if needed; the product itself is not changed.</li>
  <li><strong>Next row</strong>Press <kbd>Enter</kbd> to add the next row, and repeat.</li>
</ol>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>No product list appears while typing.</b> The product is not saved yet, or its name is spelt differently. Add it on the <a href="products.html#add-product">Products</a> screen, or just type the row by hand.</p>
<p><b>The GST rate changed by itself.</b> You typed an HSN/SAC code the app knows, and the row was still on 18% or 0%. Pick the right rate from the list.</p>
<p><b>The green hint shows two or three rates.</b> That item's rate depends on its price, size or packing, so the app does not pick one. Choose the rate that fits your item.</p>
<p><b>Enter picked a product, but I wanted my own name.</b> Press <kbd>Esc</kbd> to close the list first, then <kbd>Enter</kbd>.</p>
<p><b>A column such as HSN or Discount is missing.</b> It is turned off under ${ui('Customise')}, in <a href="invoice-options.html#show-items">Items table</a>.</p></div>
</section>

<section id="delivery-charges">
<h3>Delivery charges</h3>
<p>${ui('Delivery charges')} adds one <b>Delivery charges</b> line with SAC 996812. Type the amount in its <b>Rate</b>. The button goes away once the line is there; remove the line with its bin to add it again.</p>
<ul>
  <li>Delivery that comes with the goods is a <i>composite supply</i>, taxed like the goods, so the line starts at the highest GST rate among the goods on the invoice (18% if there are none). A note under the buttons says so. Change its GST % if your delivery is a separate service.</li>
  <li>It counts in the total and in GST returns, and never touches stock.</li>
  <li>Picking a product in its Item box turns it into an ordinary product line.</li>
</ul>
</section>

<section id="tax-inclusive">
<h3>Prices that already include GST</h3>
<p>If your rates already include GST, such as an MRP or a counter price, tick <b>Prices include tax</b> at the top of the Line Items card. The box only shows when the invoice charges GST.</p>
<p>The GST is then worked out backwards from each rate: a ₹1,180 item at 18% is ₹1,000 taxable value plus ₹180 GST. The printed Subtotal is the value before tax, so Subtotal + tax = Total, and the client pays exactly the price you typed.</p>
<p><b>Print rates before GST</b> is in the Line Items card's ${ui('Settings')} once it is ticked. Tick it and the Rate column prints each price without GST (₹13.25 at 18% prints as ₹11.23), so Qty × Rate matches the Amount on the invoice. Only the printing changes: the GST and the total stay exactly the same.</p>
</section>

<section id="discounts">
<h2>Discounts</h2>
<p>There are two kinds, and they do different things to the GST.</p>
<h3>On a line (before tax)</h3>
<p>Click ${ui('+ Discount')} under the row. Once one row has a discount, every row shows the box; to keep it open always, tick <b>Show the Discount box on every line</b> in the Line Items card's ${ui('Settings')}. In the <b>Discount</b> box, type the amount and choose ₹ or % in the small list beside it. For a ₹ amount, a second list chooses what it comes off:</p>
<div class="table-wrap"><table>
  <tr><th>Choice</th><th>Means</th><th>Example: 10 pcs at ₹100, 18% GST, discount 50</th></tr>
  <tr><td>Net</td><td>₹ off the row's total (quantity × rate). The default.</td><td>₹50 off ₹1,000: taxable ₹950</td></tr>
  <tr><td>Unit</td><td>₹ off each unit.</td><td>₹50 × 10 = ₹500 off: taxable ₹500</td></tr>
  <tr><td>W/Tax</td><td>₹ off the total including tax, so the client's total drops by exactly that much.</td><td>₹50 off ₹1,180: taxable about ₹957.63</td></tr>
</table></div>
<p>A % discount is a percentage of the row (at most 100%). A discount can never be more than the row itself. This is the GST-correct way to give a discount, because it comes off before tax and lowers the GST too.</p>
<h3>On the whole bill: after GST or before GST</h3>
<p>Under the items, click ${ui('+ Discount on the whole bill')}. <b>Discount on total (whole bill)</b> takes an amount (fixed) or a percent. A third list says when it comes off:</p>
<div class="table-wrap"><table>
  <tr><th>Choice</th><th>Means</th><th>Example: ₹10,000 of goods at 18% GST, discount ₹1,000</th></tr>
  <tr><td>After GST (cash discount)</td><td>The default. Taken off the total after tax: the GST stays the same and the GST returns are not changed. Prints as <b>Discount on total</b> above the total. A percent is a % of the total with GST.</td><td>₹10,000 + ₹1,800 GST − ₹1,000 = ₹10,800</td></tr>
  <tr><td>Before GST (trade discount)</td><td>Shared over the lines in proportion to their value (after any line discount), and GST is worked out on what is left. The taxable value, CGST/SGST or IGST, cess, GSTR-1 and the HSN summary all use the reduced value. Each line's part shows in its <b>Disc.</b> column, and the total shows <b>Trade discount (before GST)</b>. A percent is a % of the value before GST.</td><td>₹9,000 + ₹1,620 GST = ₹10,620</td></tr>
</table></div>
<p>The parts are worked out to the paisa and always add up to the discount exactly. On a bill whose prices include tax, a Before GST discount comes off the prices as typed (GST included), and the GST is then worked out again on what is left. The choice is remembered for your next invoice. Invoices saved before keep their own choice (After GST), so their totals never change. A Delivery charges line shares in a Before GST discount like the goods. Before GST applies only while GST is charged: on a bill of supply the discount comes off the total. Leave the amount at 0 for no discount.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>The GST did not go down after a discount.</b> The whole-bill discount is set to After GST. Choose <b>Before GST (trade discount)</b> in the list beside it, or use a line discount.</p></div>
</section>

<section id="received-now">
<h2>Payment received with the invoice (Received now)</h2>
<p>For a cash sale, or any sale paid on the spot, record the payment while you make the invoice. Under the items, on a Tax Invoice, Bill of Supply or Composition Bill:</p>
<ol>
  <li>Type the amount in <b>Received now</b>, or click ${ui('Full')} to fill in the balance of the invoice (the total, less any TDS the client deducts).</li>
  <li>Choose how it was paid: Cash, UPI, Bank transfer, Cheque, Card or Other. The last choice is offered first next time, unless <a href="settings.html#new-invoice">Settings, New invoice starts with</a> names one.</li>
  <li>Save the invoice.</li>
</ol>
<p>Saving records the payment on the invoice exactly as ${ui('₹')} on the Dashboard does: dated with the invoice date, with its receipt in <a href="receipts.html">Receipts</a>. The invoice becomes <b>Paid</b>, or <b>Partly paid</b> for part of it. A <b>Cash</b> payment also goes into the <a href="cash-book.html#from-elsewhere">Cash book</a>, once.</p>
<p>Saving again, by hand or by auto-save, never adds a second payment: the same one is changed to the new amount or way paid. Clearing the amount removes the payment and its receipt. More than the balance is kept as the client's credit.</p>
<p><strong>Paid two ways (split):</strong> if the customer pays part in cash and part by UPI, type the first part in <b>Received now</b>, click ${ui('Split')}, and type the second part (${ui('Rest')} fills in what is left) with how it was paid. Each part is saved as its own payment with its own receipt, and a thermal receipt prints <b>Paid by: Cash 50.00, UPI 50.00</b>. ${ui('×')} removes the second part.</p>
<p><strong>The UPI QR asks for what is still due:</strong> the QR on the invoice is for the total less any TDS the client deducts, less what is already paid. With Rs 50 of a Rs 100 bill received in cash, scanning the QR asks for Rs 50. A fully paid invoice prints no QR. This also holds when you print an invoice later that has part payments.</p>
<p>An invoice that already has payments when you open it shows <b>Paid so far</b> instead; record or change its payments with ${ui('₹')} on the Dashboard. If the books are closed for the invoice's date, nothing is saved: neither the invoice nor the payment.</p>
</section>

<section id="bill-profit">
<h3>Profit on this bill</h3>
<p>Under the totals, a sales invoice shows <b>Profit on this bill</b>: the value before GST less what the goods cost you (each product's <b>Purchase price</b> on the Products page, times the quantity), with the margin as a percentage. It is shown on the screen only and never printed. Click ${ui('Hide')} if the customer can see your screen; the app remembers it, and ${ui('Show profit')} brings it back.</p>
<p>It shows once at least one item on the bill has a purchase price. Items with no purchase price count as costing nothing, and the line says how many there are, so fill in their purchase price for a true figure. Services cost nothing here. It is worked out in your own currency only.</p>
</section>

<section id="gst">
<h2>How GST is worked out</h2>
<p>You never choose between CGST, SGST and IGST. The app decides from your state and the place of supply (the client's state, unless you set Place of Supply):</p>
<div class="table-wrap"><table>
  <tr><th>Situation</th><th>Charged as</th></tr>
  <tr><td>Client in your state</td><td>CGST + SGST, half each</td></tr>
  <tr><td>Client in another state</td><td>IGST</td></tr>
  <tr><td>Within a Union Territory without a legislature (Chandigarh, Ladakh, Lakshadweep, Andaman and Nicobar, Dadra and Nagar Haveli and Daman and Diu)</td><td>CGST + UTGST</td></tr>
  <tr><td>SEZ client</td><td>IGST</td></tr>
  <tr><td>Client outside India (an export)</td><td>IGST, unless you set an Indian state as Place of Supply (goods delivered in India for a foreign buyer)</td></tr>
</table></div>
<p id="paisa-split">When the GST is an odd number of paise, the two halves cannot be equal. From version 1.10.88 CGST takes the half paisa up and SGST (or UTGST) the rest, so CGST + SGST is always exactly the GST in the total: tax ₹10.01 prints as CGST ₹5.01 and SGST ₹5.00. Each used to be rounded on its own (₹5.01 + ₹5.01), a paisa more than the total held. The CGST and SGST columns of the item table and the HSN/SAC summary follow the same rule: each row's CGST + SGST is that row's GST, and rows with an odd paisa give it to CGST and SGST in turn, so the columns add up to the totals exactly. Invoices saved before keep the figures they were saved with, also when you open and save them again.</p>
<p>If a state is blank, the first two digits of the GSTIN stand in for it. The preview shows <b>Intrastate (CGST + SGST)</b> or <b>Interstate (IGST)</b> next to the place of supply, so you can check it before saving. See also <a href="glossary.html#terms">the glossary</a> for these terms.</p>
<div class="note warn"><strong>Your own state must be set</strong>
<p>If your business state is blank in <a href="settings.html#company-details">Settings</a>, the app warns you once (<i>Set your business State in Settings</i>) and does not guess, because a wrong guess would charge the wrong tax on every invoice. See <a href="troubleshooting.html#state-missing">this fix</a>.</p></div>
</section>

<section id="reverse-charge">
<h2>Reverse charge</h2>
<p>Under reverse charge (RCM), the <em>buyer</em> pays the GST to the government instead of you, under section 9(3) or 9(4). Common cases are goods transport (GTA) services, legal services from an advocate, and supplies from an unregistered person to a registered one. Ask your CA whether it applies.</p>
<ol class="steps">
  <li><strong>Open the settings</strong>Click ${ui('Settings')} on the <b>Invoice Details</b> card.</li>
  <li><strong>Tick reverse charge</strong>Under <b>Compliance flags (India)</b>, tick <b>Reverse Charge applies (Section 9(3)/9(4)) — recipient pays GST</b>.</li>
  <li><strong>Check the preview</strong>The invoice now says <i>Reverse Charge: Yes</i> and prints a notice that the recipient pays the GST.</li>
</ol>
<p>The GST is still shown, so the buyer knows how much to pay, but it is <strong>not added to the total</strong>: the total is the taxable value only, and cess is not collected either. Every tax invoice and credit note prints Reverse Charge Yes or No, as the rules require.</p>
<p id="reverse-charge-line"><b>Reverse charge line</b>, in the same group, is on to start. Untick it and the line <i>Reverse Charge: No</i> is left off; an invoice under reverse charge still prints <i>Reverse Charge: Yes</i>, whatever the tick. GST Rule 46(p) asks a tax invoice to say whether reverse charge applies, so hide it only if your CA agrees.</p>
<div class="note warn"><strong>It is remembered</strong>
<p>Like every Customise option, the tick carries over to your next new invoice. Untick it when you are done.</p></div>
</section>

<section id="tds-tcs">
<h2>TDS and TCS</h2>
<p>Both are in the ${ui('Customise')} panel, for Indian businesses. They show unless your <a href="settings.html#business-type">business type</a> hides them; the switch is <b>TDS / TCS</b> in <a href="settings.html#features">Settings, Features</a>. An invoice that already has TDS or TCS keeps its box, so it can still be changed.</p>
<ul>
  <li><strong>TCS</strong>, tax <em>you collect</em> from the client, is added to the invoice total. See <a href="#tcs">TCS</a>.</li>
  <li><strong>TDS</strong>, tax <em>your client deducts</em> when paying you, is for information: the total does not change. See <a href="#tds">TDS</a>.</li>
</ul>
<p>Each has a section list and a <b>Rate %</b> box beside it. Picking a section fills in its usual rate; you can type another rate.</p>
<p>TDS is worked out on the value before GST, as CBDT Circular 23/2017 says when GST is shown separately. TCS under CGST section 52 is worked out on the net taxable value, and income-tax TCS (section 394 from 1 April 2026, 206C before) on the amount including GST. Who deducts what, and how to check it reached your PAN: see <a href="gst-basics.html#income-tax-tds">GST basics: TDS and TCS</a>.</p>
<ul>
  <li><strong>Purchase of goods</strong>: 393(1) Table Sl. 8(ii) from 1 April 2026 (194Q before; and 206C(1H) on invoices before April 2025) only applies above ₹50 lakh a year with that client. The app adds up what you have already billed the client this financial year, and charges only the part above ₹50 lakh.</li>
  <li><strong>Every other section</strong>, such as contract work, professional fees or CGST section 52, applies from the first rupee. Tick it only when the rules say it applies to this client.</li>
</ul>
<p>Invoices with TDS or TCS are listed in <a href="reports.html#tds-tcs">Reports, TDS &amp; TCS</a>, where you also tick off each TDS certificate, and summed in <a href="gst-returns.html#tds-tcs">the GST Returns TDS / TCS tab</a>. A client deducted TDS you did not put on the invoice? Record it with the payment: see <a href="dashboard.html#payment-tds">TDS when recording a payment</a>. Have your CA confirm which sections and rates apply to you.</p>
</section>

<section id="tcs">
<h3>TCS: tax collected at source</h3>
<p>Tick <b>TCS — Tax Collected at Source</b> (marked <i>Adds to invoice total</i>), then pick the section. The list follows the invoice date: from <b>1 April 2026</b> the sections of the <b>Income-tax Act, 2025</b> (section 394, with its Table serial number, as the TCS return needs), with the rates of the Finance Act, 2026:</p>
<div class="table-wrap"><table>
  <tr><th>Section (from 1 April 2026)</th><th>Was</th><th>Starting rate</th></tr>
  <tr><td>CGST 52 — E-commerce operator (GST, not income tax)</td><td>the same</td><td>0.5%, on the taxable value without GST</td></tr>
  <tr><td>394(1) Table Sl. 1 — Alcoholic liquor</td><td>206C(1), 1%</td><td>2%</td></tr>
  <tr><td>394(1) Table Sl. 2 — Tendu leaves</td><td>206C(1), 5%</td><td>2%</td></tr>
  <tr><td>394(1) Table Sl. 3 — Timber, other forest produce</td><td>206C(1)</td><td>2%</td></tr>
  <tr><td>394(1) Table Sl. 4 — Scrap</td><td>206C(1), 1%</td><td>2%</td></tr>
  <tr><td>394(1) Table Sl. 5 — Coal, lignite, iron ore</td><td>206C(1), 1%</td><td>2%</td></tr>
  <tr><td>394(1) Table Sl. 6 — Motor vehicle sold for more than ₹10 lakh</td><td>206C(1F)</td><td>1%</td></tr>
  <tr><td>394(1) Table Sl. 9 — Licence or lease of a parking lot, toll plaza, mine or quarry</td><td>206C(1C)</td><td>2%</td></tr>
  <tr><td>Custom rate</td><td></td><td>Type it</td></tr>
</table></div>
<p>Income-tax TCS is worked out on the amount including GST. An invoice dated before 1 April 2026 shows the 1961 Act's list (CGST 52, 206C(1) and Custom). TCS on sale of goods (206C(1H)) was removed from 1 April 2025 and has no place in the 2025 Act; invoices already made with it keep it, greyed out in the list. The TCS prints as its own line, for example <b>TCS (394(1) Sl. 4 @ 2%)</b>, and is added to the total.</p>
<p><b>Buyer without a PAN.</b> For a section 394 row, when the client has no GSTIN and no <a href="clients.html#client-form">PAN</a> saved (or the PAN is not valid), the rate goes up by itself to the higher rate of section 397(2)(b)(ii) of the 2025 Act (old 206CC): twice the usual rate, at least 5% and at most 20%. Scrap at 2% becomes 5%; a motor vehicle at 1% becomes 5%. A note under the boxes says <i>No PAN: higher TCS rate (s.397(2), old 206CC)</i>. Add the PAN to the client and the usual rate comes back. You can still type any rate. GST TCS (CGST 52), a custom rate and clients outside India are not changed. A saved invoice keeps the rate it was saved with.</p>
<p><b>Buyer's PAN on the bill.</b> An invoice with TCS prints the buyer's PAN under their name and address (the client's PAN, else the one in their GSTIN), or <b>PAN: not given</b>, as section 397(2)(h) asks; invoices without TCS do not show it.</p>
</section>

<section id="tds">
<h3>TDS: tax deducted at source</h3>
<p>Tick <b>TDS — Tax Deducted at Source</b> (marked <i>Buyer deducts; informational</i>), then pick the section your client deducts under. From <b>1 April 2026</b> the list has the sections of the <b>Income-tax Act, 2025</b>: section 393 with its Table serial number, which the client must quote in its TDS return (Form 140, the old 26Q). Your TDS certificate from the client is now <b>Form 131</b> (the old 16A).</p>
<div class="table-wrap"><table>
  <tr><th>Section (from 1 April 2026)</th><th>Was</th><th>Starting rate</th></tr>
  <tr><td>393(1) Table Sl. 8(ii) — Purchase of goods (buyer turnover &gt; ₹10 cr)</td><td>194Q</td><td>0.1%, only on the amount above ₹50 lakh a year</td></tr>
  <tr><td>393(1) Table Sl. 6(i) — Contractor, incl. manpower supply (individual / HUF)</td><td>194C</td><td>1%</td></tr>
  <tr><td>393(1) Table Sl. 6(i) — Contractor, incl. manpower supply (others)</td><td>194C</td><td>2%</td></tr>
  <tr><td>393(1) Table Sl. 6(iii) — Professional fees, director fees, royalty</td><td>194J</td><td>10%</td></tr>
  <tr><td>393(1) Table Sl. 6(iii) — Technical services, film royalty, call centre</td><td>194J</td><td>2%</td></tr>
  <tr><td>393(1) Table Sl. 2(ii) — Rent: land, building, furniture</td><td>194-I</td><td>10%, when rent is above ₹50,000 a month</td></tr>
  <tr><td>393(1) Table Sl. 2(ii) — Rent: plant, machinery, equipment</td><td>194-I</td><td>2%, when rent is above ₹50,000 a month</td></tr>
  <tr><td>393(1) Table Sl. 1(ii) — Commission / brokerage</td><td>194H</td><td>2%, above ₹20,000 a year</td></tr>
  <tr><td>393(1) Table Sl. 8(v) — E-commerce participant (the operator deducts)</td><td>194O</td><td>0.1%</td></tr>
  <tr><td>393(2) Table Sl. 17 — Payments to non-residents</td><td>195</td><td>Type it (rates in force, or the tax treaty rate)</td></tr>
  <tr><td>Custom section / rate</td><td></td><td>Type it</td></tr>
</table></div>
<p>An invoice dated before 1 April 2026 shows the 1961 Act's list (194Q, 194C, 194J, 194I, 194H, 194O, 195). A <b>new</b> invoice, or a copy of an old one, dated from 1 April 2026 moves a 1961 section to its new place by itself (194J becomes 393(1) Sl. 6(iii)). An invoice you saved keeps the section it was made with. The invoice prints, for example, <b>Less: TDS (393(1) Sl. 6(iii) @ 10%)</b>.</p>
<p>The thresholds above are when the client must deduct (for contract work, ₹30,000 for one payment or ₹1 lakh in the year; for professional fees, ₹50,000 in the year). Tick TDS only when it applies to this client; only purchase of goods is worked out against its ₹50 lakh by the app. TDS is worked out on the value <em>without</em> GST, as the CBDT circulars require when the invoice shows GST separately. The invoice shows <b>Less: TDS</b> and the <b>Net Receivable</b>, the amount you should actually receive. The invoice counts as paid once payments cover the total less the TDS. Have your CA confirm which section and rate apply to you.</p>
</section>

<section id="currency">
<h2>Billing in another currency</h2>
<p>If you bill clients abroad, you can make the invoice in their currency: US dollars, euros, pounds, dirhams and the other currencies of the countries the app supports.</p>
<h3>Where the currency box is</h3>
<p>A <b>Currency</b> box (for example <b>$ USD</b>) sits in the <a href="#details">Invoice Details</a> card, next to the dates, when any of these is true:</p>
<ul>
  <li><a href="settings.html#region">Settings, Region</a> is <b>International</b> or <b>Both / Auto</b>.</li>
  <li>The client's country is not India.</li>
  <li>The invoice is already in a currency other than rupees.</li>
</ul>
<p>If your Region is <b>India only</b> and you bill an Indian client in rupees, the box stays out of the way. It is always in ${ui('Customise')}, in <b>Look &amp; paper</b>.</p>
<p>Changing the currency changes every money symbol on the screen and in the preview at once. The Rate box of each line shows the symbol too, such as <b>Rate ($)</b>.</p>
<h3>Which currency a new invoice starts in</h3>
<ul>
  <li>A client you saved with a <b>Preferred currency</b> gets that currency.</li>
  <li>A client abroad without one gets their country's currency (a UK client gets pounds). For the country <b>Other</b>, the last foreign currency you used is picked.</li>
  <li>An Indian client gets rupees. Before, the app kept whatever the last invoice used, so after a dollar invoice the next Indian client was billed in dollars too.</li>
  <li>When you save, the currency is remembered on the client, so the next invoice for them starts the same way.</li>
</ul>
<h3>The exchange rate</h3>
<p>For any currency other than rupees, a second box asks <b>1 USD = ? INR</b>. Type how many rupees one unit was worth on the invoice date, such as 84.10. Use your bank's rate for that day or the RBI reference rate. The app does not fetch rates from the internet.</p>
<figure><img src="assets/img/invoice-currency.png" alt="The Currency box set to $ USD, the rate box 1 USD = ? INR filled in with 84.2, and the total in rupees shown below." loading="lazy" style="max-width:min(480px,100%)"><figcaption>A US dollar invoice: the currency, the rate for the invoice date, and the total in rupees under them.</figcaption></figure>
<ul>
  <li>Under the boxes the app shows the invoice total in rupees, for example <b>≈ ₹84,100.00 in all</b>.</li>
  <li>The rate is saved with the invoice. GST returns, reports, the Dashboard and income tax turn the invoice into rupees with this rate, never with today's, so a return you filed last month gives the same figures today.</li>
  <li>The rate you last typed for a currency shows in grey in the box as a reminder. It is not filled in for you, because rates change every day.</li>
  <li>If you leave the rate empty, a warning says so. The GST returns screen then lists the invoice as an error and will not make the GSTR-1 file until you add the rate.</li>
</ul>
<h3>What prints on the invoice</h3>
<ul>
  <li>An <b>EXCHANGE RATE</b> line, such as <i>1 USD = 84.1000 INR</i>. Turn on <a href="print-settings.html#dual-currency">Print Settings, Dual currency display</a> to add the rupee total to that line: <i>1 USD = 84.1000 INR · Total ₹84,100.00</i>.</li>
  <li>The UPI QR code is left off: UPI only takes rupees. If your payment account has an <a href="settings.html#paid-from-abroad">online payment link</a> (PayPal, Wise, Payoneer), it prints instead as <b>PAY ONLINE</b>.</li>
  <li>The currency decides the money symbol, not the tax. A client outside India is an export whatever currency you bill in; see <a href="gst-basics.html#exports">Exports</a> and <a href="gst-basics.html#lut">LUT</a>.</li>
</ul>
</section>

<section id="terms-notes">
<h2>Terms &amp; Conditions, notes and a private note</h2>
<p>The last card holds the <b>Terms</b> that print at the foot of the invoice, <b>Notes / Remarks</b> for the client, a <b>Private note</b> only you see, and <a href="#extra-pages">Additional pages</a>. Each opens on click. Closed, the line under the title says what is in it: the template and how many lines for the terms (<i>Standard (5 lines)</i>), the first words of a note, or <i>none</i>. <i>not printed</i> is added when its Print box is unticked.</p>
<h3>Terms</h3>
<p>A text box with a small toolbar: <b>B</b>, <i>I</i>, <u>U</u>, ${ui('• List')}, ${ui('1. List')}, ${ui('H')} for a heading, ${ui('¶')} for a normal paragraph, ${ui('🔗')} to turn the selected words into a link, and ${ui('✕')} to clear formatting. You can paste from Word or Google Docs.</p>
<ul>
  <li><b>Insert preset (by business type)</b> fills in India-specific starter wording: Generic SME / Trader, Freelancer / Consultant, Manufacturer / Wholesale, Retail Shop, Restaurant / Café, IT / Software Services, Construction / Contractor, Medical / Healthcare, Educational Services / Coaching, Transport / Logistics, Real Estate / Rental Invoice, E-commerce Seller, or Export / International (LUT). <b>— Start from blank —</b> empties the box. If you already have terms, you are asked once (<i>Replace current Terms?</i>); later swaps in the same browser session happen without asking. Edit the wording freely afterwards. The list keeps showing the business type you picked; once you change the text it reads, for example, <b>Retail Shop (edited)</b>.</li>
  <li><b>Load saved template</b> uses one of <a href="settings.html#terms">your saved templates</a>. It only shows when you have saved one. A brand-new invoice starts with the terms you picked last, from this list or the one above. The list keeps showing the template you loaded; once you change the text it adds <b>(edited)</b> to its name. Both lists keep showing your choice side by side; <b>(edited)</b> goes on the one you used last. The choice is saved with the invoice, so it shows again when you open the invoice later.</li>
  <li><b>Save your own terms</b>: type or change the terms, then click ${ui('Save these terms for later')} under the box and give them a name. From then on they are in <b>Load saved template</b> on every invoice. If you changed a saved template, ${ui('Update "name"')} puts the new wording into it instead. The terms you pick or save on a new invoice are also what this business's next one starts with; on a saved invoice, ${ui('Use for new invoices')} does the same. Invoices already made keep their own terms.</li>
</ul>
<h3 id="spelling">Spelling help</h3>
<p>While you type an item name, a description, terms or a note, a misspelled word gets a wavy red underline. Right-click the word and choose the right spelling, or add it to the dictionary. In a one-line box the underline goes when you leave the box; click in it again to see it. Names, addresses, GSTINs, codes and numbers are not checked.</p>
<p>The checking is done by Windows (or your browser), in the languages added in Windows <b>Settings &rarr; Time &amp; language &rarr; Language &amp; region</b>. No underline at all? In Edge, look at <b>Settings &rarr; Languages &rarr; Check spelling</b>.</p>
<h3>Notes / Remarks (optional)</h3>
<p>Prints on the invoice under the terms, for the client: project details, special instructions, a thank-you. It has the same toolbar as Terms.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>Terms or notes do not print.</b> Check <b>Terms &amp; Conditions</b> and <b>Notes / Remarks</b> are ticked under ${ui('Customise')}, in <a href="invoice-options.html#show-footer">Footer</a>. Thermal receipts never print terms.</p>
<p><b>A saved invoice got my new terms.</b> It does not: the terms picked last only fill a brand-new blank invoice. A saved invoice keeps its own terms.</p></div>
</section>

<section id="terms-layout">
<h3>Terms layout: Compact or Formatted</h3>
<p>In the Terms &amp; notes card's ${ui('Settings')}, <b>Terms layout</b> chooses how the terms and notes print:</p>
<div class="table-wrap"><table>
  <tr><th>Choice</th><th>Prints</th><th>Good for</th></tr>
  <tr><td>Compact</td><td>Small footer text, to save paper</td><td>Standard boilerplate terms on goods invoices</td></tr>
  <tr><td>Formatted</td><td>Larger, readable paragraphs with lists kept</td><td>Long service terms, scope and payment schedules</td></tr>
</table></div>
<p>Until you choose, the layout follows <a href="print-settings.html#terms-page">Print Settings</a>, and a <b>Services</b> invoice starts as Formatted.</p>
</section>

<section id="private-note">
<h3>Private Note (not shown on invoice)</h3>
<p>Click <b>Private note</b> in the last card. The yellow box is only for you, such as <i>Client asked for 15-day credit, follow up on 20th, referred by Ravi</i>. It is saved with the invoice but never prints or goes to the client. On the Dashboard, a yellow note icon next to the client shows it.</p>
</section>

<section id="extra-pages">
<h2>Additional Pages / Sections</h2>
<p>Extra pages printed <em>after</em> the invoice, such as a scope of work, a delivery timeline, a warranty card or a price breakup. Each section prints as its own page in the PDF.</p>
<ol class="steps">
  <li><strong>Add a section</strong>Click <b>Additional pages / sections</b> in the last card to open it, then ${ui('Add Section')}.</li>
  <li><strong>Give it a title</strong>For example <i>Scope of Work</i> or <i>Delivery Timeline</i>. It prints as the page heading.</li>
  <li><strong>Write or paste the content</strong>Type, or paste formatted text, lists and tables from Word or Google Docs; the formatting is kept.</li>
  <li><strong>Order them</strong>The up and down arrows move a section. The red bin removes it.</li>
</ol>
<div class="note warn"><strong>Removing a section is immediate</strong>
<p>The bin does not ask first and there is no undo. Copy the text somewhere before you remove a section you may need again.</p></div>
<p>Extra pages do not print on thermal receipts. Each section is fitted onto one page, so very long content comes out squeezed: split a long annexure into two or more sections.</p>
</section>

<section id="preview">
<h2>The live preview</h2>
<p>The <b>Live preview</b> on the right shows the invoice exactly as it will print, with the paper size, style and options you chose, and updates as you type. It opens fitted to the width of its space, so the amounts on the right are never cut off, and stays fitted when the window or the paper size changes; ${ui('Fit')} is lit while it does. ${ui('−')} and ${ui('+')} zoom out and in (30% to 200%) and switch fitting off until you click ${ui('Fit')} again. The choice is remembered.</p>
<ul>
  <li>A cancelled invoice shows CANCELLED across it; a proforma shows a faint ESTIMATE.</li>
  <li>On a thermal paper size the preview is a narrow receipt.</li>
  <li>${ui('Full view')} opens the whole page in the <a href="dashboard.html#print-preview">print preview</a> window, with ${ui('Print')} and ${ui('Download PDF')}.</li>
  <li>To give the form more room, click ${ui('Hide Preview')} in the toolbar.</li>
</ul>
<p>If something prints differently from the preview, see <a href="troubleshooting.html#missing-on-pdf">Something is missing from the PDF</a>.</p>
</section>

<section id="before-saving">
<h2>What must be filled in</h2>
<p>A new invoice needs a <b>client name</b> and <b>at least one item</b> with a name, a quantity and a rate. Otherwise ${ui('Save')}, ${ui('Save PDF')} and ${ui('Print')} stop with <i>Add a client name before saving.</i> or <i>Add at least one item with a quantity and rate before saving.</i> Click the amber <b>Draft — click to complete</b> badge in the toolbar to jump to what is missing. A <a href="#line-fields">field on invoice lines</a> marked Required must be filled too.</p>
<p>This is so a blank invoice never takes an invoice number: GST expects numbers without gaps.</p>
</section>

<section id="save-download">
<h2>Save PDF</h2>
<p>${ui('Save PDF')} (or <kbd>Ctrl</kbd> + <kbd>P</kbd>) does all of this in one go:</p>
<ol>
  <li>Saves the invoice, giving a new invoice its number, and counts it as printed once more.</li>
  <li>Downloads the PDF, showing that saved number, named after the type and number, such as <code>INV_INV-2026-27-0001.pdf</code>.</li>
  <li>Uploads it to Google Drive, if you have connected Drive in <a href="settings.html#google-drive">Settings</a>.</li>
  <li>Prints it, if auto-print is on in <a href="print-settings.html#auto-print">Print Settings</a> or for this client.</li>
</ol>
<p>Saving takes the items out of stock, for rows picked from your products; saving again after changing a quantity moves only the difference, a credit note puts stock back, and a quotation or proforma moves none (see <a href="products.html#stock">How stock is counted</a>). If stock runs low (5 or fewer) or out, you are told.</p>
<p>The PDF goes to your Downloads folder (wherever your browser saves downloads). The app can also keep a copy of every PDF in your books folder: see <a href="#pdf-copies">Keeping a copy of every PDF</a>. If you change an invoice after downloading it, download it again. To download many at once, tick them on the Dashboard and use ${ui('One merged PDF')} or ${ui('Separate PDFs (ZIP)')} (see <a href="dashboard.html#bulk">Ticking several invoices</a>).</p>
<p>Long invoices are split between rows, never through a row, and the signature and stamp are never cut across a page break: if they would be, the whole footer moves to the next page.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Failed to generate PDF."</b> See <a href="troubleshooting.html#print-blocked">Print does nothing, or "Print failed"</a>.</p></div>
</section>

<section id="pdf-copies">
<h2>Keeping a copy of every PDF</h2>
<p>The first time you download or share a PDF after updating to version 1.10.90, a small window asks <b>Where should your invoice PDFs go?</b></p>
<ul>
  <li><strong>Downloads folder only</strong> (the default): find them in your Downloads folder. Nothing extra is kept.</li>
  <li><strong>Also keep a copy in my books folder</strong>: each PDF is also kept in the <code>Saved Invoices</code> folder next to your books, by company, year and month, such as <code>Saved Invoices\\DiceCodes\\2026\\12 December\\INV-0042.pdf</code>.</li>
</ul>
<p>Closing the window keeps the PDF in Downloads only, and it asks again next time. Change it any time in Settings, ${ui('Print &amp; PDF')}, <b>Invoice PDFs</b>. Each business has its own choice.</p>
<p>With copies on, a copy is kept for ${ui('Save PDF')}, ${ui('Print')}, the WhatsApp buttons, <b>Download PDF</b> on the invoice list and ${ui('Separate PDFs (ZIP)')} (not ${ui('One merged PDF')}). Saving an invoice you downloaded or printed before replaces its copy, and cancelling it marks the copy <b>CANCELLED</b> (see <a href="dashboard.html#cancel">Cancelling an invoice</a>). Copies made by older versions, in a folder for each client, stay where they are.</p>
<p>The daily backups leave <code>Saved Invoices</code> out, so they stay small: the PDFs can be made again from your books at any time. Settings, ${ui('Data &amp; Backups')}, <a href="backup.html#where-data-lives">Where your data is</a> has an ${ui('Open folder')} button for it.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"A copy in Saved Invoices could not be saved"</b> or <b>"its PDF in Saved Invoices could not be updated"</b>: that PDF is open in a PDF reader. Close it and download the PDF again; see <a href="troubleshooting.html#pdf-file-in-use">this fix</a>.</p></div>
</section>

<section id="print">
<h2>Printing</h2>
<ul>
  <li><strong>On A4, A5 and other sheet sizes</strong>, ${ui('Print')} saves the invoice, makes a sharp print copy and opens your browser's print window, which has its own page preview.</li>
  <li><strong>On a thermal paper size</strong>, it first shows a <b>Print preview</b> of the receipt, with ${ui('Print')}, ${ui('Download PDF')} and ${ui('Cancel')}. See <a href="thermal-printing.html#print-preview">Thermal receipt printing</a>.</li>
</ul>
<p>Printing saves the invoice first, like ${ui('Save PDF')}, so what you hand the client is always in your records with the same number.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>Nothing happens, or "Print failed — try Download PDF instead".</b> Allow pop-ups for the app, or download the PDF and print that. See <a href="troubleshooting.html#print-blocked">Print does nothing</a>.</p></div>
</section>

<section id="size-billing">
<h2>Size billing (glass, mirror, flex)</h2>
<p>For shops that sell by the square foot. Turn on <b>Size billing (Sq.ft)</b> in <a href="settings.html#features">Settings → Features</a>. Then pick the unit <b>Sq.ft</b> on a row (or pick a product saved with the unit Sq.ft) and the row asks for:</p>
<div class="table-wrap"><table>
  <tr><th>Box</th><th>What to know</th></tr>
  <tr><td>Length (in), Width (in)</td><td>The measured size in inches.</td></tr>
  <tr><td>Pcs</td><td>How many pieces of that size.</td></tr>
  <tr><td>Round up</td><td>No, 3 inch or 6 inch. Each side is rounded up to it before the square feet are worked out: 25 inches becomes 30 with 6 inch rounding, 27 with 3 inch. The app remembers your last choice for new rows.</td></tr>
  <tr><td>Sq.ft</td><td>Worked out for you: rounded length × rounded width ÷ 144 × pieces. 25 × 30, 2 pieces, 6 inch rounding = 12.50 sq.ft.</td></tr>
  <tr><td>Rate / sq.ft</td><td>The amount is Sq.ft × rate: 12.50 × ₹50 = ₹625.</td></tr>
  <tr><td>Type amount</td><td>Tick it to type the amount yourself; the box beside it becomes <b>Amount</b> and nothing is worked out. The size and square feet still print.</td></tr>
</table></div>
<p>The invoice then prints <b>Size</b> (25 x 30, as measured) and <b>SQFT</b> columns, and <b>Qty</b> shows the pieces. Tally style and Boxed grid print the size under the item name. Items sold by the piece (hole cutting, silicon) stay ordinary rows. GSTR-1 counts a size row in Sq.ft (unit SQF). Pick any other unit to turn a size row back into an ordinary one.</p>
<h3 id="rft">Polish and channel: Rft rows</h3>
<p>For work charged on the glass already on the bill, pick the unit <b>Rft</b> on a row. Its quantity is worked out from the Sq.ft rows, and it follows them when they change:</p>
<table>
  <tr><th>Box</th><th>What it does</th></tr>
  <tr><td>Sq.ft of glass</td><td>The square feet of the glass rows. Two rows of 12.50 and 3 sq.ft = 15.50.</td></tr>
  <tr><td>Edges (running ft)</td><td>The running feet round each piece: 2 × (rounded length + rounded width) ÷ 12 × pieces. 30 × 30, 2 pieces = 20 rft.</td></tr>
  <tr><td>All glass lines / Lines I tick / Type it</td><td>Count every glass row, only the rows you tick, or type the quantity yourself.</td></tr>
</table>
<p>The amount is the quantity × the rate, and the invoice prints it as <b>15.5 sqft</b> or <b>20 rft</b> in the Qty column. A glass row with only its sq.ft typed (no length and width) has no edges, so it adds nothing to <b>Edges</b>. GSTR-1 counts an Rft row under the unit OTH (others).</p>
</section>

<section id="whatsapp">
<h2>Sending on WhatsApp</h2>
<p>${ui('WhatsApp')} opens WhatsApp with this message typed in: your business name, the client, the invoice number and date (and due date), the total, what is paid and still due, the status, and your UPI ID while money is due on a rupee invoice. If the client still owes on other invoices, a line gives the total due: this invoice plus the earlier balance. The Invoices list and the Clients page send the same message. If the client is saved with a phone number, the chat opens with them; otherwise you choose the contact. Like ${ui('Save PDF')}, it saves the invoice first, so the PDF carries the number it is saved under.</p>
<ul>
  <li><b>On a PC</b>: the app copies the PDF to the clipboard and opens the chat. Press <b>Ctrl+V</b> (Mac: <b>Cmd+V</b>) in the WhatsApp message box: the PDF is attached, with the message as its caption. Then press Send. Works in WhatsApp Web and in the WhatsApp app for Windows or Mac.</li>
  <li><b>On a phone or tablet</b>: your phone's share menu opens with the PDF attached. Pick WhatsApp and the client.</li>
</ul>
<p>If the PDF could not be copied (on Linux the app needs <code>xclip</code> for this), it is downloaded instead: drag it from your Downloads folder into the chat. The WhatsApp buttons on the <a href="dashboard.html#row-actions">Dashboard</a> and the <a href="clients.html">Clients</a> page work the same way.</p>
</section>

<section id="eway-bill">
<h2>E-way bill</h2>
<p>An e-way bill is generally needed when goods worth more than ₹50,000 are moved. For tax invoices and delivery challans, ${ui('E-Way Bill')} downloads a file, such as <code>EWB-INV-2026-27-0001.json</code>, in the format the NIC e-way bill portal accepts. Upload it there with its JSON upload option instead of typing everything again. The app makes the file; the e-way bill number itself comes from the portal (see <a href="limitations.html#eway-generation">what the app does not do</a>).</p>
<ol class="steps">
  <li><strong>Turn it on</strong>The button shows only while <b>E-way bill</b> is on in <a href="settings.html#features">Settings, Features</a>.</li>
  <li><strong>Save the invoice first</strong>The file uses the number on screen, so save first to be sure it is the final number.</li>
  <li><strong>Click E-Way Bill</strong>The file downloads, and a message says <i>E-Way Bill JSON downloaded</i>.</li>
  <li><strong>Upload it on the portal</strong>Add the vehicle and transporter details there if the portal asks.</li>
</ol>
<p><b>Goods leaving from a godown.</b> Open <a href="settings.html#company-details">Settings → Business → Business details</a>, tick <b>Goods leave from a separate godown</b> under <b>E-way bill dispatch address</b>, fill in the godown's address, city, PIN code and state, and save. The file then shows your business and GSTIN as Bill From and the godown as Dispatch From. Beside ${ui('E-Way Bill')} a small list, <b>Dispatch from: Godown</b> or <b>Dispatch from: Office</b>, picks where this bill's goods leave from. It starts on Godown and is kept with the invoice.</p>
<p><b>Goods going to another address.</b> When <a href="#ship-to">Ship to</a> is filled in on the invoice, the file sends the goods there (its PIN code is needed), while the client and GSTIN in Billed To stay the buyer.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Set your GSTIN in Settings first"</b>: your own GSTIN is missing in <a href="settings.html#company-details">Settings</a>. <b>"Add at least one item with a quantity and rate first."</b>: the invoice has no real item yet.</p>
<p><b>"Your business PIN code is missing"</b> or <b>"The client's PIN code is missing"</b>: the file needs both 6-digit PIN codes. Yours is in <a href="settings.html#company-details">Settings, Business details</a>; the client's is <b>PIN Code</b> under Billed To on the invoice (or on the client in Clients). Fill it in and click again. With <b>Ship to</b> filled in, the PIN needed is <b>Shipping PIN</b> under Ship to. <b>"Complete the godown address…"</b>: fill in the godown in Settings, or pick <b>Dispatch from: Office</b> for this bill.</p></div>
</section>

<section id="autosave">
<h2>Saving as you go</h2>
<ul>
  <li>What you type is kept while the browser tab stays open. If you leave the screen by mistake and come back, the invoice is still there.</li>
  <li>A <strong>new</strong> invoice (or a duplicate or conversion) is not stored in your records until you first click ${ui('Save')}, ${ui('Save PDF')} or ${ui('Print')}. It takes its number only then.</li>
  <li>After that, changes are saved automatically about two seconds after you stop typing.</li>
</ul>
<p>The badge beside ${ui('Back')} tells you where you are:</p>
<div class="table-wrap"><table>
  <tr><th>Badge</th><th>Means</th></tr>
  <tr><td><b>Draft</b> (amber)</td><td>A new invoice still missing a client name or an item. Click it to jump to the first missing box.</td></tr>
  <tr><td><b>Not saved yet</b></td><td>Ready to save, but not saved even once. Click ${ui('Save')}.</td></tr>
  <tr><td><b>Saving…</b> (blue)</td><td>An automatic save is running.</td></tr>
  <tr><td><b>All changes saved</b> (green)</td><td>The last change is stored. Shows for a moment after each save.</td></tr>
  <tr><td><b>Ready</b></td><td>Saved; nothing waiting.</td></tr>
</table></div>
</section>

<section id="leaving">
<h2>Leaving with unsaved changes</h2>
<p>If you click ${ui('Back')} after changing an invoice that has a client and an item, an <b>Unsaved changes</b> window asks what to do:</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('Keep editing')}</td><td>Closes the window and stays on the invoice. <kbd>Esc</kbd> does the same.</td></tr>
  <tr><td>${ui('Discard &amp; leave')}</td><td>Leaves without saving. A new invoice that was never saved is gone, and its number is not used. On a saved invoice, only the changes since the last automatic save are lost.</td></tr>
  <tr><td>${ui('Save &amp; leave')}</td><td>Saves, then goes back. A new invoice takes its number now. If the save fails, you stay on the page so you can try again.</td></tr>
</table></div>
<p>Closing or reloading the browser tab asks too, with the browser's own message. Opening an invoice and leaving without changing anything does not ask.</p>
</section>

<section id="keyboard">
<h2>Keyboard shortcuts on this screen</h2>
<table>
  <tr><td><kbd>Ctrl</kbd> + <kbd>S</kbd></td><td>Save (once the invoice has a client and an item; before that the browser's own save window may open, just close it)</td></tr>
  <tr><td><kbd>Ctrl</kbd> + <kbd>P</kbd></td><td>Save and download the PDF (not print)</td></tr>
  <tr><td><kbd>Ctrl</kbd> + <kbd>Enter</kbd></td><td>Add an item row</td></tr>
  <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>D</kbd></td><td>Copy the row the cursor is in, just below it (else the last row)</td></tr>
  <tr><td><kbd>Ctrl</kbd> + <kbd>Delete</kbd></td><td>Remove the row the cursor is in (the message has Undo)</td></tr>
  <tr><td><kbd>Alt</kbd> + <kbd>↑</kbd> / <kbd>↓</kbd> on a line's grip</td><td>Move that line up or down one place (see <a href="#move-lines">Moving lines</a>)</td></tr>
  <tr><td><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd></td><td>Hide or show the preview (remembered, like the <b>Hide Preview</b> button)</td></tr>
  <tr><td><kbd>Enter</kbd> in the last row</td><td>Add a row</td></tr>
  <tr><td><kbd>↑</kbd> <kbd>↓</kbd> <kbd>Enter</kbd></td><td>Pick from the client or product suggestions. In the Item box the first product is already highlighted, so <kbd>Enter</kbd> picks it</td></tr>
  <tr><td><kbd>Esc</kbd></td><td>Close suggestions or a dialog</td></tr>
</table>
<p>On a Mac, use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>. More shortcuts: <a href="shortcuts.html">Shortcuts, search and notifications</a>.</p>
</section>

<section id="read-only">
<h2>When an invoice cannot be changed</h2>
<p>Two kinds of document open read-only, with a blue note at the top:</p>
<ul>
  <li><strong>A cancelled invoice</strong>: <i>This invoice is cancelled and read-only</i>. Undo the cancel on the <a href="dashboard.html#cancel">Dashboard</a> to change it.</li>
  <li><strong>A quotation, proforma or challan already converted</strong>: <i>Converted to INV/…. This copy is read-only</i>.</li>
</ul>
<p>You can still download or print them. Nothing is saved automatically, and ${ui('Save')} explains why. To make a new document from one, use ${ui('Duplicate')} on the Dashboard.</p>
<p>An invoice with an <b>IRN</b> (e-invoice) shows an amber note instead: changes made here are not sent to the e-invoice portal. To correct an e-invoice, cancel it on the portal within 24 hours and issue a new one, or issue a <a href="#credit-note">credit note</a>. See <a href="gst-returns.html#e-invoice">E-invoicing</a>.</p>
</section>

<section id="credit-note">
<h2>How to make a credit note</h2>
<ol class="steps">
  <li><strong>Start a new invoice</strong>Choose <b>Credit Note</b> as the type.</li>
  <li><strong>Point it at the original</strong>In <b>Original Invoice Reference</b>, enter the number of the invoice it corrects.</li>
  <li><strong>Enter what is being credited</strong>Add the returned items, or the price difference, with the same GST rates as the original.</li>
  <li><strong>Say what came back</strong>Each item line picked from your products has a <b>Condition</b> list: <b>Good</b> (to start), <b>Damaged</b>, <b>Wrong item</b>, <b>Used</b>, <b>Missing</b> or <b>Lost</b>. Only Good items go back into stock (and into their batch). The others are credited to the client in full but do not come back into stock, as they cannot be sold again.</li>
  <li><strong>Save</strong>Its total is subtracted from your sales on the Dashboard, the Good items go back into stock, and it goes into GSTR-1 as a credit note.</li>
</ol>
<p><b>Quicker, for a return:</b> on the Dashboard, type or scan the invoice number, order ID or AWB in the Invoices search and click ${ui('Return / credit note')} on the invoice it finds. The credit note opens with the client, items, quantities, rates and order details of the invoice, and the invoice already in <b>Original Invoice Reference</b>. Lower a quantity for a part return, then ${ui('Save')}. See <a href="dashboard.html#scan-a-return">Scan a return</a>.</p>
</section>

<section id="proforma-to-invoice">
<h2>Turning a quote into an invoice</h2>
<p>When a client accepts a Quotation or a Proforma / Estimate, click ${ui('Convert to Tax Invoice')} on it in the Dashboard. A new tax invoice opens with the same client and items, and gets its own number when you save it. The same works for a delivery challan. Once saved, the original shows <b>Converted</b> and its Convert button goes away, so it cannot be turned into a second invoice by mistake.</p>
</section>

<section id="sales-orders">
<h2>Sales orders: order, dispatch, invoice</h2>
<p>A sales order records what a customer has ordered from you, before the goods go. It prints and shares like a quotation (title <b>SALES ORDER</b>, numbered <code>SO/2026-27/0001</code>), but it is <b>not a sale</b>: it is never in your totals, reports or GST returns, and it never changes stock. Stock moves when the goods actually go, on the delivery challan or the invoice made from it.</p>
<p>Turn it on in <a href="settings.html#features">Settings, Features</a>: switch on <b>Sales orders</b> under <b>Invoice screen</b> (it works at once). It is on to start if you picked <b>Wholesale / trading</b>, <b>Manufacturing</b> or <b>Everything</b> as your <a href="settings.html#business-type">business type</a>. The Dashboard's invoice list then has a ${ui('Sales orders')} tab beside ${ui('Invoices')}, ${ui('Cancelled')} and ${ui('Trash')}, and the orders move there from the Invoices tab.</p>
<ol class="steps">
  <li><strong>Make the order</strong>${ui('New Invoice')}, pick the ${ui('Sales Order')} chip, fill in the customer and items, and ${ui('Save')}. From an accepted quotation: on the Dashboard, its ${ui('⋯')} menu, ${ui('Make sales order')} (the quotation then shows <b>Converted</b>). Type the customer's own PO number in <b>Buyer's Order No</b> under <a href="#order-details">order details</a> if they gave you one.</li>
  <li><strong>Send part of it</strong>On the ${ui('Sales orders')} tab, click the truck, <b>Make delivery challan</b>. A delivery challan opens with everything still to send; change each <b>Qty</b> to what goes now, and ${ui('Save')}. Its stock goes out, and the order shows <b>Partly dispatched</b>. Do it again for the next lot: only what is still to send is filled in.</li>
  <li><strong>Invoice it</strong>Click the green page, <b>Invoice the rest</b>. One tax invoice opens for everything not yet invoiced: what is still to send plus what went on challans that are not invoiced yet. Those challans are taken into this invoice (they show <b>Converted</b>), so their goods leave stock only once. ${ui('Save')}, and the order shows <b>Invoiced</b>. You can also convert each challan to its own invoice from the Invoices tab, as for any challan.</li>
  <li><strong>Get paid</strong>Payments are recorded on the invoices, as always.</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Status</th><th>Means</th></tr>
  <tr><td>Open</td><td>Nothing sent or invoiced from it yet.</td></tr>
  <tr><td>Partly dispatched</td><td>Some of it has gone on challans or invoices.</td></tr>
  <tr><td>Dispatched</td><td>Everything has gone, but not all of it is invoiced.</td></tr>
  <tr><td>Invoiced</td><td>Invoices cover every item.</td></tr>
  <tr><td>Cancelled</td><td>You cancelled it (${ui('⋯')}, ${ui('Cancel order')}). It keeps its number and moves to the Cancelled tab.</td></tr>
</table></div>
<p>Under the status each order shows how much has gone (<b>4 of 10 sent</b>, and how much is invoiced) and the numbers of its challans and invoices. Opening a saved order shows the same under the document type; a challan or invoice made from an order says <b>Made from sales order</b> with its number. The order's number prints on them as <b>Buyer's Order No</b> with the order date, or, when the order already has the customer's PO number there, as <b>Reference No &amp; Date</b>.</p>
<p>The status is worked out from the challans and invoices made from the order each time you look, so cancelling or deleting one of them puts its quantity back on the order. Items are matched by their line on the order, so keep each item on its own line.</p>
</section>

<section id="cancel">
<h2>Cancelling an invoice</h2>
<p>An invoice number, once issued, has to stay in your records, so a saved invoice is cancelled rather than deleted. Cancel it from the <a href="dashboard.html#cancel">Dashboard</a>: it keeps its number, prints with CANCELLED across it, drops out of your totals and GST returns, and its stock goes back.</p>
<p>To correct an invoice already sent to a client, the GST way is a <a href="#credit-note">credit note</a> rather than a cancellation.</p>
</section>

<section id="counter">
<h2>Counter billing</h2>
<p>For walk-in sales at a shop or cafe counter: a full screen with one box to scan or type in, a big list of the items, the total, and how the customer pays. Each sale is saved as a normal paid invoice to <b>Cash Sale</b>, the same as one made on New Invoice: it is numbered in the same series, takes the stock out, and counts in your reports and GST returns.</p>
<p>Open it with ${ui('Counter')} in the sidebar (under Sales), or the ${ui('Counter')} button at the top of the Dashboard. It is on to start for the <b>Retail shop / kirana</b> and <b>Restaurant / cafe</b> <a href="settings.html#business-type">business types</a>. For any other business, switch on <b>Counter</b> under <b>Billing</b> in <a href="settings.html#features">Settings, Features</a>.</p>
<ol class="steps">
  <li><strong>Add the items</strong>Scan the barcode, or type part of the name, HSN or code and press <kbd>Enter</kbd> (the arrow keys pick another match). The same item again adds 1 to its line. Change a quantity with the big ${ui('+')} and ${ui('−')} buttons or by typing it. ${ui('−')} at 1, or the bin, takes the line out.</li>
  <li><strong>Take the payment</strong>Pick ${ui('Cash')}, ${ui('UPI')} or ${ui('Card')}. For cash, type what the customer hands over (or click <b>Exact</b> or a note) and the screen shows <b>Return ₹…</b>, the change to give back. For UPI, the customer scans the QR code, made for the exact total from the UPI ID of your <a href="settings.html#payment-accounts">payment account</a>.</li>
  <li><strong>Save and print</strong>${ui('Save and print')}, <kbd>F9</kbd>, or <kbd>Enter</kbd> in the empty scan box saves the bill as paid, records its receipt, prints the receipt and empties the screen for the next customer. ${ui('Save without printing')} does the same without the receipt.</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Key</th><th>Does</th></tr>
  <tr><td><kbd>Enter</kbd></td><td>Adds the item typed or scanned. In the empty box, saves and prints.</td></tr>
  <tr><td><kbd>F9</kbd></td><td>Saves and prints.</td></tr>
  <tr><td><kbd>Esc</kbd></td><td>Clears the box. When it is empty, leaves the counter (it asks first if items are in the bill).</td></tr>
</table></div>
<p>The receipt prints on the roll set in your invoice defaults, or on 80 mm when they are set to a sheet size: see <a href="thermal-printing.html#setup">Thermal receipts</a>. To print it again, or as a PDF, use the Dashboard. The bill starts the way New Invoice starts: GST, round-off, terms, and the document type from <b>New invoice starts with</b>.</p>
<p>Size billing (Sq.ft), serial numbers, a named customer, a part or split payment and a discount on the whole bill need New Invoice.</p>
</section>
`,
},

// =============================================================================
{
  slug: 'invoice-options',
  title: 'Customise: what prints and how',
  nav: 'Customise window',
  lead: 'The Customise window of the invoice screen, opened by Customise invoice at the top: title, currency, style, colour, every show-or-hide option, paper size and thermal settings, and exactly what each part of the printed invoice shows.',
  body: `
<section id="remembered">
<h2>Your choices become the default</h2>
<p>${ui('Customise')}, in the bar at the top of the invoice screen, opens one window for every setting, with the options on one side and a small live preview on the other, so you see each change as you make it. The parts are along the top. To go straight to the part for one card, click its ${ui('⋯')} and choose ${ui('Settings for this card')}:</p>
<div class="table-wrap"><table>
  <tr><th>Card</th><th>Part</th><th>What is in it</th></tr>
  <tr><td>Document type</td><td>Look &amp; paper</td><td>Title, currency, PDF style, accent colour, paper size, your logo and business details</td></tr>
  <tr><td>Billed To</td><td>Client</td><td>What prints about the client</td></tr>
  <tr><td>Line Items</td><td>Items &amp; totals</td><td>Name and description text, prices with or without tax, Charge GST, columns and totals</td></tr>
  <tr><td>Invoice Details</td><td>Details &amp; tax</td><td>Number and dates, reverse charge, payment account, recurring, TCS and TDS</td></tr>
  <tr><td>Terms &amp; notes</td><td>Terms &amp; footer</td><td>Terms layout, bank details, UPI QR, signature, notes and declaration</td></tr>
</table></div>
<p>With no items typed yet, the preview shows two sample items. ${ui('Undo changes')} puts everything back as it was when you opened the window; ${ui('Done')} or <kbd>Esc</kbd> closes it. <b>Hide all</b> is at the end of Look &amp; paper.</p>
<p>On a <b>new invoice</b>, whatever you change here is used for this invoice <strong>and remembered for your next new invoice</strong>, including the title, reverse charge, TDS and TCS. If a setting was only meant for one invoice, change it back afterwards.</p>
<p>A saved invoice keeps the options it was saved with. Changes made while <b>editing a saved invoice</b> are for that invoice only; to make them the defaults too, use ${ui('Use these for new invoices')} (<a href="#use-for-new">below</a>).</p>
<p>Some choices also follow the client: a client's paper size and currency come back on their next invoice. <b>New invoice starts with</b> in Settings sets the type, due date, GST % and goods or services.</p>
<p>These are per-invoice settings. The app-wide look, such as fonts, watermarks, copies and translated labels, is in <a href="print-settings.html">Print and PDF settings</a>.</p>
<figure><img src="assets/img/app-customize.png" alt="The Customise window: options on the left, a live preview on the right." loading="lazy"><figcaption>The Customise window: options on the left, a live preview on the right.</figcaption></figure>
</section>

<section id="use-for-new">
<h3>Use these for new invoices</h3>
<p>At the bottom of the Customise window, ${ui('Use these for new invoices')} saves this invoice's look as the start of every new invoice: the columns, what prints (header, client, invoice meta, footer), the date and time line, PDF style, accent colour, paper size and thermal settings. You see "Saved: new invoices start with these options".</p>
<p>It does not save what belongs to this invoice: the client, items, number, title, currency, bank account, recurring, LUT, and the switches that change the money (Charge GST, round-off, TDS, TCS, reverse charge). The round-off default is in <a href="settings.html#round-off">Print &amp; PDF</a>.</p>
<p>Use it after changing a saved invoice, or on another device, so the next new invoice looks the same.</p>
</section>

<section id="title-currency">
<h2>Title, currency and exchange rate</h2>
<p>The first boxes of the <b>Look &amp; paper</b> part.</p>
<div class="table-wrap"><table>
  <tr><th>Box</th><th>What it does</th></tr>
  <tr><td>Invoice Title</td><td>Replaces the printed title, such as TAX INVOICE. The box shows the type's own title in grey; leave it blank to use that. Useful for wording such as <i>INVOICE CUM CHALLAN</i>. Thermal receipts ignore it.</td></tr>
  <tr><td>Currency</td><td>The same box as in Invoice Details. See <a href="invoices.html#currency">Billing in another currency</a>.</td></tr>
  <tr><td>1 USD = ? INR</td><td>Only for currencies other than rupees: how many rupees one unit was worth on the invoice date, such as 84.10. Kept with the invoice; returns and reports use it.</td></tr>
</table></div>
<p>A custom title is remembered for your next invoice too (see <a href="#remembered">Your choices become the default</a>). Clear the box when you go back to normal invoices.</p>
</section>

<section id="recurring">
<h2>Make this a recurring invoice</h2>
<p>Tick <b>🔁 Make this a recurring invoice</b> to have the app create this invoice again on a schedule, with the same client, items and amounts, a fresh number and that day's date. Good for rent, retainers, AMCs and subscriptions.</p>
<div class="table-wrap"><table>
  <tr><th>Box</th><th>What to enter</th></tr>
  <tr><td>Frequency</td><td>Weekly, Monthly (the default), Quarterly or Yearly</td></tr>
  <tr><td>Every N (interval)</td><td>1 to 12. Monthly with 3 means every three months.</td></tr>
  <tr><td>Next invoice date</td><td>When the first copy is made. Starts one month after this invoice's date (31 January becomes 28 February, not 3 March).</td></tr>
  <tr><td>End condition</td><td><b>Never (until I stop it)</b>; <b>On a specific date</b>, which adds a <b>Stop generating after this date</b> box; or <b>After N invoices</b>, which adds a box for how many, for example 12 for a one-year monthly contract</td></tr>
</table></div>
<ol class="steps">
  <li><strong>Make the first invoice as usual</strong>Client, items, terms.</li>
  <li><strong>Tick the box and set the schedule</strong>In ${ui('Customise')}, tick <b>🔁 Make this a recurring invoice</b> and fill in the boxes.</li>
  <li><strong>Save the invoice</strong>The schedule is saved with it. Saving the invoice again later keeps the schedule running where it is, unless you change the Next invoice date.</li>
</ol>
<p>New copies are made whenever you open the app on or after the due date (or once a day if it stays running). If this invoice has a due date, each copy gets one the same number of days after its own date. Pause, change or stop the schedule from <a href="recurring.html">Recurring</a> in the sidebar.</p>
</section>

<section id="tds-tcs-account">
<h2>TCS, TDS and the payment account</h2>
<ul>
  <li><b>TCS — Tax Collected at Source</b> and <b>TDS — Tax Deducted at Source</b>: see <a href="invoices.html#tcs">TCS</a> and <a href="invoices.html#tds">TDS</a>.</li>
  <li><b>Payment account on this invoice</b>: which bank account and UPI ID print. See <a href="#payment-account">below</a>.</li>
</ul>
</section>

<section id="payment-account">
<h3>Payment account on this invoice</h3>
<p>If you have saved bank accounts in <a href="settings.html#payment-accounts">Settings, Bank accounts and UPI</a>, this list chooses which one prints in the bank block and the UPI QR. Each is shown by its label and bank, with ⭐ before your default. With no accounts saved, the list is not shown.</p>
<ul>
  <li>New invoices start with your ⭐ default account (or, with no default, the one you used last).</li>
  <li>The preview changes as soon as you pick another account.</li>
  <li>The bank details and UPI ID are copied onto the invoice when you save it, so editing or removing the account in Settings later never changes an invoice you have already sent. If they differ, a line under the list says so, with ${ui('Use the details now in Settings')} to bring this invoice up to date. A duplicate starts with today's details.</li>
</ul>
</section>

<section id="style">
<h2>PDF style and accent colour</h2>
<p><b>PDF Style</b> picks the design. Hover over a chip for a one-line description. The preview changes straight away. New invoices start with the style picked here, not the one in <a href="print-settings.html#invoice-design">Print &amp; PDF → Invoice design</a>; ${ui('Stop using it')} there hands the choice back to Print &amp; PDF.</p>
<table>
  <tr><th>Style</th><th>Look</th></tr>
  <tr><td>Classic</td><td>Clean, with a coloured bar across the top. The default.</td></tr>
  <tr><td>Modern</td><td>A solid colour block behind your business name, with the logo in white.</td></tr>
  <tr><td>Minimal</td><td>Simple, with no borders.</td></tr>
  <tr><td>Boxed grid</td><td>Every section in ruled boxes: your name large at the top, seller and document details side by side, Billing To and Shipping To, a Work Details line, and an item table filled with empty rows to a fixed height, like a printed quotation pad.</td></tr>
  <tr><td>Tally style</td><td>The Tally layout: reference and dispatch boxes beside your details (your logo, when Logo is on, small at their left), state names with their codes, taxes inside the item table, amount in words with E. &amp; O.E, an HSN/SAC tax summary, tax amount in words, your PAN, a declaration, and a "Customer's Seal and Signature" box.</td></tr>
  <tr><td>Compact GST</td><td>Everything in one thin-lined frame with small text: the number, dates and place of supply in a grid, Bill To and Ship To side by side, the GST columns, then the totals, bank details, terms and signature. Fits many items on a page. Contributed by <a href="https://github.com/IamRamgarhia/Free-GST-Billing-Software/pull/291">mtk3281</a>.</td></tr>
</table>
<figure class="pair">
  <img src="assets/img/design-tally.png" alt="A tax invoice in Tally style" loading="lazy">
  <img src="assets/img/design-boxed.png" alt="A quotation in the Boxed grid design" loading="lazy">
  <figcaption>Tally style (left) and Boxed grid (right), with a made-up business.</figcaption>
</figure>
<p>Boxed grid and Tally style pad the item table to fill the page. If that padding alone would push the invoice onto a second page, the PDF trims it so the terms, bank details and signature stay on page 1. The boxes for <a href="invoices.html#order-details">order, dispatch and reference details</a> are filled from Invoice Details.</p>
</section>

<section id="accent-colour">
<h3>Accent Color</h3>
<p>The row of round swatches sets the colour of headings, bars and lines on the invoice.</p>
<ul>
  <li><b>Auto</b>, the multicoloured swatch, gives each type its own colour, such as blue for tax invoices, purple for proformas, teal for bills of supply and red for credit notes, so you can tell them apart at a glance. The default.</li>
  <li>The other eight are fixed colours: blue, purple, teal, red, orange, green, sky and dark. Hover over one to see its name. Pick one to use it on every type, for example to match your logo.</li>
</ul>
<p>The chosen swatch has a white ring inside it. The colour is remembered for your next invoice. For black-and-white printers, <b>dark</b> prints most clearly.</p>
</section>

<section id="show-hide">
<h2>Showing and hiding parts of the invoice</h2>
<p>Below the style, the panel lists tick boxes in groups. Each one shows or hides one part of the printed invoice. Hiding something never deletes it: tick it again and it comes back. Each group title has its own ${ui('?')} that opens the part below about it.</p>
<div class="table-wrap"><table>
  <tr><th>Group</th><th>Options</th><th>Off to start</th></tr>
  <tr><td><a href="#show-header">Header &amp; branding</a></td><td>Logo, Business name, Business address, Business phone, Business email, Business state, Tax ID (GSTIN/VAT/etc.)</td><td></td></tr>
  <tr><td><a href="#show-client">Client / Bill-to</a></td><td>Client address, Client phone, Client email, Place of Supply</td><td></td></tr>
  <tr><td><a href="#show-meta">Invoice meta</a></td><td>Invoice number, Invoice date, Due date, Date &amp; time it was made</td><td>Date &amp; time is off to start.</td></tr>
  <tr><td><a href="#show-items">Items table</a></td><td>HSN/SAC column, Qty column, Unit suffix (next to Qty), MRP column, Rate column, Discount column, Tax % columns, GST Cess % column, Total incl. GST column</td><td>MRP, GST Cess, Total incl. GST</td></tr>
  <tr><td><a href="#show-totals">Totals</a></td><td>Subtotal row, Amount in words, Round-off line, HSN/SAC tax summary table, Tax amount in words</td><td>The HSN summary and tax in words are on only in Tally style. Round-off follows <a href="settings.html#round-off">Print &amp; PDF</a> (on for new installs).</td></tr>
  <tr><td><a href="invoices.html#reverse-charge">Compliance flags (India)</a></td><td>Reverse Charge applies (Section 9(3)/9(4)) — recipient pays GST, Reverse charge line</td><td>Reverse Charge</td></tr>
  <tr><td><a href="#show-footer">Footer</a></td><td>Bank details, "Pay via" account label, UPI QR (rupee invoices), Signature block, "Authorized Signatory" caption, Terms &amp; Conditions, Notes / Remarks, system-generated note, Declaration, "Customer's Seal and Signature" box</td><td>"Pay via" label, system-generated note. Declaration and the seal box are on only in Tally style.</td></tr>
</table></div>
<p>Between Compliance flags and Footer sits the <a href="#paper-size">Paper / print size</a> list.</p>
<h3>Hide all and Reset to default</h3>
<ul>
  <li>${ui('Hide all')} turns off, in one click, everything in Header &amp; branding, Client / Bill-to and Invoice meta; in Items table everything but MRP and GST Cess; in Totals the subtotal, amount in words and round-off; and in Footer the bank details, "Pay via" label, UPI QR, signature, caption, terms and notes. Then tick back only what you want. It leaves the HSN summary, tax in words, reverse charge, system-generated note, declaration and seal box as they were.</li>
  <li>${ui('Reset to default')} puts <em>every</em> option back as it was on a fresh install, including the title, currency, style, colour, paper size, Goods/Services choice, whole-bill discount, recurring, TDS, TCS and reverse charge. The payment account you picked for this invoice stays.</li>
</ul>
<div class="note"><strong>Hide all only hides</strong>
<p>Since v1.10.84 it leaves <b>Charge GST on this invoice</b> and the <b>Round-off line</b> alone, because those change the money, not just what is printed.</p></div>
</section>

<section id="show-header">
<h3>Header &amp; branding</h3>
<p>Your side of the top of the invoice: <b>Logo</b>, <b>Business name</b>, <b>Business address</b>, <b>Business phone</b>, <b>Business email</b>, <b>Business state</b> and <b>Tax ID (GSTIN/VAT/etc.)</b>. All on to start. The logo, name and address come from <a href="settings.html#company-details">Settings</a>.</p>
<ul>
  <li><b>Business state</b> off also hides the client's state, on the invoice and in the Billed To card.</li>
  <li><b>Tax ID</b> off also hides the client's GSTIN, on the invoice and in the Billed To card. A GST tax invoice must show both GSTINs, so keep it on for tax invoices.</li>
  <li>Using a printed letterhead? Turn the header items off, or set a letterhead in <a href="print-settings.html#letterhead">Print Settings</a>.</li>
</ul>
</section>

<section id="show-client">
<h3>Client / Bill-to</h3>
<p><b>Client address</b>, <b>Client phone</b>, <b>Client email</b> and <b>Place of Supply</b>, in the BILL TO block. All on to start. The client's name always prints.</p>
<p><b>Place of Supply</b> off also hides the Place of Supply box in Invoice Details; the tax then follows the client's state. Choosing a type without GST turns it off for you.</p>
</section>

<section id="show-meta">
<h3>Invoice meta</h3>
<p><b>Invoice number</b>, <b>Invoice date</b> and <b>Due date</b> on the invoice's side of the header. All on to start. A GST tax invoice must show its number and date, so keep those on. The due date only prints when one is set.</p>
<p id="date-time"><b>Date &amp; time it was made</b> is off to start. Turned on, a line such as <i>Date &amp; time: 28 Nov 2026, 3:12 pm</i> prints under the date, in every style and on thermal receipts. It is the time the invoice was first saved; before that, the time now. Editing or printing it again later never changes it. Invoices saved before version 1.10.87 have no saved time, so the line is left out on them. The date part follows the date format in <a href="print-settings.html">Print &amp; PDF</a>.</p>
</section>

<section id="show-items">
<h3>Items table</h3>
<div class="table-wrap"><table>
  <tr><th>Option</th><th>Turning it off</th></tr>
  <tr><td>HSN/SAC column</td><td>Hides the column on the invoice and the HSN/SAC box in each row of the form. GST rules require HSN for most businesses, so keep it on for tax invoices.</td></tr>
  <tr><td>Qty column</td><td>Hides the quantity column on the invoice (the unit goes with it). The form keeps its Qty box. Useful for a fixed-fee job billed as quantity 1.</td></tr>
  <tr><td>Unit (Hrs, Nos...) next to Qty</td><td>Prints "5" instead of "5 Hrs". In Classic, Modern, Minimal and on thermal receipts the unit is part of the Qty column; in Boxed grid the UNIT column goes away, and in Tally style the "per" column goes away. <b>It turns off by itself</b> when you pick <b>Services</b> for an invoice (and back on for Goods or Mixed), until you tick or untick it yourself; after that your choice stays. A freelancer's invoices start with it off.</td></tr>
  <tr><td>Free column</td><td>Not an option: printed by itself next to Qty, in every design, when a line has <a href="#free-qty">free units</a>. On a thermal receipt they go on the item's line ("10 + 1 free").</td></tr>
  <tr><td>Batch and Exp. columns</td><td>Listed only with <a href="products.html#batches">Batch and expiry</a> turned on, and on to start. An invoice with a batch line prints <b>Batch</b> and <b>Exp.</b> columns after HSN/SAC (on a thermal receipt, on the item's line). Untick it to hide them.</td></tr>
  <tr><td>MRP column</td><td>Off to start. Turning it <em>on</em> prints an <b>MRP</b> column before Rate in Classic, Modern, Minimal, Boxed grid and Tally style, and adds an MRP box to each row of the form (filled in from the product). On a thermal receipt the MRP goes on the item's line ("MRP ₹120.00"). A line without an MRP shows a dash. It is only printed: the rate, GST and totals never use it, and invoices made before stay as they were.</td></tr>
  <tr><td>Rate column</td><td>Hides the price per unit; the Amount still prints.</td></tr>
  <tr><td>Discount column</td><td>Hides the Disc. column and the Discount box in each row.</td></tr>
  <tr><td>Tax % columns</td><td>Hides the GST rate and tax amount on each line. GST is still charged: CGST/SGST or IGST still print in the totals. (Until v1.10.84 this switch was called "Tax % column" and turned GST off; that is now <b>Charge GST on this invoice</b>, below.)</td></tr>
  <tr><td>Charge GST on this invoice (group Tax)</td><td>Untick it and no GST is charged at all: the tax columns and tax rows disappear, and the GST % box goes from the form. Bill of Supply, Composition and Delivery Challan turn it off for you.</td></tr>
  <tr><td>GST Cess % column</td><td>Off to start. Turning it <em>on</em> adds a Cess % box to each row of the form. The printed invoice shows cess as one line in the totals.</td></tr>
  <tr><td>Total incl. GST column</td><td>Off to start (#253). Turning it <em>on</em> prints a <b>Total incl. GST</b> column after Amount in Classic, Modern, Minimal, Corporate, Minimalist, Boxed grid, Tally style and Compact GST: each line's taxable value plus its GST and cess, so buyers see what one line really costs. The Amount (taxable value) column and the GST columns and totals stay, as Rule 46 needs them. Printed only while GST is charged, and not with reverse charge (the buyer pays that GST). Thermal receipts do not show it.</td></tr>
</table></div>
</section>

<section id="item-text">
<h3>Name and description text</h3>
<p>Choose how the item name and its description print: <b>Normal</b>, <b>Bold</b>, <b>Italic</b> or <b>Bold italic</b>, and <b>Small</b>, <b>Large</b>, <b>Extra large</b> or <b>Largest</b>. Open it with ${ui('Settings')} on the Line Items card; it is at the top. It applies to every item of the invoice, in every design; a thermal receipt prints the name only. Left as it is, each design prints them its own way. It is remembered for your next new invoice, and ${ui('Use these for new invoices')} saves it too.</p>
</section>

<section id="show-totals">
<h3>Totals</h3>
<ul>
  <li><b>Subtotal row</b>: the value of the items before tax.</li>
  <li><b>Amount in words</b>: the total written out in words, in the invoice's currency.</li>
  <li><b>Round-off line</b>: rounds the grand total to a whole rupee and shows the difference. The default for new invoices is set in <a href="settings.html#round-off">Settings, Invoices, Round off</a>; a saved invoice keeps what it was saved with. <span id="round-off-choice">With it ticked, <b>Rounding</b> under it picks how this invoice rounds: <b>Nearest rupee</b>, <b>Always up</b> (100.21 becomes 101) or <b>Always down</b>. <b>Type the amount</b> opens a box for your own round-off, such as 0.79 or -0.21 (a minus takes it off); it is kept for this invoice only. Reports, GST returns and the amount due all use the rounded total.</span></li>
  <li id="charges-below-taxes"><b>Show 0% charges below the taxes (Tally / Boxed grid)</b>: off to start; only in the Tally style and Boxed grid designs, while GST is charged. Ticked, lines at 0% GST that have no HSN/SAC (packing, freight, a reimbursement) and the <a href="#delivery-charges">delivery charges</a> line when it is at 0% print under CGST and SGST, each with its amount after any discount, instead of in the item table. The other lines keep their numbers 1, 2, 3. The total, GST and GST returns do not change. Idea from @00Abid (PR #314).</li>
  <li><b>HSN/SAC tax summary table</b>: the tax grouped by HSN code and rate, as on a Tally invoice. On to start only in Tally style.</li>
  <li><b>Tax amount in words</b>: the total GST in words. On to start only in Tally style.</li>
  <li><b>Paid by (Cash, UPI...) on the receipt</b>: shown for a thermal paper size. Prints how the client paid under the total, such as <b>Paid by: UPI</b>, or <b>Cash 200.00, UPI 367.00</b> when they paid in two ways. Nothing prints while no payment is recorded. On to start.</li>
</ul>
</section>

<section id="show-footer">
<h3>Footer</h3>
<div class="table-wrap"><table>
  <tr><th>Option</th><th>What it prints</th></tr>
  <tr><td>Bank details</td><td>The BANK DETAILS block from the <a href="#payment-account">payment account</a>, with your PAN. Off hides the PAN too.</td></tr>
  <tr><td>Show "Pay via: &lt;account&gt;" label</td><td>The account's label above the bank block. Off to start.</td></tr>
  <tr><td>UPI QR (rupee invoices)</td><td>A <b>Scan to pay</b> QR with the amount filled in. Needs a UPI ID on the account and a rupee invoice.</td></tr>
  <tr><td>Signature block</td><td>At the bottom right of the footer: <b>For &lt;your business name&gt;</b>, your signature and stamp (uploaded in <a href="settings.html#branding">Settings</a>) or, with none uploaded, a space to sign by hand, then a line. See <a href="#printed-footer">What prints</a>. New invoices start as <a href="print-settings.html#signature-default">Signature on invoices</a> in Print &amp; PDF says. Greyed out while only the system-generated note prints.</td></tr>
  <tr><td>Show "Authorized Signatory" caption</td><td>The words under the signing line. Greyed out while only the system-generated note prints.</td></tr>
  <tr><td>Terms &amp; Conditions, Notes / Remarks</td><td>What you typed in the <a href="invoices.html#terms-notes">Terms &amp; Conditions card</a>.</td></tr>
  <tr><td>Note: system-generated invoice…</td><td>See <a href="#system-generated-note">below</a>. Off to start.</td></tr>
  <tr><td>Declaration</td><td>A declaration paragraph. When on, a <b>Declaration text</b> box appears to change its wording. It starts as the standard "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct." On to start only in Tally style.</td></tr>
  <tr><td>"Customer's Seal and Signature" box</td><td>An empty box for the client to stamp and sign, in Boxed grid and Tally style. On to start only in Tally style.</td></tr>
</table></div>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>Logo, signature, stamp or UPI QR missing from the PDF?</b> See <a href="troubleshooting.html#missing-on-pdf">Something is missing from the PDF</a>.</p></div>
</section>

<section id="system-generated-note">
<h2>The "system-generated invoice" note</h2>
<p>In the Footer group, <b>Note: system-generated invoice</b> adds this line below the terms:</p>
<p><i><b>Note:</b> This is a system-generated invoice. No signature or stamp is required.</i></p>
<p>It is off unless you turn it on, or unless <a href="print-settings.html#signature-default">Signature on invoices</a> in Print &amp; PDF is set to one of the two choices with the note.</p>
<p>With the note on, one more tick shows: <b>Print your uploaded signature and stamp with that note</b>. Ticked, your signature and stamp from <a href="settings.html#branding">Branding</a> print as usual and the note goes below. Unticked, or with nothing uploaded, only the note prints:</p>
<p>The signatory block (For &lt;your business&gt;, the signature or space to sign, the line and Authorized Signatory) is not printed, in every design, so the invoice does not contradict itself. In Boxed grid and Tally style the signature box keeps its size and holds the sentence instead, so the page does not move. In Customise, <b>Signature block</b> and the caption are greyed out, with "Hidden: this invoice says no signature is needed" when you point at them. Turn the note off and the block comes back as it was.</p>
</section>

<section id="paper-size">
<h2>Paper size</h2>
<div class="table-wrap"><table>
  <tr><th>Option</th><th>Size</th></tr>
  <tr><td>A4 Portrait (default)</td><td>210 × 297 mm</td></tr>
  <tr><td>A4 Landscape</td><td>297 × 210 mm</td></tr>
  <tr><td>A5 Portrait (compact)</td><td>148 × 210 mm</td></tr>
  <tr><td>A5 Landscape (2 per A4 sheet)</td><td>210 × 148 mm</td></tr>
  <tr><td>US Letter</td><td>216 × 279 mm</td></tr>
  <tr><td>US Legal</td><td>216 × 356 mm</td></tr>
  <tr><td>B5</td><td>176 × 250 mm</td></tr>
  <tr><td>80mm Thermal (POS receipt)</td><td>72 mm printable</td></tr>
  <tr><td>76mm Thermal (kitchen printer)</td><td>68 mm printable</td></tr>
  <tr><td>58mm Thermal (compact / mobile)</td><td>48 mm printable</td></tr>
  <tr><td>112mm Thermal (wide receipt)</td><td>104 mm printable</td></tr>
  <tr><td>Custom size</td><td>Width 30 to 500 mm, height 50 to 1200 mm</td></tr>
</table></div>
<p>For a custom size, enter the printer's <em>printable</em> width, not the roll width. Anything under 100 mm wide prints as a receipt. The quick buttons ${ui('40mm')}, ${ui('76mm')}, ${ui('90mm')} and ${ui('110mm')} fill in common rolls.</p>
<p>A one-line hint under the <b>Paper / print size</b> list says what the chosen size is good for. The preview changes to the new size straight away.</p>
<p>A client can have their own preferred paper size, which is used when you pick them on a new invoice. Saving an invoice for a saved client makes its paper size that client's preference, so a client you always bill on a receipt gets a receipt next time while the others stay on A4.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>Every invoice turned into a receipt.</b> The last size you chose is remembered for new invoices. Pick <b>A4 Portrait (default)</b> again. <b>Text cut off on a receipt</b>: see <a href="thermal-printing.html#receipt-problems">When a receipt prints badly</a>.</p></div>
</section>

<section id="thermal-options">
<h2>Thermal printer settings</h2>
<p>When a thermal size is chosen (or a custom size under 100 mm wide), a <b>Thermal printer settings</b> box appears under the paper size:</p>
<table>
  <tr><td>Font size</td><td>Small (fits more per page), Medium (recommended, the default) or Large (easier to read)</td></tr>
  <tr><td>Compact mode</td><td>Tighter item rows, to save paper on long orders. Off to start. Whether HSN and the quantity × rate line print is set in Print Settings.</td></tr>
  <tr><td>Cut mark at bottom</td><td>Prints a CUT HERE line to tear against. On to start. Turn it off if your printer cuts the paper itself.</td></tr>
</table>
<p>More receipt settings are in <a href="print-settings.html#thermal">Print Settings</a>. See also <a href="thermal-printing.html">Thermal receipt printing</a>.</p>
</section>

<section id="printed-header">
<h2>What prints: the header</h2>
<ul>
  <li><strong>Your side</strong>: logo, business name, address with city and PIN, state, GSTIN, email and phone. Each can be hidden.</li>
  <li><strong>The invoice's side</strong>: the title; for a proforma, "This is not a tax invoice"; for a credit note, "Against Invoice" and the original number; then the number, date and due date; and, for tax invoices and credit notes in India, <b>Reverse Charge</b> Yes or No.</li>
</ul>
<p>With a letterhead set in Print Settings, the header is replaced by your letterhead.</p>
</section>

<section id="printed-parties">
<h2>What prints: Bill To, Ship To and Place of Supply</h2>
<ul>
  <li><strong>BILL TO</strong>: the client's name, address, state, GSTIN, email and phone.</li>
  <li><strong>SHIP TO</strong>: only when a different delivery address is entered.</li>
  <li><strong>PLACE OF SUPPLY</strong>: the state, with <b>Interstate (IGST)</b> or <b>Intrastate (CGST + SGST)</b> beside it.</li>
</ul>
</section>

<section id="printed-items">
<h2>What prints: the items table</h2>
<p>Columns, left to right: <b>#</b>, <b>Description</b> (with its longer note underneath), <b>HSN/SAC</b>, <b>Qty</b> with the unit, <b>Rate</b>, <b>Disc.</b> (only when a line has a discount), the tax columns, and <b>Amount</b>.</p>
<ul>
  <li>Within your state: <b>CGST</b> and <b>SGST</b>, each with its rate and amount.</li>
  <li>Another state: one <b>IGST</b> column.</li>
  <li>Outside India: one column with the local tax name, such as VAT.</li>
</ul>
<p><b>Amount</b> is the line's value after discount and <em>before</em> tax. The tax is in the columns beside it.</p>
</section>

<section id="printed-totals">
<h2>What prints: the totals</h2>
<p>On the left, the <b>amount in words</b> and a <b>Scan to pay (UPI)</b> QR code with your UPI ID and the amount. The QR only prints on rupee invoices, with a UPI ID set and a total above zero.</p>
<p>On the right, in order: Subtotal, Discount, Trade discount (before GST), CGST and SGST or IGST, GST Cess, TCS, Discount on total, Round-off, and <b>Total Due</b>. For a credit note, the last line reads <b>Credit Amount</b>. With TDS, <b>Less: TDS</b> and <b>Net Receivable</b> follow.</p>
</section>

<section id="printed-footer">
<h2>What prints: notices and footer</h2>
<ul>
  <li><strong>Reverse charge notice</strong>, when turned on.</li>
  <li><strong>Composition declaration</strong>, always on composition bills: "Composition taxable person, not eligible to collect tax on supplies."</li>
  <li><strong>BANK DETAILS</strong>: "Pay via" label if on, account name, bank, account number and type, IFSC, SWIFT, and your PAN.</li>
  <li><strong>EXCHANGE RATE</strong>, on foreign-currency invoices.</li>
  <li><strong>TERMS &amp; CONDITIONS</strong> and <strong>NOTES</strong>, compact or formatted.</li>
  <li><strong>Signature block</strong>, at the bottom right, level with the bottom of the bank and terms boxes beside it, in the usual Indian order: <b>For &lt;your business name&gt;</b> at the top, then your signature and stamp (or, with none uploaded, a space to sign by hand), a line, and <b>Authorized Signatory</b> under it. Every design, Boxed grid and Tally style included, prints it in this order. Saved invoices print it this way too when opened again; nothing in them changes. With the <a href="invoice-options.html#system-generated-note">system-generated note</a> on, the block is not printed.</li>
</ul>
<p>Export and SEZ invoices print no LUT declaration by themselves. Use the <b>Export / International (LUT)</b> terms preset, or write your own.</p>
</section>

<section id="watermarks">
<h2>Watermarks</h2>
<ul>
  <li><strong>CANCELLED</strong>, in red, on a cancelled invoice.</li>
  <li><strong>ESTIMATE</strong>, very faint, on a proforma.</li>
  <li>Your own watermark, copy labels such as ORIGINAL and DUPLICATE, REPRINT, page numbers and QR codes come from <a href="print-settings.html">Print Settings</a>, and only on sheet paper, not receipts.</li>
</ul>
</section>
`,
},

// =============================================================================
{
  slug: 'thermal-printing',
  title: 'Thermal receipt printing',
  nav: 'Thermal receipts',
  lead: 'Printing bills on a 58 mm or 80 mm receipt printer at a shop counter, from setting it up to what the receipt shows.',
  body: `
<section id="setup">
<h2>Setting it up</h2>
<ol class="steps">
  <li><strong>Install the printer in Windows</strong>Use the driver that came with it, set the paper size in the driver to your roll width, and make it your default printer, or pick it in the print window each time.</li>
  <li><strong>Choose the receipt size</strong>On an invoice, open ${ui('Customise')} and set <b>Paper / print size</b> to <b>80mm Thermal</b> or <b>58mm Thermal</b>. The app remembers it for your next invoice.</li>
  <li><strong>Try a test print</strong>In <a href="print-settings.html#how-it-saves">Print Settings</a>, pick the <b>Thermal (80mm)</b> preview tab and click ${ui('Test Print')}.</li>
  <li><strong>Print a real bill</strong>Save the invoice, then click ${ui('Print')}. A preview of the receipt opens; click ${ui('Print')} again.</li>
</ol>
<p>Picking the <b>Retail Shop</b> or <b>Restaurant</b> business type in <a href="print-settings.html#business-type">Print Settings</a> sets sensible receipt defaults in one go.</p>
</section>

<section id="print-preview">
<h2>The print preview</h2>
<p>On a receipt size, ${ui('Print')} shows the receipt at 160% so you can read it. Its buttons:</p>
<table>
  <tr><td>${ui('Print')}</td><td>Sends it to the printer. Shows "Sending…" while it works.</td></tr>
  <tr><td>${ui('Download PDF')}</td><td>Saves and downloads a PDF instead, the same as Save PDF.</td></tr>
  <tr><td>${ui('Cancel')}</td><td>Closes it. So does <kbd>Esc</kbd>.</td></tr>
</table>
</section>

<section id="auto-print">
<h2>Printing straight after saving</h2>
<p>At a busy counter, turn on <a href="print-settings.html#auto-print">Auto-print on save</a>: ${ui('Save PDF')} then prints the receipt as well, with no extra click. It can also be turned on for just one client, in their details.</p>
</section>

<section id="receipt-contents">
<h2>What a receipt shows</h2>
<ul>
  <li>Your logo (if turned on in Print Settings), business name in capitals, tagline, address, GSTIN and phone.</li>
  <li>The document type, such as TAX INVOICE, then the invoice number, reverse charge, date, and the client's name, GSTIN and phone.</li>
  <li>Each item: its name, then quantity × rate, GST rate and HSN, with the amount on the right. The amount is quantity × rate, before discount and tax.</li>
  <li>Subtotal, discount, CGST, SGST or IGST, cess, round-off and <b>TOTAL</b>.</li>
  <li>Amount in words, bank details, a UPI QR code with "Scan to pay via UPI", and notes.</li>
  <li>Your footer message, such as "Thank you for your business!", your email, the cut line and blank lines to tear against.</li>
</ul>
</section>

<section id="not-on-receipts">
<h2>What a receipt leaves out</h2>
<p>To fit a narrow roll, receipts do not print: terms and conditions, the signature and stamp, extra pages, the due date, place of supply, client address, TDS, whole-bill discount lines, the exchange rate, watermarks, the reverse charge and composition notices, or the PDF style and colour. The custom invoice title is not used either.</p>
<p>If you need any of these, print that invoice on A4 or A5 instead.</p>
</section>

<section id="receipt-settings">
<h2>Changing how receipts look</h2>
<p>Font, boldness, capitals, spacing, darkness, what is shown, the QR size, the footer message, the cut mark and feed lines are all in <a href="print-settings.html#thermal">Print Settings, Thermal receipts</a>.</p>
</section>

<section id="receipt-problems">
<h2>When a receipt prints badly</h2>
<table>
  <tr><th>Problem</th><th>Try</th></tr>
  <tr><td>Text is cut off on the right</td><td>Use a smaller printable width: most 80 mm printers print 72 mm, and most 58 mm printers print 48 mm. Use <b>Custom size</b> if yours differs.</td></tr>
  <tr><td>Print is faint</td><td>Set <b>Font weight</b> to Bold or Ultra bold, and <b>Thermal ink darkness</b> to Dark.</td></tr>
  <tr><td>The printer jams or stops half-way</td><td>Turn on <a href="print-settings.html#thermal-compatibility">Buffer-safe mode</a>.</td></tr>
  <tr><td>Blurry text, or nothing prints</td><td>Set <b>Thermal print method</b> to <b>Via PDF</b>.</td></tr>
  <tr><td>Paper does not feed far enough to tear</td><td>Increase <b>Feed lines after cut</b>.</td></tr>
</table>
</section>
`,
},
];
