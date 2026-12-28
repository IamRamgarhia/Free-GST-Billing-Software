const ui = (s) => `<span class="ui">${s}</span>`;
const img = (f) => `assets/img/${f}`;
const key = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join(' + ');

export default [
// =============================================================================
{
  slug: 'purchases',
  title: 'Purchase bills',
  lead: 'Record every supplier bill, so the GST you paid comes back as input tax credit and your stock stays right. Includes reading a bill from a photo, importing bills from a CSV file, and purchase orders to send suppliers.',
  body: `
<div class="note info"><strong>Purchase bill or expense?</strong>
<p>Use <b>Purchases</b> for goods you buy to sell or to make things with (stock), from a supplier's tax invoice. Use <a href="expenses.html">Expenses</a> for running costs that are not stock: rent, electricity, phone, software, travel, salary. Enter each bill in one place only. A bill entered in both is counted twice, and its GST is claimed twice in GSTR-3B.</p></div>

<section id="purchase-list">
<h2>The purchase list</h2>
<p>Open <b>Purchases</b> from the menu. The screen is called <b>Purchases</b>, like the menu item. Then buttons sit under the title: ${ui('Purchase bills')} (the list on this page), ${ui('Purchase orders')} (when turned on), ${ui('Returns')} and ${ui('Suppliers')} (see <a href="#suppliers">Saved suppliers</a>).</p>
<p>The screen's buttons. ${ui('Add Purchase Bill')} is at the top right; the others are at the top of the <a href="shortcuts.html#gear-menu">gear menu</a>, with their names.</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('Import from image (OCR)')}</td><td>Reads a photo of a supplier's bill and fills the form for you. See <a href="#ocr">Reading a bill from a photo</a>.</td></tr>
  <tr><td>${ui('Import / export CSV')}</td><td>Brings in many bills at once from a spreadsheet, or saves all of them as one CSV. See <a href="#csv-purchases">Importing purchase bills from CSV</a>.</td></tr>
  <tr><td>${ui('Add Purchase Bill')}</td><td>Opens a blank purchase bill. See <a href="#add-purchase">Adding a purchase bill</a>.</td></tr>
</table></div>

<h3>The four totals</h3>
<p><b>Total Purchases</b> is the full value of the bills shown, with GST, cess and round-off. <b>Owed to suppliers</b> is what you still have to pay on those bills (see <a href="#owed-to-suppliers">What you owe suppliers</a>). <b>GST (ITC Eligible)</b> is the GST on those bills (CGST + SGST + IGST, without cess): the input tax credit they give you. <b>Entries</b> is how many bills are shown. All four follow the search and filters below them, so picking last year shows last year's totals.</p>

<h3>Search and filters</h3>
<ul>
  <li><b>Search supplier, bill no., purchase no...</b>: type part of a supplier's name, their bill number, your <a href="#purchase-number">purchase number</a> (such as <code>PUR/26-27/0012</code>), their GSTIN, or a serial number / IMEI on one of its lines (<a href="#purchase-items">Serial No. column</a>).</li>
  <li><b>Year</b>: the current financial year (April to March) to start. Pick one of the last five years, or <b>All years</b>.</li>
  <li><b>All bills</b> / <b>Unpaid / Partly paid</b> / <b>Paid</b>: pick <b>Unpaid / Partly paid</b> to see only the bills you still have to pay.</li>
  <li><b>Cost centre</b>: only when <a href="reports.html#cost-centres">cost centres</a> are turned on. <b>All cost centres</b>, <b>No cost centre</b>, or one branch, site or project.</li>
  <li>The red ${ui('✕')} clears the search, the status and the cost centre. The year stays as it is.</li>
</ul>

<h3>Purchase Records</h3>
<p>The table lists <b>Date</b>, <b>Supplier</b>, <b>GSTIN</b>, <b>Supplier bill no.</b> (with your <a href="#purchase-number">purchase number</a> in small grey letters under it; none on bills saved before 28 Nov 2026), <b>Taxable</b> (value before GST), <b>Tax</b> (GST), <b>Total</b>, <b>Balance due</b> (what is still to pay, in red; a dash when nothing is), <b>Status</b> and <b>Actions</b>, newest first, with a <b>Total</b> row at the bottom. The ${ui('Print / PDF')}, ${ui('Excel')} and ${ui('CSV')} buttons at the top of the table save the <a href="#export">purchase register</a>. ${ui('Supplier statement')} beside them opens one supplier's account: see <a href="#supplier-statement">Supplier statement</a>.</p>
<p>Click a column header (Date, Supplier, Supplier bill no., Taxable, Tax, Total, Balance due or Status) to sort the list by it: the first click sorts A to Z (oldest or lowest first), the second Z to A (newest or highest first), the third puts the usual order back. A small arrow on the header shows the sort. Each list remembers its sort on this computer and browser.</p>
<div class="table-wrap"><table>
  <tr><th>On each row</th><th>What it does</th></tr>
  <tr><td><b>Status</b> dropdown</td><td>Unpaid, Partly paid or Paid. Picking Paid or Unpaid saves at once; Partly paid opens the payment window for the amount. See <a href="#mark-paid">Marking a bill paid from the list</a>.</td></tr>
  <tr><td>Eye (View)</td><td>Opens the bill to look at, without downloading anything. See <a href="#view-bill">Viewing a bill</a>.</td></tr>
  <tr><td>Pencil (Edit)</td><td>Opens the bill on its own page (<b>Edit purchase bill</b>) to change it.</td></tr>
  <tr><td>${ui('₹')} (Payment, green)</td><td>Records a payment to the supplier, and shows the payments already made. See <a href="#record-payment">Recording a payment to a supplier</a>.</td></tr>
  <tr><td>${ui('⋯')} Return to supplier (debit note)</td><td>Sends goods back to the supplier. See <a href="#purchase-returns">Returning goods to a supplier</a>. Shown while anything on the bill can still go back.</td></tr>
  <tr><td>${ui('⋯')} Delete</td><td>Deletes the bill, after asking. Its quantities are taken back out of stock (see <a href="#stock">What saving does to your products</a>). GST credit already claimed in a return you filed stays as filed. The message <b>Purchase … deleted</b> has an ${ui('Undo')} button for about ten seconds: it brings the bill back as it was, with its payments, and puts its quantities back into stock.</td></tr>
</table></div>
<section id="tick-boxes">
<h3>Ticking several bills</h3>
<p>Each row has a tick box at the left; the box in the header ticks every bill shown (the search and filters decide which). While any are ticked, a bar above the table says how many and has:</p>
<ul>
  <li>${ui('Mark paid')}: records a payment for the balance on each ticked bill that is not paid yet. It asks once how they were paid (Cash, UPI, Bank transfer...), with the way you used last time already chosen. Cash payments go into the Cash book.</li>
  <li>${ui('Print / PDF')}, ${ui('Excel')} and ${ui('CSV')}: the <a href="#export">purchase register</a> of the ticked bills only.</li>
  <li>${ui('Delete')}: deletes the ticked bills after asking, and takes their quantities back out of stock. Bills with a debit note are left as they are. ${ui('Undo')} on the message that follows brings them all back, with their stock.</li>
  <li>${ui('✕')} clears the ticks.</li>
</ul>
<p>When the books are closed (<a href="backup.html#close-books">Close the books</a>), a bill dated on or before that day cannot be deleted, as with one bill: the message says how many could not be, and why. Marking paid still works, since a payment does not change the closed month.</p>
</section>
<p>With no bills yet, the table says <b>No purchase bills recorded yet.</b> with an ${ui('Add Purchase Bill')} button. If you have bills but the filters hide them all, it says <b>No purchases match your filters.</b>: clear the search or pick <b>All years</b>.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>A bill I entered is missing.</b> Check the year: a bill dated March 2026 is in FY 2025-26, not the current year. Pick <b>All years</b> and search for the invoice number. Also check the business selected in the sidebar: each business sees only its own bills.</p>
<p><b>The same bills show under two businesses.</b> They were saved before you kept businesses separate. See <a href="#unassigned">Not assigned to a business</a>.</p></div>
</section>

<section id="view-bill">
<h3>Viewing a bill</h3>
<p>Click the eye on a row. A window titled <b>Purchase Bill · </b><i>invoice number</i> shows:</p>
<ul>
  <li>your <b>Purchase no.</b> (when the bill has one), the date, payment status, and <b>Intrastate (CGST+SGST)</b> or <b>Interstate (IGST)</b>;</li>
  <li>the <b>Supplier</b> box: name, address and GSTIN;</li>
  <li>the items: <b>#</b>, <b>Description</b>, <b>HSN</b>, <b>Qty</b>, <b>Rate</b>, <b>GST%</b> and <b>Amount</b> (quantity × rate, plus GST);</li>
  <li>the totals: <b>Taxable</b>, then <b>CGST</b> and <b>SGST</b> (half each) or <b>IGST</b>, <b>Cess</b> and <b>Round-off</b> when there are any, and the <b>TOTAL</b>;</li>
  <li><b>Less: TDS</b> and <b>Paid to supplier</b> when you keep back TDS, then <b>Paid</b> (the payments added up) and <b>Balance due</b>;</li>
  <li><b>Payments made</b>: each payment's date, amount, mode and reference;</li>
  <li>the note, if the bill has one.</li>
</ul>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('Close')}</td><td>Closes the window. Clicking outside it does the same.</td></tr>
  <tr><td>${ui('Payments')}</td><td>Opens the payment window to record, change or delete a payment. See <a href="#record-payment">Recording a payment to a supplier</a>.</td></tr>
  <tr><td>${ui('Edit')}</td><td>Opens the bill on its own page to change it.</td></tr>
  <tr><td>${ui('Download PDF')}</td><td>Saves a one-page A4 <b>PURCHASE BILL</b> PDF named <code>Purchase-</code><i>supplier bill no</i><code>-</code><i>date</i><code>.pdf</code>, with your <b>Purchase no.</b> and the <b>Supplier bill no.</b> at the top, the supplier, the items, the tax split and the total, then the payments made, <b>Paid</b> and <b>Balance due</b>. Long item names wrap onto more lines instead of being cut. The coloured lines follow your PDF accent colour in <a href="print-settings.html#colours">print settings</a>.</td></tr>
</table></div>
<p>This PDF is your own record of the bill. It is not a tax invoice: the supplier's bill is.</p>
</section>

<section id="add-purchase">
<h2>Adding a purchase bill</h2>
<p>Shortcut: ${key('Ctrl', 'Alt', 'N')} opens a new purchase bill from any screen (when you are not typing in a box).</p>
<p>Click ${ui('Add Purchase Bill')}. The bill opens as a full page, like New Invoice: <b>New purchase bill</b> at the top (<b>Edit purchase bill</b> when you clicked a pencil), with ${ui('Back')} beside the title. The page has three parts, <b>Supplier and bill</b>, <b>Items</b> and <b>TDS and round-off</b>, and a bar along the bottom of the screen with the totals, ${ui('Cancel')} and ${ui('Save')}. Copy the details from the supplier's bill.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to put in</th></tr>
  <tr><td><b>Date *</b></td><td>The date on the supplier's bill. Today to start. This decides which month's GSTR-3B the credit goes into.</td></tr>
  <tr><td><b>Payment Status</b></td><td>Unpaid (to start) or Paid. Paid records one payment for the whole amount. To record what you actually paid (a part payment, UPI, cash), save the bill and use the green ${ui('₹')} button in the list. Once a bill has payments, this box only shows its status. See <a href="#payment-status">Paying suppliers</a>.</td></tr>
  <tr><td><b>Supplier Name *</b></td><td>Required. Your <a href="#suppliers">saved suppliers</a> are listed first (marked <b>Saved supplier</b>), then suppliers from your earlier bills. Picking one fills in their GSTIN, address and <b>Inter-state purchase</b> (a saved supplier's from their GSTIN or state, an earlier one's from their last bill). Only boxes you left empty, or that the app filled, are changed.</td></tr>
  <tr><td><b>Supplier GSTIN</b></td><td>The supplier's 15-character GST number, from the top of their bill. Typing the full GSTIN ticks or unticks <b>Inter-state purchase</b> for you (see <a href="#interstate">Suppliers in another state</a>). Leave it blank for an unregistered supplier.</td></tr>
  <tr><td><b>Supplier Address (optional)</b></td><td>Street, city, state. Printed on the purchase bill PDF.</td></tr>
  <tr><td><b>Supplier bill no. *</b></td><td>Required. The <i>supplier's</i> bill (invoice) number exactly as printed, such as <code>GS/2026/0457</code>. GSTR-2B matching, the purchase register and the GST exports use it, so do not shorten it.</td></tr>
  <tr><td><b>Purchase no.</b></td><td>Your own number for the bill, such as <code>PUR/26-27/0001</code>. Filled in for you; you can change it. See <a href="#purchase-number">Your purchase number</a>.</td></tr>
  <tr><td><b>Note (optional)</b></td><td>Anything for yourself, such as "paid by cheque 004512".</td></tr>
  <tr><td><b>Cost centre</b></td><td>Only when cost centres are on. The branch, site or project this bill belongs to, or <b>None</b>. See <a href="reports.html#cost-centres">Cost centres</a>.</td></tr>
  <tr><td><b>Inter-state purchase</b></td><td>Tick when the supplier charged IGST. See <a href="#interstate">Suppliers in another state</a>.</td></tr>
</table></div>
<p>Under the fields come the <a href="#purchase-items">Items</a> and the <a href="#bill-discount">Discount on whole bill</a>, then <a href="#purchase-tds">TDS deducted</a> and <a href="#round-off">Apply round-off</a>.</p>
<h3 id="purchase-totals">The totals bar</h3>
<p>The bar at the bottom of the screen stays in view while you scroll, and adds up as you type: <b>Discount on bill</b> (when there is one), <b>Taxable</b>, <b>CGST</b> and <b>SGST</b> (or <b>IGST</b> for an inter-state bill), <b>Cess</b> (when there is any) and <b>Round-off</b> (when ticked). In large letters on the right is <b>Total payable</b>: what you pay the supplier for this bill. With TDS or reverse charge, the bar also shows <b>Bill total</b> and what comes off it (<b>Less TDS</b>, <b>Less GST you pay (reverse charge)</b>), and Total payable is what is left. When you edit a bill that is already part paid, <b>Balance due</b> under it, in red, is what is still to pay after its payments (and any goods returned). On a purchase order the big figure is <b>Order total</b>.</p>
<ol class="steps">
  <li><strong>Supplier</strong>Type the supplier's name. If you have bought from them before, pick them from the list: GSTIN and address fill in.</li>
  <li><strong>Bill details</strong>Set the <b>Date</b> and type the <b>Supplier bill no.</b> from their bill. Leave <b>Purchase no.</b> as it is. Leave <b>Payment Status</b> on Unpaid and record the payment after saving (<a href="#record-payment">see how</a>), or pick Paid if you paid it all and do not need the details.</li>
  <li><strong>Items</strong>Add one row for each line on their bill: name, HSN, quantity, rate before GST, and GST rate. See <a href="#purchase-items">Items on the bill</a>.</li>
  <li><strong>Check the total</strong>Each item line shows its <b>Amount</b>, and the bar at the bottom shows Taxable, CGST and SGST (or IGST), Cess and <b>Total payable</b>. Compare them with the supplier's bill. If only the paise differ, tick <b>Apply round-off</b>.</li>
  <li><strong>Save</strong>Click ${ui('Save')} (${ui('Update')} when editing), or press ${key('Ctrl', 'S')}. ${ui('Cancel')}, ${ui('Back')} or ${key('Esc')} goes back to the list without saving.</li>
</ol>
<p>After saving, the message <b>Purchase added — items synced to Products.</b> appears, the bill is at the top of the list, and the quantities are added to your <a href="#stock">product stock</a>. When an <b>MRP</b> on a line changed a product's MRP, the message ends with <b>MRP updated in Products for</b> and the product names.</p>
<p><b>Leaving without saving.</b> If you changed anything, ${ui('Cancel')}, ${ui('Back')}, ${key('Esc')}, picking another page in the menu, or closing the browser tab asks first: <b>Leave without saving?</b> ${ui('Stay here')} keeps the page as it is; ${ui('Leave without saving')} throws the changes away. Nothing changed: it goes straight back. ${key('Esc')} first closes a list or a window that is open on the page.</p>
<p>A bill made from a purchase order shows <b>From purchase order</b> <i>PO number</i> under the title. See <a href="#convert-po">Turning a purchase order into a bill</a>.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Supplier name is required"</b> or <b>"Supplier bill no. is required"</b>: fill in that field. <b>"Add at least one item with a quantity and rate"</b>: a bill needs at least one item with a name, a quantity and a rate above zero.</p>
<p><b>My total does not match the supplier's bill.</b> Check that <b>Rate</b> is the price <i>before</i> GST (the taxable rate), that each <b>GST %</b> is right, and that cess is entered. Then check <b>Inter-state purchase</b>: it changes the split, not the total. Paise differences are what round-off is for.</p>
<p><b>The wrong GSTIN came in when I picked a supplier.</b> The suggestion uses their last bill. Type the correct GSTIN over it; it is kept.</p>
<p><b>"Failed to save purchase"</b>: the app could not reach its data. See <a href="troubleshooting.html#saving">Saving problems</a>.</p></div>
</section>

<section id="purchase-number">
<h3>Your purchase number</h3>
<p>Every new purchase bill gets a number of your own, <code>PUR/26-27/0001</code>, <code>PUR/26-27/0002</code> and so on, as soon as the form opens. <code>26-27</code> is the financial year (April to March) of the bill's <b>Date</b>, and the count starts again at <code>0001</code> each April. Each business has its own numbers. It is your voucher number for filing the paper bill and for your accountant; the <b>Supplier bill no.</b> stays the supplier's number, and GST returns use that one.</p>
<ul>
  <li>Change the <b>Date</b> to last year and the number follows (<code>PUR/25-26/...</code>), as long as you have not typed over it.</li>
  <li>You can type your own number, for example to carry on from your old books mid-year: type <code>PUR/26-27/0150</code> and the next bill gets <code>PUR/26-27/0151</code>. A number in another style is kept as typed and does not change the count.</li>
  <li>Empty the box and ${ui('Save')} gives the bill the next free number. Two bills cannot have the same purchase number: Save says <b>"Purchase no. … is already used by another purchase bill"</b>.</li>
  <li>Bills saved before 28 Nov 2026 have no purchase number and work as before. Editing one leaves the box empty unless you type a number in.</li>
</ul>
<h3>The same supplier bill entered twice</h3>
<p>When you save, the app checks your other bills for the same supplier (by GSTIN when both bills have one, otherwise by name, capital letters and spaces at the ends ignored) with the same <b>Supplier bill no.</b>. If it finds one, it asks first: <b>This supplier bill is already entered</b>, with the date and purchase number it was entered as. ${ui('Go back')} keeps the form open so you can check; ${ui('Save anyway')} saves it. Entering a bill twice counts the purchase, its GST credit and its stock twice.</p>
</section>

<section id="suppliers">
<h2>Saved suppliers</h2>
<p><b>Suppliers</b> in the menu (in Stock &amp; buying, after Purchases) opens this list straight away. The ${ui('Suppliers')} button under the Purchases title lists the suppliers you have saved for the business selected in the sidebar: <b>Name</b> (with the address under it), <b>GSTIN</b>, <b>State</b>, <b>Phone</b> and <b>Email</b>. Save the ones you buy from often: on a purchase bill they come first in the <b>Supplier Name</b> list, and picking one fills in the GSTIN, address and Inter-state purchase.</p>
<ol class="steps">
  <li><strong>Add</strong>Click ${ui('Add supplier')}. Only <b>Supplier name</b> is required.</li>
  <li><strong>GSTIN</strong>Optional. A full GSTIN is checked (15 characters and its own check digit), and the <b>State</b> fills in from it. Without a GSTIN, pick the state from the list: it decides <b>Inter-state purchase</b> on the bill.</li>
  <li><strong>The rest</strong><b>Address</b>, <b>Phone</b>, <b>Email</b> and <b>Drug licence no.</b> (for medicines), all optional. Click ${ui('Save')}.</li>
</ol>
<p><b>From a bill:</b> when you save a purchase bill with a new supplier name, that supplier is saved too, with the GSTIN and address on the bill. For suppliers on older or imported bills, ${ui('Add … from your bills')} at the top of this list adds them all at once.</p>
<p>To save one before the bill, type the name on a purchase bill, and ${ui('Save … as a supplier')} shows under the Supplier Name box. Click it to save that supplier with the GSTIN and address typed on the bill (the state comes from the GSTIN).</p>
<p><b>Search:</b> type in the box above the list to show only the suppliers whose name, GSTIN, phone, email, address (a city, say), state, drug licence no. or <a href="settings.html#your-fields">your supplier fields</a> hold what you typed.</p>
<p>The pencil on a row edits a supplier; the red bin deletes one, after asking. Bills already saved keep the supplier's name, GSTIN and address as they were: editing or deleting a saved supplier changes no bill. Saved suppliers are in your backups with your purchase bills.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"This GSTIN does not look right"</b>: a character is mistyped or missing. Copy it again from the supplier's bill. <b>"… is already saved"</b>: a supplier with that name is in the list already; edit that one.</p></div>
</section>

<section id="suppliers-csv">
<h3>Importing and exporting suppliers as CSV</h3>
<p>Moving your supplier list from Excel, Vyapar or another program? ${ui('Import CSV')} at the top of the Suppliers list adds many at once, one per row.</p>
<ol class="steps">
  <li><strong>Get the sample file</strong>Click ${ui('Import CSV')}, then ${ui('Download sample file')}. <code>Suppliers-sample.csv</code> has the right column headings, two demo suppliers and a column for each of your supplier fields.</li>
  <li><strong>Fill it in</strong>Replace the demo rows with your suppliers and save as CSV (or keep it as an Excel <code>.xlsx</code>).</li>
  <li><strong>Choose the file</strong>Click ${ui('Choose file')}. Nothing is saved yet: the window shows how many are new, how many already saved get empty details filled in, how many are skipped, and each row with a problem.</li>
  <li><strong>Import</strong>Click ${ui('Import')} (such as <b>Import 12</b>).</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Column heading</th><th>Holds</th></tr>
  <tr><td><code>Name</code> (or <code>Supplier</code>, <code>Supplier Name</code>, <code>Vendor</code>)</td><td>Required. Rows without a name are skipped.</td></tr>
  <tr><td><code>GSTIN</code></td><td>Optional. Checked as on the form; the state comes from it.</td></tr>
  <tr><td><code>Phone</code>, <code>Email</code>, <code>Address</code>, <code>State</code>, <code>Drug Licence No.</code></td><td>Optional. The state can be a name or a 2-digit GST code.</td></tr>
  <tr><td><code>Opening Balance</code>, <code>Opening Balance Date</code></td><td>Optional. What you owed them when you started (a minus amount: they owed you), and its date; without a date, 1 April of this financial year. See <a href="#supplier-opening-balance">Supplier opening balance</a>.</td></tr>
  <tr><td>A column named like each of your supplier fields</td><td>Optional, unless the field is <b>Required</b>. A list field must hold one of its choices.</td></tr>
</table></div>
<p><b>No duplicates:</b> a supplier is found by its GSTIN first, then by its name (any capitals). One already saved is never added again and never renamed: details empty on it (phone, address, an opening balance, a field) are filled in from the file, and nothing already filled is changed. Repeats inside the file are skipped, so importing the same file twice is safe. New suppliers belong to the business selected in the sidebar.</p>
<p><b>Export:</b> the ${ui('CSV')}, ${ui('Excel')} and ${ui('Print / PDF')} buttons next to the search box save the suppliers shown in the import's own columns, with a column for each of your supplier fields.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p>Each problem names the row: "Row 5 (Demo Mills): GSTIN … does not look right", "Opening Balance must be a number", "Terms: pick one from the list" or "Fill in CIN". Fix those rows and choose the file again; the rows already imported are then skipped. Purchase bills have their own import: <a href="#csv-purchases">Importing purchase bills</a>.</p></div>
</section>

<section id="supplier-opening-balance">
<h3>Supplier opening balance</h3>
<p>Starting with this app when you already owe a supplier money from before (or they owe you, say a refund)? Type it on the saved supplier, so your account with them is right from day one.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to fill in</th></tr>
  <tr><td>Opening balance</td><td>The amount, without a minus sign. Leave it blank (or 0) when there is none.</td></tr>
  <tr><td>As on</td><td>The date of that balance. It starts as 1 April, the start of this financial year.</td></tr>
  <tr><td>It is</td><td><b>You owe them</b> (you still have to pay them) or <b>They owe you</b>.</td></tr>
</table></div>
<p>It counts in the <a href="#supplier-statement">Supplier statement</a> (a row <b>Opening balance</b> on its date), <a href="reports.html#supplier-outstanding">Reports, Party Outstanding</a> with <b>You owe suppliers</b> (in the month of its date), and under the <a href="#owed-to-suppliers">Owed to suppliers</a> card (<b>plus … opening balances</b>). The Suppliers list shows what is left of it in an <b>Opening balance</b> column. It belongs to the business the supplier is saved in.</p>
<p><b>When you pay it:</b> on the supplier's row click the green ${ui('Pay opening balance')} button (₹). It shows what is still to pay; type the <b>Amount</b>, <b>Date</b>, <b>Paid by</b> (cash, UPI, bank transfer, cheque, card or other) and a reference, and click ${ui('Save payment')}. The payment is on no purchase bill. Payments made so far are listed in the same window, each with a bin to delete it. A cash payment shows in the <a href="cash-book.html#from-elsewhere">Cash book</a> as money out, <b>Opening balance payment</b>.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Payments of … are more than the … opening balance"</b>: you paid more than it; check the amount. To pay for a bill entered in the app, use that bill's ${ui('Payments')} instead. <b>"Payments against the opening balance need an amount you owe this supplier"</b>: delete those payments first, then clear or change the opening balance.</p></div>
</section>

<section id="purchase-tds">
<h3>TDS on a purchase bill</h3>
<p>If you must deduct income-tax TDS when you pay this supplier, record it on the bill. In <b>TDS and round-off</b>, under the items, tick ${ui('TDS deducted')}:</p>
<ol class="steps">
  <li><strong>Payment for</strong>Pick what you pay for: ${ui('Contractor work')}, ${ui('Professional fees')}, ${ui('Technical services or call centre')}, ${ui('Rent of machinery or equipment')}, ${ui('Rent of land, building or furniture')}, ${ui('Commission or brokerage')}, ${ui('Purchase of goods')} or ${ui('Payment to a non-resident')}. The section and its rate fill in. A new bill from a supplier you paid before starts with the same choice.</li>
  <li><strong>Who is paid</strong>The PAN is read from the supplier's GSTIN. No GSTIN? Type the PAN in ${ui("Supplier's PAN")}. For a contractor, the PAN also says the rate: 1% for an individual or HUF, 2% for a company, firm or anyone else. Change ${ui('Supplier is')} if needed.</li>
  <li><strong>Check</strong>Under the boxes you see the section under the Income-tax Act, 2025 and its old number (for example <b>393(1) Sl. 6(i)</b>, was <b>194C</b>). The bar at the bottom shows <b>Bill total</b>, <b>Less TDS</b> and <b>Total payable</b>: that is what you pay. The bill total and the GST credit do not change.</li>
  <li><strong>Change it if you need to</strong>You can still pick another section, change the <b>Rate %</b> (for example for a lower-deduction certificate) or type an exact amount.</li>
</ol>
<p><b>The limits.</b> For bills dated from 1 April 2026 the app adds up this tax year's bills from the same supplier for the same kind of payment, and deducts only when the limit is crossed:</p>
<table>
  <tr><th>Payment for</th><th>Section (old)</th><th>Rate</th><th>No TDS until</th></tr>
  <tr><td>Contractor work</td><td>393(1) Sl. 6(i) (194C)</td><td>1% individual / HUF, 2% others</td><td>₹30,000 on one bill, or ₹1,00,000 in the year</td></tr>
  <tr><td>Professional fees</td><td>393(1) Sl. 6(iii) (194J)</td><td>10%</td><td>₹50,000 in the year</td></tr>
  <tr><td>Technical services</td><td>393(1) Sl. 6(iii) (194J)</td><td>2%</td><td>₹50,000 in the year (shared with professional fees)</td></tr>
  <tr><td>Rent of machinery</td><td>393(1) Sl. 2(ii) (194I)</td><td>2%</td><td>₹50,000 for a month</td></tr>
  <tr><td>Rent of land or building</td><td>393(1) Sl. 2(ii) (194I)</td><td>10%</td><td>₹50,000 for a month</td></tr>
  <tr><td>Commission or brokerage</td><td>393(1) Sl. 1(ii) (194H)</td><td>2%</td><td>₹20,000 in the year</td></tr>
  <tr><td>Purchase of goods</td><td>393(1) Sl. 8(ii) (194Q)</td><td>0.1%</td><td>₹50 lakh in the year; TDS only on the part above it</td></tr>
</table>
<p>Below the limit the bill shows <b>No TDS yet</b> and how much you have paid so far. When a bill takes the year past the yearly limit, the law wants TDS on the whole amount, so that bill also takes the earlier bills that had no TDS, and a note says so. Rent is checked bill by bill, as one month's rent.</p>
<p><b>No PAN.</b> If the supplier has not given a valid PAN, TDS is at the higher rate: 20%, or 5% for purchase of goods (section 397(2) of the 2025 Act, old 206AA). A note shows it. Type the PAN when they give it and the usual rate comes back.</p>
<div class="note info"><strong>Who must deduct</strong><p>These rules are for a company, a firm or another body, and for an individual or HUF whose sales last year were above ₹1 crore (₹50 lakh for a profession). Purchase of goods applies only if your turnover last year was above ₹10 crore. A transporter with 10 or fewer goods carriages who gives you a declaration with a PAN needs no TDS. Bills dated before 1 April 2026 use the 1961 Act's sections and are worked out from the first rupee. If unsure, ask your CA.</p></div>
<p>When you <a href="#record-payment">record payments</a> on this bill, they are measured against <b>Total payable</b> (shown as <b>Paid to supplier</b> on the view and the PDF), not the bill total: paying that amount makes the bill <b>Paid</b>, and its <b>Balance due</b> is what is left of it.</p>
<p>The view and the PDF of the bill show the TDS and <b>Paid to supplier</b> under the total. Every bill with TDS is listed in <a href="reports.html#tds-on-purchases">Reports, TDS &amp; TCS</a>, with a <a href="reports.html#tds-ca-summary">quarterly summary for your CA</a>. You need a TAN to deduct TDS.</p>
</section>

<section id="purchase-items">
<h3>Items on the bill</h3>
<p>Each row of <b>Items</b> is one line of the supplier's bill.</p>
<div class="table-wrap"><table>
  <tr><th>Column</th><th>What to put in</th></tr>
  <tr><td><b>Name</b></td><td>The item. As you type, your products and items from earlier bills are suggested (your Products list first). Picking one fills in its <b>HSN</b>, its purchase price as <b>Rate</b>, its <b>MRP</b>, its <b>GST %</b> and <b>Cess %</b>. Use the same name as in Products, so stock goes to the right product.</td></tr>
  <tr><td><b>HSN</b></td><td>The HSN code (goods) or SAC code (services) printed on the supplier's bill.</td></tr>
  <tr><td><b>Qty</b></td><td>How many. Decimals are fine: 2.5 kg, 0.75 m.</td></tr>
  <tr id="free-qty"><td><b>Free</b></td><td>Only with <b>Free quantity (schemes)</b> turned on in <a href="settings.html#features">Settings → Features</a>, not on purchase orders. Free units the supplier gave with the line (10 + 1). They have no value and no GST, but they come into stock, and the product's purchase price is the line's cost shared over all of them (10 at 100 + 1 free: 90.91 a unit). They print as <b>Free 1</b> under the item.</td></tr>
  <tr><td><b>Rate</b></td><td>The price of <b>one</b> unit <b>before GST</b>, as on the supplier's bill.</td></tr>
  <tr><td><b>MRP</b></td><td>Optional, on purchase bills (not orders). The maximum retail price printed on one piece. It is kept with the line, and when it differs from the product's MRP, saving changes the product's <b>MRP</b> in Products to it (New Invoice's MRP column then shows the new one). Editing an old bill changes a product's MRP only when you changed the MRP on that bill. With a batch no. (below) it is also that batch's MRP.</td></tr>
  <tr><td><b>GST %</b></td><td>The GST rate: 0%, 0.1%, 0.25%, 3%, 5%, 12%, 18% (to start), 28% or 40%. For any other rate pick ${ui('Other…')}: a box asks for a rate between 0 and 100 (up to two decimals), then ${ui('Apply rate')}.</td></tr>
  <tr><td><b>Cess %</b></td><td>Compensation cess, only for goods that carry it (tobacco, pan masala, aerated drinks, coal, some vehicles). 0 for everything else.</td></tr>
  <tr><td><b>Discount</b></td><td>Only when shown (see below). A discount the supplier gave on this line: type the number, then pick <b>%</b> (a percent of the line) or <b>₹</b> (an amount off the whole line). It comes off before GST and cess, as on the supplier's bill.</td></tr>
  <tr><td><b>Amount</b></td><td>Worked out for you: quantity × rate, less the line's discount, before GST. Compare it with the line amount on the supplier's bill.</td></tr>
  <tr><td><b>Serial No. / IMEI</b></td><td>Only when shown (see below). The serial number or IMEI of each piece, separated by commas. Not on purchase orders.</td></tr>
  <tr><td><b>Batch no.</b>, <b>Expiry</b></td><td>Only with <a href="products.html#batches">Batch and expiry</a> turned on, under a line of a product that tracks batches (or a new item). The batch no. and the expiry month on the pack (03/2027 or 03/27). The line's <b>MRP</b> box is the MRP of that batch. Saving adds the quantity to that batch.</td></tr>
  <tr><td>Bin</td><td>Removes the row. The last row cannot be removed.</td></tr>
</table></div>
<p>On a wide screen each item is one line across the page, with the column names over the first line only. On a narrower window a line takes two rows, and every line shows its names, with a dashed rule between lines.</p>
<p><b>Extra columns:</b> two tick boxes next to <b>Items</b>, <b>Discount column</b> and <b>Serial No. column</b>, show those columns. Your choice is remembered in this browser. A bill that already has a discount or a serial number on a line always shows that column (its tick box is then greyed out).</p>
<ul>
  <li><strong>With a discount</strong>, the line's taxable value is quantity × rate less the discount; GST, cess, the bill total, input tax credit in GSTR-3B and GSTR-2B matching all use that. The product's <b>Purchase price</b> becomes the price of one unit after the discount. The view and the PDF show <b>Discount 10%</b> (or the amount) under the item. A return of a discounted line (<a href="#purchase-returns">debit note</a>) goes back at the discounted value; an amount off the line is shared out over the quantity returned.</li>
  <li><strong>With serial numbers</strong>, the view and the PDF show <b>S/N:</b> and the numbers under the item, and the search box of the purchase list finds a bill by any serial number or IMEI, or part of one.</li>
</ul>
<p>${ui('Add Item')} adds a new row and puts the cursor in its name, so you can keep typing: ${key('Tab')} to the button, ${key('Enter')}, and type the next item.</p>
<p id="purchase-delivery-charges"><b>Delivery charges</b> (since version 1.10.90): ${ui('Delivery charges')} next to Add Item adds a <i>Delivery charges</i> line (SAC 996812) at the highest GST rate of the goods on the bill; type the amount and change the rate if the supplier charged another. It counts in the bill's total and GST like any line, but never in stock and never becomes a product. One per bill: clicking again goes to the line already there.</p>
<p>Clicking <b>Qty</b>, <b>Rate</b> or <b>Cess %</b> selects what is in it, so typing replaces it (you get 18, not 018).</p>
<p>If you pick a different item in the same row, its details replace the old item's. A value you typed yourself is kept.</p>
<p>The <a href="#purchase-totals">totals bar</a> at the bottom adds up as you type: <b>Discount on bill</b> when there is one (see <a href="#bill-discount">Discount on the whole bill</a>), <b>Taxable</b> (quantity × rate for every row, less any discount), <b>CGST</b> and <b>SGST</b> (half the GST each) or <b>IGST</b> for an inter-state bill, <b>Cess</b> when there is any, <b>Round-off</b> when ticked, and <b>Total payable</b>.</p>
<div class="note info"><strong>HSN, CGST, SGST, IGST?</strong>
<p><b>HSN</b> is the code for the type of goods (<b>SAC</b> for services). <b>CGST</b> and <b>SGST</b> are the central and state halves of GST, charged when the supplier is in your state; <b>IGST</b> is the single tax charged when they are in another state. See the <a href="glossary.html#terms">glossary</a>.</p></div>
</section>

<section id="bill-discount">
<h3>Discount on the whole bill</h3>
<p>When the supplier took a discount off the whole bill before GST (a trade discount, such as "Less: discount 5%" above the GST lines), type it in <b>Discount on whole bill</b> under the items: the number, then <b>₹</b> (an amount) or <b>%</b> (a percent of the items). Leave it empty when there is none. It is on purchase bills only, not purchase orders.</p>
<ul>
  <li>It is shared over the items by their value (after any line discount), and GST and cess are worked out on what is left. On a bill with items at 18% and 5%, each rate gets its own share, so your input tax credit matches the supplier's bill. For example, ₹1,000 off ₹6,000 at 18% and ₹4,000 at 5% takes ₹600 and ₹400 off them: GST ₹972 + ₹180.</li>
  <li>The totals bar shows <b>Discount on bill</b>, then <b>Taxable</b> after it. The view and the PDF show each item at its full value, then <b>Value of goods</b>, <b>Less: discount on bill</b> and <b>Taxable</b>.</li>
  <li>GSTR-3B, GSTR-2B matching, <b>Owed to suppliers</b>, TDS and the product's <b>Purchase price</b> all use the value after the discount. A <a href="#purchase-returns">return</a> takes its part of the discount back with it.</li>
  <li>Once goods on the bill have gone back on a debit note, its discount cannot be changed: cancel or delete the debit note first (Returns tab).</li>
</ul>
<p>A discount above 100%, or more than the items come to, is refused when you save.</p>
</section>

<section id="round-off">
<h2>Round-off</h2>
<p>Most suppliers round their bill total to the nearest rupee. If yours did, tick <b>Apply round-off</b> (in <b>TDS and round-off</b>, under the items), so your total matches theirs: ₹1,234.56 becomes ₹1,235 (round-off +₹0.44), ₹1,234.40 becomes ₹1,234 (round-off −₹0.40).</p>
<p>It is off to start, because many bills already match the items exactly. The round-off is kept separate: it changes the bill's total, not its GST, so your input tax credit stays exactly what the supplier charged. It shows on the view, the PDF and the purchase register.</p>
<p>An old bill with a round-off amount saved on it opens with the box already ticked.</p>
</section>

<section id="interstate">
<h2>Suppliers in another state</h2>
<p>When a supplier is in <b>your</b> state, their bill charges <b>CGST + SGST</b>. When they are in a <b>different</b> state, it charges <b>IGST</b> instead. Tick <b>Inter-state purchase</b> for an IGST bill, so the credit goes to IGST in GSTR-3B rather than CGST and SGST. Getting it wrong puts the credit in the wrong column.</p>
<p>You rarely need to tick it yourself:</p>
<ul>
  <li><strong>Typing the supplier's full GSTIN</strong> ticks or unticks it. The first two digits of a GSTIN are the state code (03 Punjab, 07 Delhi, 27 Maharashtra...), compared with the state of your business in <a href="settings.html#company-details">Settings</a>.</li>
  <li><strong>Picking a supplier</strong> you have bought from before uses what their last bill had.</li>
  <li><strong>Reading a bill photo</strong> ticks it when the bill shows IGST and no CGST.</li>
</ul>
<p>You can still change it by hand, for the rare exception. Simply look at the supplier's bill: IGST printed means ticked; CGST and SGST printed means not ticked.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p>If the box does not tick itself when you type a GSTIN, your own state may be missing. Fill in <b>State</b> in <a href="settings.html#company-details">Settings, Business details</a>. See also <a href="troubleshooting.html#wrong-tax">The wrong tax split</a>.</p></div>
</section>

<section id="reverse-charge">
<h2>Reverse charge</h2>
<p>On some purchases the law makes <b>you</b> pay the GST to the government instead of the supplier: for example a goods transport agency (GTA), an advocate, or goods the law puts under reverse charge. Tick <b>Reverse charge</b> on such a bill (under Inter-state purchase). It is off to start, and bills saved before are not reverse charge.</p>
<ul>
  <li><strong>What you owe the supplier</strong> is the bill without its GST (and cess): the form, the bill's view and its PDF show <b>Less: GST you pay (reverse charge)</b> and <b>Paid to supplier</b>. The balance due, Mark as paid, the <a href="#supplier-statement">supplier statement</a> and goods returned on debit notes all use that figure.</li>
  <li><strong>GSTR-3B:</strong> the bill's taxable value and GST go into <a href="gst-returns.html#table-3-1">3.1(d)</a>, the tax you pay in cash, and the same GST is credit in Table 4(A)(3) instead of 4(A)(5). Goods returned on such a bill come off 3.1(d) in the month of the debit note.</li>
  <li>The bill's view and PDF say <b>Reverse charge: Yes</b>, and the purchase register has a <b>Reverse charge</b> column (Y / N).</li>
  <li><a href="gst-returns.html#gstr-2b-results">Add as purchase bill</a> from GSTR-2B ticks it for entries GSTR-2B marks reverse charge.</li>
</ul>
<p>Enter the GST rate on each line as usual: it is the rate you pay. Whether a purchase is under reverse charge is a legal question: ask your accountant if unsure.</p>
</section>

<section id="itc">
<h2>How the GST credit is used</h2>
<p>Input tax credit (ITC) is the GST you paid on what you bought, which you subtract from the GST you collected on sales. The app adds up the GST on every purchase bill and every <a href="expenses.html#gst-credit">expense</a> in the period, and puts it in Table 4 (Eligible ITC) of <a href="gst-returns.html#gstr-3b">GSTR-3B</a>: to IGST for an inter-state bill, otherwise half to CGST and half to SGST. Cess on purchase bills goes in as cess credit. The credit goes into the month of the bill's <b>Date</b>.</p>
<p>The purchase form has no switch for reverse charge, blocked credit or a separate place of supply. Every bill's GST is counted as credit. So:</p>
<ul>
  <li><strong>Check against GSTR-2B.</strong> Only credit your supplier has reported usually can be claimed. Import your GSTR-2B on the GST Returns screen and compare: see <a href="gst-returns.html#gstr-2b">Checking your credit against GSTR-2B</a>. Matching uses the supplier GSTIN and invoice number, so type them exactly.</li>
  <li><strong>Credit you cannot claim</strong> (food and drinks, personal use, motor cars in most cases, a supplier who has not filed): leave it out when you file on the portal, or ask your CA. The app does not know which credit is blocked.</li>
  <li><strong>Reverse charge</strong> (you pay the GST instead of the supplier, for example on goods transport or legal services): the app does not work this out on purchases. Ask your CA how to show it.</li>
</ul>
<p>Purchase bills also feed the <a href="income-tax.html#itr-summary">Income Tax</a> screen (your purchases, without GST, are subtracted from sales). The <a href="reports.html#profit-loss">Profit &amp; Loss</a> report on Reports uses sales and expenses only, not purchase bills.</p>
</section>

<section id="payment-status">
<h2>Paying suppliers</h2>
<p>Each time you pay a supplier, record the payment on their bill: how much, when, and how (cash, UPI, bank transfer, cheque, card). You can pay a bill in parts, and record as many payments as you made. The app then shows what each bill, and each supplier, still needs to be paid.</p>
<p>Each bill has a status, shown in colour in the <b>Status</b> column of the list:</p>
<div class="table-wrap"><table>
  <tr><th>Status</th><th>Means</th></tr>
  <tr><td><b>Unpaid</b> (amber)</td><td>No payment recorded yet. The whole amount is still to pay.</td></tr>
  <tr><td><b>Partly paid</b> (purple)</td><td>Some payments are recorded, but they add up to less than the bill. <b>Balance due</b> shows what is left.</td></tr>
  <tr><td><b>Paid</b> (green)</td><td>The payments add up to the bill (less any TDS you keep back). Nothing is due.</td></tr>
</table></div>
<p>You do not set the status by hand: it follows the payments. Record a payment and it changes; delete one and it changes back.</p>
<figure><img src="${img('purchase-status.png')}" alt="Purchase Records with a Status dropdown on each row"></figure>
<p>The status does not change the GST credit: credit depends on the bill, not on whether you have paid it yet. (By law you must pay the supplier within 180 days to keep the credit.)</p>
<div class="note info"><strong>Bills from before payments could be recorded</strong>
<p>A bill you marked <b>Paid</b> in an older version has no payments on it. It stays <b>Paid</b> and owes nothing; you do not need to do anything. A bill marked <b>Partial</b> stays Partly paid, but the app does not know how much was paid, so its Balance due shows the whole amount until you record the payments you made.</p></div>
</section>

<section id="record-payment">
<h3>Recording a payment to a supplier</h3>
<p>In <b>Purchase Records</b>, find the bill and click the green ${ui('₹')} button under <b>Actions</b> (or open the bill with the eye and click ${ui('Payments')}). The window <b>Record payment to supplier</b> opens. At the top it shows the bill number and supplier, the <b>Total</b>, <b>Less TDS</b> if you keep back TDS, what is <b>Paid</b> so far and the <b>Balance</b> still to pay.</p>
<ol class="steps">
  <li><strong>Amount paid</strong>It starts at the balance still to pay. Leave it to pay the bill off, or type what you actually paid, such as 5000.</li>
  <li><strong>Payment date</strong>Today to start. Change it to the day the money left you.</li>
  <li><strong>Payment mode</strong>Cash, UPI, Bank transfer, Cheque, Card or Other.</li>
  <li><strong>Reference / cheque no.</strong>Optional: the UTR or UPI reference from your bank, or the cheque number.</li>
  <li><strong>Note</strong>Optional, anything you want to remember.</li>
  <li><strong>Save</strong>Click ${ui('Record Payment')}. The message says how much was recorded and what is left, for example "Payment of ₹5,000.00 recorded · ₹6,800.00 left to pay".</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>Details</th></tr>
  <tr><td><b>Amount paid *</b></td><td>More than 0, paise allowed. It cannot be more than the balance still to pay (a rupee over is allowed for rounding).</td></tr>
  <tr><td><b>Payment date *</b></td><td>The day you paid.</td></tr>
  <tr><td><b>Payment mode</b></td><td>Bank transfer to start. Pick <b>Cash</b> for cash: it then shows in the <a href="#payments-cash-book">Cash book</a> too.</td></tr>
  <tr><td><b>Reference / cheque no.</b></td><td>Up to 60 letters.</td></tr>
  <tr><td><b>Note (optional)</b></td><td>Up to 300 letters.</td></tr>
</table></div>
<p>After saving, the list shows the new <b>Balance due</b> and status straight away.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"That is more than the ₹... still to pay on this bill"</b>: the amount is more than the balance. Check the amount, or the payments already recorded (they are listed under <b>Payment History</b> in the same window). If you really paid the supplier more, the extra is an advance against their next bill: record only the bill's balance here and note the rest.</p>
<p><b>"Enter an amount more than 0"</b> or <b>"Enter the payment date"</b>: fill in that box.</p>
<p><b>"Could not save the payment. Try again."</b>: the app could not reach its data. See <a href="troubleshooting.html#saving">Saving problems</a>.</p></div>
</section>

<section id="part-payments">
<h3>Part payments</h3>
<p>Pay a bill in as many parts as you like. Each part is one payment. For example, a bill of ₹11,800:</p>
<ol class="steps">
  <li><strong>First part</strong>Click ${ui('₹')}, type 5000, pick <b>UPI</b>, add the UPI reference and click ${ui('Record Payment')}. The bill is now <b>Partly paid</b> and its Balance due is ₹6,800.</li>
  <li><strong>The rest</strong>Later, click ${ui('₹')} again. The amount already says 6800. Pick <b>Cash</b> and click ${ui('Record Payment')}. The bill is now <b>Paid</b>, and the ₹6,800 shows in the Cash book as money out.</li>
</ol>
<p>Payments made to a supplier in one go for several bills: record one payment on each bill, for the part of the money that went to it.</p>
</section>

<section id="payment-history">
<h3>Payment history: changing or deleting a payment</h3>
<p>Every payment on a bill is listed under <b>Payment History</b> in the payment window, oldest first: date, amount, mode, and the reference and note. The status of the bill is under the list. The same payments show in the bill's view (eye) and on its PDF, under <b>Payments made</b>.</p>
<ul>
  <li><b>Change a payment</b>: click its pencil. The boxes above fill with that payment and the title becomes <b>Edit payment</b>. Change what you need and click ${ui('Save payment')}, or ${ui('Cancel edit')} to leave it as it was.</li>
  <li><b>Delete a payment</b>: click its red bin. The app asks first, saying the amount and date. Click ${ui('Delete payment')}. The bill goes back to Partly paid or Unpaid, and a cash payment leaves the Cash book.</li>
</ul>
</section>

<section id="mark-paid">
<h3>Marking a bill paid from the list</h3>
<p>The <b>Status</b> dropdown on each row is a shortcut:</p>
<ul>
  <li><b>Paid</b> records one payment for the whole balance, dated today, mode <b>Other</b> and noted "Marked paid", and says <b>Marked paid</b>. Use it when you do not need the details. Mode Other is not counted as cash, so it does not show in the Cash book.</li>
  <li><b>Unpaid</b> takes back that "Marked paid" payment. Payments you recorded yourself stay: the bill then stays Partly paid and the message says so; delete them from the ${ui('₹')} window if they were wrong.</li>
  <li><b>Partly paid</b> opens the payment window, because a part payment needs its amount.</li>
</ul>
<p>Choosing <b>Paid</b> in the <a href="#add-purchase">bill form</a> does the same as choosing it here.</p>
</section>

<section id="owed-to-suppliers">
<h3>What you owe suppliers</h3>
<p>Four places show what is still to pay:</p>
<ul>
  <li>The <b>Owed to suppliers</b> card above the list: the balance due on all the bills shown (it follows the year, search and filters; pick <b>All years</b> for everything).</li>
  <li>The <b>Balance due</b> column, with its total at the bottom. Pick <b>Unpaid / Partly paid</b> in the filters to see only those bills.</li>
  <li>The purchase register (${ui('Print / PDF')}, ${ui('Excel')}, ${ui('CSV')}), which has <b>Paid</b> and <b>Balance due</b> columns. See <a href="#export">For your accountant</a>.</li>
  <li><a href="reports.html#supplier-outstanding">Reports, Party Outstanding</a> with <b>You owe suppliers</b>: one row per supplier, month by month, like Tally.</li>
  <li>The <a href="#supplier-statement">Supplier statement</a>: one supplier's bills, payments and returns, with the closing balance.</li>
</ul>
<p>A saved supplier's <a href="#supplier-opening-balance">opening balance</a> is not on any bill: the card adds it on a line of its own, and Party Outstanding and the statement count it.</p>
<p>The balance of a bill is its total, less TDS you keep back (and less its GST on a <a href="#reverse-charge">reverse-charge</a> bill), less the payments recorded. A bill marked Paid before payments could be recorded owes nothing.</p>
</section>

<section id="supplier-statement">
<h3>Supplier statement</h3>
<p>Like the client statement on the sales side: everything with one supplier for a period, and what you still owe them. Use it to check your account with the supplier, or send it to them to confirm.</p>
<ol class="steps">
  <li><strong>Open it</strong>Click ${ui('Supplier statement')} above the Purchase Records table. If your search shows only one supplier's bills, it opens on that supplier.</li>
  <li><strong>Pick the supplier and dates</strong>Choose the <b>Supplier</b>, and <b>From</b> and <b>To</b> (the current financial year to start).</li>
  <li><strong>Read it</strong>One row for each purchase bill (<b>Credit</b>: what you owe), each payment to them, TDS you kept back and each return on a debit note (<b>Debit</b>: takes it off), in date order, with the <b>Balance</b> after each row. Everything before <b>From</b> is added up in the <b>Opening balance</b>; the <b>Closing balance</b> is what you owe on the <b>To</b> date.</li>
  <li><strong>Send it</strong>${ui('Statement PDF')} opens the PDF first, with ${ui('Download')}, ${ui('Print')}, ${ui('WhatsApp')} and ${ui('Email')}, as for the client statement.</li>
</ol>
<p>In the PDF, a balance marked <b>Cr</b> is what you owe the supplier; <b>Dr</b> is what the supplier owes you (for example a refund for goods returned after you paid). A bill marked Paid before payments could be recorded shows as paid on its own date. Only the business selected in the sidebar is included, and suppliers are matched by name (any capitals). The closing balance agrees with the bills' <b>Balance due</b> in the list.</p>
</section>

<section id="payments-cash-book">
<h3>Cash payments and the Cash book</h3>
<p>A payment with mode <b>Cash</b> shows in the <a href="cash-book.html#from-elsewhere">Cash book</a> by itself, as money out, labelled <b>Purchase bill</b> <i>number</i> <b>payment</b>, with the supplier's name and the reference. It is counted once. Do not also add it in the Cash book.</p>
<p>To change or delete it, click its label in the Cash book (it opens Purchases), then use the ${ui('₹')} button on the bill. The Cash book follows.</p>
<p>If you added supplier cash payments to the Cash book by hand before this version, and now also record them on the bill, delete your own Cash book entry so the money is not counted twice.</p>
<p>UPI, bank transfer, cheque, card and Other payments are not cash, so they do not show in the Cash book.</p>
</section>

<section id="stock">
<h2>What saving does to your products</h2>
<p>Each item on the bill is matched to your <a href="products.html">products</a> by name (capitals do not matter):</p>
<ul>
  <li><strong>A product you already have</strong>: its stock goes up by the quantity, and its purchase price becomes this bill's rate. Its selling price is not touched. Its HSN, GST rate and cess are filled in from the bill only if the product had none.</li>
  <li><strong>A new item</strong>: it is added to your products, with the rate as both purchase and selling price, unit <b>Nos</b> (or the unit from the purchase order), and the quantity as its stock. <b>Check its selling price afterwards</b> in Products, or you will sell at cost.</li>
  <li><strong>Editing a bill</strong>: only the difference is added. Change 10 to 12 and stock goes up by 2; remove a row and its quantity is taken back out.</li>
  <li><strong>Deleting a bill</strong>: its quantities are taken back out of stock.</li>
</ul>
<p>Stock can go below zero (if you sold before you entered the purchase); it is not stopped at zero.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>A second product appeared with a slightly different name</b> ("Pen drive 32GB" and "Pendrive 32 GB"). The bill's name did not match. Pick the item from the suggestions when typing a bill. To fix it, edit the bill to use the right name (the stock moves back), then delete the extra product.</p>
<p><b>"Purchase saved, but updating stock in Products failed"</b>: the bill is saved; check the stock of its items in <a href="products.html#stock">Products</a> and correct it there.</p></div>
</section>

<section id="ocr">
<h2>Reading a bill from a photo</h2>
<p>Instead of typing a long bill, let the app read it from a photo or scan. Click ${ui('Import from image (OCR)')} (the magic-wand icon at the top). The window <b>Import from bill image (OCR)</b> opens.</p>
<ol class="steps">
  <li><strong>Choose the picture</strong>Click the dashed box, or drag a photo or scan of the bill onto it: PNG, JPG or WebP, up to 8 MB. PDFs are not accepted; take a screenshot of the page instead. A preview appears.</li>
  <li><strong>Read it</strong>Click ${ui('Extract fields')}. <b>Reading image…</b> shows a percentage. It takes a few seconds, longer on an older computer.</li>
  <li><strong>Check everything</strong>The <b>Extracted fields</b> panel appears on the right. Correct anything it read wrong, and add or remove item rows. See <a href="#ocr-review">Checking what was read</a>.</li>
  <li><strong>Use it</strong>Click ${ui('Use these values')}. The <b>New purchase bill</b> page opens with it all filled in.</li>
  <li><strong>Check once more and save</strong>Compare the form's total with the bill, fix any rate or tax, and click ${ui('Save')}.</li>
</ol>
<p>Everything is read on your own computer, in English, with no internet needed and nothing uploaded anywhere.</p>
<p><strong>For best results:</strong> a sharp, straight, well-lit photo of a printed bill, taken from above, with the whole bill in the frame and nothing else. Handwritten bills, crumpled paper, shadows and photos at an angle read badly.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Please upload an image (PNG, JPG, WebP)."</b>: you chose a PDF or another file. <b>"Image is over 8MB"</b>: take a smaller photo, or crop it. <b>"OCR failed: ..."</b>: the message ends with a hint; see <a href="troubleshooting.html#ocr-failed">Reading a bill photo failed</a>. If a bill will not read well, type it in with ${ui('Add Purchase Bill')}: suggestions make it quick for suppliers and items you have used before.</p></div>
</section>

<section id="ocr-review">
<h3>Checking what was read</h3>
<p>The <b>Extracted fields</b> panel shows what the app found. Every box can be changed.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to check</th></tr>
  <tr><td><b>Supplier</b></td><td>Read from the capital-letter line above their GSTIN. Often needs correcting.</td></tr>
  <tr><td><b>GSTIN</b></td><td>The first GSTIN on the bill. If the bill shows your GSTIN before the supplier's, replace it with theirs.</td></tr>
  <tr><td><b>Invoice No.</b></td><td>The number after "Invoice", "Bill" or "No.".</td></tr>
  <tr><td><b>Date</b></td><td>Read day first, as on Indian bills (03/04/2026 is 3 April).</td></tr>
  <tr><td><b>Grand total</b></td><td>The amount after "Grand Total", "Amount Payable", "Total" or "Net Amount". Used only when no item rows are found.</td></tr>
</table></div>
<p><b>Tax breakdown</b>, when found, lists the Taxable value, CGST, SGST / UTGST, IGST, Cess and Round-off printed on the bill, for you to compare. They are not copied into the form: the form works its own figures out from the items.</p>
<p><b>Line items</b> shows each row it read, with the number found in brackets. Each row has the name, <b>HSN/SAC</b>, <b>Qty</b>, <b>Rate ₹</b>, <b>GST%</b> and <b>Amount ₹</b>, and a bin to remove it. ${ui('Add row')} adds an empty one. A row that matches one of your saved products shows <b>Matched saved product:</b> <i>name</i> (with a percentage of how close the names are), and takes that product's GST rate and, if the bill had none, its HSN.</p>
<p>Check each row against the bill. The commonest mistakes: the <b>Rate</b> is really the line amount, the quantity was missed (it then shows 1), or a total line was read as an item. The <b>Amount</b> is only for comparing; the form uses quantity × rate.</p>
<p><b>Raw OCR text</b> (click to open) shows everything the app read, if you want to copy a figure from it.</p>
<p>${ui('Use these values')} shows how many rows will go into the form. In the form, items come in with cess 0, so add cess yourself if the bill has it. A row where no GST % was found comes in at 0%: set its real <b>GST %</b>. If no rows were found but a total was, one row named <b>From OCR — split into real items</b> holds the total: replace it with the real items and their GST rates before saving. <b>Inter-state purchase</b> is ticked when the bill showed IGST and no CGST.</p>
</section>

<section id="export">
<h2>For your accountant</h2>
<p>The ${ui('Print / PDF')}, ${ui('Excel')} and ${ui('CSV')} buttons at the top of <b>Purchase Records</b> save the <b>Purchase register</b>: the bills shown, after the search, year, status and cost centre filters, oldest first, with a <b>Total</b> row. Your business name is at the top.</p>
<p>Columns: <b>Date</b>, <b>Supplier</b>, <b>GSTIN</b>, <b>Invoice No</b>, <b>Taxable Amount</b>, <b>CGST</b>, <b>SGST</b>, <b>IGST</b>, <b>Cess</b>, <b>Inter-state</b> (Y or N), <b>Round-off</b>, <b>Total</b>, <b>Paid</b> (payments to the supplier), <b>Balance due</b>, <b>Status</b> and <b>Note</b>.</p>
<ul>
  <li>${ui('Print / PDF')} opens the register on its own page in landscape. Choose your printer, or <b>Save as PDF</b>. If nothing opens, allow pop-ups for the app (the message <b>"Allow pop-ups for this page to print the report"</b> appears).</li>
  <li>${ui('Excel')} downloads an <code>.xlsx</code> file, with numbers as numbers.</li>
  <li>${ui('CSV')} downloads the same as a CSV file.</li>
</ul>
<p>For one quarter, pick the year and give your CA the file; they can filter the dates. The register has one row per bill. To get one row per <i>item</i> (and a file you can import back), use ${ui('Export all as CSV')} in <a href="#csv-purchases">Import / export CSV</a>.</p>
</section>

<section id="csv-purchases">
<h2>Importing purchase bills from CSV</h2>
<p>Use this to bring in many bills at once: from another billing program, from Tally, or a sheet your accountant keeps. Click ${ui('Import / export CSV')} (the sheet icon) at the top of Purchases. The window <b>Purchase bills: Import / export CSV</b> opens.</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('Template')}</td><td>Downloads <code>Purchase-import-template.csv</code>: the right columns and one example bill with two items (the second with an MRP and a 10% discount).</td></tr>
  <tr><td>${ui('Export all as CSV')}</td><td>Downloads every purchase bill of this business as <code>Purchase-bills-</code><i>date</i><code>.csv</code>, one row per item, in the same columns. Good for a backup, or to move bills to another business.</td></tr>
  <tr><td>${ui('Choose CSV or Excel file')}</td><td>Reads your file and shows what will happen. Nothing is saved yet.</td></tr>
  <tr><td>${ui('Import')}</td><td>Saves the bills that are ready. The button shows how many.</td></tr>
  <tr><td>${ui('Close')}</td><td>Closes without importing.</td></tr>
</table></div>
<ol class="steps">
  <li><strong>Start from the template</strong>Click ${ui('Template')}. Open it in Excel or Google Sheets, delete the example row, and fill in your bills. Save it as <b>CSV</b> (in Excel: <b>File → Save As → CSV (Comma delimited)</b>).</li>
  <li><strong>Choose the file</strong>Click ${ui('Choose CSV or Excel file')}. A box shows the file name, how many bills are <b>ready</b>, how many are <b>already there (skipped)</b>, and every problem, row by row (a bad date, a missing rate, no item name).</li>
  <li><strong>Fix problems</strong>Bills with problems are not imported. Fix them in the file, save it, and choose it again.</li>
  <li><strong>Import</strong>Click ${ui('Import')}. A message says how many were imported, how many skipped, and how many had errors.</li>
</ol>
<h3>The columns</h3>
<p>One row per item. Rows with the same supplier and invoice number make one bill.</p>
<div class="table-wrap"><table>
  <tr><th>Column</th><th>What to know</th></tr>
  <tr><td><b>Invoice Number</b></td><td>Required. The supplier's bill number.</td></tr>
  <tr><td><b>Invoice Date</b></td><td>Required. YYYY-MM-DD (2026-10-03) or DD-MM-YYYY (03-10-2026).</td></tr>
  <tr><td><b>Supplier Name</b>, <b>Supplier GSTIN</b></td><td>At least one of the two. A bill with only a GSTIN uses it as the name.</td></tr>
  <tr><td><b>Supplier Address</b></td><td>Optional.</td></tr>
  <tr><td><b>Item Name</b></td><td>Required on every row.</td></tr>
  <tr><td><b>HSN/SAC</b></td><td>Optional.</td></tr>
  <tr><td><b>Quantity</b></td><td>1 if blank.</td></tr>
  <tr><td><b>Rate</b></td><td>Required. Per unit, before GST.</td></tr>
  <tr><td><b>MRP</b></td><td>Optional. The MRP printed on one piece. It is kept on the line, and a product's MRP in Products is changed to it when different (the message after importing says for how many).</td></tr>
  <tr><td><b>Discount Percent</b>, <b>Discount Amount</b></td><td>Optional. A discount off the line before GST, as on the purchase bill page: a percent (up to 100), or rupees off the whole line (not more than quantity × rate). If a row has both, the percent is used. The product's purchase price is the price after the discount.</td></tr>
  <tr><td><b>GST %</b>, <b>Cess %</b></td><td>0 if blank. GST up to 100.</td></tr>
  <tr><td><b>Inter-state</b></td><td>Yes or No. If blank, it is worked out from the supplier's GSTIN and your state.</td></tr>
  <tr><td><b>Payment Status</b></td><td>Unpaid, Partial or Paid. Unpaid if blank.</td></tr>
  <tr><td><b>Note</b></td><td>Optional.</td></tr>
</table></div>
<p>Other common headings are understood too: <b>Bill No</b>, <b>Vendor</b>, <b>Party Name</b>, <b>GSTIN</b>, <b>Item</b>, <b>Particulars</b>, <b>HSN</b>, <b>Qty</b>, <b>Price</b>, <b>Tax %</b>, <b>Remarks</b>, <b>Disc %</b> or <b>Discount %</b> (a percent), <b>Discount</b> or <b>Disc Amt</b> (rupees), <b>Maximum Retail Price</b> and so on, so a file from another program often works as it is.</p>
<p>A bill already entered (same supplier and invoice number, matched by GSTIN or by name) is skipped, never changed. Imported bills have no round-off. Quantities are added to product stock and new items become products, as when you type a bill in (see <a href="#stock">What saving does to your products</a>).</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"The dates are month first"</b>: your Excel wrote dates as MM/DD/YYYY. Change the date column to DD-MM-YYYY or YYYY-MM-DD. A yellow line saying <b>Dates are read day first</b> is a reminder to check one example date.</p>
<p><b>"The file has no rows under the header"</b>, or nothing is read: the file is not a real CSV, or the headings are not in the first row. See <a href="troubleshooting.html#csv-import">A CSV import did not work</a>.</p>
<p><b>I imported the bills but do not see them.</b> The list shows one financial year. After an import it now shows all years; before version 1.10.89 pick <b>All years</b> yourself.</p>
<p><b>A bill was skipped that I wanted.</b> The import window names each skipped bill and the one already there. One with the same supplier and invoice number is already there. Delete it first if you want to bring it in again.</p></div>
</section>

<section id="purchase-orders">
<h2>Purchase orders</h2>
<p>A purchase order (PO) is what you send a supplier <b>before</b> the goods come: what you want, how many, at what rate. It is not a bill, so it changes neither your stock nor your GST returns. When the goods come, you turn it into a purchase bill in one click.</p>
<p>Turn it on in <a href="settings.html#features">Settings, Features</a>: switch on <b>Purchase orders</b> under <b>Purchases screen</b> (it works at once). It is on to start if you picked <b>Wholesale / trading</b> or <b>Manufacturing</b> as your <a href="settings.html#business-type">business type</a>. Purchases then has two buttons under the title, ${ui('Purchase bills')} and ${ui('Purchase orders')}. On the purchase orders tab, the top-right button is ${ui('New purchase order')}.</p>
<ol class="steps">
  <li><strong>Make one</strong>Click ${ui('New purchase order')}, fill in the supplier and items, and ${ui('Save')}. See <a href="#new-po">The purchase order form</a>.</li>
  <li><strong>Send it</strong>Click the eye to view it, then ${ui('WhatsApp')}, ${ui('Email')}, ${ui('Print')} or ${ui('Download PDF')}. See <a href="#po-view">Viewing and sending a purchase order</a>.</li>
  <li><strong>When the goods come</strong>Click ${ui('Convert to purchase bill')}, type the supplier's bill number, change any quantity to what actually came, and ${ui('Save')}. See <a href="#convert-po">Turning a purchase order into a bill</a>.</li>
</ol>
</section>

<section id="po-list">
<h3>The purchase order list</h3>
<p>Search by PO number, supplier or GSTIN in <b>Search PO number, supplier...</b>, and filter by status with <b>All statuses</b>. The red ${ui('✕')} clears both.</p>
<p>The <b>Purchase orders</b> table lists <b>PO number</b>, <b>Date</b>, <b>Supplier</b>, <b>Expected</b> (delivery date), <b>Total</b> (with GST) and <b>Status</b>. The actions on each row:</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th><th>Shown for</th></tr>
  <tr><td>Eye</td><td>View the order</td><td>Every order</td></tr>
  <tr><td>Pencil</td><td>Edit the order</td><td>Open orders only</td></tr>
  <tr><td>Green page</td><td>${ui('Convert to purchase bill')}</td><td>Open and Partly received</td></tr>
  <tr><td>${ui('⋯')} menu</td><td>${ui('Duplicate')}, ${ui('Print')}, ${ui('Download PDF')}, ${ui('WhatsApp')}, ${ui('Email')}, ${ui('Cancel order')}</td><td>Received and Cancelled orders show only Duplicate</td></tr>
</table></div>
<p>With no orders yet, the list says <b>No purchase orders yet.</b> with a ${ui('New purchase order')} button.</p>
</section>

<section id="po-status">
<h3>Purchase order status</h3>
<p>The status is worked out from the purchase bills made from the order; you only set Cancelled yourself.</p>
<div class="table-wrap"><table>
  <tr><th>Status</th><th>Means</th></tr>
  <tr><td>Open</td><td>No bill saved from it yet. You can edit it.</td></tr>
  <tr><td>Partly received</td><td>Bills saved from it have less than was ordered. ${ui('Convert to purchase bill')} again fills in only what is still to come.</td></tr>
  <tr><td>Received</td><td>Bills saved from it cover every item.</td></tr>
  <tr><td>Cancelled</td><td>You cancelled it with ${ui('Cancel order')} in the row's ${ui('⋯')} menu. It keeps its number.</td></tr>
</table></div>
<p>Received and cancelled orders can only be viewed and duplicated (${ui('Duplicate')} starts a new PO with the same supplier, items and notes, and a new number). Items are matched between the order and its bills by name, so keep the item names the same on the bill.</p>
<p><strong>Cancelling:</strong> ${ui('Cancel order')} asks first. ${ui('Cancel order')} again confirms, ${ui('Keep it')} leaves it. Bills already saved from it stay as they are. A cancelled order cannot be made Open again; duplicate it instead.</p>
</section>

<section id="new-po">
<h3>The purchase order form</h3>
<p>${ui('New purchase order')} opens the <b>New purchase order</b> page (<b>Edit purchase order</b> from the pencil). It is the purchase bill page with a few changes (no MRP, and <b>Order total</b> in the bottom bar):</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to put in</th></tr>
  <tr><td><b>PO date *</b></td><td>The date of the order. Today to start.</td></tr>
  <tr><td><b>Expected delivery</b></td><td>Optional. When you want the goods. Printed on the PO as <b>Expected by</b>.</td></tr>
  <tr><td><b>Supplier Name *</b>, <b>Supplier GSTIN</b></td><td>As on a bill. Suppliers from your purchase bills are suggested.</td></tr>
  <tr><td><b>Supplier Address (optional)</b></td><td>Printed on the PO.</td></tr>
  <tr><td><b>PO number *</b></td><td>Filled in for you as <code>PO/26-27/0001</code>, counting up for each business and financial year. You can type your own.</td></tr>
  <tr><td><b>Notes / terms (optional)</b></td><td>Delivery address, payment terms, packing. Printed on the PO under <b>Notes / terms</b>.</td></tr>
  <tr><td><b>Cost centre</b></td><td>Only when cost centres are on. A bill made from the PO gets the same one.</td></tr>
  <tr><td><b>Inter-state purchase</b></td><td>Tick for a supplier in another state: the PO shows IGST instead of CGST + SGST.</td></tr>
</table></div>
<p>The <b>Items</b> are the same as on a bill (see <a href="#purchase-items">Items on the bill</a>) with one more column, <b>Unit</b> (Nos, Kg, Box...), filled in from the product. There is no Payment Status and no round-off. Rows without a name or a quantity are left out when you save.</p>
<p>A number is never handed out twice. If you type a number already used by another PO, the message <b>"... is already used by another purchase order"</b> appears; change it.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"PO date is required"</b>, <b>"Supplier name is required"</b>, <b>"Add at least one item with a quantity"</b>: fill those in. <b>"Could not get the next PO number. Type one in PO number."</b>: the app could not reach its data for a moment; type a number yourself, or close and try again.</p></div>
</section>

<section id="po-view">
<h3>Viewing and sending a purchase order</h3>
<p>The eye opens <b>Purchase order · </b><i>PO number</i>: the date, expected date, status and tax type, the supplier, the items with <b>Unit</b>, <b>Taxable value</b>, CGST and SGST or IGST, cess, <b>TOTAL</b> and your <b>Notes / terms</b>.</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('Close')}</td><td>Closes the window.</td></tr>
  <tr><td>${ui('Duplicate')}</td><td>A new PO with the same supplier and items.</td></tr>
  <tr><td>${ui('Edit')}</td><td>Open orders only.</td></tr>
  <tr><td>${ui('WhatsApp')}</td><td>On a phone that can share files, sends the PDF with a short message. On a computer, copies the PDF and opens WhatsApp with the message (PO number, date, items, quantities, rates and total): pick the supplier, press <b>Ctrl+V</b> (Mac: <b>Cmd+V</b>) in the chat to attach the PDF, then Send.</td></tr>
  <tr><td>${ui('Email')}</td><td>Opens your email program with the subject <b>Purchase order</b> <i>number</i> and the order typed out. Add the supplier's email address, and attach the PDF from ${ui('Download PDF')} if you want.</td></tr>
  <tr><td>${ui('Print')}</td><td>Opens the PDF ready to print. If pop-ups are blocked, it downloads instead.</td></tr>
  <tr><td>${ui('Download PDF')}</td><td>Saves the PDF, named after the PO number with <code>_</code> for each slash, such as <code>PO_26-27_0001.pdf</code>.</td></tr>
  <tr><td>${ui('Convert to purchase bill')}</td><td>See <a href="#convert-po">Turning a purchase order into a bill</a>.</td></tr>
</table></div>
<p>Received and cancelled orders show only ${ui('Close')} and ${ui('Duplicate')}.</p>
<p>The PDF is an A4 <b>PURCHASE ORDER</b>: your business name, address, state, GSTIN, phone and email at the top; the PO number, date and expected date; <b>TO (SUPPLIER)</b>; the items; taxable value, CGST and SGST (or IGST), cess and <b>TOTAL (INR)</b> with the amount in words; your notes; and <b>For</b> <i>your business</i> with your signature image (from <a href="settings.html#branding">Settings → Company → Branding</a>, or an <a href="print-settings.html#signature">older one in Print &amp; PDF</a>) and <b>Authorised signatory</b>.</p>
</section>

<section id="convert-po">
<h3>Turning a purchase order into a bill</h3>
<ol class="steps">
  <li><strong>Click Convert</strong>Click the green ${ui('Convert to purchase bill')} on the row, or the same button in the view.</li>
  <li><strong>The bill page opens</strong>The <b>New purchase bill</b> page shows <b>From purchase order</b> <i>PO number</i>, with the supplier, the items still to come, their rates, GST and cost centre filled in. The date is today.</li>
  <li><strong>Type the supplier's bill number</strong>In <b>Supplier bill no.</b>, from the bill that came with the goods. Set the <b>Date</b> to the date on their bill.</li>
  <li><strong>Change quantities</strong>If fewer came, change <b>Qty</b> to what actually came. Change a rate if the bill differs.</li>
  <li><strong>Save</strong>The bill is saved, stock goes up, and the order becomes Partly received or Received.</li>
</ol>
<p>When the rest comes, convert the same order again: only what is still to come is filled in. Deleting a bill made from an order takes the stock back out and puts the order back to Open or Partly received.</p>
</section>

<section id="purchase-returns">
<h2>Returning goods to a supplier (debit notes)</h2>
<p>When goods you bought go back to the supplier (damaged, wrong item, too many), record it as a <b>debit note</b> against their purchase bill. The supplier issues you a credit note for the return; your debit note is your record of it, and the document you send them.</p>
<ol class="steps">
  <li><strong>Open the return</strong>In the purchase list, click the bill's ${ui('⋯')} menu and pick <b>Return to supplier (debit note)</b>. It is shown while anything on the bill can still go back.</li>
  <li><strong>Choose what goes back</strong>For each item the window shows <b>Bought</b>, <b>Returned</b> (on earlier debit notes) and the rate. Type the quantity going back in <b>Return now</b>; you cannot send back more than is left. Set the <b>Debit note date</b>, a <b>Reason</b> (pick one or type your own) and an optional <b>Note</b>. The taxable value, GST and <b>Debit note total</b> are worked out at the bill's rates.</li>
  <li><strong>Save debit note</strong>It gets the next number, <code>DN/26-27/0001</code> (each business counts its own), and opens the ${ui('Returns')} tab on Purchases.</li>
  <li><strong>Send it</strong>The download button on the row makes the PDF: <b>DEBIT NOTE</b>, your business, the supplier, <b>Against bill No</b> and <b>Bill date</b>, the goods returned with their GST, and a signature box. ${ui('⋯')}, ${ui('Print')} prints it.</li>
</ol>
<p><strong>What a debit note changes</strong></p>
<ul>
  <li><strong>Stock:</strong> the returned quantity goes out of the product's stock. The Stock report on an earlier date counts it back.</li>
  <li><strong>What you owe the supplier:</strong> the bill's <b>Balance due</b> (on the list, in the view, in its PDF and in Reports, Party Outstanding, Suppliers) is less the debit note's total. A bill already paid in full stays Paid: the supplier owes you the refund.</li>
  <li><strong>Purchases total and ITC:</strong> the Purchases cards show <b>Total Purchases (less returns)</b> and the GST card less the returned GST. Cost-centre purchases and the Income Tax trading purchases are less its taxable value.</li>
  <li><strong>GSTR-3B:</strong> the GST on the returned goods comes off <b>Table 4(A)(5), all other ITC</b>, in the month of the debit note, as GSTR-2B nets off the supplier's credit note. The Table 4 card shows the line <b>Less: purchase returns (debit notes)</b>. If a month's returns are more than its input tax credit, the extra is shown as <b>(B)(2) ITC reversed</b> and added to the tax to pay.</li>
  <li><strong>GSTR-2B matching</strong> is not changed: it matches your purchase bills as before. The supplier's credit note shows in your GSTR-2B under credit notes (the GSTR-2B tab counts them but does not match them).</li>
</ul>
<p><strong>Rules:</strong> the <b>Debit note date</b> cannot be before the bill's date. Editing a bill that has returns: a returned line cannot be cut below what went back, nor renamed or removed (the debit note points at it); cancel or delete the debit note first. Choosing <b>Paid</b> on such a bill records the balance less the returns. A bill sent back in full owes nothing, round-off included. A bill saved before bills had a business gives its debit note the open business, and assigning the bill to a business later moves its debit notes with it. If the stock could not be changed after the debit note was saved, it says so (check Products) instead of letting you save it twice; a returned item that matches no product is named, since no stock moves for it. Returns on a <b>reverse charge</b> bill also come off the reverse-charge tax in GSTR-3B 3.1(d), in the same month.</p>
<p><strong>Cancel or delete:</strong> on the Returns tab, ${ui('⋯')}, ${ui('Cancel debit note')} keeps its number but undoes all of the above (stock back, ITC and balance back); ${ui('Undo cancel')} applies it again. ${ui('Delete')} removes it for good and also puts the stock back. A purchase bill that has debit notes cannot be deleted until they are deleted.</p>
</section>

<section id="debit-note-no-bill">
<h2>Debit note without a bill</h2>
<p>Damaged or expired goods are often collected from shops over weeks and sent back together, and finding the bill each item came on is not possible. For these, make a debit note on no bill.</p>
<ol class="steps">
  <li><strong>Open it</strong>On Purchases, open the ${ui('Returns')} tab and click ${ui('New debit note')}.</li>
  <li><strong>Pick the supplier</strong>Type or pick the supplier. A saved supplier, or one from your bills, fills in the GSTIN, and <b>Supplier is in another state (IGST)</b> is ticked from it. You can change both.</li>
  <li><strong>Add the items</strong>Type or pick a product: its HSN, purchase price and GST fill in. Type the quantity going back. ${ui('Add item')} adds a line.</li>
  <li><strong>Save debit note</strong>Set the date, a reason and an optional note, and save. It gets the next <code>DN/26-27/0001</code> number, like a return against a bill.</li>
</ol>
<p><strong>What it changes:</strong> the goods go out of stock, and the GST comes off your input tax credit in GSTR-3B Table 4 in the month of the note, exactly as for a return against a bill. Its PDF has no bill number. The supplier now owes you its total: their <a href="#supplier-statement">supplier statement</a>, Reports, Party Outstanding (Suppliers), the Overview and the balance sheet take it off what you owe them.</p>
<p><strong>Adjust on a bill:</strong> when the supplier takes the amount off their next bill, open the debit note's ${ui('⋯')} menu on the Returns tab and pick ${ui('Adjust on a bill')}. Choose one of that supplier's bills with at least the debit note's total still to pay. The bill's <b>Balance due</b> is then less the debit note. The Returns tab shows <b>No bill · adjusted on</b> the bill's number, or <b>No bill · not adjusted yet</b>. ${ui('Remove adjustment')} takes it back off the bill. If that bill is deleted, the debit note is not adjusted any more.</p>
<p>Cancel, Undo cancel and Delete work as for any debit note.</p>
</section>

<section id="unassigned">
<h2>"Not assigned to a business"</h2>
<p>This only matters if you keep <a href="settings.html#multiple-businesses">more than one business</a> in the app. Records saved before you began keeping businesses separate have no business recorded, so they show under <b>every</b> business. Nothing is hidden, so nothing goes missing.</p>
<p>When there are any, a blue banner says, for example, <b>3 purchase bills are not assigned to a business, so they show under all of them.</b> The same banner appears on <a href="expenses.html">Expenses</a>, <a href="recurring.html">Recurring</a> and <a href="receipts.html">Receipts</a>, for their own records.</p>
<ol class="steps">
  <li><strong>Pick the right business</strong>Switch to the business those records belong to in the sidebar.</li>
  <li><strong>Assign</strong>Click ${ui('Assign to')} <i>business name</i> on the banner. A box asks you to confirm, naming the business.</li>
  <li><strong>Confirm</strong>Click ${ui('Assign to')} <i>business name</i> again. The records now belong to that business only, and no longer show under the others. The banner goes away.</li>
</ol>
<div class="note warn"><strong>Only if they all belong to it</strong>
<p>The button assigns <b>all</b> the unassigned records on that screen to the business selected. The app never guesses. If some belong to one business and some to another, do not use the button: open each one under the right business instead, or ask on the <a href="support.html">support page</a>.</p></div>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Could not assign — please try again"</b>: the app could not save for a moment; click again. If it keeps happening, see <a href="troubleshooting.html#saving">Saving problems</a>.</p></div>
</section>
`,
},

// =============================================================================
{
  slug: 'expenses',
  title: 'Expenses',
  lead: 'Costs that are not stock, such as rent, electricity, software or travel, for your profit and loss, your income tax and the GST credit on them.',
  body: `
<div class="note info"><strong>Expense or purchase bill?</strong>
<p>Goods you buy to sell, with a supplier's tax invoice, go in <a href="purchases.html">Purchases</a> (they add to stock). Everything else you spend to run the business goes here. Enter each bill in one place only, or it is counted, and its GST claimed, twice.</p></div>

<section id="expense-list">
<h2>The expense list</h2>
<p>Open <b>Expenses</b> from the menu (in <b>Money &amp; reports</b>, just above Cash &amp; bank). ${ui('Add Expense')} at the top right opens a new expense.</p>
<h3>The four totals</h3>
<p><b>Outstanding</b> is what you still have to pay on the expenses shown (Unpaid and Partly paid ones); click it to list only those. <b>Total Expenses</b> is everything, with GST. <b>GST Paid (ITC)</b> is the GST inside those amounts, your input tax credit. <b>Entries</b> is how many expenses are shown. All four follow the search and filters.</p>
<h3>Paid, Unpaid or Partly paid</h3>
<p>When you add an expense, <b>Payment</b> says whether it is <b>Paid</b> (the usual), <b>Unpaid</b> (a bill you still owe, such as rent due or a repair not yet paid) or <b>Partly paid</b> (type what you have paid so far in <b>Paid so far</b>). The <b>Payment</b> column shows how much is still due, and ${ui('✓')} (<b>Mark as paid</b>) on the row records the rest as paid. The <b>Cash book</b> counts only what was paid in cash, so an Unpaid expense does not show there until you pay it. Expenses entered before this option are Paid.</p>
<h3>Search and filters</h3>
<ul>
  <li><b>Search expenses...</b>: part of the description, the vendor's name or the bill number.</li>
  <li><b>All Categories</b>: show one <a href="#categories">category</a> only, such as Office Rent.</li>
  <li><b>Year</b>: the current financial year (April to March) to start; one of the last five, or <b>All years</b>.</li>
  <li><b>Paid and unpaid / Unpaid / Partly paid</b>: show only the expenses you still owe.</li>
  <li><b>Cost centre</b>: only when <a href="reports.html#cost-centres">cost centres</a> are on.</li>
  <li>The red ${ui('✕')} clears the search, category, payment and cost centre filters, and puts the year back to the current one.</li>
</ul>
<h3>Expense Records</h3>
<p>The table lists <b>Date</b>, <b>Description</b>, <b>Category</b>, <b>Vendor</b>, <b>Amount</b>, <b>GST</b> and <b>Mode</b> (how you paid), with a <b>Total</b> row. The pencil opens an expense to change it; the tick marks an unpaid one paid; ${ui('⋯')} → <b>Duplicate</b> opens a copy dated today, to change and save (this month's rent or salary); ${ui('⋯')} → <b>Delete</b> deletes it, after asking, and the message that follows has ${ui('Undo')} for about ten seconds to bring it back. The ${ui('Print / PDF')}, ${ui('Excel')} and ${ui('CSV')} buttons save the <a href="#export">expense statement</a>.</p>
<p>Click a column header (Date, Description, Category, Vendor, Amount, GST or Payment, which sorts by what is still due) to sort the list by it: the first click sorts A to Z (oldest or lowest first), the second Z to A (newest or highest first), the third puts the usual order back. A small arrow on the header shows the sort. Each list remembers its sort on this computer and browser.</p>
<section id="tick-boxes">
<h3>Ticking several expenses</h3>
<p>Tick the box at the left of the rows (the one in the header ticks every expense shown). A bar above the table then has ${ui('Mark paid')} (marks the ticked ones paid in full; it asks once how they were paid, with your last answer chosen), ${ui('Print / PDF')}, ${ui('Excel')} and ${ui('CSV')} (the expense statement of the ticked ones only) and ${ui('Delete')} (after asking; ${ui('Undo')} on the message brings them back). When the books are closed, an expense dated on or before that day cannot be deleted; the message says how many could not be.</p>
</section>
<p>With nothing yet, it says <b>No expenses recorded yet.</b>; with filters hiding everything, <b>No expenses match your filters.</b></p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>An expense is missing.</b> Check the year (an expense dated in March belongs to the year that ends that March), the category filter, and the business selected in the sidebar. If old expenses show under every business, see <a href="purchases.html#unassigned">Not assigned to a business</a>.</p></div>
</section>

<section id="add-expense">
<h2>Adding an expense</h2>
<p>Click ${ui('Add Expense')}. The <b>Add Expense</b> form opens (<b>Edit Expense</b> from the pencil).</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to put in</th></tr>
  <tr><td><b>Date *</b></td><td>The date on the bill, or the day you paid. Today to start. It decides the month the GST credit goes into.</td></tr>
  <tr><td><b>Category</b></td><td>What kind of cost it is. <b>Other</b> to start. Pick one or type your own. See <a href="#categories">Categories</a>.</td></tr>
  <tr><td><b>Description *</b></td><td>Required. What it was for, such as "Shop rent - October" or "AWS Hosting - March".</td></tr>
  <tr><td><b>Amount (incl. GST) *</b></td><td>Required, above zero. The full amount you paid, with GST.</td></tr>
  <tr><td><b>GST % (for ITC)</b></td><td>The GST rate on the bill, such as 18. The GST inside the amount is worked out and shown underneath as <b>GST: ₹...</b>. Leave it blank (or 0) when the bill has no GST: rent from an unregistered owner, salary, bank charges without GST.</td></tr>
  <tr><td><b>Vendor Name</b></td><td>Who you paid. Optional, but needed to claim the credit. Vendors from your past expenses are listed as you type: picking one fills in its <b>Category</b>, <b>GST %</b> and <b>Vendor GSTIN</b> from its last expense.</td></tr>
  <tr><td><b>Vendor GSTIN</b></td><td>Their 15-character GSTIN, from their bill. Needed to claim the credit. A full GSTIN ticks or clears <b>Inter-state expense</b> by itself, from its state and yours.</td></tr>
  <tr><td><b>Invoice / Bill No</b></td><td>Their bill number. Optional.</td></tr>
  <tr><td><b>Payment Mode</b></td><td>Bank Transfer, UPI, Cash, Cheque, Card or Other. It starts on the way you paid last time (here, on an invoice or on a receipt). Expenses paid in <b>Cash</b> appear in the <a href="cash-book.html#from-elsewhere">Cash book</a> as money out.</td></tr>
  <tr><td><b>Cost centre</b></td><td>Only when cost centres are on. The branch, site or project it belongs to.</td></tr>
  <tr><td><b>Inter-state expense</b></td><td>Tick when the vendor charged IGST (a different state), as with cloud and software firms billing from another state. The first two digits of their GSTIN are their state code.</td></tr>
  <tr><td><b>Note (optional)</b></td><td>Anything for yourself.</td></tr>
</table></div>
<ol class="steps">
  <li><strong>Pick the category</strong>And type a <b>Description</b> you will recognise later.</li>
  <li><strong>Type the amount</strong>The total on the bill, with GST.</li>
  <li><strong>Type the GST rate</strong>If the bill shows GST. Check the <b>GST: ₹...</b> underneath against the GST printed on the bill.</li>
  <li><strong>Vendor details</strong>Name, GSTIN and bill number, if you will claim the credit.</li>
  <li><strong>Save</strong>Click ${ui('Save')} (${ui('Update')} when editing). The message <b>Expense added</b> appears.</li>
</ol>
<p><strong>Example:</strong> internet bill ₹1,180 with 18% GST. Amount 1180, GST % 18: the app shows GST ₹180 (1180 × 18 ÷ 118), and the cost without GST is ₹1,000.</p>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>"Description is required"</b> or <b>"Enter a valid amount"</b>: fill in a description and an amount above zero. <b>"GST % must be between 0 and 100"</b>: type just the number, such as 18.</p>
<p><b>The GST shown differs a little from the bill</b>: the bill may be rounded. It is worked out from the amount and rate; if the difference matters, check the amount you typed is the bill's total with GST, not before.</p>
<p><b>Deleting an expense</b> removes it from your list, reports and future returns. Credit already claimed in a return you filed stays as filed.</p></div>
</section>

<section id="categories">
<h2>Categories</h2>
<p>Office Rent, Utilities, Internet &amp; Phone, Software &amp; Tools, Travel, Meals &amp; Entertainment, Office Supplies, Salary &amp; Wages, Professional Fees, Insurance, Marketing &amp; Ads, Raw Materials, Shipping &amp; Courier, Repairs &amp; Maintenance, Bank Charges, GST Paid, Asset Purchase, Personal / Drawings, and Other. <b>Your own:</b> type any name in the Category box, such as <i>Diesel</i>, and save the expense. From then on it is in the list, the filter and the reports.</p>
<div class="table-wrap"><table>
  <tr><th>Category</th><th>Use it for</th></tr>
  <tr><td>Asset Purchase</td><td>Things that last years: a computer, furniture, a machine, a vehicle. The <a href="income-tax.html">Income Tax</a> screen leaves these out of business expenses (assets are written off over years as depreciation, not in one go).</td></tr>
  <tr><td>Personal / Drawings</td><td>Money you take out for yourself or spend on the family from the business account. Left out of business expenses on the Income Tax screen.</td></tr>
  <tr><td>Salary &amp; Wages</td><td>Pay to staff. Usually no GST.</td></tr>
  <tr><td>Raw Materials</td><td>Small material buys without a proper tax invoice. Material bought on a supplier's GST bill, which you want in stock, belongs in <a href="purchases.html">Purchases</a>.</td></tr>
  <tr><td>GST Paid</td><td>Only for cases your CA tells you to record this way. The GST you pay the government on your returns is not an expense.</td></tr>
</table></div>
<p>The <a href="reports.html#profit-loss">Profit &amp; Loss</a> report includes every category, without GST. Use the category filter on the list to see, for example, all Office Rent for the year.</p>
</section>

<section id="gst-credit">
<h2>How the GST credit is used</h2>
<p>The GST on each expense is added to your input tax credit in Table 4 of <a href="gst-returns.html#gstr-3b">GSTR-3B</a>, in the month of its date: to IGST if <b>Inter-state expense</b> is ticked, otherwise half to CGST and half to SGST. It is added to the credit from your <a href="purchases.html#itc">purchase bills</a>.</p>
<p>Every expense with a GST % is counted. Only claim credit you are entitled to:</p>
<ul>
  <li>The vendor must be GST-registered, and their bill must show your GSTIN. Without the vendor's GSTIN, put the GST % as 0.</li>
  <li>Food and drinks, personal spending, club fees and most car costs usually do not qualify (blocked credit). Put the GST % as 0 for these.</li>
  <li>Check the total against your GSTR-2B: see <a href="gst-returns.html#gstr-2b">Checking your credit against GSTR-2B</a>.</li>
</ul>
<p>In the <a href="reports.html#profit-loss">Profit &amp; Loss</a> report, the GST on expenses is taken off, so your costs are shown without the GST you get back.</p>
</section>

<section id="export">
<h2>For your accountant</h2>
<p>The ${ui('Print / PDF')}, ${ui('Excel')} and ${ui('CSV')} buttons at the top of <b>Expense Records</b> save the <b>Expense statement</b>: the rows shown, oldest first, with a <b>Total</b> row. The heading names your business and what was chosen (the year, the category, the cost centre, the search), and so does the file name: for example <code>Expenses-FY 2026-27, Office Rent</code>.</p>
<p>Columns: <b>Date</b>, <b>Description</b>, <b>Category</b>, <b>Amount</b>, <b>GST Amount</b>, <b>GST %</b>, <b>Vendor</b>, <b>Vendor GSTIN</b>, <b>Invoice No</b>, <b>Payment Mode</b>, <b>Inter-state</b> (Y or N) and <b>Note</b>.</p>
<ol class="steps">
  <li><strong>Choose what to include</strong>Pick the year, and a category or cost centre, or search. For example: all Rent for the year.</li>
  <li><strong>Save it</strong>${ui('Excel')} downloads an <code>.xlsx</code> file, ${ui('CSV')} a CSV file, and ${ui('Print / PDF')} opens it on its own page to print or <b>Save as PDF</b>.</li>
</ol>
<div class="note tip"><strong>Something wrong?</strong>
<p><b>Print / PDF does nothing</b>, or says <b>"Allow pop-ups for this page to print the report"</b>: allow pop-ups for the app in your browser and click again. See <a href="troubleshooting.html#print-blocked">Print does nothing</a>.</p></div>
</section>
`,
},
// =============================================================================
// v1.10.90 (#298) - Staff & salary.
{
  slug: 'staff-salary',
  title: 'Staff & salary',
  lead: 'Your staff, their attendance each month, salary advances and the salary sheet. Salary you pay is saved in Expenses, so profit and loss and Cash & bank include it.',
  body: `
<div class="note info"><strong>Switch it on first</strong>
<p>Staff &amp; salary is off until you need it. Turn it on in <b>Settings</b> &rarr; <b>Features</b> &rarr; <b>Staff &amp; salary</b>, then open it from <b>Money &amp; reports</b> in the menu.</p></div>

<section id="staff">
<h2>Adding staff</h2>
<p>On the ${ui('Staff')} tab type the name, role, phone, <b>Monthly salary</b> and the joining date, then ${ui('Add')}. When someone leaves, edit them and untick <b>Working here</b>: their past salary stays. A person who already has salary or advances cannot be deleted.</p>
</section>

<section id="attendance">
<h2>Attendance</h2>
<p>The ${ui('Attendance')} tab shows everyone working here for the month, one box per day. Click a box to change it: <b>P</b> present, <b>H</b> half day, <b>L</b> leave, <b>O</b> holiday, then back to not marked. ${ui('Mark today present')} at the top marks everyone present today. ${ui('Mark whole month present')} on a row marks every day not marked yet, from the joining date, as present.</p>
</section>

<section id="salary-sheet">
<h2>Salary sheet</h2>
<p>For the month chosen: <b>Earned</b> = monthly salary &times; paid days &divide; days in the month. Paid days = present days + holidays + half days &divide; 2; leave and days not marked are not paid. <b>Net</b> = earned &minus; the advances taken off this month. ${ui('Mark paid')} asks the amount, date and how it was paid (cash, UPI, bank), and saves it in <b>Expenses</b> as <b>Salary &amp; Wages</b>. Print / PDF, Excel and CSV download the sheet.</p>
</section>

<section id="advances">
<h2>Salary advances</h2>
<p>${ui('Give advance')} on the ${ui('Advances')} tab: who, how much, the date, how it was paid and the month whose salary it is taken off (empty: the month of the date). It is saved in Expenses straight away, so your cash is right; the salary sheet takes it off that month. If the books are closed for the date, it cannot be saved.</p>
</section>
`,
},

// =============================================================================
// v1.10.90 (#297) - Job work.
{
  slug: 'job-work',
  title: 'Job work',
  lead: 'Material you send to a vendor for processing (powder coating, buffing, stitching) and what comes back, a ledger for each vendor, and material clients give you to work on.',
  body: `
<div class="note info"><strong>Switch it on first</strong>
<p>Job work is off until you need it. Turn it on in <b>Settings</b> &rarr; <b>Features</b> &rarr; <b>Job work</b>, then open it from <b>Stock &amp; buying</b> in the menu.</p></div>

<section id="jobs">
<h2>Sending material to a vendor</h2>
<p>On the ${ui('Jobs')} tab enter the date sent, challan no., vendor (your suppliers are offered), material, quantity, unit and job cost, then ${ui('Add')}. When it comes back click ${ui('Mark returned')} (the box icon), or edit the job to give the return date and the quantity returned. ${ui('Mark paid')} (the tick) saves the payment in <b>Expenses</b> as <b>Job work</b>, so profit and loss and Cash &amp; bank include it. Stock is not changed.</p>
</section>

<section id="vendor-ledger">
<h2>Vendor ledger</h2>
<p>One row per vendor and material: quantity sent, returned and still at the vendor, and the job cost, paid and unpaid. Print / PDF, Excel and CSV download it.</p>
</section>

<section id="client-material">
<h2>Material from clients</h2>
<p>If clients give you their material to work on, record it on the ${ui('Client material')} tab: <b>In</b> when you receive it, <b>Out</b> when you give it back. The balance shows what is still with you for each client and material. Invoices do not change it.</p>
</section>
`,
},
];
