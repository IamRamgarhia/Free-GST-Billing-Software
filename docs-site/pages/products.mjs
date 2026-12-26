const ui = (s) => `<span class="ui">${s}</span>`;
const img = (f) => `assets/img/${f}`;
const key = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join(' + ');

export default [
// =============================================================================
{
  slug: 'products',
  title: 'Products and stock',
  nav: 'Products and stock',
  lead: 'Save what you sell once, then pick it on every invoice. Stock goes down as you sell and up as you buy.',
  body: `
<section id="product-list">
<h2>The product list</h2>
<p>${ui('Products')} in the sidebar opens your catalogue: the goods and services you sell or buy, with their prices, GST rate and stock. Save an item here once, and on every invoice you just type a few letters of its name to fill in the HSN, rate, unit and GST.</p>
<figure><img src="${img('app-products.png')}" alt="The product list. Low stock shows in amber, none in red." loading="lazy"><figcaption>The product list. Low stock shows in amber, none in red.</figcaption></figure>
<p>The screen's buttons. ${ui('Add Product')} is at the top right; the others are at the top of the <a href="shortcuts.html#gear-menu">gear menu</a>, with their names.</p>
<div class="table-wrap"><table>
  <tr><th>Button</th><th>What it does</th></tr>
  <tr><td>${ui('Import CSV')}</td><td>Adds many products at once from a spreadsheet. See <a href="#import">Importing products</a>.</td></tr>
  <tr><td>${ui('Import product updates')}</td><td>Updates existing prices, HSN/SAC and optional stock from an edited CSV. See <a href="#import-updates">Updating products from a CSV</a>.</td></tr>
  <tr><td>${ui('Bulk edit')}</td><td>Turns the list into a grid you can type in, to change many products at once. See <a href="#bulk-edit">Bulk edit</a>. Greyed out until you have a product.</td></tr>
  <tr><td>${ui('Make')}</td><td>Only when manufacturing is turned on: records goods you made from raw materials. See <a href="#manufacturing">Manufacturing</a>.</td></tr>
  <tr><td>${ui('Add Product')}</td><td>Opens the product form. See <a href="#add-product">Adding a product or service</a>.</td></tr>
</table></div>
<p><b>Search by name or HSN...</b> narrows the list as you type (with <a href="#barcodes">Barcodes</a> on, it finds the barcode too). The cross clears it.</p>
<p><b>Deleting many products at once:</b> tick the box at the start of each row (the box in the header ticks every product the list shows), then click ${ui('Delete selected')} and confirm. Only ticked products the list shows are deleted; invoices that used them keep their lines. ${ui('Clear')} unticks them all.</p>
<p>Click a column header (Name, HSN/SAC, Rate, GST % or Stock) to sort the list by it: the first click sorts A to Z (lowest first), the second Z to A (highest first), the third puts the usual order back. A small arrow on the header shows the sort. Each list remembers its sort on this computer and browser. Services, which have no stock, go last when sorting by Stock.</p>
<p>The <b>Products &amp; Services</b> table:</p>
<div class="table-wrap"><table>
  <tr><th>Column</th><th>Shows</th></tr>
  <tr><td>Name</td><td>The product name. Point at it to see its description. A product made from raw materials also shows <b>Made here · cost ₹… per unit</b> under its name.</td></tr>
  <tr><td>HSN/SAC</td><td>Its HSN or SAC code, or a dash.</td></tr>
  <tr><td>Rate</td><td>The selling price, with the <b>MRP</b> under it when the product has one.</td></tr>
  <tr><td>GST %</td><td>The GST rate.</td></tr>
  <tr><td>Unit</td><td>Pcs, Kg, Hrs and so on.</td></tr>
  <tr><td>Stock</td><td>How many you have. <b>Out of Stock</b> in red at zero or below; the number in amber when it is at or below your <a href="#low-stock">low-stock threshold</a>. <b>Service</b> for a <a href="#goods-or-service">service</a>, which has no stock, and a dash (-) for goods whose stock was never entered: neither is ever out of stock.</td></tr>
  <tr><td>Actions</td><td>The pencil (<b>Edit</b>) opens the product form; the bin (<b>Delete</b>) deletes it after asking.</td></tr>
</table></div>
<p>Products are shared by all your businesses, so each business sees the same list and the same stock.</p>
</section>

<section id="product-export">
<h3>Printing or exporting the list</h3>
<p>${ui('Print / PDF')}, ${ui('Excel')} and ${ui('CSV')} beside the table title save the products shown, with name, type (Goods or Service), HSN/SAC, purchase price, selling price, MRP, default discount, GST %, unit and stock. Search first to save only some. ${ui('Print / PDF')} opens the print window, where you can choose a printer or <b>Save as PDF</b>. The buttons are hidden during a bulk edit.</p>
<p>A CSV saved here can be opened in Excel, and is a handy way to send your price list to an accountant. It can also be brought back in with ${ui('Import CSV')}, or into another copy of the app.</p>
</section>

<section id="import-updates">
<h3>Updating products from a CSV</h3>
<p>For a supplier price change across many saved items, choose ${ui('Products')} → ${ui('Import product updates')}. This changes existing products only; use ${ui('Import CSV')} to add new ones.</p>
<ol class="steps">
  <li><strong>Download the current list</strong>Click ${ui('Download current products CSV')}, then edit Purchase Price, Selling Price or HSN/SAC in your spreadsheet. Keep Product ID unchanged: it identifies the product even when names are similar. Without an ID, the name must match exactly apart from case and surrounding spaces, and match just one product.</li>
  <li><strong>Preview</strong>Choose the edited CSV. Review the old → new values and fix any errors before saving. Blank cells leave fields unchanged; 0 sets a price or stock to zero. Keep HSN/SAC as text in Excel to preserve leading zeros. Prices keep their existing before-GST or including-GST basis; this does not convert GST.</li>
  <li><strong>Confirm and apply</strong>Tick the confirmation and click ${ui('Update … products')}. A backup of the affected records is saved first. If a value changed after your preview, the batch is refused: upload again to review the latest values. Failed writes are rolled back; an interrupted batch is recovered when the app next starts.</li>
</ol>
<p><b>Stock is off by default.</b> To replace stock balances, enable stock updates before choosing the CSV and give the separate stock confirmation after reviewing it. Quantities are final balances in each product's base unit, not an amount to add or a purchase receipt. Services cannot have stock. A price-only update leaves stock movements alone.</p>
<p>Unknown IDs, ambiguous names, duplicate rows, invalid numbers and malformed CSV block saving the whole batch. Other columns are shown as ignored. GST rates, units, names, price levels and saved invoices are not changed. Up to 10,000 rows and 5 MB per CSV; prices and stock accept up to four decimal places.</p>
</section>

<section id="product-delete">
<h3>Deleting a product</h3>
<p>The bin asks <b>Delete this product?</b> first. Deleting removes it from your catalogue only: invoices and purchase bills that used it keep their lines unchanged. If it is a raw material of a product made here, the message names those products: remove it from their raw materials list too.</p>
<p>A product deleted here is not in the Trash; to get it back, add it again.</p>
</section>

<section id="add-product">
<h2>Adding a product or service</h2>
<ol class="steps">
  <li><strong>Open the form</strong>Click ${ui('Add Product')}. To change a product, click its pencil instead; the form opens as <b>Edit Product</b>.</li>
  <li><strong>Name it</strong>Type the name as you want it printed on the invoice, such as "A4 Paper Ream 75 GSM" or "Website Maintenance".</li>
  <li><strong>Goods or service</strong>Under <b>This is a</b>, leave <b>Goods (stock counted)</b> for things you keep on a shelf, or click <b>Service (no stock)</b> for work you do, such as printing, repairs or consulting. See <a href="#goods-or-service">Goods or service</a>.</li>
  <li><strong>Codes and prices</strong>Fill in the HSN or SAC code, the purchase price, the selling price and the GST %.</li>
  <li><strong>Unit and stock</strong>Choose the unit and, for goods, type how many you have today. A service has no stock box.</li>
  <li><strong>Save</strong>Click ${ui('Save')} (or ${ui('Update')} when editing). You see "Product added" or "Product updated", and it appears in the list.</li>
</ol>
<p>${ui('Cancel')} closes the form without saving. So does clicking outside it, so finish and save before you click elsewhere.</p>
<div class="table-wrap"><table>
  <tr><th>Field</th><th>What to know</th></tr>
  <tr><td>Product / Service Name *</td><td>Required. Two products should not share a name: invoices, purchase bills and imports find products by name.</td></tr>
  <tr><td>This is a</td><td><b>Goods (stock counted)</b> (to start) or <b>Service (no stock)</b>. See <a href="#goods-or-service">Goods or service</a>.</td></tr>
  <tr><td>HSN / SAC Code</td><td>HSN for goods, SAC for services. For a service the box is labelled <b>SAC Code</b>. See <a href="#product-hsn">HSN and SAC codes</a>.</td></tr>
  <tr><td>Purchase Price</td><td>What you pay the supplier for one unit. Filled in on new purchase bills, used to value your stock and to cost things you make.</td></tr>
  <tr><td>Selling Price</td><td>What you charge for one unit. Filled in on new invoices, and shown as the <b>Rate</b> in the list. Type it the same way your invoices work: before GST, unless you make <a href="invoices.html#tax-inclusive">tax-inclusive</a> invoices.</td></tr>
  <tr><td>MRP (optional)</td><td>The maximum retail price printed on the pack. Picking the product on an invoice copies it onto the line, where you can change it. It prints only when the <a href="invoice-options.html#show-items">MRP column</a> is turned on, and it never changes the rate, the GST or the total. An MRP typed on a <a href="purchases.html#purchase-items">purchase bill</a> line (or in a purchase CSV) that differs from this one replaces it when the bill is saved.</td></tr>
  <tr><td>Default discount (optional)</td><td>A discount filled in on the invoice line when you pick this product. See <a href="#default-discount">Default discount</a>.</td></tr>
  <tr><td>GST %</td><td>The GST rate, such as 5 or 18. 0 to 100; blank counts as 0. Since 22 September 2025 most goods are at 5%, 18% or 40%.</td></tr>
  <tr><td>Unit</td><td>Pcs to start. Pcs, Nos, Kg, g, Tonne, Ltr, ml, Mtr, cm, Ft, In, Rft, Sq.ft, Sq.m, Hrs, Day, Week, Month, Year, Visit, Session, Project, Word, Page, Box, Dozen, Pair, Set, Bag, Roll, Bottle, and your own <a href="invoices.html#items">custom units</a>, marked ★.</td></tr>
  <tr><td>Stock Quantity</td><td>Goods only. How many you have now. After this, sales and purchases change it for you; see <a href="#stock">How stock is counted</a>. Left blank, the stock is <b>not counted</b>: the list shows a dash, never <b>Out of Stock</b>, until you type a number, buy it on a purchase bill or sell it.</td></tr>
  <tr><td>Description (optional)</td><td>For your own reference. It shows when you point at the name in the list.</td></tr>
  <tr><td>Price for each level (optional)</td><td>Only when <a href="settings.html#price-levels">Price levels</a> is on: a price for each level, such as Wholesale and Dealer. Blank uses the selling price for that level.</td></tr>
  <tr><td>Made here (from raw materials)</td><td>Only when manufacturing is turned on. See <a href="#bill-of-materials">Bill of materials</a>.</td></tr>
</table></div>
<p>Changing a product's price or GST % does not change invoices already made. New invoices use the new figures.</p>
<div class="note tip"><strong>Something wrong?</strong><p>"Product name is required": fill in the name. "GST % must be between 0 and 100": type just the number, such as 18, not 18% or 0.18.</p><p>A service shows <b>Out of Stock</b> in red: it was saved as Goods (all products made before version 1.10.83 are). Click its pencil, choose <b>Service (no stock)</b> and click ${ui('Update')}.</p></div>
</section>

<section id="default-discount">
<h3>Default discount</h3>
<p>A product you always sell at a discount, such as 10% to everyone or ₹5 off, can carry it. In the product form, type the number in <b>Default discount (optional)</b> and pick <b>%</b> or <b>₹</b> beside it. Leave it blank for no discount.</p>
<ul>
  <li>When you pick the product on a new invoice (or scan its barcode), its discount goes into the line's <b>Discount</b> box, with % or ₹. You can still change it on the line.</li>
  <li>A line where you already typed a discount keeps yours.</li>
  <li>A ₹ discount is taken off the line's amount, as when you type it on the line.</li>
  <li>If the Discount column was hidden in Customise, it comes back on, so the discount is never hidden.</li>
  <li>Changing it does not change invoices already made.</li>
</ul>
<p>In <a href="#bulk-edit">Bulk edit</a> and in the Products CSV it is one column, <b>Default Discount</b>: <code>10%</code> for a percent, <code>50</code> for an amount, blank for none.</p>
</section>

<section id="goods-or-service">
<h3>Goods or service</h3>
<p>Every product is either <b>Goods</b>, things you buy, keep and sell, whose stock is counted, or a <b>Service</b>, work you do, such as printing, repairs, design, consulting or transport, which has no stock.</p>
<div class="table-wrap"><table>
  <tr><th></th><th>Goods (stock counted)</th><th>Service (no stock)</th></tr>
  <tr><td>Stock box in the form</td><td>Yes</td><td>No</td></tr>
  <tr><td>Selling it on an invoice</td><td>Takes the quantity out of stock</td><td>Moves no stock, and never says "out of stock"</td></tr>
  <tr><td>Buying it on a purchase bill</td><td>Adds the quantity to stock</td><td>Moves no stock</td></tr>
  <tr><td>Low-stock alerts, the bell, the Dashboard low-stock strip, the stock report</td><td>Included</td><td>Never included</td></tr>
  <tr><td>Manufacturing</td><td>Can be a raw material or be made here</td><td>Neither</td></tr>
  <tr><td>Code box</td><td>HSN / SAC Code</td><td>SAC Code</td></tr>
  <tr><td>Unit list</td><td>Every unit</td><td>Service units first (Hrs, Day, Month, Project, Nos, Page...). A new service starts on Hrs; change it to whatever you bill by.</td></tr>
  <tr><td>Stock column in the list</td><td>The count, or <b>Out of Stock</b></td><td><b>Service</b></td></tr>
</table></div>
<p><b>Products you already have</b> stay Goods. To switch one, click its pencil, choose <b>Service (no stock)</b> and click ${ui('Update')}; any stock it had is dropped. To switch back, choose <b>Goods</b> and type its stock.</p>
<p>On an invoice, picking a service from your products fills in that line's SAC, unit, rate and GST; other lines are not touched. For a service billed as one fixed fee, with no quantity on the invoice, see <a href="invoices.html#goods-services">Goods, services or both</a>.</p>
<p>When importing products from a spreadsheet, a <code>Type</code> column with <code>Service</code> makes the row a service. See <a href="#import">Importing products</a>.</p>
</section>

<section id="product-hsn">
<h3>HSN and SAC codes</h3>
<p><b>HSN</b> (Harmonised System of Nomenclature) codes classify goods, such as 4802 for paper or 8471 for computers. <b>SAC</b> (Services Accounting Code) codes classify services and start with 99, such as 998314 for IT services. The code decides the GST rate and is reported in your GSTR-1, in the HSN summary.</p>
<ul>
  <li>Businesses with a turnover up to ₹5 crore must show at least a <strong>4-digit</strong> HSN on invoices to registered buyers; above ₹5 crore, <strong>6 digits</strong> on every invoice.</li>
  <li>Find your code on your supplier's bill, from your accountant, or with the HSN search on the GST portal.</li>
  <li>On the invoice, the app knows the usual GST rate of common codes and shows it under the HSN box. See <a href="invoices.html#items">Line items</a>.</li>
</ul>
<p>See also the <a href="glossary.html#terms">glossary</a>.</p>
</section>

<section id="bulk-edit">
<h2>Bulk edit: changing many products at once</h2>
<p>Use it when prices go up across the board, after a GST rate change, or to correct stock after counting your shelves. ${ui('Bulk edit')} turns the table into a grid of boxes: <b>Name</b>, <b>HSN/SAC</b>, <b>Purchase price</b>, <b>Selling price</b>, <b>Default discount</b> (<code>10%</code> or an amount), <b>GST %</b>, <b>Unit</b> and <b>Stock</b>.</p>
<ol class="steps">
  <li><strong>Narrow the list (optional)</strong>Search first, for example by an HSN code, to edit only those products. The search box is locked while you edit.</li>
  <li><strong>Start</strong>Click ${ui('Bulk edit')}.</li>
  <li><strong>Type the changes</strong>Change any boxes, in any rows. Each changed row turns blue, and the bar at the top counts them: "3 products changed".</li>
  <li><strong>Save once</strong>Click ${ui('Save changes (3)')}. You see "3 products updated" and the normal list comes back.</li>
</ol>
<p>${ui('Cancel')} drops every change. Only the boxes you changed are saved: if an invoice in another window sold some stock meanwhile, that is not undone (unless you changed that product's stock yourself).</p>
<p>The same rules as the product form apply: every product needs a name, GST % must be 0 to 100, and prices and stock must be numbers. If one row breaks a rule, <strong>nothing</strong> is saved and you are told which product to fix, such as "Not saved: Tea: GST % must be 0 to 100". ${ui('Make')} and the export buttons wait until you save or cancel.</p>
<div class="note tip"><strong>Something wrong?</strong><p>"2 saved, 1 failed. Try again.": the app could not reach its data for one product. Click ${ui('Bulk edit')} again, check the product, and save it again.</p></div>
</section>

<section id="stock">
<h2>How stock is counted</h2>
<p>Stock is counted for a line only when it is linked to a product: picked from your products on the invoice or bill, not just typed in.</p>
<p>To see every purchase, sale and stock move of one product, with the stock after each, click the clock button (History) on its row. See <a href="reports.html#product-history">Product history</a>.</p>
<ul>
  <li><strong>Selling</strong>: saving a Tax Invoice, Bill of Supply, Composition bill or Delivery Challan takes the quantity out. Change the quantity later and save, and only the difference moves.</li>
  <li><strong>Returns</strong>: a Credit Note puts the quantity back.</li>
  <li><strong>Quotations and proformas</strong> move no stock. The invoice you convert them into does.</li>
  <li><strong>Buying</strong>: saving a <a href="purchases.html#stock">purchase bill</a> adds the quantity in, and adds any new item to your products.</li>
  <li><strong>Cancelling</strong> an invoice puts its stock back; un-cancelling takes it out again. Deleting an invoice puts its stock back too.</li>
  <li><strong>Making</strong>: a <a href="#make-production">production entry</a> uses up raw materials and adds the finished product.</li>
  <li><strong>Adjusting</strong>: an <a href="#stock-adjust">Adjust stock</a> entry adds or removes goods damaged, lost, found or used in the shop.</li>
  <li><strong>Boxes</strong>: a line in a product's <a href="#alternate-units">second unit</a> counts in its own unit: 2 boxes of 12 move 24 pieces.</li>
</ul>
<p><b>Out of Stock</b> shows in red at zero or below. Purchases and deletions never take stock below zero; selling more than you have does, so you notice.</p>
<p>A <a href="#goods-or-service">service</a> is never counted. Goods whose stock box was left blank are not counted either until stock first moves: a purchase bill adds to them from zero, and a sale takes them below zero, so you notice.</p>
<p>The <a href="reports.html#stock">stock report</a> shows each product's stock and value on any date.</p>
</section>

<section id="stock-adjust">
<h3>Adjusting stock (damaged, lost, found)</h3>
<p>For goods that leave or come back without a bill, use the sliders button in a product's row (<b>Adjust stock</b>):</p>
<ol class="steps">
  <li><strong>Reason</strong>Choose <b>Damaged</b>, <b>Lost or stolen</b>, <b>Used in the shop</b> (these remove), <b>Found</b> (adds) or <b>Opening stock correction</b> (either).</li>
  <li><strong>Quantity and date</strong>Type how many, in the product's own unit, and the date it happened. <b>Add or remove</b> follows the reason; change it if needed. A note is optional.</li>
  <li><strong>Save</strong>Click ${ui('Save adjustment')}. The stock moves at once, and the window showed what it will be.</li>
</ol>
<p>Each adjustment is kept with its date and reason, listed under the <a href="reports.html#stock">stock report</a> for its month, and counted when that report works out stock on an earlier date. The bin there deletes one and puts the stock back. With the books <a href="backup.html#close-books">closed</a> up to a date, an adjustment on or before it cannot be added or deleted.</p>
<p>To set many counts at once after counting the shelves, ${ui('Bulk edit')} still works: type the counts in the <b>Stock</b> column. Stock typed in by hand has no date, so the stock report counts it as if it changed today.</p>
<div class="note info"><p>Stock is one count per product, with no godowns. Medicine businesses can keep it by batch too: see <a href="#batches">Batch numbers and expiry dates</a>. Serial numbers can be written on <a href="purchases.html">purchase bill</a> lines. See <a href="limitations.html#stock-limits">Limitations</a>.</p></div>
</section>

<section id="batches">
<h2>Batch numbers and expiry dates</h2>
<p>For medicine shops and distributors: keep stock by batch, see the expiry of each, and sell the batch that expires first. It is off to start. Turn it on in <a href="settings.html#features">Settings → Features</a> (${ui('Batch and expiry')}, under the Products screen); it works at once. Turned off, nothing about batches shows anywhere, on screen or in print; what you entered stays saved.</p>
<ol class="steps">
  <li><strong>Mark the product</strong>Open the product and tick ${ui('Track batches')}. Only products you tick keep batches. A new item bought on a purchase bill with a batch no. is ticked for you.</li>
  <li><strong>Buy</strong>On a <a href="purchases.html#purchase-items">purchase bill</a>, the line of that product gets <b>Batch no.</b> and <b>Expiry</b> (the month and year on the pack, such as 03/2027); the line's <b>MRP</b> box, if you fill it, is the batch's MRP. Saving adds the quantity to that batch.</li>
  <li><strong>Sell</strong>On the invoice, the line gets a ${ui('Batch')} list with each batch, its expiry and the stock left. The batch that expires first is picked for you. A delivery challan made from a <a href="invoices.html#sales-orders">sales order</a> does the same, and splits a line across the next batches when one does not have enough (what is left stays Unbatched). An expired batch is marked EXPIRED and asks before it is sold. A batch with its own MRP puts it on the line. If a sale or delivery challan takes more than the batch has left, the line shows <i>Only N left in batch X.</i> (counted in the product's own unit, with every line of the bill on that batch). It is only a warning: the bill still saves. A credit note shows no warning.</li>
</ol>
<p><b>Returns and changes.</b> A credit note puts the goods back into the batch on its line (any batch can be chosen), when the line's <b>Condition</b> is Good; a damaged, wrong, used, missing or lost return goes back into no batch. A <a href="purchases.html#purchase-returns">return to the supplier</a> takes them out of the batch they were bought in. Editing, cancelling or deleting an invoice or a purchase bill moves the batch stock exactly as it moves the product's stock.</p>
<p><b>Delivery challans.</b> A challan takes the goods out of their batch. When it is converted to an invoice, or a sales order's <a href="invoices.html#sales-orders">Invoice the rest</a> takes it in, the invoice lines keep the challan's batch and expiry, so the stock stays where the challan took it (a line sent from two batches becomes two lines; what is still to send is a line of its own). Nothing is taken out twice.</p>
<p><b>Stock by batch.</b> In the product list, ${ui('Batches')} under the stock opens the product's batches with their expiry and stock. They always add up to the product's stock. Stock you had before turning this on, or typed in by hand, or adjusted, is listed as <b>Unbatched</b>: it can be sold like any batch. The <a href="reports.html#stock">stock report</a> lists the batches under each product too, on any date.</p>
<p><b>Expiry reminders.</b> The notification bell lists batches that expire within 90 days, and batches that have expired with stock left. Change the 90 days next to the low-stock threshold in <a href="settings.html#stock">Settings</a>.</p>
<p><b>Printing.</b> An invoice with a batch line prints <b>Batch</b> and <b>Exp.</b> columns. To hide them, untick ${ui('Batch and Exp. columns')} in the invoice's ${ui('Customise')} options.</p>
<p>A purchase CSV import reads optional <code>Batch</code>, <code>Expiry</code> and <code>MRP</code> columns.</p>
</section>

<section id="low-stock">
<h2>Low-stock alerts</h2>
<p>A product at or below your threshold shows its stock in amber here, is listed on the <a href="dashboard.html#low-stock">Dashboard</a>, and adds to the notification bell. The threshold is 5 to start; change it, or turn alerts off, in <a href="settings.html#stock">Settings</a>. It is one threshold for every product. With alerts off, stock is still counted and <b>Out of Stock</b> still shows in red.</p>
<p><b>Low stock only</b> beside the search lists just those products. With <a href="purchases.html#purchase-orders">purchase orders</a> turned on, ${ui('Make purchase order')} then opens a new purchase order with them: enough of each to reach twice the threshold (threshold x 2 - stock, at least 1), at its purchase price. Choose the supplier, check the quantities and save; nothing is ordered until you do. The same button is on the Dashboard's low-stock strip.</p>
</section>

<section id="categories">
<h2>Categories and brands</h2>
<p>Group your products, such as <b>Garments &gt; Men &gt; Shirts &gt; Formal</b>: a main category and up to 3 levels under it, typed with <b>&gt;</b> between them in the product form's <b>Category</b> box (the ones already used are offered as you type). <b>Brand</b> is a box of its own. Both are optional, and they are the "stock groups" some programs have: one tree, not two.</p>
<p>Once a product has one, the list shows them under its name, and filters appear beside the search: <b>All categories</b> and <b>All brands</b>. Choosing a category also shows everything under it (Garments shows Men, Shirts and Formal too). The same filters are on <a href="reports.html#product-filters">Product Performance</a> and the <a href="reports.html#stock">stock report</a>. The CSV export and import carry <code>Category</code> and <code>Brand</code> columns.</p>
</section>

<section id="alternate-units">
<h2>Alternate units (Box = 12 Pcs)</h2>
<p>For goods you sell or buy both loose and by the box: open the product, click <b>+ Also sold or bought in a second unit</b>, and fill in <b>1 Box = 12 Pcs</b> (the second unit from the list, and how many of the product's own unit are in it). Optionally type a price per box; left blank, a box costs 12 x the selling price.</p>
<ul>
  <li><strong>Invoice</strong>: after picking the product, choose <b>Box</b> in the line's Unit. The rate becomes the box price; back to Pcs, the piece price again.</li>
  <li><strong>Purchase bill</strong>: a Unit box appears on the line of such a product: Pcs, or Box of 12 at 12 x the purchase price.</li>
  <li><strong>Stock</strong> always counts the product's own unit: selling 2 boxes takes out 24 Pcs, buying 3 boxes adds 36. The purchase price saved from a bill is per piece.</li>
  <li><strong>GSTR-1</strong>: the HSN summary reports pieces (PCS) and the quantity in pieces, as the portal expects one unit per HSN line.</li>
</ul>
<p>Invoices and bills made before keep their units as they were.</p>
</section>

<section id="your-fields">
<h2>Your fields on products</h2>
<p>Need a box the form does not have, such as a style no. or fabric? Make it in <a href="settings.html#your-fields">Settings → Your fields</a>, under <b>Products</b>. It shows on the product form above the description; one marked with a * must be filled in. With <b>Show in the list</b> ticked it is a column in the product list. The search box finds products by these values, the export has a column for each, and the import reads them (a saved product gets the ones it has empty). Line fields marked <b>From the product</b> are in their own block, <b>For invoice lines</b> (see <a href="invoices.html#line-fields">Fields on invoice lines</a>).</p>
</section>

<section id="import">
<h2>Importing products from a spreadsheet</h2>
<p>Have your price list in Excel, or moving from another program? ${ui('Import CSV')} adds all the products and services at once.</p>
<ol class="steps">
  <li><strong>Open the window</strong>Click ${ui('Import CSV')} on the Products screen. The window <b>Import products</b> opens.</li>
  <li><strong>Get the sample file</strong>Click ${ui('Download sample file')}. <code>Products-sample.csv</code> lands in your Downloads folder, with the right column headings and two demo rows: a product (Goods) and a service.</li>
  <li><strong>Fill it in</strong>Open it in Excel or Google Sheets. Replace the two demo rows with your own, one product or service per row. Keep the first row (the headings) as it is.</li>
  <li><strong>Save as CSV</strong>In Excel, <b>File → Save As → CSV UTF-8 (Comma delimited)</b> or <b>CSV (Comma delimited)</b>. In Google Sheets, <b>File → Download → Comma-separated values</b>.</li>
  <li><strong>Choose the file</strong>Click ${ui('Choose file')}. Nothing is saved yet: the window shows how many are new, how many saved products will get their empty details filled in, how many are already in your list (skipped), and every row with a problem.</li>
  <li><strong>Import</strong>Click ${ui('Import')} (it shows the number, such as <b>Import 40</b>). You see "Imported 40 products", and they appear in the list.</li>
</ol>
<p><b>From Excel or Vyapar:</b> you can choose an Excel file (<code>.xlsx</code>) instead of a CSV, such as the item list Vyapar exports. If the file has several sheets, pick the one with your items under <b>Sheet</b>.</p>
<p><b>From Tally:</b> in Tally, go to <b>Gateway of Tally → Export → Masters</b>, choose format <b>XML</b> and export. Choose that <code>.xml</code> file here. Your stock items come in with their HSN, GST rate, unit and price. Stock is not brought in: enter today's stock after the import.</p>
<p><b>Importing again fills in blanks.</b> A product already in your list is never added twice. If it has empty details (no HSN, no price, no MRP, no default discount, 0% GST with no HSN, no unit or stock), they are filled in from the file. A detail that already has a value is never changed.</p>
<p>The columns (headings in small or capital letters, in any order; spaces and % do not matter):</p>
<div class="table-wrap"><table>
  <tr><th>Column heading</th><th>Holds</th></tr>
  <tr><td><code>Name</code> (or <code>Product</code>, <code>Product Name</code>, <code>Item</code>)</td><td>Required. Rows without a name are skipped.</td></tr>
  <tr><td><code>Type</code></td><td><code>Goods</code> or <code>Service</code>. Blank means Goods. A service gets no stock. See <a href="#goods-or-service">Goods or service</a>.</td></tr>
  <tr><td><code>HSN/SAC</code> (or <code>HSN</code>, <code>SAC</code>, <code>HSN Code</code>)</td><td>HSN or SAC code</td></tr>
  <tr><td><code>Unit</code></td><td>Nos if left out. Write it as in the app's list (Kg, Ltr, Pcs, Hrs, Page), so the GST returns get the right unit code.</td></tr>
  <tr><td><code>Purchase Price</code> (or <code>Cost</code>)</td><td>What you pay for one unit</td></tr>
  <tr><td><code>Selling Price</code> (or <code>Rate</code>, <code>Price</code>)</td><td>What you charge for one unit</td></tr>
  <tr><td><code>MRP</code> (or <code>M.R.P.</code>, <code>Maximum Retail Price</code>)</td><td>Optional. The printed price on the pack, kept as typed (an MRP already includes tax). Blank or 0: no MRP.</td></tr>
  <tr><td><code>Default Discount</code></td><td>Optional. The product's <a href="#default-discount">default discount</a>: <code>10%</code> for a percent, <code>50</code> for an amount. Blank or 0: none.</td></tr>
  <tr><td><code>GST %</code> (or <code>GST Rate</code>, <code>Tax %</code>)</td><td>GST rate, such as 18. 0 to 100.</td></tr>
  <tr><td><code>Stock</code> (or <code>Quantity</code>, <code>Opening Stock</code>)</td><td>Opening stock of goods. Leave it blank for a service, or for goods you do not count.</td></tr>
  <tr><td><code>Description</code></td><td>Optional</td></tr>
  <tr><td><code>Category</code>, <code>Brand</code></td><td>Optional. See <a href="#categories">Categories and brands</a>; write sub-levels with <code>&gt;</code>, such as <code>Stationery &gt; Paper</code>.</td></tr>
  <tr><td><code>Barcode</code> (or <code>Bar code</code>, <code>EAN</code>, <code>UPC</code>)</td><td>Optional. The product's <a href="#barcodes">barcode</a>. A code another product already has is refused, with its row.</td></tr>
  <tr><td><code>Wholesale price</code> (the level's name + <code>price</code>, or <code>Level 2 price</code>)</td><td>Only read when <a href="settings.html#price-levels">Price levels</a> is on: the product's price for that level. One column per level. The Products export writes them the same way.</td></tr>
</table></div>
<p>The sample file looks like this:</p>
<pre><code>Name,Type,HSN/SAC,Unit,Purchase Price,Selling Price,MRP,Default Discount,GST %,Stock,Description,Category,Brand,Barcode
Demo A4 Paper Ream 75 GSM,Goods,4802,Nos,220,280,340,5%,18,50,Sample goods row - replace with your own,Stationery > Paper,Demo Brand,
Demo Printing service,Service,998912,Page,,5,,,18,,Sample service row - a service has no stock,Services,,</code></pre>
<p>Products you already have (same name, any capitals) are skipped, and so are repeats inside the file, so importing the same file twice is safe. The CSV saved by the ${ui('CSV')} button above the list uses the same columns, so you can export, edit in Excel and import into another copy of the app.</p>
<div class="note info"><p><b>Old invoices</b> are imported somewhere else: on the Dashboard, with ${ui('Import / export CSV')}, which has its own template. See <a href="dashboard.html#csv">Importing and exporting invoices as CSV</a>. The link at the bottom of the import window goes there too.</p></div>
<div class="note tip"><strong>Something wrong?</strong><p>A row is listed as a problem, such as "Row 4 (Tea): GST % must be 0 to 100" or "Type must be Goods or Service": fix that row in the file and choose it again (the rows already imported are skipped). Nothing is read: the file is not a plain CSV, or the headings are not in the first row. An <code>.xlsx</code> file renamed to <code>.csv</code> does not work. See <a href="troubleshooting.html#csv-import">A CSV import did not work</a>.</p></div>
</section>

<section id="barcodes">
<h2>Barcodes</h2>
<p>Give a product a barcode, and at the counter a USB barcode scanner adds it to the invoice in one beep. You can also print barcode labels for goods that have none. It is on to start for shops, wholesale and manufacturing; turn it on or off in <a href="settings.html#features">Settings → Features</a> (${ui('Barcodes')}, under the Products screen). Turning it off hides it; the codes stay saved.</p>
<ol class="steps">
  <li><strong>Open the product</strong>Click ${ui('Add Product')}, or the pencil of a product.</li>
  <li><strong>Its barcode</strong>Click in <b>Barcode (optional)</b> and scan the code printed on the pack, or type it. Goods with no code of their own: click ${ui('Make one')}. The app gives the shop's own next code (20000001, 20000002, ...), to print on <a href="#barcode-labels">labels</a>.</li>
  <li><strong>Save</strong>Click ${ui('Save')}. Each product needs its own code: one that another product already has is refused, with that product's name.</li>
</ol>
<p>The code shows in small letters under the product name in the list, and <b>Search by name, HSN or barcode...</b> finds it. Imports and the ${ui('CSV')} / ${ui('Excel')} export carry it as the <code>Barcode</code> column (see <a href="#import">Importing products</a>).</p>
</section>

<section id="barcode-scan">
<h3>Scanning on an invoice</h3>
<p>Once a product has a barcode, <b>New invoice</b> shows a <b>Scan barcode</b> box above the line items. Click in it and scan: the product goes on as a line with its rate, HSN, GST and unit, as if you had picked it from the suggestions. Scan the same product again and its quantity goes up by 1, on the same line. The box empties after each scan, so you can go on scanning. A code that no product has shows <b>No product has the barcode ...</b>: add it to the product first.</p>
<p>A scanner is a keyboard that types the code and presses Enter, so you can also scan (or type) a code into the <b>Item</b> box of a line and press Enter, and on a purchase bill into the item <b>Name</b> box. The box is not shown on a services invoice.</p>
</section>

<section id="barcode-labels">
<h3>Printing barcode labels</h3>
<ol class="steps">
  <li><strong>Choose the products</strong>On Products, tick them and click ${ui('Print labels')} in the bar above the list. Or, for goods just bought: open the purchase bill (the eye in the Purchases list) and click ${ui('Print labels for this purchase')}: each product gets one label per piece bought (2.5 kg makes 3), matched to your products by name.</li>
  <li><strong>How many</strong>Type the number of labels for each product. A product with no barcode gets none; ${ui('Give them a code')} makes codes for them, as ${ui('Make one')} does.</li>
  <li><strong>The labels</strong>Under <b>Labels</b> choose your sheet or roll, under <b>Price on the label</b> the selling price, the MRP (the selling price with GST) or no price, and tick or untick <b>Business name</b>. The app remembers these.</li>
  <li><strong>Print</strong>The preview shows the sheets as they print. Click ${ui('Print')}, and in the print window set the scale to <b>100%</b> (Actual size, not Fit to page) and the margins to <b>None</b>.</li>
</ol>
<div class="table-wrap"><table>
  <tr><th>Labels</th><th>For</th></tr>
  <tr><td>A4 sheet, 65 labels (38 x 21 mm)</td><td>5 across, 13 down</td></tr>
  <tr><td>A4 sheet, 40 labels (48 x 25 mm)</td><td>4 across, 10 down</td></tr>
  <tr><td>A4 sheet, 24 labels (64 x 34 mm)</td><td>3 across, 8 down</td></tr>
  <tr><td>Thermal roll, 50 x 25 mm</td><td>A label printer: one label per page. Choose the 50 x 25 mm label size in the printer's own settings too.</td></tr>
</table></div>
<p>Each label shows the business name and price if chosen, the item name, the barcode and its digits under it. A code of exactly 13 digits whose last digit is a correct GS1 check digit (the code on branded goods) prints as <b>EAN-13</b>; every other code prints as Code 128. Every scanner reads both, and both scan as the same digits.</p>
<p id="barcode-law">GST law does not require barcodes. The app's own codes (Make one) are Code 128, for your own shop. If you sell through retail chains or supermarkets, they will ask for GS1 codes: get them from GS1 India and type them into each product's <b>Barcode</b> box, and the app prints them as EAN-13.</p>
<div class="note tip"><strong>Labels a little off the sheet?</strong><p>Print one sheet on plain paper first and hold it against a label sheet. If it is shifted or smaller, the print window's scale is not 100% or its margins are not None.</p></div>
</section>

<section id="manufacturing">
<h2>Manufacturing: making products from raw materials</h2>
<p>If you make what you sell (furniture, sweets, garments, printed boxes), the app can use up the raw materials and add the finished product to stock in one step, and tell you what each unit costs you to make.</p>
<p>Turn it on first: <a href="settings.html#features">Settings → Features</a>, switch on ${ui('Manufacturing (bill of materials)')} (it works at once). It is off to start, and turning it off again hides it without deleting anything. Once on, you get:</p>
<ul>
  <li>a <b>Made here (from raw materials)</b> tick in the product form, for its <a href="#bill-of-materials">bill of materials</a>;</li>
  <li>a <b>Kit: sell from its items</b> tick beside it, for <a href="#kits">kits</a> you sell without making them first;</li>
  <li>a ${ui('Make')} button at the top of Products, to <a href="#make-production">record production</a>;</li>
  <li>a <a href="#production-list">Production</a> list under the product table.</li>
</ul>
</section>

<section id="bill-of-materials">
<h3>1. Give the product its raw materials (bill of materials)</h3>
<p>A <b>bill of materials</b> is the recipe: which raw materials, and how much of each, go into <strong>one</strong> unit of the finished product.</p>
<ol class="steps">
  <li><strong>Add the raw materials</strong>Add each raw material as a normal product, with its purchase price and stock (or buy it in on a purchase bill).</li>
  <li><strong>Open the finished product</strong>Click its pencil (or ${ui('Add Product')} for a new one).</li>
  <li><strong>Tick Made here</strong>Tick ${ui('Made here (from raw materials)')}. A box opens: <b>Raw materials used to make 1 unit of this product</b>.</li>
  <li><strong>List the materials</strong>On each line, choose the material under <b>Choose a product…</b> and type the quantity for one unit made; its unit shows beside the box. ${ui('Add material')} adds a line; the cross removes one.</li>
  <li><strong>Check the cost</strong><b>Cost per unit</b> shows the materials' purchase prices times those quantities.</li>
  <li><strong>Save</strong>Click ${ui('Update')} (or ${ui('Save')}). The list now shows <b>Made here · cost</b> under the name.</li>
</ol>
<p>Rules, checked when you save: at least one material; a product chosen on every line; every quantity more than 0; no product listed twice (add the quantities together on one line); a product cannot be in its own list; and two products cannot use each other (chair uses seat, seat uses chair). The message says which, and nothing is saved.</p>
<p>A raw material can itself be made here (a seat made from wood and foam). If it has no purchase price, its cost comes from its own raw materials.</p>
<p>Unticking <b>Made here</b> and saving stops the product being made; production already recorded stays.</p>
</section>

<section id="make-production">
<h3>2. Make: record what you made</h3>
<p>Each time a batch is finished, record it so stock stays right.</p>
<ol class="steps">
  <li><strong>Open Make</strong>Click ${ui('Make')} at the top of Products. The window is <b>Make (record production)</b>.</li>
  <li><strong>Product made</strong>Choose the product. Only products with a raw materials list are offered (not <a href="#kits">kits</a>).</li>
  <li><strong>Quantity made</strong>How many you made, in the product's unit.</li>
  <li><strong>Date</strong>Today to start. Change it if you are recording a batch made earlier.</li>
  <li><strong>Note (optional)</strong>Anything to remember, such as "Batch 12".</li>
  <li><strong>Check the table</strong>Each raw material shows <b>Per unit</b>, <b>Will use</b>, <b>In stock</b> and <b>Left after</b>; the last row is the finished product with its stock after. Below it, <b>Cost of materials</b> for this batch, at today's purchase prices.</li>
  <li><strong>Save</strong>Click ${ui('Save production')}. You see "Production saved: 10 Nos of Chair", the stock changes, and the entry is added to the Production list.</li>
</ol>
<p>If a raw material would go below zero, it is shown in red with a warning, and saving asks <b>Not enough raw materials in stock</b>; ${ui('Save anyway')} goes ahead. That is fine when you record production late and have not entered the purchase bill yet.</p>
<div class="note tip"><strong>Something wrong?</strong><p><b>No product has a raw materials list yet.</b>: give a product its <a href="#bill-of-materials">raw materials</a> first.</p><p>"Quantity made must be more than 0" or "Enter the date it was made": fill in those boxes. A message naming a product and a raw material means its list has a problem; open that product and fix the list.</p><p>"Could not save production, nothing was changed.": try again; if it keeps happening, see <a href="troubleshooting.html#saving">Saving and working in the app</a>.</p></div>
</section>

<section id="kits">
<h3>Kits: sell from their items</h3>
<p>A kit is a set you sell as one product but keep in stock as its separate items: a school kit of 10 pencils, 5 erasers and 4 notebooks, a gift hamper, a puja set. You do not make kits in advance; when you sell one, its items come out of stock.</p>
<ol class="steps">
  <li><strong>Turn on manufacturing</strong>The tick is in the product form while ${ui('Manufacturing (bill of materials)')} is on in <a href="settings.html#features">Settings → Features</a>.</li>
  <li><strong>Add the items</strong>Each item is a normal product with its stock (pencil, eraser, notebook).</li>
  <li><strong>Add the kit</strong>${ui('Add Product')}, type its name, selling price, HSN and GST, and tick ${ui('Kit: sell from its items')}. A box opens: <b>Items in 1 kit</b>.</li>
  <li><strong>List the items</strong>Choose each item and how many go in one kit. ${ui('Add item')} adds a line. <b>Cost per kit</b> shows the items' purchase prices times those quantities. Click ${ui('Save')}.</li>
  <li><strong>Sell it</strong>Pick the kit on an invoice or delivery challan like any product. The line keeps the kit's price and GST; saving takes each item out of stock (2 kits: 20 pencils, 10 erasers, 8 notebooks).</li>
</ol>
<p>A kit has no stock of its own. The Products list shows how many kits the items' stock allows (<b>4 kits</b> when only 18 notebooks are left), and so does the product list on a new invoice. Items with no stock entered do not limit it. The items' own low-stock and out-of-stock messages work as usual.</p>
<p>Cancelling, editing or deleting the invoice puts the items back exactly as for any product, and a credit note for the kit puts its items back (a damaged return does not). An invoice keeps the items the kit had when you sold it, so changing the kit's list later changes only new sales. Profit counts the kit at its purchase price, or at its items' cost when it has none.</p>
<p>If an item keeps batches, a kit takes it from its <b>Unbatched</b> stock, not from a batch. A kit cannot be an item of another kit.</p>
</section>

<section id="mfg-example">
<h3>Worked example</h3>
<p>DiceCodes makes chairs. One chair takes 4 chair legs (₹50 each), 1 seat (₹300) and 0.2 kg screws (₹400 a kg), so the cost per unit is 4 × 50 + 300 + 0.2 × 400 = <b>₹580</b>. Stock before: 100 legs, 20 seats, 5 kg screws, 3 chairs.</p>
<div class="table-wrap"><table>
  <tr><th>Make 10 chairs</th><th>Used</th><th>Stock after</th></tr>
  <tr><td>Chair leg</td><td>40</td><td>60</td></tr>
  <tr><td>Seat</td><td>10</td><td>10</td></tr>
  <tr><td>Screws</td><td>2 kg</td><td>3 kg</td></tr>
  <tr><td>Chair (made)</td><td>+10</td><td>13</td></tr>
</table></div>
<p>The entry's cost of materials is 10 × ₹580 = ₹5,800.</p>
</section>

<section id="production-list">
<h3>3. The production list</h3>
<p>Under the product table, <b>Production</b> lists the entries of the business you have open, newest first: <b>Date</b>, <b>Product</b>, <b>Qty made</b>, <b>Cost of materials</b> and <b>Note</b>.</p>
<div class="table-wrap"><table>
  <tr><th>Control</th><th>What it does</th></tr>
  <tr><td>${ui('From')} / ${ui('To')}</td><td>Show only entries between these dates. Leave blank for all.</td></tr>
  <tr><td>${ui('Print / PDF')}, ${ui('Excel')}, ${ui('CSV')}</td><td>Save the entries shown.</td></tr>
  <tr><td>Eye (<b>View</b>)</td><td>Opens the entry: see <a href="#production-entry">below</a>.</td></tr>
  <tr><td>Bin (<b>Delete</b>)</td><td>Deletes the entry after asking, and puts its stock back exactly: in the example, 40 legs, 10 seats and 2 kg screws back, 10 chairs out.</td></tr>
</table></div>
<p>An entry cannot be edited: to change one, delete it and enter it again. The <a href="reports.html#stock">stock report</a> counts production by its date.</p>
</section>

<section id="production-entry">
<h3>Viewing a production entry</h3>
<p>The eye opens <b>Made 10 Nos of Chair</b> (the quantity and product), with its date and note, and a table of each <b>Raw material used</b> with its <b>Qty</b>, <b>Rate</b> and <b>Cost</b>, and the <b>Total cost of materials</b>. The rates are the purchase prices on the day it was saved, so changing a price later does not change old entries. ${ui('Delete')} deletes it as above; ${ui('Close')} closes it.</p>
</section>
`,
},
];
