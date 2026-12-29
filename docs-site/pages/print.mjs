const ui = (s) => `<span class="ui">${s}</span>`;

export default [
{
  slug: 'print-settings',
  title: 'Print and PDF settings',
  nav: 'Print and PDF settings',
  lead: 'The app-wide defaults for how every invoice looks on paper and in a PDF: business-type presets, designs, thermal receipts, copies, watermarks, fonts, colours, languages and formats. Each part of the Print & PDF tab in Settings has a ? that opens its section here. Each invoice can still override the basics from its own Customise panel.',
  body: `
<section id="how-it-saves">
<h2>Print &amp; PDF Settings: how they save</h2>
<p>Open ${ui('Settings')} and click the ${ui('Print &amp; PDF')} tab. Use it once when you start, to make your invoices look the way you want, and again whenever you change printer or paper.</p>
<p>There is no Save button: every change is kept the moment you make it. The <a href="#preview">Live preview</a> on the right updates as you change things, using a sample invoice with your business name, so you can see the effect without touching a real invoice. On a narrow screen the preview moves below the settings.</p>
<p>Two buttons sit at the top of the card:</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('Reset defaults')}</td><td>Puts <b>every</b> print setting back to how it was on a fresh install, straight away and without asking. That includes your <a href="#templates">saved setups</a>, number prefixes, an older signature image and letterhead, so there is no way back: use it only to start over.</td></tr>
  <tr><td>${ui('Test Print')}</td><td>Sends a test print of the preview to your default printer. Pick the <b>Thermal (80mm)</b> preview tab first; in Split view it says the preview is not ready.</td></tr>
</table></div>
<p>These are the defaults for new invoices. On one invoice you can still turn things on or off under <a href="invoice-options.html#show-hide">Customise</a>.</p>
<h3>Something wrong?</h3>
<ul>
  <li><b>The preview does not change</b>: thermal settings show only on the <b>Thermal (80mm)</b> preview tab, and <a href="#pdf-font-scale">font scale</a> only in a downloaded PDF.</li>
  <li><b>I pressed Reset defaults by mistake</b>: there is no undo. Set things again, starting with the <a href="#business-type">print style</a> and the <a href="#visual-style">design</a> in <a href="#invoice-design">Invoice design</a>, which set most of them in two clicks.</li>
</ul>
</section>

<section id="invoice-design">
<h2>Invoice design</h2>
<p>The first card on the tab, <b>🎨 Invoice design</b>, holds everything about how your invoices look, from top to bottom:</p>
<ul>
  <li><a href="#business-type">Print style</a>: what prints on your bills, set by your business type.</li>
  <li><a href="#visual-style">Design</a>: ready-made designs, and your own <a href="#templates">saved setups</a> in the same list.</li>
  <li><a href="#template">Layout only</a>: the layout of A4 and A5 PDFs, keeping your colours.</li>
  <li><a href="#row-density">Row spacing</a>: how much space the item rows take on A4 and A5 PDFs.</li>
  <li><a href="#colours">Colours and fonts</a>: your own colours and the PDF font. It is folded shut; click it to open.</li>
</ul>
<h3>New invoices use the design you saved from the invoice screen</h3>
<p>A new invoice takes its design from the invoice screen: the <a href="invoice-options.html#style">PDF Style</a> chips in Customize, kept with ${ui('Use these for new invoices')}. Until you change that, it is <b>Classic</b>. While it is in use, a yellow note at the top of the card names it, and the design chosen here shows only in the preview and on invoices that have no design of their own.</p>
<p>${ui('Stop using it')} makes new invoices use the design chosen on this page instead. Invoices you have already saved keep their own design. Picking a PDF Style on the invoice screen again brings the note back.</p>
</section>

<section id="business-type">
<h3>Print style (from your business type)</h3>
<p>The top line says <b>Print style:</b> and the style in use, for example <b>Retail Shop / Kirana (from your business type)</b>. It decides what prints: a receipt or an A4 page, HSN codes, copies, the receipt footer and more. Your <a href="settings.html#business-type">business type</a> (Settings → Business) sets it: choosing a type and saving sets a dozen or so print settings in one go, and hides options that do not apply to you. Every setting stays editable afterwards. ${ui('Change business type')} opens the Business type card.</p>
<p>To print in another style without changing your business type, open <b>Use another print style (keeps your business type)</b> under it:</p>
<ol class="steps">
  <li><strong>Pick a style</strong>Click a card. The app asks <b>Apply "…" preset?</b> and says how many settings it will change.</li>
  <li><strong>Confirm</strong>Click ${ui('Apply preset')}. The card is marked <b>IN USE</b> and the preview changes.</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Print style</th><th>Set up for</th><th>Main settings it applies</th></tr>
  <tr><td>Retail Shop / Kirana</td><td>A counter with a thermal printer</td><td>Bold capitals, prints straight after saving, "Qty × Rate" lines, no HSN, "Thank you! Visit again!", cut mark and 2 feed lines</td></tr>
  <tr><td>Freelancer / Consultant</td><td>Professional A4 PDFs</td><td>Minimalist layout, HSN, amount in words, page numbers and header on long invoices</td></tr>
  <tr><td>Restaurant / Cafe / Bar</td><td>80 mm receipts with a big UPI QR</td><td>Bold, prints on save, no HSN or amount in words, large UPI QR, 3 feed lines, "Thanks for dining with us!"</td></tr>
  <tr><td>Wholesale / Trading</td><td>GST copies of goods invoices</td><td>Classic layout, three copies (ORIGINAL, DUPLICATE, TRIPLICATE), HSN, amount in words, darker print</td></tr>
  <tr><td>Manufacturing</td><td>Detailed A4 invoices</td><td>Corporate layout, HSN, amount in words, page numbers and header, invoice QR, three copies</td></tr>
  <tr><td>Service / Repair Shop</td><td>Simple single-copy bills</td><td>Classic layout, no HSN, amount in words, signature shown</td></tr>
</table></div>
<p>While a print style is chosen, options it does not need are hidden, and a note says <i>Some options are hidden because they don't apply to your … print style</i>. ${ui('Show all options')} in that note clears the print style so you can see everything; your settings stay as they are. Some options are marked <b>★ Recommended for your business</b>.</p>
<p><b>Everything</b> as the business type has no print style of its own: your print settings stay as they are.</p>
<figure><img src="assets/img/app-print-settings.png" alt="Business types, designs and the live preview." loading="lazy"><figcaption>Business types, designs and the live preview.</figcaption></figure>
</section>

<section id="visual-style">
<h3>Design</h3>
<p>Eight ready-made designs that set the colours and type for both PDFs and thermal receipts in one click. Each card shows a small invoice in its own colours; the one in use is marked <b>IN USE</b>. Click a card to use it, then change anything you like.</p>
<div class="table-wrap"><table>
  <tr><th>Design</th><th>Suits</th><th>Look</th></tr>
  <tr><td>Aurora</td><td>Freelancers, tech</td><td>Cool slate with electric blue</td></tr>
  <tr><td>Editorial</td><td>Law, consulting</td><td>Charcoal on warm ivory, capitals</td></tr>
  <tr><td>Executive</td><td>Enterprise, B2B</td><td>Deep navy with soft champagne</td></tr>
  <tr><td>Whisper</td><td>Designers, studios</td><td>Off-white, one hairline, nothing else</td></tr>
  <tr><td>Sunset</td><td>Retail, cafes, salons</td><td>Warm terracotta on cream, with a tagline</td></tr>
  <tr><td>Monoline</td><td>Developers, agencies</td><td>Monospace, dense rows, 90% size</td></tr>
  <tr><td>Nordic</td><td>SaaS, studios</td><td>Teal on frosted white</td></tr>
  <tr><td>Bold Retail</td><td>Fashion, sports</td><td>Black with a red accent, capitals</td></tr>
</table></div>
<div class="note info"><strong>A design applies at once</strong>
<p>Unlike print styles, a design is applied without asking. A few designs also change one or two other settings (Monoline shrinks the text to 90% and hides the "Qty × Rate" line; Sunset turns the tagline on), and those stay as they are when you pick another design.</p></div>
<p>Your <a href="#templates">saved setups</a> appear after the eight designs, with a dashed border.</p>
</section>

<section id="templates">
<h3>My saved setups</h3>
<p>Save your whole print setup under a name, so you can switch between setups (for example one for A4 and one for the receipt printer). ${ui('Reset defaults')} clears the saved setups too.</p>
<ol class="steps">
  <li><strong>Name it</strong>Under the designs, type a name in <b>Name this setup</b>, such as <i>Retail v1</i>.</li>
  <li><strong>Save it</strong>Click ${ui('Save this setup')}. It appears as a card after the designs.</li>
</ol>
<p>Click a saved setup's card to use it; the app asks first. It replaces all your print settings with the saved ones, so save the current setup first if you want to keep it. Your list of saved setups is never changed by using one. The bin on the card deletes it.</p>
</section>

<section id="template">
<h3>Layout only</h3>
<p>The row of chips under the designs changes only the header and table layout of A4 and A5 PDFs, and keeps your colours: Modern (a coloured header, the default), Classic (professional), Minimal (lots of white space), Corporate (formal blue), Minimalist (grey), Boxed grid (ruled boxes, like a quotation pad), Tally style (order boxes, an HSN tax summary and a declaration) and Compact GST (one thin-lined frame with small text). Each design sets one of these for you; the chip in use is filled in. Thermal receipts have their own compact layout.</p>
</section>

<section id="colours">
<h3>Colours and fonts</h3>
<p>Click <b>Colours and fonts</b> at the bottom of the card to open it. To match your brand, tick <b>Use my own colours</b> and set six colours with the colour picker or a hex code such as <code>#1e40af</code>. The preview changes as you go. ${ui('Reset colours to defaults')} undoes them.</p>
<div class="table-wrap"><table>
  <tr><th>Colour</th><th>Used for</th></tr>
  <tr><td>Primary text</td><td>Client name, item names, totals</td></tr>
  <tr><td>Muted text</td><td>Labels, addresses, dates and numbers</td></tr>
  <tr><td>Accent colour</td><td>Section titles and the table header</td></tr>
  <tr><td>Accent text</td><td>Text on the accent colour, usually white</td></tr>
  <tr><td>Header background</td><td>Behind the business name and invoice title</td></tr>
  <tr><td>Divider lines</td><td>Lines between sections and table rows</td></tr>
</table></div>
<p>Keep text dark on a light background so it prints clearly. The <a href="#pdf-font">PDF font family</a> and <a href="#pdf-font-scale">PDF font scale</a> are in the same place.</p>
</section>

<section id="pdf-font">
<h3>PDF font family</h3>
<p>In <b>Colours and fonts</b>. <b>Font used in generated PDFs</b>: Helvetica (clean, the default), Times New Roman (traditional and formal), or Courier (typewriter style). It applies to A4, A5, Letter and Legal PDFs; thermal receipts have their own <a href="#thermal-typography">font setting</a>.</p>
</section>

<section id="pdf-font-scale">
<h3>PDF font scale</h3>
<p>In <b>Colours and fonts</b>. A slider for the <b>Overall size</b> of the PDF, from 80% to 140% (100% to start). Smaller fits more on a page; larger is easier to read. At every size the invoice fills the width of the paper. The on-screen preview always shows 100%; download a PDF to see the result.</p>
</section>

<section id="thermal">
<h2>Thermal receipts</h2>
<p>Four groups, <b>Typography</b>, <b>Layout</b>, <b>Content</b> and <b>Footer</b>, that only affect 58 mm and 80 mm receipt printers (the small roll printers at shop counters). A4 and A5 PDFs are not changed by them.</p>
<p>They are hidden when your <a href="#business-type">business type</a> prints A4 or A5 PDFs (Freelancer, Service, Wholesale, Manufacturing); a grey note says so. Pick Retail or Restaurant, or ${ui('Show all options')}, to see them.</p>
<p>For setting a printer up from scratch, see <a href="thermal-printing.html">Thermal receipt printing</a>. Switch the preview to <b>Thermal (80mm)</b> to see your changes.</p>
</section>

<section id="thermal-typography">
<h3>Typography (Thermal receipts)</h3>
<div class="table-wrap"><table>
  <tr><th>Setting</th><th>Options</th><th>Default</th></tr>
  <tr><td>Font family</td><td>Monospace (Courier), made for thermal printers, or sans-serif (like Arial). For A4/A5 PDFs use <a href="#pdf-font">PDF font family</a>.</td><td>Monospace</td></tr>
  <tr><td>Font size</td><td>Small (fits more), Medium, Large, Extra Large (easier for older customers)</td><td>Medium</td></tr>
  <tr><td>Font weight</td><td>Normal, Bold, Ultra bold. Thermal heads print bold much darker, so bold is recommended.</td><td>Bold</td></tr>
  <tr><td>ALL CAPS mode</td><td>Every line in capitals, like big supermarket receipts</td><td>Off</td></tr>
</table></div>
</section>

<section id="thermal-layout">
<h3>Layout (thermal)</h3>
<div class="table-wrap"><table>
  <tr><th>Setting</th><th>Options</th><th>Default</th></tr>
  <tr><td>Line spacing</td><td>Compact (saves paper), Normal, Comfortable</td><td>Normal</td></tr>
  <tr><td>Header alignment</td><td>Centre, or left</td><td>Centre</td></tr>
  <tr><td>Thermal ink darkness</td><td>Standard, Dark (for older printers), Extra-dark. Darkens the logo and QR code so faded prints come out darker.</td><td>Standard</td></tr>
  <tr><td>Force ALL CAPS in header</td><td>Business name always in capitals</td><td>On</td></tr>
</table></div>
</section>

<section id="thermal-content">
<h3>Content (thermal)</h3>
<p>Tick or untick what prints on the receipt: <b>Show business logo</b>, <b>Show HSN code per item</b> (needed on GST tax invoices; turn off for informal counter receipts), <b>Show "Qty × Rate" line per item</b>, <b>Show amount in words</b>, <b>Show bank details</b> and <b>Show UPI QR code</b>. All are on to start. With the QR on, <b>UPI QR size</b> is Small, Medium (the default) or Large.</p>
<p>With both HSN and "Qty × Rate" off, items print as a compact single line.</p>
</section>

<section id="thermal-footer">
<h3>Footer (thermal)</h3>
<div class="table-wrap"><table>
  <tr><th>Setting</th><th>What it does</th><th>Default</th></tr>
  <tr><td>Custom footer message</td><td>Printed above the cut line. Leave blank for none.</td><td>"Thank you for your business!"</td></tr>
  <tr><td>Show cut mark ("✂ cut here")</td><td>For printers without an automatic cutter. Turn off if yours cuts by itself.</td><td>On</td></tr>
  <tr><td>Feed lines after cut</td><td>None, 1, 2, 3, 4 or 6 blank lines so the paper tears cleanly</td><td>2</td></tr>
  <tr><td>Show tagline</td><td>A line of your choice under the business name, typed in <b>Tagline text</b></td><td>Off</td></tr>
</table></div>
</section>

<section id="pdf-features">
<h2>PDF &amp; universal print features</h2>
<p>The grey box <b>📄 For every invoice, PDF and paper</b> (called PDF &amp; universal print features before version 1.10.90) holds the groups below. From version 1.10.90 Auto-print, Watermark, Multi-copy, Signature, Terms &amp; Conditions and Company letterhead are shown; the others, and the date and number format, are under ${ui('More print options')}: click it to open it (the app remembers it is open). They apply to every paper size, A4, A5, Letter, Legal and thermal, unless a group says otherwise. Each group title has its own ${ui('?')}.</p>
<p>Some groups only show for certain <a href="#business-type">business types</a>: Multi-copy for Wholesale and Manufacturing, Customer feedback QR and Reprint tracking for Retail and Restaurant, Dual currency for Freelancer and Service. With no business type chosen, everything shows.</p>
</section>

<section id="auto-print">
<h2>Auto-print</h2>
<p><b>Auto-print on save</b>: with this on, ${ui('Save &amp; Download')} also sends the invoice straight to your default printer, with no extra click. Made for busy shop counters. Off by default. It can also be turned on for one client only, in their details.</p>
</section>

<section id="watermark">
<h2>Watermark</h2>
<p>A large, faint diagonal word across every page of the PDF, such as PAID or DRAFT.</p>
<ol class="steps">
  <li><strong>Turn it on</strong>Tick <b>Show watermark</b>. More settings appear.</li>
  <li><strong>Choose the word</strong>Pick one under <b>Watermark text</b>: PAID, DUPLICATE (the default), DRAFT, OVERDUE, COPY, ORIGINAL, CANCELLED or REPRINT. Or tick <b>Use custom text instead of preset</b> and type your own in <b>Custom watermark text</b>, such as FOR INTERNAL USE.</li>
  <li><strong>Choose how strong</strong><b>Opacity</b>: very faint (5%) to very strong (40%); medium (15%) is the default.</li>
</ol>
<p>If you choose your own text and leave the box empty, no watermark prints. Watermarks are never printed on thermal receipts. Cancelled invoices get their own CANCELLED mark whatever this setting says.</p>
</section>

<section id="copies">
<h2>Multi-copy (GST rule 48)</h2>
<p>GST rules expect three copies of an invoice for goods (for the buyer, the transporter and yourself) and two for services. Tick <b>Print multiple copies with labels</b> and choose the <b>Number of copies</b>: 2 (Original + Duplicate, for services) or 3 (Original + Duplicate + Triplicate, for goods; the default). The PDF then holds every page once for each copy, labelled in a small box at the top right:</p>
<ul>
  <li>ORIGINAL FOR RECIPIENT</li>
  <li>DUPLICATE FOR TRANSPORTER</li>
  <li>TRIPLICATE FOR SUPPLIER</li>
</ul>
<p>Quotations, proformas and sales orders are not bills: they always print one copy with no label, and say "Quotation for", "Prepared for" or "Customer" where an invoice says "Bill to". A delivery challan says "To" and keeps its copies.</p>
<p>Shown for the Wholesale and Manufacturing business types, or with none chosen.</p>
</section>

<section id="multi-page">
<h2>Multi-page invoices</h2>
<div class="table-wrap"><table>
  <tr><th>Setting</th><th>What it does</th><th>Default</th></tr>
  <tr><td>Page numbers on pages 2+</td><td>Prints "Page 2 of 3" at the bottom right of the second page onwards. The first page is not numbered.</td><td>On</td></tr>
  <tr><td>Business name header on pages 2+</td><td>Repeats your business name, with a line under it, at the top of every page after the first</td><td>On</td></tr>
</table></div>
<p>Both only appear when an invoice runs to more than one page. Page breaks always fall between rows, and never through the signature, stamp or an image.</p>
</section>

<section id="margins">
<h2>Print margins (mm)</h2>
<p><b>Top</b>, <b>Bottom</b>, <b>Left</b> and <b>Right</b>, in millimetres, from 0 to 100 (all 0 to start). Use them when printing on pre-printed letterhead paper, to move the invoice clear of the printed logo, or to leave room for binding. For example, a top margin of 40 starts the invoice 4 cm down the page.</p>
</section>

<section id="verification-codes">
<h2>Verification codes</h2>
<ul>
  <li><strong>Invoice number as QR</strong>: an 18 mm QR code at the bottom right of the last page, captioned "Verify invoice". It holds the invoice number, or, if you type a <b>Verification URL (optional)</b> such as <code>https://mycompany.com/verify/{invoice_number}</code>, that address with the number filled in. Off by default.</li>
  <li><strong>Invoice number as barcode text</strong>: prints the invoice number large, in a typewriter font, at the bottom left of the last page, for filing. It is text, not a scannable barcode. Off by default.</li>
</ul>
<p>Neither is the GST e-invoice QR code; that comes with <a href="gst-returns.html#e-invoice">E-invoicing</a>.</p>
</section>

<section id="feedback-qr">
<h2>Customer feedback QR</h2>
<p>Tick <b>Feedback / review QR</b> to print a QR code at the bottom left of the PDF that opens any web address, such as your Google review page or a WhatsApp chat. Paste the address in <b>URL to encode</b>; it only prints once an address is entered. <b>Label above QR</b>, "Rate us · Give feedback" unless you change it, prints with the code. Shown for the Retail and Restaurant business types, or with none chosen.</p>
</section>

<section id="signature">
<h2>Signature</h2>
<p>Your signature and stamp are set in <a href="settings.html#branding">Settings → Business → Branding</a>; ${ui('Open Branding')} on this card takes you there. Whether an invoice prints the signature is switched on or off in <a href="invoice-options.html#show-hide">Customize</a>.</p>
<section id="signature-default">
<h3>Signature on invoices</h3>
<p>What new invoices print at the bottom right. It saves as soon as you pick:</p>
<ul>
  <li><b>Signatory block</b> (to start): For &lt;your business&gt;, your signature and stamp or a space to sign, a line and Authorized Signatory.</li>
  <li><b>No signatory block</b>: nothing there, and no note.</li>
  <li><b>Signature and stamp, with the note</b>: your uploaded signature and stamp, and under them the line "This is a system-generated invoice. No signature or stamp is required." With nothing uploaded, only the note prints.</li>
  <li><b>Computer-generated note only</b>: that line, and no signatory block. See <a href="invoice-options.html#system-generated-note">the system-generated note</a>.</li>
</ul>
<p>With more than one business, each business has its own choice. It changes only new invoices. One invoice can still be different: change it in <a href="invoice-options.html#show-hide">Customise invoice</a>. Invoices you saved before keep what they printed.</p>
<p><b>Which wins:</b> this choice and ${ui('Use these for new invoices')} on the invoice screen save the same thing, so the one you saved <b>last</b> is what new invoices start with. This box shows the current one.</p>
</section>
<h3>An older signature is saved here</h3>
<p>This card used to have its own signature upload. If you used it, the picture is kept and prints exactly as before: on invoices of a business with no signature in Branding, and on invoices you saved before you added one there. The card shows the picture with:</p>
<ul>
  <li><b>Print the older signature</b>: on to start. Turned off, the older picture does not print.</li>
  <li>${ui('Move it to Branding')}, shown while Branding has no signature: makes it this business's signature in Branding. A copy stays here for invoices you saved before. Settings opens at Branding with it, and anything you had not saved yet stays.</li>
  <li>${ui('Remove it')}: deletes the older picture after asking. Invoices you saved before, and any company with no signature in Branding, then print without one.</li>
</ul>
</section>

<section id="terms-page">
<h2>Terms &amp; Conditions on a separate page</h2>
<p><b>Print T&amp;C on a separate page</b> moves long terms and notes to a page of their own, instead of squeezing them under the totals. Only affects invoices that have terms. Off by default. Your terms themselves are kept in <a href="settings.html#terms">Terms &amp; Conditions Templates</a>.</p>
</section>

<section id="thermal-compatibility">
<h2>Layout &amp; printer compatibility</h2>
<ul>
  <li><strong>Compact upper header (fit more items on page 1)</strong>: tightens the space above the items table so more rows fit on the first page. Use it when invoices often spill onto page 2. Off by default.</li>
  <li><strong>Thermal buffer-safe mode</strong>: for cheap or old receipt printers that jam or stop half-way on large print jobs. Prints in black and white at lower quality. Off by default.</li>
  <li><strong>Thermal print method</strong>: <b>Direct HTML</b>, the default, sends sharp text straight to the printer. If your printer or browser mishandles it, choose <b>Via PDF</b>.</li>
</ul>
</section>

<section id="prefixes">
<h2>Custom prefix per invoice type (moved)</h2>
<p>From version 1.10.88 this is on the ${ui('Invoices')} tab of Settings, inside Invoice Number Format: see <a href="settings.html#type-prefixes">Prefix per document type</a>. Your prefixes are kept as they were.</p>
</section>

<section id="reprint">
<h2>Reprint tracking</h2>
<p><b>Show REPRINT badge on reprints</b>: once an invoice has been printed before, this prints a red "REPRINT · Copy #2" (and so on) at the top of each page, so a copy cannot pass as the original. Off by default. The app counts every print either way. Shown for the Retail and Restaurant business types, or with none chosen.</p>
</section>

<section id="pdf-quality">
<h2>PDF quality vs file size</h2>
<p><b>Print quality</b>: Draft (about half the file size, fine for email and WhatsApp), Standard (balanced), or HD (sharpest text, largest file, best for printing and keeping). HD is the default.</p>
</section>

<section id="dual-currency">
<h2>Dual currency display</h2>
<p>For rupee invoices to clients abroad. Tick <b>Show foreign-currency equivalent</b> to show the total in a second currency too.</p>
<ul>
  <li><b>Secondary currency</b>: USD, EUR, GBP, AED, SGD, AUD or JPY.</li>
  <li><b>Rate (1 USD = ? INR)</b>: you set it, 83 to start. There is no live exchange rate; update it yourself.</li>
  <li><b>Display position</b>: on a line below the ₹ amount, or in brackets after it.</li>
</ul>
<p>Shown for the Freelancer and Service business types, or with none chosen.</p>
<p>On an invoice billed in another currency (for example US dollars), the same switch adds the rupee total to the invoice's EXCHANGE RATE line, at that invoice's own rate: <i>1 USD = 84.1000 INR · Total ₹84,100.00</i>. See <a href="invoices.html#currency">Billing in another currency</a>.</p>
</section>

<section id="letterhead">
<h2>Company letterhead</h2>
<p>Your letterhead can be printed with each invoice, or you can print on paper that already has it.</p>
<ol class="steps">
  <li><strong>Turn it on</strong>Tick <b>Use pre-printed letterhead image</b>.</li>
  <li><strong>Paper already printed?</strong>Tick <b>My paper already has the letterhead printed on it</b>. Nothing is printed for the letterhead; the invoice goes in the space you leave with the top and bottom <a href="#margins">margins</a>. You can still upload a picture of your paper: it only shows on screen, to line things up.</li>
  <li><strong>Upload</strong>Otherwise, under <b>Upload letterhead</b>, pick a PNG, JPG or WebP picture of the full A4 page. It fills every page of the PDF and the print, and the invoice prints on top of it inside the margins. Until you upload one, a yellow warning says the switch does nothing yet.</li>
  <li><strong>Avoid printing your details twice</strong><b>Hide invoice header block</b>, on by default, drops the app's own header because the letterhead already has your name and address.</li>
</ol>
<p>${ui('Remove letterhead')} takes the picture off. Use <a href="#margins">Print margins</a> to keep the invoice clear of the letterhead's printed parts.</p>
</section>

<section id="print-darkness">
<h2>Print darkness</h2>
<p><b>Force darker text on printed PDF</b> darkens grey labels and addresses so they do not fade on paper printers. On by default. It only changes the PDF, not the screen. Turn it off if your printer already prints greys crisply.</p>
</section>

<section id="labels-language">
<h2>Section labels and language</h2>
<p><b>Language preset</b> prints the section labels in English, Hindi, Tamil, Marathi or Bengali. You can also type your own wording for six labels: <b>BILL TO</b>, <b>PLACE OF SUPPLY</b>, <b>BANK DETAILS</b>, <b>AMOUNT IN WORDS</b>, <b>TERMS &amp; CONDITIONS</b> and <b>NOTES</b>. The grey text in each box shows the current wording. Your own wording wins over the language; clear the box to go back.</p>
</section>

<section id="formats">
<h2>Formatting: date, number, currency</h2>
<p>Under ${ui('More print options')}, as <b>📅 Date, number and currency format</b> (called Formatting before version 1.10.90).</p>
<div class="table-wrap"><table>
  <tr><th>Setting</th><th>Options</th></tr>
  <tr><td>Date format</td><td>02 Apr 2026 (Indian, the default), 02-Apr-2026, 02/04/2026, 04/02/2026 (US), 2026-04-02, or ISO 8601</td></tr>
  <tr><td>Number grouping</td><td>1,00,000.00 (Indian, the default), 100,000.00 (Western), 100.000,00 (European)</td></tr>
  <tr><td>Decimal places</td><td>0, 2 (the default), 3 or 4</td></tr>
  <tr><td>Currency symbol position</td><td>Before the number (₹100, the default) or after it</td></tr>
</table></div>
</section>

<section id="round-off">
<h2>Round off invoice totals (moved)</h2>
<p>From version 1.10.88 this is on the ${ui('Invoices')} tab of Settings: see <a href="settings.html#round-off">Round off</a>. Your choice is kept as it was.</p>
</section>

<section id="row-density">
<h2>Row spacing</h2>
<p>In the <a href="#invoice-design">Invoice design</a> card, under Layout only: <b>Compact</b>, <b>Normal</b> (the default) or <b>Roomy</b>. It sets the space between the rows of the item table on A4 and A5 invoices, in every layout (Boxed grid and Tally style too), on screen, in the PDF and on paper. <b>Compact</b> fits more items on a page and saves paper; in Boxed grid and Tally style it also makes the empty rows under the items shorter. Normal is how invoices have always looked. It is a print setting, so an invoice you saved earlier uses the choice in force when you print or download it again. Thermal receipts have their own <a href="#thermal-layout">Line spacing</a>.</p>
<p>Until version 1.10.88 this was <b>Row density</b>, lower down the tab; what you chose there is kept (Comfortable is now called Roomy).</p>
</section>

<section id="tax-rates">
<h2>Custom tax rate presets (moved)</h2>
<p>From version 1.10.88 these are on the ${ui('Invoices')} tab of Settings: see <a href="settings.html#tax-rates">Your own tax rates</a>. Your rates are kept as they were.</p>
</section>

<section id="preview">
<h2>Live preview</h2>
<p>On the right of the tab (below the settings on a narrow screen). Three tabs: <b>📄 PDF (A4)</b>, <b>🖨 Thermal (80mm)</b>, and <b>⊞ Split view</b> with both side by side. It shows a sample invoice numbered TEST/PRINT/0001 with three items, using your business name, so terms and notes are not shown. Some settings, such as <a href="#pdf-font-scale">font scale</a>, only show in a downloaded PDF.</p>
</section>
`,
},
];
