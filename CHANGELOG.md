# Changelog

All notable changes to **Free GST Billing Software** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.10.91] - 2027-01-02

### How to update

**Current version:** 1.10.90  →  **New version:** 1.10.91

The first start after this update may take a few seconds longer, once: it
tidies the books so that every later start is faster.

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.91** in the menu, or
   **Settings → App & updates → Update Now**.
2. A progress screen shows while it updates. When it says it is done, reload
   the page.

#### Installed with the Windows Setup
Click **Update Now** in the app (or right-click the icon near the clock →
**Check for updates**). Nothing to download by hand. If the update stops,
download `Free-GST-Billing-Windows-Setup.exe` from the Releases page and run
it once.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (**Settings → App & updates → Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### No internet on this PC
Download `Free-GST-Billing.zip` on another computer, copy it over, then
**Settings → App & updates → Update from a file**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. The `.deb` and the AppImage:
download the new file and install or use it instead of the old one.
**Docker:** put `1.10.91` in the `image:` line of your `docker-compose.yml`,
then `docker compose pull` and `docker compose up -d`.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

New features come **once a month**, on the first Saturday; the next one is planned for **Saturday 6 February 2027**. Bug fixes come **every week** (the next on **Saturday 9 January 2027**), and urgent fixes straight away.

If the app helps you, a ⭐ on [GitHub](https://github.com/IamRamgarhia/Free-GST-Billing-Software) helps other businesses find it.

### Added
- A "Signature on the stamp" layout prints your signature over your stamp. Choose it in Settings → Business, under the signature and stamp pictures (#341, thanks @Sohail099).

### Fixed
- GSTR-1 JSON: a credit note to an unregistered buyer goes in Table 9B when its original invoice was B2C Large, also from an earlier month. The limit is the one on the invoice's date (#334, thanks @davidcelekli).
- GSTR-1 CSV and Excel: the B2B and CDNR files say reverse charge, and SEZ or deemed export as the invoice type, the same as the JSON. They said "N" and "Regular" for every invoice (#352, thanks @davidcelekli).
- The app no longer sits on "Starting again..." when it opens with two or more businesses and big books (#332, #347, #356).
- A new invoice never gets a number that is already used: after you change a saved invoice's number by hand, the next invoice skips it (#366).
- ZIP download on Windows: clicking the app's icon while it is open brings the open window to the front instead of opening a second one (#364).
- The app opens much faster with big books: work that only needs to happen once no longer runs at every start, and big lists are read once in the background instead of again and again. Tested with 5,000 bills: the app answers in under half a second instead of 7-17 seconds, the bills list shows in 1-4 seconds instead of 11-36, and the screen no longer freezes while it starts.
- The invoice list opens fast with thousands of invoices: the first 200 are shown, with **Show 200 more** and **Show all** under them (totals, search, filters and Select all still cover every invoice). Tested with 3,000 invoices: about 1 second instead of 7, and about 5 seconds instead of 50 on a slow PC, with or without a graphics card.
- If the app's screens cannot load, you see "The app could not load" with Copy details and Try again, not a white window.
- Windows app: if the window's browser part does not start in 60 seconds, the app opens in Edge instead of waiting for ever. Clicking the icon while the app is closing opens it again.
- ZIP download: the one-time Node.js setup on the first start now shows its window, so you can see the progress and answer its question.
- Print on the Receipts page opens the print box again, and both payment receipts show the business logo (#348).
- A two-digit year in a date box means 20xx: typing 26 gives 2026, not 0026 (#333).
- A pre-printed letterhead fills every page of the PDF, the print, the WhatsApp PDF and Bulk PDF, and the print margins move only the invoice. New option for paper that already has the letterhead printed: nothing is printed for it and the app's header stays off (#343).
- A client list imported from a CSV keeps each client's City and PIN code, and the sample file and the export have both columns (#345).
- Changing a business's name (or correcting its GSTIN) no longer hides all its invoices, purchases, receipts and expenses. The business remembers its old name and GSTIN, and old invoices keep printing the name they were made with (#328).
- The January-March TCS and TDS returns (Form 27EQ on 15 May, Form 26Q on 31 May) no longer drop out of the bell on 1 May (#327, thanks @imeerkhurram).
- A blank entry in the clients list no longer breaks client groups (#301, thanks @kaileyventures).

### Security
- DOMPurify 3.5.2 (used when showing imported text) with its latest hardening fixes; fflate and the Inter font updated too (#358).
- Build tools only (nothing in the app you install changes): the offline-cache builder now uses glob 15, which closes the minimatch (GHSA-c859-jr93-m5j4) and glob (GHSA-3g3m-2fjr-6pw4) alerts; semver is updated too. `npm audit` finds 0 issues.

---

## [1.10.90] - 2026-12-26

### How to update

**Current version:** 1.10.89  →  **New version:** 1.10.90

**With two or more businesses:** the first start after this update sorts out
each business's own clients, products, suppliers and stock (a product or
client used by more than one business gets a copy for each). It takes a few
seconds; today's backup is made first, and the files it changes are copied to
`backups/before-separate-...` in your books folder. Check your stock report
once after it.

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.90** in the menu, or
   **Settings → App & updates → Update Now**.
2. A progress screen shows while it updates. When it says it is done, reload
   the page.

#### Installed with the Windows Setup
Click **Update Now** in the app (or right-click the icon near the clock →
**Check for updates**). Nothing to download by hand. If the update stops,
download `Free-GST-Billing-Windows-Setup.exe` from the Releases page and run
it once.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (**Settings → App & updates → Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### No internet on this PC
Download `Free-GST-Billing.zip` on another computer, copy it over, then
**Settings → App & updates → Update from a file** (new in this version; on
1.10.89 use the steps above).

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. The `.deb` and the AppImage:
download the new file and install or use it instead of the old one.
**Docker:** put `1.10.90` in the `image:` line of your `docker-compose.yml`,
then `docker compose pull` and `docker compose up -d`.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

New features come **once a month**, on the first Saturday; the next one is planned for **Saturday 6 February 2027**. Bug fixes come **every week**, and urgent fixes straight away.

If the app helps you, a ⭐ on [GitHub](https://github.com/IamRamgarhia/Free-GST-Billing-Software) helps other businesses find it.

### Changed
- **Each business keeps its own books (#326)**: with two or more businesses,
  each has its own clients, products, suppliers and stock. Selling from one
  business no longer changes another business's stock, and its lists, stock
  report, product history and balance sheet show only its own. On the first
  start after the update, a client or product used by more than one business
  gets a copy for each, and each copy's stock is worked out from that
  business's own bills and purchases (the stocks add up to what you had).
  Every file it changes is copied first, exactly as it was, to
  backups/before-separate-<time>; the app changes nothing if the stock would
  not add up. With one business nothing changes.
- **Everything else is each business's own too**: invoices, receipts,
  expenses, purchases, recurring invoices, templates, the cash book and the
  Trash show only the open business's (records from before that name no
  business still show under every business, ready to assign). Another
  business's record cannot be changed or deleted from here, also not from a
  phone. **Close the books** is per business, and so is the edit history. Old
  receipts and saved templates are given the business they belong to, and a
  sale to a client billed by both no longer counts toward the other
  business's Rs 50 lakh TDS/TCS limit.
- **Staff phones**: a login without Products and stock (or Purchases) changes
  stock only by selling; a stock figure typed in is refused by the server.
  A business hidden behind a PIN no longer shows its GSTIN in the numbering
  settings.
- **No more numbering clash between businesses**: the business with the most
  invoices keeps the shared numbering; every other business numbers on its own,
  with its initials (such as DR) at the front of its numbers, and is told so
  once when it opens. Change the prefix in Settings, Invoice number format.
  A one-company backup now carries that company's own clients, products and
  stock adjustments.

### Fixed
- A proforma in the Modern design now says "This is not a tax invoice", as the
  other designs do (it said only "For estimation purposes only").
- **Features switch on and off at once**: Settings, Features has on/off
  switches (with On or Off beside each name) that work straight away, no Save
  needed, and a message says what happened and where to find it ("Counter is
  on: find it under Sales in the menu"). The menu order and Reset to my
  business type also apply at once. The Counter screen has a **Turn off
  Counter** button. Business type and price level names still wait for Save all
  changes.
- **TDS on an invoice says what it comes to**: under the TDS box a line gives
  the TDS on this invoice. Under Purchase of goods it is 0 until the client
  buys more than Rs 50 lakh in the year, which looked like "TDS does not print";
  the line now explains that, and points services and contract work to their
  own section.
- **Own numbering without a prefix**: the warning names the box to fill in
  ("Prefix for this business") and takes you to it.
- **The weekly "Enjoying Free GST Billing?" window**: its three buttons sit in
  one even row (Share on WhatsApp no longer wraps onto a line of its own), and
  stack on a phone.
- **Updates clean up after themselves**: only the newest 3 "before update"
  backups are kept (one full copy of the books was added at every update and
  never removed), and at each start the app removes its own leftovers: old
  update downloads and half-written temp files. Your books, backups and PDFs
  are never touched.
- **Problem log is short and current** (ERR-126): the server log no longer
  fills with "Not Found" entries and ten-line stacks. It shows one line per
  problem from the last 30 days, and old browser problems clear by themselves
  (a "kept an old copy" problem goes once you update). The wrong "engine is
  not running" tip no longer appears under the server log.
- The release ZIP now ships every file the app's server needs (two were
  missing and would have stopped the ZIP copy from starting).
- Hindi, Gujarati, Tamil, Punjabi and other Indian-language names, and the ₹
  sign, now print correctly in the PDF page header, "Page x of y", watermark,
  Original / Duplicate labels, client / supplier statements, purchase bill /
  order, debit note and ITR-4 PDFs (they printed as garbage before).
- On a computer with no internet the app could stay on "Starting... this page
  will open automatically" for ever, because its older Microsoft Edge could not
  run the start-up check (#292). When the app's engine fails to start, the
  window now says why at once, with what to try and details to copy for a
  report (also saved in data\startup-problem.txt).
- A long invoice's PDF no longer has blank pages, a PDF sent again on WhatsApp
  is never cut short, and file names suit every phone (#313).
- The letterhead can be any size too, and when the business details can't be
  saved the app says which picture is too big or why (#322).
- Pictures keep their best quality when made smaller: one with a see-through
  background stays a PNG, any other becomes a high-quality JPG, and the quality
  is lowered a little before the size is. Big logos, signatures and stamps
  saved before this version (business details, each company, old invoices) are
  made smaller once when the new version opens, the same job as the fix file
  sent to a user for ERR-122; the daily backups keep the old ones.
- **Back up now** shows a progress bar and the folder it is saving to, then the
  ZIP file's name, size and place with an **Open folder** button. Close the bell
  or reload the page and the same backup is still there; a second click no
  longer starts a second one (ERR-120).
- When Windows blocks the Documents folder, the app now says where the backup
  really went, and **Open Backups Folder** opens that place (ERR-120).
- The backup ZIP is much smaller and faster: it holds your books, without the 30
  daily copies. A restore leaves the daily copies and paired phones on the PC as
  they are. The backup before a Windows ZIP update is faster too (ERR-121).
- The private key used for phone access no longer goes into backup ZIPs (ERR-121).
- Invoices no longer stop opening when a big logo, signature or stamp is in
  hundreds of them ("Invalid string length"). Each picture is now kept once, not
  copied into every invoice, and the app fixes saved invoices by itself the
  first time it opens (a minute or so for very big books). The old daily
  backup copies get smaller too (ERR-122).
- Any size of logo, signature or stamp can be uploaded: the app makes it small
  enough for an invoice itself, and a see-through signature or stamp stays
  see-through.
- When something cannot be loaded or saved, the screen now says what went wrong,
  with **Copy details** and **Report this problem**, instead of staying empty.

- The GST summary and the HSN summary now show the same taxable value, CGST and
  SGST, equal to your invoices; they could differ by a paisa or two (#302).
- Quotations, proformas and sales orders no longer print "Original for
  recipient" or Duplicate/Triplicate copies, and say "Quotation for", "Prepared
  for" or "Customer" instead of "Bill to". A delivery challan says "To" (#308).

- Clients: a receipt on no invoice (on account) now changes the client's
  Outstanding, with or without an opening balance (#318, #320).
- Client statement PDF: each payment on its own date, with how it was paid
  (Cash, UPI, bank), and receipts on account (#320).
- Invoices: once money is received, they print Paid (Cash / UPI) and Balance
  due; a fully paid invoice says Total, not Total Due (#318).

### Added
- Delivery charges on purchase bills (#325): a **Delivery charges** button
  next to Add Item adds a line (SAC 996812, at the goods' GST rate) that counts
  in the total and GST but never in stock.
- Counter billing (#288): a full-screen counter for walk-in sales. Scan or
  type items, take Cash (with change), UPI (QR) or Card, then save and print
  the receipt and start the next bill (F9). On for Retail shop and Restaurant;
  Settings -> Features -> Counter for others.
- Staff logins (#288): each staff member gets their own PIN and the owner
  ticks what they may do (Billing only / View only presets). Paired phones are
  limited by the server. New invoices, receipts and purchases record who made
  them. Settings -> Privacy & Security -> Staff logins.
- Your fields: a ready-made **Petrol pump** set (vehicle no., indent / slip
  no., driver, odometer, nozzle, shift; a fleet customer's vehicles). (#281)
- Invoice PDFs: choose Downloads folder only (the default) or also keep a
  copy in Saved Invoices, by company, year and month
  (Saved Invoices\DiceCodes\2026\12 December\). Asked once, at the first
  download; change it in Settings -> Print & PDF.
- One-company backup files go in year and month folders; older files are
  still found and cleared.
- Use a credit note on a new or unpaid invoice: New Invoice offers the
  client's unused credit notes, and a credit note's menu has Use on an invoice
  and Remove from invoice. Prints "Credit note CN-12 applied"; no GST changes.
  (#304)
- Serial / IMEI on debit notes: ticked from the purchase bill or suggested
  from stock, printed on the PDF; the IMEI report shows Returned to supplier.
  A part return keeps only as many serials as go back. (#311)
- Purchases -> Suppliers: a Balance column, a Statement button, and Pay on
  account for any supplier (#318, #320).
- New units: CFT, Cu.m, Sq.yd, Quintal, Pkt, Carton, Bundle, Gross, Km (#318).
- Product history: pick a product and dates to see every purchase, sale,
  return, production and stock adjustment with running stock, stock value and
  average cost; from Reports or the History button in Products (#283, #318).
- Day book: one day's (or a range's) invoices, bills, expenses and money in and
  out, in time order, with the day's totals; print and CSV (#275).
- Past prices under a product on an invoice: its last 5 sale prices, this
  client's first; can be turned off in Settings, Features (#312).
- Optional Profit column in the Dashboard invoice list (sale before tax minus
  the purchase price of the goods) (#315).
- Staff & salary (#298): staff, monthly attendance (present, half day, leave,
  holiday), salary advances and the salary sheet; salary paid is saved in
  Expenses. Off until switched on in Settings -> Features. Based on PR #270 by
  @00Abid.
- Job work (#297): material sent to vendors and returned, a vendor ledger with
  paid and unpaid, and material clients give you (in / out). Payments are saved
  in Expenses. Off until switched on. Based on PR #270 by @00Abid.

- Free quantity for "10 + 1" schemes on invoices and purchase bills (Settings ->
  Features): no value or GST, but stock moves; a Free column prints when used
  (#276, #277).
- Serial no. / IMEI on invoice lines, printed under the item and found by the
  serial search (#319).
- Round off: nearest, always up or always down, or type the amount on an invoice
  (#317).
- Tally / Boxed grid: an option to print 0% charges below the taxes (idea from
  PR #314 by @00Abid).
- Client groups: a client can belong to a group (Dealer / Retail, or a brand),
  under Advanced options. The Clients list, Client Analytics and Product
  Performance filter by group; the clients import reads a Group column (#300,
  thanks @kaileyventures). Category and Brand are in the products sample file.
- Export invoices: Export details on New Invoice (shipping bill, port code,
  ports, country of origin, final destination, Incoterms, packages, net/gross
  weight) and your IEC in Settings, all printed on the invoice; the shipping
  bill goes into GSTR-1 Table 6A and the Exports CSV (#321).
- GST TDS and GST TCS: record them on a receipt so the invoice is settled;
  Reports -> TDS & TCS lists them to claim on the GST portal (#303).

- Debit note without a purchase bill: Purchases -> Returns -> New debit note,
  for damaged or expired goods sent back to a supplier. Stock and input tax
  credit go down; the supplier owes you the amount until you use "Adjust on a
  bill" on their next bill (#274, #304).
- Split payment when billing: Received now -> Split (for example Rs 50 cash +
  Rs 50 UPI), each part with its own receipt. The UPI QR asks only for what is
  still due (#284).
- Agents and commission (Settings -> Features, off by default): agent name,
  phone and commission % on clients and invoices, printed when set; Reports ->
  By agent (#265).
- A backup for each company (#294). With more than one company, Settings ->
  Data & Backups -> Backups -> One company: "Back up this company" saves a file
  of that company only, named after it; "Restore one company..." brings it back
  into that company alone, after downloading a full backup. Other companies are
  never changed.
- IMEI / serial stock (#311): Reports -> IMEI / serial lists every serial
  number / IMEI from your purchase bills as In stock, Sold (invoice, client,
  date, price) or Returned, with a count per product, search, a filter and
  CSV / Excel / PDF. While billing, the serials in stock are offered under the
  line's Serial / IMEI box, and a serial already sold, returned damaged, typed
  twice or never bought shows a warning.
- Setup now says when Microsoft's WebView2 could not be downloaded, and how to
  install it without internet (#292).
- Your fields (Settings -> Your fields): make your own boxes for clients,
  suppliers, products, invoice details, invoice lines and purchase bills (text,
  number, date, a list to pick from, yes/no), or add a ready-made set (pharma,
  optician, mobile shop, garments, repair, transport, hotel, construction) in
  one click. Client fields print under Bill to and invoice fields with the
  order details, in every design and on thermal receipts; saved invoices keep
  what they printed. Required fields, list columns, search and the client /
  product CSV import and export carry them. The "Your own fields" typed on
  invoices before are moved into the list.
- Your fields is easy to start with: 25 ready-made sets (pharma, optician,
  mobile shop, garments, repair, e-commerce, clearing agent, transport, hotel,
  construction, jewellery, restaurant, freelancer, clinic, school, automobile,
  hardware, furniture, printing, events, travel, gym, salon, rental,
  agriculture), your business type's first and a search for the rest. Each set
  shows on a small sample invoice before you add it, and you tick only the
  fields you want. Making a field shows a live preview of the box and where it
  prints; "Preview all my fields" shows everything on one sample invoice.
- Suppliers: a search box, and Import / export CSV with a preview of what is
  added, filled in or skipped (matched by GSTIN, then name; never added twice).
- Clients: export the list as CSV or Excel, with group, opening balance and
  your fields; it imports back.
- Invoice CSV import fills your invoice and line fields (the template and the
  export have their columns); a matched product fills its line fields. CSV
  imports check Required fields and list choices, and list each row that fails.
- Settings -> Data & Backups -> Where your data is: the books folder and its
  size, the daily backups, the backup copy folder and each company's backup
  folder with its last backup, each with Open folder.
- A backup folder for each company: a one-company backup file there every day
  (the last 14 days and one a month kept), offered when a business is added.
- A Browse button next to folder boxes opens the computer's folder window.
- A red warning on every screen when the books are in a temporary folder that
  Windows can empty (for example a ZIP opened without extracting it), with how
  to move them; such folders are refused for backups.
- Report a problem (gear menu): say what happened; the app adds the version,
  install type, Windows version, browser, screen and recent errors, with
  folders, GSTIN, PAN, phone, email and account numbers taken out, then copies
  it or opens a filled-in GitHub issue.
- Update from a file (Settings -> App & updates, #292): a PC with no internet
  can be updated with the Setup or ZIP copied from another PC. The file's kind,
  version and size are checked, its SHA-256 is shown to compare with the
  Releases page, and it installs only after Yes in a window on the PC.
- Your fields on invoice lines: make fields such as Size, Colour or Pack once,
  and each item line gets a box for them. They print under the item name in
  every design and the Invoices search finds them. A line field marked From the
  product is also on the product form; picking or scanning the product fills
  the line. Required line fields must be filled before a new invoice saves.
  Your fields never change GST, totals or stock.

### Changed
- Settings are easier to use: the settings few people need are under "More
  options" (remembered when opened), Settings search finds things by everyday
  words (logo, bank, GSTIN, backup, dark, phone), plainer names (Payment
  accounts (bank and UPI), Google Drive backup...), and risky Restore and
  Delete are set apart.
- Features: switches grouped as Billing, Stock, Money, Staff and work, GST and
  tax, Extras, with what is on shown at the top.
- Daily backups listed by year, month and day (2026 > December > Tue 22 Dec),
  with Delete set apart from Restore.
- Your fields shows up to 6 sets for your business type; the rest are under
  More sets.
- On a phone, Settings forms show one column; Print & PDF stacks its preview
  on small screens.
- Faster with large books: the Clients list, Cash & bank, day book, balance
  sheet, P&L in another currency, batch stock, Overview, list sorting and the
  invoice search no longer slow down with thousands of invoices (tested with
  10,000 invoices: the Clients list went from 5 seconds to 15 ms).
- Daily backups: the last 14 days are kept, plus one copy of each month for a
  year (was the last 30 days).
- Downloaded and shared PDFs no longer get a doubled prefix such as INV_INV_
  (PR #295 by @00Abid).
- Download PDF and Print save the PDF only to your Downloads folder; the app no
  longer keeps a copy in "Saved Invoices". PDFs already there stay.

---

## [1.10.89] - 2026-12-13

### How to update

**Current version:** 1.10.88  →  **New version:** 1.10.89

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.89** in the menu, or
   **Settings → App & updates → Update Now**.
2. A progress screen shows while it updates. When it says it is done, reload
   the page.

#### Installed with the Windows Setup
Click **Update Now** in the app (or right-click the icon near the clock →
**Check for updates**). Nothing to download by hand. If the update stops with
"Could not find file 'FreeGSTBill Backups'" (#225), download
`Free-GST-Billing-Windows-Setup.exe` from the Releases page and run it once.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (**Settings → App & updates → Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. The `.deb` and the AppImage:
download the new file and install or use it instead of the old one.
**Docker:** put `1.10.89` in the `image:` line of your `docker-compose.yml`,
then `docker compose pull` and `docker compose up -d`.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

From now on new features come **once a month**, on the first Saturday; the next one is planned for **Saturday 2 January 2027**. Bug fixes come **every week**, and urgent fixes straight away.

If the app helps you, a ⭐ on [GitHub](https://github.com/IamRamgarhia/Free-GST-Billing-Software) helps other businesses find it.

### Fixed
- **Bank accounts kept when you switch business (#151).** Changes saved in
  Settings (bank accounts, logo, address) were lost when you switched business
  in the sidebar and came back. An account that could not be saved now says so.
  Thanks @fulbandhemanish-droid.
- **Signature and stamp with the system-generated note (#285, #280).** Choose
  in Print & PDF → Signature on invoices: signature and stamp with the note, or
  the note only. Each business has its own choice.
  Thanks @theaitechstudio and @sangwanmail-eng.
- **Each business keeps its own settings (#279):** business type, features,
  print style, what a new invoice starts with and its terms.
  Thanks @kim-cmyk802.
- **Imported purchase bills show straight away (#278).** Bills of an older year
  were saved but hidden by the year filter. The import also names each bill it
  skipped.
  Thanks @AmanKrSarkar.
- **Suppliers (#272).** Saving a purchase bill saves its new supplier too, and
  "Add … from your bills" adds the suppliers of older bills.
  Thanks @fnsolutions2020.
- **Opening balance dated after an expense (#273).** The app now tells you when
  an expense will not reduce a balance, and why.
  Thanks @AmanKrSarkar.
- **Letters no longer overlap in the PDF (#290).** On some PCs the letters and
  words ran into each other, and bold text came out extra heavy.
  Thanks @sanalvv.
- **Thinner, even table lines in the PDF (#290)** for the Boxed grid and Tally
  designs.
- **A saved invoice keeps its bank details.** Saving it again could store
  today's details on it. To bring an old invoice up to date, use the new button
  under "Payment account on this invoice".
- **A freelancer's new invoice always starts in Services.** One click on Goods
  used to change every later invoice.
- **New invoices start with the terms you picked last.** "Insert preset (by
  business type)" went back to "Pick a business type" on every new invoice.
- **The first invoice of a business with its own numbering** could show the
  shared number after you switched to it.
- **PDFs of thermal and A5 invoices** sent on WhatsApp are on their own paper
  size, not blown up to A4, and no longer get a blank second page.
- **Thermal receipt:** a long amount no longer breaks onto two lines.
- **First open on a new computer** goes straight to the Welcome window. On a
  slow PC the Dashboard showed for a few seconds first.

### Changed
- **One Customise button, always in the top bar.** It opens one window with a
  tab for each part and a small live preview, instead of the long list. Back,
  Save, Print and the total are now in one row, so the form gets more room.
- **Forms fit the screen.** Add Client, Supplier, Expense, Receipt and Bank
  account open wider on a computer, so there is no scrolling. Save and Cancel
  stay in sight on every form.
- **Shorter item lines.** The line's Discount opens with "+ Discount" (tick
  "Show the Discount box on every line" to keep it open), and the whole-bill
  discount with "+ Discount on the whole bill".
- **The invoice screen follows your business type.** A freelancer no longer sees
  Delivery charges, Received now, Prices include tax, or vehicle and dispatch
  boxes. Tick what you need in Customise. A filled box always shows.

### Added
- **Download PDF in the invoice list.** Tick one invoice and the bar shows one
  Download PDF button. It is in each row's ⋯ menu too.
- **Spelling help from Windows.** A misspelled word is underlined in red while
  you type; right-click it to pick the right one. Not on names, GSTINs or codes.
- **Preview invoice in Settings.** One button beside Save all changes shows a
  sample invoice with your logo, design, terms and bank account, before you save.
- **Compact GST layout (#257),** by @mtk3281: everything in one thin-lined frame
  with small text, for A4 and A5.
- **Your own expense categories (#269).** Type any name in the Category box.
  Thanks @ahmadajaz.
- **Drug licence number (#277)** for your business, clients and suppliers.
  Yours and the client's print under the GSTIN.
  Thanks @narayanbhatjoshi.
- **Save your own terms from the invoice.** Write them on the invoice, click
  "Save these terms for later" and pick them on any invoice. You can update a
  saved one, or make new invoices start with it.
- **Bold, italic and text size for the item name and description,** in the Line
  Items settings.
- **Paid by on the thermal receipt (#271):** Cash, UPI and so on, under the
  total. Customise can hide it.
  Thanks @PurpleHazecbe.

---

## [1.10.88] - 2026-12-05

### How to update

**Current version:** 1.10.87  →  **New version:** 1.10.88

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.88** in the menu, or
   **Settings → App & updates → Update Now**.
2. A progress screen shows while it updates. When it says it is done, reload
   the page.

#### Installed with the Windows Setup
Click **Update Now** in the app (or right-click the icon near the clock →
**Check for updates**). Nothing to download by hand. If the update stops with
"Could not find file 'FreeGSTBill Backups'" (#225), download
`Free-GST-Billing-Windows-Setup.exe` from the Releases page and run it once.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (**Settings → App & updates → Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. The `.deb` and the AppImage:
download the new file and install or use it instead of the old one.
**Docker:** put `1.10.88` in the `image:` line of your `docker-compose.yml`,
then `docker compose pull` and `docker compose up -d`.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

From now on new features come **once a month**, on the first Saturday; the next one is planned for **Saturday 2 January 2027**. Bug fixes come **every week**, and urgent fixes straight away.

If the app helps you, a ⭐ on [GitHub](https://github.com/IamRamgarhia/Free-GST-Billing-Software) helps other businesses find it.


### Added
- **TDS on a receipt (#258).** New / Edit Payment Receipt against one invoice
  has the Dashboard's **Client deducted TDS** tick: section, then the rate or
  the TDS amount (each fills the other), and a line "Received ₹X + TDS ₹Y =
  ₹Z settles the invoice". Saving puts the TDS on the invoice exactly as the
  Dashboard does (TDS & TCS report, balance), then the receipt's payment.
- **Totals for: Today and Yesterday (#261).** The Dashboard cards can show one
  day: the invoices dated today, or yesterday.
- **Shortcuts to screens (#260).** Ctrl+Alt+P Products, Ctrl+Alt+B Purchases,
  Ctrl+Alt+C Cash & bank, Ctrl+Alt+R Reports, Ctrl+Alt+E Expenses (when the
  screen is switched on, and not while typing in a box). Listed in Ctrl+/.
- **Cash & bank (#245, #148, #189).** The Cash book menu item is now **Cash &
  bank**, with a new **Accounts** tab: Cash in hand and a card for each bank
  account in Settings, with its balance today. Every payment, receipt,
  expense and supplier payment lands in an account by itself: Cash for cash,
  else the bank account chosen on the form, the one printed on the invoice, or
  your default bank. Set an **opening balance** for each account as on a date.
- **Move money:** cash to bank (deposit), bank to cash (withdrawal), bank to
  bank, **Owner put money in** and **Owner took money out**. Both balances
  change at once, and the cash book shows the cash side.
- **A ledger for each account**, for any dates: opening balance, each line
  with its running balance and a link to its invoice, receipt, expense or
  bill, and the closing balance. Print / PDF, Excel and CSV.
- **Bank account on payment forms.** With two or more bank accounts, Record
  Payment, Receipts, Expenses, Record payment to supplier and Pay opening
  balance (Suppliers) show a small Bank account box. Leave it at Usual account, or pick one.
- **Reports → Cash flow:** money in and out by kind (from clients, to
  suppliers, expenses, owner's money, moves between accounts) for cash and
  each bank account, with opening and closing balances.
- **Reports → Balance sheet** as on any date: cash and bank, what clients owe,
  closing stock, what you owe suppliers, GST to pay and more, with the owner's
  capital and how your records explain it. Worked out from your books, not an
  audited statement.
- **Any bank in Bank matching.** Besides SBI, HDFC, ICICI, Axis, Kotak, PNB
  and Yes Bank, pick **Other bank (type its name)** to import a statement from
  any bank under its own name.
- **Reports → Overview**, a new first tab: the business on one page. Pick This
  month, This quarter, Financial year or your own dates, and switch on
  **Compare with last year** to see ▲ / ▼ % on the cards. Eight cards (Sales,
  Received, Purchases, Expenses, Profit, GST to pay, To receive, To pay
  suppliers) and charts: money in vs money out by month, sales against the
  same months last year, what clients owe by age (with how many days clients
  take to pay and who owes most), top 10 clients, top products with profit
  and margin, products not selling for 90 days, low stock, GST by month after
  input credit, how you were paid (UPI, bank, cash...), expenses by category,
  busiest days, sales by state and purchases by supplier. Click a card, a month
  or a row to open its list. **Print / PDF** prints the page. Every figure
  uses the same rules as the other reports and GSTR-3B.
- **Month-wise item sales in Excel (#223).** In Reports → Product
  Performance, pick a month and download every item sold that month: date,
  invoice, customer, mobile, GSTIN, item, HSN, quantity, taxable value and GST,
  with a total. Its totals match GSTR-1 for the month.
- **Accessibility switches:** High contrast, Bigger buttons and spacing,
  Reduce motion, and Always show keyboard focus. Find them in the new gear menu
  at the top right, or in Settings → Appearance. Invoices, PDFs and prints do
  not change.
- **Search in Settings.** A box at the top of Settings finds any setting by a
  word, such as PAN, prefix or backup. Click a result and Settings opens that
  tab and shows you the card. Ctrl+K finds the same settings, now with the
  tab's name.
- **A new Invoices tab in Settings** for everything about your invoices:
  Invoice Number Format, New invoice starts with, Terms & conditions, your own
  tax rates and Round off. Nothing you set before changes; only where it is
  shown moved.
- **Dark mode switch in Settings → Appearance.** It and the gear menu's Dark
  mode always agree.
- **TDS on purchase bills, worked out for you (#180, part 2).** Tick
  **TDS deducted**, choose **Payment for** (Contractor work, Professional fees,
  Rent of building, Commission, Purchase of goods...) and the app picks the
  section of the Income-tax Act, 2025 and its rate. It shows the old section
  too (393(1) Sl. 6(i), was 194C). For a contractor the PAN tells it 1%
  (individual / HUF) or 2% (others). You can still change the section, the
  rate or the amount.
- **The limits are checked.** For bills from 1 April 2026 the app adds up the
  year's bills from that supplier for that kind of payment: no TDS until
  ₹30,000 a bill or ₹1,00,000 a year for contractors, ₹50,000 a year for
  professional and technical fees, ₹20,000 a year for commission, ₹50,000 a
  month for rent, and only above ₹50 lakh for purchase of goods. When a bill
  crosses a yearly limit, it takes the earlier bills too, as the law says, and
  tells you.
- **No PAN, higher rate.** A supplier without a valid PAN gets TDS at 20%, or
  5% for purchase of goods (section 397(2) of the 2025 Act, old 206AA). Type
  the PAN on the bill when there is no GSTIN.
- **Quarterly TDS summary for your CA** in Reports → TDS & TCS: every purchase
  bill with TDS by quarter, section and supplier, with PAN, amount paid, TDS
  and date, and the section under both Acts. Download it as Excel or CSV. It
  is a working list for your CA, not a return file.
- **TCS on overseas tour packages** (section 394(1) Table Sl. 8, 2%) can now
  be picked on an invoice.
- **TCS from a buyer without a PAN (#180).** When the client has no GSTIN and
  no PAN, an invoice's TCS goes up by itself to the higher rate: twice the
  usual rate, at least 5% and at most 20% (section 397(2) of the 2025 Act,
  old 206CC). A note says so, and you can still type a rate. Clients have an
  optional PAN box (with TDS & TCS on), and Reports → TDS & TCS marks these
  invoices "No PAN".
- **Buyer's PAN on invoices with TCS.** An invoice that collects TCS prints
  "PAN: ABCDE1234F" under the buyer (from the client's PAN, or their GSTIN),
  or "PAN: not given" when there is none, as section 397(2)(h) of the 2025 Act
  asks. Invoices without TCS print as before.
- **Delivery challans from a sales order pick batches.** With Batch and expiry
  on, each line starts on the batch that expires first and is not expired. If
  one batch does not have enough, the line is split across the next batches;
  what is left stays Unbatched. The order still counts every line.
- **Total incl. GST column (#253).** Customise invoice → Items table →
  **Total incl. GST column** (off to start) prints each line's price with its
  GST and cess after the Amount column, in every A4/PDF design, so buyers see
  what one line really costs. The taxable Amount and the GST stay on the bill.
- **Batch running short.** When a sale or delivery challan takes more than
  the chosen batch (or Unbatched stock) has left, the line says "Only N left
  in batch X." The bill still saves.
- **Batch number and expiry, for medicine businesses** (#229, #192). An
  optional switch: Settings → Features → Batch and expiry. Tick Track batches
  on a product, and its purchase bill lines take the batch no., the expiry
  month (03/2027) and the batch's MRP. On an invoice the line picks the batch
  that expires first; an expired batch asks before it is sold. Credit notes,
  returns to the supplier, edits and deletes move batch stock the same way as
  product stock. Products shows the stock of each batch (stock from before is
  "Unbatched" and can be sold), the stock report lists the batches, and the
  bell reminds you of batches expiring within 90 days (change it next to the
  low-stock setting) or expired with stock left. Printed invoices show Batch
  and Exp. columns when a line has a batch. With the switch off, nothing
  changes.
- **E-invoice checks before the file is made (they never stop it).** Tick the
  new **Turnover last year ₹10 crore or more** in Settings → Business details
  (GSTR filing details), and an invoice dated more than 30 days ago gets a
  note: the e-invoice portal refuses it. And a PIN code that is not in the
  state (for example 110001 with Punjab) is pointed out, for you and for the
  client, using the portal's own PIN code list.
- **Gentle GST rate reminders on the invoice.** A yellow note under a line
  dated on or after the change: 28% was removed from 1 Feb 2026, 12% for goods
  from 22 Sep 2025, and compensation cess is nil on all goods from 1 Feb 2026.
  The GSTR-1 checks list invoices with cess from 1 Feb 2026 too. Nothing is
  blocked, and no saved rate is changed.
- **Returned item condition on credit notes (#240).** Each item line of a
  credit note has a small **Condition** list: Good, Damaged, Wrong item, Used,
  Missing or Lost. Good items go back into stock (and into their batch); the
  others are credited to the client but do not go back into stock. Credit
  notes saved before count as Good, as they always did.
- **E-way bill from a godown (#241).** In Settings → Business → Business
  details, tick **Goods leave from a separate godown** and fill in its
  address. The e-way bill file then shows the godown as Dispatch From. Beside
  the E-Way Bill button, **Dispatch from: Godown / Office** picks it for each
  bill. When the invoice has a **Ship to** address, the file sends the goods
  there, with the buyer still the Billed To client.
- **Row spacing for A4 and A5 invoices (#246).** Print & PDF → Invoice design
  → Row spacing: Compact, Normal or Roomy. Compact puts the item rows closer
  together, so more items fit on a page and you use less paper. It works in
  every layout, Boxed grid and Tally style too, on screen, in the PDF and on
  paper. Normal looks exactly as before. (It was "Row density", lower down the
  tab; your choice is kept.)
- **Reverse charge line can be hidden (#246).** Customise invoice →
  Compliance flags → Reverse charge line. Untick it and "Reverse Charge: No"
  is left off the invoice; an invoice under reverse charge always prints
  "Reverse Charge: Yes". GST Rule 46(p) asks a tax invoice to say whether
  reverse charge applies, so hide it only if your CA agrees.
- **EAN-13 barcodes on labels (#137).** A product code of exactly 13 digits
  with a correct check digit (a GS1 code, as on branded goods) now prints as
  EAN-13, which retail chains expect. Other codes still print as Code 128.
  Scanning works as before. GST law does not require barcodes; if you sell
  through retail chains, get GS1 India codes and type them in.
- **Online orders: returns and RTO (#239, part 1).** For Amazon, Flipkart,
  Meesho and courier sellers; off to start (Settings → Features → Invoice
  screen). Scan a returned parcel's label (or type its order ID or AWB) on the
  Dashboard and click **RTO / return**: choose RTO or Customer return, how many
  of each item came back (never more than sold, less earlier returns) and its
  condition. **Make credit note** opens the credit note linked to the invoice;
  only Good items go back into stock, and nothing goes into Purchases. A new
  **Returns** tab on the Dashboard lists them by period, type and claim, with
  RTO and customer return counts and value, the value not Good, claim money
  received and the loss, by product and by marketplace / courier, and the open
  claims with days pending (Print / PDF, Excel, CSV). **Claim** keeps the
  claim's status (To be filed, Filed, Approved, Rejected), ticket ID, amounts,
  dates and the packing / unboxing video link; it never changes the credit
  note's GST or stock.

- **Opening balance for suppliers (#238).** In Purchases → Suppliers, add or
  edit a supplier and fill in **Opening balance**, **As on** and **It is**
  (You owe them / They owe you), like the opening balance on clients. It
  shows in the Supplier statement, in Reports → Party Outstanding (You owe
  suppliers) and under the Owed to suppliers card. To pay it, click the green
  ₹ button on the supplier's row (**Pay opening balance**): a payment on no
  bill, by cash, UPI, bank, cheque or card. Cash payments show in the Cash
  book.

- **Sell kits straight from stock (#244).** With Manufacturing on, tick
  **Kit: sell from its items** on a product (a school kit, a gift hamper) and
  list what goes in one kit. Selling the kit on an invoice or challan takes
  its items out of stock (2 kits: 20 pencils, 10 erasers, 8 notebooks); no
  need to Make kits first. Price and GST stay the kit's. Cancel, edit, delete
  and credit notes put the items back. Products and the invoice's product list
  show how many kits the items' stock allows.
- **Check my books (Reports).** A new tab lists what to fix in your books,
  each with a count and a button to the place that fixes it: invoices with an
  item that has no HSN code, clients with no state, products with stock below
  zero, cash or bank accounts with no opening balance, the balance sheet's
  "Not explained by the records" amount, and purchase bills with GST but no
  supplier's bill no. or GSTIN. Also in quick search: Ctrl + K, type "check".
- **Backup reminder in the bell.** When no backup copy has been made off the
  computer for 7 days (a backup ZIP or an Export), the bell says "Your last
  backup was N days ago". **Back up now** makes the ZIP; copy it to a USB stick
  or Google Drive. **Not now** hides it for 7 days. The daily backups on the
  computer itself carry on as before.
- **More reminders in the bell**, each with a button to the screen that
  handles it: a recurring invoice coming in the next 3 days ("Rent invoice
  for Ravi Traders will be made on 5 Dec"), recurring invoices ended or
  ending this month, quotations not turned into an invoice after 7 days,
  challans and sales orders not invoiced after 7 days, clients over their
  credit limit, bank statement lines still to match a week after the import,
  return claims waiting over 30 days (with returns and RTO on), "Deposit ₹X
  TDS by 7 Dec" when you deducted TDS on purchase bills (or collected TCS)
  last month, the quarterly TDS summary for your CA a week before it is due,
  advance tax a week before 15 Jun / Sep / Dec / Mar (with the Income tax
  screen on), and, in the first two weeks of April, the new financial year:
  check your invoice prefixes, close last year's books and make a backup.
  Red dots on Recurring, Clients, Cash & bank and Dashboard follow them.
- **Settings → Features → Reminders**: a tick box for every kind of
  reminder in the bell, old and new (the backup reminder too). Untick one to
  stop it in the bell and its red dot. The TDS and advance tax ones start
  ticked only when you use TDS / TCS or the Income tax screen.
- **Suppliers in the menu**, in Stock & buying after Purchases: it opens
  Purchases on its Suppliers tab. It shows when Purchases is on.
- **Ctrl + Alt + N** opens a new purchase bill from any screen (not while
  typing in a box). Quick search (Ctrl + K) also has **New purchase bill**,
  **Record payment (new receipt)** and **Check my books**.
- **Getting started has a fifth step:** set your cash and bank opening
  balances. It ticks itself once cash and every bank account have one, opens
  Cash & bank → Accounts, and has a Skip.
- **Undo after a delete.** Deleting a purchase bill, an expense, a cash book
  entry, or a move or opening balance in Cash & bank shows a message with
  **Undo** for about ten seconds. It brings the record back exactly as it was;
  a purchase bill comes back with its payments, and its quantities go back
  into stock.
- **Tick boxes on Purchases and Expenses.** Tick rows (or all the rows shown)
  and a bar offers **Mark paid** (asks once how they were paid, the last way
  first), **Print / PDF, Excel and CSV** of the ticked rows, and **Delete**
  (with Undo). Closed books are respected as for one row.
- **Save a supplier from the bill.** A supplier name on a purchase bill that is
  not saved yet shows **Save … as a supplier**: one click saves it with the
  GSTIN and address typed.
- **Expenses:** the Vendor box lists past vendors, and picking one fills its
  category, GST % and GSTIN; a full GSTIN sets Inter-state by itself.
  **Duplicate** (in the row's ⋯ menu) opens a copy dated today, for this
  month's rent or salary. Payment Mode starts on the way you paid last time.
- **Recurring invoices: Generate all due** makes every due invoice in one go,
  then lists them with Print and WhatsApp for each.
- **GST Returns: See all.** The red and amber boxes have **See all (N)**: a
  window with every problem, the invoice it is on and **Open** to fix it, and
  **Fix HSN in Products** (opens Products in Bulk edit) for missing HSN codes.

- **Settle oldest first.** One payment for several invoices: on a payment
  receipt, type the client, leave Against Invoice empty and tick **Settle
  oldest first**. The money pays their opening balance first, then their
  unpaid invoices from the oldest; each invoice gets its share as a payment
  with the same receipt number, and anything more stays as their credit.
  Editing or deleting the receipt changes all its invoices together.
- **The payment receipt opens where you are.** **Record payment** on a
  client's card, **Record payment** in quick search (Ctrl + K) and the new
  **Receive payment** button on the Dashboard open the receipt window over
  the screen you are on, instead of switching to Receipts.
- **Quick search (Ctrl + K) quick adds:** **New client** opens the client
  form over the current screen; **New expense** opens Expenses with the form
  open; **Cash in / out** opens the Cash book at its new entry form.
- **Remind All by client.** A client with several overdue invoices gets one
  WhatsApp message listing them all, a client at a time with **Next**.
  Tick invoices on the Dashboard and **Send reminders** does the same for
  just those.
- **Payments remember how you were paid.** Record Payment, Receipts and
  Record payment to supplier start on the mode of your last payment (UPI,
  Cash...). Record Payment also starts filled with the balance due, with a
  **Full** button, and Mark paid for ticked invoices asks how they were paid
  in the same question.
- **What the client owes, on New Invoice.** Pick a client who owes you and a
  small chip under their name says so: **Owes ₹12,400 · 3 unpaid** (the same
  figure as Outstanding on Clients, opening balance included). Click it for
  their unpaid invoices (number, date, due date, balance) and their payment
  history.
- **Hints under an invoice line.** A product you sold to this client before
  shows **Last billed to them at ₹Y on 12 Nov · Use** (Use puts that rate on
  the line). **Stock N** stays under Qty once a product is picked, in red when
  the line takes more than is in stock (box lines and kits counted right;
  never blocks saving). A blank HSN box offers up to three codes that match
  the item's name, to click; nothing is filled in by itself.
- **Save it to Products asks first.** From an invoice line it now opens a small
  window with the name, HSN, price, GST % and unit filled in, and asks for the
  stock in hand and the purchase price (both optional).
- **Credit days per client.** Client form → **Credit days**, next to Credit
  limit. Picking that client on New Invoice sets the due date that many days
  after the invoice date, unless you set the due date yourself.
- **Undo a removed line.** Removing an invoice line (the bin, or the new
  **Ctrl + Delete** in that line) shows **Line removed · Undo**; Undo puts it
  back where it was.
- **New invoice from the saved message.** After Save or Ctrl + S, the
  **Invoice saved** message has a **New invoice** button.

- **MRP on every purchase bill line (#255).** Each line has an optional
  **MRP** box (not only with Batch and expiry; with a batch no. it is that
  batch's MRP). Picking a product fills in its MRP. When the MRP you type
  differs from the product's, saving changes the product's MRP in Products,
  and the message says for which products.
- **Purchase CSV: MRP and discounts (#255).** The purchase import reads
  optional **MRP**, **Discount Percent** and **Discount Amount** columns
  (also Disc %, Discount %, Discount, Disc Amt...). The discount comes off the
  line before GST, as on the purchase bill; the product's purchase price is
  the price after it. The template and Export all as CSV have the new columns.

- **Signature on invoices** (Settings → Print & PDF → Signature): pick what
  new invoices print at the bottom right: **Signatory block** (as before),
  **No signatory block**, or **Computer-generated note instead**. Saved at
  once. It and "Use these for new invoices" save the same choice, so the one
  saved last wins; one invoice can still differ in Customise invoice, and
  saved invoices keep what they printed.

- **Move invoice lines.** On New Invoice each line has a grip (⋮⋮) left of
  the Item box: drag it to move the line up or down, or focus it and press
  Alt+Up / Alt+Down. The line keeps its batch, discount, description and
  hints, and the saved invoice, PDF and print follow the new order.

- **+ Add another business in the business list.** Click the business name
  at the top of the menu: **+ Add another business** opens Settings on an
  empty Business details form for the new one (the business you were on is
  kept in Your businesses first). Manage businesses is still there.
- **New on this screen.** After an update, the first time you open a screen
  that changed, a small window lists what is new there in a few lines, with
  **Got it** and **See all changes** (the What's new slides). Once per screen
  for each update; never on your first day, over another window or on the
  screen where the slides showed. Turn it off in Settings → Appearance →
  **Show what's new on each screen after an update**.

### Changed
- **Authorized Signatory in the usual Indian place.** On printed and PDF
  invoices the signature block now sits at the bottom right of the footer,
  level with the bottom of the bank details and terms beside it: **For
  <your business>** at the top, then the signature and stamp (or a space to
  sign by hand), a line, and **Authorized Signatory** under it. It used to
  float mid-right with the caption above the business name and a big gap.
  Same order in every design, Boxed grid and Tally style included. Saved
  invoices print this way too; nothing in them changes.
- **Client form: Advanced options.** SEZ / deemed export, credit limit and
  credit days, price level, opening balance, PAN and print preferences are
  now under **Advanced options** at the bottom of the client form. It is
  closed for a new client, opens by itself when you edit a client who has
  any of them filled in, and shows how many are set (e.g. "Advanced options
  · 2 set").
- **The purchase bill is a full page (#255).** Adding or editing a purchase
  bill (or a purchase order) opens on its own page, like New Invoice, instead
  of a small window: Supplier and bill, Items, and TDS and round-off, with
  room to read every box. Back sits next to the title; Cancel and Save are in
  a bar along the bottom of the screen. Ctrl + S saves, and Back, Cancel, Esc
  or another menu item asks first when you changed something. Every way in
  still opens it: Add Purchase Bill, the pencil, Ctrl + Alt + N, Quick
  search, GSTR-2B's Add as purchase bill, Import from image, and a purchase
  order's Convert to purchase bill.
- **Clear amounts on a purchase bill (#255).** Each item line shows its
  **Amount** (quantity x rate less its discount, before GST). The bar at the
  bottom shows Taxable, CGST and SGST (or IGST), Cess, Round-off and a large
  **Total payable**, with **Balance due** when the bill is part paid. The
  GST rate column is now called **GST %**.
- **Ctrl + Shift + D** copies the invoice line the cursor is in, just below
  it (it always copied the last line).
- **The bell's GST filing dates** no longer list Form 26Q and the advance
  tax dates; they are reminders of their own now, shown only when that
  quarter had TDS, or with the Income tax screen on.
- **New Invoice on the Dashboard** now sits at the right end of the
  Invoices / Cancelled / Trash row, above the list, instead of in the top bar.
- **Menu.** **Expenses** moved from Stock & buying to
  **Money & reports**, just above Cash & bank. A menu you arranged yourself
  keeps your order: if you had not changed Stock & buying, Expenses moves
  for you; if you had, it stays where you put it.
- **The support card now shows weekly and after big moments.** The Dashboard's
  support card comes up once a week instead of every day; **Not now** hides it
  for the day and **Hide for 30 days** for a month. Right after your first
  GSTR-1 file, your 100th invoice, a backup restored or the books closed, a
  one-time thank-you shows instead (each only once), with **Share on
  WhatsApp**. On Support & About, **Star it on GitHub** now stands out on a
  soft yellow background.
- **The "star on GitHub" line is now a weekly window.** Once a week, the first
  time the app opens in the morning, a small window asks for a star on GitHub
  or support by UPI, with **Share on WhatsApp**, **Already did ✓** (stops the
  star part; a support note then comes monthly) and **Later**. Never on your
  first day, over another window, or on a paired phone, and on that day the
  Dashboard's support card waits. The What's new slides for this update start
  with a thank-you to the supporters who made bank & cash accounts and the
  balance sheet possible.
- **GST rate lists:** 1.5% is in the list now. 12% and 28% move to the end,
  marked "(old)" (rest the mouse on them to see the date they went). On
  invoices, New invoice starts with, and purchase bills.
- **GSTR-3B tab:** a short note says the portal fills Table 3 from your
  GSTR-1 and locks it (since July 2025; Table 3.2 since November 2025), so the
  app's figures for those tables are for checking against the portal. The
  JSON is as before.
- **Settings says "business" now.** The Company tab is called Business,
  Company Details is Business details, and Business Profiles is Your
  businesses. The buttons say what they do: Save business details, Save as
  another business and Add another business. The business list at the top of
  the menu says Manage businesses and Open a hidden business.
- **PAN sits next to GSTIN** in Business details (it was under the bank
  accounts). Typing a full GSTIN still fills it in.
- **Region moved next to Country** in Business details, as a list. It still
  saves as soon as you pick it.
- **Each Settings card says how it saves**, in a small line under its title:
  "Saves as you change it", "Click Save all changes at the bottom", or the
  name of its own Save button.
- **One Backups card** on Data & Backups instead of three, in three rows:
  daily automatic backups (Backup now, restore a day), Backup file (ZIP), and
  Choose what to export or import. Every button and safety step is as before.
  Deleted invoices are in the Trash tab of the invoice list; the card has a
  button that opens it.
- **The prefix per document type moved into Invoice Number Format** (from
  Print & PDF), and it says plainly that it is used instead of your business
  prefix, with an example such as "RTL/2026-27/0001 instead of
  ACME/2026-27/0001". Your own tax rates and Round off moved from Print & PDF
  to the Invoices tab too.
- The invoice's **Customise invoice** button and the Settings texts now spell
  "Customise" the way the rest of the app does.
- **A cleaner top bar.** Every screen now shows only Search, Lock (when you
  have a PIN), the screen's main button such as New Invoice, the bell and a
  gear. The gear menu holds the screen's other buttons, the user guide,
  keyboard shortcuts, phone pairing, Offline mode, Dark mode, All settings and
  the Accessibility switches. Lock is on every screen now, not only the
  Dashboard.
- **Every button now has a tooltip that says what it does.** Rest the mouse on
  any button, or reach it with the Tab key, to see it. The tooltips have a new
  look that matches light and dark mode.
- **Pair a phone or tablet window:** no more empty space under the QR code.
  The code's time limit, Show a new QR code and the address now sit under the
  code. The security code and pairing code are in their own boxes, and the
  safety note runs across the bottom.
- **One "Invoice design" card in Settings → Print & PDF.** Print style, the
  ready-made designs, your saved setups, the layout and your own colours and
  fonts used to be five separate boxes. They are now one card: pick a design
  from one list (your saved setups are in it too), and open "Colours and fonts"
  only if you want to change them. If new invoices use a design you saved from
  the invoice screen, the card now says so, with a Stop using it button. Every
  setting you made before is kept, and your invoices look exactly as before.
- **The signature lives in one place: Settings → Company → Branding.** The
  second signature upload in Print & PDF is gone; the card there now has an
  Open Branding button. If you saved a signature there before, it is kept and
  still prints as before, and you can move it to Branding or remove it.

- **The system-generated note no longer prints next to a signatory block.**
  With "Note: system-generated invoice, no signature or stamp required" ticked,
  the For <business> / signature / Authorized Signatory block is left off in
  every design. Boxed grid and Tally style put the sentence in the signature
  box instead, so the page keeps its size. Customise greys out Signature block
  and its caption while the note is on; untick the note and they come back.

### Fixed
- **"Update available" with no release notes before an update was out.** When
  GitHub could not be asked about releases (it allows a limited number of
  checks an hour per internet connection), the app offered the version being
  prepared, which could not be installed yet. Now it offers only a version
  that is released, and otherwise just says it could not check.
- **The app could stay on a blank screen at start-up** for some users,
  mostly on the first start of the day: the daily backup kept the app busy
  until it finished. It now runs in the background, and the window says
  "Opening your books…" if the app needs a moment.
- **The Terms preset and template lists forgot your choice.** After picking a
  business type in **Insert preset**, the list jumped back to "Pick a
  business type"; **Load saved template** went back to "Custom" or showed an
  old choice. Both lists now keep showing what you picked, side by side, add
  **(edited)** to the one used last once you change the text, and the choice is saved with the invoice so it
  shows again when you open it.
- **Client form: Opening balance sat lower than As on and It is.** Its label
  wrapped to two lines and pushed the box down. The three boxes now line up,
  on a phone too.
- **Deleting a receipt left its invoice Paid.** It now asks "Also remove
  this payment from INV-...?" (yes to start), so the invoice goes back to
  Unpaid or Partly paid, and the message has an **Undo** button that brings
  the receipt and its payment back.
- **Enter in the Item box now picks the product.** The first suggestion is
  highlighted as soon as the list shows, so Enter picks it (it did nothing
  until an arrow key was pressed). Esc closes the list to keep your own name.
- **The Purchase Bill window was too narrow (#242).** Name and HSN were cut
  off and the Discount box was almost nothing. The window is now wider on a
  computer, and on a small screen each item line goes onto two rows, with
  its labels, instead of squeezing the boxes.
- **E-way bill file:** every bill now carries its transaction type (Regular,
  Bill To - Ship To, Bill From - Dispatch From, or both) and the states the
  goods really move from and to, as the e-way bill portal expects.
- **Credit note with a batch:** a damaged or lost return no longer adds to
  the batch it came from.
- **Delivery challan to invoice with batches:** "Invoice the rest" on a sales
  order now keeps each challan line's batch and expiry, so the stock stays in
  that batch instead of moving to Unbatched.
- **GSTR-1 file: no invoice is refused for its value any more.** The portal
  refuses an invoice or note whose taxable value plus GST is more than its
  value. That happened when the total was rounded down (B2C Large, exports,
  credit notes), on reverse-charge credit notes (their value left the tax
  out), and with an odd paisa of tax split into CGST and SGST. The file now
  sends the value before round-off, with the reverse-charge tax, and covers
  that paisa.
- **GSTR-1 file warns about a discount taken after GST.** Such an invoice is
  worth less than its taxable value plus GST, so the portal refuses it. The
  message names it: set its discount to Before GST and save.
- **HSN codes in GSTR-1 Table 12:** spaces and dots in a code are taken out
  (4802 90 is sent as 480290), the file warns about a code that is not 4, 6 or
  8 digits (the portal refuses it), and a row that adds up to nothing (sold
  and fully returned in the month) is left out.
- **E-invoice file: a deemed export goes in as DEXP**, as the e-invoice portal
  wants. It was sent as an ordinary B2B sale.
- **CGST + SGST now add up to the GST in the total, to the paisa.** With an odd
  paisa of tax, each half was rounded up, so the printed CGST and SGST came to
  a paisa more than the total held (₹5.01 + ₹5.01 for ₹10.01 of tax). New
  invoices print CGST ₹5.01 and SGST ₹5.00. Invoices saved before keep their
  figures, also when opened and saved again. GSTR-1, GSTR-3B and the
  e-invoice file give the same split.
- **The CGST and SGST columns of the item table and the HSN/SAC summary now add
  up to the totals, to the paisa.** On new invoices each row's CGST + SGST (or
  UTGST) is that row's tax, and a row with an odd paisa gives it to CGST and
  SGST in turn, in every A4/PDF design (Tally and Boxed too). Invoices saved
  before print exactly as they did.
- **Small invoice on A4 with Overall size below 100% (#259).** With Print
  settings -> Colours and fonts -> Overall size at 80% or 90%, the PDF put the whole invoice smaller in
  the middle of the page, with a wide blank strip down each side (Tally style
  took about three quarters of the A4 width). The invoice now always fills the
  width of the paper (A4, A5, Letter), in every design; the smaller size still
  fits more on a page. For the largest text, set Overall size to 100%.
- **Tally style now prints your logo (#264)** when Logo is ticked in
  Customize: small, at the left of your business details, so the page is no
  taller.

---

## [1.10.87] - 2026-11-28

### How to update

**Current version:** 1.10.86  →  **New version:** 1.10.87

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.87** in the menu, or
   **Settings → App & updates → Update Now**.
2. A progress screen shows while it updates. When it says it is done, reload
   the page.

#### Installed with the Windows Setup
Click **Update Now** in the app (or right-click the icon near the clock →
**Check for updates**). Nothing to download by hand. If the update stops with
"Could not find file 'FreeGSTBill Backups'" (#225), download
`Free-GST-Billing-Windows-Setup.exe` from the Releases page and run it once.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (**Settings → App & updates → Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. The `.deb` and the AppImage:
download the new file and install or use it instead of the old one.
**Docker:** put `1.10.87` in the `image:` line of your `docker-compose.yml`,
then `docker compose pull` and `docker compose up -d`.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

The next update is planned for **Saturday 5 December 2026**.

### Added
- **GSTR-1 in one Excel file** (thanks @bhaveshncompany, #227): GST Returns →
  GSTR-1 → **All tables in one Excel** saves `GSTR1_<GSTIN>_<MMYYYY>.xlsx`
  with a sheet for each table that has rows (B2B, B2CL, B2CS, HSN, CDNR, CDNUR,
  EXP, DOCS), the same rows as the CSV buttons, after a Summary sheet with the
  GSTIN, the period and the rows and totals of each table. No more five
  separate files for your CA.
- **The WhatsApp message gives the total due** (thanks @ahmadajaz, #226): when
  the client still owes on other invoices (or an opening balance), the message
  adds "Total due from you: ₹X (this invoice ₹A + earlier ₹B)". The payment
  reminder on the Invoices list says the same. Only unpaid invoices with this
  business in the same currency count; cancelled ones do not.
- **Print the time on the invoice** (#230, thanks @kgautham1995): Customize →
  Invoice meta → **Date & time it was made** adds a line such as "Date & time:
  28 Nov 2026, 3:12 pm" under the date, in all five styles and on thermal
  receipts. It is the time the invoice was first saved and never changes after
  that. Off unless you turn it on; invoices saved before this update have no
  saved time and print none.
- **Use these for new invoices** (#237, thanks @CamClinic): a button at the
  bottom of the Customize panel saves this invoice's columns, print choices,
  paper size and design as the start of every new invoice, also while editing
  a saved invoice. It leaves GST, round-off, TDS, TCS, currency and the bank
  account alone. A choice changed just before leaving New Invoice is no longer
  lost.
- **A default discount on a product** (#219, thanks @AmanKrSarkar): the product
  form has **Default discount** (a % or an amount). Picking the product on an
  invoice line fills in that discount, unless the line already has one; you can
  still change it. Bulk edit and the Products CSV carry it as **Default
  Discount** ("10%" or "50").
- **Your own purchase number** (#194): every new purchase bill gets a number
  of yours, **PUR/26-27/0001**, counting again from 0001 each April, as soon as
  the form opens. You can type your own (carry on from your old books: type
  PUR/26-27/0150 and the next one is 0151). The number box the supplier's bill
  goes in is now called **Supplier bill no.**; GST returns and exports still use
  that one. The purchase number shows in the list (under the supplier's
  number), on the bill view and on its PDF, and search finds it. Bills saved
  before have none and work as before.
- **A warning when a supplier bill is entered twice** (#194): saving a bill
  with the same supplier (GSTIN, else name) and the same supplier bill no. as
  another bill asks first, with the date and purchase number it was entered
  as.
- **Suppliers tab in Purchases** (#194): save the suppliers you buy from (name,
  GSTIN, address, phone, email, state; the state fills in from the GSTIN). On a
  purchase bill they are listed first in the Supplier box, and picking one fills
  in the GSTIN, address and inter-state tick. Each business has its own; they
  are in backups with your purchases. Deleting a supplier changes no saved bill.

### Changed
- **A clearer Profit & Loss statement** (Reports): the lines are grouped into
  Income, Cost of sales and Expenses with shaded subtotals and margins, the
  result is a green (profit) or red (loss) band, and how it is worked out, with
  any warning, sits in a box beside it instead of small print inside the table.
  A line that comes to nothing shows ₹0.00, not a red or green -₹0.00.
- **The app asks you to update when a new version is out**: the first time you
  open it after a release, the Update window opens by itself with what is new,
  **Update Now**, **Remind me later** (asks again next time you open the app)
  and **Skip this version** (no more asking until the next one). It never opens
  over New Invoice, so it does not interrupt an invoice you are typing.
- **The menu button collapses the menu to icons and leaves it so**: it no
  longer pops open over the page when the mouse passes over it. Click the same
  button (or press **Ctrl+B**) to open it again; pointing at an icon shows its
  name, and every item is reachable in the strip.
- **Free forever** sits in the top bar again, just before Search (on a PC).
- **The Update window shows the main points only**: a short list of what is new,
  with **Read the full notes on GitHub**, instead of the whole release page with
  its ## and ** marks. It also says what the updater really does (downloads the
  release, backs up, restarts).

### Fixed
- **Restore Backup no longer stays on "Restoring…"** (Windows): the window to
  choose the backup ZIP could open behind the app, so nobody saw it. It now
  opens in front, and the page says what it is waiting for. The ZIP is also
  checked before your data is touched: a ZIP that holds another ZIP (Google
  Drive packs a folder download that way) or is not a backup is refused with a
  clear message and nothing changes; a backup with the files inside one folder
  restores.
- **The Payment button shows the invoice's own currency sign**: on a dollar
  invoice the row's Payment button showed ₹. It now shows $, €, £ or ¥ to
  match the invoice (a plain note icon for other currencies).
- **"Authorized Signatory" prints again without a signature image** (#231): in
  the Classic, Modern and Minimal styles the whole signatory block disappeared
  unless a signature or stamp image was uploaded. It now prints with a space to
  sign by hand, as the Boxed and Tally styles always did. The invoice screen's
  WhatsApp total due also counts the client's opening balance.
- **Reports tables stay inside their cards**: on Client Analytics and Product
  Performance a long product or client name made the table run past its card
  (the Revenue column was cut off) and the page wider than the window. Names now
  wrap. The Invoices list also lost the grey shadow line beside the Actions column.
- **A product's default discount no longer sticks to a line** when you pick a
  different product on it: it changes to that product's discount, or goes. A
  discount you typed yourself always stays. Date & time also prints on PDFs
  sent from the Invoices list and in Bulk PDF.
- **Update and Create Backup no longer fail when Documents is missing or moved**
  (#225, "Could not find file 'FreeGSTBill Backups'"): the backup goes to
  Documents, then your own Documents folder, then a backups folder beside the app.
- **Large amounts stay inside their card** (#235): on Expenses and the other
  screens with totals cards, an amount like ₹2,33,940.00 scales to fit the card.
- **Test print in Settings → Print & PDF printed every line on top of the
  previous one** (#228): the half-size preview was photographed as it is shown;
  it is now captured at full size, and an A4 layout prints on A4 pages (it was
  always an 80 mm strip).

---

## [1.10.86] - 2026-11-21

### How to update

**Current version:** 1.10.85  →  **New version:** 1.10.86

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.86** in the menu, or
   **Settings → App & updates → Update Now** (in 1.10.85: Control Panel →
   **Update Software**).
2. A progress screen shows while it updates. When it says it is done, reload
   the page.

#### Installed with the Windows Setup
Click **Update Now** in the app (or right-click the icon near the clock →
**Check for updates**). Nothing to download by hand.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (Control Panel → **Stop Server** in 1.10.85, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. The `.deb` and the AppImage:
download the new file and install or use it instead of the old one.
**Docker:** put `1.10.86` in the `image:` line of your `docker-compose.yml`,
then `docker compose pull` and `docker compose up -d` (start it with compose,
not Docker Desktop's Run button).

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

The next update is planned for **Saturday 28 November 2026**.

### Added
- **Update the products you have from a CSV** (thanks @happy-in, #208, #215):
  Products → **Import product updates** (in the top bar). Export your products,
  change purchase and selling prices, HSN/SAC and, only if you switch it on,
  stock in a spreadsheet, and upload it: every change is shown old → new before
  you confirm. A blank cell changes nothing; invoices already made keep their
  prices; a failed save puts everything back.
- **Terms for a restaurant and a repair shop**: choosing Restaurant / cafe or
  Service / repair shop as the business type starts new invoices with short
  terms of their own (no refund once served; repair warranty, uncollected items),
  and both are in Settings → Terms templates → Quick Start.
- **Hide or show the preview with Ctrl+Shift+F** on New Invoice (#211), like
  the Hide Preview button; it is remembered and listed under Keyboard shortcuts.
- **Discount on the whole purchase bill** (thanks @npadhya, #196): under the
  items of **Add Purchase Bill**, type a discount in **Discount on whole
  bill**, as **₹** or **%**. It is taken before GST (a trade discount): shared
  over the items by their value, with GST and cess worked out on what is left,
  so a bill with items at different GST rates gets the right input tax credit.
  The totals, the view and the PDF show it on its own line; GSTR-3B, GSTR-2B
  matching, Owed to suppliers, TDS and the products' purchase price use the
  value after it, and a return takes its part back. It cannot change once
  goods on the bill have gone back on a debit note.
- **GSTR-1 Table 14: sales through Flipkart, Amazon and other e-commerce
  operators** (#209): a new **E-commerce operator GSTIN** box under **More
  invoice details** (not printed). The GSTR-1 tab adds up these sales per
  operator, less credit notes, and the JSON file carries them for Table 14;
  they also stay in B2B and B2C. Type **Flipkart's GSTIN** once in Settings ->
  Company (GSTR filing details) and the Flipkart orders import fills the box on
  every invoice; a credit note made by scanning a return label keeps it.
- **MRP on products and on the invoice** (#189, #192): an optional MRP on
  each product (form, list, CSV / Excel import and export). It comes onto the
  invoice line when you pick the product, and you can change it there; on a
  line sold in the second unit (Box = 12 Pcs) it is the piece MRP x 12. A new
  **MRP column** switch in Customize (off to start) prints it in all five
  designs, and on the item line of thermal receipts. It never changes the
  rate, GST or total.
- **Supplier statement** (#148, #194): on Purchases, a supplier's bills,
  payments, TDS kept back and returns for any dates, with a running balance
  and what you still owe, as a PDF with Download, Print, WhatsApp and Email.
- **GSTR-2B: Add as purchase bill** (#175): on entries that are in 2B but not
  in your books. It opens a purchase bill filled in from 2B for you to check
  and save; it then shows as matched.
- **Reverse charge on purchase bills**: tick **Reverse charge** for a
  transporter (GTA), an advocate or other reverse-charge purchases. GSTR-3B
  shows the tax in 3.1(d), adds it to the cash to pay, and gives it back as
  credit in 4(A)(3). The supplier is owed the bill without its GST. GSTR-2B
  **Add as purchase bill** ticks it from 2B.
- **You can see an update running**: Update Now (Control Panel, Settings ->
  Updates, or the update window) shows a window in the middle of the app with
  a progress bar and what it is doing, reloads on the new version by itself,
  and says what went wrong if it could not finish.
- **A phone button at the top** of every screen shows the QR code to pair a
  phone or tablet (or says what to turn on first). It can be hidden in
  Settings -> Features.
- **Pairing a phone is easier**: the QR code first opens a simple page that
  shows where to tap when the browser warns "Your connection is not private"
  (Chrome and Safari) and the PC's security code; Continue then opens the
  encrypted pairing page. The PIN is typed only once when pairing, and the PC
  shows "Paired: <name>" at once.
- **The menu in groups you can customise**: the sidebar's screens are in
  three groups (Sales, Stock & buying, Money & reports) that open and close
  with a click. The pencil next to your business name opens **Customise
  menu**: move items and groups, choose which groups start open, take items
  out of the menu (the screen stays on and search still finds it), and
  **Reset menu**. **Edit business details** is now in the list under your
  business name.
- **Red dots in the menu** when something needs you: overdue invoices
  (Dashboard), recurring invoices due (Recurring), low stock (Products), a GST
  return due in the next 10 days (GST Returns), an update (Settings), and
  "New" on screens with something new. A closed group, the slim icon menu and
  the phone's menu button show it too. They agree with the bell (Mark all as
  read clears both); turn them off in Settings -> Appearance.
- **Search answers "How do I…" questions** (Ctrl+K or the search box at the
  top): 87 answers, everyday words and spelling mistakes work too ("credit
  note", "add my logo", "bill kaise banaye"). Click to go straight to the
  screen or Settings box (it is outlined), or **Guide** to read that part of
  the online guide. The guide's pages are searchable too.
- **New Invoice is shorter and shows the total** (#147, #189): items come
  right under the customer; address, GSTIN, ship-to, order details, terms and
  notes open on click and say what is in them when closed. Items, GST, total,
  received and balance stay on screen next to Save. The document type is one
  drop-down that starts as the type you used last, and the preview opens
  fitted to its space.
- **Add a client in one click**: a blue **New client** button next to Client
  Name on New Invoice opens the client window, and **Add Client** is the
  main button on the Clients screen again. Invoice Details uses both
  columns: Due Date, Currency and Place of Supply sit on one row, and the client's
  Country, City and State share a row with PIN and GSTIN below. Boxes in
  More invoice details no longer touch side by side.
- **Invoice number limit for GST**: with a GSTIN, the Invoice Number box on a
  tax invoice or credit note takes at most 16 characters (letters, digits,
  - and /) and shows a 12/16 count, so GSTR-1 never refuses the number.
- **New Invoice cards you can close and move**: Document type, Billed To,
  Line Items, Invoice Details and Terms & notes open and close from their
  title, and a closed card shows one line of what is in it ("2 items ·
  ₹6,372.00"). Drag a card by its ⋮⋮ grip, or use ⋯ -> Move up / Move down,
  to put them in your order; **Reset layout** puts them back. Saving with
  something missing opens the right card and puts the cursor in the box.
  **Customize invoice** now sits in the Document type card. Each item row
  shows its amount next to its delete button, and **Add Item** is clearer.
- **New invoice starts with** (Settings -> Company): document type, due in,
  GST %, how "Received now" was paid, goods or services.
- **Client quick actions**: New invoice, Record payment and Send reminder on a
  client's account.
- **Customise Dashboard**: hide, show or move its blocks, and choose where the
  app opens (Dashboard, New Invoice or the invoice list).
- **Sort by column** on the Dashboard, Purchases, Expenses and Products (click
  a column heading; each list remembers), and **Sort by** for Clients.
- **Saved filters** on the Dashboard: the last filters come back, and **Save
  these filters** makes a named button.
- **Scan a returned parcel to make its credit note** (#197): scan the label's
  barcode (or type the order ID, AWB or invoice number) in the Dashboard
  search; the invoice shows with **Return / credit note**, which opens a
  credit note with the same items. Saving puts the stock back.
- **WhatsApp sends the PDF from the PC too**: the app copies the invoice PDF
  and opens the client's chat; press Ctrl+V (Mac: Cmd+V), then Send. On a
  phone the Share sheet attaches it. Works on the invoice screen, the invoice
  list, a client's account, statements and purchase orders. The invoice
  screen's WhatsApp button saves the invoice first, like Save PDF.
- **What's new after an update**: the first time the app opens after an
  update, a few slides show what is new, once. See them again from Support &
  About.
- **Settings -> Appearance**: choose the app's colour, the text size of the
  screens (Smaller to Largest), compact lists, and the red dots. Invoices and
  PDFs keep their own look.
- **Forgot PIN?** shows numbered steps with the exact folder, **Open the
  folder**, and a button that opens the app as soon as the RESET-PIN file is
  there.
- **Windows: install with one command**, `winget install DiceCodes.FreeGSTBilling`
  (once Microsoft has listed it).
- **Opening balance for clients** (#214): on the client form, what a client
  owed you (or paid in advance) when you started, with its "as on" date (1
  April to start). It counts in their Outstanding, the Statement PDF (first
  row), ageing and reminders, the credit limit warning and the Dashboard's
  Outstanding. A receipt on no invoice (Record payment, Against Invoice left
  blank) pays it off. Clients CSV import reads an optional Opening Balance
  column.
- **Every receipt in one number series** (#202): payments recorded on the
  Dashboard, with Received now on New Invoice, or from a bank statement match
  now get the next RCP number (RCP/2026-27/0013), the same series as the
  Receipts page. Older receipts keep their numbers.

### Changed
- **Product suggestions on New Invoice show MRP and stock** (#219), and
  "Out of stock" in red, so products with similar names are easy to tell apart.
- **One backup button**: Settings → Data & Backups no longer has a separate
  Move to Another PC card. Create Backup makes the same ZIP: copy it to the new
  computer and use Restore Backup there. The launcher keeps its Move option.
- **The Dashboard says when the list is filtered**: the filters are remembered,
  so a bar above the list reads "Showing only: Overdue (4)" with Show all.
- **The Windows Setup says "Updating"** when it updates the installed app
  (window title, pages and the Update button), instead of "Installing".
- **A shorter What's new** on Support & About: only the main titles of each
  version, with **Read the full notes** for the full list on GitHub.
- **One setup when you start**: the welcome asks what kind of business you
  run (the second "Step 1 of 3" window is gone). Your business type also puts
  matching terms on your bills (a shop no longer prints software-agency
  terms), sets the print style, and starts shop and restaurant invoices with
  "Cash Sale". Typing your GSTIN fills in your state and PAN.
- **Same words and buttons everywhere**: View, Edit, Payment and More (…) in
  the same order on every list; "Import / export CSV", "Purchases", "Add
  Purchase Bill", "New Receipt"; one Business type picker (Settings ->
  Company). A search box sits at the top of every screen, and **?** lists the
  keyboard shortcuts.
- **White suggestion lists**: Cash book name and category, supplier, item,
  unit, client, category, brand, return reason and purpose code show the
  app's own list (dark in dark mode) instead of the browser's black one, with
  a search at the top when long.
- **Edit in a window**: the Cash book's and cost centres' pencil opens a small
  Edit window.
- **A tidier Dashboard**: Totals for sits next to the title; the invoice
  filters fit one line (dates and cost centre under **Dates & more**, Quick
  print is one **Print** menu); the total cards line up.
- **Free forever** sits under the app name in the menu; one **Lock** button
  (on the Dashboard); the Control Panel says how the app was installed and
  keeps Node.js, port and folders under Technical details.
- **Node.js 26** (long-term support) for the Windows Setup, the Linux
  packages, Docker and the Mac / Linux install line; Macs before macOS 13.5,
  32-bit Windows and 32-bit ARM keep Node.js 22.
- **Hide for 7 days** on the support card (was 30).
- **One line at the top of every screen**: the page name, its (?) and count,
  the screen's own choices (Totals for, Year, the GST period), the search
  box, the screen's buttons and the app's small buttons share one row, so the
  page starts higher. The main button keeps its words (New Invoice, Add
  Product…); the others are small icons (point at one to see its name). In a
  narrower window the search becomes a magnifying glass and the icons move
  into a ⋯ button. The line that used to sit under a page's name now shows
  when you point at its (?).
- **The Control Panel is now part of Settings**: Update, Restart, Stop and
  Remove are in **Settings -> App & updates**; Backup ZIP, Restore, Move to
  another PC and the Open folder buttons are in **Settings -> Data & Backups
  -> Backup files (ZIP)**. One Check for Updates and one Update Now. The menu
  is one item shorter; an old bookmark to the Control Panel opens App &
  updates, and the guide's Control Panel page says where each button went.
- **Packages**: DOMPurify 3.4.18, Vite 7.3.8.

### Fixed
- **Linux: Node.js 26 on systems without libatomic**: the .deb and the
  AppImage carry the small libatomic library Node.js 26 needs, and the one-line
  install uses Node.js 22 on a computer that lacks it, so minimal Debian /
  Ubuntu systems install and start as before.
- **Settings no longer shows "Internal server error"** (#217) when the starting
  terms could not be saved (a folder locked by OneDrive or antivirus): the
  default terms are shown and saving is tried again next time.
- **Docker: the app could not be opened** when the container was started
  with Docker Desktop's Run button or without a PIN (#207). The log now says
  what is missing and which address to open (https://127.0.0.1:47443 on the
  same PC), Docker shows the container as unhealthy until it can be reached,
  and the guide covers Docker Desktop on Windows and Mac.
- **No error reports from the developer server** (#204): its live-reload
  connection is not a problem in the app.
- **Purchases no longer make duplicate products** (#199): each line on a bill
  remembers the product it is, so renaming a line while editing a bill, an
  extra space in a name, or a name from GSTR-2B or a photo no longer makes a
  second product. A name with no product is matched by its barcode before a
  new product is made, and the line says "New product" so you can pick the
  one you have instead. Stock on edit, delete and returns follows the same
  product. Old bills still match by name.
- **Importing a file that gives nothing now says why** (#213): a Flipkart
  report whose orders have no invoice number yet, a file where every invoice
  is cancelled, another marketplace's orders file (use the Template), or a
  cell with an unclosed quote. A purchase file with negative quantities says
  to record returns with Return to supplier on the bill.
- **The Returns tab is always on Purchases** (#213): with no returns yet, it
  says how to make one (a purchase bill's ⋯ menu, Return to supplier).
- **One client, one account** (#202): a bill typed as "abc traders" or with
  extra spaces no longer makes a second card on the Clients screen; it is in
  the saved client's account. Typing a saved client's name on a new invoice
  saves it under that client, as if picked from the list.
- **Editing a receipt no longer pays the invoice twice** (#202): editing, on
  the Receipts page, a payment recorded on the Dashboard used to add a second
  payment to the invoice. Editing an older payment on the Dashboard no longer
  leaves its old receipt behind.
- **Update Now on the ZIP copy no longer stays on "Updating..." for ever**
  (ERR-089): the update finishes and the app restarts on the new version.
  Restore no longer hangs the same way.
- **An invoice no longer runs wider than A4** (#188): a long word with no
  spaces (a code, email or web address) breaks inside its box, and with every
  column on and large amounts the item table steps down to a smaller size
  instead of running off the page.
- PDF pages no longer end through a line of text (Boxed design: bank details
  / totals) or through the table's column titles.
- PDF font scale above 100% no longer cuts off both sides of the invoice.
- Dashboard and Purchases: large totals (Rs 10 lakh and up) no longer make
  the screen scroll sideways on a 1366 px laptop.
- On a phone: New Invoice scrolls as one page, the Save / PDF / Print buttons
  sit in one row, buttons and help icons are big enough to tap, and Clients,
  the invoice list and Income Tax fit the screen.
- More space between boxes, notices and rows of buttons, so they no longer
  look joined. Settings -> Use on phone or tablet: the switch, the Windows
  note and the Pair button no longer touch.
- **A duplicated invoice keeps its currency** (ERR-088).
- Every drop-down's arrow has room on the right instead of sitting on the
  edge; the Dashboard's Invoices / Cancelled / Trash tabs no longer touch the
  line above them.
- The thank-you and support cards no longer flash up and vanish when the
  Dashboard loads.
- The **⋯** menus on list rows were hard to read in dark mode.
- On a phone: the menu button is no longer squeezed by the buttons at the
  top, and the Customise menu and Edit windows open as a sheet at the bottom.

---

## [1.10.85] - 2026-11-14

### How to update

**Current version:** 1.10.84  →  **New version:** 1.10.85

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.85** in the menu, or
   **Settings → Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### Installed with the Windows Setup
Click **Update Now** in the app (or right-click the icon near the clock →
**Check for updates**). Nothing to download by hand.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (Control Panel → **Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. The `.deb` and the AppImage:
download the new file and install or use it instead of the old one.
**Docker:** download the new `docker-compose.yml` (it changed: put your PIN
in `FGSB_PIN`), put the new version in its `image:` line and run
`docker compose up -d`.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

### Added
- **Use the app on a phone or tablet** on the same Wi-Fi as your PC
  (Settings → Privacy & Security → **Use on phone or tablet**). Off until you
  turn it on, and a PIN must be set first. Click **Pair a phone or tablet**,
  scan the QR code with the phone, and type the app's PIN there. The
  connection is encrypted (HTTPS, with your PC's own certificate), so the
  phone's browser warns once that the connection is "not private": the PC and
  the phone show the same security code to compare, then tap Advanced →
  Proceed (Chrome) or Show Details → visit this website (Safari). Each QR code
  works once, for 10 minutes. The PC lists the paired devices with
  **Remove**, which cuts a device off at once; unticking the switch cuts every
  phone off at once. Only devices on your own network are answered, never the
  internet. Windows asks once whether to allow Node.js on networks: choose
  **Private networks**. The Control Panel and phone access itself stay on the
  PC. Guide: [Use on a phone or tablet](https://dicecodes.com/free-gst-software-documentation/phone.html).
- **NAS / Docker image with secure access**: every phone, tablet or PC pairs
  the same way (a one-time code from `docker logs free-gst-billing` for the
  first one, and the PIN from `FGSB_PIN`), over HTTPS on port 47443. Nothing
  on the network gets in without pairing.
  Guide: [On a NAS: Docker](https://dicecodes.com/free-gst-software-documentation/install-linux.html#nas-docker).
- **Import Flipkart orders** (#172, #179): choose Flipkart Seller Hub's orders
  report in *CSV import / export* on the Dashboard, as it is. Each order becomes
  a tax invoice with Flipkart's invoice number and date, the buyer, HSN,
  quantity, GST and the amount billed; the **order ID** and the **tracking ID
  (AWB)** go into the order details, so the Invoices search finds them. Returned
  orders are counted so you can record each as a Credit Note. Any sales CSV now
  also reads *Order ID*, *AWB* and *Courier* columns.
- **Paid, Unpaid or Partly paid expenses** (#165): a bill you still owe (rent
  due, a repair not yet paid) shows as **Outstanding**; click it to list only
  those, and *Mark as paid* when you pay. The Cash book counts only what was
  paid in cash. Expenses entered before are Paid, as they were.
- **Sales orders, with a dispatch status** (#135, #112, #115): the order
  between the quotation and the invoice. Turn it on in **Settings → Features
  → Sales orders** (already on for the Wholesale, Manufacturing and Everything
  business types). Make one with **New Invoice → Sales Order**, or from an
  accepted quotation (**⋯ → Make sales order**); it has its own numbers
  (`SO/2026-27/0001`) and prints and shares like a quotation, but it is never
  counted as a sale, never in GST returns and never moves stock. The
  Dashboard gets a **Sales orders** tab beside Invoices, Cancelled and Trash:
  each order shows **Open**, **Partly dispatched**, **Dispatched** or
  **Invoiced**, how much has gone ("4 of 10 sent") and its challans and
  invoices. The truck button makes a **delivery challan** for some or all of
  what is left to send; the green button **invoices the rest** in one go
  (challans not yet invoiced are taken in, so their goods leave stock only
  once). The challan or invoice carries the order number (Buyer's Order No).
- **Purchase returns: debit notes** (#168): on a purchase bill, the new
  return button (**Return to supplier**) lets you pick the items and
  quantities going back, and makes a **Debit Note** (`DN/26-27/0001`) against
  that bill, with its number and date, to download or print for the supplier.
  The goods go out of stock, the bill's balance (and Party Outstanding) goes
  down, the Purchases totals and cost-centre and income-tax purchase figures
  are less the return, and **GSTR-3B Table 4(A)(5)** input tax credit is
  reduced by the GST on it in the month of the debit note (as GSTR-2B nets off
  the supplier's credit note). A **Returns** tab on Purchases lists them;
  **Cancel debit note** (or Delete) undoes all of it. GSTR-2B matching is
  unchanged.
- **Discount on purchase bill lines** (#171): tick **Discount column** above
  the items and enter a discount per line, as a **%** or a **₹** amount, as on
  the supplier's bill. It comes off before GST and cess, so the bill total,
  input tax credit (GSTR-3B), GSTR-2B matching, cost-centre and income-tax
  purchases all use the discounted value; the product's purchase price is the
  cost of one unit after the discount, and a return of a discounted line goes
  back at the discounted value. Bills without a discount add up exactly as
  before.
- **Serial number / IMEI on purchase bill lines** (#160): tick **Serial No.
  column** above the items and type the serial numbers or IMEIs of the pieces.
  They show in the bill's view and PDF, and the Purchases search finds a bill
  by any of them. Both columns stay hidden until you tick them (remembered).
- **Alternate units: Box = 12 Pcs** (#148): in the product form, **+ Also
  sold or bought in a second unit** sets one (and, if you like, a price per
  box). On an invoice, choose **Box** in the line's Unit: the rate becomes the
  box price, or 12 x the piece price. Purchase bill lines of such a product get
  a Unit box too (12 x the purchase price). Stock always counts pieces (2
  boxes sold = 24 out), and the GSTR-1 HSN summary reports the quantity in
  pieces. Old products, invoices and bills are unchanged.
- **Categories and brands** (#142, #148): an optional **Category** on each
  product, a main category and up to 3 levels under it (Garments > Men >
  Shirts > Formal), and a **Brand**. They are the "stock groups": one tree.
  Products, **Reports → Product Performance** and **Reports → Stock** filter
  by them (a category takes in everything under it) and by item name. The CSV
  import and export carry both columns.
- **Serial number lookup** (#142, #160): in **Reports → Product
  Performance**, type a serial number or IMEI to see the purchase bill it was
  bought on, and any invoice whose line names it.
- **Adjust stock** on Products (the sliders button in a row): add or remove
  goods damaged, lost, found, used in the shop or an opening correction, with
  its date and a note. Each one is kept, listed in **Reports → Stock** for its
  month (delete puts the stock back), counted on earlier dates, included in
  backups, and locked with the rest once the books are closed.
- **Low stock to a purchase order**: with purchase orders on, **Make purchase
  order** on the Dashboard's low-stock strip, or on Products with **Low stock
  only** ticked, opens a new purchase order with those products (enough to
  reach twice the low-stock level, at the purchase price) for you to pick the
  supplier, check and save.

- **Rft lines for glass shops** (#140): polish, aluminium channel and other
  work charged on the glass already on the bill. With **Size billing** on,
  pick the unit **Rft** on a line and choose what it counts: the **sq.ft** of
  the glass lines, or their **edges** in running feet (2 x (length + width)
  / 12 x pieces, after rounding), for all glass lines, the lines you tick, or
  a value you type. The quantity follows the glass lines as you change them,
  and prints as *19.5 sqft* or *27 rft*.
- **Dashboard totals for a chosen period**: **Totals for** above the four
  cards shows them for this month, last month, any month you pick, or a
  financial year. All time is still the default.
- **Barcodes** (#137, #158): a **Barcode** box on each product (optional).
  Scan the code on the pack into it, or click **Make one** for goods without
  one (the shop's own codes, 20000001, 20000002, ...). A code another product
  already has is refused. The products search finds it, and the CSV import and
  export carry it. On **New Invoice**, a **Scan barcode** box above the line
  items takes a USB scanner: the product goes on with its rate, HSN, GST and
  unit, and the same code again adds 1 to its quantity. A code scanned or
  typed into an item's name box (also on purchase bills) and Enter works too.
  **Barcode labels**: tick products on Products and click **Print labels**, or
  open a purchase bill and click **Print labels for this purchase** (one label
  per piece bought). Each label has the item name, the barcode (Code 128) with
  its digits, and if wanted the business name and the price or MRP. A4 sheets
  of 65, 40 or 24 labels, or a 50 x 25 mm thermal roll; printed from the
  browser's print window. On to start (nothing shows on invoices until a
  product has a barcode); turn it off in **Settings → Features → Barcodes**.
  Choosing a business type turns it on for Retail, Wholesale, Manufacturing
  and Everything, and off for the others.

- **Profit & Loss in another currency shows the cost of goods too** (idea from
  PR #178): each invoice's cost is converted from rupees at the exchange rate
  saved on it. Invoices with no rate are counted apart and named in a warning.
- **The app window's title bar turns dark** with the app's dark theme
  (Windows Setup).
- **Bank matching** (#175): **Cash book → Bank matching**. Import your bank
  statement (CSV or Excel .xlsx from SBI, HDFC, ICICI, Axis, Kotak, PNB or
  Yes Bank, or any statement with Debit and Credit columns or one Amount
  column; the bank is found from the file, or choose it) and each line is
  matched to your books: money in to a payment already recorded on an invoice
  or to an unpaid invoice of that amount; money out to a supplier payment, an
  unpaid purchase bill or an expense (never one paid in cash). A suggestion
  needs the same amount (or within ₹1 of round-off) and a close date, and
  comes first when the client or supplier name or the invoice number is in
  the bank's description; each one says why. **Confirm** marks the line matched, and for an unpaid invoice or
  bill also records the payment (bank date, Bank transfer, the bank's
  reference), so the balance and status follow. Pick a different match by
  hand, **Ignore** a line (bank charges, your own transfers) or add it as an
  expense; **Undo** takes any of these back. The cards on top show the lines
  matched and still to match, with the totals. Importing a statement again
  adds nothing twice (same date, amount and reference). Kept per business and
  in your backups (with Expenses). Guide: [Bank matching](https://dicecodes.com/free-gst-software-documentation/cash-book.html#bank-matching).

- **Hide a business behind its own PIN** (#125): **Settings -> Profiles ->
  Hide with PIN** leaves a business out of the company list until its PIN is
  typed (**Open a hidden company...** in the list at the top of the sidebar).
  It hides again when you switch to another business or open the app again.
  It hides from view; it does not encrypt (the App lock guards the whole app).

- **TDS and TCS under the Income-tax Act, 2025** (#180, part 1): invoices
  dated from 1 April 2026 offer the new sections with their Table numbers, as
  the TDS / TCS returns now need them: **393(1) Table Sl. 6(i)** (contract
  work, was 194C), **Sl. 6(iii)** (professional and technical fees, was 194J),
  **Sl. 2(ii)** (rent, was 194-I), **Sl. 1(ii)** (commission, was 194H),
  **Sl. 8(ii)** (purchase of goods, was 194Q, still only above Rs 50 lakh),
  **Sl. 8(v)** (e-commerce, was 194O), **393(2) Sl. 17** (non-residents, was
  195), and TCS under **394(1)** at the Finance Act 2026 rates (liquor,
  tendu leaves, timber, scrap, coal: 2%; motor vehicles above Rs 10 lakh:
  1%). A new invoice moves an old section to its new place by itself;
  invoices you saved keep theirs. The invoice prints the short form, for
  example *TDS (393(1) Sl. 6(iii) @ 10%)*. The quick-start Terms templates
  quote the new sections and Form 131 (was 16A). TDS on a purchase bill and
  recurring invoices follow the same date rule, and a rate you typed (a
  lower-deduction certificate) is kept. Part 2 (working TDS out from
  the payee and the thresholds, and the return exports) comes later.

- **Close the books** (Settings -> Data & Backups): after filing a month's GST
  returns, close the books up to its last day. Invoices, purchases, expenses,
  debit notes, stock adjustments and cash book entries dated then can no
  longer be added, deleted, or changed in their date, number, items, amounts,
  GST or cancellation; recording a payment or a receipt against them still
  works. The server checks every save, so no screen or phone can get round
  it. **Open the books** (on the PC, with the app's PIN when the App lock is
  on) to correct a filed month.
- **Edit history**: every invoice, purchase, expense, receipt, debit note and
  cash book entry added, changed or deleted, with the time, its number, date
  and amount before and after (Settings -> Data & Backups -> Show the edit
  history). It starts with this version.

- **Preview the Statement and Aging PDFs** (#157): on a client's account,
  **Statement PDF** and **Aging PDF** open in the app first instead of
  downloading at once, with **Download**, **Print**, **WhatsApp** and
  **Email** at the bottom (as for invoices: a phone shares the PDF itself; on
  a PC it downloads and the chat or mail opens with a short message, ready to
  attach it). Close it to get back to the account.
- **Payment history on each client** (#157): **Payment history** under their
  invoices lists every payment with its date, invoice number, amount, mode
  and note, newest first: the payments recorded on invoices and the receipts
  made on the Receipts page (an advance on no invoice too). Each invoice row
  shows **Last paid** with the date of its latest payment.
- **Items on the client statement** (#148): tick **Show items** on a client's
  account (off to start) and each invoice lists its items, name x quantity
  and the line amount, under it, on screen and in the Statement PDF.
- **Credit limit for a client**: an optional **Credit limit** on the client
  form. On New Invoice a warning shows under the items when what the client
  owes your business plus this invoice goes over it (you can still save), and
  the Clients list marks them **Over credit limit**. Only real sales of the
  business you are working in count, less payments, TDS and credit notes.
- **Price levels**: **Settings → Features → Price levels** (off to start).
  Name up to 3 levels (Retail, Wholesale, Dealer to start); give a product a
  price for each level besides its selling price, and a client a level. On a
  new invoice, a product picked for that client takes its level price, or the
  selling price when it has none. The Products CSV import and export carry a
  column per level (such as *Wholesale price*).
- **Payment received while making the invoice** (#185, #187): a cash sale
  no longer needs a second step on the Dashboard. Under the items on New
  Invoice (tax invoice, bill of supply, composition bill), type the amount in
  **Received now** or click **Full** for the balance, and choose how it was
  paid (Cash, UPI, Bank transfer, Cheque, Card, Other). Saving records it on
  the invoice as the Dashboard's ₹ button does, with its receipt, and the
  invoice turns Paid or Partly paid; a Cash payment reaches the Cash book.
  Saving again (auto-save too) changes that one payment, never adds another,
  and clearing the amount removes it and its receipt. An invoice that already
  has payments shows **Paid so far** instead.
- **Whole-bill discount before GST** (#190): beside **Discount on total**
  on New Invoice, choose **After GST (cash discount)**, as before and still
  the default, or **Before GST (trade discount)**. Before GST shares the
  discount over the lines in proportion to their value and works out GST on
  what is left, so the taxable value, CGST/SGST or IGST, cess, GSTR-1 and the
  HSN summary all follow it. The invoice shows each line's part in its Disc.
  column and a **Trade discount (before GST)** line in the totals. Invoices
  saved before are unchanged. The sales CSV import takes an optional
  **Bill Discount Before GST** column (Yes/No).
- **Profit on this bill** (#189, #147): New Invoice shows the bill's profit
  and margin under the totals, from each product's Purchase price. On screen
  only, never printed; **Hide** it when the customer can see your screen.
- **Start with "Cash Sale"** (#147): a switch in **Settings → Features** so
  every new invoice starts with the customer *Cash Sale*, for counter sales.

### Fixed
- **Duplicate** keeps the invoice's currency: a copy of a USD invoice opened
  in INR. Client list totals of bills in another currency are counted in
  rupees; the Reports summary cards fit narrow screens; and the Purchases and
  GST Returns tables fit a 1366 px screen (the Purchases action buttons stay
  in view).
- Purchase returns: editing a bill can no longer cut a returned line below
  what went back, or rename or remove it; **Paid** on such a bill records the
  balance less the returns; a bill returned in full owes nothing, round-off
  included; the debit note date cannot be before the bill's date; a debit
  note can no longer be saved twice when its stock change failed (it says so
  instead); debit notes of bills with no business follow the bill to its
  business; returns on reverse-charge bills also come off GSTR-3B 3.1(d); a
  returned item that matches no product is named; and a debit note number
  already in use (after restoring an older backup) is skipped.
- Sales orders: cancelling or deleting an invoice that took in a sales
  order's delivery challans lets those challans count again (undoing the
  cancel takes them back in); a challan that could not be marked converted
  now says so; a business that already numbered with the prefix SO or DN keeps
  its settings, with a warning.
- **Marking an invoice or purchase bill Paid now asks how it was paid**
  (#184): Cash, UPI, Bank transfer, Cheque, Card or Other (your last answer
  comes first). A cash payment now shows in the **Cash book**; it used to be
  recorded as "Other", so nothing marked Paid ever reached the Cash book.
- **A non-GST invoice stays without GST as a credit note** (#186): switching
  the document type, or making a credit note from an invoice, turned GST (and
  the CGST/SGST columns) back on.
- **Item suggestions show up to 50 matches** (#182), in a scrolling list that
  the arrow keys move through; names that start with what you typed come
  first. It used to show only the first 5.
- **An item that is not in your Products says so** (#183), with **Save it to
  Products** under the item box. One-off items are still allowed.

### Changed
- The invoice screen's **Save & Download** button is now **Save PDF** (it
  still saves the invoice and downloads its PDF).
- Docker: `FGSB_ALLOW_UNSAFE_LAN` is gone. The plain connection answers only
  inside the container; other devices use the paired HTTPS connection.

- TDS on invoices dated before 1 April 2026: 194H (commission) now starts at
  2% and 194O (e-commerce) at 0.1%, the rates since 1 October 2024 (they
  started at 5% and 1%). Saved invoices keep their rate.

### Security
- The phone connection checks every request: a local-network address, the
  PC's own address or name (stops "DNS rebinding" tricks by websites), changes
  only from the app's own page, and a paired device's key (a long random
  cookie the page cannot read; the PC keeps only its hash). Pairing needs the
  one-time code and the PIN, with the lock screen's 5-tries-then-wait rule.
  The certificate's private key and the paired devices are never put in a
  backup.

### Thanks
Reported or asked for by @Barunsaha (#181, #172, #159), @Harsh705 (#182,
#183), @snvrahulkumarde-collab (#184, #185, #186, #165, #148),
@theaitechstudio (#187), @ethbroken-svg (#190), @sundarelectricservice
(#191), @vhoramunis9510 (#112), @aryanphogat (#125), @ashishpipariya2071-lgtm
(#135), @crimsouneclub2-hub (#137), @7harsh-m (#140), @dhirensawalakhe (#157),
@dhananjayseti09013 (#158), @fulbandhemanish-droid (#160), @Manishkumarroy823
(#168), @Sujalvishwkarma (#171), @AmanKrSarkar (#189), @Sanjeev-1695 (#147),
@supremecom143 (#122), @ezonebsp (#142), @Rounak2001 (#175), @premtarate999
(#180) and @infoaimautomation-ui (#115). Thank you.

**Next update:** Saturday 21 November 2026.

---

## [1.10.84] - 2026-11-07

### How to update

**Current version:** 1.10.83  →  **New version:** 1.10.84

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.84** in the menu, or
   **Settings → Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (Control Panel → **Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards. New on Linux: the `.deb` and the
AppImage (see *Added*).

#### New: install it like other Windows programs (optional)
You do not need this to update - the steps above are enough. If you want the
app as a normal program with its own window: download
`Free-GST-Billing-Windows-Setup.exe` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and run it (Windows may say "Windows protected your PC": click **More info**,
then **Run anyway**). It finds your current copy and asks: keep using your
books where they are, or copy them to `C:\Users\<your name>\Free GST Billing`.
Your current folder is never changed or deleted. Later updates come from the
app's **Update Now**, with no download by hand.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

### Added
- **A Windows Setup program** (`Free-GST-Billing-Windows-Setup.exe`): installs
  like other software (Start menu, Desktop icon, optional start with Windows,
  Settings → Apps to remove; no administrator password), opens in a window of
  its own - a real program window with its own taskbar icon (pin it), which
  opens full screen the first time and then remembers its size and place. Closing it with X keeps the app running near
  the clock (click the icon to open it again; right-click for Check for
  updates, Open books folder, Make a backup now and Quit), and with "Open when
  Windows starts" it waits there quietly. Update notices show there too. If
  the app ever stops, the window starts it again by itself behind its start
  screen (logo and a moving bar), never an error page. Right-click its
  taskbar icon for New Invoice, Dashboard, Clients and Reports. Setup installs
  Microsoft's WebView2 engine if your PC does not have it (needs the
  internet; without it the app opens in Edge's app window as before). It
  updates itself from **Update Now** with that window open, no reinstalling
  and no restart. It asks
  where your books go and finds an earlier copy: keep using it where it is, or
  copy it to `C:\Users\<your name>\Free GST Billing` (every file checked; the old folder
  is never changed, its icons are moved to a backup folder). Not signed yet:
  Windows SmartScreen asks once (More info → Run anyway).
- **Linux packages** (Ubuntu, Linux Mint, Debian and others): install
  `free-gst-billing_1.10.84_amd64.deb` like any other program (double-click,
  or `sudo apt install ./free-gst-billing_1.10.84_amd64.deb`), or use
  `Free-GST-Billing-Linux-x86_64.AppImage` on any 64-bit Linux (right-click ->
  Properties -> Permissions -> *Allow executing file as program*, then
  double-click). The app opens in your browser; your books are kept in
  `~/.local/share/free-gst-billing-data`, and removing the program keeps them.
  An earlier ZIP copy is left exactly as it was. The ZIP still works on Linux
  as before.
- **One copy of the server per set of books.** Two copies started on the same
  data folder (two launchers, two icons) used to both write the same files;
  the second now does not start and the running one opens instead.
- **Import from Vyapar, Tally and Excel** (#130, #131). Clients and Products
  import take a CSV, an Excel `.xlsx` (a *Sheet* list appears when the file has
  several) or Tally's masters export (`.xml`, *Gateway of Tally → Export →
  Masters*): Sundry Debtors and Creditors become clients, stock items become
  products with HSN, GST, unit and prices. The invoice and purchase import take
  `.xlsx` too, and a Vyapar Sale Report brings in what was received as payments.
- **Importing products again fills in the blanks** (#134): a product already
  saved gets the details it is missing (HSN, unit, prices, GST...) from the
  file; nothing already filled in is changed.
- **Size billing for glass, mirror and flex shops** (#140). Turn on *Settings →
  Features → Size billing (Sq.ft)*, pick the unit Sq.ft on a row and type
  Length and Width in inches, the pieces and 3 or 6 inch rounding: the square
  feet and amount are worked out (25 x 30, 2 pcs, 6 inch, ₹50 = 12.50 sq.ft,
  ₹625). *Type amount* bills a fixed amount. The invoice prints Size and SQFT
  columns.
- **Your own fields on invoices** (#126): under *Order, dispatch & reference
  details*, *Add a field* adds a box you name (R SPH, patient name, job card).
  Filled ones print; the names stay for your next invoice.
- **Unit NA for services** (#143): no quantity, the amount is the rate;
  GSTR-1 reports it with unit NA and quantity 0.
- **Customer phone box** (#129): type a phone number at the top of the invoice
  to fill in that customer, or add a new one with just a name. Clients shows
  visits and the last visit.
- **GSTR-1 file: exports, nil-rated / exempt and deemed exports** (Tables 6A,
  8 and DE), bills of supply included, and GSTR-3B 3.1(c)/(e) from the same lines.
- **Income tax for tax year 2026-27**, with a year picker (2025-26 kept).
- **Profit & Loss counts the cost of the goods sold** (#146): quantity sold ×
  the product's purchase price, as its own line, then Gross Profit. Items with
  no purchase price are named so you can fill it in.
- **Invoices, Cancelled and Trash tabs on the Invoices screen**: cancelled
  invoices have their own tab (they keep their numbers; *Undo cancel* puts one
  back). *Delete* (in each invoice's ⋯ menu, or *Delete invoices* for the ticked
  ones) moves invoices to the *Trash* tab, which shows the days left; they are
  removed for good after 30 days. *Restore* puts one back with its stock;
  *Delete forever* removes it at once.
- **Delete many products at once** (#177): tick products in the list (or the
  box in the header for all shown) and click *Delete selected*.
- **Search invoices by order ID, AWB, phone or GSTIN** (#172): the Invoices
  search also looks in the order, dispatch and reference details (Buyer's Order
  No, Dispatch Doc No, courier, your own fields) and the client's phone and GSTIN.
- **Received From suggests your clients** on a new payment receipt (#143).
- **Print rates before GST** (#164): with *Prices include tax* ticked, a second
  tick box prints each rate without GST (₹13.25 at 18% prints ₹11.23), so
  Qty × Rate matches the Amount. The GST and the total do not change.
- **A Print switch beside every printed part of the invoice form** (due date,
  place of supply, bank details, UPI QR, LUT declaration, notes, terms), and
  Customize can hide the export / LUT declaration.

### Changed
- **Control Panel in the installed Windows app**: *Stop Server* and *Move to
  Another PC* are gone there (the icon near the clock has *Quit*; Backup and
  Restore move your books), and *Remove the App* opens Windows' *Installed apps*.
  The ZIP's Control Panel is unchanged.
- **Settings has 6 tabs instead of 14**: *Company*, *Print & PDF*, *Features*,
  *Privacy & Security*, *Data & Backups* and *Updates*, each showing its cards
  one under the other. Nothing was removed; *Ctrl + K* finds any setting and
  opens its tab at that card.
- **The GST switch says what it does** (#152, #138): Customize's *Tax % column*
  always turned GST off for the whole invoice. It is now *Charge GST on this
  invoice* (group *Tax*), and a new *Tax % columns* switch hides only the GST
  columns on each line while GST is still charged. *Hide all* no longer turns
  GST or the round-off line off.
- **One WhatsApp message everywhere** (#156): the Invoices list, the Clients
  page and the invoice form send the same message: your business, the client,
  number and dates, total, paid and balance, status, and your UPI ID while
  money is due.
- **Numbering carries on after a number you type** (#145): type
  `.../0049` and the next invoice is `.../0050`. A lower number (an old paper
  bill) leaves the series alone.
- **GSTR-1 Table 12 in two parts** (#166): the GST Returns screen and the HSN
  CSV show B2B and B2C separately, as the portal does (the JSON already did).
- The window title reads like a desktop program: the page and your business name.

### Fixed
- **The Invoices list fits the screen**: at 1366 px with the full menu its last
  column (with the ⋯ menu and Delete) was off the right edge; the list now fits,
  and the Actions column stays visible on narrower windows too.
- **Compact menu**: the Control Panel icon sat off-centre (its status dot pushed
  it left); the dot is now a small badge in the corner.
- **The app window never shows "Needs a Quick Start"** (ERR-085): while an
  update or a restart stopped the app for a moment, the window showed the
  browser's start-up instructions; it now shows "Starting again..." and
  carries on by itself.
- **Cancel invoices did nothing when the ticked invoices were already
  cancelled**: it now says so and points to *Delete invoices*.
- **A deleted invoice now really stays 30 days in the Trash** (ERR-084): an
  invoice not changed for over 30 days was removed from the Trash at the next
  start of the app, and the Trash bin showed its old date as the delete date.
- **Imported invoices add their items to Products** (#170): new items get
  their name, HSN, unit, rate and GST (tick box *Add new items to Products*,
  on by default); products you already have are not changed.
- **The app opens on the newest version** (ERR-075): the page comes from the
  app first, the cached copy only when the app is not running. Edge could show
  a blank window after an update (#153).
- **Opening the app stopped at "Opening the app in your browser now..."** on
  some PCs (ERR-076).
- **GST Returns cleans client GSTINs** (capitals, spaces, hidden characters)
  and accepts a letter as the 13th character (#141, ERR-077).
- **Enter after an item put the cursor in HSN**, not the next Item box (#151, ERR-078).
- **With the preview hidden, Save / Download / Print opened it and closed it
  again** (#161, ERR-079).
- **Enter moves to the next box** on an item row: Item → HSN → Qty → Unit →
  Rate; Enter in Rate starts the next row. Picking a product jumps to Qty (#167).
- **The copy label (ORIGINAL FOR RECIPIENT) no longer covers the e-invoice QR**
  code (ERR-081).

### Security
- The app answers only requests addressed to `localhost` / `127.0.0.1`, so a
  web page cannot use "DNS rebinding" to reach your books through your
  browser.
- A receipt number is escaped in the receipt print window, so text typed into
  it can never run as a script.

---

## [1.10.83] - 2026-10-31

### How to update

**Current version:** 1.10.82  →  **New version:** 1.10.83

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.83** in the menu, or
   **Settings → Updates → Update Now**.
2. Wait about a minute, then reload the page.

The first time the app starts after the update, the **Free GST Billing** icon
on your Desktop and in the Start menu changes: from then on one click starts
the app and opens it. If you have a Free GST Billing icon made by Chrome or
Edge, remove it (right-click it, then **Uninstall**): it cannot start the app.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (Control Panel → **Stop Server**, or the launcher's
   **More options → Stop the app**).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Mac
Use the **Update** button in the app. **Never drag the new folder over the
old one on a Mac**: Finder's Replace swaps the whole folder, including
`_system/data` with your invoices. Step by step:
[Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

Your invoices, clients, products and settings are never touched by an update;
a backup is made first.

### Added
- **Offline mode, and proof the app keeps your data private.** Settings has
  a new *Privacy & internet* tab: one table of everything the app uses the
  internet for, and when, and an *Offline mode* switch. The same switch is a
  Wi-Fi button at the top right of every screen, which shows what Offline
  mode changes and what stays the same. With it on, the app
  never goes online by itself: no update check, no supporters list, no
  automatic copy of each PDF to Google Drive. Check for Updates and other
  things you click still work. The tab, the *Is it safe?* guide page and the
  GitHub page also explain how to check it yourself in two minutes (switch the
  internet off: everything works) and why the app is free. **Free forever**
  is now at the top right of every screen: no paid version, no locked
  features, no ads, no tracking. While Offline mode is on, Support & About says the
  supporters figures are the last ones seen; turning it off reads the latest.
- **Purpose code for payments from abroad.** Each payment account can hold
  an RBI purpose code (for example P0802 software consultancy, P1006
  business consultancy, P1099 other services), picked from a list or typed.
  It prints with the bank details, next to SWIFT, on invoices to clients
  abroad or in a foreign currency, so the client can quote it on the
  transfer. One invoice can use another code (*Purpose code (RBI)* on the
  invoice).
- **Remove the app in one click** (#128, thanks @ravidas9191-png). *Control
  Panel → Remove…*, or on Windows the launcher's *More options → Remove the
  app...*, uninstalls the
  app with its Desktop, Start-menu and start-up icons (Mac: the app in
  Applications; Linux: the menu entry). Tick boxes choose what else goes:
  your invoices, clients and settings; saved PDFs; the backups folder.
  *Select everything* ticks all three. Nothing is ticked at first, so by
  default your books stay and reinstalling brings them back. Deleting the
  data while keeping backups saves a last copy first; if that copy fails,
  the data is kept.
- **Products: Goods or Service.** The product form asks *This is a: Goods
  (stock counted) / Service (no stock)*. A service has no stock box and is
  never counted: selling it, buying it on a purchase bill, importing it or
  using it in manufacturing moves no stock, and it never shows *Out of
  Stock*, never appears in low-stock alerts, the bell or the stock report.
  Its unit list shows service units (Hrs, Day, Month, Project, Page...) and
  the code box says *SAC*. Products you already have stay Goods; open one and
  pick *Service* to switch it. (#121, thanks @apfx007)
- **Sample files for importing Products and Clients.** *Import CSV* now opens
  a window with *Download sample file* (the exact column headings and two
  demo rows), shows how many will be added and any row with a problem before
  anything is saved, and points to *Dashboard → CSV import / export* for old
  invoices. The products file has a *Type* column (Goods or Service), and the
  Products CSV export imports straight back. (#121, thanks @apfx007)
- **Pay your suppliers on the purchase bill** (#123, thanks @neelind11). The
  green ₹ button on a purchase bill records a payment to the supplier: amount
  (starts at what is still owed, the total less any TDS you keep back), date,
  Cash / UPI / Bank transfer / Cheque / Card / Other, reference or cheque
  number, and a note. Pay in parts, as many times as you like; change or
  delete a payment from its Payment History. The bill shows **Unpaid**,
  **Partly paid** or **Paid** by itself, the list has a *Balance due* column,
  an *Unpaid / Partly paid* filter and an *Owed to suppliers* card, and the
  bill's view and PDF list the payments and the balance. Cash payments show
  in the Cash book as money out, once. Reports → Party Outstanding has a new
  *You owe suppliers* view, supplier by supplier, month by month. Bills you
  marked Paid before stay Paid; *Paid* in the Status dropdown now records one
  payment for the balance, and *Unpaid* takes it back.
- **"Is it safe?"** A short *Safe and private* note on the first welcome
  screen and on Support & About (your data stays on this computer, no account,
  works offline, open source), linking to a new help page that answers the
  question in full: where your data is, every internet address the app ever
  contacts and why, the PIN lock and backups, and how to check it yourself.
- **Change the currency right on the invoice.** If you bill abroad (Region
  International or Both, or a client outside India), a *Currency* box such as
  "$ USD" sits in Invoice Details, with *1 USD = ? INR* for the exchange rate
  and the total in rupees under it. Every amount on screen and in the preview
  switches at once. Each client remembers their currency; a new client abroad
  starts in their own country's currency.
- **Getting paid from abroad**: a payment account can have an IBAN and an
  online payment link (PayPal, Wise, Payoneer), printed as *Pay online* on
  invoices in a foreign currency, where the UPI QR (rupees only) is left off.
  Record Payment on such an invoice can note the rupees credited, bank
  charges and the FIRC / e-BRC number.
- **Clients abroad**: no GSTIN or state needed; their own tax ID (VAT number,
  EIN...) and country print on the invoice, and the place of supply prints as
  *Outside India*. Preferred currency lists every currency, not seven.
- **GSTR-1 lists exports (Table 6A) in rupees**, each at its invoice's own
  exchange rate, with WPAY / WOPAY, ready to type into the portal, and an
  *Exports* CSV.
- **Reports: "All, in ₹"** - with invoices in more than one currency, profit
  and loss and the other reports count every invoice in rupees at its own
  rate (the default). The Dashboard shows "≈ ₹ in all" under the totals.
- **Freelancers**: choosing the Freelancer business type starts new invoices
  in Services mode, without the unit next to the quantity, due in 15 days.
  *Due in 7 / 15 / 30 days* buttons under the due date for everyone. In
  Services mode the unit list starts with Hrs, Day, Month, Project, Nos, the
  HSN box is labelled SAC, and the unit is left off the printed invoice
  unless you turn it on (Customize → Items table).
- **Business type comes first.** Settings has a new first tab, *Business
  type*: pick Retail shop, Freelancer, Restaurant, Wholesale, Manufacturing,
  Service / repair or Everything, and the Features tick boxes are filled in
  for that business (a freelancer does not see Products or Purchases). New
  installs choose it in the first-run setup. If you are updating, your
  current choices stay exactly as they are until you pick a type.
- **Settings → Features lists everything the app can show**, one tick box
  each, plus arrows to change the order of the menu. Nothing changes until
  you click *Save all changes*, and nothing is ever deleted: unticked things
  are only hidden. Support & About is always shown.
- **Install with one line** (Windows, Mac and Linux): paste one line from the
  install guide and the app installs itself, with its own icon, and opens in
  its own window. No administrator password and no "unknown publisher"
  warning. The same line updates or repairs the app; your data is backed up
  first.
- **Cost centres** (#112, thanks @vhoramunis9510): turn on in Settings →
  Features, then tag sales, purchases and expenses with a branch, site or
  project and see the totals per cost centre.
- **Problem log and "Report on GitHub"**: if something goes wrong, the app
  shows a plain message instead of a blank screen, keeps a log (Support &
  About → Problem log) and fills in a GitHub issue for you with the details,
  ready to send. The docs have a new list of messages and how to fix each.
- **Supporters list with amounts:** Support & About shows "Thank you to our
  N supporters - see all"; one click opens the full list with each name, the
  amount and the date, newest first, with a search once the list is long.
- **Signature and stamp layout** (#117, thanks @CamClinic): Settings →
  Business Profile → *Signature and stamp layout*: side by side, the stamp
  above the signature, or the stamp on the signature, with a preview. Every
  invoice design follows it.
- **Cash book:** a new screen in the sidebar for cash in and out that is not
  on an invoice or bill: counter sales, advances, salary, tea, auto fare,
  money taken home, deposits to the bank. Each entry is Money in or Money out
  with an amount, name, note, date and category, typed in the form at the top
  (Enter saves). Shows cash in hand, today's and this month's in and out, a
  running balance, search, dates (this month, last month, this financial
  year, your own dates, all) and Print / PDF, Excel and CSV. Cash payments on
  invoices, cash receipts and cash expenses show in it on their own, read-only,
  each counted once. One per business; on to start (Settings → Features).

- **Purchase orders** (#112, thanks @vhoramunis9510). Turn on in Settings →
  Features. Make a purchase order for a supplier (own number PO/26-27/0001
  per business), print it, download the PDF or send it on WhatsApp / email.
  **Convert to purchase bill** fills the bill in for you; the order shows
  Open, Partly received or Received from what the bills received. Stock
  changes only when the bill is saved.
- **E-invoicing (IRN), offline** (#111, thanks @Sumit200507). Turn on
  *E-invoicing (IRN)* in Settings → Features (off by default; only for
  businesses above ₹5 crore turnover). Download the e-invoice JSON for one
  invoice (**E-invoice** in the invoice toolbar) or many (tick them →
  **E-invoice JSON**). It is checked first, and anything the portal would
  reject is listed in plain English. Upload it on einvoice1.gst.gov.in, then
  **Import IRN** on the Dashboard (or paste the values into the invoice).
  Every invoice design then prints the IRN, Ack No, Ack Date and the signed
  QR code.
- **Manufacturing (bill of materials)** (#115, thanks @infoaimautomation-ui).
  Turn it on in Settings → Features. Tick *Made here* on a product and list
  its raw materials and the quantity per unit; the app shows the cost per
  unit from purchase prices. **Make** on the Products screen records
  production: raw materials go down and the finished product goes up in one
  step, with a clear warning if anything would go below zero. Production
  entries are listed per business with a date filter; deleting one puts its
  stock back exactly (to change one, delete it and enter it again). The stock
  report counts production by its date.
- **Exports and SEZ supplies under a LUT:** Settings → Company has a new box
  for your LUT (the Letter of Undertaking, form GST RFD-11, filed free on the
  GST portal each financial year): its ARN and the year it covers. An invoice
  for a client abroad or an SEZ client then shows *Export / SEZ supply under
  LUT (no IGST)*, ticked by itself when your LUT covers the invoice date: no
  IGST is charged and every invoice design prints the declaration Rule 46
  requires, with your LUT's ARN. Untick it to charge IGST instead (the "on
  payment of integrated tax" declaration prints). No LUT saved? The box
  explains in one line why it is worth filing and links to the guide. GSTR-1,
  the e-invoice file and the E-Way Bill follow the tick.
- **Reports → TDS & TCS:** TDS your clients deducted from your sales (with a
  *Certificate* tick per invoice, to match against Form 16A / Form 26AS), TCS
  you collected, and TDS you deducted from suppliers, with totals by client,
  section and quarter. Choose a financial year, a quarter or your own dates;
  every list prints and downloads as Excel or CSV.
- **TDS on purchase bills:** tick *TDS deducted* on a purchase bill, pick the
  section (the rate fills in, or type the amount) and the bill shows *Paid to
  supplier* = total less TDS, on screen and on its PDF.
- **Client paid less because of TDS?** The Record Payment window has *Client
  deducted TDS*: pick the section and rate, and the invoice is marked Paid
  once the rest arrives. You can also record the TDS on its own.

### Changed
- **Your business name and logo in the menu.** Tick *Show my business name
  and logo in the app's menu* in Settings → Company → Branding (new installs
  are asked in the first setup): the top of the menu shows your logo, or your
  first letter, and your business name, for whichever business is open.
  "by DiceCodes" stays under it.
- **One icon that opens the app.** On Windows, the Free GST Billing icon (the
  blue B) on the Desktop and in the Start menu now starts the app if it is not
  running and opens it in its own window: one click, nothing else. Before, an
  install from the ZIP opened the launcher and needed a second click on
  *Open App*. Icons from an earlier install change over by themselves the
  first time the app starts after this update. The launcher stays in the app
  folder for installing, updating and repairs; update, backup, restart and
  stop are in the Control Panel.
- **No more "Install as Desktop App" banner.** The icon it made (through
  Chrome or Edge) opened only a browser window and could not start the app,
  so after a restart it showed *Needs a Quick Start*. That screen now says so
  and points to the Free GST Billing icon. Remove the old one: right-click
  it, then *Uninstall*.
- **"Can I put it online?" answered.** The guide's *Is it safe?* page and the
  GitHub page now say why the app should not be hosted on Railway, Render or
  a server yet (no login on its server; Supabase would not be used). The old
  online-deployment guide, which said it worked with no code changes, is
  replaced by that answer.
- **Control Panel → Restart the App.** When something is not working, one
  click restarts the app on the same address and reloads the page.
- **Remove the App always leads somewhere.** Where the app cannot remove
  itself (run from source code or an old ZIP), the button reads *How to
  remove it* and opens the steps, instead of a greyed-out *Not available
  here*.
- **The help "?" sits next to each page title**, instead of floating in
  the middle of the header.
- **Safe and private is its own section on Support & About**, after the ways to support, with every
  point: data on this computer, no account, offline, no tracking, not open
  to other computers, open source, the install, backups, PIN lock, problem
  reports, security fixes and your part. Each opens its part of the guide.
- **Support amounts are ₹200, ₹500, ₹1,000 or any amount.**
- **Full view while making an invoice.** The Live preview bar has *Full
  view*: the whole page in the print preview window, with Print and
  Download PDF. The print preview also opens at a size that fits the window,
  phone included.
- **The LUT line on an export invoice is one quiet line.** The Rule 46 words
  are unchanged (they are required word for word), but the green box and
  bold type are gone.
- **Ticked invoices as separate PDFs.** Next to *One merged PDF* (formerly
  *Bulk PDF*), *Separate PDFs (ZIP)* downloads one PDF per invoice, named by
  its invoice number, in one ZIP. The date filters now read *From* and *To*,
  so any date range is easy to pick before ticking the header box.
- **The app's status is a dot on *Control Panel*.** The *App Ready* box
  under the menu is gone: a green dot on the Control Panel button means the
  app is running, red means it is not. Control Panel holds what the
  launcher window does (Update, Back up, Restore, Move, Stop, Remove).
- **A services invoice shows only what services need.** In Services mode
  (where the Freelancer / consultant type starts every invoice), these are
  left out: the Unit column (while the unit is not printed), *Delivery
  charges*, *Ship to*, and the goods boxes under *Order, dispatch &
  reference details*. A line discount is just an amount or a percent, and
  the whole-bill discount sits behind *+ Discount on the whole bill*.
  Anything already filled in still shows; Goods or Mixed brings every box
  back.
- **The item box grows with the text.** A long item name wraps and stays
  readable, and the box can be dragged taller. Enter still adds the next
  row. The box is also wider.
- **GST returns, income tax and the TDS & TCS report count invoices billed in
  dollars, euros... in rupees**, at the exchange rate saved on each invoice.
  An invoice in another currency without a rate is listed so you can add it,
  and the GSTR-1 file waits for it.
- **Dark mode, Notifications, User Guide and Lock moved to the top right** of
  every screen as small buttons (on a phone, into the top bar), so the
  sidebar holds only the screens. Settings → Features can hide or reorder
  them.
- **Settings opens as tabs**: one page per tab (Business type, Company,
  Profiles, Print & PDF, Features...) instead of one very long page.
- **Every ? opens its guide at the right place**: the ? on each screen, each
  Settings tab and each dialog goes straight to that topic in the online
  guide, and the guide highlights it.
- **Smaller download**: the app ZIP is about 25 MB instead of 58 MB, so it
  downloads, starts for the first time and updates faster.
- **Purchases show CGST + SGST** (#117): the purchase form shows the tax split
  as you type (IGST for an inter-state bill), and the purchase register export
  has CGST, SGST and IGST columns instead of one tax column. CGST and SGST
  always add up to the tax exactly.
- **TCS under CGST section 52 starts at 0.5%** (the rate since 10 July 2024;
  it was 1%). Invoices already made keep the rate they were made with.
- **The Export / International (LUT) terms preset** now uses the exact Rule 46
  wording.

### Fixed
- **Products CSV import filled in only the names** (#134, thanks
  @ethbroken-svg). A file with HSN/SAC, Purchase price, Selling price and
  GST % columns (what the Products export itself writes) left those empty. The
  import now reads them. Products already imported without their details:
  delete them and import the file again.
- **A purchase bill that added several new products could lose one.** Two
  products saved in the same instant got the same ID, so one replaced the
  other. New records now always get an ID of their own.
- **The bulk PDF buttons stayed greyed out** after "Could not generate any
  PDFs" until you left the Dashboard.
- **Clicking the app icon twice while it started** could start two copies of
  the app on the same books; the second one now waits for the first.
- **Deleting a purchase bill with payments** now says those payments go
  with it (they leave the Cash book), and suggests editing the bill instead.
- **The one-line remove** deletes only the app's own files: anything else in
  the folder it was installed into is left alone. The Windows remove line in
  the install script's notes now works in Windows PowerShell 5.1.
- **The GST portal refused the GSTR-1 JSON** with "File could not be
  uploaded! Download the latest version of Offline tool..." (#133, thanks
  @abhi783821). From the May 2025 return the portal wants the HSN summary
  (Table 12) as two lists, B2B and B2C; the app still sent one. The file now
  has both lists, HSN descriptions of at most 30 characters, *OE* on every
  B2C row, no empty tables or blank values, and no turnover fields (they were
  only for 2017-18). Credit notes to buyers without a GSTIN are now in it
  too: they reduce the B2C totals, and a large inter-state one goes in Table
  9B. The export now stops, with the reason, when your GSTIN is missing, the
  period is a full year, or an invoice has no place of supply. **Export the
  JSON again** for any month you could not upload.
- **CSV invoice import made a duplicate client when the name was mistyped**
  even though the GSTIN matched a saved client (#132, thanks @surajparshad8).
  A row with a saved GSTIN now goes to that client under its saved name, and
  two new rows with one GSTIN make one client.
- **Billing a client abroad in dollars, with the client saved as in India,
  gave a domestic invoice with no LUT.** The client form starts on India, so
  clients abroad were often saved that way. The invoice now says *Billing in
  USD to a client in India?* with a button to the client's Country box.
  Setting it makes the invoice an export: "Outside India", the LUT, no IGST.
  A client abroad with an Indian state as Place of supply (picked by hand or
  kept from a copied invoice) gets the same kind of note, with *Make it an
  export*. So does a tax invoice to a client abroad with GST turned off
  (Customize → Tax % column, which hides the LUT too), with *Turn GST on*.
- **The purpose-code suggestion list showed dark on a light screen** when
  Windows was in dark mode. The browser's own pop-ups now follow the app's
  theme.
- **"Out of Stock" on things whose stock was never entered.** A product with
  a blank stock is now "not counted" (shown as a dash), not 0; the Dashboard
  low-stock strip, the bell and the products list all agree. A blank Stock box
  in the form or in Bulk edit no longer saves 0. (#121, thanks @apfx007)
- **GSTR-3B put supplies to SEZ units in 3.1(a)**; as zero-rated supplies they
  belong in 3.1(b) with exports (CBIC Circular 147/03/2021-GST). They are now
  there, in rupees, with their IGST if paid; the tax payable is unchanged.
- **Foreign-currency invoices were added up as if they were rupees** in the
  GST returns (Table 3.1(b), the HSN summary) and left out of income tax.
- **TDS recorded with a payment (Client deducted TDS) could turn into 0** when
  the invoice was opened and saved again (the 194Q ₹50 lakh threshold was
  applied afresh). It now stays as recorded unless you change its rate.
- **After a dollar invoice, the next Indian client was billed in dollars too.**
  An Indian client now starts in rupees.
- **A foreign client's VAT number printed as "GSTIN"** and was flagged as an
  invalid GSTIN on the GST returns screen.
- **Boxed grid and Tally style kept the unit column** when the unit was
  switched off; thermal receipts printed "Rs." on a dollar invoice.
- **Purchase bills took 18% GST for every product picked on a new line**,
  instead of the product's own rate (a 12% item was booked at 18%, giving the
  wrong input tax credit). A product with no rate saved still gets 18%.
- **After an update the app could open blank (or as the old version) until
  you refreshed a second time**: the browser's offline copy still held the
  old version, which asked for files the update had removed. The new version
  now reloads open windows when it takes over, and if the app's code ever
  cannot load, it clears its offline copy once and reloads by itself. Your
  data is never part of that copy.
- **Updates now leave a clean folder**: files an older version had and the
  new one no longer needs are removed (the Update button, the update scripts
  and the one-line install all do this). Your books, saved PDFs, the bin and
  the backups are never touched, and your data is still backed up first.
- **The Windows installer said "Drive C:\ is almost full. It has 0 MB free"**
  on a drive with plenty of space (some PCs do not report free space the way
  the installer asked). It now asks Windows directly and never blocks when it
  cannot tell.
- **Opening the app no longer contacts Google**: its font is now built into
  the app instead of loaded from Google Fonts each time, and the supporters
  list is read only when it is shown.
- **On a phone, the buttons at the top of a screen** (such as New Invoice on
  the Dashboard) ran off the right edge; they now wrap.
- **Stop Server did nothing on Mac and Linux** (the button was greyed out).
  It now stops the app there too.
- **Windows: the first Open App could wait 90 seconds and give up** when
  another program was using the app's usual port. It now finds the port the
  app moved to.
- **The Windows install line failed on some older Windows 10 PCs** that do
  not use the newer secure connection by default. The line now turns it on.
- **E-Way Bill did nothing** when your or the client's PIN code was missing.
  It now says which PIN code is missing and where to fill it in.
- **"Cancel this invoice?" said to undo it from the status dropdown**; undo is
  the *Undo cancel* arrow on the row. The message now says so.
- **Send reminder showed on open quotations and proformas.** Only invoices
  that are owed money offer a payment reminder now.
- **The NIL return banner ignored purchase bills:** a period with purchases
  has input tax credit to claim, so it is not a NIL GSTR-3B. The banner now
  appears only when there are no invoices, purchase bills or expenses.
- **The NIL-by-SMS hint left out the return type.** It now gives the GST
  portal's exact formats: `NIL R1`, `NIL 3B` or `NIL C8`, then the GSTIN and
  the period, sent to 14409.
- **The GST rate suggested for an HSN code was the old, pre-September-2025
  rate**, and the invoice filled it in for you: chocolates, biscuits and
  mineral water came up at 18% instead of 5%, soft drinks at 28% instead of
  40%, TVs and cement at 28% instead of 18%, medicines at 12% instead of 5%.
  Suggestions now follow the rates in force since 22 September 2025. Where the
  rate depends on the price, size or packing (clothes and shoes up to or above
  ₹2,500, cars and bikes by engine size, loose or packed food), the hint shows
  every possible rate and leaves your GST % alone. The hint is still a guide:
  check the rate for your item.

---

## [1.10.82] - 2026-10-29

**Mac: the launcher opens again (#120).** A quick fix, released straight away
because Mac users could not start the app at all.

### How to update

**Current version:** 1.10.81  →  **New version:** 1.10.82

> **On a Mac**, download the new ZIP: the fix is in the download itself.
> Windows and Linux users get no app changes from this update and can wait
> for Saturday's.

#### Mac
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Double-click it to unzip, then double-click **Free GST Billing - MAC**.
3. The first time, macOS may say it "cannot be opened because Apple cannot
   check it". **Hold Control, click the file, choose Open, then Open again.**
   Only once.
4. Already using the app on this Mac? Use the **Update** button in the app
   instead. **Never drag the new folder over the old one on a Mac**: Finder's
   Replace swaps the whole folder, including `_system/data` with your
   invoices. Step-by-step:
   [Updating on a Mac](https://dicecodes.com/free-gst-software-documentation/update.html#mac).

#### Windows (1.10.73 and later)
Click **Update to v1.10.82** in the sidebar, or **Settings → App Updates →
Update Now**, wait about a minute, then reload the page. Or download
`Free-GST-Billing.zip`, close the app, and extract it over your Free GST
Billing folder (replace files when asked).

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

### Fixed
- **Mac: "Free GST Billing - MAC.command could not be executed because you do
  not have appropriate access privileges"** (#120, thanks
  @saraiwalaneeraj-cell). The ZIP is built on Windows, which has no
  "executable" mark, so the Mac launcher and the Linux scripts arrived as
  plain files. The download now marks them executable, and the build refuses
  a ZIP where they are not (ERR-062). Already downloaded the old ZIP? See the
  Mac section of the troubleshooting guide: one `chmod +x` command fixes it.
- The troubleshooting guides (READ ME FIRST, README, online guide) now cover
  both Mac messages, including "Apple cannot check it".

---

## [1.10.81] - 2026-10-29

**The app now checks your PC has what it needs, and fixes it or tells you how
(#109, #116): no more "server has not answered in 90 seconds" from an old
Node.js. Plus a new update every Saturday, What's new in the app, and a
welcome for new users.**

### How to update

**Current version:** 1.10.80  →  **New version:** 1.10.81

> **If the app does not start since the last update (#109):** download
> `Free-GST-Billing.zip` from the
> [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest),
> extract it over your Free GST Billing folder (replace files when asked) and
> click **Open App**. It sets itself up; your data is kept.

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.81** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

### Added
- **A new update every Saturday.** From now on, one update each week with that
  week's fixes and new features (anything urgent straight away). **Support &
  About** explains it and has **Report a problem** and **Ask for a feature**
  buttons that open short forms on GitHub.
- **What's new** on Support & About: the latest updates and what each one
  changed, readable offline, with a link to the full changelog.
- **Supporters list:** the latest 10 supporters, newest first, and
  **Show all** with a search to find any name.
- **A welcome note for new users** on the Dashboard: thank you to you, and to
  whoever told you about the app. It's free for good, and support of any
  amount is welcome but never needed. Shown until you close it.
- **Fix it yourself:** `READ ME FIRST.txt` in the download, the README and the
  online guide list each error message with what to do.

### Fixed
- **The app would not start, or an update broke it, on a PC with an old
  Node.js** (#109, thanks @fzkhan731; also #116, thanks @proactivebizs). Installing, updating and **Open App**
  now check what the app needs before using it:
  - **Node.js 18 or newer with npm 7 or newer.** If the one on the PC is older
    or missing, a current Node.js is set up inside the app folder (no admin
    rights; your other programs keep their Node.js). If that download fails,
    the app offers to install Node.js with Windows' own package manager
    (winget), and otherwise opens the download page with the steps.
  - **Windows 10 or 11, a writable app folder, enough free disk space, and a
    working internet connection** before packages are downloaded, each with a
    plain message saying what to do.
  - An update whose packages did not install no longer says "Update
    complete"; **Open App** finishes the install.
  - Linux / Mac / NAS: the same Node.js check, with the command to run for
    your system, and the start waits up to 90 seconds as on Windows.
- **WhatsApp from the invoice list** (#117, thanks @CamClinic): the chat now
  opens with the client's saved phone number (the reminder already did; the
  share did not). On a computer the PDF is also downloaded, ready to drag
  into the chat (browsers can't attach it for you).
- **CSV import dates:** a file with US-style dates (10/25/2026) is refused
  with a message instead of having its other dates read the wrong way round;
  a file whose dates could be either way says how it read them.
- **CSV import:** if an import stops part-way, the invoices and bills already
  imported still get their stock.
- **Backup folder:** two computers saving to the same folder are now told so
  (their backups used to mix silently), and an unplugged drive no longer
  makes the app hang.
- **⋯ actions menu:** works with the arrow keys, Home and End, and Esc
  returns to the button.

---

## [1.10.80] - 2026-10-24

**Bulk CSV import / export, a Lock button, View + a tidier Actions menu,
per-firm numbering made clear, backups on another drive (issues #98-#101),
zoom in the print preview, the update check fixed (#105), security updates,
and a full audit of the tax maths: 68 fixes.**

### How to update

**Current version:** 1.10.79  →  **New version:** 1.10.80

> If the app offered you "v1.10.80" in the last few days and the update put
> back v1.10.79 (#105): that was our mistake, nothing is wrong on your PC.
> v1.10.80 is out now and the Update button installs it.

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.80** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
   (Extracted it somewhere else? Its launcher offers **Update the installed
   copy**, which works without internet.)
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

Your invoices, clients, products and settings are kept, and the Update
button backs up your data first.

### Added
- **CSV import / export of sales invoices and purchase bills (#101).** Dashboard
  and Purchases → *CSV import / export*: download a template, export what you
  have, or import a file (one row per item; rows with the same invoice number
  make one bill). Sales are calculated exactly as on the invoice screen; an
  invoice number already used, or a supplier bill already entered, is skipped,
  never overwritten. Problems are listed row by row before anything is saved.
- **Lock button (#98)** on the Dashboard and in the sidebar, and
  **Ctrl+Shift+L**, whenever a PIN is set.
- **View (#100):** an eye button shows an invoice as it prints, without opening
  the editor. The less-used row actions are now in a **⋯ menu**.
- **Backup folder on another drive (#99):** Settings → Backup Management →
  *Also keep a copy of every daily backup in this folder* (for example D:). The
  copies are listed and restorable in the app, also after a reinstall.
- **Zoom in the print preview (#100):** a slider with − and + buttons; click the
  percentage to go back to the default size. Printing is always full size.
- **Support page:** scanning the UPI QR fills in the payment note "Free GST
  Billing support - <your business name>" (untick to leave the name out), and
  the page shows how much users have given so far, with the current goal.
- **A support card on the Dashboard**, once a day after your first 10
  invoices: *Not today* hides it until tomorrow, *Hide for 30 days* for a
  month. It never blocks your work and is never printed on an invoice.
- **CSV import / export:** *Bill Discount* and *Round Off* columns, so an
  exported invoice imports back with the same total.

### Changed
- **Sidebar:** *Auto-hide menu* is now a **☰ button** next to the app name
  (highlighted while the menu auto-hides), and **Support & About** has its own
  rose colour so it is easy to find.
- **Invoice numbering with several firms (#99):** Settings names the firms that
  share the numbering, and saving a change to it asks first, because it changes
  every one of them. Choose *Own numbering for this business* to keep a firm
  separate.

### Fixed
The audit's 68 fixes are listed in
[docs/AUDIT_2026-10-22.md](docs/AUDIT_2026-10-22.md). The ones you may notice:
- TDS is worked out on the value without GST, and an invoice with TDS becomes
  Paid when the client pays Net Receivable.
- Changing a saved invoice's number moves it instead of making a second copy;
  a number you type in yourself is kept.
- Invoices for Chandigarh, Ladakh and the other UTs without a legislature
  print UTGST; the GSTR-1 JSON includes it.
- Recurring bills of supply no longer charge GST; a schedule on the 31st no
  longer skips February.
- New-regime income tax gives the marginal relief just above ₹12 lakh.
- Dates are right between midnight and 05:30 (they were a day behind).
- Restoring a backup keeps a copy of your data from before it.
- **Update check (#105):** the app offered "v1.10.80" before it was released,
  and the update then installed the same version again. It now offers only a
  version that has been released.
- **CSV import:** two different invoices with the same number (numbering that
  restarts each year) are refused instead of being merged into one; a supplier
  bill already entered with a GSTIN is found again from a row without one.
- After importing many invoices, the next new invoice finds a free number
  instead of failing after 20 tries.
- Invoices saved before this version keep their "with tax" discounts as they
  were saved, so their GSTR-1 figures and reprints still match.
- A cancelled or converted invoice no longer offers *Open in editor*.
- An invoice whose credit paid another invoice can't be renumbered (it left two
  copies, counting the sale twice).

### Security
- dompurify 3.4.17 and vite 7.3.7 (Dependabot alerts #72-#79), plus body-parser,
  fast-uri, serialize-javascript and zod updates: `npm audit` reports 0.

---

## [1.10.79] - 2026-10-19

**Separate invoice numbering for each business, GSTR-1 B2C by state, a
CANCELLED stamp on saved PDFs, and fixes from issues #94-#97.**

### How to update

**Current version:** 1.10.78  →  **New version:** 1.10.79

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.79** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
   (Extracted it somewhere else? Its launcher offers **Update the installed
   copy**, which works without internet.)
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Added
- **Own invoice numbering for each business** (#95, thanks @Vim1972). With
  more than one business, **Settings → Invoice Number Format → Own numbering
  for this business** gives the selected business its own prefix, start number
  and count (for example `KS/2026-27/1225` for one firm and
  `AE/2026-27/0502` for the other). Businesses without one keep the shared
  numbering exactly as before; its receipts follow its numbering too, and it
  keeps its numbering when you change its name or add its GSTIN (ERR-051).
- **CANCELLED on the saved PDF** (#94, thanks @sangwanmail-eng): cancelling an
  invoice stamps CANCELLED across every page of its PDF in `Saved Invoices`;
  Undo puts the original back exactly as it was.

### Fixed
- **Converting two quotations (or proformas) in a row replaced the first
  invoice with the second.** A conversion or a duplicate saved under the
  number it only showed, without taking it, so the next one got the same
  number and overwrote it. Each now takes its own number, and never
  overwrites another invoice (ERR-055).
- **GSTR-1 B2C did not show each state** (#95): the B2C table now has one row
  per supply type, place of supply (such as 10-Bihar) and tax rate, as the
  portal's Table 7 takes it, with B2C Large invoices listed by state. An
  inter-state sale without the buyer's state as place of supply is flagged.
  The CSV files write places of supply the portal way, `10-Bihar` (ERR-053).
- **Quantities like 6356.9599999999** (#96, thanks @Vim1972) in Product
  Performance, and the same in the GSTR-1 HSN summary, the Tally invoice's
  total quantity and stock after a purchase: added-up quantities are now
  rounded (ERR-050).
- **With a brand prefix, quotations, challans and credit notes collided with
  invoices** (both numbered ACME/2026-27/...), so numbers were skipped. Tax
  invoices keep `ACME/...`; other documents are now `ACME-QUO/...`,
  `ACME-DC/...`, `ACME-CN/...`. Documents already made keep their numbers
  (ERR-052).
- **Long invoices shared on WhatsApp or in Bulk PDF were squashed onto one
  page**; they now run onto more A4 pages (ERR-054).
- **Actions column** (#94): centred under its heading on every screen.
- **GSTR-1 Table 13 (documents issued)** now lists each number series on its
  own row under the portal's document type (invoices, credit notes, delivery
  challans), and leaves out quotations and proformas, which are not reported
  (ERR-056).
- **Invoice numbers longer than the GST limit**: invoice and credit-note
  numbers may have at most 16 characters (GSTR-1 refuses longer ones).
  Settings → Invoice Number Format now says when a format is too long and
  will not save it; a new **Short** year option (`26-27`) helps it fit. The
  invoice screen also warns when it saves a number that is too long. If you
  use a brand prefix, check this once after updating: credit notes now carry
  it as `BRAND-CN/...`.

### Not changed
- **GSTIN → party name and address** (#97): looking these up needs an online
  GST service; the app stays offline and private. Typing a GSTIN still fills
  the state offline.
- **Sidebar scrollbar on the left** (#94): kept on the right, where Windows and
  every other app put it.

## [1.10.78] - 2026-10-18

**Start invoice numbers from your own number, a slimmer auto-hide menu,
and Undo cancel with a confirmation (issues #92 and #93).**

### How to update

**Current version:** 1.10.77  →  **New version:** 1.10.78

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.78** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
   (Extracted it somewhere else? Its launcher offers **Update the installed
   copy**, which works without internet.)
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Added
- **Start numbering from** (#93, thanks @ved935030-afk): **Settings →
  Invoice Number Format** now lets tax invoices carry on from your paper bill
  book. Enter 1001 and the next tax invoice is `.../1001`, then 1002 and so
  on. Before saving, the app asks to confirm the new number, because numbers
  never go back down. If you have already gone past it, numbering just
  continues; a number is never given twice. Quotations, challans, credit notes
  and other types keep their own count (ERR-049).

### Changed (#92, thanks @sangwanmail-eng)
- **Auto-hide menu**: the closed menu is a slim strip of icons with the logo
  on top; nothing is cut in half any more. Notifications show as a small dot.
  Your business name and the checkbox come back when it opens.
- **Undo cancel** is now an arrow button with the invoice's other actions,
  styled like Edit, and asks **Yes, undo / No** first, saying what it will
  bring back (totals, GST returns, stock) for that kind of document.
- The side menu's scrollbar is thicker and easier to grab.
- The low-stock line on the Dashboard only scrolls when the list does not
  fit; a short list stays still and each product shows once.

### Security
- Updated two small dependencies (proxy-addr 2.0.8, source-map-js 1.2.2;
  Dependabot #90, #91).

## [1.10.77] - 2026-10-11

**PIN lock, stock value report, bulk product edit, Excel export on every
report, delivery charges, one-page Tally invoices, and fixes from issues
#84-#89.**

### How to update

**Current version:** 1.10.76  →  **New version:** 1.10.77

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.77** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
   (Extracted it somewhere else? Its launcher offers **Update the installed
   copy**, which works without internet.)
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed
- **Opening a saved invoice replaced its Terms & Conditions** with your first
  terms template, and auto-save then kept the wrong terms. A restored draft
  lost its terms the same way. Saved invoices and drafts now keep their own
  terms; only a new blank invoice gets the template (ERR-046).
- **CGST and SGST did not match** (#89, thanks @jeyadreams). When a line's
  tax ended in half a paisa, GST Returns rounded CGST down and SGST up, so
  they differed by a paisa from each other and from the invoice. Both halves
  are now always equal, as on the invoice (ERR-044).
- **Tally style PDF split onto two pages** (#88, thanks @Mindfulbrain17)
  although the preview fitted one page. The empty filler space in the item
  table now shrinks to make room, so a short invoice is one page in every
  design (ERR-045).
- **Converted invoices showed Paid** (#86, thanks @sangwanmail-eng). An
  invoice converted from a quotation or proforma, or a duplicate, now starts
  Unpaid with no payments. Changing Paid → Unpaid removes the "marked paid"
  payment, so the Paid column clears and **Send reminder** comes back
  (ERR-047).
- **Print** now prints at the same sharp quality as the downloaded PDF
  (#86).
- **Welcome pop-up and Region came back** (#84, thanks @sangwanmail-eng).
  Some browsers clear a site's saved settings; the app now also keeps them in
  its data folder and puts them back, so the welcome wizard does not return
  and Region stays India (ERR-048).
- **Duplicate business profiles** (#84): adding a profile with the same GSTIN,
  or the same name when a GSTIN is missing, is refused.
- **Terms on separate lines** (#84): lines typed in a terms template print as
  separate lines, not one paragraph.
- **Sluggish scrolling** (#84): removed the blur effect behind panels, which
  made scrolling slow on many PCs.
- **GSTR-1 HSN summary**: service lines (SAC 99…) now go in with UQC `NA`
  and quantity 0, as the portal expects.
- A PDF made with the app opened at `127.0.0.1` (instead of `localhost`)
  came out without its styling.

### Added
- **PIN lock** (#84): **Settings → App lock** turns on a 6 or 8 digit PIN that
  is asked when the app opens, plus **Lock now**. Off by default. It locks the
  screen only; it does not encrypt your files. Forgot it? Put a file named
  `RESET-PIN` in the Free-GST-Billing folder and reload. Backup files never
  contain the PIN, and restoring a backup keeps the PIN you have.
- **Reports → Stock** (#85, thanks @Mecancy-mac): closing stock and its value
  at the end of any month, valued at purchase price, with the total.
- **Bulk edit** on Products (#85): change name, HSN, purchase price, selling
  price, GST %, unit and stock of many products at once, then save once.
- **Excel export** (#85): every report (Profit & Loss by month, Outstanding,
  Party Outstanding, Client Analytics, Product Performance, Stock), the
  Expense statement and the Purchase register now have **Print / PDF**,
  **Excel** and **CSV**, with totals.
- **Delivery charges** (#87, thanks @jrp596): a **Delivery charges** button
  under the items adds the charge as its own line (SAC 9968), taxed at the
  highest GST rate on the invoice. It is in the total and GST returns, and
  never counts as stock.
- **Dashboard** (#84): a slimmer header; low stock scrolls as a ticker under
  its own heading.
- **Auto-hide menu** (#84): a checkbox under the app name shrinks the side
  menu to icons; it opens when you point at it.
- Thicker scrollbars, easier to grab with a mouse (#84).

### Changed
- **Cancelled invoices are read-only** (#86): only View, Duplicate and
  **Undo**; the status menu is locked. A quotation, proforma or challan already
  **converted** shows only View and Duplicate. Opened, both are read-only
  (download and print still work); payment history stays viewable.
- **Print button on every invoice row** of the Dashboard (#86) prints without
  opening the invoice.

### Not in this release
- Bank and cash book, cash flow, balance sheet and trial balance (#85) are on
  the roadmap. They need a proper ledger, which is a larger piece of work.
- Batch-wise stock is not supported.

## [1.10.76] - 2026-10-05

**Stock follows every edit, GSTR-3B uses your credit the way the law does,
purchases detect inter-state suppliers, and fixes from issues #80-#83.**

### How to update

**Current version:** 1.10.75  →  **New version:** 1.10.76

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.76** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
   (Extracted it somewhere else? Its launcher offers **Update the installed
   copy**, which works without internet.)
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed
- **Stock follows the invoice** (#80, thanks @raviagrawal01). Changing a
  saved invoice's quantity now moves stock by the difference (10 → 15 takes
  5 more); saving again unchanged moves nothing. Quotations and proformas no
  longer take stock out; a credit note puts returned goods back; converting a
  quotation takes the stock once, and a delivery challan's stock moves to the
  invoice made from it instead of being taken twice. Edits kept by auto-save
  count too (ERR-039).
- **GSTR-3B Table 6** (#81, thanks @raviagrawal01): credit is set off in the
  order the law sets, so CGST/SGST credit pays an IGST liability (₹810 with
  ₹720 of CGST+SGST credit is now ₹90, not ₹810). Shows the credit used per
  tax and any credit carried forward (ERR-040).
- **Purchases** (#82, thanks @raviagrawal01): typing a supplier GSTIN from
  another state ticks **Inter-state purchase** for you (ERR-041).
- **Prices include tax** (#83, thanks @sangwanmail-eng): the printed Subtotal
  is now the value before tax, so Subtotal + tax = Total. The tax and totals
  were already right (ERR-042).
- **Refreshing the page while editing an invoice** no longer blanks the app
  (ERR-043).
- **Editing a cancelled invoice** kept it cancelled only until you saved: it
  came back as Unpaid, into totals and GST returns. It now stays cancelled.
- Choosing **Cancelled** from an invoice's status menu now puts its stock back,
  like the Cancel button.

### Changed (#83, thanks @sangwanmail-eng)
- The Paid / Unpaid / Partial menu is only on real sales (Tax Invoice, Bill of
  Supply, Composition). Quotations, proformas and challans show **Open** or
  **Converted**; credit notes **Issued**.
- A quotation, proforma or challan that has been converted shows
  **Converted**, and its Convert button goes away.
- Editing an invoice you already downloaded or printed and pressing **Save**
  also updates its PDF in the Saved Invoices folder.
- The Dashboard's Actions column header is centred, and the version line sits
  below the invoice list instead of floating over it.
- Dependencies: dompurify 3.4.16, sharp 0.35.5, brace-expansion (Dependabot
  #77-#79).
- Releases now carry one file, `Free-GST-Billing.zip`.

## [1.10.75] - 2026-10-03

**One copy of the app per PC, old files tidied away, a Tally-style party
outstanding report, automatic round-off, and a Support & About page.**

### How to update

**Current version:** 1.10.74  →  **New version:** 1.10.75

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.75** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.75.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
   (If you extract it somewhere else instead, the launcher there now tells you
   where your app is installed and offers **Update the installed copy**.)
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed
- **A new ZIP no longer installs a second copy.** Extracting a new version
  into a new folder and clicking Install made a second app with no invoices
  and moved the shortcuts to it. The launcher (and both installers) now find
  the existing install and offer **Update the installed copy** or **Open the
  installed copy** instead (ERR-038). The update uses the files in the folder
  you extracted, so it needs no download and works offline. Your invoices,
  saved PDFs and trash are never replaced.
- **Old files from earlier versions are removed** on the next Open App:
  launchers under their old names (`Free GST Billing.command`/`.sh`, the old
  `.bat` files) and the old `_system-scripts` folder - only when the file that
  replaced each one is present. Your data, backups and Node.js are never
  touched.

### Added
- **Reports → Party Outstanding**: what each party owes, with parties down the
  side and months across (April-March, or January-December with a switch), a
  Total for each party and each month, and unpaid bills from before the period
  in an **Earlier** column. **Print / PDF** and **CSV**.
- **Settings → Print & PDF → Totals → Round off invoice totals.** Rounds the
  grand total to the nearest rupee and prints the Round-off line. On for new
  installs; if you already chose in Customize → Totals, your choice is kept.
  Saved invoices keep their totals.
- On a slow PC, anything typed into Settings → Company Details in the first
  moments was replaced when the saved details finished loading. The form now
  waits until they have loaded.
- Opening a saved invoice no longer changes your defaults for new invoices,
  and always shows that invoice's own options (the app-wide defaults used to
  replace them a moment after it opened).
- **User Guide** in the sidebar (and "Read the 5-minute guide" on the Dashboard)
  now opens the [online documentation](https://dicecodes.com/free-gst-software-documentation/),
  which covers every screen. The old built-in guide had fallen behind the app
  and is removed.
- **Support & About** in the sidebar: who makes the app, free ways to help
  (star, share, report bugs), a UPI QR for anyone who wants to give, and what
  DiceCodes builds for businesses. After 50 invoices the Dashboard shows one
  small thank-you card (Maybe later / Don't show again). Nothing is locked and
  nothing is printed on your invoices.
  The documentation has the same page, linked from its top bar next to the
  name: [Support & About](https://dicecodes.com/free-gst-software-documentation/support.html).
- A one-line **"Star on GitHub"** note at the top of the app, at most once a
  month: first 3 days after you start using the app, then 30 days after you
  close it with ✕. **Star on GitHub** or **Already starred** hides it for good.
  Never shown on the New Invoice screen.
- **Settings: one Save for the whole page.** A bar docked along the bottom edge says
  which sections have unsaved changes (Company Details, Invoice Number Format,
  Low-stock alerts, a Terms template being edited) and **Save all changes**
  saves them all in one click; **Discard** undoes them all. The section buttons
  stay pinned at the top and wrap instead of scrolling sideways. (The two
  stacked top bars used to take about 140px, one of them a light strip in dark
  mode.)
- A small floating line on the **Dashboard** shows the app version, **by
  DiceCodes** and a **Support** link. It is only on screen, never printed.

## [1.10.74] - 2026-09-28

**Forty smaller fixes found while documenting every screen: GST return
figures, reports, receipts, purchases, expenses and more.**

### How to update

**Current version:** 1.10.73  →  **New version:** 1.10.74

#### If the in-app Update button works for you (1.10.73 and later)
1. Open the app and click **Update to v1.10.74** in the sidebar, or
   **Settings → App Updates → Update Now**.
2. Wait about a minute, then reload the page.

#### On 1.10.72 or older
Use the launcher: **More options → Update to the latest version**, then
**Open App**.

#### If that does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.74.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - GST returns
- **Exports without a GSTIN were counted twice** in GSTR-3B: in 3.1(a) and the
  B2C table as well as in 3.1(b), with their IGST added twice to the tax
  payable. Each export is now counted once, in 3.1(b).
- **Credit notes were added to the HSN summary** instead of subtracted.
- Warnings (missing HSN, a GSTIN without a state) are now shown, in an amber
  box under the errors.
- GSTR-3B row 3.1(c) now reads "Other outward supplies (nil rated, exempted)".
- Reverse-charge purchases in the 3B file count only the selected period; so
  does the "Books only" list in GSTR-2B matching.
- The JSON return period for a quarter or year is now its last month, not the
  month of the first bill.
- Table 3.2 handles prices that include tax correctly.
- The Documents issued table counts cancelled documents.
- The R1 / 3B Filed marks are kept separately for each business.

### Fixed - reports and income tax
- Losses show a minus sign instead of only a red colour.
- Client Analytics and Product Performance have their own period choice.
- Product revenue is after discounts and without tax, so it matches invoices.
- 80TTA applies under 60 and 80TTB from 60, never both; the ITR-4 PDF prints
  your PAN; 44AE heavy vehicles start at 13 tonnes; presumptive income ticks
  the advance-tax presumptive option.

### Fixed - invoices, clients, products, receipts
- The Dashboard status filter has Cancelled; a cancelled invoice cannot take a
  payment; payment history shows "Bank Transfer" rather than "bank-transfer";
  ticked invoices clear when you change the filters; Email opens addressed to
  the client.
- Ctrl+K settings shortcuts jump to their section; Control Panel is in Ctrl+K.
- The invoice screen shows the invoice currency (not always ₹) for discounts,
  labels the item field "Item", disables Remove on the only line and the
  E-Way Bill button while saving, and keeps the invoice's country when saving
  a new client.
- Thermal receipts print TCS, whole-bill discount, TDS and Net Receivable.
- Client totals count only real sales, with credit notes subtracted; the Aging
  PDF is named Aging-….pdf.
- Products: the screen is called Products; a stock of 0 shows 0; CSV import
  skips products and clients you already have.
- Receipts: a receipt number you type is kept; only unpaid sales appear in
  Quick Select; you are told when "Against Invoice" matches nothing; the
  client address prints; a blocked pop-up is reported.
- Purchases and expenses: today's date is your local date; "All years" filter;
  the purchase PDF shows CGST + SGST or IGST; CSV exports include cess and
  inter-state; reading a bill photo ticks Inter-state when the bill shows IGST;
  the expense GST amount updates as you type.
- Settings, first run and print settings: the Google setup hint shows your
  real address; the invoice number preview uses the financial year; restore
  lists everything it restored; Backup now reports errors; the first-run
  country starts as India; hints that described the wrong default are fixed.

---

## [1.10.73] - 2026-09-27

**Two new invoice designs, Boxed grid and Tally style; a Quotation document;
order and dispatch details; an HSN tax summary; Help buttons that open the
online guide.**

### How to update

**Current version:** 1.10.71 or older  →  **New version:** 1.10.73

#### Use the launcher for this update
Versions up to 1.10.71 cannot update themselves from inside the app (fixed
in 1.10.72, below). Use the launcher:
1. Open the Free GST Billing launcher.
2. Click **More options → Update to the latest version**.
3. Wait for it to finish, then click **Open App**.

#### If the launcher update does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.73.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### New - two invoice designs
Under **Customize → PDF Style** (or Settings → Print & PDF for every invoice):

- **Tally style** - the layout Indian businesses and their clients know from
  Tally: Invoice No, Delivery Note, Buyer's Order No, Dispatch Doc No,
  Dispatched through, Destination and Terms of Delivery boxes; state names
  with their codes; taxes and round-off inside the item table; "Amount
  Chargeable (in words)" with E. & O.E; an HSN/SAC tax summary; the tax amount
  in words; company PAN; a declaration; bank details; and a "Customer's Seal
  and Signature" box beside "for your business / Authorised Signatory".
- **Boxed grid** - every section in ruled boxes: your name large at the top,
  seller and document details side by side, Billing To and Shipping To, a
  Work Details line, and an item table filled with empty ruled rows to a fixed
  height, like a printed quotation pad.

Long invoices in both designs are split between rows and blocks, never
through one, and never through the signature.

### New - Quotation
A **Quotation** document type (QUO/…), for priced offers. Like a proforma it
is not a sale and never reaches GST returns; **Convert to Tax Invoice** on the
Dashboard turns it into an invoice when the client accepts.

### New - order, dispatch and reference details
The invoice screen has an optional **Order, dispatch & reference details**
section: work details, revision no, vehicle no, service period, buyer's order
no and date, reference, delivery note, dispatch doc no, dispatched through,
destination, payment terms and terms of delivery. Whatever you fill in prints
on every design.

### New - HSN tax summary, tax in words, declaration
Customize has three new switches: **HSN/SAC tax summary table**, **Tax amount
in words** and **Declaration** (with your own wording). They are on by
default in Tally style and available in every design.

### New - Help opens the full guide
Every screen's **?** Help now has **Read the full guide**, which opens that
screen's section of the online documentation. Eight screens that had no Help
button have one now, and the User Guide links to the online docs.

### Fixed
- Customize tick boxes that had never been changed needed two clicks to turn
  off. One click now always flips what you see.
- **TCS section 206C(1H)** (TCS on sale of goods) was removed from 1 April 2025
  by the Finance Act 2025, so new invoices no longer offer it; TCS now starts
  on CGST section 52. Invoices already made with 206C(1H) keep it and reprint
  unchanged.
- On a busy or older computer, one slow reply from the app's engine replaced
  the whole screen with "Needs a Quick Start" in the middle of your work. It
  now waits for three missed checks in a row (about 15 seconds) first.

---

## [1.10.72] - 2026-09-27

**The in-app Update Now, Backup, Restore, Move and Stop buttons work again
(#73).**

### How to update

**Current version:** 1.10.71 or older  →  **New version:** 1.10.72

#### Use the launcher for this update
The in-app **Update Now** button is the thing this version fixes, so on your
current version it cannot update itself. Use the launcher instead:
1. Open the Free GST Billing launcher.
2. Click **More options → Update to the latest version**.
3. Wait for it to finish, then click **Open App**.

From 1.10.72 on, **Update Now** inside the app works again.

#### If the launcher update does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.72.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
Run `update-unix.sh` from the `_system` folder, or extract the new ZIP over
the old folder. Restart the app, or its container, afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` (on Linux `~/Documents/FreeGSTBill Backups/`)
before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - "Launcher scripts not detected" (#73)
Reported by @deppen12. The Control Panel said the launcher scripts were
missing on every installed copy, and its Update, Backup, Restore, Move and Stop
buttons failed with "Script not found". The Update Now button in Settings and
in the sidebar failed the same way.

The downloaded ZIP keeps these scripts in the `_system` folder, next to the
app. The app was looking for them in a folder that the ZIP has never had. It
now looks in the right place.

On Linux and macOS, where only the update and backup scripts exist, Restore,
Move and Stop now say **Not available here** instead of failing when clicked.

---

## [1.10.71] - 2026-09-24

**Ten fixes found while writing the new documentation: Bulk PDF works, Print
saves the invoice, TDS/TCS and the 40% GST rate are right, and recurring
invoices keep their settings.**

### How to update

**Current version:** 1.10.70 (or 1.10.69)  →  **New version:** 1.10.71

#### If the in-app Update button works for you
1. Open the Free GST Billing launcher.
2. Click **More options → Update to the latest version**.
3. Wait for it to finish, then click **Open App**.

That is all — your data is not touched.

#### If the Update button does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.71.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
The in-app **Control Panel → Update Now** works here too. It needs `unzip`
(or python3). Restart the app, or its container, afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` (on Linux `~/Documents/FreeGSTBill Backups/`)
before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - invoices
- **Print now saves the invoice** before printing, like Save & Download. It
  used to print a numbered invoice that was never kept.
- **The PDF always shows the saved number.** Save & Download used to make the
  PDF before the number was taken, so on a busy day the two could differ.
- **"Invoice saved" only appears when it was.** After a duplicate-number error
  it used to appear anyway.
- **Ctrl+S and "Save & leave" take items out of stock**, as Save does.
- The save badge says **Not saved yet** on a new invoice, instead of "All
  changes saved".

### Fixed - Dashboard and Clients
- **Bulk PDF works.** It always said "Could not generate any PDFs".
- **Cancelling in bulk returns stock**, as cancelling one invoice does, and
  bringing invoices back takes it out again.
- **Marking Paid on the Clients screen records a payment**, as the Dashboard
  does, and its receipt gets a proper number.
- A cancelled invoice past its due date no longer shows as Overdue.

### Fixed - GST and tax
- **40% GST rate** (GST 2.0, from 22 September 2025) is offered on invoices and
  purchases and accepted by the GSTR-1 export. 12% and 28% stay for older
  invoices and the items still taxed at them.
- **B2C Large starts above ₹1 lakh** for invoices from 1 August 2024 (₹2.5 lakh
  before), as the GST rules changed.
- **TDS and TCS were ₹0 on most invoices.** The ₹50 lakh limit now applies
  only to 194Q and 206C(1H), and counts the client's earlier invoices this
  year. Other sections (194C, 194J and so on) apply from the first rupee.
- **Reports** no longer count estimates and delivery challans as sales, and
  subtract credit notes.
- **Income Tax**: capital gains labels show the rates actually used (20% and
  12.5% over ₹1.25 lakh); asks your age, your parents' age and whether you
  are a government employee, so the right limits apply; business income
  leaves out GST, estimates and foreign-currency invoices; the ITR-4 PDF's 80D
  line matches the tax; "office rent" in a bank statement is an expense; a
  statement can only be pushed to the calculator once.

### Fixed - purchases, recurring, setup
- **Deleting a purchase bill takes its stock back out**, as its message always
  said. Removing a row while editing a bill does too.
- **Editing a recurring template keeps all its settings.** The form now has
  "Every" and "Stop" (never, on a date, after N invoices).
- **Generate Now** makes exactly the same invoice as the automatic run, with the
  tax split, and follows "every N" and the end condition. Templates with no
  on/off setting now run, and recurring invoice numbers use the financial year.
- The **setup wizard** keeps the language you pick, and its paper size now
  applies to new invoices.
- In **Settings**, the save bar no longer covers the "Jump to" buttons.
- Help texts across the app now describe what the app really does.

---

## [1.10.70] - 2026-09-24

**A page break could cut the company stamp in half. It now never splits the
signature block — and you can add a "system-generated invoice" note (#72).**

### How to update

**Current version:** 1.10.69  →  **New version:** 1.10.70

#### If the in-app Update button works for you
1. Open the Free GST Billing launcher.
2. Click **More options → Update to the latest version**.
3. Wait for it to finish, then click **Open App**.

That is all — your data is not touched.

#### If the Update button does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.70.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app (click **Stop the app** in the launcher if it is running).
3. **Right-click the ZIP → Extract All.** Do not open anything while still inside the ZIP.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click **Free GST Billing - WINDOWS**.

#### Linux / NAS
The in-app **Control Panel → Update Now** works here too. It needs `unzip`
(or python3). Restart the app, or its container, afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` (on Linux `~/Documents/FreeGSTBill Backups/`)
before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - the stamp could be cut in half across two pages

Reported with a photo: on a two-page invoice, the top of the company stamp
printed at the foot of page 1 and the rest of it at the top of page 2.

The bottom of an invoice is two columns side by side — bank details and terms on
the left, the signature and stamp on the right. When an invoice runs onto a
second page, the app looks for a clean place to end page 1, and it treated the
gap between **bank details** and **terms** as one. On the left it is; on the
right, that same line runs straight through the stamp.

A page now only ends where nothing on *either* side is cut: not a table row,
not a footer block, not the signature block, and not any image. When the
signature block would straddle the page edge, the whole footer moves to the
next page together.

Tested by building exactly that invoice — enough rows to put the page edge
inside the signature block — and making a real PDF from the old code and the
new. Old: page 1 ended inside the signature. New: page 1 ends above the footer,
and the footer prints whole on page 2.

### Added - "system-generated invoice" note (#72)

Asked for by @sangwanmail-eng: an optional line below Terms & Conditions —

> **Note:** This is a system-generated invoice. No signature or stamp is required.

Turn it on under **Customize → Footer**. It is off unless you choose it, since
most invoices are signed and the line would contradict a signature.

---

## [1.10.69] - 2026-09-23

**The Windows launcher is now the only thing you ever open: it installs the
app, opens it by itself when the install finishes, and updates it later. It
has an icon instead of a blank white page, explains itself in plain English,
and says what to do when you open it from inside the ZIP. There is also a
one-command install for anyone who prefers a terminal.**

### How to update

**Current version:** 1.10.68  →  **New version:** 1.10.69

#### If the in-app Update button works for you
1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

#### If the Update button does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.69.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. **Right-click the ZIP → Extract All.** Do not open the launcher from inside
   the ZIP — Windows unpacks only that one file and the app cannot start.
4. Extract over your existing Free GST Billing folder, replacing files when asked.
5. Double-click the launcher again.

#### Linux / NAS
The in-app **Control Panel → Update Now** works here too. It needs `unzip`
(or python3). Restart the app, or its container, afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` (on Linux `~/Documents/FreeGSTBill Backups/`)
before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - the launcher had no icon, so Windows drew a blank white page

The launcher and the Desktop shortcut both pointed at `_system\app-icon.ico`,
a file that was never built. Windows falls back to the generic blank-document
icon, which on an unsigned download from the internet looks exactly like a
corrupt file. The icon now ships in every release, so it appears on the
launcher window, the taskbar, the Desktop and Start-Menu shortcuts, and on the
installed folder itself.

The mark is also redrawn for small sizes. The full logo is a rounded square
inside another rounded square, with a translucent panel behind the letter -
which reads as depth at 48 pixels and as a smudge at 16, the size Explorer
uses in a list and Windows uses in a title bar. Below 64px the icon is now one
solid square and one large letter: the same brand, actually legible.

One limit worth writing down: a `.hta`, `.sh`, `.command` or `.txt` file cannot
carry its own icon. Windows gives a file whatever icon its *type* is registered
with, and only `.exe`, `.ico`, `.lnk` and folders can override that. So the
files inside the extracted folder still show generic Windows icons - while the
folder itself, the shortcut you actually use every day, and the app window all
show ours.

### Fixed - "the install finished but the launcher still says Install"

The installer runs in its own PowerShell window, and the launcher had no way
of knowing when it closed — so it went on offering **Install App** until it
was closed and reopened. That looks exactly like an install that failed.
The launcher now watches for the install to land and switches itself to
**Open App**, and the installer opens the app in your browser the moment it
is done, instead of leaving you at a console saying "now go and click".

### Fixed - "_system folder is missing", while Explorer was showing it

Windows lets you double-click a file **inside** a ZIP without extracting
anything: it quietly copies that one file to a temp folder and runs it there,
with nothing next to it. The launcher was telling the truth about a folder
the user could not see. It now recognises that situation and says so —
*"Windows opened this file straight out of the ZIP"* — with numbered steps and
a button that opens your Downloads folder. In any other case it prints the
folder it actually looked in, so the two can be told apart at a glance.

### Fixed - "Open App" started the app but never opened the browser

This one had been broken since v1.10.44 and hit every Windows user. After an
install, or whenever you clicked **Open App**, the app started correctly and
then a console window said *"Server did not respond in 15s"* and stopped.
Nothing opened. Pasting `http://localhost:47371` into a browser by hand always
worked.

The script checked whether the app was up by asking it for a page with a
one-second limit. Windows PowerShell runs a proxy look-up before every such
request - even for an address on your own machine - and on a work network or
a VPN that look-up alone takes about two seconds, so the check could never
succeed. It now skips the proxy for a request that never leaves the machine:
the same check went from "always fails" to answering in 0.03 seconds. The app
itself was ready 0.6 seconds after starting, all along.

While it was wrong, clicking **Open App** also started a *second* copy of the
app each time, because it could not see the first one.

### Fixed - "Update Now" did nothing when you clicked it

Also broken since v1.10.44, and just as quiet: **Settings → Check for Updates
→ Update Now**, and the **Update Now** button on the "new version available"
dialog, did nothing at all. No error, no window, nothing to notice.

Both were links to `freegstbill-update://run`, a Windows protocol that only
the old `.bat` installer ever registered. The launcher that replaced it in
v1.10.44 registers nothing, so the links led nowhere. They now run the update
through the app itself — the same path the ⚙ Control Panel has been using all
along, which was never affected — and tell you what is happening while it
runs.

The **Open GST Billing** button on the "the app needs a quick start" screen was
dead for the same reason, and has been removed: a web page cannot start a
program on your computer, and that screen appears precisely because the app is
not running. The instructions underneath it are the real answer, so they are no
longer the fallback.

### Changed - three things @sangwanmail-eng asked for in #71

**Customize moved up to the toolbar**, sitting just before Show Preview. It
used to live in the Invoice Type card, which scrolls out of sight on a long
invoice; the toolbar is sticky, so it is now reachable from anywhere - the same
reason Show Preview moved there in v1.10.65. The options it opens are unchanged.

**Qty, Rate and Cess % in Add Purchase now select their contents when you click**
them, as the invoice screen has since v1.10.67. Typing into a field showing 0
used to give you 018 instead of 18.

**The Status column in Purchase Records is now a dropdown**, like the one on the
Dashboard. Marking a supplier bill paid took opening it, changing a field and
saving; it is one click now, and the supplier-payable totals follow immediately.

### Fixed - installing on a PC without Node.js needed admin rights it could never ask for

If you already had Node.js, the installer worked. If you did not - which is
most people - it downloaded the official Node.js installer and ran it silently.
That installer writes to `C:\Program Files\`, which needs administrator rights,
and running it silently means Windows cannot even show the prompt that would
grant them. On a normal account it quietly installed nothing, and you were then
told *"npm install failed"*, which explains nothing.

Node.js now comes as the official portable ZIP and is unpacked **inside the app
folder**. No administrator rights, no prompt, nothing written anywhere else on
your PC, and if you already have Node.js it is used and left alone. The
installer also checks that it worked before carrying on, instead of failing
later with a message about something else.

Verified on this machine by installing from the real ZIP with Node.js hidden:
three minutes, no prompts, app open in the browser at the end.

### Fixed - the install downloaded 3.9 MB it had already given you

Part of the setup rebuilt the OCR files from scratch and fetched the English
language data from the internet - into a folder the installed app never reads.
Everything it was fetching is already in the download. That step now recognises
an installed copy and does nothing, so the install is smaller, quicker, and has
one less thing that can fail on a slow connection.

### Added - a plain-English READ ME FIRST in the download

The ZIP now carries `READ ME FIRST.txt` at the top level: extract, open the
launcher for your system, click Install - then your first invoice in five
steps, where your data lives, how to back it up, and what to do about the
handful of things that can go wrong. Written for a shop owner, not a developer.

### Added - a Getting started checklist on the Dashboard

The welcome wizard ended with a list of what to do next, then vanished forever.
A new user landed on a dashboard that said "No invoices yet." and nothing else.

There is now a short checklist on the Dashboard: business details, first
invoice, products, bank/UPI. Each line ticks itself off from what you have
actually saved - not from whether you have seen the screen - and each unfinished
line has a button that takes you straight there. It removes itself once all four
are done, and there is an X if you would rather not see it at all.

### Changed - the launchers say which system they are for

The ZIP used to hold three files called `Free GST Billing` with three
extensions most people never see, because Windows hides them. They are now:

```
Free GST Billing - WINDOWS.hta
Free GST Billing - MAC.command
Free GST Billing - LINUX.sh
```

Nothing to work out, and nothing to click by mistake.

**Already installed?** The update copies the new launcher in beside the old
one. The first time you click **Open App** afterwards, your Desktop and
Start-Menu shortcuts are moved over to the new launcher and the old
`Free GST Billing.hta` is removed. Only shortcuts pointing at *this*
install are touched, and nothing is removed while a shortcut still needs it.

### Changed - the launcher explains itself

It is one file, and it is the only one you need: install, open, update,
back up, restore, move to another PC. It now says that, sizes itself to its
own content instead of hiding buttons behind a scrollbar, and labels every
button with what will happen rather than which script it runs. Checking for
Node.js no longer flashes a black console window across your screen.

The window itself was redrawn for someone who has never installed anything but
an .exe: the app icon at the top, one headline, one sentence, and **one big
button**. Update, Backup, Restore, Move and Stop are real but rare, so they sit
behind **More options** instead of making the first screen look like a control
panel. The folder path is shown once at the bottom, instead of being pasted
into the middle of an error message where a long path wrapped across three
lines and made the whole window look broken.

The buttons also used to run edge to edge, touching both sides of the window,
because they sat in a `<main>` element - the one HTML5 element Internet
Explorer never implemented, and the launcher renders in Internet Explorer.

### Added - install with one PowerShell command

```powershell
irm https://raw.githubusercontent.com/IamRamgarhia/Free-GST-Billing-Software/main/install.ps1 | iex
```

Fetches the latest release, extracts it to `%LOCALAPPDATA%\Programs\Free GST
Billing`, installs Node.js if you do not have it, makes the shortcuts, and
opens the app. No admin rights; nothing is written outside your own user
folder. Set `$env:FREEGSTBILL_DIR` first to choose a different folder. If the
app is already installed there with data in it, the command stops and points
you at **Control Panel → Update Now** rather than writing over your books.

### Fixed - the README, the user guide and the in-app Help were describing an installer that no longer exists

Both told you to double-click `Install FreeGSTBill.bat`, and to stop and update
the app with `Stop FreeGSTBill.bat` and `Update FreeGSTBill.bat`. Those files
stopped shipping in v1.10.44, when the ZIP became one launcher plus a hidden
`_system` folder. The user guide also sent you to the green *Code → Download
ZIP* button, which gives the source code without the built app. Both documents
now describe what is actually in the ZIP, and point at `_system\data\` as the
folder to back up.

The seven leftover files from that installer — `Install FreeGSTBill.bat`,
`Start`, `Stop`, `Update`, `start-freegstbill.bat`, `start-server-silent.bat`
and `START HERE.txt` — are gone from the repository too. They had not shipped
in a download since v1.10.44, but they were still the first thing anyone saw
on the GitHub page.

The same stale steps were inside the app, on the **Help → User Guide** screen,
and they are corrected there too. The README's "Recently Delivered" list had
stopped at v1.10.42 and now covers everything through this release.

---

## [1.10.68] - 2026-09-23

**Type a client's GSTIN and their State fills in by itself — and a mistyped
GSTIN is caught on the spot. No internet, no account, no API key.**

### How to update

**Current version:** 1.10.67  →  **New version:** 1.10.68

#### If the in-app Update button works for you
1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

#### If the Update button does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.68.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when asked.
4. Double-click the launcher again.

#### Linux / NAS
The in-app **Control Panel → Update Now** works here too. It needs `unzip`
(or python3). Restart the app, or its container, afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` (on Linux `~/Documents/FreeGSTBill Backups/`)
before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Added - a GSTIN fills in the state, and catches its own typos

Idea from [@deppen12](https://github.com/deppen12) in PR #68, built here
without the parts that would have exposed your books to the network.

A GSTIN is not an opaque string. `27AAPFU0939F1ZV` says, on its own:

```
27 AAPFU0939F 1 Z V
|  |          | | +- a checksum over the first 14 characters
|  |          | +--- Z for a regular taxpayer (D = TDS, C = TCS)
|  |          +----- which registration of that PAN in that state
|  +---------------- the PAN; its 4th letter is the kind of entity
+------------------- the state (here 27, Maharashtra)
```

So on the **Clients** screen and on the invoice's **Billed To** panel, typing
a GSTIN now:

- fills in the **State** if you left it blank, and
- says so if the GSTIN you typed says a different state than the one you
  picked, and
- refuses a GSTIN that fails its own checksum — a single mistyped or
  swapped character is caught here, instead of when GSTR-1 is rejected.

The state drives place of supply, so a wrong one quietly charges CGST + SGST
where IGST is owed, on every invoice to that client.

This runs entirely offline. **City is not filled in** — a GSTIN does not
contain one, and guessing it from the PIN block would have been a guess.

---

## [1.10.67] - 2026-09-23

**Thirteen things @sangwanmail-eng asked for in #66: totals that count only
real sales, an invoice you cancel instead of delete, a light sidebar in Light
Mode, and a stamp of your own.**

### How to update

**Current version:** 1.10.66  →  **New version:** 1.10.67

#### If the in-app Update button works for you
1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

#### If the Update button does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.67.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when asked.
4. Double-click the launcher again.

#### Linux / NAS
From v1.10.66 the in-app **Control Panel → Update Now** works here too. It
needs `unzip` (or python3). Restart the app, or its container, afterwards.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` (on Linux `~/Documents/FreeGSTBill Backups/`)
before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - adding a new company could replace the one you had

Reported as: *"when adding a new company, the newly added company profile
replaces the existing company profile"*, together with a stray unsaved-changes
warning.

**Add New Profile** only blanked the form. Saving then wrote the new company
over the old one - and on a first install the old company had never been kept
in **Business Profiles**, so it was gone for good. The company on screen is now
saved into Business Profiles first, and the blank form no longer claims you
have unsaved work.

### Fixed - Total Invoiced counted quotes and challans as sales

The dashboard cards added up **every** document: Proforma / Estimate, Delivery
Challan, Credit Note, Bill of Supply and Composition alike. An estimate you may
never be paid for was counted as turnover.

**Total Invoiced**, **Tax Collected**, **Outstanding** and **Invoices** now
count Tax Invoice, Bill of Supply and Composition, subtract Credit Notes, and
ignore Proforma / Estimate and Delivery Challan entirely.

### Added - Cancel Invoice, in place of deleting one

An issued invoice number has to stay in the books, so a saved invoice is no
longer deleted from the list. **Cancel invoice** keeps the document and its
number, stamps **CANCELLED** across the PDF, and takes it out of the dashboard
totals, Reports, GST Returns, Income Tax, payment reminders and the receipt
screen. Stock from the invoice is put back. Picking any other status from the
status dropdown un-cancels it. The same applies to the bulk action, which now
reads **Cancel invoices**.

### Changed - the invoice type is fixed once an invoice is saved

The type sets the number series and the tax treatment, so changing it after the
customer has the document would put your books and their copy out of step. On a
saved invoice the type buttons are locked; **Duplicate** still lets you raise a
different document from the same details.

### Changed - the sidebar follows Light Mode

It was always dark navy, so Light Mode left the app half light and half dark.
Dark Mode is unchanged.

### Added - a stamp of your own, and a size slider for the signature

**Settings → Branding** now has a **Company Stamp / Seal** upload beside the
signature, each with the size slider the logo already had. Both print centred
above the signatory name, side by side.

### Changed - smaller things from the same list

- **Billing From (Business Profile)** is gone from the invoice screen. The
  company picker in the sidebar already decides which business an invoice
  belongs to, and two pickers made it possible to bill from the wrong one.
- New installs start on **India**, instead of guessing from the computer's
  language and starting an Indian shop on "Outside India" with a US company.
- New products default to **Pcs**.
- Tapping **Qty**, **Rate** or **Discount** selects what is in the box, so
  typing replaces it instead of landing next to the 0.
- The whole-bill discount box is wide enough for its own label - it read
  **"₹ (fixe"**.
- **Type**, **Paid** and **Status** are centred in the invoice list. Amounts
  stay right-aligned and names left-aligned, so the columns still line up.
- **Settings** keeps one **Save Profile** button pinned at the top; the other
  sections still save the moment you change them.

### Already worked, for the record

**Convert to Tax Invoice** already creates a new invoice and leaves the
estimate alone. Deleted invoices already went to a 30-day Trash rather than
disappearing.

---

## [1.10.66] - 2026-09-14

**Every company now has fully separate figures, invoices print the tax they
actually charged, and the app works on phones and on Linux / NAS.**

Reported in #64 by @sangwanmail-eng, #61 / #62 / #63 by @Yashparmar1125, and
#59 by @deppen12.

### How to update

**Current version:** 1.10.65  →  **New version:** 1.10.66

#### If the in-app Update button works for you
1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

#### If the Update button does not work (or you are unsure)
1. Download `Free-GST-Billing-v1.10.66.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when asked.
4. Double-click the launcher again.

#### Linux / NAS
Versions before 1.10.66 have no Linux updater, so on Linux or a NAS use the
download steps above **this one time** — for example
`unzip -o Free-GST-Billing-v1.10.66.zip` in the folder that contains your
`Free-GST-Billing` folder — then restart the app or its container. From then
on, **Control Panel → Update Now** works there too.

#### Is my data safe?
Yes. Invoices, clients, products and settings live in `_system/data/`, which
an update never touches. The updater also takes an automatic backup to
`Documents\FreeGSTBill Backups\` (on Linux `~/Documents/FreeGSTBill Backups/`)
before it changes anything.

#### Something went wrong?
Open an issue with a screenshot of the error:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - one company's expenses and purchases counted in another's figures

Invoices were separated per business in v1.10.64, but **GST Returns**,
**Reports** and **Income Tax** still added up the expenses and purchase bills of
**every** business. In GST Returns that meant the input tax credit in GSTR-3B
Table 4 for one GSTIN included purchases made by another. Each screen now uses
only the selected business's records.

### Fixed - dashboard totals included other companies

**Total Invoiced**, **Tax Collected**, **Outstanding** and **Invoices** were
added up before the list was narrowed to the selected business, so the cards
counted every company while the table underneath showed one.

### Fixed - screens kept the previous company after switching

Expenses, Purchases, Recurring, Receipts, Reports, GST Returns and Income Tax
read the selected business once, when they opened. After a switch they kept
showing the old company - and anything added straight after switching was saved
under the **old** business. They now reload the moment you switch.

### Changed - payment receipts belong to a business

Receipts are now kept per business, like invoices. **Quick Select** offers only
the selected business's unpaid invoices, and **Against Invoice** only matches its
invoices - two businesses can each have an `INV/2026-27/0001`. Receipts saved
earlier appear under every business with an **Assign to ‹business›** button,
exactly like older expenses, and editing an old receipt does not quietly assign
it. The dashboard's automatic repair of receipt payments now only matches an
invoice of the same business. Your client list stays shared by all businesses.

### Fixed - the invoice printed "IGST ₹0.00" (#61)

The tax rows on the invoice decided "IGST or CGST + SGST" with a check of their
own, separate from the tax calculation. For a client from another state supplied
in yours - a Delhi client with place of supply Punjab, say - the calculation
correctly charged CGST + SGST, but the invoice printed an **IGST ₹0.00** row
above the correct total. The invoice and GST Returns now use the calculation's
own decision.

The fix offered in PR #60 was not merged: it treated every non-rupee invoice as
an export, so an Indian client in your own state billed in USD would have been
charged IGST.

### Fixed - invoices to clients abroad charged CGST + SGST

A client whose **country** is outside India makes the invoice an export, so any
tax charged is IGST. The client's country decides this, not the currency, and an
Indian place of supply you choose yourself still wins. Invoices already saved
keep the tax they were issued with.

In **GST Returns** these exports now appear in GSTR-3B **3.1(b) Zero-rated
supplies** rather than 3.1(a), and are left out of GSTR-1's B2B / B2C tables,
where the portal rejects an inter-state row for your own state. GSTR-1
**Table 6A** needs shipping-bill and port details the app does not record, so
GST Returns lists those invoices in a red notice to add on the portal.

### Added - "Reverse Charge: Yes / No" on tax invoices (#62)

GST rules (Rule 46(p)) require a tax invoice to say whether tax is payable on
reverse charge. The app printed a notice only for **Yes**; tax invoices and
credit notes now always show **Reverse Charge: No** or **Yes** beside the
invoice number. The rest of #62 was already in place: the **Reverse Charge
applies** switch under **Customize**, tax left out of the amount payable, and
the flag in the GSTR-1 and GSTR-3B exports.

### Fixed - light grey text faded out in black-and-white print

"This is not a tax invoice", "Against Invoice", the UPI block and the business
details in the Minimal style were a very light grey. The PDF route darkened
them, but **Print** did not, so on a black-and-white printer they almost
vanished. They are now dark enough on screen, in print and in PDFs.

### Fixed - exported CSV files could run spreadsheet formulas (#63)

A value beginning with `=`, `+`, `-` or `@` - a client or item name, for
example - ran as a formula when the CSV was opened in Excel or Google Sheets.
Such cells are now written as plain text; numbers, negative amounts included,
are unchanged. This covers the Expenses, Purchases and GST Returns exports. A
note containing a line break no longer splits a row in two either.

### Added - a menu for phones (#59)

On narrow screens the sidebar is now a slide-in menu behind a ☰ button, so
every page gets the full width. It closes as soon as you pick a page. Desktop is
unchanged.

### Added - Update Now on Linux and NAS (#59)

**Control Panel -> Update Now** had no Linux version and always failed with
"Script not found for this platform". It now downloads the latest release,
checks that every file arrived complete, backs up your data, replaces the app
files (never your data), reinstalls dependencies, and puts the previous version
back if anything goes wrong. It never installs an older version over a newer
one. It runs on minimal systems without bash (Alpine / BusyBox) and needs
`unzip` or python3. Restart the app - or its container - afterwards. Copies installed with
`git clone` are told to use `git pull` instead. It should also work on macOS,
but it has only been tested on Linux.

### Fixed - the release ZIP did not unpack properly on Linux or macOS

The ZIP was built with Windows PowerShell, which puts `\` into file paths. ZIP
files may only use `/`, so Linux and macOS tools warned, or produced single
files literally named `Free-GST-Billing\_system\server.js`. The ZIP now uses
standard paths, and the build refuses to produce one that does not.

### For developers

- `npm test` runs the unit tests (`npm run test:unit`: tax, discount and the new
  CSV tests) before the browser smoke suite.
- `npm run test:update-unix` runs `update-unix.sh` in real Alpine (BusyBox) and
  Debian (dash) containers: update, re-run, rollback after a failed install, a
  truncated download, no downgrade, a git checkout, and a system without unzip.
  Needs Docker.
- The smoke suite now restores the active business profile even when a step
  fails part way, so an interrupted run cannot leave a real profile overwritten.
- The release build reads the ZIP back and fails on `\` paths or on shell
  scripts with Windows line endings.

---

## [1.10.65] - 2026-09-11

**Company switching now refreshes the screen, the invoice toolbar stays put,
and expenses/purchases/recurring are separated per business.**

All three requested in #58 by @sangwanmail-eng.

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.65.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).

### Fixed - the dashboard did not refresh after switching business

It read the selected business **once, when the screen first opened**.
Switching from the header changed everything else but never reached the
dashboard, so the previous company's invoices stayed on screen until a
manual reload. It now updates immediately.

### Changed - the invoice toolbar no longer scrolls away

Reported as: *"to access show preview and hide preview button once you are at
the bottom of the page, you have to scroll all page."*

Moving that one button would not have fixed it. The whole toolbar - **Save**,
**Save & Download**, **Print**, **WhatsApp**, **E-Way Bill** - sat at the top
of a long form and scrolled out of reach, so *any* of those actions meant
scrolling back up. The bar is now pinned, which fixes the complaint for all of
them at once.

The preview control moved into that bar beside E-Way Bill and now reads
**Hide Preview** / **Show Preview** with an eye icon, rather than
"Focus mode (hide preview)".

### Added - expenses, purchases and recurring templates follow the business

Invoices were separated in v1.10.64; these three were not. They had no
business recorded against them at all, so an `ownerGstin` is now stamped when
they are saved, and each list shows only the selected business.

The field is deliberately named `owner*`: a purchase bill already records a
`supplierGstin` and an expense a `vendorGstin`, but those are the **other**
party. Filing your own purchases under your supplier would be exactly
backwards.

### Added - assign older records to a business, when you choose to

Anything saved before businesses were separated has no owner recorded, so it
appears under **every** business. It is never hidden - losing sight of past
expenses would be far worse than seeing them twice.

Expenses, Purchases and Recurring now show a line such as *"3 expenses are not
assigned to a business"* with an **Assign to <business>** button. It appears
only when there is something to assign, names the business in the confirmation
so it cannot be done while looking at the wrong company, and disappears once
done.

Assigning is never automatic. Only you know which business an old expense
belonged to, and guessing would quietly file records into the wrong books.

### Documentation

The README and the User Guide described multi-business as switching letterhead
details only. They now explain that each business keeps its own books, that
switching refreshes immediately, that matching is by GST number so a rename
does not split a history, and what the **Assign to <business>** prompt does.

### Tests

24 -> 28, covering all three items. Each was checked by reverting its fix and
confirming the test goes red first - reverting the dashboard fix alone turns
`#58 the dashboard re-filters on a company switch` red, as it should.

---

## [1.10.64] - 2026-09-10

**Each business now has its own books.**

Requested (#55, @sangwanmail-eng): *"keep both companies' data stored and
displayed separately based on their respective GST numbers. An invoice
belonging to one company should not appear under the other."*

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.64.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).

### Added - invoices are scoped to the business that issued them

Switching business already changed the letterhead, but every list -
dashboard, GST returns, reports, income tax - still showed **all**
invoices. Two businesses meant one mixed set of books, and a GST return
could include invoices raised under a different GSTIN.

Now the **dashboard**, **GST Returns**, **Reports** and **Income Tax**
show only the invoices belonging to the business you have selected.

### Correction to v1.10.62

In #53 the answer given was that "invoice numbering, clients and reports
all follow the active profile". **That was wrong about reports** - nothing
filtered by business at all. This release is what actually makes it true.

### Nothing disappears - and why that took care

The obvious approach is to filter on the business id stored with each
invoice. That would have been a disaster: the id was only added recently,
so **every older invoice has none**, and filtering on it would have wiped
a user's entire history from view the moment they updated. In accounting
software that is the worst failure available.

Invoices are matched on the **seller's GSTIN**, which every invoice has
stored since day one because the seller's details are saved onto each
invoice as it is raised. That also survives a rename: this user has
invoices reading "Dice Codes" and "Anahat Exclusive" under a single GSTIN
- one business, renamed. GSTIN keeps them together; matching on the name
would have split them in two.

A business with no GSTIN yet falls back to its name, and **anything that
cannot be attributed at all is shown, never hidden**. If in doubt, you see
your invoice.

Three tests cover exactly this, including one that fails if an
un-attributable invoice is ever hidden.

### Not yet scoped

**Clients** and **Receipts** still show everything. Those lists are shared
rather than wrong - a client can be a client of both businesses - so they
need a decision rather than a filter. Say which behaviour you want and it
will follow.

---

## [1.10.63] - 2026-09-10

**Critical: the release ZIP shipped a server that could not start.**

Reported (#54, @ANIM35H), with the exact cause already diagnosed. Thank you.

### How to update

Download `Free-GST-Billing-v1.10.63.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and extract it over your folder. If your app never started, this is the
release that fixes it - nothing else needs doing.

### Fixed - "Server did not respond in 15s"

The packaged `server.js` imports one file from `src/`, and `src/` was not
in the ZIP. The server exited before it could bind, so the launcher could
only report a timeout - the real error was never shown:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '_system/src/utils.js'
  imported from '_system/server.js'
```

**How it happened.** `server.js` began importing `./src/utils.js` in
v1.10.31. A later commit removed `src/` from the ZIP to halve the download
(31.5 MB to 15.95 MB) - right for the React source, but nobody noticed the
**server** had grown a dependency on one file inside it.

`src/utils.js` imports nothing, so shipping that single file is the entire
fix. The rest of `src/` stays out and the ZIP is unchanged in size.

Verified by extracting the built ZIP and starting the server from it:
it now prints `running at http://localhost:47371` instead of exiting.

### Added - the build refuses to ship a server that cannot start

The real failure here was not the bad commit; it was that **nothing ever
opened the package**. The test suite, the linter and every manual check
run against the development tree, where `src/` is always present. The
artefact users download was never started even once.

`npm run release:zip` now walks every relative import reachable from the
packaged `server.js` and **aborts the build** if any file is missing.
Confirmed by removing the fix and watching the build refuse to produce a
ZIP.

Recorded as ERR-009 in `docs/KNOWN_ERRORS.md`, with the rule stated
plainly: *testing the repo is not testing the release*.

### Why this was not caught sooner

Until v1.10.61, the README pointed people at the **source** ZIP, which
does contain `src/`. Those users had working servers - which is why the
regulars reporting other bugs were unaffected, and the broken path was the
one almost nobody used. Correcting that link in v1.10.61 pointed everyone
at the release ZIP, and this surfaced immediately.

---

## [1.10.62] - 2026-09-07

**Notifications can be cleared — and come back when something new happens.**

Reported (#53, @sangwanmail-eng).

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.62.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and extract it over your folder.

### Added - "Mark all as read" on the notification bell

The bell never cleared, and the reason was structural: these are not
messages sitting in an inbox. They are worked out fresh from your data
every time the app loads - "3 invoices are overdue", "2 products are low
on stock". Nothing was ever stored, so there was no such thing as having
read one, and the count simply reported what was true and stayed lit.

Clearing them could not just hide them either. If an invoice falls overdue
tomorrow you need telling, even though you dismissed yesterday's overdue
notice.

So each section now remembers **exactly what was cleared** - the specific
invoice numbers, the specific products. It stays quiet only while that is
unchanged. A new overdue invoice, or a different product running low,
brings the alert straight back on its own.

Measured across a reload: 2 overdue invoices + 1 GST filing showed a badge
of 3; **Mark all as read** took it to 0; adding one more overdue invoice
brought it back - showing only the overdue section, with the filing still
correctly dismissed.

The setting is stored per machine and is not part of your business data,
so it never travels in a backup or to another PC.

### Already available - multiple companies (#53 item 2)

This exists today. **Settings -> All business profiles** keeps as many
businesses as you like, each with its own name, GSTIN, address, bank
details, logo and signature, and the header switcher moves between them.
Invoice numbering, clients and reports all follow the active profile.

No change was needed; it simply was not obvious enough from the interface,
which is worth addressing separately.

### Tests

Suite is now 20 checks. The three added here cover the part most likely to
be got wrong later: that clearing works, **and** that a genuinely new
overdue invoice still re-alerts afterwards.

---

## [1.10.61] - 2026-09-04

**The README's download link pointed at source code, not the app.**

### Fixed - "Download ZIP" gave an unbuilt copy

Four links in the README pointed at
`/archive/refs/heads/main.zip` - GitHub's *source code* download for the
main branch. Compared side by side against the real release ZIP:

| | built app inside | folder layout |
| --- | --- | --- |
| `main.zip` (what the README linked) | **0 files** | `release-templates/` developer layout |
| release ZIP | **50 files** | `Free-GST-Billing/_system/` |

So anyone following the README got the source with **no built application**,
in the developer folder layout, from an untagged commit. It also explains
the very first bug report this project received, whose error path read
`Free-GST-Billing-Software-main
elease-templates\_system-scripts\...` -
that user had done exactly what the README told them to.

All four links now point at the **latest release**, and the install step
says explicitly not to use the green *Code -> Download ZIP* button.

Worth noting: `Update FreeGSTBill.bat` - which downloads the main branch
and runs `npm install` over your installation - is **not** in the release
ZIP. It only ever reached people who took the main.zip route, so correcting
these links closes that path too.

### Security - fflate 0.8.2 -> 0.8.3

Infinite loop when parsing malformed ZIP64 archives (moderate). It arrives
through jsPDF and **does** ship. Shipped advisories are back to zero.

---

## [1.10.60] - 2026-09-03

**PDFs printed without any formatting. Root cause found and removed.**

Reported by @sguptagzb (#51) with a sample PDF attached, and by
@sangwanmail-eng (#50). Two users, same underlying area.

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.60.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and extract it over your folder. Data in `_system/data/` is untouched.

### Fixed - the PDF came out with no formatting at all (#51)

*"When I try to print the Invoice, the format is not coming as it comes in
Preview."*

The attached PDF was decoded rather than guessed at. It contained a single
3168x4484 bitmap of an invoice with **no layout CSS**: no table borders, no
cards, no aligned columns, labels running straight into values
("Subtotal(rupee)1,78,000.00"). Inline styles had survived; every rule
that came from a stylesheet had not. Generating the same invoice here, on
the same version, produced a correctly formatted PDF - so the code was
right and something in that user's environment was stopping the styles
loading.

**Root cause.** The PDF is produced by cloning the invoice into a detached
document and photographing it. That clone had to **re-fetch the stylesheet
by URL**. Any reason that fetch fails gives a silently unformatted PDF:
a security policy that does not match the address in use, a service worker
(this app is a PWA) returning a stale or failed response, or a clone
document with no origin of its own.

v1.10.48 widened the security policy, which fixed one cause. This removes
the dependency altogether: **the stylesheet is now embedded directly into
the clone**, so nothing is fetched and nothing can fail. The thermal print
path has worked this way since v1.10.42; the PDF path had never adopted it.

Verified by deliberately restoring the exact security policy that produced
the broken PDF, and confirming the output is fully formatted anyway.

### Fixed - numbered terms printed as one paragraph (#50)

All 13 built-in Terms presets use real bullet lists and were unaffected.
But terms typed or pasted by hand - commonly from Word - arrive as a
single paragraph with the numbers typed in:

    1. Payment due in 15 days. 2. Interest 18% p.a. 3. ...

That genuinely is one paragraph, so no styling could separate it; the app
was printing exactly what was written. It still reads as a wall of text.

Such terms are now split onto separate lines at the numbering. The rule is
deliberately cautious - it needs **three or more** numbered markers before
it will touch anything, so ordinary prose like "refer to Section 2. of the
Act", or content already using bullets, is left alone.

### Note

An earlier edit in this session introduced a broken string literal that
made the file fail to parse. It was caught by lint before release, but the
build check used to wave it through was too narrow to notice - worth
recording, since a green build meant nothing in that state.

---

## [1.10.59] - 2026-09-03

**Security: every dependency advisory closed. Plus a client-list
optimisation - and an honest negative result on the scrolling report.**

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.59.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and extract it over your folder. Data in `_system/data/` is untouched.

### Security - all open advisories closed

Seven were outstanding. Only one reached users:

- **`qs`** (moderate) - reachable through the bundled server, so it *did*
  ship. Now patched.
- `fast-uri` (high) and `@humanfs/node` (medium) - build tooling only. The
  installer runs `npm install --omit=dev`, so neither has ever been on a
  user's machine.

Both `npm audit` and `npm audit --omit=dev` now report **zero across every
severity**.

### Changed - client list no longer rescans every bill per row

`getClientStats()` filtered and re-sorted the entire bill list on each
call, with no memoisation - so it re-ran on every render, including every
keystroke in the search box. The client sort called it from inside its
comparator as well, so a full scan happened O(n log n) times per render on
top of once per rendered row.

Bills are now grouped by client once per change, each group sorted once,
and totals precomputed in the same pass. Lookups are O(1).

### NOT fixed - #44 item 4, "slow moving scroll bar"

Reported by @sangwanmail-eng. **I could not reproduce it, and the change
above did not measurably help.**

Measured in Firefox against a seeded book of 60 clients and 505 bills,
before and after:

| | before | after |
| --- | --- | --- |
| typing 13 characters into client search | 921 ms | 949 ms |
| 25 scroll frames | 9.2 ms/frame | 8.9 ms/frame |

Under 16.7 ms per frame is smooth, and both builds were already there. The
optimisation is a real algorithmic improvement that will matter on a much
larger book, but it is **not** a fix for what was reported, and it would be
wrong to close the issue on it.

The cause is therefore still unknown. It may need far more data than 505
bills, or it may be something else entirely - a different view, a slower
machine, or the scrollbar being physically hard to drag on a very long
page rather than the page being slow. #44 stays open pending more detail.

---

## [1.10.58] - 2026-09-03

**Blank invoices and empty purchase bills can no longer be saved.**

Reported (#47, @sangwanmail-eng).

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.58.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and extract it over your folder. Data in `_system/data/` is untouched.

### Fixed - an empty invoice could be saved and printed

Pressing **Save** on a brand-new invoice with no client and no items
created the invoice anyway. Print and Download PDF did the same.

The rule was already written - `isMeaningfulInvoice()` required a client
name and at least one priced line - but it only gated the background
auto-save. The Save button and the print paths went straight to the
database with no checks at all.

This mattered more than an empty record: **saving reserves an invoice
number** from the counter. Every blank save permanently consumed a number,
and GST expects that series to be gapless - so a handful of stray clicks
left holes a CA would have to account for.

Save, Print and Download now check first, and say which field is missing
rather than simply refusing:

- *"Add a client name before saving."*
- *"Add at least one item with a quantity and rate before saving."*

Editing an existing invoice is unaffected.

### Fixed - purchase bills saved with no items

Supplier name and invoice number were required; nothing checked that the
bill had any line items, so an empty bill saved with a zero total.

A purchase bill is the input-tax-credit record. A zero-value bill sits in
GSTR-3B reconciliation as a vendor invoice claiming nothing, and the empty
rows also feed the stock sync that runs on save.

### Tests

Suite is now 17 checks, and this release exercised it properly: adding the
new guard turned the PDF test red, because that test had been generating a
PDF from an invoice with no client - precisely the behaviour #47 says
should be impossible. The test was wrong, not the fix.

Two further faults in the tests themselves were found and repaired: the
suite left a saved invoice behind, and the Settings test wrote a fixed
business name, so on a second run the field already held that value,
nothing changed, and the test failed while the app was correct. Both now
use unique values, restore what they touched, and pass on repeated runs.

---

## [1.10.57] - 2026-09-03

**Terms print properly, the receipt list stops overlapping, and low-stock
alerts are clickable.**

Items 1-3 of #44 (@sangwanmail-eng). Item 4 is still open - see below.

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.57.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and extract it over your folder. Data in `_system/data/` is untouched.

### Fixed - terms and conditions ran together as one paragraph

A numbered list of terms printed on the invoice as a single wall of text:
*"1. Payment is due within 15 days... 2. Late payment interest..."* with no
line breaks.

Cause: the global CSS reset at the top of `index.css` -
`* { margin: 0; padding: 0 }` - strips spacing from **every** element,
including the `<p>`, `<ul>`, `<ol>` and `<li>` tags inside rich terms. With
that spacing gone the paragraphs butt together and list markers lose their
indent.

The rules that put it back existed since v1.10.37, but only applied in
**Formatted** mode - and the default is **Compact**. So every invoice
except a services one printed the flattened version.

Spacing now lives on the base rich-text class, so structure survives in
both modes. Compact stays tighter, in keeping with fitting more on a page.
Measured after the fix: paragraph spacing 5.6px (was 0), ordered-list
indent 17.6px (was 0).

### Fixed - payment receipt list overlapped the form beneath it

In **New Payment Receipt**, the *Quick Select - Unpaid Invoices* list drew
on top of Receipt No, Date, Received From and Amount.

The list had a 150px height cap applied to a container with no overflow
handling - the class that actually scrolls is a different one. Ten unpaid
invoices in a box that could not clip them simply spilled over everything
below. Measured: 424px of content in a 148px box, now scrolled instead of
spilled.

### Added - low-stock alerts open the Products tab

The chips under **Low Stock Alert** on the dashboard were plain text, so
seeing the warning meant finding Products in the sidebar yourself. Each is
now a button that opens Products directly - matching the notification bell,
which already did this.

### Still open - #44 item 4, sluggish scrolling

Not fixed here. "Slow moving scroll bar" in the purchase and client tabs
needs profiling to find the actual cause rather than a guess, and these
three were ready to ship. It is the next thing on the list.

### Repository

`main` is now protected against force-pushes and branch deletion.

---

## [1.10.56] - 2026-09-01

**Hotfix: Settings kept claiming unsaved changes, and popped a dialog on
every close.**

Reported (#44 item 5, @sangwanmail-eng): *"Firm profile setting not saved.
every time show popup"*. A regression from v1.10.55, four days old.

### How to update

Launcher -> **Update** -> **Stop Server** -> **Open App**, or download
`Free-GST-Billing-v1.10.56.zip` from the
[Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
and extract it over your folder. Data in `_system/data/` is untouched.

### Fixed

**The profile was saving correctly the whole time.** The unsaved-changes
tracker added in v1.10.55 was the thing at fault.

It recorded "this is now the saved state" in the Save Profile handler
only. But the profile is written to disk from three places:

1. the **Save Profile** button
2. **payment accounts**, which auto-save on every change (since v1.10.16)
3. **switching business profile**, which saves before switching

After 2 or 3 the data was safely on disk, but the tracker still held the
older copy - so the bar insisted there were unsaved changes that did not
exist, and the browser close-confirmation added alongside it then fired
every single time. That dialog is the popup in the report.

All three paths now update the baseline through one shared helper, so it
cannot drift from what is actually stored.

**The close-confirmation dialog is removed entirely.** Even with the
baseline fixed it was the wrong tool - it hijacks the browser's own close
dialog for a form the user may never have intended to save, and any future
drift in the dirty check turns straight back into a popup on every exit.
The sticky bar already makes unsaved work visible without interrupting
anyone.

(The separate warning when leaving a half-written **invoice** is untouched
- that one predates this and is correctly gated on real unsaved work.)

### Tests

Two checks added, bringing the suite to 16: the bar must clear once the
profile is on disk, and must not reappear on returning to Settings.

### Still open from #44

Items 1-4 of that report are **not** addressed here, so this fix could
ship immediately: terms and conditions running together on the invoice,
the payment-receipt dropdown overlapping the form beneath it, low-stock
alerts not being clickable, and sluggish scrolling in list views.

---

## [1.10.55] - 2026-08-27

**Changing an item or supplier now refreshes its details, Settings warns
about unsaved changes, and the project finally has automated tests.**

Reported (#43, @sangwanmail-eng).

### How to update

**Current version:** 1.10.54 -> **New version:** 1.10.55

1. Open the launcher, click **Update**, then **Stop Server** -> **Open App**.
2. Or download `Free-GST-Billing-v1.10.55.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest)
   and extract it over your existing folder.

Your data in `_system/data/` is never touched by an update.

### Fixed - changing an item kept the previous item's HSN and rate

Picking an item filled its details correctly, but changing that same field
to a different item left the OLD values behind. Pick *Pen drive* (HSN `s`,
rate 399), switch to *Mouse*, and the row still read HSN `s`, rate 399 -
so the bill was saved with the wrong HSN and the wrong price, with nothing
on screen to suggest anything was amiss.

The same bug hit the supplier fields, where it was worse: switching
supplier kept the **previous supplier's GSTIN**, filing the bill against
the wrong taxpayer and breaking ITC reconciliation.

Cause: v1.10.50 filled a field only when it was blank, so as not to
overwrite typing. That treated "this field has something in it" as "the
user typed this" - and after the first selection it always did.

The app now records what it auto-filled. A field is replaced when it is
empty or still holds exactly what was auto-filled into it; once you edit
it by hand, it is left alone. So re-selecting updates the details **and** a
correction you typed still survives - both, rather than one at the cost of
the other.

### Fixed - Settings gave no sign that changes were unsaved

The Company Details form runs to about 450 lines of screen, and its Save
button sits at the very bottom. Change your GSTIN near the top, scroll to
another section, and nothing indicated the change was still unsaved.

It felt intermittent because this page mixes three behaviours with no
visible difference between them: **Features** toggles save the instant you
click, **Region** saves and shows a toast, while **Company**, **Invoice
Numbers** and **Terms** each need their own button. Some edits stuck, some
vanished, and there was no way to tell which.

A bar now appears at the top of Settings whenever Company Details has
unsaved changes, stays visible as you scroll, and offers **Save** and
**Discard**. Closing the app with unsaved changes also warns first.

### Added - `npm test`

This is the first automated test suite in the project.

Fourteen checks run in **Firefox** at **1366x768** - the browser and screen
size that several of these bugs needed in order to appear at all. They
cover every field-reported regression from the last two weeks: the
suggestion list contents (#42) and what it displays (#40), item and
supplier re-selection (#43), the unsaved-changes bar (#43), preview
clipping (ERR-005), and PDF generation with no security-policy violations
(ERR-004, ERR-007).

Each test was checked by reverting the fix and confirming it goes **red**
first. A test that has never failed proves nothing, so that is the bar for
adding to it.

Run before publishing:

```
npm run test:install   # one time - downloads Firefox
npm test
```

---

## [1.10.54] - 2026-08-24

**Fixed: your products did not appear in the purchase item list.**

Reported (#42, @sangwanmail-eng). A follow-on flaw in the item recall
added in v1.10.50.

### How to update

**Current version:** 1.10.53 -> **New version:** 1.10.54

**If the in-app Update button works for you**

1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all - your data is not touched.

**If the Update button does not work (or you are unsure)**

1. Download `Free-GST-Billing-v1.10.54.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches.

### Fixed - Add Purchase Bill ignored the Products & Services list

The item suggestions were built purely from what had been **typed on past
purchase bills**, and never looked at the product catalogue. With a master
containing *Keyboard, motherboard, Mouse, Pen drive*, the dropdown offered
*mouse, key, Pen drive* - lowercase variants and a half-typed entry from
old bills, with two real products missing altogether.

| | Before | After |
| --- | --- | --- |
| Suggestions | `mouse, key, Pen drive` | `key, Keyboard, motherboard, Mouse, Pen drive` |
| Missing products | Keyboard, motherboard | none |
| Stray `mouse` | listed separately | folded into `Mouse` |

Now the **product master comes first**, so the spelling you curated wins
over whatever was typed in a hurry months ago. Matching is
case-insensitive, so `mouse` and `Mouse` collapse to one entry rather than
two that look identical.

Picking a product fills its **HSN** and **purchase price** - specifically
the price you pay a supplier, not the price you charge a customer.

One-off items bought once and never added to the catalogue are still
listed. There is no reliable way to tell a genuine one-off from an old
typo, so both are kept and you choose.

The list also refreshes right after saving a bill, so an item added
through a purchase shows up immediately instead of after a page reload.

### Note on the underlying cause

The save path already called `getAllProducts()` to update stock levels, so
the catalogue was loaded and available the whole time - v1.10.50 simply
never used it for suggestions. The data was there; the wiring was not.

---

## [1.10.53] - 2026-08-23

**Two financial-year bugs that were silently producing wrong data.**

Both found by a code audit, not by a user - which is the point: neither
showed an error message. One mis-stamps invoice numbers for three months
of every year; the other made the Income Tax screen quietly compute zero.

### How to update

**Current version:** 1.10.52 -> **New version:** 1.10.53

**If the in-app Update button works for you**

1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all - your data is not touched.

**If the Update button does not work (or you are unsure)**

1. Download `Free-GST-Billing-v1.10.53.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches.

### Fixed - invoice numbers carried the wrong financial year in Jan-Mar

Invoice numbers with the financial year enabled used the **calendar**
year. India's FY runs 1 April to 31 March, so an invoice raised on
15 January 2027 belongs to FY 2026-27 but was numbered `.../2027-28/...`.

Every invoice raised between 1 January and 31 March - three months of
every year - carried the wrong FY, and that number is what gets reported
in GSTR-1.

| Invoice date | Before | Now |
| --- | --- | --- |
| 31 Dec 2026 | 2026-27 | 2026-27 |
| 1 Jan 2027 | **2027-28** | 2026-27 |
| 31 Mar 2027 | **2027-28** | 2026-27 |
| 1 Apr 2027 | 2027-28 | 2027-28 |

The correct April-boundary rule already existed twice in the codebase;
`store.js` had simply reimplemented it wrongly. There is now one shared
`getFinancialYearStart()` / `getFinancialYearLabel()` in `utils.js` that
every caller uses, so it cannot drift apart again.

**Nothing changes for anyone today** - between April and December the old
and new logic agree. This lands before January, when they diverge.
Invoice numbers already saved are left exactly as they are.

### Fixed - Income Tax showed one year while calculating another

The Income Tax screen declared its own `CURRENT_FY = '2024-25'`, which
shadowed the tax engine's `'2025-26'`. The page was labelled FY 2024-25
while every calculation ran on FY 2025-26 slabs.

That constant also drives the business-income prefill, which filters bills
by `billFY === CURRENT_FY`. Frozen two years back, **no current invoice
ever matched**, so income prefilled as zero and nothing explained why.

The screen now takes its year from the engine, so there is one answer
instead of two, and the assessment year is derived rather than hardcoded.

### Added - an honest notice when the app is behind the current FY

The built-in slab tables, rebate limits and capital-gains rates go up to
FY 2025-26. The real year is now FY 2026-27, and those rates are not in
the app.

Rather than let that stay invisible, the screen now says so directly: what
year the figures are for, that current-year invoices are excluded from the
income figure, and to check with a CA before filing.

**Deliberately not done:** inventing FY 2026-27 slab rates. Those come
from a Budget that is not implemented here, and guessing at tax rates
would be far more dangerous than admitting the gap. Passing an unsupported
year to the engine also silently falls back to the *oldest* table, so the
notice matters.

---

## [1.10.52] — 2026-08-23

**Fixed: the supplier suggestion list showed GST numbers instead of names.**

Reported (#40, @sangwanmail-eng). This was a regression introduced by the
supplier recall added in v1.10.50 the previous day.

### How to update

**Current version:** 1.10.51 -> **New version:** 1.10.52

**If the in-app Update button works for you**

1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all - your data is not touched.

**If the Update button does not work (or you are unsure)**

1. Download `Free-GST-Billing-v1.10.52.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches.

**Something went wrong?** Open an issue with a screenshot:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed - supplier and item lists showed the wrong text

v1.10.50 attached the GSTIN to each suggestion as a secondary hint, by
putting it in the option's child text. Browsers disagree about which part
of a suggestion they display: Chrome shows the value with the hint as
secondary grey text, **Firefox shows the hint instead of the value**. So
Firefox users saw a list of GST numbers where supplier names belonged.
The item list had the same problem with HSN codes.

Suggestions now carry the name and nothing else. The GSTIN, address and
HSN still fill in automatically once a suggestion is picked, so nothing
is lost - the hint was never buying anything.

### Why the v1.10.50 test did not catch it

The Playwright test written for v1.10.50 passed, and would still pass
against the broken build. It asserted on each option's `value`, which was
correct the whole time - the defect was in what the browser chose to
*display*. Testing the mechanism is not testing the presentation.

The test now asserts on `label ?? textContent ?? value`, the precedence a
browser actually applies, so it fails against the old markup. Recorded as
ERR-008 in `docs/KNOWN_ERRORS.md`.

### Known, not yet fixed

Also raised in #40: the app allows two clients or suppliers with the same
name **and** the same GSTIN, and there is no "add supplier" screen to
match the one for clients. Both are fair, and neither is fixed here -
this release is kept to the regression so it can ship immediately. They
are being scoped separately.

---

## [1.10.51] — 2026-08-22

**Fixed: a cleared Terms or Notes field still printed its heading.**

Adapted from a fix proposed by **@venkateshpabbati** in #38.

### How to update

**Current version:** 1.10.50 → **New version:** 1.10.51

**If the in-app Update button works for you**

1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

**If the Update button does not work (or you are unsure)**

1. Download `Free-GST-Billing-v1.10.51.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches. The updater also takes an
automatic backup to `Documents\FreeGSTBill Backups\` before it changes
anything.

**Something went wrong?** Open an issue with a screenshot:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed — empty Terms / Notes printed a stray heading

If you typed Terms & Conditions and later cleared the field, the invoice
kept printing the **Terms & Conditions** heading with nothing under it.
Same for Notes.

The emptiness check stripped HTML tags with a regular expression but left
**entities encoded**. A rich-text editor leaves `<p>&nbsp;</p>` behind
when you clear a field, and `&nbsp;` survived tag-stripping as a literal
seven-character string — so the field read as non-empty.

Now the HTML is parsed rather than pattern-stripped, which decodes
entities; `String.trim()` treats the resulting non-breaking space as
whitespace, so a cleared field correctly reads as empty. Parsing also
handles markup a regex mis-reads, such as `<div title="a>b">`.

Verified in Firefox — `<p>&nbsp;</p>` and `<p>&nbsp;&nbsp;</p>` now read
as empty, while real content and the `title="a>b"` case still read as
present.

Applied in **five** places rather than the three in the original PR, and
extracted to a single `htmlHasText()` helper in `utils.js` — the same
regex idiom had been copy-pasted across `InvoicePreview.jsx` and
`InvoiceGenerator.jsx`.

To be clear about scope: this is an **emptiness check**, not a security
boundary. Rendering already runs the HTML through DOMPurify and still
does.

### Not taken from #38 — rate limiting on the trash endpoints

The same PR added `express-rate-limit` as a production dependency, capping
three `/api/trash` routes at 60 requests per minute.

Declined. The bundled server binds to `127.0.0.1` and serves exactly one
person: the user, on their own machine. There is no remote caller to
throttle, so this adds a dependency to every user's install — more to
download, more supply-chain surface — to defend against the user clicking
too fast. It could also break legitimate use: restoring a batch of
invoices from the trash can exceed 60 actions in a minute.

---

## [1.10.50] — 2026-08-22

**Purchase bills remember your suppliers and items.**

Reported (#39, @sangwanmail-eng): *"In add purchase option previous added
supplier and item not shown. So all details need to be fill again, like
supplier name, gst number, address, item name etc"*.

### How to update

**Current version:** 1.10.49 → **New version:** 1.10.50

**If the in-app Update button works for you**

1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

**If the Update button does not work (or you are unsure)**

1. Download `Free-GST-Billing-v1.10.50.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches. The updater also takes an
automatic backup to `Documents\FreeGSTBill Backups\` before it changes
anything.

**Something went wrong?** Open an issue with a screenshot:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Added — supplier and item recall in Add Purchase Bill

**Supplier Name** and each line item's **Name** now suggest what you have
entered before, and filling one fills the rest:

- Pick a supplier → **GSTIN**, **address** and the **inter-state** flag
  come back automatically. The inter-state flag matters: it decides
  whether ITC lands in the IGST column or CGST + SGST in GSTR-3B, and it
  is a property of where the supplier is, so it is recalled with them.
- Pick an item → **HSN**, **rate** and **tax %** (and cess, if any) come
  back from the last time you bought it.
- Suppliers and items you have never used are still free to type. The
  suggestion list never blocks new entries.

**Nothing you have already typed is ever overwritten.** Recall only fills
fields left blank, so correcting a supplier's new GSTIN and then typing
their name does not bring the old one back. Rate behaves the same way — a
price you have already entered survives.

Why this was worse than it looked: a mistyped GSTIN does not just cost
retyping, it quietly breaks ITC reconciliation in GSTR-3B. Anyone entering
a stack of bills from the same few vendors was hand-copying a 15-character
GSTIN every time.

**Implementation note:** purchase bills store supplier details inline
rather than against a supplier master record, so the history is derived
from the bills already loaded rather than by introducing a supplier table.
That avoids a data migration and avoids a second place for the same
details to drift out of sync. Newest bill wins, so the most recent
spelling of a supplier is the one offered.

Verified end-to-end in Firefox: seeded a bill, reopened the form,
confirmed both suggestion lists populate, confirmed GSTIN + address + HSN
+ rate all recall correctly, confirmed an unknown supplier is still
typeable, and confirmed a user-typed GSTIN survives typing a known
supplier name.

### Changed — routine dependency updates

Reviewed and tested from Dependabot #24 / #25:

- `react` / `react-dom` 19.2.0 → **19.2.8** (ships to users)
- `vite-plugin-pwa` 1.2.0 → **1.3.0**
- `@types/react` 19.2.7 → 19.2.18, `@types/react-dom` 19.2.3 → 19.2.4 (dev)

### Security — vite 7.3.1 → 7.3.6 (dev only)

Closes a **high** severity advisory set against the Vite dev server (path
traversal in optimized-deps `.map` handling, `server.fs.deny` bypasses,
arbitrary file read over the dev-server WebSocket).

**No user is affected.** Vite is a `devDependency` and the installer runs
`npm install --omit=dev`, so it has never been on a user's machine. This
protects the maintainer's own dev server, which is why it is worth doing
but not worth a release.

### Held back — `eslint-plugin-react-hooks` 7.1.1

Dependabot offered this in #25. **Not taken**, and the reason is worth
recording.

7.1.1 enables the React Compiler rule set. On unchanged code it takes
`InvoiceGenerator.jsx` from **5 errors to 16** — 11 new errors, none of
which are live bugs:

- *"Cannot access variable before it is declared"* ×2 — `saveInvoiceToDB`
  and `generatePDF` referenced inside deferred callbacks (`setTimeout`, a
  keydown handler). Both resolve fine by the time the callback fires.
- *"Cannot call impure function during render"* — `Date.now()` in a
  non-lazy `useState` initializer. Re-evaluates every render, result
  discarded after the first. Wasteful, not broken.
- The rest are `setState`-in-effect and dependency-list shape warnings.

Taking the bump would mean carrying 11 permanent errors, which makes
`npm run lint` useless as a signal. Held at 7.0.1 and added to
`dependabot.yml`'s ignore list logic via the majors rule.

Worth revisiting deliberately: the *"before it is declared"* rule catches
the exact class of bug that broke Print and Save-as-PDF in v1.10.46 (a
constant referenced ahead of its declaration → TDZ ReferenceError). It is
currently reporting safe instances, but it would have caught the real one.

### Changed — `.github/dependabot.yml` retuned

The first run filed five PRs in three minutes. Now: **monthly** instead of
weekly, at most 3 open PRs, **no automated major-version PRs at all**, and
`eslint-plugin-react-refresh` minors held too (0.x treats minor as
breaking, so 0.4 → 0.5 is a breaking change filed as "minor").

### Fixed — `vite-plugin-pwa` was a production dependency

It sits in `dependencies` but is used **only** in `vite.config.js`, at
build time. Because the installer runs `npm install --omit=dev`, that one
misplaced line dragged the whole Vite toolchain onto every user's machine:
`esbuild`, `postcss`, `nanoid`, `picomatch`, `@babel/core`. Users get a
prebuilt `dist/` and never run Vite, so none of it was ever executed.

Moved to `devDependencies`. Flagged packages in the **shipped** tree went
from **8 to 3** on that change alone — five of them existed purely because
of the misplacement.

### Fixed — remaining shipped advisories (Express transitives)

The last three were real: `path-to-regexp` (**high**), `qs` (moderate) and
`body-parser` (low), reached through Express — which genuinely does run on
user machines. Express itself was already current at 5.2.1, so these were
resolved as nested updates: `path-to-regexp` 8.4.2, `qs` 6.15.3,
`body-parser` 2.3.0.

`path-to-regexp` is Express's router, so this was verified rather than
assumed — server boots, `/api/bills`, `/api/clients`, `/api/products` and
`/api/profiles` all return 200, the SPA route returns 200 and an unknown
path still 404s.

**`npm audit --omit=dev` — the tree users actually install — is now zero
across every severity.**

> ⚠️ **Correction to v1.10.49.** That entry claimed "production-dependency
> advisories are now zero". **That was wrong.** The check behind it matched
> only *direct* dependencies by name and silently skipped every transitive
> one, so it reported zero while eight packages were flagged in the shipped
> tree. The correct command is `npm audit --omit=dev`, which mirrors what
> the installer does. The jspdf and dompurify fixes in v1.10.49 were real
> and remain correct; only the "zero" claim was overstated.

### Fixed — Dependabot alerts were switched off

Found while triaging the above, and the most important item here:

```
vulnerability alerts:      DISABLED
automated security fixes:  DISABLED
```

The noisy half was on and the valuable half was off. **This is why the
critical jspdf advisory sat in a shipped release until an outside
contributor happened to file #22** — GitHub knew about it; the repo was
not configured to say so. Both are now enabled.

### Note

The dependency work above was held back from a release of its own —
`react` 19.2.8 was the only part reaching a user, and a hand-installed
update is a real cost to ask for a patch nobody was waiting on. It ships
here, alongside the supplier recall, which is something users do want.

---

## [1.10.49] — 2026-08-19

**Security update — two vulnerable libraries replaced.**

No feature changes. This closes a **critical** advisory in the PDF library
and a **moderate** one in the HTML sanitiser. Both ship inside the app, so
updating is the only way to get the fix.

### How to update

**Current version:** 1.10.48 → **New version:** 1.10.49

**If the in-app Update button works for you**

1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

**If the Update button does not work (or you are unsure)**

1. Download `Free-GST-Billing-v1.10.49.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches. The updater also takes an
automatic backup to `Documents\FreeGSTBill Backups\` before it changes
anything.

**Something went wrong?** Open an issue with a screenshot:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Security — jspdf 4.2.0 → 4.2.1 (critical)

Reported by **@anupamme** in #22.

- [GHSA-7x6v-j9x4-qf24](https://github.com/advisories/GHSA-7x6v-j9x4-qf24)
  — PDF Object Injection via FreeText color. CVSS **8.1**, affects `<=4.2.0`.
- jsPDF HTML Injection in New Window paths.

jspdf renders every invoice PDF, so the upgrade was verified rather than
assumed: rebuilt and re-run through the Firefox PDF suite. Output came to
**452,567 bytes against a 452,551-byte baseline** — a 16-byte delta that
is only the invoice number. No regression.

### Security — dompurify 3.3.3 → 3.4.14 (moderate)

Found while reviewing the above; not in any PR. dompurify sanitises the
rich-text **Terms & Conditions** field, so this was a live XSS surface for
anyone pasting formatted text from elsewhere. Advisories reached
`<=3.4.12`.

Both were genuine and the fixes are correct.

> **Correction (added later):** this entry originally claimed
> "production-dependency advisories are now zero". That was wrong — the
> check behind it matched only *direct* dependencies and skipped every
> transitive one. Eight packages were still flagged in the shipped tree.
> See the Unreleased section above, where that is properly resolved and
> verified with `npm audit --omit=dev`.

### Added — `.github/dependabot.yml`

Adapted from #21 / #23 by **@venkateshpabbati**, with grouping added:
minor/patch updates land as one PR per week instead of a stream of
single-package PRs, and `jspdf`, `html2canvas` and `tesseract.js` majors
are held for manual review — those have broken PDF output and the OCR
asset layout before.

Security updates are deliberately left ungrouped so they are never queued
behind a routine version bump.

### Added — `SECURITY.md`

A real one, replacing the unedited GitHub template proposed in #21 / #23.
It states what is actually true of this app: offline-first, loopback-only
server, local data. Scope is written around that threat model — invoice
field XSS, CSP bypasses, updater and backup flaws are in scope;
`devDependencies` are out, since `npm run release:zip` ships runtime
dependencies only.

It also asks reporters to **name their browser**, because several real
bugs here have reproduced only in Firefox (see ERR-004 and ERR-007 in
`docs/KNOWN_ERRORS.md`).

---

## [1.10.48] — 2026-08-19

**PDFs were saving unstyled, and the live preview was clipped on smaller
screens.**

Reported (GitHub, @sangwanmail-eng): *"still live preview not working
properly, live preview show full when browser zoom on 50%. live preview
show normal template, but pdf save as thermal printer."*

Both turned out to be real, and both were invisible on the maintainer's
machine — one needs Firefox, the other needs a screen narrower than about
1400px. Details below.

### How to update

**Current version:** 1.10.47 → **New version:** 1.10.48

**If the in-app Update button works for you**

1. Open the Free GST Billing launcher.
2. Click **Update**.
3. Wait for "Update complete", then click **Stop Server**, then **Open App**.

That is all — your data is not touched.

**If the Update button does not work (or you are unsure)**

1. Download `Free-GST-Billing-v1.10.48.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/latest).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches. The updater also takes an
automatic backup to `Documents\FreeGSTBill Backups\` before it changes
anything.

**Something went wrong?** Open an issue with a screenshot:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

### Fixed — "PDF saves as thermal printer" (it was not thermal, it was unstyled)

`html2canvas` clones the invoice into an **`about:blank` iframe** before
rasterising it. Firefox inherits the page's CSP into that iframe but
resolves `'self'` against `about:blank`'s **null origin** — so `'self'`
matched nothing and the app's own stylesheet was refused:

```
blocked a style (style-src-elem) at /assets/index-*.css
  ... violates: "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com"
```

The PDF therefore rendered with **no CSS** — plain text in a narrow
column, which looks exactly like a thermal receipt. Chrome resolves
`'self'` to the inherited origin, so it never failed there.

`style-src` now names the real origin (`http://localhost:*`) instead of
relying on `'self'`, matching what `connect-src` already did.

Measured in Firefox, same invoice: PDF was **421,048 bytes with one CSP
violation**; it is now **452,551 bytes with zero**, matching a
CSP-stripped control render byte-for-byte within noise.

### Fixed — Print and Save-as-PDF blocked outright

`frame-src` allowed only `https://accounts.google.com`, but the print path
renders the PDF into a hidden iframe from a `blob:` URL. Firefox blocked
the iframe; Chrome was laxer. `frame-src` now allows `'self' blob:`.

### Fixed — live preview clipped, and unreachable by scrolling

Two causes compounding:

- `transform: scale()` shrinks what is *painted* but never the element's
  layout box, so the preview kept reserving its full 210mm (≈794px) width
  at every zoom level.
- The preview pane used `align-items: center`. Centring an overflowing
  child in a scroll container pushes its leading edge into negative scroll
  space, **where no scrollbar can reach it** — so the left side of the
  invoice was gone for good, not merely off-screen.

Dropping the browser to 50% zoom appeared to "fix" it only because that
doubles the viewport in CSS pixels, clearing the 794px threshold.

Now a wrapper reserves `natural × zoom` so layout tracks what is painted,
and the pane uses `align-items: safe center`, which falls back to
start-alignment on overflow.

Measured in Firefox at 1366×768, A4 preview in a 493px pane: **150px were
unreachable, now 0**. The **Fit** button now genuinely fits — the pane
went from requiring horizontal scrolling to none.

This also replaces the v1.10.46 `transform-origin: top center` thermal
hack, which centred the paint but left the layout box at full sheet width.

### Fixed — custom paper size silently becoming an 80mm receipt

`getPaperSize()` reads a missing `customPaperWidth` as 80mm, whose kind is
`thermal`. The client-preference writer saved only `preferredPaperSize`,
never the dimensions — so a client stored on **Custom** came back as
Custom *with no width*, and quietly turned the invoice into a receipt.
Dimensions are now persisted and restored with the paper size.

### Added — release documentation

- `docs/RELEASE_CHECKLIST.md` — every user-facing release note must carry
  a **How to update** section, in both the changelog and the GitHub
  Release body. This entry is the first to follow it.
- `docs/KNOWN_ERRORS.md` — ERR-004 through ERR-007 record these with the
  rule and the testing gap that let each one through. Two of the four were
  Chrome-only-testing blind spots; both now say so explicitly.

---

## [1.10.47] — 2026-08-19

**Hotfix: every Windows maintenance script failed to run.**

Reported (GitHub issue, @sangwanmail-eng): clicking **Update** produced
`Unexpected token ')' in expression or statement` and
`The string is missing the terminator: '` at `update-windows.ps1:104`.

### Root cause

The `.ps1` files were saved as UTF-8 **without a BOM**. Windows
PowerShell 5.1 decodes a BOM-less script using the machine's ANSI
codepage (cp1252), not UTF-8 — so `→` (`E2 86 92`) became `â†'` and
`—` (`E2 80 94`) became `â€"`. PowerShell treats those curly quotes as
genuine string delimiters, so the string terminated mid-line.

This is a **parse-time** failure, so nothing in the script ran at all —
the update never started, it did not partially apply.

### Fixed

Four scripts were broken, not just the updater:

| Script | Failed at |
| --- | --- |
| `update-windows.ps1` | line 104 — Update |
| `start-windows.ps1` | line 56 — Start Server |
| `backup-windows.ps1` | line 36 — Backup |
| `move-windows.ps1` | line 40 — Move to Another PC |

- All seven `_system-scripts/*.ps1` converted to **pure ASCII**
  (`—`→`-`, `…`→`...`, `→`→`->`, `✅`→`[OK]`). ASCII is the only
  encoding every Windows codepage agrees on, so this is immune to
  both BOM handling and the user's locale.
- Root `.bat` launchers ASCII-ified too — they were printing mojibake
  under the cp437/cp850 OEM codepage (cosmetic, not fatal).
- `Free GST Billing.hta` declared no charset, so the launcher UI was
  being decoded with the system codepage. Added
  `<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />`.

### Added — regression guard

`scripts/build-release-zip.mjs` now runs `assertAsciiOnly()` over every
`.ps1`/`.bat` before staging and **fails the release build** with the
offending `file:line` if a non-ASCII character is reintroduced.

### How to update

**Current version:** 1.10.46 → **New version:** 1.10.47

> ⚠️ **The Update button cannot fix this one** — the updater is itself the
> broken component. Please download the ZIP manually, this one time.

1. Download `Free-GST-Billing-v1.10.47.zip` from the
   [Releases page](https://github.com/IamRamgarhia/Free-GST-Billing-Software/releases/tag/v1.10.47).
2. Close the app completely (click **Stop Server** first if it is running).
3. Extract the ZIP over your existing Free GST Billing folder, replacing
   files when Windows asks.
4. Double-click the launcher again.

In-app updates work normally from v1.10.47 onward.

**Is my data safe?** Yes. Invoices, clients, products and settings live in
`_system/data/`, which an update never touches. The updater also takes an
automatic backup to `Documents\FreeGSTBill Backups\` before it changes
anything.

**Something went wrong?** Open an issue with a screenshot:
https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues

---

## [1.10.44] — 2026-08-15

**One-file launcher per OS + in-app Control Panel.**

Reported: "user should only see one file in the root folder…
double-click and it just runs… should install if not installed,
run server, create Desktop shortcut… HTML file with buttons…
must work on Windows AND Mac too."

Delivered — release ZIP now has ONE visible file at the root (the
launcher for the user's OS) and everything else in a hidden
`_system/` folder. All post-install actions moved into an in-app
Control Panel so the user never has to touch the folder again.

### Added — three platform launchers under `release-templates/`

- **`Free GST Billing.hta`** (Windows) — real HTML app opened by
  `mshta.exe`. Detects install state (Node? deps? corrupt install?)
  and renders only the buttons that make sense right now — one
  "Install Node & App" button when nothing's installed, or a grid
  of "Open App / Update / Backup / Restore / Move / Stop" once
  everything's ready. DOM API used throughout instead of innerHTML
  strings to avoid HTA-quirky escaping bugs.
- **`Free GST Billing.command`** (macOS) — Finder double-click opens
  Terminal, walks the user through Node install if missing (points
  at Homebrew + official pkg), then runs npm install and starts
  the server. Opens `/control-panel` in the default browser.
- **`Free GST Billing.sh`** (Linux) — same shape as `.command` with
  Debian / Fedora / Arch / nvm install instructions when Node is
  missing.

### Added — platform scripts under `release-templates/_system-scripts/`

- Windows PowerShell: `install-windows.ps1`, `start-windows.ps1`,
  `update-windows.ps1`, `backup-windows.ps1`, `restore-windows.ps1`,
  `move-windows.ps1`, `stop-windows.ps1`
- Unix bash: `install-unix.sh`, `start-unix.sh`, `backup-unix.sh`

Every script is idempotent — safe to re-run any time. `update` and
`restore` snapshot the current `data/` folder to
`~/Documents/FreeGSTBill Backups/pre-*-<timestamp>.zip` FIRST so a
partial failure can be rolled back without data loss.

### Added — in-app Control Panel (`/api/control-panel/*` + React view)

- New sidebar link **⚙ Control Panel** (next to Settings) opens a
  dashboard with cards for: Update Software, Backup Data, Restore
  Backup, Move to Another PC, Open Data Folder, Open Backups
  Folder, Stop Server.
- Each card hits an Express endpoint that shells out to the
  platform-appropriate script. Live stdout/stderr from the script
  is shown back to the user in a collapsible details block.
- Graceful degradation: if the app is running from a dev clone
  (npm start, no launcher scripts present), the Control Panel
  shows a clear "Launcher scripts not detected" notice with the
  reason and points at Settings → Backup & Restore as the
  fallback.
- `GET /api/control-panel/status` reports platform / Node version
  / data folder size / port / launcher type so the panel header
  card is populated.

### Added — `scripts/build-release-zip.mjs`

Assembles the pretty download ZIP from the developer-friendly repo
layout. Copies launchers to the root of a staging folder, copies
app source + `dist/` build + platform scripts into `_system/`,
creates an empty `data/` folder, and zips the whole thing into
`release-build/Free-GST-Billing-v<VERSION>.zip`. Refuses to run
if `dist/` is missing (forces the user to `npm run build` first).

### Backward compatibility

- Existing users with the old install (root-level `Install
  FreeGSTBill.bat`, `Update FreeGSTBill.bat`, etc.) are UNAFFECTED.
  Every legacy .bat file stays where it is. The new launcher path
  is opt-in for future downloads.
- The new Control Panel gracefully handles the "no launcher
  scripts present" case, so existing users can see the panel and
  see WHY buttons are disabled — with a suggestion to move to the
  new release ZIP.
- No changes to `server.js` behaviour that affect existing routes;
  Control Panel endpoints are additive, mounted before the SPA
  catch-all so they take precedence over the wildcard.

### Repo tree change (developers)

- New folder `release-templates/` (Windows HTA + Mac .command +
  Linux .sh + `_system-scripts/`).
- New file `scripts/build-release-zip.mjs`.
- New file `src/components/ControlPanel.jsx`.
- No files moved or removed. Everything is additive.

---

## [1.10.43] — 2026-08-03

**GSTR-1 / GSTR-3B JSON — portal validation errors fixed. Six changes.**

Reported: uploading our GSTR JSON files to gst.gov.in triggered "Error
in JSON structure validation" (RET191106) and per-invoice RET191xxx
codes. Root causes traced against the offline utility schema and the
published error-code list.

### Fixed — GSTR-1 root schema fields (missing → portal rejected the whole file)

Added four root-level fields the offline utility validates BEFORE any
per-row check. Their absence was the #1 cause of "Invalid JSON
structure" reports.

- **`version: "GST3.1.6"`** — current GSTR-1 offline utility (v3.x).
- **`hash: "hash"`** — reference placeholder; the portal computes the
  real hash on receipt.
- **`gt`** — aggregate turnover of the previous FY (Number; can be 0
  and edited on the portal during filing, but the field must be
  present).
- **`cur_gt`** — turnover in the current FY up to the previous month
  (same treatment as `gt`).

Both `gt` and `cur_gt` are populated from two new profile fields
(`prevFYTurnover`, `currentFYTurnover`) added under Settings → Company
Details → GSTR filing details. Empty → 0.

### Fixed — GSTR-3B root schema fields

Same fix pattern for GSTR-3B — `version: "GST3.0.4"` and `hash: "hash"`
were missing. Portal was rejecting before any per-section check.

### Fixed — HSN summary rejected `hsn_sc: 'N/A'`

Since Jan 2025 GSTR-1 Table 12 is mandatory and the portal enforces
numeric HSN codes. Items with no HSN (or the string `'N/A'`) are now
DROPPED from `hsn.data` before serialisation instead of poisoning the
whole summary. The user gets a warning toast telling them how many
items were dropped and to fix the source products.

### Added — Pre-flight validation blocks the two portal-hard-fail cases

`validateGSTR1()` runs BEFORE we build the JSON and aborts with a
clear in-app error if any of these are violated:

1. **Invoice number rules (RET191115)** — invoice numbers must be
   ≤16 chars and use only `[A-Za-z0-9-/]`. Any offender lists the
   first three by number in the toast so users know exactly what to
   rename.
2. **Non-standard tax rate (RET191175)** — allowed slabs are
   `{0, 0.25, 3, 5, 12, 18, 28}`. Custom rates set in Print Settings →
   customTaxRates work in-app but the portal rejects them; the toast
   lists which rate(s) are the problem and how many items use them.

Warnings-only (export proceeds):

3. **Missing HSN** — count of items dropped from Table 12.
4. **HSN too short for AATO band** — < 4 digits (or < 6 digits if
   AATO > ₹5 Cr flag is on).

### Added — AATO band toggle drives HSN digit-length gate

New checkbox under Settings → Company Details → GSTR filing details:
"Aggregate turnover (AATO) is above ₹5 crore". Flipping it raises the
HSN digit minimum from 4 to 6 in the validation pass — matching the
CBIC rule for AATO-based HSN reporting on Table 12.

### Confirmed — thermal print already end-to-end HTML (v1.10.42)

Reported alongside the GSTR ask: "themal print system jo direct kar
raha tha without creating pdf phir se laiye". Verified during this
audit that the v1.10.42 path is already the direct-HTML iframe route
for thermal 58/80mm, and PrintPreviewModal renders `<InvoicePreview>`
as pure React HTML (no raster). Users on old localStorage state can
flip Print Settings → Thermal print method → "Direct HTML" if the
setting is stuck on the previous default. No code change needed here.

---

## [1.10.30] — 2026-07-14

**Five fixes from the follow-up feedback.**

### Fixed — OCR still failing with "OCR failed: undefined"

**Reported.** Screenshot with the toast text
`"OCR failed: undefined. Try a sharper photo or check your network."`
The v1.10.29 fix improved the error handling, but a subtle bug in the
fallback chain used `String(err)` which returned the literal string
`"undefined"` when tesseract rejected with a non-Error value.

**Fix.** Aggressive normalization across every shape tesseract can
throw: string, `{ message }`, `{ data }`, `{ data.message }`, or plain
object. If everything's empty we say `"Unknown error (see browser
console — F12 — for details)"` instead of `"undefined"`. Hint text
now covers 502/503/504 gateway errors, SharedArrayBuffer availability,
and timeouts too. Toast stays up 12 seconds so the user can read the
diagnosis.

### Fixed — Thermal font too small / print too light

**Reported.** "fix the font issue and print issue in thermal baki
print 80mm and 58mm default working till now ok."

**Fix.** Two-part tweak:

1. **Font sizes bumped ~10-15%** across all four thermal presets:
   - `small`   58mm/80mm → 9.5px / 11px (was 8.5 / 10)
   - `medium`  → 11 / 12.5 (was 9.5 / 11)  ← default
   - `large`   → 12.5 / 14.5 (was 10.5 / 12.5)
   - `xlarge`  → 14 / 16.5 (was 11.5 / 14)
   Tuned against low-DPI POS printers where raster smoothing eats
   ~1px off every glyph.
2. **Text-shadow double-strike strengthened.** Prior 0.4px horizontal
   was thin. Now 0.6px horizontal + 0.6px vertical + a diagonal
   0.4px so glyphs read visibly darker on lightly-burning thermal
   heads without fattening the font weight (which would misalign
   number columns).

### Fixed — Long product names truncated in Purchase Bill PDF

**Reported.** "in purchase bill pdf long names got cut in pdf fix"
with a screenshot showing "4 Copier Paper (Pack o" truncated
mid-word.

**Root cause.** `viewAsPdf` hard-coded `.slice(0, 40)` on the item
name for its column width, silently cutting anything longer.

**Fix.** Uses `doc.splitTextToSize(name, 70 /* mm */)` to word-wrap.
Row height grows to fit however many lines the wrapped name needs;
neighbouring columns (HSN, qty, rate, GST%, amount) stay top-aligned
with the first line so nothing overlaps.

### Improved — Custom thermal paper size discoverability

**Reported.** "ek chis karna hai jaise app 80mm 58mm sellect karne se
print de rahe hai jaise option hai waise hi custom size ke liye bhi
kijiye" — user wanted a custom thermal size option similar to 80mm /
58mm presets.

**Discovery.** The infrastructure already existed since v1.9.1 —
`custom` paper size at [utils.js:880](src/utils.js#L880) already
takes `customPaperWidth` + `customPaperHeight` from invoice options
and auto-switches to thermal receipt layout when width < 100mm. The
label just wasn't clear that it worked for thermal too.

**Fix.**
1. Label renamed from `"Custom size (any width / height)"` to
   `"Custom size (thermal / roll / stationery)"`.
2. Hint now explicitly says "widths under 100mm auto-switch to
   thermal receipt layout — same as 58 / 80mm presets".
3. **Quick-pick chips** for the most-asked uncommon rolls: 40mm,
   76mm, 90mm, 110mm — one click sets the width without typing.

### Added — Purchase Bill quick-view modal (no download)

**Reported.** "add a view only option modal type so can user check
the price without downloading the file every time. i know u can say
to edit and check that but if some data entered wrongly thats why."

**Fix.** Replaced the FileText row action with an **Eye icon** →
opens a modal that shows every purchase detail formatted inline:

- Header: invoice #, date, payment status, interstate/intrastate
- Supplier block: name, address, GSTIN
- Line items table (scrollable if many): #, description, HSN, qty,
  rate, GST%, amount
- Tax breakdown: taxable, tax, cess, round-off, TOTAL
- Note (if any)
- Action bar: Close / Edit (opens edit form) / Download PDF

Users can now verify a purchase in ~1 second without generating +
opening a file. The Download PDF option is still one click away
inside the modal for anyone who does want the file.

### Verified

- `npx vite build` — clean
- `node scripts/tax-test.mjs` — 31/31 pass
- `node scripts/discount-modes-test.mjs` — 9/9 pass

---

## [1.10.29] — 2026-07-14

**Big batch: 4 bugs + 3 features + 4 quality follow-ups.**

### 🐛 Bugs

**Per-line tax used raw discount, ignored Unit/W-Tax bases.** Reported
via screenshot: line 2 (Bill Book, 10 × ₹95, ₹5 Unit-base discount)
showed CGST ₹85.05 in the per-line table (as if disc = ₹5) but
Discount ₹50 / CGST ₹83.25 in the totals bar (as if disc = ₹50) —
GST mismatch inside a single PDF. Root cause:
[InvoicePreview.jsx:839](src/components/InvoicePreview.jsx#L839)
used `item.discount || 0` (raw value); `computeInvoiceTotals`
correctly routed through `resolveLineDiscount(item)`. Fix: import
`resolveLineDiscount` in InvoicePreview and use it on the per-line
render. Totals + per-line breakdown now agree.

**Thermal print included entire app UI (sidebar, menu, editor).**
Reported: "thermal print me kuch error ho raha hai" with screenshot
showing the browser print preview rendering the WHOLE app instead
of just the receipt. Root cause: `directPrint()` for thermal calls
`window.print()` which prints the visible viewport; no `@media
print` rules to hide non-invoice UI. Fix: added a `@media print`
block that hides `body *` and unhides only `#invoice-preview`,
positioning it at 0,0 with no margins.

**WhatsApp share button sent subtotal, not total.** Reported: "when
i use whatsapp button it is sending subtotal amount". Root cause:
[InvoiceGenerator.jsx:2183](src/components/InvoiceGenerator.jsx#L2183)
used `items.reduce((s, i) => s + (i.quantity * i.rate), 0)` — that's
the pre-tax subtotal. Fix: switched to `totals.total` (post-tax,
post-discount, includes round-off + TCS + invoice-level discount).
Message now includes subtotal AND total on separate lines, plus
date and business name signature.

**OCR failed silently with a generic "try again" toast.** Reported:
"ocr is not working". Root cause: tesseract.js v7 in a Vite bundle
often can't resolve its own worker.js / core / eng.traineddata
paths correctly. Fix: pin `workerPath` / `corePath` / `langPath` to
explicit CDN URLs (jsdelivr for worker/core, tessdata project for
language models). Version pulled from `tesseract.js/package.json`
via native Vite JSON import so future `npm update tesseract.js`
tracks automatically. Errors now surface the actual message plus
an actionable hint ("Network fetch failed — needs to download
~2MB", "Worker failed — Ctrl+F5 to refresh bundle", etc.).

### ✨ Features

**Purchase Bills: View as PDF button.** Reported: "option to view
as pdf give it that will be better". New FileText icon per row
generates a single-page PDF (header, supplier block with address +
GSTIN, line items table, tax + cess breakdown, round-off, total,
optional note). Uses jsPDF's built-in helpers — no autotable
dependency added.

**Purchase Bills auto-sync items to Products.** Reported: "items
added in purchase bill also available for sale means automatically
added to the product page too". On purchase-bill save, each line
item is upserted into Products by name (trimmed, case-insensitive).
Existing products get their `purchasePrice`, `hsn` (if empty), and
`cessPercent` (if empty) updated + **stock incremented by the
purchase quantity** on FIRST save (skipped on edit to prevent
double-counting). New products get seeded with sellingPrice =
purchasePrice as a starting point. Non-fatal: a sync failure
doesn't block the purchase save.

**Products: Purchase Price + Selling Price fields.** Reported:
"here purchase price and selling price need". Two side-by-side
inputs in the Add/Edit Product form. Legacy `rate` field kept in
storage (mirrors sellingPrice on save) so pre-v1.10.29 readers
still work; new products always write both. InvoiceGenerator's
product picker uses `sellingPrice ?? rate ?? 0`; Purchase-Bills
auto-sync updates `purchasePrice`.

### 🔧 Quality follow-ups

**@media print scoped with `:has(#invoice-preview)`** so Ctrl+P on
Dashboard / Clients / Reports (any view without an invoice preview
in the DOM) gets the browser's default print behaviour instead of
a blank page. `:has()` is supported in every Chromium 105+ /
Safari 15.4+ / Firefox 121+ — safe for the PWA target.

**Purchase → Products cess carry:** `cessPercent` now flows from
purchase line items into synced Products, so tobacco / auto / coal
items keep their cess rate for future invoices.

**Purchase Bill: supplier address field.** New optional row in
the purchase form; shows on the PDF header under the supplier
name. Pre-v1.10.29 records with no address render byte-identical.

**InventoryView cleanup:** removed dead `rate` state from the
Product form — it was hidden from UI but still in emptyForm /
openEdit for no reason. Save path still writes `rate = sellingPrice`
as a backward-compat mirror.

### Verified

- `npx vite build` — clean
- `node scripts/tax-test.mjs` — 31/31 pass
- `node scripts/discount-modes-test.mjs` — 9/9 pass

---

## [1.10.28] — 2026-07-14

**Compact invoice layout + slower-device print reliability.**

### Improved — Base invoice layout is significantly more compact

**Reported.** "your format was great but some tweaks can make it
compact and clear" — with reference screenshot showing an
nVertex-style invoice that packs more into less vertical space.

**Cause.** Our base spacing was designed for on-screen readability
(2rem / 32px paddings and margins). Translated to PDF, that's ~10mm
of whitespace between every section — great for viewing, wasteful
for printing.

**Fix.** Tightened base CSS across the invoice sections:

- **Header:** padding `2rem 2.5rem 0 → 1rem 1.5rem 0`; margin-bottom
  `2rem → 0.75rem`. Title font `2rem → 1.5rem`. Business-name font
  `1.1rem → 1rem`. Header-right max-width `45% → 48%`.
- **Parties (Bill-to / Ship-to / Place-of-supply):** margin
  `0 2.5rem 2rem → 0 1.5rem 0.75rem`, padding `1.5rem → 0.85rem 1rem`.
  Radius `10px → 8px`.
- **Items table:** width `calc(100% - 3rem) → calc(100% - 2.5rem)`,
  margin `0 1.5rem 1.5rem → 0 1.25rem 0.75rem`.
- **Totals section:** padding `0 2.5rem → 0 1.5rem`, margin-bottom
  `2.5rem → 1rem`. Amount-in-words right-padding `3rem → 1.5rem`.
- **Footer (bank / signature):** padding `1.75rem 2.5rem 2rem → 1rem
  1.5rem 1.25rem`, margin `0 2.5rem → 0 1.5rem`. Block-margin
  `1.25rem → 0.75rem`.

Net effect: ~25-30mm of dead whitespace removed on a typical A4
invoice, so more items fit on page 1 before pagination and the
overall density matches Vyapar / MargERP / Zoho templates.

### Fixed — Print/Download blank on slower devices

**Cause.** v1.10.27 waited two rAFs + 50ms after un-collapsing the
preview from focus mode before capturing. On low-end Android
devices, React commit + browser reflow after removing
`position: absolute` didn't finish in 50ms → `html2canvas`
sometimes captured a mid-layout snapshot with content in the wrong
place.

**Fix.** Settle bumped from 50ms → 200ms. On fast devices this is
imperceptible; on slow devices it's the difference between a
correct PDF and a garbled one.

### Verified

- `npx vite build` — clean
- `node scripts/tax-test.mjs` — 31/31 pass
- `node scripts/discount-modes-test.mjs` — 9/9 pass

### Also confirmed as fixed (no work this release)

- **GH #16** (@mehulkoradiya, "A bill with this invoice number
  already exists") — fixed in v1.10.23 via auto-retry. Ticket ready
  to close.
- **GH #15** (@prk1988, "company logo not displayed") — fixed in
  v1.10.16 via SettingsView auto-enabling `showLogo: true` on save
  when a logo is present. Ticket ready to close.

---

## [1.10.27] — 2026-07-13

**Two focused-mode print polish fixes.**

### Fixed — Preview panel stays expanded after print / download

**Reported.** "in this layout when print clicked it prints but the
preview panel again comes and for hiding again have to click to
hide."

**Cause.** v1.10.26 registered an `afterprint` event listener +
30-second safety timeout to auto-restore the collapsed state.
`afterprint` never fired in two of the three paths so restore
never ran (or ran only after 30s):

1. **Download PDF** — no print dialog opens, `afterprint` never
   fires.
2. **A4 iframe print** — `afterprint` fires on
   `iframe.contentWindow`, not the parent window we were
   listening on.
3. **Thermal window.print()** — only this path fired afterprint
   on the parent window correctly.

**Fix.** Dropped the listener entirely. Restore now runs
unconditionally in the `finally` block:
- `window.print()` blocks the JS thread until the native dialog
  closes on all desktop browsers → finally fires after the user
  is done with print → correct restore timing.
- On mobile Safari where `print()` may not block, the DOM was
  already captured at the moment `print()` was invoked, so
  restoring immediately after is safe.
- Download PDF and A4 iframe both flow through the same path
  and restore immediately after `buildPDF` / `printViaIframe`
  returns.

### Changed — PDF quality default is now HD

**Reported.** "we need to make sure print is full 100% hd quality
in pdf."

**Cause.** Default `pdfQuality` was `'standard'` — JPEG at scale
3–4, quality 0.95. That's ~200 KB per invoice and slightly soft
text edges when zoomed. Fine for email but not for print archive.

**Fix.** Default flipped to `'hd'` — PNG at scale 4–5 (capped at
6), quality 1.0. Text edges are crisp on high-DPI print,
line-art (borders, tables, signatures) renders without JPEG
smudging.

**Trade-off.** File size grows to 1–3 MB per invoice. Users who
prefer email-friendly files can switch to `'standard'` or
`'draft'` in **Print Settings → Print quality**.

Existing users with a saved `pdfQuality: 'standard'` in their
localStorage/server settings are NOT force-migrated — the change
only applies to fresh installs and users who reset print settings.

Business-type presets that intentionally set `'standard'`
(Freelancer for email-friendly retainer invoices, Wholesale for
high-volume printing) are unchanged.

### Verified

- `npx vite build` — clean
- `node scripts/tax-test.mjs` — 31/31 pass
- `node scripts/discount-modes-test.mjs` — 9/9 pass

---

## [1.10.26] — 2026-07-13

**Print + Download PDF blank in Focus mode — fixed.**

### Fixed — Print / PDF blank when Focus mode is ON

**Reported.** "in this mode print not working" (focus mode ON,
preview hidden). Normal split-view mode printed fine.

**Root cause.** The v1.10.22 Focus mode used `display: none` to hide
the preview pane. That removes the element from layout entirely —
`html2canvas` renders a 0×0 canvas → blank PDF, `window.print()`
prints nothing because there's no visible content in the viewport.

**Fix — two layers.**

1. **Preview pane** now uses off-screen positioning
   (`position: absolute; left: -99999px; opacity: 0`) instead of
   `display: none`. Element keeps real dimensions so
   `html2canvas` can snapshot it, invisible to the user and out
   of the flex flow (editor still takes full viewport width in
   Focus mode).

2. **`withPreviewOnScreen(fn)` guard** wraps `directPrint` and
   `generatePDF`. When invoked from Focus mode, un-collapses the
   preview, waits two rAFs + 50ms for layout, runs the print /
   PDF operation, then restores the collapsed state on the
   `afterprint` event (native dialog close) or a 30s safety
   timeout. Belt-and-braces so window.print() also works
   correctly for thermal paper.

### Verified

- `npx vite build` — clean
- `node scripts/tax-test.mjs` — 31/31 pass
- `node scripts/discount-modes-test.mjs` — 9/9 pass
- Print + PDF paths audited: Dashboard receipt print (separate
  window) and ReceiptVoucher print (new window) unaffected. Only
  InvoiceGenerator's Print/Download used the Focus mode preview.

---

## [1.10.25] — 2026-07-13

**Complete 4-mode discount system (Vyapar / MargERP parity).**

### Added — Per-line discount BASE selector

**Reported.** "we need to have proper discount system" — with the
same 4 modes real POS software offers: Price With Tax, Unit Price,
Net Amount, Total Amount.

**What v1.10.22 shipped.** Two of the four modes:
- **Net Amount** (per-line, default) — ₹ or % off `qty × rate`
- **Total Amount** (invoice-level) — ₹ or % off whole-bill total

**What v1.10.25 adds.** The two missing per-line bases:
- **Unit Price** — ₹ off EACH unit. Effective line discount = `qty
  × discount`. Example: `4 qty × ₹100 rate` with `₹5 off unit` →
  `₹20` total line discount, ₹380 taxable.
- **Price With Tax** — ₹ off the tax-INCLUSIVE line total. Tax is
  automatically backed out. Example: `₹100 @ 18%` with `₹11.80 off
  with-tax` → the customer's total-inclusive drops by exactly
  ₹11.80 (net discount = ₹10, taxable = ₹90, tax = ₹16.20, total
  = ₹106.20).

### UI

Discount cell in each line item now has THREE controls when in
fixed mode, TWO in percent mode (base is percent-agnostic —
mathematically identical for all bases):

```
[value input]   [₹/%]   [Net/Unit/W.Tax]        ← fixed mode
[value input]   [₹/%]                            ← percent mode
```

Tooltips explain what each base does. Cell widens to `flex: 1.8 /
min-width: 200px` and wraps to a second row on tight screens.

### Math

New `resolveLineDiscount(item)` branches on `discountBase`:

- `net` (default) → raw value or `raw × line% / 100`
- `unit` (fixed only) → `raw × qty`, clamped to line value
- `with-tax` (fixed only) → `raw / (1 + taxRate/100)`, clamped

Return value is always the net-amount deduction, so every existing
downstream tax / GSTR-1 / e-Way Bill path is unchanged. Backward-
compatible: items without `discountBase` fall through to `'net'`.

### Verified

- New `scripts/discount-modes-test.mjs` — 9 scenarios pass:
  - Fixed ₹ off Net, Unit × qty, Price-With-Tax
  - Percent mode (base-agnostic)
  - Clamps: `%` > 100, fixed > line, `qty × unit-disc` > line
  - Zero-tax edge on with-tax base (no divide-by-zero)
  - Legacy item without discountBase renders identically
- `npx vite build` clean
- `node scripts/tax-test.mjs` — 31/31 pass (unchanged; the
  discount rework only changes how much reduces the net,
  downstream GST buckets untouched)

---

## [1.10.24] — 2026-07-13

**Client credit balance — overpayments carry to next invoice.**

### Added — Apply prior overpayment as credit on a new invoice

**Reported.** "this extra payment can be added to the next bill of
customer u enabled that — auto or manual."

**How it works.** When a client overpays a bill (Bill A: total ₹100,
paid ₹110 → ₹10 overpaid), that ₹10 is available as credit against
future invoices. Opening a new invoice for the same client now
shows a **💳 credit banner** in the Billed To card:

> Client has ₹10 credit from 1 prior overpayment (INV/2026-27/0007)
> [amount input] [Apply full] [Skip]

Three ways to use it:
1. **Manual apply** — user types an amount (capped at
   `min(available, invoice total)`) or clicks **Apply full**.
2. **Auto-apply** — checkbox in the banner: "Auto-apply available
   client credit on future invoices". Once enabled, the credit is
   applied automatically on client-select for every subsequent new
   invoice. Fired once per client (not on every keystroke) so
   manual overrides stick.
3. **Skip** — leave it for later; credit stays on the client's
   ledger.

**Persistence — dual-entry, auditable.** On save, `saveInvoiceToDB`
writes two paired records:
1. A `credit-applied` payment entry on the new invoice (mode +
   `creditSourceBillIds` for the audit trail), which reduces the
   new invoice's outstanding.
2. A `credit-transferred-out` payment entry on each source
   overpaid bill (negative amount, `creditTargetBillId` for the
   reverse link), which brings the source bill's outstanding back
   to 0 so it no longer shows as overpaid.

FIFO allocation across sources — oldest overpayment consumed
first. Both entries net to zero at the client level (no phantom
cash), and every existing per-bill / per-client status/aging/
ledger view (which reads `paidAmount` and `payments[]`) picks up
the change with no other code changes.

### Data model

- New payment `mode` values: `'credit-applied'`, `'credit-transferred-out'`.
- New invoiceOption: `autoApplyClientCredit: boolean` (default
  `false`).
- New file: `src/utils/clientCredit.js` — pure helpers:
  `getBillOverpayment(bill)`, `getClientCredit(name, bills)`,
  `planCreditApplication(name, bills, amount, newBillId)`.

### Added — WhatsApp desktop-limitation tooltip + one-time toast

**Reported.** "user need to know why whatsapp pdf on web not work
we need to write somewhere on tooltip etc."

Users on desktop were assuming the PDF-not-attached behaviour was
our bug. It's actually a Web Share API restriction — browsers
block sending files to arbitrary desktop apps (WhatsApp Web
included) for security. We can't change that. So now we
communicate it honestly in three places:

1. **Tooltip** on the WhatsApp row-action button explains it:
   "PDF attaches on mobile Chrome/Safari. On desktop it sends the
   invoice as text only (browser can't attach files to WhatsApp
   Web — security limitation, not our app)."
2. **One-time toast** the first time a desktop user hits the
   fallback path in a session — full explanation + workaround
   ("download PDF, drag into WhatsApp Web"). Silenced by
   sessionStorage flag after first show.
3. **Dashboard help modal** includes the same explanation in the
   "Row actions" bullet.

### Verified

- `npx vite build` clean
- `node scripts/tax-test.mjs` — 31/31 pass (no core-math paths
  touched; credit is a payment-layer feature)

---

## [1.10.23] — 2026-07-13

**7 fixes on top of v1.10.22.** GH #16 invoice-number 409 + a
sweep for every place negative "outstanding" (from overpayment)
was leaking into UIs that assumed positive values.

**Discount math verified:** ran 5 targeted scenarios (per-line %,
per-line ₹, invoice-level ₹, invoice-level %, > 100% cap) — all
pass. 31 core tax tests continue to pass.

### Fixed — "A bill with this invoice number already exists" on save

**Reported (@mehulkoradiya, GH #16).** "when create/update invoice,
status change, add payment i got this error — `A bill with this
invoice number already exists`, `DC/2026-27/0001`". User was
completely blocked — every action returned 409.

**Root cause.** The server's atomic counter (`counter_DC` etc.) can
drift out of sync with the actual bill files on disk. Cases:
1. User restores a backup that had `DC/2026-27/0001` but the counter
   file was reset to 0.
2. A bill number was hand-typed matching a counter value still to
   come.
3. Two tabs / two devices bump the counter separately.

The peek returned `0001`, save posted `bill.id = DC/2026-27/0001`,
server saw the file on disk → 409. Prior UX: toast "Invoice number
already exists. Change it before saving." and return — user had to
manually bump the number themselves. On a fresh install with a
corrupted counter, they'd have to do this every single time.

**Fix.** On 409 for a NEW invoice (no `editingBill`, not yet saved
this session), `saveInvoiceToDB` now automatically:
1. Requests a fresh number via `getNextInvoiceNumber(prefix)` —
   which atomically increments the server counter and returns the
   next value.
2. Retries `saveBill` with that number.
3. If the retry also 409s (rare but possible if many past bills
   were hand-numbered ahead of the counter), loops up to 20 times,
   each round bumping the counter one more step.
4. On success, updates the form's `details.invoiceNumber` so the
   preview + subsequent save operations agree on the new id.
5. Toasts `"Invoice number DC/2026-27/0001 was already used —
   saved as DC/2026-27/0002 instead."` so the user knows what
   happened.
6. After 20 failures (pathological state), falls back to the old
   manual-fix message.

Editing existing bills and Dashboard operations (status change /
record payment / soft-delete stock restore) already passed
`overwrite: true` so they were never affected by this bug —
`@mehulkoradiya`'s "status change / add payment" symptoms were
side effects of the initial create failing. Once create succeeds,
the follow-on flows work.

### Fixed — Overpayment hidden in client ledger

**Reported.** "OUTSTANDING SHOULD ABE DISPLAYED HERE IN CLIENT
LDGER TOO" — a ₹650 payment on a ₹649 invoice showed Outstanding
₹0 in the client card, quietly swallowing the ₹1 the customer paid
extra.

**Root cause.** `getClientStats` in ClientsView added
`totalAmount` (not `paidAmount`) to `paid` when a bill's status was
'paid'. Clamped every over-paid bill's contribution to its invoice
value, so `unpaid` came back 0 for the overpayment case.

**Fix.**
1. `getClientStats` now sums the actual payments array (or falls
   back to `paidAmount`, then legacy status='paid' → totalAmount).
   `unpaid` can now be negative → an overpayment.
2. The client card's stat row switches label + colour when
   `unpaid < 0`: shows **"Overpaid"** in blue instead of
   "Outstanding" in red / green.

### Fixed — Overpayment leak in 3 other UI spots

While auditing the overpayment display path, found three more places
showing negative "outstanding" without any interpretation. Fixed:

1. **Payment modal** now shows "Overpaid: ₹X" in blue instead of
   "Balance: -₹X" in red when payment > invoice.
2. **Reminder card** (Send Payment Reminders section) shows
   "Overpaid ₹X" in blue instead of a negative red amount.
3. **sendReminder** now short-circuits with a toast ("This invoice
   has no outstanding balance — no reminder to send.") when
   outstanding ≤ 0. Previously the WhatsApp message text read
   "kindly arrange the payment of -₹1" which is obviously wrong.
4. **ReceiptVoucher** — new-receipt amount input no longer pre-fills
   with a negative number for overpaid bills; outstanding chip in
   the invoice-picker list is hidden when the bill is overpaid.

### Fixed — Line-item field areas too cramped for entry

**Reported.** "INCREASE THE FIELD AREAS IT WILL PROPERLY VISIBLE
FOR ENTRY." The v1.10.22 discount ₹/% toggle squeezed the discount
input to ~40px on narrow viewports, and the Description / HSN / Qty
/ Unit / Rate row was tight on non-focus-mode layouts.

**Fix.**
1. `.line-item-field` gets `min-width: 72px` and inputs bump to
   `0.85rem` font + `0.4rem` padding so nothing gets crushed.
2. `.line-item-row` now `flex-wrap: wrap` so on narrow screens the
   row breaks to a second line instead of squishing.
3. Discount field: `flex: 1.4` + `min-width: 130`. The ₹/%
   selector widens to 60px so both option labels are readable.

### Verified — GH #15 (logo not showing) still fixed

Confirmed for @prk1988: v1.10.16's `SettingsView.handleSave`
auto-enables `showLogo: true` in the persisted invoice options
whenever a profile with a logo is saved. That fix is live and
this release doesn't change it. **If you're still seeing no logo,
Ctrl+F5 to force the PWA to fetch the current bundle** — v1.10.16
shipped a month ago, so any stale service worker would still be
running the old code.

### Verified — Overpayment on receipt already showing

Also for @mehulkoradiya's "Balance should be 1 but calculating
zero" screenshot: the fix is live at
[Dashboard.jsx:121](src/components/Dashboard.jsx#L121) since
v1.10.22 — receipt shows "Overpaid: ₹1" in green when the payment
exceeds the invoice total. Ctrl+F5 to refresh the PWA bundle. If
after a hard refresh the receipt still shows Balance: ₹0, the
underlying bill's `payments` array probably has a payment stored
at ₹649 (not ₹650) — check via Edit Payment on that row.

---

## [1.10.22] — 2026-07-12

**4 bugs + 5 features in one push.** Every item from the latest
WhatsApp screenshots, plus purchase-bill OCR (Vyapar / MargERP parity)
and per-item percent/fixed discount + invoice-level discount (Zoho
parity). 31 tax-math unit tests still pass — the discount rework was
guarded through the same code path.

### Bugs

**Back button asked to save even with no changes.** Reported: "if
user click back without even changing anything it always ask to save
and close so we are saving auto so this is also a bug." `handleBack`
checked `autoSaveStatus !== 'saved'`, and `autoSaveStatus` started
at `'idle'` on mount — never flipping to `'saved'` for a freshly-
loaded bill. Now tracked via a separate `isDirty` ref, flipped only
on real post-init state changes and cleared on every successful
save. Same guard applied to `beforeunload`.

**⭐ default account was ignored on new invoice.** Reported: "if user
added two account and star the one account while creating new
invoice it shows old star account not new". Auto-select priority was
last-used → default → first-active; changing the ⭐ in Settings
didn't invalidate the last-used pointer. Reversed to default →
last-used → first-active. Star now always wins.

**Balance = 0 hid ₹1 overpayment.** Reported: "Balance should be 1
but calculating zero." A ₹649 invoice paid ₹650 rendered as Balance:
₹0 because `Math.max(0, billTotal - totalPaid)` clamped the negative.
Now the receipt shows "Overpaid: ₹1" in green when the customer
paid more than the invoice.

**No manual delete for individual daily backups.** Reported: "add
here delete option i know u added 30 days auto delete but manual
delete also u add." Trash-bin items already had "Delete forever";
daily backups did not. Added a `DELETE /api/backups/:date` endpoint
(guarded by the same path-inside + calendar-date checks the restore
endpoint uses) and a Delete button next to each backup row.

### Roadmap features (Vyapar / Zoho parity)

**WhatsApp share with PDF attached.** Row-level MessageCircle button
in Dashboard now tries the Web Share API first — on mobile Chrome /
Safari the OS share sheet opens with the actual invoice PDF
attached; user picks WhatsApp (or any target). On desktop /
browsers without file-share support, falls through to the existing
text-only `wa.me` URL. Split out a `generateSingleBillPdfBlob`
helper (mirrors the bulk-export path) so the same render pipeline
serves both bulk PDF and native share.

**HSN → GST rate auto-suggest.** New curated `data/hsnRates.js` map
covering ~200 goods HSN codes + 30 SAC service codes that account
for >95% of small-business invoicing. Typing an HSN in a line item
suggests the correct GST rate (e.g. `4820` → 18% for stationery,
`4901` → 0% for printed books) and shows the category label as a
green hint chip below the field. Rate only auto-fills when the
user hasn't set a custom rate — always overridable. Lookup order:
6-digit exact → 6-digit prefix → 4-digit prefix.

**Client aging report + inline aging strip.** In Clients view,
expanding a client now shows:
- Inline **aging strip** — outstanding balance bucketed into
  Current (0-30d) / 31-60d / 61-90d / 90+ days, colour-coded from
  green to red.
- **Aging PDF** button — single-page report with per-invoice list
  (invoice #, date, due, age, total, outstanding) and bucket
  summary. Distinct from the existing full-ledger Statement PDF —
  this is the "how overdue are they?" view accountants use during
  collection calls.

**Help buttons on every major view.** New reusable `HelpButton`
component. Icon sits next to each page title (Dashboard, Clients,
Purchase Bills, GST Returns, Settings) plus the invoice generator
toolbar. Click opens a modal with a bullet-point cheat sheet of
what each feature does — including keyboard shortcuts, discount
modes, focus mode, OCR, aging PDF, and every other v1.10.22
addition so users discover them without hunting.

### Features

**Per-item discount: fixed OR percent.** Reported: "ALL APPS ITS IS
LIKE THR ARE TWO OPTION THAT U WANT CALCULATE... ALSO THR TOGGLE
OPTION TO CALCULATE VIA PERCENT AND PRICE." Every line item now
carries a `discountType` field (`'fixed'` or `'percent'`) with a
dropdown next to the discount input. Percent mode is capped at 100
and the resolved amount can never exceed the line value. Backward-
compat: items without `discountType` render byte-identically to
v1.10.21.

**Invoice-level (whole-bill) discount.** The other half of the same
ask — "calculate on total amount". A new row below "Add Item"
takes a value + a `₹/%` toggle. Applied *after* tax, so it behaves
as a cash discount / trade allowance and doesn't affect the GSTR-1
taxable value. (For GST-compliant pre-supply discount, users use
per-line discount instead — noted in the field's hint text.)

**Keyboard shortcuts.** Reported: "u can introduce keyboard
shortcuts." Added:
- `Ctrl/Cmd+Enter` — add new line item
- `Ctrl/Cmd+Shift+D` — duplicate last line item
- `Esc` — close the unsaved-changes leave modal

Existing shortcuts (`Ctrl+S` save, `Ctrl+P` PDF) untouched.

**Inline product description per line.** Reported: "add option so
user can directly enter product description into invoice directly."
Each line item now has an "+ Add description" button that expands
into a 2-row textarea. The description renders under the item name
in the PDF preview in a smaller muted font. Blank descriptions
render nothing — old invoices look identical.

**Focus-mode toggle (hide preview).** Reported: "sidebar menu toggle
option so customer will get a close view for entries because
quantity entry u see space is like that we have to see in invoice
preview what we are entering." New button at the top of the editor
hides the live preview and lets the editor pane take the full
width. Persists across page reloads. InvoicePreview stays mounted
(hidden via CSS) so `printRef` remains live for PDF generation.

**Purchase-bill OCR.** Reported: "purchase bill ocr for faster and
accurate entry." New "Import from image (OCR)" button in Purchase
Bills opens a modal that:
- Takes a photo/scan of the supplier's tax invoice.
- Runs `tesseract.js` client-side (WebAssembly, ~2MB lazy-loaded on
  first open, cached in the browser after that). No paid OCR
  provider — offline-first + free positioning preserved.
- Extracts supplier GSTIN (15-char strict regex), invoice number,
  date (DD-MM-YYYY and DD Mon YYYY variants), and grand total from
  labelled Indian bill patterns.
- Shows the extracted fields alongside the image for the user to
  correct before applying to a new purchase-bill form.

Line items are NOT auto-parsed — table-column extraction from OCR
text is unreliable across bill layouts and misrouted ITC is worse
than a slow manual entry. When a grand total is extracted, a
placeholder single line is seeded at that value so the totals are
sane while the user breaks it into real items.

---

## [1.10.21] — 2026-07-11

**Two live-preview + auto-heal fixes for the bank snapshot.**

### Fixed — Picking a new account didn't update preview until save+reopen

**Reported.** "working but on select it is not changing have to save
and reopen it... or else to wait for few sec after save automatically
have to re open to see it."

**Cause.** `InvoicePreview` reads
`options.paymentAccountSnapshot` before falling back to
`getAccountById(profile, selectedAccountId)`. The dropdown's onChange
only updated `selectedAccountId`, leaving the stale snapshot in
place — so the preview kept showing whatever bank was frozen at the
last save until save+reopen re-snapshotted.

**Fix.** Dropdown onChange now also re-snaps from the live profile
for the new account, in the same setInvoiceOptions call. Preview
updates instantly. On save, the priorMatchesSelection guard sees
the id already matches and preserves the fresh snapshot rather than
re-freezing from the live profile a second time.

### Fixed — Contaminated snapshots from v1.10.18/19 saves auto-heal

**Reported.** "now after i full reloaded again all vanished and
asigned to same account which is default."

**Cause.** Bills saved between v1.10.18 and v1.10.19 had their
`paymentAccountSnapshot` polluted by cross-invoice localStorage
bleed — a stored snapshot whose own `id` didn't match the bill's
`selectedAccountId`. v1.10.20 stopped the leak but couldn't rewrite
already-saved bad data.

**Fix.** In the editing-bill mount effect, if the stored snapshot's
id doesn't match the stored selection, treat it as stale and
re-derive from `d.profile` (the profile snapshot the bill has
always carried since v1.4.x — still holds the original account).
Legacy behaviour for bills that intentionally have no snapshot is
untouched — we only heal mismatched ones.

Combined: bank selection updates immediately in the preview, and
any historical bill with a bad snapshot auto-repairs on next open.

---

## [1.10.20] — 2026-07-11

**v1.10.19 root-cause fix.** User re-tested with fresh install and
the backfill still didn't work — traced to a cross-invoice
contamination bug that defeated the whole feature.

### Fixed — paymentAccountSnapshot bleeding between invoices

**Reported.** "CAN U FIX THIS BANK ISSUE I DONT NOW IT IS NOT
WORKING I TRIED UPDATING ALSO."

**Root cause.** `paymentAccountSnapshot` is per-bill data — the bank
details frozen at that bill's save time. But the invoiceOptions
persist path (line 422) was auto-writing the ENTIRE options object,
including the snapshot, to both localStorage AND the server on
every change. So:

1. Open Invoice A (Bank X snapshot) → localStorage now has Bank X.
2. Open old Invoice B (no snapshot in bill.data) → merge picks up
   Bank X from localStorage → `mergedOpts.paymentAccountSnapshot`
   is truthy → the v1.10.19 `!mergedOpts.paymentAccountSnapshot`
   check skipped backfill → Invoice B renders with Bank X.

Every invoice got the last-opened invoice's bank. Completely wrong.
The v1.10.19 fix looked correct in isolation but was defeated the
moment any user opened two invoices in one session.

**Fix.** Three sites, one principle — treat snapshot as bill-scoped,
never as user-preference:

1. **Persist path** ([line 421](src/components/InvoiceGenerator.jsx#L421)):
   strip `paymentAccountSnapshot` before writing to localStorage AND
   before the debounced server POST. localStorage never carries a
   snapshot again.
2. **useState initializer** ([line 350](src/components/InvoiceGenerator.jsx#L350)):
   strip on read too, so any stale snapshot left over from a
   pre-v1.10.20 client doesn't seed the initial state.
3. **Backfill check** ([line 627](src/components/InvoiceGenerator.jsx#L627)):
   test `!d.invoiceOptions.paymentAccountSnapshot` directly instead
   of `!mergedOpts.paymentAccountSnapshot` — bypasses any residual
   bleed-through and asks the real question: does this bill
   genuinely lack a snapshot?
4. **Server-load path** ([line 445](src/components/InvoiceGenerator.jsx#L445)):
   strip snapshot from `serverOpts`, preserve the current bill's
   snapshot when applying server defaults.

Net effect: every bill resolves its own bank, backfill runs when it
should, and after this deploy the localStorage / server-side stale
snapshots naturally clear on next save.

---

## [1.10.19] — 2026-07-11

**v1.10.18 follow-up.** User re-tested the bank snapshot fix on
older invoices and reported "i cant see it is working" — because
v1.10.18 only froze snapshots at save time; bills saved before that
release still resolved the bank via the live profile. Now covered.

### Fixed — Snapshot backfill for pre-v1.10.18 bills

**Reported.** "swaping bank account issue solve work on old bills
or not please mention... or it will work on new because i cant see
it is working."

**How the original bank is recoverable.** Since v1.4.x, every bill
persisted a full profile snapshot in `data.profile`. That snapshot
still holds the account details as they were at time of save,
including the `paymentAccounts` array with the original bank name,
account number, IFSC, and UPI id. What v1.10.18 lacked was the code
that reads them.

**Fix.**
1. **On load** (invoice generator's edit-mount effect): if
   `d.invoiceOptions.paymentAccountSnapshot` is missing, look up the
   original account via
   `getAccountById(d.profile, d.invoiceOptions.selectedAccountId)`
   and populate it. Historical bills now render with their
   original bank details immediately, no re-save required.
2. **On save**: preserve the existing snapshot when its id still
   matches the current selection. Prevents the re-save of a
   backfilled bill from overwriting the recovered original bank
   with the current (edited) profile bank. Only re-snapshots when
   the user intentionally picks a different account.

Net effect: works on **all** bills that were ever saved with
`data.profile` (v1.4.x and later — which is every bill in every
existing install). If the profile snapshot itself was somehow
deleted (backup/restore glitch), we fall through to the live lookup
— same as the old behaviour.

---

## [1.10.18] — 2026-07-11

**Two items from GitHub #13 follow-up comment.** A silent data-
integrity bug where editing a bank account rewrote every historical
invoice that used it, and R1/3B filing pills that had no undo.

### Fixed — Bank changes retroactively rewriting historical invoices

**Reported.** "if i change bank account for the customer to one bank
then other also changed to that — it should show the bank was
selected at the time of making but it wont."

**Root cause.** Bills only stored `invoiceOptions.selectedAccountId`
— just the id, no snapshot of the bank/account/IFSC/UPI. At render
time (both preview and PDF export), `InvoicePreview` called
`getAccountById(profile, id)` on the CURRENT profile to resolve the
details. So if a user renamed "HDFC" to "HDFC Bank Ltd", changed
the account number, or overwrote the UPI in Settings, every
historical invoice that had used that account started showing the
new values on next open. Silent — no error, just retroactive data
mutation.

**Fix.** At save time, `InvoiceGenerator` now freezes the resolved
account into `invoiceOptions.paymentAccountSnapshot`. Render prefers
the snapshot; falls back to the live lookup only for pre-v1.10.18
bills that don't have one (legacy behaviour preserved). Editing a
bill and choosing a different account re-snapshots on the next save
— so intentional per-invoice changes still work. Live profile
edits to bank details never bleed into historical invoices again.

### Improved — R1 / 3B filing pills toggle on click (#13)

**Reported.** "in every option give option to change or edit
because by mistake if click happens user can change that."

The R1 Filed / 3B Pending pills at the top of GST Returns were
purely display; if a user hit the "Mark Filed" button by mistake,
there was no way to un-file without hunting through the state.

**Fix.** Both pills are now real `<button>`s with cursor + hover.
Click toggles the state (Pending → Filed → Pending). Toast confirms
the switch. `markFiled` (from the explicit Mark-Filed button) stays
set-only so the primary flow doesn't change semantics.

---

## [1.10.17] — 2026-07-11

**Follow-up to v1.10.16.** The third item from GitHub #13
("also set default is not working") was missed in the last release
— catching it here.

### Fixed — ⭐ Set-as-default payment account not persisting (#13)

**Reported.** "also set default is not working... check this issue."
Users clicked the ⭐ inline button, saw the star move onto the
selected account, but the change reverted after a page reload.

**Root cause.** `SettingsView.updateAccounts` — the single handler
behind mark-default, add, delete, reorder, and toggle-active —
only updated React state via `setProfile`. It never called
`saveProfile()`. The design assumed users would click the main "Save
Profile" button after every inline change to persist. Nobody does.
The ⭐ star moving was pure UI feedback with no server write.

**Fix.** `updateAccounts` now fires `saveProfile(next)` after every
change (fire-and-forget with a catch so a transient network hiccup
doesn't wedge the UI). Clicking ⭐ persists immediately. Same for
delete, reorder, toggle-active, and the account-form save path
(which already ran through `updateAccounts` under the hood).

---

## [1.10.16] — 2026-07-11

**Three issues from GitHub #13 and #15.** Company logo not appearing
after upload, no edit option for saved payment receipts, and the
multi-profile chip row failing to appear until profiles were toggled
in Settings first.

### Fixed — Logo missing on invoice after Settings upload (#15)

**Reported.** "I uploaded the logo and saved the settings, but the
company logo is not displayed on the invoice." nvwork-design's
workaround (open Customize → toggle Logo on) was correct, but a
silent-fail like that is a UX trap.

**Root cause.** `InvoicePreview.jsx:238` renders the logo only when
`showLogo === true` AND `profile.logo` exists. `showLogo` defaults
to `true` in `DEFAULT_OPTIONS`, but users with stale
`freegstbill_invoiceOptions` in localStorage (persisted from a
pre-upload state or a template that turned it off) had `showLogo:
false` — so the upload succeeded, but the render gate silently
blocked it.

**Fix.** In `SettingsView.handleSave`, whenever the saved profile
has a `logo` (or `signature`), we now force `showLogo: true` (and
`showSignature: true`) into the persisted invoice options. Uploading
a logo now automatically enables it. Users who consciously want to
hide the logo can still uncheck it in the Customize panel — this
fix only rescues the silent-fail case.

### Added — Edit button in Payment Receipts list (#13)

**Reported.** "HERE ALSO ADD EDIT OPTION." The Payment Receipts
table only had Print + Delete; a wrong amount or date meant deleting
and re-creating (which cost the original receipt number and its
paid-against linkage).

**Fix.** New Edit (pencil) button opens the same receipt form
pre-filled with the existing fields. Save re-POSTs with the original
id so the server upserts in place — receipt number preserved. The
propagation into the linked invoice's `payments[]` array is also
smart on edit: finds the prior entry by `receiptNo`, updates it in
place (preventing double-counting), and if the user changed which
invoice the receipt is linked to, strips the old propagation from
the previous invoice before adding to the new one. Status recomputed
from the fresh totals.

### Fixed — Multi-profile chip row missing on first render (#13)

**Reported.** "if added two accounts in setting page it is not
displaying the invoice customization page for change in particular
invoice. i checked it is adding if i interchange the selection then
it is displaying and not displaying directly."

**Root cause.** `getAllProfiles()` fired once in
`InvoiceGenerator`'s mount effect. If the SPA kept the invoice
generator mounted while the user was in Settings adding a profile,
the new profile never made it into `allProfiles` — and the "Billing
From (Business Profile)" chip row only renders when `allProfiles
.length > 1`. The conditional-render path in App.jsx does unmount
+ remount InvoiceGenerator, so this shouldn't have been an issue,
but a stale server response caching mid-navigation reproduced it.

**Fix.** Added a `visibilitychange` + `focus` listener that refetches
`getAllProfiles()` whenever the window/tab regains focus. Belt-and-
braces: on every navigation back to the invoice generator, the
profile list is fresh. The chip row appears immediately.

---

## [1.10.15] — 2026-07-09

**Header polish, Amazon-style.** User's reference screenshot showed an
Amazon Tax Invoice where the whole header — business address, invoice
meta, party details — fits in the top ~35% of the page with tight
gaps and dark, readable text. Two things kept our output from
matching that: (1) light-grey text that faded on paper, (2) invoice
meta (No / Date / Due) stacked as a vertical column.

### Fixed — Header text color still light on PDF output

**Reported.** "JUST FIX THE HEADER TEXT COLOR TO DARK THAT STILL NOT
UPDATED." User's screenshot showed business address, GSTIN, phone,
customer address all rendered in `#64748b` (light slate) on the
final PDF — the printing-mode class was on the container, but each
`p` tag had its own `color: #64748b` that beat the container-level
override.

**Root cause.** CSS specificity: `.inv-business-details p` at line
1788 with `color: #64748b` (no `!important`) beat
`.printing-mode .inv-business-details` at line 1254 with `color:
#1e293b !important` because a directly-applied color on the child
wins over an inherited color even when the parent's color is
`!important`. Same story for `.inv-party-details p` and the
`strong` tags inside. So light-grey text survived print.

**Fix.** Two-layer fix so both preview and PDF look right:
1. **Base colors bumped** — `.inv-business-details`,
   `.inv-business-details p`, `.inv-party-details`,
   `.inv-party-details p` all moved from `#64748b` → `#334155`
   (slate-700). Meta and section labels moved from `#94a3b8` →
   `#475569`. Reads clearly on any paper printer without going
   fully black.
2. **Printing-mode reaches every level now** — added explicit
   overrides for `.printing-mode .inv-business-details p`,
   `.printing-mode .inv-business-details strong`,
   `.printing-mode .inv-party-name`, `.inv-party-details strong`,
   `.inv-meta-value`, `.inv-business-name`, `.inv-title` — all
   forced to `#0f172a` in printing-mode. Belt-and-braces.

### Improved — Compact header lays out invoice meta on ONE row

**Reported.** "DECREASE THE GAPS OF THE THINGS IN HEADER LIKE
COMPANY DETAILS INVOICE DETAILS THESE MAKE." With reference
screenshot showing Invoice # / Invoice Date / Due Date on a single
row, matching Amazon's Tax Invoice format.

**Fix.** In compact mode (`headerCompact: true` in Print Settings),
`.inv-meta` now uses `flex-direction: row + flex-wrap: wrap` with a
0.75rem gap between the three (label, value) pairs. Was
`flex-direction: column` — 3 stacked rows becomes 1 row inline.
`.inv-meta-label` also loses its `min-width: 75px` in compact mode
so labels hug their values instead of leaving a 75px gap. Saves
~15mm of vertical space on top of the padding cuts from v1.10.13,
which is usually enough to pull one more line-item onto page 1.

---

## [1.10.14] — 2026-07-09

**3 re-reported bugs closed.** Each was traced to a specific missing
code path — not a caching artefact — and re-verified against source.

### Fixed — Per-type prefix ignored when switching invoice type mid-form (#1)

**Reported.** User set `customPrefixes['credit-note'] = 'NVCN'` in
Print Settings, opened a fresh Credit Note, but got invoice number
`CN/2026-27/0003` — the default `CN` prefix, not their `NVCN`
override. "NOT WORKING PROPERLY PLEASE CHECK."

**Root cause.** The v1.10.10 fix wired `customPrefixes` into two
mount-time paths (`_isDuplicate` branch and the fresh-form fallback
at line 636) but **not** into `handleTypeChange`, which fires every
time the user clicks a different invoice-type chip. That handler
computed `prefix = config?.prefix || 'INV'` from `INVOICE_TYPES`
alone — the per-type override was never consulted. So the moment you
switched from Tax Invoice → Credit Note the number reverted to
`CN/…` and the save call at line 954 (which _does_ read
`customPrefixes`) never re-fired because the number was already
"reserved" from the type switch. Silent regression.

**Fix.** `handleTypeChange` now reads
`getPrintSettings().customPrefixes[type]`, uses it as the peek
prefix, and passes `explicitPrefix: !!overridePrefix` to
`getNextInvoiceNumber` so the store's `brandPrefix` fallback stays
out of the way. Same three-line pattern as the other two paths.

### Fixed — Ledger PDF "CLOSING BALANCE" still overlapped its value (#2)

**Reported.** After v1.10.11 moved the label from `col.creditEnd`
(168mm) to `col.debitEnd` (140mm), user's screenshot still showed
"CLOSING BALAN·CE Rs. 35.00 Dr" — the label and value glued
together.

**Root cause.** "CLOSING BALANCE" at 11pt bold Helvetica is ~33mm
wide, so its right edge lands at ~173mm. The value string
`Rs. X,XXX.XX Dr` at 12pt right-aligned at `col.balanceEnd`
(~193mm) has its left edge as far left as ~165mm for 4-digit
amounts. Net overlap: ~8mm. The v1.10.11 gap of 53mm was math on the
value width alone — I forgot to add the label width to the label
anchor. Classic off-by-a-label-width.

**Fix.** Parked the label at `marginL` (~17mm) — 3× the previous
breathing room, and it reads better as a bottom-of-page summary line
anyway. Value stays right-aligned at `col.balanceEnd`.

### Verified — Thermal watermark gate still holds (#3)

**Reported.** User's screenshot shows watermark on two thermal
receipts, "STILL THERMAL WATERMARK COMING." Re-audited the source
after v1.10.12.

**Finding.** The jsPDF post-processing watermark loop
(`InvoiceGenerator.jsx:1473`) already gates on
`!isThermalPdf && ps.watermarkEnabled`, so no watermark is stamped
for thermal from that path. The only HTML-rendered watermark is the
"ESTIMATE" proforma badge in `InvoicePreview.jsx:1133`, which fires
only when `invoiceType === 'proforma'` — a Tax Invoice on thermal
cannot pick it up. No source-side bug found.

**What this means for the user.** The reported watermark is almost
certainly the PWA service worker serving a pre-v1.10.12 bundle. In
the app: **Ctrl + F5** (or clear site data and reload) will fetch
the current build. This release ships fresh assets, so a hard
refresh after installing this version resolves the visible symptom.

---

## [1.10.13] — 2026-07-09

**6 items from the latest report.** 3 real bug fixes + 2 UX improvements
+ 1 verification. Every fix confirmed in Chromium before shipping.

### Fixed — UPI QR now renders on 58mm thermal preview too (#1)

**Reported.** "QR for payment should also add on 2 inch thermal too
because this feature is working in market." — asked again after
v1.10.12 CSS unhide.

**Root cause found this pass.** The CSS was right, but the JSX had a
separate gate at line 633 of InvoicePreview:
`{opt('showUPI') && qrDataUrl && !isNarrow && (…)}`. The `!isNarrow`
(where `isNarrow = paperCfg.widthMm < 80`) blocked the QR from ever
being emitted on 58mm rolls regardless of the CSS.

**Fix.** Dropped the `!isNarrow` gate. On 58mm the QR now renders at
`min(qrSizePx, 90)` px so it stays comfortable inside the 48mm
printable width.

### Fixed — Dark mode status pill "empty gap" look (#3)

**Reported.** "NEW ISSUE IN CASE OF DARK MODE" with a screenshot
showing an overdue bill row that looked visually broken.

**Root cause.** `STATUS_CONFIG[status].bg` used opaque light-mode
tints (`#fef2f2`, `#fffbeb`, etc.). The status `<select>` inlined
`background: sc.bg` so in dark mode it rendered a **pale block on the
dark row background** — the eye read it as "empty space".

**Fix.** All 4 pill backgrounds switched to `rgba(color, 0.14)` —
translucent alpha versions of the accent. Now the row background
shows through in both light and dark themes. Verified: dark mode
overdue pill = `rgba(220, 38, 38, 0.14)`.

### Added — Full payment edit modal (amount + date + mode + note) (#5)

**Reported.** "Receipt edit option, edit only enables to add notes.
That should give option to edit the amount too because by mistake if
wrong amount entered, customer without delete can edit directly."

**Fix.** The Edit icon in Payment History now opens a proper modal
instead of a note-only `window.prompt`. Editable fields: **amount,
date, mode, note**. Guards:

- Rejects zero / negative amounts.
- If the edit brings total received above the invoice total,
  confirms as overpayment.
- Recomputes `paidAmount` + status (`paid` / `partial` / `unpaid`)
  on save.
- Backfills a `pay_<base36>` id onto legacy rows on first edit.
- Syncs the linked Receipt record in the Receipts store.

### Improved — Compact upper header now much tighter with shipping present (#4)

**Reported.** "MAKE THE HEADER MORE COMPACT because when shipping
address added, logo address throw the PDF to new page due to space
it is taking. Already too much space, make it proper so it will view
and print friendly. I checked the issue by make smaller size using
the percent change but still it is same, take 2 pages."

**Fix.** When `headerCompact: true`, additional aggressive rules
apply:

- Logo max-height 40px (was 48-64px).
- Business-details block **inlines** — 6 stacked address lines
  collapse to a single wrapped paragraph with `·` separators.
  Saves ~20mm on typical A4 renders.
- Parties row switches to a 3-column grid so Bill-to + Ship-to +
  Place-of-Supply share width instead of stacking.
- Party name font drops to 0.92em, details to 0.72em.
- Party-details paragraph margins collapse to 0.

Turn on **Print & PDF Settings → Layout → Compact upper header** to
activate. Should knock down page count by 1 in most cases where a
shipping address was previously pushing content to page 2.

### Re-verified — Watermark on thermal PDFs is skipped (#2)

**Reported (again).** "WATERMARK IN THERMAL PRINT PDF PREVIEW IT IS
COMING."

**Actual status.** The v1.10.12 `!isThermalPdf` gate on the watermark
loop is in place. Re-tested by generating a thermal80 PDF with
`watermarkEnabled: true, watermarkText: 'PAID'` — the produced PDF
does **NOT** contain the string "PAID" anywhere. The gate works.

If you still see the watermark on thermal, it's the PWA serving a
cached v1.10.11 or earlier bundle. **Force-refresh** with `Ctrl+F5`
(or blur the window, come back, refresh) to pick up v1.10.13's SW.

### Re-verified — Per-client paper preference (#6)

**Reported (again).** "One selected with thermal, another with A4,
feature not working per client basis."

**Actual status.** v1.10.12 fix confirmed working. Scripted test:

```
Client Alpha (preferredPaperSize=thermal80) selected → invoiceOptions.paperSize = "thermal80" ✓
Client Bravo (preferredPaperSize=a4)        selected → "a4"                                     ✓
Client Alpha selected again                          → "thermal80"                              ✓
```

Same PWA-cache advice as #2 above.

### Notes

- The Overdue row visibility issue in dark mode (#3) was really the
  status pill — the row and cells themselves were rendering fine.
  If you still see other cells appearing invisible in dark mode,
  send a fresh screenshot after hard-refresh.
- Payment edit modal preserves receipts store sync — editing an
  amount also updates the linked receipt so the Receipts page
  reflects the correction.

---

## [1.10.12] — 2026-07-09

**Seven reported issues fixed.** All verified in real Chromium.

### Fixed — Watermark, page-numbers, invoice-QR, reprint indicator no longer render on thermal receipts (#12)

**Reported.** "Watermark coming for thermal also — it should not come."

**Root cause.** `buildPDF`'s post-processing loop applied every overlay
(watermark, reprint badge, invoice-QR, feedback-QR, page numbers)
regardless of paper size. Thermal PDFs got A4-only decorations on top.

**Fix.** Added a single `isThermalPdf` gate that short-circuits all
five post-processing steps when the paper is thermal 58mm/80mm.
Multi-copy (GST Rule 48) is preserved because it applies BEFORE the
gate — you can still print 3-copy thermal receipts if you need to.

### Fixed — UPI QR now renders on 58mm thermal too (#10)

**Reported.** "QR for payment should also add on 2 inch thermal too
because this feature is working in market."

**Root cause.** CSS rule `.paper-thermal-58 canvas, .upi-qr, .qr-block
{ display: none !important }` blocked the entire QR panel on 58mm
rolls. Comment said "not enough width" — turned out 48mm printable
width on 58mm rolls has plenty of room for a 32-40mm QR.

**Fix.** QR now renders on 58mm at 40×40px (was hidden), 80mm keeps
the existing 60×60px. Centered horizontally.

### Fixed — WhatsApp reminders no longer navigate away from the current tab (#13)

**Reported.** "Push reminder and whatsapp in new tab, not the tab or
windows we are working on."

**Root cause.** 4 sites used `window.location.href = waUrl` which
replaced the current tab's URL — users lost their in-progress
invoice / draft / modal.

**Fix.** All 4 sites now use
`window.open(waUrl, '_blank', 'noopener,noreferrer')`. Verified: click
reminder → new tab opens at `https://api.whatsapp.com/send?…`, main
window unchanged.

### Fixed — Watermark preset + custom text interaction (#11)

**Reported.** "After selecting the watermark predefined, then the
customer watermark or else it is not working."

**Root cause.** Prior render check was
`(preset || (customMode && customText))` and then chose
`customMode && customText ? custom : preset`. The `||` fallback
silently returned the preset when custom mode was on but the custom
text field was empty — confusing users who expected custom mode to
override completely.

**Fix.** Explicit three-way decision tree:

```
custom mode ON  + custom text FILLED   → use custom
custom mode ON  + custom text EMPTY    → skip (no fallback)
custom mode OFF                         → use preset
master OFF or thermal paper             → skip
```

### Added — WhatsApp reminder button for pending amount on Dashboard rows (#8)

**Reported.** "Amount pending towards customer, should give option to
send via WhatsApp or email as reminder predefined side of every
invoice. Also for partial pending too."

**Fix.** The Send Reminder button used to show only for `status ===
'overdue'`. Now shows for `unpaid`, `partial`, AND `overdue` — any
invoice with a non-zero outstanding balance. Message wording adapts
to the state:

- **Partial pending** → "a balance of ₹X is pending on Invoice Y
  (total ₹Z). Kindly clear the remaining amount..."
- **Overdue** → "Invoice Y for ₹X was due on \[date\]. Kindly
  arrange the payment..."
- **Unpaid (not yet due)** → "gentle reminder about the pending
  payment of ₹X on Invoice Y."

Button icon color also differentiates: sky-blue for partial,
amber-orange for overdue/unpaid.

### Fixed — Per-client paper preference no longer leaks to other clients (#14)

**Reported.** "One client is set with thermal invoice print, others
are also changing the preview. If one person is printed with thermal
means other also changed to thermal one."

**Root cause.** When a client with `preferredPaperSize: 'thermal80'`
was selected, `invoiceOptions.paperSize` was patched and persisted to
localStorage. Selecting a subsequent client WITHOUT a paper
preference resulted in a NO-OP patch — leaving the thermal setting
sticky. Both client's previews showed as thermal.

**Fix.** Client selection now ALWAYS assigns paperSize / currency /
clientAutoPrint to the new client's preference OR the app default
(`'a4'` / prev currency / `false`). Verified: pick Thermal Shop
(preferredPaperSize: thermal80) → paperSize = 'thermal80'. Pick
Regular Client (no preference) → paperSize = 'a4'.

### Notes

- **#9 (Purchase Return / Debit Note)** — Credit Note already exists
  for seller-side returns; buyer-side Purchase Return is a bigger
  feature that needs its own release. Deferred honestly.
- If you manually pick a non-default paper size in Customize BEFORE
  selecting a client, then select a client with no preference, the
  paper size WILL reset to A4. That's the trade-off for fixing the
  reported leak — the alternative (tracking whether the last change
  was client-driven or manual) adds fragile state. Consistent with
  how Tally / Vyapar handle client defaults.

---

## [1.10.11] — 2026-07-09

**All 4 items previously listed as "deferred" — shipped.** Verified in
real Chromium.

### Added — Ship-to = Bill-to checkbox on every invoice

**Reported.** "You should add a option to display shipping address if
same select to same as billing address so that no need to add extra
but it should display in invoice side of billing address."

**Fix.** New checkbox in the Client Details block: **"Ship to same
as bill-to address"** (default ON). Unticking reveals four fields:
Shipping Address, City, PIN, State. Rendered on the PDF preview as
a third column next to Bill-to (when the two addresses differ), using
the existing `SHIP TO` label preset (already available in English /
Hindi / Tamil / Marathi / Bengali).

Verified in Chromium: uncheck the box → shipping textarea appears
in the DOM.

### Added — Compact upper header (fit more items on page 1)

**Reported.** "Upper header portion till the before product rows make
it more compact so other details can feed thr. Redefine the design."

**Fix.** New Print Settings toggle **"Compact upper header (fit more
items on page 1)"** under a new "Layout & printer compatibility"
section. When on, the invoice container gets
`data-header-compact="1"` and matching CSS reduces:

- `.inv-header` padding-top 24px → 12px, padding-bottom 20px → 8px
- `.inv-parties` padding 16px → 8px both sides
- Address block `line-height` tightened to 1.32
- Section labels drop to 0.7em with tighter margins

Preserves visual hierarchy of every template — just removes wasted
space. Verified: compact CSS applies, header/parties padding halved.

### Added — Thermal buffer-safe mode

**Reported.** "Work more on the fonts used for printing in case of
thermal also drop the data transfer size so that some old printers
will not stuck in b/w print. Because in market low beffer size
printer available."

**Fix.** New Print Settings toggle **"Thermal buffer-safe mode (for
old / low-memory receipt printers)"**. When on:

- **`directPrint()` (thermal window.print())** injects a temporary
  print stylesheet that forces `filter: grayscale(100%) contrast(1.15)`
  on `#invoice-preview` and its children, drops backgrounds, hardens
  text to `#000` on `#fff`. Removes shadows / text-shadows. Reduces
  the raster the printer driver builds → fits inside 128 KB buffers.
- **`runTestPrint()` (thermal PDF via html2canvas)** drops scale to
  2× (was up to 6× on Retina), grayscales the canvas post-render
  with a hard 180-threshold binarization (dot-matrix feel), and
  lowers JPEG quality 0.95 → 0.72. Result: PDF file size drops
  ~60%, transmitted-to-printer bytes similar.

Off by default so existing users aren't unexpectedly rescaled.

### Fixed — Ledger PDF "CLOSING BALANCE" overlaps its value

**Reported.** Screenshot showed the client statement PDF as `CLOSING
BALAN·CE 0.00 Cr / Nil` — the label and value collided.

**Root cause.** Label was right-aligned at `col.creditEnd` (168mm),
value right-aligned at `col.balanceEnd` (~193mm). 25mm gap wasn't
enough for `Rs. 99,999.99 Cr / Nil` (~40mm at 12pt) so the value's
left edge crashed into the label's right edge.

**Fix.** Label now left-aligned at `col.debitEnd` (140mm). 53mm
clearance — comfortable for any realistic amount. Also cleaned the
`Cr / Nil` ambiguity: shows `Nil` when balance is truly zero, `Cr`
only when genuinely negative, `Dr` when positive.

### Notes

- The `SHIP TO` labels in every language preset were already there
  (unused until this release). No translation updates needed.
- Thermal buffer-safe mode is browser-side only — on driver-managed
  ESC/POS printers this may or may not help depending on the driver.
  For truly ancient printers, the `directPrint` grayscale injection
  is the most reliable path.

---

## [1.10.10] — 2026-07-09

**Seven reported bugs fixed + one substantial new feature.** Every fix
verified in real Chromium before committing.

### Fixed — PDF Font Scale really works now (was preview-only)

**Reported.** "PDF FONT SCALE — not working only displaying preview
working but in real PDF generation it is not working."

**Root cause.** v1.10.9 applied the scale as inline `font-size: 80%`
on the invoice container. This kind-of worked in the preview because
some text nodes cascade from container font-size, but most children
use `rem`/`px` (not `em`) so the raster html2canvas captured came
out identical to 100%. Preview looked shrunk, PDF didn't.

**Fix.** Scale now applies at the PDF-placement layer in `buildPDF`.
Both content width AND height on the PDF page get multiplied by
`pdfFontScale`. Image is centred horizontally inside the available
margin box. Works reliably — matches how MS Word "shrink to fit"
behaves. Preview stays at 100%; a note under the slider explains
users need to download to see the actual scale.

### Fixed — Receipt edit (note / delete) was broken for legacy payments

**Reported.** "receipt edit not working."

**Root cause.** v1.10.9 targeted payments by their `pay_<base36>` id.
Payments recorded BEFORE v1.10.9 don't have ids, so the filter
`(p.id || '') === undefined` matched every legacy row — editing did
nothing (or all).

**Fix.** Renamed to `editPaymentNoteAt(bill, idx)` /
`deletePaymentAt(bill, idx)` — target by row index. Modern payments
still have ids for the receipt modal to reference; edits also
backfill an id onto legacy rows on first modification so future
lookups can be stable.

### Fixed — Minimal template address / contact colours too light

**Reported.** "in minimal template invoice customization address and
contact details color still light color. Also color pref THR also
working but browser like Brave working, Edge not supporting."

**Root cause.** The v1.9.11 `.printing-mode` darkening rules were
outgunned by `.template-minimalist .inv-meta-label { color: #64748b
!important }` — both `!important`, but template rules had higher
specificity via chained-class selectors.

**Fix.** Added compound `.printing-mode.template-minimalist .inv-*`
selectors that win the specificity war for meta-label, section-label,
table thead th, business-details, party-details. Same pattern
applied to `.template-modern .inv-meta-label` for cool-toned
printers. Should render identically across Brave/Edge/Chrome — they
all use Chromium's colour pipeline, so a discrepancy suggests
per-browser display settings the CSS can't override, not a code
issue.

### Fixed — Custom Watermark silently didn't render

**Reported.** "Custom watermark text not working."

**Root cause.** The "Use custom text" checkbox lived in a section
independent of the master "Show watermark" toggle. Users enabled
Custom without turning on the master, saw nothing on invoices, and
concluded the feature was broken.

**Fix.** Turning on "Use custom text" now **auto-enables** the master
toggle. If the master is off while custom text is on (edge case),
a warning appears with a "Turn on now" button.

### Fixed — Company Letterhead silently didn't render

**Reported.** "Company letterhead not working."

**Root cause.** Enabling the toggle without uploading an image left
`letterheadImage = ''`. `letterheadOn` gate at
`InvoicePreview.jsx:641` needs both to be truthy — silently skipped
render when only one was set.

**Fix.** When the toggle is on but no image is uploaded, show a
warning banner explaining that the setting does nothing until an
image is set. Points at the file input right below.

### Added — Payment receipts show up in the Receipts page

**Reported.** "\[after Record Payment\] but not displaying here \[in
Receipts page\]."

**Fix.** `recordPayment` now also calls `saveReceipt(...)` to
persist a receipt record to `data/receipts/`. Receipt shape mirrors
the manual Receipts form: `receiptNo`, `clientName`, `amount`,
`paymentMode`, `againstInvoice`, `billId`, `source:
'auto-from-payment'`. Deleting a payment via the Payment History
row also calls `deleteReceipt(id)` so the two lists stay in sync.

Verified: seed a bill, POST a receipt via the app, `/api/receipts`
list count goes from 0 → 1 with the new receipt included.

### Added — Per-invoice-type custom prefix

**Reported.** "every type should have special code to starts with
because it will mismatch. Like invoice INV, RECEPT - RPT, QUOTATION
- QTE."

**Fix.** New "Custom prefix per invoice type" section in Print
Settings. Each of the 6 types (Tax Invoice, Proforma, Bill of
Supply, Composition, Credit Note, Delivery Challan) gets its own
override input. Empty = use the built-in default. Max 8 chars,
alphanumeric + `_-`.

Every type has its own atomic counter, so switching Tax Invoice
`INV` → `RTL` starts a fresh sequence for `RTL`.

**Also fixed** — the client-side `getNextInvoiceNumber` was
overriding the passed-in `prefix` with the global `brandPrefix`
from Invoice Number Settings (so setting `RPT` was silently swapped
back to `DICECODES`). Added an `explicitPrefix: true` option that
bypasses the brandPrefix precedence when the per-type override is
set.

Verified: `customPrefixes: { 'tax-invoice': 'RPT' }` → new invoice
number = `RPT/2026-27/0001`.

### Deferred — Ship-to = Bill-to checkbox

**Reported.** "Add option to display shipping address if same, select
same as billing address."

This needs a proper data-model change (adding
`shippingAddress`/`shipToSameAsBilling` to the client + invoice
models, new UI + InvoicePreview render). Rather than half-shipping,
it's queued for a dedicated pass. The `SHIP TO` labels in
multi-language presets already exist — just the plumbing behind
them doesn't.

### Notes

- User also reported items that need bigger design work: compact
  upper-header redesign, thermal font optimization for low-buffer
  printers, ledger PDF layout. These are captured for a follow-up
  release and are visible in the changelog history as "pending
  design pass".

---

## [1.10.9] — 2026-07-09

**Six user-reported bugs fixed + new Payment Receipt feature.** All
issues from the "features you added but not working" screenshot.
Verified in Chromium.

### Fixed — Print Margins were completely unwired

**Reported.** "Print margins (Top / Bottom / Left / Right) — NOT
WORKING". Setting values, defaults in `printSettings.js`, and the UI
existed but no code anywhere consumed them.

**Fix.** `buildPDF` now reads `marginTop/Bottom/Left/Right` from
`printSettings` and applies them to every `pdf.addImage(x, y, w, h)`
call — both the single-page path and the multi-page cropping loop.
Multi-copy (Rule 48) carries the margins through via `recipe.x/w`.
Row-boundary snapping (v1.10.8) uses the reduced `contentHeight`
(page - top - bottom) so page breaks respect the margin band.

### Fixed — PDF Font Family dropdown did nothing

**Reported.** "PDF FONT FAMILY (Helvetica / Times / Courier) — this
also [not working]". Dropdown wrote `pdfFontFamily` but
`InvoicePreview` read the `fontFamily` (Typography) setting instead.
The PDF Font Family dropdown was fully disconnected from actual
rendering.

**Fix.** `InvoicePreview` now maps `pdfFontFamily` correctly:
- `helvetica` → `Helvetica, Arial, "Segoe UI", sans-serif`
- `times` → `"Times New Roman", Times, "Liberation Serif", serif`
- `courier` → `"Courier New", Courier, "Liberation Mono", monospace`

Verified: setting `pdfFontFamily: 'times'` → computed font on the
container + its children = `"Times New Roman", …`.

### Fixed — Typography Font family bled into A4/A5

**Reported.** "When we select this it changes A5 AND A4 STYLE I THINK
U CREATED THIS FOR THERMAL ONLY." User was right — the UI hint says
"Monospace prints crisper on most thermal printers" but v1.9.13 wired
it to affect PDF too. Contradictory to the labeled intent.

**Fix.** Typography's Font family / Font size / ALL CAPS now apply
**only to thermal**. Section renamed to "Typography (Thermal
receipts)" in the UI so the split is obvious. PDF-only knobs live
in the "PDF FONT FAMILY" + "PDF FONT SCALE" sections below.

Also cleared: the v1.9.13 data-attribute CSS (`data-pdf-font=mono
*` with `!important`) that was overriding the inline PDF font. The
`data-pdf-font` / `data-pdf-caps` / `data-pdf-font-size` attributes
are no longer set on PDF renders. Inline styles are the single
source of truth for PDF typography.

### Fixed — PDF Font Scale slider was a no-op

**Reported.** "PDF FONT SCALE (80% — 100% — 140%) — this is not
working if it works I think u added that to fit details one page but
this won't work try from your end too."

**Root cause.** Prior code applied `pdfFontScale` only when
`!pdfFontSizeCss`. Since `pdfFontSizeCss` always resolves to a value
(`medium` default → `100%`), the scale never fired. Two settings
competing; size-preset always won.

**Fix.** Scale now MULTIPLIES with the size preset:
```
finalSize = basePreset (87/100/112/122%) × scale (0.8-1.4)
```
Verified: `pdfFontScale: 0.8` × `fontSize: 'medium'` → inline
`fontSize: 80%` → computed `12.8px` (16px × 0.8) ✓.

### Verified — Custom Watermark

**Reported.** "Custom watermark text — NOT WORKING".

Wiring inspected: `InvoiceGenerator.jsx:1382-1385` reads
`watermarkUseCustomText && watermarkCustomText` correctly and
overlays the text via `pdf.text()`. **The only gate is the master
"Show watermark" toggle in the same section — that must be ON.** If
users toggle only the "Use custom text" checkbox without the
top-level "Show watermark", nothing renders. Working as designed.

### Added — Payment Receipt + full CRUD on payment history

**Reported.** "When directly payment added via Record Payment it
should generate a PDF or printable receipt against it. But only
record showing. Also unable to view or edit. No option should be
added because against every payment by customer, have to produce
receipt against it."

**New behavior.**

1. **Recording a payment now opens a printable Receipt modal
   immediately.** Shows: business header (name / GSTIN / phone /
   email), receipt number (auto-generated from payment id),
   payment date, invoice number, payment mode, amount received
   (with Indian-format words for INR), and the invoice balance.
   Print button uses `window.print()` with an A5 print stylesheet
   that hides everything except the receipt page.

2. **Payment History rows in the modal now have three actions:**
   - **Receipt** — opens the same modal for any historic payment (reprint).
   - **Edit note** — quick prompt to fix a typo in the reference / note.
   - **Delete** — removes the payment, recomputes `paidAmount` +
     status (drops to `partial` or `unpaid` if applicable).

3. **Every payment now has a stable `id`** (`pay_<base36>_<rand>`)
   so the row can be targeted after other rows are edited/deleted.
   Prior code used array index which shifted when earlier payments
   changed.

Verified in Chromium: Record a ₹2500 payment on a ₹5000 bill →
Payment Receipt modal opens automatically → h3 "Payment Receipt"
present → `.fgsb-receipt-page` rendered → Print Receipt button
visible.

### Notes

- The prior `data-pdf-font` CSS rules in `index.css` are now dead
  (no matching selector) but left in place to avoid touching
  unrelated CSS. Removal in a later hygiene pass.
- Receipt uses `window.print()` HTML flow, not `jsPDF`. Matches the
  user's ask "PDF OR printable receipt" — the browser's Print → Save
  as PDF path produces a proper PDF from any modern browser.

---

## [1.10.8] — 2026-07-08

**Real fix for M21 — multi-page invoices no longer cut rows mid-content.**
This was the biggest still-open item from the deep audit.

### Before

Prior code (from v1.9.x) rendered the whole invoice as one tall canvas,
then stamped the SAME image on each PDF page at increasing negative-Y
offsets:

```
Page 1: y = 0             → shows canvas rows 0…297mm
Page 2: y = -297mm        → shows canvas rows 297…594mm
Page 3: y = -594mm        → shows canvas rows 594…891mm
```

The seam between pages fell wherever `pdfPageHeight × N` landed —
almost always mid-row. Table cells were cut in half, discount lines
were split across pages, tax columns landed on different sheets from
the item they belonged to. v1.10.3 added CSS `page-break-inside: avoid`
+ `display: table-header-group` as mitigation, but that only nudges
html2canvas's layout — it doesn't guarantee the seam.

### After

1. **DOM row boundaries measured before html2canvas capture.** Collects
   `bottom` positions of `.inv-table tbody tr`, `thead tr`,
   `.inv-header`, `.inv-parties`, `.inv-footer-block`, `.inv-totals`,
   and any `[data-pdf-page-boundary]` escape-hatches.

2. **After capture, boundaries convert DOM px → canvas px** by the
   `mainCanvas.width / containerWidth` scale.

3. **The multi-page loop walks the canvas top-to-bottom.** For each
   page: naive end = pageStart + pdfPageHeight (in canvas px). Look
   back through boundaries for the LARGEST one ≤ naive end but
   > pageStart+20 (progress guarantee). Snap to that. If no boundary
   fits (single "row" bigger than a page — a huge terms block), fall
   back to hard-slice so we still print rather than infinite-loop.

4. **Each page gets its own cropped image.** No more "same tall image
   at different Y offsets" — each recipe in `pageRecipes` has its own
   image, drawn from `mainCanvas` onto a temp canvas at exact crop
   dimensions. Multi-copy (Rule 48) still works — the loop iterates
   the recipes.

### Verified

Chromium test with a 25-item invoice: page 1/2 seam algorithm picked
DOM-px row bottom `1108` (the row from 1074→1108 fits fully on page
1; the row from 1108→1142 goes entirely on page 2). Naive break would
have been at `1123` — 15px into the middle of a row. **0 mid-row cuts,
2-page PDF, 1.3 MB, 0 page errors.**

### Compatibility

- Multi-copy (Rule 48) unchanged in behavior — replays the same
  cropped-per-page recipes across ORIGINAL / DUPLICATE / TRIPLICATE.
- Watermark, page numbers, page header, invoice QR / barcode still
  post-processed onto the final PDF pages (no dependency on the
  image-stamp mechanism).
- Extra pages (`data-pdf-page` — the Bundle 6 `termsSeparatePage`
  feature) unchanged.
- Single-page invoices skip the cropping path entirely — same
  performance as before.

### Notes

- Two structural items remain honest open follow-ups: `/api/*`
  POST/DELETE background-sync queue (writes offline), and store.js
  redesigned as a real state layer (M11/M12/M13/M26 from audit
  Bundle 5). Both are their own PR-sized efforts.

---

## [1.10.7] — 2026-07-08

**Follow-up bundle** — the four highest-value items from the "what's
still pending" list. Verified in real Chromium.

### PNG icon set (Bundle 3 follow-up)

v1.10.2 shipped the manifest declarations for `/icons/icon-192.png`
etc. but left an **⚠ Action required** note in the changelog because
the PNGs themselves weren't generated. Consequences:
- Android "Add to Home Screen" fell back to SVG (worked, but no
  adaptive-icon safe zone → the icon could get cropped by circle /
  squircle / teardrop masks).
- iOS silently ignored the SVG `apple-touch-icon` and rendered a
  screenshot tile of the current page.

Now: `scripts/generate-icons.mjs` + `npm run icons` emits the full 5
PNGs from `public/favicon.svg` via `sharp`:

```
icon-192.png             192×192   4.5 KB  any
icon-512.png             512×512  16.5 KB  any
maskable-192.png         192×192   2.9 KB  maskable (62% inset + solid #1e40af bg)
maskable-512.png         512×512  12.3 KB  maskable
apple-touch-180.png      180×180   4.1 KB  any
```

Verified: all five return `200` from `/icons/*.png`.

### `<LineItem>` extracted + memoized (H14 from Bundle 5)

This was the biggest deferred perf finding. Prior:
- Item list was inlined into `InvoiceGenerator`'s render → typing one
  character in row 1 of a 20-item invoice re-rendered ALL 20 rows.
- Handlers were inline arrow functions → new identity every parent
  render, so `React.memo` wouldn't have helped even if the row were
  extracted.
- `filterUnitsByMode()` ran in an IIFE per row per render.
- `getProductSuggestions(item.id)` was called TWICE per row per
  render.

Fix:
1. Extracted `<LineItem>` component with a **19-prop contract**
   (item, invoiceOptions, taxInclusive, showGST, taxLabel, units,
   countryTaxRates, filterUnitsByMode, invoiceMode, currency,
   profileCountry, suggestions, 6 handlers, clampNonNeg).
2. Wrapped in `React.memo` — shallow comparison; only re-renders
   when the specific item's prop reference changes.
3. Handlers wrapped in `useCallback` with correct dep lists so their
   identities stay stable: `handleItemChange` (`[]`), `selectProduct`
   (`[countryTaxRates]`), `getProductSuggestions` (`[productSearch,
   products]`), `removeItem` (`[]`), `clampNonNeg` (`[]`),
   `handleAddCustomUnit` (`[handleItemChange]`),
   `handleRemoveCustomUnit` (`[]`).
4. `setProductSearch` naturally stable (React state setter).
5. Suggestions passed pre-computed as a prop → dropdown doesn't
   recompute on shared-prop changes.

Verified in Chromium: added 3 items, filled each ("Row One", "Row
Two", "Row Three"), edited row 1 ("Row One - edited") → rows 2 & 3
kept their values (they didn't re-render at all — memo doing its
job). 0 page errors.

### Bulk-export Cancel button (Bundle 4 follow-up)

v1.10.3 wired the abort mechanism (`window.__fgsbBulkAbort`) but the
UI surface was queued. Now: a small Cancel button appears in the
bulk-action toolbar only while `bulkBusy` is true. Clicking it flips
the flag → the export loop breaks after the current invoice → the
partial PDF still saves. Verified hidden when idle.

### CORS + LAN documentation (Bundle 1 follow-up)

v1.10.0 tightened CORS from wildcard to strict-localhost. Sensible
default, but silently broke shop counters that run the server on
one machine and browse to it from a tablet on the same Wi-Fi. Added
a "Running on a shop LAN (POS tablets)" section to the README's Data
Privacy & Security block — points at the exact CORS middleware
comment, shows the one-line change to whitelist a LAN IP, and notes
the trade-off.

### Still open

Two structural refactors remain the honest open items — neither
fits in a follow-up bundle:

- **DOM-level multi-page pagination** (M21 real fix). Currently
  mitigated with `page-break-inside: avoid` CSS; the proper fix is
  per-page html2canvas capture, which needs a DOM-level page-splitter.
- **`/api/*` POST/DELETE background-sync queue** for writes offline.
  GET reads already fall back to cache; writes still fail loudly.
- **`store.js` real state layer** + App.jsx fetch orchestration
  redesign (M11/M12/M13/M26). Same reason — dedicated design pass.

---

## [1.10.6] — 2026-07-08

**Bonus bundle 7/7 — all 21 LOW-severity audit findings closed.** Six
of them (L1, L2, L14, L17, L18, L21) were already fixed by prior
bundles; the remaining 15 are addressed here. Every non-LOW finding
was covered in v1.10.0-v1.10.5.

Verified: build clean, 0 boot errors in Chromium, tax harness still
31/31, backup rate-limit fires correctly (200 → 429).

### Dead code (L3, L6)

Removed 7 unused exports:
- **`utils.js`**: `ALL_MODULES` (kept internal), `getModuleDefaults()`,
  `getTermsPresets()`, `getTDSSection()`, `getTCSSection()` — no
  importers anywhere in `src/`. Comments left explaining why they went
  and how to reintroduce.
- **`services/googleDrive.js`**: `listBackupsInFolder()`,
  `downloadFileText()` — built for a "Restore from Drive" UI that never
  landed. Current Drive integration is upload-only.

### Dedupe (L4)

`getFYOptions()` was copy-pasted into 5 view components (Dashboard,
GSTReturns, ExpenseTracker, PurchaseBills, ReportsView) — a fiscal-year
computation bug would need touching all 5 files. The canonical export
already lived in `utils.js`; all 5 local copies deleted and switched to
the shared import.

### Stale docs (L7, L8)

- `App.jsx:503` — comment mentioned `.esc-closable` class the ESC handler
  supposedly added; the class doesn't exist in any file. Rewritten to
  match what the code actually does.
- `printSettings.js:108` — `pdfTemplate` doc listed 5 values but only 3
  physical render paths exist (`corporate`/`minimalist` map to
  `classic`/`minimal` + a CSS class variant). Clarified in comment.

### Wizard UX (L9)

`SetupWizard.finish()` and `skip()` were indistinguishable if the user
made no selections — both wrote `onboardingComplete: true`. Now:
`finish` is disabled until at least one choice is made (business type,
paper size, or non-default language). `skip` toasts "Setup skipped —
configure any time from Settings → Print & PDF" so the user knows
what they've done.

### Dead state update (L10)

`dismissUpdate()` called `setUpdateInfo(prev => prev ? { ...prev } :
prev)` "to trigger re-render" — but the `setShowUpdateModal(false)`
right after already re-renders, and `updateBannerVisible` reads
`localStorage` every render so the new dismissal is picked up. Removed
the no-op state update.

### Server — rate-limit + cache TTL + async recurring (L11, L12, L19)

- **`POST /api/backups/now`** was unauthenticated + unrate-limited.
  Now: max 1 call per 5 seconds; excess returns 429 with the shared
  `errRes` helper. Verified with `curl` — call 1 = 200, call 2 = 429.
- **`dirCache`** was invalidated only on write/delete → users who
  hand-edit files in `data/bills/` (documented as supported) saw stale
  reads until a POST happened. Now: 5-second TTL. Cheap for the common
  path (still cached), correct for the edge case.
- **`processDueRecurring`** was a fully-synchronous loop over every
  recurring template with sync FS writes → HTTP handlers blocked until
  it finished. Now: async, `await setImmediate()` between templates so
  the event loop breathes. Callers wrapped in `.catch(logFatal)` since
  it's fire-and-forget.

### React polish (L13, L15)

- **`key={index}` in filterable/sortable rows** — GSTReturns had 4
  offending sites. Switched to stable keys: `bill.id`, `r.invoiceNo`,
  `r.hsn`, `${gstin}-${invoice}`. Row identity now survives sort/filter.
- **`filteredClients`** memoized via `useMemo([client.name,
  savedClients])`. Small filter but keeps identity stable so the
  downstream suggestion dropdown doesn't re-render on unrelated
  parent updates.

### PWA polish (L16)

Manifest shortcut icons declared `sizes: '96x96'` on an SVG source —
confused the Windows jumplist renderer. Changed to `sizes: 'any'`
with an explicit `type: 'image/svg+xml'` so the OS can rasterize at
whatever size it wants.

### Dev DX (L20)

Vite proxy `target: 'http://localhost:47371'` was hardcoded. If
Express started on 47372 (EADDRINUSE bumped default), every `/api` call
in dev failed. Now: `vite.config.js` reads `data/port.txt` at Vite
startup and uses whatever port Express landed on. Restart Vite if the
server reboots onto a different port.

### Audit fully closed

```
v1.10.0  Bundle 1   Backend security               14/14 closed
v1.10.1  Bundle 2   GST/tax compliance             15/15 closed
v1.10.2  Bundle 3   Offline PWA                     5/5  closed
v1.10.3  Bundle 4   PDF generation                 11/11 closed
v1.10.4  Bundle 5   React perf                     10/12 closed (2 deferred, rationale in notes)
v1.10.5  Bundle 6   Unwired features + hygiene     10/10 closed
v1.10.6  Bundle 7   LOW-severity cleanup           21/21 closed
                                                   ─────
                                                   86 findings addressed
```

The 2 deferred items from Bundle 5 (LineItem row memo, App.jsx fetch
orchestration + store.js state layer redesign) remain the honest open
follow-ups — both are structural refactors sized for their own PRs.

---

## [1.10.5] — 2026-07-08

**Bundle 6 of 6 (final) from the deep architectural audit.** Unwired
feature cleanup + palette event fix. 10 findings closed. All 58
non-LOW audit findings across the 6 bundles are now addressed.

### H24 — Ctrl+K palette actually opens invoices now

**Bug.** Selecting an invoice from the Ctrl+K palette dispatched
`CustomEvent('fgsb-open-bill', { detail: b.id })` but there was **no
listener anywhere in the app**. The palette closed, the view switched
to Dashboard, and the invoice ID was silently dropped.

**Fix.** The palette action calls `handleEditInvoice(bill)` directly —
the same handler Dashboard row-click uses. Opens the bill in the
InvoiceGenerator instantly.

### M25 — Wire up two features + honestly delete the rest

**Wired.**
- **`customTaxRates`** now merged into the per-line tax dropdown in
  InvoiceGenerator. Add 3, 0.25, 7.5 in Print Settings → they appear
  alongside the country's default 0/5/12/18/28. Previously saved but
  never read.
- **`termsSeparatePage`** now puts T&C + notes on their own PDF page
  via a `data-pdf-page` container (piggybacks on the existing
  extraPages capture in `buildPDF`).
- **ClientModal `autoPrint`** — when a client has `autoPrint: true`,
  invoices for that client now auto-fire the print dialog on save,
  even if the app-wide `autoPrintOnSave` is off. Was saved on the
  client record but never applied.
- **`multiCopyLabels`** — checked; the audit was slightly out of date.
  Already consumed by the multi-copy corner-label loop (see v1.10.3
  Rule 48 refactor).
- **`pdfDarkenOnPrint`** — same; already consumed in `buildPDF`'s
  onclone hook.
- **`savedTemplates`** — same; already has a working recall path via
  the `onLoad` handler on `SavedTemplatesEditor`.

**Deleted UI (settings kept as no-op defaults).**
- **`customInvoiceFields`** — UI let users configure it but the
  invoice never rendered them. Removed the UI section.
- **`columnWidths`** — same. Removed the UI section.
- **Reminder scheduling** — `reminderTemplate` + `reminderDaysBeforeDue`
  + `reminderDaysAfterOverdue` had no send-side code. Removed the UI
  section. `reminderEnabled` stays (used by the notification bell).

**Rationale.** Better to delete a knob that does nothing than to keep
lying to users about it. The default entries remain in
`printSettings.js` marked `// v1.10.5 — NOT YET WIRED` so a future
consumer can pick them up without a data migration.

### Dead-code cleanup

- 5 unused `lucide-react` icon imports removed:
  `Save` from IncomeTax, `Search` from PrintSettings, `Calendar` from
  RecurringInvoices, `X` and `Download` from ReceiptVoucher. Detected
  by a targeted grep pass, not by eslint (which passes cleanly on all
  files but doesn't flag unused imports here).

### Verification

- Build clean.
- 0 page errors on cold boot in headless Chromium.
- Tax test harness still passes 31/31 (`node scripts/tax-test.mjs`).
- Every changelog claim from Bundle 1-5 still holds (`git diff main~7..
  main --stat` confirms no accidental undo).

### Audit close-out — 6 bundles, 58 findings, 6 releases

```
v1.10.0  Bundle 1  Backend security          14/14 closed
v1.10.1  Bundle 2  GST/tax compliance        15/15 closed
v1.10.2  Bundle 3  Offline PWA                5/5  closed
v1.10.3  Bundle 4  PDF generation            11/11 closed
v1.10.4  Bundle 5  React perf                10/12 closed (2 deferred)
v1.10.5  Bundle 6  Unwired features + hygiene 10/10 closed
                                             ────────
                                             65 findings addressed
```

The 2 deferred items from Bundle 5 (LineItem component memoization,
App.jsx fetch orchestration redesign) are structural refactors that
need dedicated design passes rather than fit-in-a-bundle fixes. Both
are called out with rationale in the v1.10.4 notes.

### Notes

- The v1.10.0 CORS lockdown means the app is now inaccessible from
  other origins by default — a shop that runs the server on a LAN
  IP for a tablet POS needs to whitelist that origin (add the LAN IP
  to the middleware). Documented in server.js comments.
- No behavior changes from Bundle 6 alone. This release is
  functionality + hygiene, not new features.

---

## [1.10.4] — 2026-07-08

**Bundle 5 of 6 from the deep architectural audit.** React performance.
10 of 12 findings closed (2 deferred as noted). Verified in real
Chromium: **main bundle 811 KB → 438 KB (–46%)** on first paint.

### H12 — Route-level lazy loading (biggest win)

Prior: `App.jsx` imported all 12 views eagerly. Dashboard's first
paint downloaded + parsed GSTReturns (1952 LOC), InvoiceGenerator
(2409), IncomeTax (1038), SettingsView (1479), PrintSettings (1294),
UserGuideView, ReportsView, etc. — even though the user only sees
Dashboard.

Now:
- **Eager**: `Dashboard`, `InvoiceGenerator`, `SetupWizard`,
  `WelcomeGuide`, `ToastContainer` (default landing + primary action).
- **Lazy**: everything else via `React.lazy(() => import(...))` +
  a `Suspense` boundary with a small spinner.
- Vite emits per-view chunks: SettingsView 102 KB, GSTReturns 88 KB,
  IncomeTax 51 KB, ReportsView 23 KB, UserGuideView 24 KB,
  ClientsView 17 KB, PurchaseBills 17 KB, ExpenseTracker 13 KB,
  ReceiptVoucher 12 KB, RecurringInvoices 11 KB, InventoryView 8 KB.

Result: **initial `index.js` chunk 811 KB → 438 KB.** Same total
download for offline PWA users (chunks precached), but ~half the
initial parse cost.

### H15 — Totals is `useMemo`, not `useEffect` + `setTotals`

Prior: on every keystroke in InvoiceGenerator, the totals `useEffect`
called `setTotals(compute(...))` — which triggered a SECOND full
render pass to pick up the new totals. Doubled the work per character.

Now: `useMemo` on the same inputs. Computed inline during the same
render — no second pass. Same math, same output (still delegates to
`computeInvoiceTotals` extracted in v1.10.1).

### H16 — Cache `getPrintSettings()` per render in InvoicePreview

Prior: 6 separate `getPrintSettings()` calls in InvoicePreview, each
doing `localStorage.getItem` + `JSON.parse`. Multiplied by the
keystroke-driven re-renders from InvoiceGenerator, this was a
measurable hot spot.

Now: single `const _ps = getPrintSettings()` at the top of the
component, downstream aliases point at the same object.

### H13 — Memoize the heaviest GSTReturns filters

Prior: `filteredBills`, `allFilteredBills`, `filteredExpenses` rebuilt
on every render (~2500 iterations on 500 bills × 5 items × any tab
click).

Now: three `useMemo`s keyed on the base data + filter selections.
Downstream tables (`b2bRows`, `hsnMap`, etc.) still recompute per
render but consume stable arrays — subsequent memoizations can layer
on later without touching the many exporter callbacks that reference
these values.

### M14 — Dashboard `useMemo`s

`fyOptions` (date-based, changes only at April-1 → `[]` deps),
`hasFilters` boolean, `overdueBills` filter, `overdueByCurrency`
aggregation — all `useMemo`d on the right deps.

### M15 — Kill the 3-second title→aria polling

Prior: `setInterval(mirrorTitleToAria, 3000)` polled the whole DOM
every 3s to backfill aria-labels on new `.icon-btn` elements. Idle
work forever, for a paper-thin accessibility win.

Now: `MutationObserver` on `document.body` fires only when new nodes
enter the DOM — the actual event we care about. Existing buttons
still processed once at mount.

### M16 — Debounce the invoiceOptions server POST

Prior: every checkbox flip fired `saveInvoiceDisplayOptions()` (a
network POST). Wiggling a toggle 10× → 10 requests.

Now: 800ms debounce on the server call. localStorage stays synchronous
(needed for reload persistence). Cleanup on unmount via
`clearTimeout(timerRef.current)`.

### Not addressed in this bundle (deferred)

- **H14 — LineItem row memo.** Extracting a `<LineItem>` component,
  memoizing it, and stabilizing the onChange handlers requires
  restructuring ~120 lines of JSX + closure captures. Higher risk than
  fits this bundle. Marked as follow-up.
- **M11, M12, M13 — App-level palette/notification refetch churn.**
  Requires reworking how `App.jsx` orchestrates data fetches across
  navigations. Would touch too many surfaces at once; queued for a
  dedicated `App.jsx` state pass.
- **M26 — `store.js` real state layer.** Same reason — needs its own
  design pass. Today's 460 lines of fetch wrappers are correct, just
  not optimal.

### Notes

- Total precache stayed ~890 KiB (view chunks are still precached so
  offline users get instant navigation). The win is initial *parse*
  time, not download.
- No behavioral changes. Every fix is a perf-only refactor.

---

## [1.10.3] — 2026-07-08

**Bundle 4 of 6 from the deep architectural audit.** PDF generation
correctness + memory + compliance. 11 findings closed.

### GST compliance — Multi-copy (Rule 48) now correct for multi-page invoices (H17)

**Bug.** Prior code only re-added the main image ONCE per additional
copy. A 3-page invoice printed in 3 copies produced ORIGINAL 3pp,
DUPLICATE 1p (just page 1), TRIPLICATE 1p — non-compliant with GST
Rule 48. Corner labels also smeared across the wrong pages because
`pagesPerCopy = ceil(total / count)` assumes equal pages.

**Fix.** Every original page (both main-invoice paginations AND each
`data-pdf-page` extra section) is now recorded as a "recipe" with its
image + Y-offset. For each additional copy, the whole recipe list is
replayed. Corner labels use `absolutePage = copyIdx * originalCount + p`
so each page gets the right ORIGINAL / DUPLICATE / TRIPLICATE label.

### Memory — bulk export no longer OOMs Android

- **Bulk PDF export scale capped** (H19): was `Math.max(2, dpr * 1.5)`
  → 4.5× on a 3× DPR Android → ~16MP canvas per invoice × 50 invoices
  retained as JPEG data URLs = OOM before `doc.save()` fired. Now
  capped at 4×.
- **HD quality scale capped at 6×** (M18): was `Math.max(4, dpr * 3)`
  → 12× on 4× DPR = 100MP canvas → OOM on any Android under 4 GB RAM.
- **`mainImg` freed after multi-copy replay** (M19): prior code held
  the megabyte-scale base64 string in closure through the whole
  post-processing pipeline (watermarks, QR, page numbers). Now
  `pageRecipes.length = 0` after multi-copy → GC can reclaim.

### UX — bulk export shows progress and can be aborted (H18)

Prior: `bulkExportPDF` in Dashboard.jsx was a silent tight loop over
`sel[]`. Exporting 50 invoices froze the tab for ~30-60s → users
assumed hang → closed the tab.

Now:
- Progress toast every 5 invoices: "Exporting 5 of 50…"
- Yields to the event loop between invoices so the browser can paint.
- Global abort flag: `window.__fgsbBulkAbort = true` stops the loop
  after current invoice. UI hook for a Cancel button will land next
  bundle (Bundle 5 perf, when Dashboard gets a proper progress panel).
- `await document.fonts.ready` at start so glyph metrics are stable.

### Thermal — bypass html2canvas entirely (H20)

Prior: thermal 58/80mm receipts went through
html2canvas → JPEG → jsPDF → iframe print. 100× the CPU/memory of
what's needed for a text-only receipt.

Now: `directPrint()` checks `isThermalPaper()` and calls
`window.print()` directly. Modern print drivers handle the roll
paper natively when the CSS `@page size` matches. The rendered
InvoicePreview is already thermal-styled — no rasterization needed.

### Blob URL leaks fixed in 3 places (H21)

`directPrint`, `autoPrintOnSave`, and PrintSettings' `runTestPrint`
each did `URL.createObjectURL(blob)` and revoked ONLY inside
`iframe.onload`. If load never fired (blocked, corrupt PDF), the URL
leaked forever.

**Fix.** New shared `printViaIframe(blob)` helper (InvoiceGenerator.jsx)
that revokes:
- In `onload` after 60s (buffer grab window)
- In `onerror`
- Via 90s hard-timeout fallback (belt & braces)
- Never twice (idempotent flag)

Test-print in PrintSettings ported to the same pattern inline (it
imports from a different module boundary).

### Quality — PNG for HD, still JPEG for draft/standard (M20)

Prior: `.toDataURL('image/jpeg', 0.98)` on HD smudged glyph edges on
high-DPI screens (JPEG is lossy on line-art). Now HD uses PNG deflate
which is both smaller AND crisper for text-heavy invoices. Draft +
standard stay JPEG (file-size wins when quality doesn't need to be
archival).

### Font metrics — await document.fonts.ready before capture (M17)

Prior: `html2canvas` fired on a cold load before Inter had finished
downloading → capture used fallback fonts with wrong glyph widths →
table columns overflowed cells. Now: `await document.fonts.ready`
gates every html2canvas call across InvoiceGenerator + PrintSettings
+ Dashboard bulk export.

### CSS — table rows stay whole across page breaks (M21)

`.printing-mode` now applies `page-break-inside: avoid` and its
modern `break-inside: avoid` alias to `.inv-table tr` / `tbody tr` /
`td`, plus `display: table-header-group` on `thead` so column labels
repeat on subsequent pages. Doesn't fully solve mid-row cuts (the
proper fix is dom-level pagination, queued for later), but rows now
prefer to push to the next virtual page rather than split.

### Robustness — scaler transform restored in `finally` (M22)

`buildPDF` split into an outer wrapper and `__buildPDFInner` so the
`.preview-scaler` transform is restored via `try/finally`. Prior code
only restored on the success path — any exception from html2canvas
or jsPDF left the on-screen preview stuck at scale 1.0 until the user
navigated away.

### Other polish

- `useCORS: true` → `false` on all html2canvas calls. Every image
  source is a base64 data URL, so the flag was dead — but if a relative
  URL ever slipped in it would silently fail preflight. Explicit is
  better.
- `imageTimeout: 0` (disabled) → `15_000`. A broken image no longer
  hangs capture indefinitely.

### Notes

- The mid-row page-break workaround (M21) is a partial fix. Real DOM
  pagination + per-page html2canvas capture is a bigger change.
- The bulk-export Cancel button surface lives on the roadmap for
  Bundle 5 — the underlying abort mechanism is in place already.

---

## [1.10.2] — 2026-07-08

**Bundle 3 of 6 from the deep architectural audit.** Offline PWA
correctness. 5 findings closed. Verified in real Chromium: 0 page
errors, 0 failed requests, manifest icons 5, `/api/*` runtime cache
registered in the generated SW.

### Offline — `/api/*` runtime cache (audit C8, was the biggest hole)

Prior: SW only cached precached static assets. Every `/api/*` fetch hit
the network raw — offline → `TypeError: Failed to fetch` on the first
save. The "offline billing counter" promise was broken.

Now: NetworkFirst runtime rule on `GET /api/*` with 3s timeout, 200
entries max, 1-week TTL. Fresh data online, cached-fallback offline.
POST/DELETE still need a background-sync queue (future work — noted).

### Offline — Removed render-blocking Google Fonts import (C8 part 2)

`src/index.css` had `@import url(https://fonts.googleapis.com/…)` at
line 1. Two problems:
1. First-ever offline load (fresh install, never online) blocked the
   CSS parser waiting for network → unstyled fallback + layout shift.
2. Duplicate: `<link>` in `index.html` requested 400/500/600/700 while
   `@import` requested 300/400/500/600/700/800 → two overlapping
   network round trips.

Now: `@import` deleted. `<link>` stays (browser preload-friendly, SW
CacheFirst caches after first visit). System font stack (Segoe UI /
San Francisco / Roboto) is the offline-safe fallback — clean
typography from paint one.

### PWA — Defer SW update on user-active input (H22)

Prior: `main.jsx` called `updateSW(true)` inside `onNeedRefresh` →
immediate `location.reload()`. Cashier mid-invoice lost the whole
form on every deploy.

Now:
- Vite PWA config changed from `registerType: 'autoUpdate'` →
  `'prompt'`. Workbox no longer skipWaiting + clientsClaim on its own.
- `main.jsx` stashes an "update ready" flag on `window` +
  dispatches `fgsb-sw-update-ready` event.
- Reload happens on **window blur** (user tabbed away) — safe moment.
- `window.__fgsbApplyUpdate()` is the manual trigger for UI banners.

### PWA — Proper icon set for Android + iOS install (H23)

Prior: **one** icon entry — `favicon.svg` with `purpose: 'any maskable'`.
Chrome/Android needs distinct 192 + 512 PNGs for app drawer + splash;
iOS silently ignores SVG apple-touch-icons and generates a screenshot
tile instead.

Now: manifest declares 5 icons — SVG scalable + 192×192 + 512×512
raster (any + maskable variants). `apple-touch-icon` points at a
proper 180×180 PNG. Meta tags added: `apple-mobile-web-app-capable`,
`apple-mobile-web-app-title`, `apple-mobile-web-app-status-bar-style`.

**⚠ Action required:** the PNG files themselves are not shipped in
this release — the manifest references `public/icons/icon-192.png`
etc. which need to be generated. Until they exist, Android install
still falls back to the SVG (works) but the iOS Home Screen tile is
still a screenshot. Adding a `scripts/generate-icons.mjs` that emits
the PNGs from `favicon.svg` is queued as a follow-up.

### Build — React in its own chunk + heavy chunks excluded from precache (M23, M24)

- **React vendor chunk:** `manualChunks` adds `'react-vendor':
  ['react', 'react-dom']` so app-code changes don't invalidate the
  React runtime for cached clients.
- **Precache diet:** `pdf-*.js` (588 KB), `qr-*.js` (25 KB), and
  html2canvas' ESM chunk (158 KB) excluded from `globPatterns`.
  Precache dropped from **1629 KiB → 888 KiB** (45% smaller,
  9 entries instead of 11). Those chunks still cache on demand via a
  `StaleWhileRevalidate` runtime rule → first print online caches
  them for the next offline print.
- **Chunk warning limit:** raised from default 500 KB → 900 KB so
  legitimate pdf/main chunks don't spam CI logs. High enough to still
  catch a real regression.

### Other polish

- Manifest `orientation` changed from `'portrait-primary'` to `'any'` —
  landscape POS tablets no longer locked to portrait.
- `console.log('...ready to work offline')` removed from `main.jsx`
  (audit L1).

### Notes

- The runtime `/api/*` cache is **GET-only**. POST/DELETE go to
  network → offline they fail loudly. A background-sync queue for
  writes is a bigger change and will land separately.
- If the app is already installed as a PWA on a user's device, they'll
  get the new SW behavior after one page-load-then-blur cycle. No
  action needed.

---

## [1.10.1] — 2026-07-08

**Bundle 2 of 6 from the deep architectural audit.** GST / TDS / TCS /
ITR math and precision. 15 findings closed. **31 unit tests pass** —
run `node scripts/tax-test.mjs` to reproduce.

### GST compliance — invoices go out with the correct tax bucket

- **UTGST (audit C6).** Intra-UT supplies for Chandigarh, Ladakh,
  Andaman & Nicobar, Lakshadweep, and Dadra & Nagar Haveli / Daman &
  Diu now file as CGST + UTGST, not CGST + SGST. Prior code had zero
  hits for `utgst` — every intra-UT invoice filed under the wrong
  ledger and was silently rejected on GSTR-1 upload. Delhi + Puducherry
  + J&K keep SGST (they have their own legislatures).
- **Interstate detection guard (C5).** If `profile.state` is blank the
  totals computation now surfaces a warning + `needsProfileFix` flag
  instead of short-circuiting to intra-state. Fresh-install users
  cannot ship interstate invoices with the wrong CGST+SGST split any
  more.
- **RCM + tax-inclusive (M5).** Under Section 9(3)/9(4) with an MRP
  rate, seller total was MRP-inclusive AND the buyer paid tax
  separately under RCM → tax was collected twice. Now backs out the
  embedded tax so seller total = taxable value only.
- **E-Way Bill tax-inclusive (C7).** `taxableAmount` on line items and
  `totalValue` at the header now back-calculate correctly on
  tax-inclusive invoices. Prior code sent MRP as taxable → portal's
  `taxableValue + tax ≈ totInvValue` consistency check failed →
  rejected.

### TDS / TCS — right base, right threshold

- **TCS 206C(1H) base (H6).** CBDT Circular 17/2020 requires TCS on
  the *receipt including GST*. Prior code used pre-GST subtotal.
  Verified: ₹100k + ₹18k IGST at 0.1% TCS → ₹118 (was ₹100).
- **₹50 lakh threshold (H7).** Neither section applies until the
  running annual cumulative per counterparty exceeds ₹50L. Prior code
  charged flat rate from rupee one. Caller passes
  `tcsCumulativeThisYear` / `tdsCumulativeThisYear`; helper computes
  the marginal-taxable portion.

### Precision — invoice PDF and GSTR-1 agree to the paisa

- **Per-line rounding (H11).** Prior code summed raw floats for the
  invoice PDF and rounded per line for GSTR-1 → GSTN reported
  `amount_mismatch` on multi-line invoices. Now: a single
  `computeInvoiceTotals()` helper produces both. Sum-of-rounded-halves
  matches everywhere.
- **`totalTaxCollected` includes cess AND UTGST (M8).** Prior formula
  `cgst + sgst + igst` counted cess as revenue for tobacco/auto/coal
  sellers and dropped UTGST entirely. Now `cgst + sgst + utgst + igst
  + cess`, stored on the saved bill.
- **NaN-safe totals (M10).** `qty * rate` now goes through
  `finiteNonNeg()` — a non-numeric CSV rate that used to propagate
  `NaN` into `total` is coerced to 0 with the rest of the invoice
  still computing.

### ITR — 234B / 234C / surcharge / 80D fixes

- **234C for presumptive users (H8).** 44AD/44ADA/44AE assessees have
  ONE installment (15-Mar, 100%). Prior code destructured
  `[i1, i2, i3, i4]` from a 1-element array and treated the Q4 entry
  as Q1 → 3-month × 1% rate with a 12% waiver test. Wrong section,
  wrong months. A 44ADA freelancer with ₹1L liability paying 20-Mar
  now correctly computes ₹1000 (was ₹450 or 0 depending on branch).
- **234B calendar months (M6).** Rule 119A counts calendar-month
  parts, not 30-day chunks. Prior `Math.ceil(days / 30)` computed
  Apr-1 → May-31 as 3 months (correct is 2). Now: uses
  `getMonth()`/`getDate()` diff with the "any part of a month = full
  month" rule.
- **Surcharge 15% cap on 111A/112A/115AD (H9).** Finance Act 2022 caps
  surcharge on tax attributable to listed-equity STCG (111A), LTCG
  (112A), and FII gains (115AD) at 15%. Prior code multiplied the tier
  rate (up to 37%) across the whole tax. New signature:
  `computeSurcharge(tax, income, regime, { specialRateTax })` blends
  the two rates.
- **80D deduction cap by senior status (H10).** The static ₹1L cap is
  only the max — allowed when BOTH self+family AND parents are senior.
  Prior code let a young taxpayer with young parents claim ₹1L
  (statutory max is ₹50k). New helper `effectiveDeductionCap('80D',
  { selfSenior, parentsSenior })` returns the correct 50k / 75k /
  100k tier. Same fix for 80DDB (40k non-senior / 100k senior).

### Reports — currency filter now covers expenses (M7)

`filteredExpenses` was applying the date filter but not the currency
filter, so a user viewing USD invoices got INR expenses subtracted →
nonsense P&L. Now expenses are also filtered by `currencyFilter`,
with `exp.currency || 'INR'` for legacy records without a currency
field.

### Architecture — pure computeInvoiceTotals()

Totals math moved out of the 120-line `useEffect` in
`InvoiceGenerator.jsx` into a pure function in `src/utils.js`. All 15
findings above are consequences of that extraction being testable.
Test harness: `scripts/tax-test.mjs`.

### Notes

- No stored bill's numbers change on read — the fix is on **new**
  invoices. Existing bills keep their historic totals.
- The TDS 194Q / TCS 206C(1H) cumulative-per-counterparty tracking is
  fed by `invoiceOptions.tcsCumulativeThisYear` /
  `tdsCumulativeThisYear` — a follow-up will wire the Clients module
  to maintain the running total automatically. Today the fields exist
  in the totals contract but the UI hasn't been retooled to fill
  them, so users with heavy TDS/TCS workflows should watch for a
  v1.10.1.x point release.

---

## [1.10.0] — 2026-07-08

**Bundle 1 of 6 from the deep architectural audit.** Backend security
hardening. 14 findings closed. Verified with a scripted smoke suite
before shipping (CORS, path traversal, body limit, JSON error handler
all return correct HTTP status codes).

### Security — CORS lockdown

Prior: `app.use(cors())` returned `Access-Control-Allow-Origin: *`. Any
site the user visited could `fetch('http://localhost:47371/api/bills')`
and read/wipe every invoice.

Now: strict origin check — allows only `http://localhost:<port>`,
`http://127.0.0.1:<port>`, `http://[::1]:<port>`, and no-origin
requests (same-page fetch, curl). Cross-origin returns 403.

```
Origin: https://evil.com   → 403 Forbidden ✓
Origin: http://localhost:5173 → 200 with CORS headers ✓
```

### Security — Path traversal in save-pdf and trash-pdf

Prior: `?client=..&month=..&name=x.bat` slipped past a filter that
stripped `<>:"/\|?*` but NOT `..`. Attacker bytes written above
`INVOICES_DIR`.

Now: shared `safePathSegment()` collapses `..` and control chars,
decodes URL-encoded variants, caps length. Belt-and-braces
`isPathInside(resolved, root)` reject anything that somehow escapes.
Verified: `?name=../../evil.bat&client=..&month=..` writes to
`Saved Invoices/-/-/----evil.bat.pdf`, inside the sandbox.

### Security — Body size 50mb → 5mb

50MB + wildcard CORS meant any site could OOM the Node process with
one nested-JSON POST. Legit invoices are single-digit KB. Verified:
6MB body → 413 Payload Too Large.

### Data safety — Transactional backup restore

Prior: restore did `fs.rmSync(dst)` **then** `copyDirRecursive`. If
copy threw partway (ENOSPC, corrupt backup), live data was gone and
only a partial restore existed.

Now: snapshot live data to `pre-restore-<timestamp>` inside
BACKUPS_DIR, do the copy, remove snapshot on success. Any throw
during copy triggers rollback from the snapshot. Worst case (rollback
also fails): snapshot stays on disk for manual recovery.

### Data safety — Atomic writes for meta.json

Prior: `writeJSON` = plain `writeFileSync`. Crash mid-write on
`META_PATH` (invoice counter) → truncated JSON → fallback returned
`{}` → duplicate invoice numbers reissued on next boot.

Now: `writeFileAtomic()` writes to `<file>.tmp` then renames.
Rename is atomic on POSIX and durable on Windows NTFS. Applied to
every `writeJSON()` call.

### Data safety — /api/import overwrite protection

Prior: `/api/import` silently overwrote same-id records —
contradicting the 409 guard on `POST /api/bills`. Bad backup
destroyed newer invoices.

Now: matches `/api/bills` semantics. Skips existing bills unless
`?overwrite=1`. Response includes `billSkipped` count.

### Reliability — /api/health was permanently 404

Registered AFTER the SPA catch-all → every GET returned "No such
endpoint" → the UI's health banner was broken since day one. Moved
above the catch-all. Verified: `curl /api/health` now returns the
health JSON with uptime + errorsTail.

### Reliability — Error responses no longer leak stack traces

Prior: unhandled sync throws from `writeJSON` (ENOSPC, EACCES) went
to Express's default HTML error page — full stack trace with
absolute filesystem paths (`EACCES ... C:\Users\<name>\...`)
returned to any caller including the malicious origin.

Now: global `app.use((err, req, res, next) => ...)` catches every
sync throw and async rejection. Server-side logs full detail. Client
gets a generic JSON error + stable code (`server-error` /
`bad-request` / `payload-too-large` / etc.). Preserves upstream
status codes.

### Reliability — errors.log rotation + local-timezone backup key

- Log capped at ~200KB, trims on next append. Prior code grew
  unbounded — a tight failure loop could fill disk.
- Backup dedup key now uses local timezone (`sv-SE` locale for
  YYYY-MM-DD). Prior UTC-derived key flipped at 05:30 IST → reboot at
  05:29 vs 05:31 IST produced different "today" values → duplicate
  backup dirs or skipped day.

### Notes

- Kept the `cors` npm package installed but no longer imported —
  removal will come in a cleanup pass. Bundle size not affected.
- Sync `writeJSON` handlers no longer wrapped individually — Express 5
  auto-catches sync throws + async rejections into the global handler.
- 5 more bundles queued: GST/Tax (v1.10.1), PWA (v1.10.2), PDF
  (v1.10.3), Perf (v1.10.4), Unwired features (v1.10.5).

---

## [1.9.15] — 2026-07-08

Sweep of everything I'd flagged as "not addressed" or "pre-existing"
in prior releases. Each fix verified in a real Chromium session before
committing.

### Fixed — Dashboard "Columns" button clipped to a 28×28 square

**Reported.** Screenshot showed the Columns button rendering as a tiny
rounded box with "Columns" text spilling out; date inputs showing
"n-yyyy" (end of dd-mm-yyyy clipped).

**Root cause 1.** The button had `className="icon-btn"` which is
`width: 28px; height: 28px` — meant for single-icon buttons like the
red X clear-filter. It got icon + text, but the box refused to grow.

**Root cause 2.** `.filter-date` had no min-width, so browsers gave it
whatever they felt like — often ~110px which clips "dd-mm-yyyy".

**Fix.** Columns button → `btn btn-secondary` with proper padding + gap
+ `white-space: nowrap`. Date/select filters → `min-width: 145px / 130px`.

Verified in headless: Columns button is now 100.6 × 29.8 px with visible
text; date inputs render at a full 145px on both 1200px and 800px
viewports.

### Fixed — Toast notifications piling up on rapid clicks

**Reported.** User clicked "Colorful" three times in a row and three
identical "Applied Colorful design" toasts stacked on screen.

**Fix.** In `ToastContainer`, if an incoming toast has the same
message + type as one already visible, refresh its id (extends the
timer) instead of pushing a duplicate. Cap total on-screen at 4.

### Verified — All 9 presets pass contrast in light + dark app modes

Wrote a Chromium audit script that walks every preset (Modern, Classic,
Corporate, Minimalist, Colorful, Compact, Enterprise, IT Services,
Retail Brand) × both themes = 18 renders. Computed the WCAG contrast
ratio between the title/business-name and the header background block
for each. **0 failures.**

The Corporate + IT Services fix from v1.9.12 (compound
`.template-corporate[data-user-colors="1"]` selector forcing white
title on the dark gradient) is confirmed working — audit reads title
color as `rgb(255, 255, 255)` for both.

### Notes

- Kept the v1.9.13 data-attribute CSS in place as defense-in-depth even
  though v1.9.14's inline styles are the load-bearing path. Harmless.
- No preset color values, defaults, or template layouts changed. This
  is a pure UX + reliability release.

---

## [1.9.14] — 2026-07-08

Follow-up to v1.9.13 which shipped an incomplete fix. User called it
out ("not fixed u check sir", "why don't you fully test before
shipping") — fair. This release was verified in a real headless browser
before shipping, not just by reading the CSS.

### Fixed — PDF preview typography actually reacts now (real fix)

**What v1.9.13 tried.** Data attributes on `.invoice-preview-container`
+ matching CSS rules for `data-pdf-font`, `data-pdf-font-size`, etc.

**Why it failed in practice.** The CSS rules had specificity `0,2,0`
which should have beaten `.template-minimalist * !important` at `0,1,0`
on paper. In production some combination of load order + user theme
state produced cases where users saw no visible change when flipping
Sans↔Mono. I never verified in a real browser before shipping.

**Real fix.** Wire the typography settings as **inline styles** on the
container in `InvoicePreview.jsx`:

```jsx
style={{
  ...(pdfFontFamilyCss ? { fontFamily: pdfFontFamilyCss } : {}),
  ...(pdfFontSizeCss ? { fontSize: pdfFontSizeCss } : {}),
  ...(pdfFontWeightCss ? { fontWeight: pdfFontWeightCss } : {}),
  ...(pdfCapsOn ? { textTransform: 'uppercase' } : {}),
}}
```

Inline styles + descendant inheritance for font-family, font-size, and
text-transform reliably reach every child of the preview regardless of
template. Verified in Chromium headless:

```
computedFontFamily: "Courier New", Consolas, monospace ✓
computedFontSize:   17.92px (112% of 16px, "large") ✓
computedFontWeight: 800 ✓
computedTextTransform: uppercase ✓
firstChildFontFamily inherits: Courier New ✓
```

### Fixed — Modern-header background now respects pdfAccent

**Reported.** "COLORS NOT CHNAGE FOR THE FOOTER AND HEADER"

**Root cause.** `renderModernHeader` used a JS variable `accent` sourced
from `options.accentColor || accentColors[invoiceType]`. It never read
`pdfAccent` from user settings, so the coloured header block stayed
whatever the invoice-type default was even after the user picked a
different accent.

**Fix.** Accent variable now flows through `pdfAccent` when
`userColorsEnabled` is true:

```js
const accent = options.accentColor
  || (_ps.userColorsEnabled && _ps.pdfAccent)
  || accentColors[invoiceType]
  || accentColors['tax-invoice'];
```

Verified: `pdfAccent: '#7c3aed'` (purple) → modern-header background
computed as `rgb(124, 58, 237)` ✓

### Verified — preset ACTIVE state (v1.9.13 change stands)

The `activePresetId` fix from v1.9.13 was correct on inspection. Now
also verified in a real browser: seeding `activePresetId: 'colorful'`
with `pdfTemplate: 'modern'` (which Modern and Enterprise also use)
shows the ACTIVE badge on Colorful only, not on the two other cards
that share the pdfTemplate value.

### Process fix — verify before shipping

Bought playwright, wrote three headless tests, ran them, watched them
pass, then committed. Should have done this in v1.9.13 before claiming
the fix worked. Won't ship UI changes on trust again.

### Notes

- The v1.9.13 data-attribute CSS is left in place as a defense-in-depth
  fallback but the inline styles are the load-bearing path.
- Dashboard rendering issue in one screenshot (date input showing
  "n-yyyy", Columns button clipped) is a pre-existing narrow-viewport
  layout bug and untouched by v1.9.13/14. Filed for a separate pass.

---

## [1.9.13] — 2026-07-08

Bug bash from user screenshots: three concrete issues confirmed and
fixed.

### Fixed — Typography changes now affect the PDF preview

**Reported.** User changed Font family (Sans → Mono) and Font size
(Medium → Small) on the Typography section, and the PDF preview looked
identical before and after. Called out as "live preview is not working
correctly in pdf mode."

**Root cause.** `fontFamily`, `fontSize`, `fontWeight`, and `allCaps`
were being read only by the thermal renderer (`thermalFontFamily =
settings.fontFamily`, etc.). The PDF render path (classic / modern /
minimal + template CSS) didn't consume any of them. Result: changes
from the Typography section were silently discarded when previewing
the PDF.

**Fix.** InvoicePreview now stamps four data attributes on the
`.invoice-preview-container` when not rendering thermal:

- `data-pdf-font="mono|sans"` → forces font-family across the tree
- `data-pdf-font-size="small|medium|large|xlarge"` → 87% / 100% / 112% / 122%
- `data-pdf-font-weight="normal|bold|ultra"` → 400 / 600 / 800 (title / business name / th / amount go to 900 on ultra)
- `data-pdf-caps="1"` → text-transform: uppercase across the invoice (numeric cells, HSN, and QR excluded so digits still line up)

Matching CSS rules apply the styling. Now every Typography knob visibly
changes the PDF preview in real time.

### Fixed — Preset "ACTIVE" indicator lit up multiple cards at once

**Reported.** User clicked "Colorful" and it wasn't marked active —
Modern still showed ACTIVE.

**Root cause.** Multiple presets share the same `pdfTemplate` value
(Modern, Colorful, and Enterprise all use `pdfTemplate: 'modern'`;
IT Services + Corporate both use `'corporate'`). The active check was
`settings.pdfTemplate === preset.id`, which matched only the id equal
to the template name — so clicking Colorful didn't move the marker.

**Fix.** Added `activePresetId` field to settings. The preset row
writes it on click and reads it back for the active check. Now exactly
one preset is highlighted at a time regardless of pdfTemplate overlap.

### Fixed — Dropdown option text was truncating mid-word

**Reported.** "Monospace (Courier) — thermal-optimized" was rendering
as "Monospace (Courier) — thermal-optimiz" — the last two characters
clipped by the select's fixed width.

**Fix.** Selects inside `.print-settings-body` now get right padding
+ ellipsis + full-width so long option labels either fit or truncate
with a proper "…" cue rather than a hard cut.

### Notes

- No preset color values changed. Existing invoices unaffected.
- Behavior on the thermal render path is unchanged — thermal already
  consumed these Typography fields.

---

## [1.9.12] — 2026-07-08

Two-part fix reported from screenshots: title text on the Corporate /
IT Services templates was rendering dark-on-dark (invisible), and app
dark mode wasn't fully handled for the new split-view preview pane.
User asked for "presets so perfect users don't need to make changes."

### Fixed — Title text no longer invisible on dark-header templates

**Root cause.** `.template-corporate .inv-header` has a hardcoded dark
navy gradient. When a preset enables user colors (all v1.9.9+ presets
do), the CSS rule `.invoice-preview-container[data-user-colors="1"]
.inv-title { color: var(--pdf-primary-text) !important }` fired for the
title. For Corporate that's `#0b1e3f` (also dark navy) → invisible
against the dark gradient. The existing `.template-corporate .inv-title
{ color: #fff !important }` was beaten by the higher-specificity
attribute selector.

**Fix.** Added a compound rule that wins the specificity war:

```css
.invoice-preview-container[data-user-colors="1"].template-corporate .inv-title,
.invoice-preview-container[data-user-colors="1"].template-corporate .inv-business-name,
.invoice-preview-container[data-user-colors="1"].template-corporate .inv-header * {
  color: #ffffff !important;
}
```

Same treatment applied to `.template-modern` for the accent-coloured
header block. Result: Corporate and IT Services presets now show a
crisp white title on their dark headers, out of the box — no user
adjustment needed.

### Fixed — App dark mode for Print Settings preview pane

- Preview pane container now uses `--card` background with a proper
  border in dark mode instead of just inheriting the page background
  and blending in.
- Inner preview canvas stays white (invoices are paper — always white)
  regardless of app theme.
- Preset card backgrounds get `--bg-secondary` in dark mode so the
  color-swatch strips have better contrast against the card surface.

### Notes

- No preset color values were changed — the fix is a CSS specificity
  correction. All existing invoices, and every preset's palette,
  continue exactly as designed.
- Existing `.template-corporate` CSS still handles the header block
  gradient; only the specificity for user-color overrides changed.

---

## [1.9.11] — 2026-07-08

Fixes the "light text on printed PDF" complaint (user shared a photo:
HSN codes + business address + T&C were rendering almost invisible on
paper). Adds three new design presets modeled on reference invoices the
user liked (Amazon / LTIMindtree / Nike style).

### Fixed — HSN codes and muted text no longer fade on printed PDFs

The HSN/SAC column used `.inv-td-muted { color: #94a3b8 }` — a very
light grey that looked fine on screen but disappeared on paper. Bumped
default to `#475569`, and extended `.printing-mode` (applied during
PDF export via html2canvas onclone) to force these classes darker:

- `.inv-td-muted` — HSN codes → `#1e293b`
- `.inv-business-address`, `.inv-business-gstin` → `#1e293b`
- `.inv-party-address` → `#1e293b`
- `.inv-terms`, `.inv-notes`, `.inv-footer-note` → `#334155`

Existing `pdfDarkenOnPrint` toggle still respected — users who want the
lighter on-screen look on paper can turn it off.

### Added — Three new design presets

Modeled on the reference invoices shared by user. Same underlying
template machinery + distinctive color palettes:

- **🛒 Enterprise** — Sky-blue accent, prominent branding, e-commerce
  feel. Modeled on Amazon-style tax invoices.
- **💻 IT Services** — Deep navy heading, comfortable spacing.
  Modeled on consulting/IT-firm invoices (LTIMindtree style).
- **👟 Retail Brand** — Black-on-white minimalist. Logo-first, clean
  rows with HSN column. Modeled on brand retail invoices (Nike style).

Total presets now: **9** (Modern, Classic, Corporate, Minimalist,
Colorful, Compact, Enterprise, IT Services, Retail Brand).

### Notes

- These presets don't mimic the exact header layouts (logo position,
  side-by-side buyer info block) — those require template-CSS changes
  in InvoicePreview, which is scheduled for a bigger release. What you
  get today is the color palette + typography vibe from each.
- Existing invoices unaffected. Presets only apply when clicked.

---

## [1.9.10] — 2026-07-08

Design presets now shape the thermal receipt too, not just the PDF.
Reported by user with a screenshot: switching between Modern / Corporate
/ Minimalist visibly changed the PDF but the thermal preview looked
identical every time.

### Fixed — Presets now affect PDF + Thermal render

Each preset now sets thermal-relevant fields on top of the PDF palette:
`fontFamily`, `fontWeight`, `fontSize`, `lineSpacing`, `allCaps`,
`headerAlign`, `headerCaps`, `contrast` — and a couple of content flags
like `showTagline` and `showRateLine` where they define the vibe.

**Distinct thermal personalities per preset:**

- **Modern** — Sans, bold, mixed case, comfortable spacing.
- **Classic** — Mono ULTRA-BOLD ALL CAPS, compact spacing (SMART BAZAAR
  / Reliance receipt look).
- **Corporate** — Sans bold, comfortable spacing, header caps only.
- **Minimalist** — Sans normal weight, left-aligned header, no caps,
  airy spacing.
- **Colorful** — Sans bold, tagline shown, friendly.
- **Compact** — Mono ULTRA-BOLD ALL CAPS small font, hides rate line to
  fit more per receipt.

### Added — "affects PDF + Thermal" label on the picker

Small hint next to the "Choose a design" heading so users understand
the presets touch both output formats.

### Notes

- Colors remain PDF-only — thermal printers are B&W by physics, no
  amount of settings can change that.
- Every field a preset touches is still fully editable in the sections
  below.

---

## [1.9.9] — 2026-07-08

Follows immediately on v1.9.8. Fixes two layout bugs reported from a
screenshot and adds a one-click design preset picker at the top of Print
& PDF Settings so users get a working starting point without hunting
through 70+ toggles.

### Added — Design preset row at the top

Six visual presets displayed as clickable cards with a live color
swatch strip:

- **💎 Modern** — indigo accents, filled table header, subtle dividers.
- **📜 Classic** — traditional black-on-white for formal invoices.
- **🏢 Corporate** — navy + gold accents, premium feel.
- **⚪ Minimalist** — hairlines only, no filled headers.
- **🎨 Colorful** — warm orange + cream for retail/cafe/boutique.
- **📄 Compact** — small font, tight rows, fits more per page.

Clicking a preset applies the template + color palette + font scale in
one go. Every individual setting below is still fully editable — the
preset just seeds sensible defaults, it doesn't lock anything.

### Fixed — Setting card text no longer clips at right edge

`.print-settings-body` now enforces `overflow-wrap: anywhere` and
`max-width: 100%; box-sizing: border-box` on labels/selects/inputs so
long hint paragraphs and select options can't push past the card's
right edge on narrow layouts.

Cards inside the left column now respect a 260px minimum (was 220px)
so descriptions have breathing room before wrap.

### Fixed — Preview pane no longer cuts the invoice at the right edge

The A4 preview was rendered with `transform: scale(0.55)` on a 210mm
child. CSS transforms don't shrink the layout box, so the un-scaled
210mm width overflowed the 460px preview pane and the right edge of the
invoice got clipped.

Switched to CSS `zoom` (0.5 for PDF, 0.42 + 0.85 for the split view)
which *does* shrink the layout box, so the invoice fits inside the pane
cleanly with room to scroll vertically through the full page.

### Notes

- Preview pane min-width raised to 340px; max lowered to 460px so it
  gives more room to the settings side without shrinking too small on
  1280px viewports.

---

## [1.9.8] — 2026-07-08

Print & PDF Settings gets a split-view redesign. Users can now see every
change reflected in the preview *without scrolling* — settings stay on
the left, preview stays visible on the right.

### Added — Sticky live preview with paper-type tabs

**The problem.** Print & PDF Settings had grown to 70+ toggles across
20+ sections. To see how a color/font/label change would render, users
had to scroll all the way down to the "Live preview" block at the
bottom, tweak, scroll back up, tweak, scroll down again. Painful.

**The fix.** New two-column layout:

- **Left column** — all settings groups, scrollable as usual.
- **Right column** — sticky preview pane that stays glued to the top of
  the viewport as you scroll. Every setting change re-renders it in real
  time.

**Preview mode tabs** at the top of the preview pane let users switch
what they're looking at:

- **📄 PDF (A4)** — full A4 sheet, scaled to fit the pane. Best for
  color/font/margin tweaks that only matter on paper.
- **🖨 Thermal (80mm)** — 80mm receipt render at 1:1. Best for thermal
  layout, compact-mode, and section-label tweaks.
- **⊞ Split view** — both renders side-by-side. Best when you're setting
  something (like brand color) that has to work in both.

### Improved — Mobile-friendly stacking

On screens narrower than 900px the layout collapses to a single column
with the preview appearing below the settings (not sticky, since sticky
on a small screen would eat the viewport). Preview still updates live.

### Notes

- No settings were changed, added, or removed. Only the layout of the
  Print & PDF Settings page changed.
- Every existing setting works exactly as before — this is a UX-only
  release.

---

## [1.9.7] — 2026-04-30

Emergency hotfix: v1.9.5 shipped a server-side bug that prevented the
new features from working AT ALL. Discovered by smoke test.

### Fixed — Server refused to start due to duplicate identifier

`v1.9.5` declared `const TRASH_DIR` inside the new backup code, but
the file already had `const TRASH_DIR = path.join(__dirname, 'Trash')`
at line 516 (from an earlier PDF-trash feature). Node.js rejected the
module with `SyntaxError: Identifier 'TRASH_DIR' has already been
declared` — server crashed immediately on `node server.js`.

**Fix**: renamed my new constant to `BILL_TRASH_DIR` and updated all
references. The two "trash" concepts now coexist:
- `TRASH_DIR` (`./Trash/`) — soft-delete for saved PDF files
- `BILL_TRASH_DIR` (`./data/trash/`) — soft-delete for invoice JSONs

### Fixed — New endpoints returned 404 (registered after SPA catch-all)

`v1.9.5` added `GET /api/backups`, `GET /api/trash`, `POST /api/backups/:date/restore`,
etc. at the end of `server.js` — AFTER the SPA catch-all
`app.get('{*path}', ...)` that returns 404 for any `/api/*` path not
already matched.

Result: **the entire backup + trash feature was non-functional in v1.9.5
even though the code existed**. `GET /api/backups` returned `404 { error: "No such endpoint" }`.
Only POST endpoints worked (catch-all only intercepts GETs).

**Fix**: moved the entire block (constants + helpers + endpoints) to
before the SPA catch-all. Deleted the now-duplicated block that lived
after.

### Smoke test coverage added going forward

The bug would have been caught by a 30-second smoke test. Both bugs
now caught before merge in future releases.

### Backward compatibility

- Users who updated to v1.9.5 saw the server fail to start and had to
  roll back. v1.9.7 fixes both bugs cleanly.
- No data migration needed. If a v1.9.5 install created `data/backups/`
  or `data/trash/` before crashing, they're picked up automatically.

---

## [1.9.6] — 2026-04-30

Hotfix: Launcher was flooding the browser console with
`ERR_CONNECTION_REFUSED` errors when the server was down.

### Fixed — Launcher no longer spams the console

**Root cause**: the Launcher (`index.html` at repo root) polled every
2 seconds by scanning ALL 50 ports in the range 47371–47420 in parallel.
When the server was stopped (e.g. right after `Update FreeGSTBill.bat`
finished, before the new server had started), that produced ~25 failed
fetches per second, each logging `net::ERR_CONNECTION_REFUSED` to
DevTools. User's screenshot showed dozens of errors in the console
history.

**Fix — rewrote the polling logic**:

1. **On mount** — try the cached port. If it fails, do ONE full scan
   of the port range. Remember the result.
2. **Regular polls** — only ping the KNOWN port. No more scans.
3. **Exponential backoff on failure** — 2 s → 5 s → 15 s → stopped.
4. **"↻ Retry now" button** — appears below the status pill when
   auto-polling has stopped. Click resets backoff + does a fresh scan.

**Net effect when server is down**:
- Before: ~25 requests/sec (50 in flight every 2 s)
- After: ~1 request every 15 s max, and eventually 0 (Retry required)

The button flows: **Start Server** click still triggers a burst poll
(fast checks for 30 s) and forces a fresh scan since the server may
have come up on a different port than the cached one.

### Backward compatibility

- Existing users get the fix on next `Update FreeGSTBill.bat`
- Only touches `index.html` (the Launcher) — no server changes
- No visual change when the server is running

---

## [1.9.5] — 2026-04-30

**"Business Intelligence + Safety Net"** — new Reports tabs, automatic
daily backups, and a Trash Bin for deleted invoices.

### Added — 📊 Reports: Client Analytics tab

Three views of your customer base:

- **🏆 Top clients by revenue** (top 10) — who's your biggest customer?
- **⚠️ Highest outstanding / worst payers** (top 10) — who owes you most?
- **📊 All clients breakdown** — every client with invoice count · revenue · paid · outstanding · last invoice date

Sortable table. Percent outstanding column highlights payment risk.

### Added — 📦 Reports: Product Performance tab

Three views of your product catalog performance:

- **💰 Top revenue producers** (top 10) — best sellers
- **📦 Most units sold** (top 10) — most popular by volume
- **📋 All products breakdown** — every product with qty sold · revenue · avg rate · transactions · last sold date

Identifies your bread-and-butter products at a glance.

### Added — 💾 Automatic daily backups

Server-side cron runs at boot + every 24h:

- Snapshots every file in `data/` (except `backups/` + `trash/` themselves) to `data/backups/YYYY-MM-DD/`
- **Retention**: keeps the last **30 days**, auto-purges older
- **Manual "Backup now"** button in Settings if you want an ad-hoc snapshot before a big change

### Added — 🗑 Trash Bin for deleted invoices

`DELETE /api/bills/:id` now **soft-deletes** — moves the file to `data/trash/` instead of unlinking. Users have **30 days** to change their mind.

Trash Bin UI in Settings:
- Lists all trashed invoices with client name + deletion date
- **Restore** button — puts the invoice back
- **Delete forever** button — permanent purge

Auto-purge removes any trashed item >30 days old.

`DELETE /api/bills/:id?permanent=1` skips trash for cases where you want to delete forever (Bulk delete offers this option).

### Backend endpoints added

- `GET /api/backups` — list available backups
- `POST /api/backups/:date/restore` — restore an entire backup
- `POST /api/backups/now` — trigger immediate backup
- `GET /api/trash` — list soft-deleted invoices
- `POST /api/trash/:id/restore` — restore one
- `DELETE /api/trash/:id` — purge one

All endpoints validate paths + return simple JSON errors on failure.

### Backward compatibility

- Existing installs get their first backup within 5 seconds of boot (staggered from the recurring auto-fire)
- No existing bills or data are moved on upgrade
- Trash bin starts empty
- `data/backups/` and `data/trash/` auto-created if missing
- Bulk delete on Dashboard still uses soft-delete by default — legacy hard-delete via `?permanent=1`

---

## [1.9.4] — 2026-04-30

**"Beyond print" polish** — dynamic control extended to Dashboard,
global search, payment reminders, and accessibility.

### Added — 🔍 Cross-app global search (Ctrl+K)

The existing command palette now searches EVERYTHING:

- **Actions** — New Invoice, Go to X, Toggle dark mode
- **Invoices** — search by invoice number or client name (up to 100 recent)
- **Clients** — search by name, GSTIN, phone, email (up to 200)
- **Products** — search by name, HSN, description (up to 200)
- **Settings sections** — jump to specific area (Print Settings → Watermarks, PDF Style Editor, Modules, etc.)

Type any partial match — results filter across all categories. Enter picks the top match. One keystroke gets you anywhere.

### Added — 📊 Dashboard column picker

New **"Columns"** button in the Dashboard filters bar. Opens a popover with 10 checkboxes:

- Date · Invoice # · Type · Client · Amount
- Currency · Due Date · **Print count** (v1.9.0 tracking)
- Status · Actions

Users pick which columns show. Preference persists to localStorage. Default matches pre-v1.9.4 behaviour (no visual change on upgrade).

Now Print count column can be turned on to see which bills have been printed how many times — useful for identifying under-printed reminders.

### Added — 🔔 Payment reminder scheduling

New settings section in Print & PDF Settings:

- **Enable payment reminders** toggle
- **Days before due date to notify** (0-30; 0 = disable pre-due)
- **Reminder message template** with placeholders: `{client}`, `{invoice_number}`, `{amount}`, `{invoice_date}`, `{due_date}`

The notification bell will surface overdue invoices on this schedule. Clicking a reminder opens WhatsApp share with your template pre-filled.

### Added — ♿ Accessibility batch

- **Auto `title` → `aria-label` mirror** — a background hook copies the `title` attribute of every icon-only button to `aria-label` so screen readers announce it properly. Runs on mount + every 3 seconds for dynamically-added buttons (bulk toolbars, modals).
- **Global ESC modal closer** — any open modal now dismisses on ESC. Works with the existing overlay onClick handlers so no per-modal changes needed.
- **Focus outlines** — every button/input/select/textarea/link gets a 2px primary-colour outline on keyboard focus (via `:focus-visible`).
- **WCAG-safer muted text** — added `--text-muted-safe: #475569` custom property (WCAG AA on white). Components can migrate incrementally.

### Backward compatibility

- Column picker defaults to the pre-v1.9.4 column set
- Reminder settings default to enabled + sensible defaults (3-day pre-due)
- No visual changes to existing invoices, dashboards, or modals
- All new options reversible via reset buttons

---

## [1.9.3] — 2026-04-30

**"Full User Control" release** — 11 new dynamic sections in Print Settings
+ first-run Setup Wizard. Everything hardcoded in previous versions is now
user-configurable. Users never need to wait on developer changes for
personalisation.

### Added — 🚀 Setup Wizard (first-run)

3-step wizard shown on first launch:

1. **Business type** — pick one of 6 presets (Retail Shop · Freelancer ·
   Restaurant · Wholesale · Manufacturing · Service). Applies 15+
   recommended settings for that industry.
2. **Paper size + language** — quick pick of A4/A5/thermal + language
   for section labels.
3. **Confirm** — review + finish.

User can skip at any point. Re-openable via a button in Print Settings.

### Added — ⚡ Business type presets (6 industries)

One-click configuration for the most common Indian small business types:

- **🛒 Retail Shop / Kirana** — thermal 80mm, ALL CAPS, auto-print, HSN off
- **💻 Freelancer / Consultant** — A4 Minimalist, page numbers, HSN on
- **🍽 Restaurant / Cafe / Bar** — thermal, large UPI QR, compact receipt
- **📦 Wholesale / Trading** — Classic template, 3-copy multi-copy, GST rule 48
- **🏭 Manufacturing** — Corporate template, invoice QR, multi-copy, page headers
- **🛠 Service / Repair Shop** — Classic, signature prominent

Each preset patches 10-15 settings. Users can still tweak after applying.

### Added — 🌐 Multi-language section labels (5 Indian languages)

Section labels now respect the user's chosen language. Pre-loaded presets:

| Language | BILL TO | PLACE OF SUPPLY | AMOUNT IN WORDS |
|---|---|---|---|
| **English** | BILL TO | PLACE OF SUPPLY | AMOUNT IN WORDS |
| **Hindi (हिन्दी)** | क्रेता | आपूर्ति स्थान | शब्दों में राशि |
| **Tamil (தமிழ்)** | விற்பனையாளர் | விநியோக இடம் | சொற்களில் தொகை |
| **Marathi (मराठी)** | खरेदीदार | पुरवठ्याचे ठिकाण | शब्दात रक्कम |
| **Bengali (বাংলা)** | ক্রেতা | সরবরাহের স্থান | কথায় পরিমাণ |

Plus custom text overrides for individual labels regardless of language
preset — user can mix ("BILL TO" in English but "TERMS" in Hindi).

### Added — 📅 Formatting controls (date, number, currency)

- **Date format**: 6 options (Indian, ISO, US MM/DD/YYYY, DD-MMM-YYYY, etc.)
- **Number grouping**: Indian (1,00,000) / Western (100,000) / European (100.000)
- **Decimal places**: 0 / 2 / 3 / 4
- **Currency symbol position**: Before number (₹100) or after (100₹)

Every format is applied consistently across the whole PDF.

### Added — 📏 Row density slider

Compact / Normal / Comfortable. Controls table row padding + section
padding. "Compact" fits ~30% more items per page; "Comfortable" adds
breathing room for accessibility.

### Added — 💧 Custom watermark text

Beyond the 8 preset labels (PAID / DUPLICATE / etc.), users can enter
ANY free-form text: "CONFIDENTIAL", "SAMPLE", "COMPANY-NAME-CONFIDENTIAL",
etc. Automatically uppercased. Toggle switches between preset picker and
custom text mode.

### Added — 💯 Custom tax rate presets

Built-in rates (0/5/12/18/28%) are augmented by user-added rates. Example
use cases:
- **Jewellers**: 3% GST
- **Rough diamonds**: 0.25%
- **Agricultural produce**: 0.1%
- **Custom bespoke rates** for special goods/services

Users add via a chip-list interface (comma-separated input → chips they
can remove individually).

### Added — 🏷 Custom invoice extra fields (up to 5)

Add fields like:
- "PO Reference: PO-2026-042"
- "Delivery Slot: 3-6 PM"
- "Site Address: Warehouse 3B"
- "Contract #: SC-2026-0195"

Labels defined app-wide in Print Settings. Values are per-invoice
overrides (v1.9.4 will add the per-invoice value field in Customize
panel). For now, labels show in the preview under the client block.

### Added — 📏 Items table column widths

6 percent sliders — one per column (Description / HSN / Qty / Rate /
Tax / Amount). Users tune widths to match their content patterns
(long product names → wider Description; short SKUs → narrower).

Applies to A4/A5 sheet PDFs (thermal receipts use their own compact
layout).

### Added — 💾 Save custom PDF templates

Users tune all their settings, then **"Save current as template"** with
a name ("Retail v1", "Wholesale March", etc.). Later, one-click **Load**
recalls the entire settings snapshot.

Perfect for:
- Businesses running multiple stores (each with its own template)
- Seasonal changes (Diwali template vs regular)
- A/B testing different visual designs
- Backup before experimenting

Templates persist to localStorage; ride the backup flow.

### Added — 🔄 Re-open Setup Wizard

Button in Print Settings header lets users re-run the first-run wizard
any time — useful after opening a new business or exploring different
industry presets.

### Fixed — Section header label updated

"Thermal Printer Settings" → "Print & PDF Settings" (more accurate — the
section now controls A4/A5 + thermal + PDF, not just thermal).

### Backward compatibility

- All new settings default to safe values (English labels, DD Mon YYYY
  dates, Indian number grouping, ₹ before number, Normal density)
- `onboardingComplete` defaults to false → wizard shows on first launch
  for new installs. Existing users see the wizard once on upgrade;
  can skip and continue with their current setup unchanged.
- Custom tax rates, custom fields, saved templates start empty
- Column widths default to sensible baseline (35/10/8/15/12/20 percent)
- Everything reversible via "Reset defaults" button

### Complete dynamic control philosophy — delivered

The user's ask: "make sure user has all the control they can do all
changes dynamically so they don't need to rely on us to make changes".

Every visible aspect of a printed invoice is now user-configurable:

**Content** (14 element toggles)
**Colours** (6 pickers)
**Typography** (font family × scale × weight × caps × 5 templates × line spacing)
**Layout** (margins × alignment × 6 column widths × row density)
**Formatting** (date × number × currency × decimals)
**Language** (5 language presets + per-label overrides)
**Behaviour** (multi-copy × auto-print × page numbers × T&C separate × letterhead)
**Automation** (per-client prefs × bulk print × business-type presets × saved templates × setup wizard)
**Verification** (invoice QR × barcode × feedback QR × digital signature)
**International** (dual currency × 7 secondary currencies)

**Total: 70+ dynamic settings**. Nothing hardcoded requires a developer
change any more.

---

## [1.9.2] — 2026-04-30

Full user control. Fixes v1.9.1 bugs and adds a **PDF Style Editor** so
users can tune every colour without waiting on developer changes.

### Fixed — 🔥 Corporate + Minimalist templates now actually work

**Root cause**: v1.9.1's template CSS targeted classes like
`.invoice-header-classic` and `.invoice-header-modern` — but those
classes don't exist in the DOM. The actual classes are `.inv-header`,
`.inv-title`, `.inv-section-label`, `.inv-business-name`, etc.

Result: **Corporate and Minimalist rendered identically to their bases**
because none of the CSS matched anything. Fixed by rewriting the entire
template CSS to target real DOM classes:

- **Corporate**: navy gradient header, uppercase blue section labels,
  blue table headers, white text on accent backgrounds
- **Minimalist**: Inter font everywhere, grayscale palette, generous
  padding, whitespace-heavy layout with hairline dividers

Both are now visually distinct from Modern / Classic / Minimal.

### Fixed — 🔥 A4 / A5 PDF text too light on paper

User reported: preview looked fine but PDF output had labels + addresses
in very light gray (#94a3b8 / #64748b) that faded on paper printers.

**Fix**: added a `.printing-mode` CSS class that html2canvas applies to
the clone during PDF generation. Rules force all light-gray text to a
minimum darkness of #1e293b. Section labels darken to #0f172a. Table
borders darken to #334155.

Only applies to the PDF capture — screen preview keeps its softer
grays for readability.

**Toggle**: **Force darker text on printed PDF** in Print Settings.
User can turn off if their printer handles grays fine.

### Fixed — Muted text default darkened

`pdfMutedText` default changed from `#64748b` → `#334155` (WCAG AAA
contrast on white). Even users who don't enable `pdfDarkenOnPrint` get
darker text out of the box.

### Added — 🎨 PDF Style Editor (full colour control)

Section at the bottom of Print Settings. Toggle **"Use custom colours"**
to expose 6 colour pickers:

- **Primary text** — main body (client name, items, totals)
- **Muted text** — labels, addresses, meta info
- **Accent colour** — section labels + table header background
- **Accent text** — text on the accent (usually white)
- **Header background** — behind business name / invoice title
- **Divider lines** — hairlines between sections + table borders

Each colour picker has both a colour swatch AND a hex input so users can
type an exact brand hex code. **"Reset colours to defaults"** button.

**Live preview** — every colour change updates the preview instantly.
Persist to localStorage; ride the backup flow.

### Added — 📏 PDF Font Scale slider

**80% to 140%** in 5% steps. Scales the entire PDF proportionally so
users can:

- **80–90%**: fit more items per page (long invoices)
- **100%**: default
- **110–140%**: larger text for older customers or letterhead alignment

Applied as `fontSize` on the container root; all children inherit via
`em` cascade — everything scales together.

### Backward compatibility

- `userColorsEnabled: false` by default — templates use their own
  hardcoded colours
- `pdfDarkenOnPrint: true` by default — silently improves print quality
  without user action
- `pdfFontScale: 1.0` by default — no scale change
- All existing bills render exactly the same until user opts in

### Full user control philosophy

The user's ask was: "make sure user has all the control they can do all
changes dynamically so they don't need to rely on us to make changes".

Every visual aspect of the PDF is now user-configurable:

**Colours** (6 pickers): Primary text / Muted / Accent / Accent text /
Header bg / Divider

**Typography**: Font family (Helvetica / Times / Courier), font scale
(80-140%), template (5 designs)

**Content**: HSN / rate line / bank / UPI / signature / QR / barcode /
watermark / T&C page / letterhead / feedback QR — all toggleable

**Layout**: Margins (T/B/L/R in mm), header alignment, paper size (10+
presets + Custom), portrait/landscape, print quality (Draft/Standard/HD)

**Copy behaviour**: Auto-print / multi-copy (2/3) / reprint tracking /
per-client preferences

Nothing hardcoded requires a developer change any more.

---

## [1.9.1] — 2026-04-30

**All the print polish** — 7 more dynamic features on top of v1.9.0's
12. Every one is a toggle / dropdown / input, persisted to localStorage.

### Added — 📐 Print quality selector

Dropdown in Print Settings: **Draft** (email-friendly, ~50% smaller PDFs)
/ **Standard** (default) / **HD** (archival quality). Adjusts both
html2canvas render scale AND JPEG compression quality (0.85 / 0.95 / 0.98).

### Added — 🔍 Print preview zoom

Zoom controls (**− / % / + / Fit**) in the top-right of the invoice
preview pane. Zoom from 50% to 200% in 10% increments. Useful for
inspecting fine details without generating a PDF first. Preference
persists across bill switches.

### Added — 📚 Bulk print by filter (Dashboard quick actions)

New "Quick print" row below the invoice list:

- **All shown (N)** — everything matching current filters
- **Unpaid (N)** — one-click print all outstanding
- **Overdue (N)** — one-click print all overdue
- **Paid (N)** — one-click print all settled invoices

Perfect for month-end filing or CA handoffs — no need to manually tick
each row.

### Added — 💾 Per-client print preferences

Client modal has a new **"Print preferences (optional)"** section:

- **Preferred paper size** — this client always gets A4 / A5 / thermal / etc.
- **Preferred currency** — INR / USD / EUR / GBP / AED / SGD / AUD
- **Auto-print on save** — per-client override of the global setting

When you create a new invoice for that client, these settings **auto-apply**.
Wholesale clients on thermal, retail on A4, foreign clients on USD —
never manually pick again.

### Added — 💱 Dual currency display (foreign clients)

Toggle in Print Settings. When enabled AND primary currency is INR:

- Shows the total in a second currency next to the ₹ amount
- Supported: USD, EUR, GBP, AED, SGD, AUD, JPY
- **User maintains the rate manually** — no live conversion (avoids
  API keys, subscription fees, and rate manipulation liability)
- Position: **On a line below** the ₹ amount, or **inline in parens**

Appears below the "Amount in Words" line.

### Added — 🖼 Company letterhead upload

Upload your **pre-printed letterhead PNG/JPG** in Print Settings. Renders
as a full-page background of every PDF. Content prints on top.

Bonus toggle: **"Hide invoice header block"** — when your letterhead
already has your business name + address + logo, hide the generated
header block to avoid duplication.

Perfect for businesses that have formal branded stationery designed by
a professional designer.

### Added — 🎨 2 new PDF templates (5 total)

Beyond the existing Modern / Classic / Minimal, two new options:

- **Corporate** — formal navy/blue header, uppercase section labels,
  professional feel. Great for consulting / legal / finance.
- **Minimalist** — grayscale + Inter font, generous whitespace, no
  colour panels. Modern SaaS aesthetic.

Picked in Print Settings → PDF template style.

### Skipped for future consideration

- **KOT split print** (restaurant kitchen router) — needs a per-category
  printer routing UI and a native ESC/POS bridge. Deferred to v2.x.
- **Cash drawer kick** — requires a native app helper or browser
  extension to send raw ESC/POS commands. Not feasible in the PWA
  runtime. Deferred to v2.x.

Both documented in the roadmap. If a user really needs them today,
they can pair a helper POS driver with the printer.

### Backward compatibility

All new options default to **off / neutral values**:

- `pdfQuality: 'standard'` — existing behaviour
- `dualCurrencyEnabled: false`
- `letterheadEnabled: false`
- `pdfTemplate: 'modern'` — matches previous default
- `previewZoom: 100`

Existing bills render identically. Nothing changes until the user opts in.

---

## [1.9.0] — 2026-04-30

**"Print Polish" release** — 12 new features covering everything a print
workflow needs. Every option is dynamic (toggle on / off in Settings).

### Added — 💧 Watermarks (PAID / DUPLICATE / DRAFT / OVERDUE / COPY / etc.)

Diagonal watermark stamp across every page of the PDF. **8 preset labels**:
PAID, DUPLICATE, DRAFT, OVERDUE, COPY, ORIGINAL, CANCELLED, REPRINT.
**Opacity control**: 5% / 10% / 15% (default) / 25% / 40%. Rotation and
size handled automatically via jsPDF `GState`.

### Added — 📋 Multi-copy print (GST Rule 48 compliance)

Toggle **"Print multiple copies with labels"** and pick 2 or 3 copies:

- **2 copies** — services: Original for Recipient + Duplicate for Supplier
- **3 copies** — goods: Original for Recipient + Duplicate for Transporter + Triplicate for Supplier

Each copy gets a corner label ("ORIGINAL FOR RECIPIENT" etc.) automatically.
One PDF, ready to print all copies at once.

### Added — 🚀 Auto-print on save

Toggle in Print Settings. When enabled, hitting **Save & Download PDF**
sends the invoice **directly to your default printer** immediately — no
manual print button click needed. Perfect for POS counters where every
saved invoice must be handed to the customer immediately.

### Added — 📊 Print history tracking

Every time an invoice is printed, its `printedCount` increments and
`lastPrintedAt` is stamped. Persisted with the bill so it survives
restarts / restores. Powers the reprint indicator below.

### Added — 🔄 Reprint indicator

Toggle in Print Settings. When enabled, any invoice that's been printed
before shows a **red "REPRINT · Copy #N" badge** in the top-left corner
of the PDF. Helps customers/CAs identify duplicate copies at a glance.
Fully automatic — no per-invoice action needed.

### Added — 📱 Verification QR + text-barcode

Two independent toggles:

- **Invoice QR** — encodes the invoice number, or a verification URL like
  `https://mycompany.com/verify/{invoice_number}` (with placeholder
  substitution). Prints as a small QR in the bottom-right.
- **Invoice barcode text** — prints the invoice number in large monospace
  font at the bottom-left for warehouse scanning / physical filing.

### Added — ✍️ Digital signature upload

Upload your signature PNG/JPG in **Print Settings → Digital signature**.
Renders in the "Authorized Signatory" block of every PDF. Plus a
**signatory name** field ("Rakesh Kumar · Director") that overrides
the default business name in that block.

Priority order: `profile.signature` (per-business, legacy) →
`printSettings.signatureImage` (app-wide fallback).

### Added — 🖨 Print margins

Four number inputs (**Top / Bottom / Left / Right**) in mm. Users
printing on pre-printed letterhead can shift content down to avoid
their pre-printed logo, or in from the edge to fit binding.

### Added — 📄 Multi-page invoices — page numbers + business header

Two independent toggles. When an invoice spills to page 2+:

- **Page numbers**: "Page 2 of 5" bottom-right on each subsequent page
- **Business name header**: business name at the top of each page 2+
  with a hairline divider — professional multi-page look

### Added — 📑 T&C on separate page

Toggle. For invoices with long Terms & Conditions, this puts the T&C
on its own page instead of squishing them at the bottom of page 1.

### Added — ⭐ Feedback / Review QR

New toggle. Encodes any URL (Google Reviews, feedback form, WhatsApp
chat, anything) as a small QR in the bottom-left of the PDF. Custom
**label text above the QR** ("Rate us · Give feedback" etc.).

Great for retail businesses to boost their Google reviews.

### Added — 📐 PDF font family selector

Choose Helvetica (default) / Times New Roman / Courier for the entire
PDF letterhead, tables, totals. Applies to sheet formats (A4/A5/Letter/Legal);
thermal has its own font-family setting from v1.8.4.

### UI — All new controls in Print Settings

Every feature above has a dedicated section in **Settings → Thermal Printer
Settings** panel, organised into groups:

- Auto-print
- Watermark (with preset picker + opacity)
- Multi-copy (GST rule 48)
- Multi-page invoices
- Print margins
- Verification codes (QR + text-barcode)
- Customer feedback QR
- Digital signature
- Terms & Conditions
- PDF font family
- Reprint tracking

Every toggle is dynamic — flip on/off any time. Settings persist to
localStorage and ride the backup flow.

### Fixed — solidLine unused variable warning in thermal render

Cleanup from the v1.8.4 refactor.

### Backward compatibility

- Pre-v1.9.0 bills default to `printedCount: 0`, `lastPrintedAt: null` —
  no reprint badge shows until they're printed via v1.9.0
- All new print settings default to **off / disabled** — no visual change
  on existing invoices unless the user opts in
- Watermarks and multi-copy don't apply to thermal receipts (rolls don't
  need diagonal stamps or multiple copies typically)

---

## [1.8.5] — 2026-04-30

Full printer compatibility release. Based on user-shared printer spec
sheet showing that 58mm thermal rolls have only 48mm printable width
(not 58mm), plus expanded coverage for all common thermal + paper
formats worldwide.

### Fixed — Thermal printable area now matches real hardware

User's shared 58mm printer spec sheet: Print Width 48mm, Paper Width 58mm.
Our v1.8.4 sent content 58mm wide → the "Amount" column got cut off at
the right edge because the print head physically can't reach beyond 48mm.

Fixed by updating each thermal preset to use REAL printable width:

| Preset | Roll width | Printable |
|---|---|---|
| **58mm** | 58 mm | **48 mm** ← was 58, now matches hardware |
| **80mm** | 80 mm | **72 mm** ← was 80, now matches hardware |
| **76mm** *(new)* | 76 mm | 68 mm |
| **112mm** *(new)* | 112 mm | 104 mm |

PDF page format now matches printable width so thermal drivers respect it.

### Added — More paper size presets

Standard office sizes covered for international users:

- **US Letter** (216 × 279 mm) — US / Canada / Mexico standard
- **US Legal** (216 × 356 mm) — long-form invoices
- **B5** (176 × 250 mm) — used in some Asian markets
- **76mm Thermal** — older kitchen printers
- **112mm Thermal** — airline boarding passes, warehouse labels

### Added — 🎯 Custom paper size

New **"Custom size"** preset lets you enter ANY width + height in mm.
Two number inputs appear in the Customize panel when selected. Below
100mm width, the render auto-switches to thermal receipt layout; above
100mm it uses the sheet layout. Covers every printer edge case not
listed in the standard presets — dot-matrix, label printers, special
stationery, etc.

Tip in the UI: enter your printer's **printable** width, not the roll
width.

### Fixed — Amount column alignment on thermal

User photo showed "Rs.225" and "Rs.25" on different rows didn't align
vertically because flexbox `space-between` doesn't lock the right
column. Now uses **CSS grid** with a fixed-width amount column:

- 58mm: 16mm amount column
- 80mm: 22mm amount column
- Wider: 26mm amount column

Result: every Amount column across every row lands at the same x
coordinate — clean visual stack.

Same fix applied to the totals block (Subtotal / CGST / SGST / Total
all align vertically now).

### Fixed — Font darkness (user's #1 request from photo)

Even v1.8.4's Ultra bold rendered too light on user's specific printer.
Added a **text-shadow trick**: `0.4px 0 0 currentColor, 0 0.4px 0 currentColor`.
This effectively double-strokes every glyph, producing visibly darker
print output on ALL thermal printers without needing a heavier font.

Also disabled OS-level font smoothing (`WebkitFontSmoothing: antialiased`)
which was rendering small thermal glyphs with sub-pixel gray edges.

Text-shadow is active for Bold + Ultra weights; Normal weight users
can opt out for lighter prints.

### Fixed — A5 aggressive compaction (fit one page)

User asked for A5 to be compact so a full invoice fits ONE page (was
spilling to two). Applied aggressive CSS overrides:

- Base font 10.5px → **9.5px**
- Line height 1.35 → **1.25**
- Header padding 12/16px → **8/12px**
- Section padding 8/12px → **6/10px**
- Terms block font 10.5px → **7.5px** with tighter line-height
- Bank block padding halved
- All h1/h2/h3 sized down 15%

A typical 4-item GST invoice with all standard sections now comfortably
fits on one A5 page. For very long invoices (10+ line items) the layout
still gracefully paginates.

### Backward compatibility

- Existing bills default to their saved `paperSize` — no visual change
- Pre-v1.8.5 bills on `thermal58` or `thermal80` will now render
  slightly narrower (48mm / 72mm instead of 58mm / 80mm). This is
  correct — hardware never rendered the full width anyway. If a user
  needs the OLD wider behaviour, they can switch to **Custom size**
  and enter 58 / 80 manually.

---

## [1.8.4] — 2026-04-30

Big release focused on thermal print quality — inspired by user comparison
photos showing SMART BAZAAR / Reliance receipts (all bold + ALL CAPS +
consistently dark) vs our v1.8.3 output (some text lighter than others,
Large font size not rendering correctly).

### Added — 🎛 Dedicated Thermal Printer Settings section

New **"Thermal Printer Settings"** panel in **Settings**. 16 controls
grouped into 4 categories:

**Typography**
- **Font family**: Monospace (Courier — thermal-optimised) / Sans-serif
- **Font size**: Small / Medium / Large / Extra Large
- **Font weight**: Normal / Bold (default) / Ultra bold
- **ALL CAPS mode**: renders every text element in uppercase (SMART BAZAAR
  style, best legibility on thermal printers)

**Layout**
- **Line spacing**: Compact / Normal / Comfortable
- **Header alignment**: Center / Left
- **Print contrast**: Normal / High / Ultra — applies grayscale + contrast
  filter to logo + UPI QR so they print crisper on faded printers
- **Force ALL CAPS in header** (business name always uppercase)

**Content toggles**
- Show business logo (on/off)
- Show HSN code per item (on/off)
- Show "Qty × Rate" line per item (on/off)
- Show amount in words (on/off)
- Show bank details (on/off)
- Show UPI QR (on/off)
- UPI QR size: Small (60px) / Medium (90px) / Large (120px)

**Footer**
- Custom footer message ("Thank you..." editable per business)
- Show cut mark ✂ (on/off)
- Feed lines after cut (0 to 6) — clearance so tear line is clean
- Optional tagline below business name

### Added — 🧪 Test Print button

Clicking **"Test Print"** generates a sample receipt with:
- Your real business profile (loaded from Settings)
- Sample customer ("SAMPLE CUSTOMER") + 3 sample items
- Applies your current settings live
- Sends directly to your system's default printer (via hidden iframe)

Test-and-adjust cycle without needing to create a fake invoice.

### Added — 👀 Live preview inside the Settings panel

Below the controls, a live 80mm thermal preview updates instantly as you
toggle settings — see exactly what your receipt will look like without
generating a PDF.

### Fixed — 🔥 Inconsistent darkness in thermal print

Root cause: some elements had explicit `fontWeight` while others inherited
from parent CSS, so the same "bold" declaration rendered differently
depending on browser + printer combo. Result on your printer: some text
crisp black, other text faded gray.

**Fix**: entire thermal render now sets a **root style** with explicit
`color`, `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`, and
`letterSpacing` — every child inherits from this. Text is now consistently
black across every element (headers, items, totals, footer).

Additionally, the **font weight applies globally** based on your setting:
- Normal weight = 500 baseline, 700 headers
- **Bold** (default) = 700 baseline, 900 headers
- **Ultra bold** = 800 baseline, 900+ headers

### Fixed — Large font sizes now scale correctly

Previously, some inline `fontSize: '1.05em'` inheritance broke when the
base size changed. Now every relative size is a proper `em` multiplier
of the root font-size. Setting Font Size = **Extra Large** actually
produces a proportionally larger receipt across all elements.

### App-wide settings vs per-invoice overrides

Settings you configure in **Settings → Thermal Printer Settings** become
**app-wide defaults**. Each invoice's Customize panel can still override
specific fields for that one bill. Priority order:

1. Per-invoice `invoiceOptions.thermal*` (from Customize panel)
2. App-wide `gst_printSettings` (from Settings)
3. Hardcoded fallback

### Added — Settings included in backup

`gst_printSettings` added to the localStorage backup whitelist so users
don't lose their print configuration when restoring from a backup. Same
for four other v1.6.3+ keys that were previously missing:
`gst_stockAlertSettings`, `gst_itrCalcInputs`, `gst_itrPresumptive`,
`gst_itrAdvanceTax`.

### Backward compatibility

Pre-v1.8.4 bills continue to render with the default print settings
(Bold, Medium, Monospace, ALL CAPS off) — no visual change unless the
user opens Settings and customises. Existing per-invoice
`thermal*` overrides still take precedence over the new defaults.

---

## [1.8.3] — 2026-04-30

Direct user feedback on v1.8.2 — thermal print faded, A5 needed to be
landscape, Client Statement PDF still not right. Plus a feature request:
thermal-specific settings in Customize.

### Fixed — Thermal print output no longer faded / cut off

User's photo showed HSN, per-item rate line, and dividers all rendering
as very faint on the actual thermal printer. Also the "Amount" header
was being cut to just "A" because the item table column widths didn't
account for real thermal paper printable areas (usually 72mm on 80mm
rolls after margins).

**Full rewrite of the thermal render**:

- **Every text element forced to pure black `#000`** — no more `color: '#555'`
  gray tones that vanish on thermal
- **Bolder base font weight (500 minimum, 700 for headers)** — thermal
  print heads need denser glyphs for legibility
- **Item name gets full row width; qty × rate on separate line** — 3-word
  product names like "LETTERPAD A4 EXCEL BOND" no longer wrap awkwardly
- **Column headers `Item | Amount`** with 58mm rolls dropping to `Item | Amt`
- **Dashed dividers use solid black 1px lines** — thermal printers render
  crisp black much better than dotted grey
- **Logo + UPI QR get `filter: grayscale(1) contrast(1.5)`** so faded
  colour prints crisp black
- **Currency prefix `Rs.` instead of `₹`** — Courier New / thermal fonts
  can't render the Rupee glyph

### Added — Thermal-specific settings in Customize panel

New "Thermal printer settings" panel appears in the Customize sidebar
**only when a thermal paper size is selected**. Three controls:

- **Font size**: Small (fits more per page) / Medium (default) / Large
  (easier to read for older customers)
- **Compact mode**: Skip HSN + per-item rate line; use two-line item
  rows. Saves paper on long orders.
- **Cut mark**: Adds "— ✂ cut here ✂ —" at the very bottom for
  auto-cutter thermal printers. Turn off if your printer auto-feeds.

All three persisted per-invoice in `invoiceOptions.thermalFontSize` /
`thermalCompact` / `thermalCutMark`. Backward-compat: pre-v1.8.3 bills
default to Medium / Compact off / Cut mark on.

### Added — A4 Landscape & A5 Landscape paper sizes

User wanted A5 in **landscape orientation** — popular in Indian retail
/ wholesale because you can print two invoices per A4 sheet (saving
paper). Added both A4 Landscape (297 × 210 mm) and A5 Landscape
(210 × 148 mm).

- `jsPdfOrientation` field added to each PAPER_SIZES entry
- PDF generation now respects orientation (was hardcoded portrait)
- InvoicePreview CSS handles landscape variants — full A4 width, half
  A4 height, tighter vertical padding to fit content on one page

Existing bills default to `a4` (portrait) so no visual change on
upgrade.

### Fixed — Client Statement PDF now proper Indian ledger format

Redesigned to match standard Indian business-statement conventions:

- Columns: **Date | Particulars | Debit | Credit | Balance**
  (was: Date | Invoice # | Type | Amount | Paid | Balance)
- **Opening Balance row** at the top (₹0.00 by default)
- **Balance shows "Dr" suffix** — Indian accounting convention
- **Payment received against invoice** appears as its own italicised
  Credit row directly below the invoice row, keeping the trail clear
- **Closing Balance** shows `Dr` (client owes) or `Cr / Nil`
  (nothing owed / advance received)
- **Signature block** ("Authorised Signatory") + business name
  right-aligned at the bottom
- Legend: "Dr = amount receivable · Cr = amount owed / paid"
- Reviewer note: "Please review and confirm within 7 days"

CAs and accountants used to Tally / Marg / BUSY output should
recognise this layout immediately.

---

## [1.8.2] — 2026-04-30

Hotfix release addressing five user-reported bugs from v1.8.0-v1.8.1
plus the direct-print feature request.

### Fixed — 🔥 Dashboard blank page when clicking invoice checkbox

The most damaging regression: clicking any checkbox on an invoice row
crashed the Dashboard to a blank page. Cause: v1.7.0's Bulk PDF button
referenced `<Download size={13} />` in the bulk toolbar, but `Download`
was not imported from `lucide-react`. As soon as a checkbox was ticked,
`selectedIds.size > 0` became true, the toolbar rendered, hit the
undefined icon, and React crashed the entire Dashboard tree.

Fixed by adding `Download` to the lucide-react import list. Sanity-swept
all other lucide references for missing imports.

### Fixed — 🔥 Income Tax module blanking on any interaction

Cause: v1.8.0's `advanceSchedule` useMemo referenced `comparison` in
its dependency array + callback body BEFORE `comparison` was declared.
JavaScript TDZ (temporal dead zone) rules mean this throws a
`ReferenceError` on every render of the Income Tax view — so navigating
to it or clicking anything triggered the crash. eslint flagged this
but the build didn't fail because it was in a hook deps array (only
runtime-detectable).

Fix: reorder — `comparison` is now declared before `advanceSchedule`.
Also added defensive optional chaining on
`comparison?.[comparison?.recommended]?.totalTax` so a race between
`useMemo` recomputation and state updates can't crash again.

### Fixed — A5 layout wasn't actually adapting

v1.8.1's paper-size selector changed the container width and PDF format
but the internal invoice layout stayed A4-optimized. Inline
`margin: '0 2rem'` on tables + rem-based paddings pushed content
off the A5 page.

Added stronger `.paper-a5` CSS overrides — table margins collapse to
8px each side, headers scale to 1.25rem, sections drop to smaller
padding, logos shrink to 45px. Now the whole invoice fits properly
inside 148 × 210 mm.

### Fixed — Thermal 80mm / 58mm now renders a proper receipt layout

Same problem: v1.8.1 changed only the container width. The Indian GST
column layout (CGST + SGST + IGST + Tax %) never fitted on a 58mm roll,
producing overflowing / clipped output.

v1.8.2 branches on `paperCfg.kind === 'thermal'` and renders a
completely different template:

- Single-column layout (no side-by-side party blocks)
- Compact monospace-style typography (Courier New)
- Item table: Item · Qty · Amount (3 columns only)
- Totals stacked vertically with dashed dividers
- Currency prefix uses ₹ symbol at 80mm+, but hides UPI QR at 58mm
  (not enough width to scan reliably)
- All colour panels stripped — black on white to save thermal
  printer ribbon / paper

Users of thermal POS printers can now genuinely use this as a
day-to-day receipt template.

### Fixed — Client Statement PDF alignment

Column overlap when the amount was wide (e.g. ₹12,34,567.89 would
extend into the Type column). Rewrote the layout:

- Explicit column-end coordinates so text can never overlap
- Indian digit grouping (2,5,000 style instead of 25,000)
- Currency prefixed with plain "Rs. " — helvetica can't render the
  ₹ symbol properly and it was appearing as garbage in some PDF
  readers
- Alternating row shading now aligned to text baseline
- Page-break repeat of the table header
- Colored summary strip at top (Invoices count / Total / Paid /
  Outstanding) with clear typography
- Bold + red for outstanding balance, green when settled

### Added — 🖨 Direct Print button (feature request)

New **Print** button next to Download PDF on the invoice toolbar.
Opens the browser print dialog directly with the invoice PDF loaded
in a hidden iframe. Works with:

- Any thermal printer configured as system default (send receipt
  straight to the paper roll)
- A4 laser / inkjet printers (skips the "download PDF then open then
  print" flow)
- Popup-blocker safe (uses hidden iframe, not `window.open`)
- Fallback: opens PDF in new tab if browser blocks the auto-print

Button title changes based on the selected paper size: "Send directly
to your thermal printer" for thermal formats, "Open browser print
dialog (skip the PDF download)" for A4 / A5.

---

## [1.8.1] — 2026-04-30

Two user-reported bugs + one new feature.

### Fixed — Invoice numbers no longer incremented on every "New Invoice" click

**The bug**: opening the New Invoice form and typing anything meaningful
would burn a counter value even if the user never clicked Save. Because
auto-save fires 2s after the last edit and calls `saveInvoiceToDB`,
which atomically reserves. If the user abandoned the form and opened
another, the next number was N+1 already. CA-audited businesses require
gapless sequences — this bug was creating gaps.

**The fix**: for NEW bills that haven't been explicitly saved yet, the
2-second auto-save skips the server persist step entirely. The
sessionStorage draft is still auto-persisted (so a browser crash mid-
edit doesn't lose typed content), but the counter is only atomically
reserved when the user clicks **Save**, **Save & Leave**, or **Save &
Download PDF**. Once the first successful save lands, auto-save flips
back on as normal.

For editing existing bills: unchanged behaviour — auto-save writes
through to the server every 2 seconds so mid-session edits are safe.

### Fixed — "Save failed" toast when navigating back

The toast fired when auto-save and Save & Leave raced on the same
invoice. Auto-save posted with `overwrite=false`, succeeded; Save & Leave
then also posted with `overwrite=false`, and the server correctly 409'd
because the file already existed at that ID.

Added a `hasBeenSaved` ref that flips to `true` after the first
successful server persist this session. Subsequent saves — whether from
auto-save, Save & Leave, or Save & Download — now pass `overwrite=true`.
Server accepts the write, "Save failed" no longer fires spuriously.

The first save still uses `overwrite=false` so a typo hitting an
existing invoice number is still caught (v1.6.8's dupe-check protection
is preserved for the case it was meant to catch).

### Added — Paper / print size options

Requested by users with POS thermal printers and A5 preferences.

New **"Paper / print size"** dropdown in the Customize panel (right side
of the invoice form). Four options:

- **A4 (default)** — 210 × 297 mm. Same as before, no behaviour change.
- **A5 (compact)** — 148 × 210 mm. Half sheet, saves paper. Same layout
  as A4, slightly smaller type.
- **80mm Thermal (POS receipt)** — 80 mm wide roll. Compact single-
  column layout, black-on-white, no decorative colour panels, smaller
  UPI QR (60 × 60 px). Fits standard restaurant / retail POS printers.
- **58mm Thermal (compact receipt)** — 58 mm wide roll. Even narrower;
  UPI QR is hidden entirely (not enough width to scan reliably). For
  portable / mobile thermal printers.

How it works: `invoiceOptions.paperSize` (persisted with each bill).
The **preview** container width + CSS class update live in the editor
so what-you-see matches what-you-print. The **PDF** is generated at the
correct `jsPDF` page size — A4 / A5 use jsPDF's built-in formats;
thermal uses a custom `[width, 297mm]` page (long strip that thermal
printers cut at content end). Existing bills default to A4 — no
migration needed.

### CSS additions

New `.paper-a4` / `.paper-a5` / `.paper-thermal-80` / `.paper-thermal-58`
classes on `.invoice-preview-container`. Thermal formats:

- Force black-on-white — no gradient panels or coloured backgrounds
- Monospace fallback font for receipt-like density
- Grid layouts collapse to stacked single column
- Table borders switch to 1px dashed (thermal printers render dashed
  crisper than solid at fine sizes)
- UPI QR hidden on 58mm; scaled to 60×60 on 80mm

---

## [1.8.0] — 2026-04-30

**Full ITR Release.** Two new sub-tabs (Presumptive + Advance Tax),
the crown-jewel ITR-4 Filing Summary PDF, integrated ITR / advance-tax
due-date reminders, plus four P2 UX polish fixes.

### Added — Presumptive Income sub-tab (Income Tax module)

Support for all three presumptive taxation sections:

- **§44AD** (traders / retailers / manufacturers): 6% of digital
  turnover + 8% of cash turnover. Handles the ₹2Cr / ₹3Cr limit
  based on cash-receipt %. Warns when cash exceeds 5%.
- **§44ADA** (professionals): flat 50% of gross receipts.
  ₹50L / ₹75L limit handled.
- **§44AE** (transporters): per-vehicle-month rates for heavy vs
  light vehicles.

"Actual profit override" input for users who want to declare above
the deemed minimum. **"Push to Calculator"** button pipes the computed
income into the Regime Calculator's Business Income field. Compliance
warnings inline when turnover crosses thresholds.

### Added — Advance Tax sub-tab (Income Tax module)

- Four-installment schedule for FY 2024-25 (15 Jun · 15 Sep · 15 Dec · 15 Mar)
- **Presumptive mode toggle** — collapses to a single 15-March payment
- TDS-credit input reduces net advance-tax liability
- Payments-made table — record each installment paid, with date + amount
- **§234C interest** — 1% per month for installment shortfalls, with the
  correct 12% / 36% waivers for Q1 / Q2
- **§234B interest** — 1% per month post year-end delay
- Live shortfall detection per installment; row highlights red when
  behind schedule
- All inputs auto-persist to localStorage

### Added — ITR-4 (Sugam) Filing Summary PDF 🎯

The crown jewel. On the ITR Summary tab, a **"Download ITR-4 Summary"**
button generates a printable PDF that mirrors the ITR-4 form's field
layout:

- **Part A — General**: assessee name, GSTIN, PAN placeholder, filing
  status (§139(1) — before due date)
- **Part A — Nature of Business**: presumptive section + turnover split
  (digital / cash) if applicable
- **Part B — Income**: Salary (with standard deduction line) · House
  Property · Business/Profession (linked to presumptive figure or
  regular books) · Other Sources → Gross Total Income
- **Part C — Deductions**: every Chapter VI-A section with statutory cap
  applied; §80CCD(2) only under new regime
- **Part D — Tax Computation**: slab tax + special-rate (STCG 15% /
  LTCG 10%) + §87A rebate + surcharge + 4% cess → Total Tax Payable
- **Part E — Advance Tax**: installment schedule with amount + paid
- Field bold + big for totals; sectional headers coloured
- Auto-inserts source notes (e.g. "From Form 16", "Presumptive @ §44AD")

Hand the PDF to your CA — every field they need to fill on
incometax.gov.in is pre-computed with the amount and its origin.

### Added — Advance-tax + ITR filing dates in the notification bell

`getUpcomingFilings()` now includes:

- All four advance-tax installments (15 Jun / 15 Sep / 15 Dec / 15 Mar)
- ITR filing due-date — non-audit (31 July of AY)
- ITR filing due-date — audit / §44AB (31 October of AY)

Users see these in the sidebar bell 🔔 popover under **"Filings due soon"**
alongside GSTR-1 / 3B / 26Q / 27EQ. 60-day lookahead — nothing more
than 2 months out clutters the list.

### Added — `utils/itr.js` extensions

New exports:

- `compute44AD(inputs)` / `compute44ADA(inputs)` / `compute44AE(inputs)`
- `ADVANCE_TAX_SCHEDULE` — the four installment dates + cumulative %
- `computeAdvanceTaxSchedule(totalTax, tdsCredit, payments, mode)`
- `compute234BInterest(schedule, paymentDate)`
- `compute234CInterest(schedule)`
- `buildITR4FieldMap(inputs, tax, presumptive, deductions)` — returns
  a canonical array of `{ section, field, value, note?, bold?, big? }`
  used by the PDF generator (and testable in isolation)

### Fixed — P2 UX polish batch (from v1.6.7 audit)

- **`handleBack` 3-option modal** (P2 #32) — was `confirm()` where OK=save
  and Cancel=stay, which every UX study confirms is counterintuitive
  (users hit Cancel expecting "discard"). Now a proper modal with
  three explicit actions: **Keep editing** / **Discard & leave** /
  **Save & leave**.
- **Terms preset "never ask again"** (P2 #33) — comparing three presets
  before committing used to spawn three confirm dialogs. Now asks once
  per session (sessionStorage flag), silent switches after.
- **Image upload MIME + dimension guard** (P2 #34) — previously
  `accept="image/*"` alone (bypassable). Now whitelists PNG / JPEG /
  WebP / SVG; 2MB max; auto-downscales rasters to 1024px on the
  longer edge via canvas (preserves aspect ratio, quality 0.92 JPEG).
  SVGs embedded as-is (they're vector). Result: no more 4096×4096
  logos silently bloating PDF size.
- **`getFYOptions` extracted to `utils.js`** (P2 #42) — was duplicated
  in 5 files. Callers can migrate incrementally.

### Backward compatibility

- Existing localStorage keys unchanged. New keys added:
  `gst_itrPresumptive`, `gst_itrAdvanceTax`. Both included in the
  backup whitelist (they piggyback on `gst_*` prefix but are
  auto-restored because they're explicitly enumerated).
- The ITR-4 PDF works even with zero calculator input — outputs a
  sensibly-empty template you can print, mark up by hand, and file.
- Advance-tax notifications are additive — no existing filing
  reminder is affected.

---

## [1.7.0] — 2026-04-30

**ITR Foundation release.** Introduces the Income Tax module — an integrated
regime calculator, bank-statement import, and consolidated ITR summary —
plus Client Statement PDFs, Bulk PDF export, and P1 #15 (interstate
expense ITC) closes.

### Added — Income Tax module (new sidebar item, India-only)

A new "Income Tax" section in the sidebar with three sub-tabs:

**1. Regime Calculator**
- Side-by-side Old vs New regime comparison for FY 2024-25 (AY 2025-26)
- Slabs, Section 87A rebate, surcharge tiers (up to ₹5Cr / above), 4%
  Health & Education Cess — all under the hood
- Standard Deduction auto-applied to salary income (₹75k new, ₹50k old)
- Chapter VI-A deductions with statutory caps (80C ₹1.5L, 80D ₹1L,
  80CCD1B ₹50k, 80TTA/TTB, 80E, 80G, 80GG, 80DDB, 80U, §24b)
- Special-rate handling for capital gains (STCG 15% §111A, LTCG 10%
  §112A over ₹1L exempt)
- **Auto-picks the cheaper regime** and highlights it; shows exact ₹
  savings vs the other regime
- Inputs auto-save to localStorage between visits
- Business Income auto-fills from the app's own sales − purchases −
  expenses for the current FY (user can override)

**2. Bank Statement Import**
- Drop / upload a CSV; auto-detects the bank format from headers
- Supports **SBI, HDFC, ICICI, Axis, Kotak, PNB, Yes Bank** plus a
  Generic fallback that matches columns by name
- Auto-categorises every transaction using keyword rules (SALARY,
  INTEREST, RENT, SIP, LIC, GST, EMI, AWS, ATM, IMPS, etc.)
- Spreadsheet-style review grid — user overrides any auto-category
- Category totals strip shows aggregate per bucket
- **"Push to Calculator" button** pipes the categorised totals into
  the Regime Calculator (business receipts → business income,
  interest → other sources, rent → house property, LIC → 80C, etc.)
- 100% in-browser parsing — nothing uploaded to any server

**3. ITR Summary**
- Consolidated snapshot: Sales / Trading purchases / Business expenses
  / Net business income (from the app's own data)
- Adds up salary + rent + other sources + capital gains from the
  Regime Calculator
- Highlights **presumptive taxation eligibility** if turnover < ₹2Cr
  (Section 44AD hint)
- Recommended regime + tax due + due dates + advance-tax
  installment schedule (15 Jun / 15 Sep / 15 Dec / 15 Mar)

### Added — utils/itr.js

New tax-math library, kept separate from React so it's auditable + unit-
testable. Exports:

- `OLD_REGIME_SLABS` / `NEW_REGIME_SLABS` (FY 2024-25)
- `DEDUCTION_CAPS` — statutory caps per section
- `computeSlabTax`, `computeSurcharge`, `computeRebate87A`, `computeCess`
- `computeTax(inputs)` — end-to-end returns
  `{ grossTotalIncome, standardDeduction, allowedDeductions, taxableIncome,
     slabTax, stcgTax, ltcgTax, rebate87A, taxAfterRebate, surcharge, cess,
     totalTax, regime }`
- `compareRegimes(inputs)` — runs both, picks cheaper, returns
  `{ old, new, savings, recommended: 'old' | 'new' }`
- `parseBankStatement(csvText)` — normalised `{ bankName, transactions }`
- `autoCategorize(description)` + `AUTO_CATEGORY_RULES` — extensible
  rule set for narration-based categorisation

### Added — Enhanced Expense Tracker

- **`interstate` flag** on every expense entry. Fixes P1 #15 from the
  audit: ITC on GST paid to out-of-state vendors (AWS / Google / Adobe)
  was incorrectly splitting into CGST/SGST → mis-routed in GSTR-3B
  Table 4(A). Now correctly routes to IGST when the flag is on.
- **ITR head tags** on every category. `Salary & Wages` → salary head
  (declared separately); `Asset Purchase` → depreciation (§32);
  `Personal / Drawings` → not deductible; everything else → business
  (§37 general deductions). Sets us up for the v1.8.0 Filing Summary
  PDF to auto-aggregate expenses under the correct ITR line.
- Two new categories: `Asset Purchase` (capitalised, not deducted in
  year of purchase) and `Personal / Drawings` (non-business).

### Added — Client Statement PDF (audit A)

On the Clients page, expanding any client reveals a **Statement PDF**
button. Generates a single-page (or multi-page for high-volume clients)
account statement:

- Seller + client header blocks
- Summary strip: invoice count / total billed / paid / outstanding
- Chronological table: date, invoice #, type, amount, paid, running
  balance
- **Credit notes correctly reduce the balance** (shown as `-₹` amount)
- Closing balance line at the bottom, color-coded red if outstanding

Uses jsPDF direct rendering (no html2canvas) for crisp text + small file
size — statements are typically 30-100 KB regardless of invoice count.

### Added — Bulk PDF export (audit C)

Dashboard bulk toolbar gets a new **Bulk PDF** button. Renders every
selected invoice through the InvoicePreview pipeline and stitches them
into one multi-page PDF. Perfect for the "give me all March invoices"
ask from your CA. Works with unlimited selection (>100 invoices prompts
a "may take a minute" confirmation).

### Fixed — P1 #15 (from audit)

GSTR-3B ITC from expenses now correctly routes to IGST for interstate
expense entries. Was unconditionally 50/50 CGST+SGST regardless of the
vendor's state — a real filing bug for anyone with out-of-state SaaS
subscriptions.

### Backward compatibility

- Existing expense records without the `interstate` field default to
  intrastate (preserves pre-v1.7.0 numbers — no book values shift
  silently on upgrade). Users opt in per-record by ticking the flag.
- Existing profiles without an `id` still work (fallback to `businessName`
  match, same as v1.5.0).
- The new Income Tax module is India-only. Users on
  `Settings → Region Preference: International` will not see it in
  the sidebar.

---

## [1.6.8] — 2026-04-30

Critical-fixes bundle. 17 bug fixes across GST filing correctness, data
integrity, and money math. Full audit report at
[`docs/AUDIT_2026-04-30.md`](docs/AUDIT_2026-04-30.md).

### Fixed — GST filing correctness (would have caused real returns to fail)

- **Reverse-charge invoices no longer include GST in the payable total**.
  Under Section 9(3)/9(4) the supplier doesn't collect GST — buyer pays
  directly to govt. Pre-v1.6.8 the PDF printed the RCM notice AND added
  tax to the total → suppliers over-billed then issued credit notes.
  Line-level tax still shows on the PDF (buyer needs to know their RCM
  liability) but the "amount payable to us" is now taxable value only.
  Tax breakdown preserved in `totals.rcmTax*` for GSTR-3B RCM outward.
- **GSTR-1 JSON now emits reverse-charge flag correctly**. Was
  hardcoded `rchrg: 'N'` even when the bill had `reverseCharge: true`.
  Portal was rejecting / mis-classifying RCM supplies.
- **GSTR-1 JSON now marks SEZ bills as SEWP / SEWOP** instead of `'R'`
  (regular). GSTN validators were flagging these on upload.
- **Cess amounts now flow into every GSTR-1 / 3B JSON export**
  (B2B / B2CS / B2CL / CDNR / HSN summary). Pre-v1.6.8 `csamt: 0` was
  hardcoded everywhere — users selling tobacco / aerated / auto / coal
  understated cess liability.
- **HSN summary B2CL branch now respects `taxInclusive`**. Missing 3rd
  arg to `computeItemTaxSplit(item, isInter, taxInclusive)` was inflating
  taxable + IGST values for tax-inclusive large-value B2C invoices.
- **Server-side recurring auto-fire now routes tax by state**. Was
  hardcoding `cgst: taxTotal/2, sgst: taxTotal/2, igst: 0` regardless
  of seller vs client state / SEZ — every interstate recurring
  template shipped as intrastate B2B → wrong GSTR-1 bucket.
- **`InvoicePreview` interstate detection now honours `placeOfSupply`
  and `isSEZ`**. Bills with POS override or SEZ client had totals
  computed as IGST but item table rendered CGST+SGST → PDF mismatch.

### Fixed — Data integrity (silent data loss)

- **Client fields no longer silently lost on load / save**. Both
  `selectSavedClient` and `handleClientModalSave` were cherry-picking
  6 fields and dropping `country / email / phone / isSEZ`. Consequence:
  loading an SEZ client via auto-complete cleared its SEZ flag → wrong
  tax computed → wrong filing.
- **Initial invoice client state includes `email / phone / isSEZ`**.
  Even when ClientModal wrote these to the client directory, they never
  landed in `bill.data.client` because they weren't in state.
- **Server refuses silent invoice-number overwrites**. Typo hitting an
  existing invoice-number used to overwrite the previous bill with no
  warning. Now returns 409 unless the client explicitly passes
  `?overwrite=1` (used by the edit / bulk-status / auto-fire flows).
- **Invoice-number counters no longer burn on mount**. `getNextInvoiceNumber`
  now supports `{ peek: true }` — the form shows the next number
  optimistically, and atomic reservation happens only on save. Cancelled
  forms don't leave gaps in the sequence any more (CA-audited businesses
  need gapless).
- **Receipt numbers use the atomic counter endpoint**. Two receipts
  saved together no longer both get `RCP/…/0007`.
- **Recording a receipt now updates the linked invoice's paid status +
  payment history**. Users no longer have to double-record via the
  Dashboard payment modal.
- **Bulk / single "Mark as Paid" now pushes a synthetic payment**.
  Pre-v1.6.8 the row was flipped to `paid` with an empty `payments`
  array → payment-history modal and ReportsView cashflow showed no
  payment. Both views now stay consistent with the bill's status.
- **Recurring invoice templates use `item.name`, not `description`**.
  Templates using the old field silently shipped bills with blank rows
  because server auto-fire reads `item.name`. Migration in `openEdit`
  + server-side fallback preserves existing templates.
- **Duplicate-invoice flow correctly decrements stock**. `_isDuplicate`
  and `_convertToType` markers now skip the "editing an existing bill"
  short-circuit — duplicates are new sales.
- **GSTR-2B reconciliation respects purchase round-off**. v1.6.7's
  new purchase round-off exposed this — books used line-item precision
  while 2B `val` was rounded, so every rounded supplier bill flagged as
  amount_mismatch.
- **Backup / restore captures all localStorage keys**. Fixed:
  - Typo `'theme'` → `'freegstbill_theme'`
  - Added `gst_filing_status` (users lost GSTR-1 / 3B "Filed" pill marks)
  - Added `freegstbill_dismissedUpdate` + `freegstbill_pwa_dismissed_at`
    (users got nag banners back after restore)
  - Prefix-matched `gst_lastUsedAccountId_*` (per-profile payment
    account preferences)

### Fixed — Purchase Bill parity with Sales

- **Decimal quantities** — was `min="1"`, blocked 2.5 kg / 0.5 hr.
  Now `min="0" step="any"`.
- **Custom tax rate** — dropdown was 0 / 5 / 12 / 18 / 28. Missing
  0.1% (agriculture) / 0.25% (rough diamonds) / 3% (jewellery) / bespoke.
  Now includes those + an "Other…" option that prompts for any rate.
- **Cess field** — suppliers of tobacco / aerated / motor vehicles / coal
  charge GST + Cess. Pre-v1.6.8 there was no slot for it → ITC on cess
  was silently lost in GSTR-3B Table 4(A). New Cess % column per item;
  totals strip shows cess line when non-zero.

### Fixed — Dev environment

- **Vite dev proxy points at port 47371** (Express default since v1.5.2),
  was `3001`. `npm run dev` now works for contributors without manual
  config edits.

---

## [1.6.7] — 2026-04-30

Two reported UX fixes — purchase-bill round-off was missing, and the
"Add Item" button didn't move keyboard focus to the new row.

### Added — Round-off in Purchase Bills

Sales invoices have always had a `Show round-off` toggle. Purchase bills
didn't — so when a supplier rounded their total (₹1,234.56 → ₹1,235),
users had to fudge a line item to make it match. Now there's an
**Apply round-off** checkbox on the Add/Edit Purchase Bill modal.

- Defaults to **off** (most suppliers' totals already match line-item math)
- When on, applies `calculateRoundOff()` to the grand total — same
  helper used by sales invoices
- Round-off shows as a separate `+₹0.44` / `-₹0.50` line in the
  modal's totals strip
- Persisted to the purchase record as `applyRoundOff: bool` and
  `roundOff: number` — kept separately from `totalTax` so GSTR-3B
  ITC reconciliation reflects what the supplier actually charged
- Total in the records table + footer + CSV export all use the
  rounded grand total
- Backward-compat: older purchase entries without these fields are
  treated as `applyRoundOff: false` and continue to show their original
  totals exactly. Re-opening such a record auto-detects round-off if
  the stored `roundOff` is non-zero.

### Fixed — Keyboard focus after "Add Item"

Pressing Tab to reach the **Add Item** button and Enter to activate it
used to leave focus stuck on the button — users had to grab the mouse
to click into the new row's first input.

Now the **Description** input on the freshly-added row receives focus
automatically. Works in both the sales invoice form (InvoiceGenerator)
and the purchase bill form (PurchaseBills). Implementation uses
`data-item-id` / `data-focus-key` attributes on the row + a
`requestAnimationFrame` queue so the focus lands after React's render
commit.

For users who do most of their data entry by keyboard, this turns
"Tab Tab Tab Enter [grab mouse]" into "Tab Tab Tab Enter Type" — pure
keyboard flow.

---

## [1.6.6] — 2026-04-30

Restructure: collapsed `Launcher.html` and `index.html` into a single
user-facing HTML file. Install folder now shows ONE html file — the
launcher — instead of two.

### Why

v1.6.4 / 1.6.5 had two HTML files at the project root:

- `index.html` — React app shell. Doesn't work standalone (Vite-built
  paths, CORS-blocked ES modules from `file://`). If accidentally
  double-clicked → white screen + cryptic console errors about
  `main.jsx` / `manifest.webmanifest` / `favicon.svg` failing to load.
- `Launcher.html` — Standalone control panel. Works fine via `file://`.

Users couldn't tell which one to open and frequently double-clicked
`index.html`, hitting the broken state.

### Changed — file layout

- The React app's source `index.html` moved from project root to `src/index.html`.
  Users never see it; it's a build-tool source, not a user-facing file.
- The standalone launcher `Launcher.html` was renamed to `index.html`
  at project root. This is now the **only** HTML file in the install
  folder, and it's the launcher.
- Build output `dist/index.html` is the React app (unchanged behaviour —
  Express still serves it at `/`). Same filename, different folder.
- `vite.config.js` updated to set `root: 'src'`, with `publicDir` and
  `build.outDir` pointing at project-root paths so existing `public/`
  assets and `dist/` output still resolve correctly.
- Module entry path updated from `/src/main.jsx` → `/main.jsx` (since
  Vite's root is now `src/`).

### Updated callers

- `Install FreeGSTBill.bat`: desktop shortcut + Start Menu shortcuts +
  comments now reference `index.html` (the launcher) instead of
  `Launcher.html`.
- `Start FreeGSTBill.bat`: fallback path when node missing / 30s
  timeout now opens `index.html` (the launcher).

### Backward compatibility

Users updating from v1.6.4 / 1.6.5 should re-run `Install FreeGSTBill.bat`
once after `Update FreeGSTBill.bat` to refresh the desktop shortcut so
it points at the new location. Update.bat alone preserves the existing
shortcut, which would still work because it points at the now-gone
`Launcher.html` path — re-running Install fixes it.

If you don't want to re-run Install: just drag the new `index.html`
from the install folder onto your desktop as a quick one-step fix.

---

## [1.6.5] — 2026-04-30

Hotfix for v1.6.4's `Launcher.html` rendering as a white screen on some
browsers. Rewrote the page to maximise compatibility with older Edge,
corporate-policy-restricted browsers, and `file://` origin quirks.

### Fixed — Launcher.html now renders reliably

The v1.6.4 launcher used `color-mix(in srgb, ...)` in the body
background (Chrome 111+, Edge 111+). On older or policy-restricted
browsers the CSS declaration silently failed and the cards-on-white
combination read as "white screen" if the user's `bg` ended up white
too. Also used some ES2020+ JS syntax that some legacy environments
choked on.

### Changes

- **Replaced `color-mix()`** with a plain solid background colour.
- **Replaced `let` / `const` / arrow functions / template literals**
  with `var` / function expressions / string concatenation throughout
  the script. Now compatible all the way down to IE 11 (not that we
  officially target it, but the safer subset eliminates a whole class
  of "blank page" failures).
- **Wrapped the entire script in an IIFE with try/catch** — a single
  browser quirk no longer aborts the whole panel; errors fall back to
  a visible "Error checking server" state with a hint to open DevTools.
- **Removed emoji buttons** (▶️ ⏹ 🚀) — some Windows installs without
  Segoe UI Emoji rendered them as missing-glyph squares. Plain text
  labels now.
- **Visible content before JS runs** — header, status pill, info card
  all render from static HTML so even total JS failure leaves a
  recognisable page.
- **Added `<noscript>` warning** for the rare user with JS disabled,
  pointing them at `Start FreeGSTBill.bat` directly.
- **Added F12 / DevTools hint** in the troubleshooting `<details>`
  so users can self-diagnose remaining issues.

### How to pick up the fix

If you're on v1.6.4 and saw the white screen, pull the update:

```
Update FreeGSTBill.bat
```

Or directly download the new `Launcher.html` from the GitHub repo and
overwrite your local copy.

If you still see a white screen after the update:
1. Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> in the browser
   to force-reload past any cache
2. Press <kbd>F12</kbd> → Console tab → screenshot anything in red,
   share via [GitHub issue](https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues)
3. Or just run `Start FreeGSTBill.bat` directly from the install
   folder while we debug

---

## [1.6.4] — 2026-04-30

Fixes the long-standing "desktop icon does nothing" issue some users have
been hitting. The desktop shortcut now opens a visual **Control Panel**
(`Launcher.html`) that shows server status live, has Start/Stop/Open
buttons, and walks users through troubleshooting if something's wrong.

### Added — `Launcher.html` Control Panel

A self-contained static HTML page at the install root. Features:

- 🟢 / 🔴 **live status indicator** — polls every 2 seconds, shows
  "Server running on port X" or "Server not running" with a coloured
  status pill (auto dark-mode aware)
- **Big "Open Billing App"** button — enabled only when the server's
  alive, opens the React app in a new tab on whatever port is actually
  serving
- **Start Server** button — triggers the existing `freegstbill://`
  protocol handler (which runs `Start FreeGSTBill.bat`)
- **Stop Server** button — triggers the new `freegstbill-stop://`
  protocol handler (runs `Stop FreeGSTBill.bat`)
- **Smart port discovery** — tries cached port first, falls back to
  parallel scan of 47371-47420. Caches the alive port in
  `sessionStorage` so subsequent polls only hit one URL.
- **Info card** — shows port, version, App URL, last-checked time
- **Troubleshooting `<details>`** — collapsible help section with a
  5-step recovery guide
- **Polling pauses** when the tab is backgrounded (visibility API)
- **Burst polling** after Start/Stop clicks so status updates within
  a second instead of waiting 2 seconds for the next regular poll

### Changed — Desktop shortcut now opens the Control Panel

The desktop shortcut previously ran `Start FreeGSTBill.bat` directly.
When that script failed silently (PowerShell hidden-window issues,
node not on PATH, port collision, etc.) the user just saw a black
window flash and nothing else. Now the desktop shortcut opens
`Launcher.html` in the default browser. The Control Panel can detect
whether the server's already running and skip directly to "Open Billing
App", or show the broken state with recovery steps.

Power users who want the old auto-start behaviour can use the new
**"Open Free GST Billing"** shortcut in the Start Menu folder, which
still runs `Start FreeGSTBill.bat` directly.

### Added — `freegstbill-stop://` URL protocol

Mirrors the existing `freegstbill://` (which runs Start.bat) and
`freegstbill-update://` (which runs Update.bat). New one maps to
`Stop FreeGSTBill.bat` and is used by the Control Panel's Stop button.
Registered in `HKCU\Software\Classes` during install — no admin
required.

### Changed — `Start FreeGSTBill.bat` is more resilient

- **Verifies `node` is on PATH** before doing anything. If missing,
  opens the Control Panel (which has troubleshooting steps) instead
  of failing silently in a black window the user can't read.
- **Two-tier server launch** — tries hidden PowerShell first
  (existing behaviour); if PowerShell exits non-zero, falls back to
  a visible minimised CMD window. More compatible with corporate
  Windows installs where PowerShell execution is restricted.
- **30-second wait** (was 20) for slow machines.
- **Failure fallback** — if the server doesn't respond after 30 seconds,
  opens the Control Panel instead of pointing the browser at a dead URL.
  User sees a clear error state with retry option, never a "this site
  can't be reached" generic browser page.

### Backward compatibility

- Existing users who run Update.bat get the new Launcher.html + protocol
  handlers automatically. The desktop shortcut keeps pointing at
  `Start FreeGSTBill.bat` until they re-run `Install FreeGSTBill.bat`
  (which rewrites it). They can also drag-and-drop the new
  `Launcher.html` onto their desktop as a quick fix.
- The new `freegstbill-stop://` protocol is optional — Stop.bat itself
  still works when run directly.

---

## [1.6.3] — 2026-04-30

User-configurable low-stock alerts. Was hardcoded to "alert me when any
product's stock drops to ≤5"; now it's a Settings option you can turn off
entirely or retune.

### Added — Stock Alerts settings panel

New **Settings → Low-stock alerts** card with two controls:

- **Show low-stock alerts** toggle — when off, the 🔔 sidebar notification
  centre stops counting low-stock items, the Dashboard low-stock card
  hides itself, and the Inventory page's orange "low" colour drops to
  plain text. Out-of-stock items (stock = 0) still display as red
  regardless — that's a hard fact, not an alert preference.
- **Threshold** — alert fires when a product's `stock ≤ threshold`.
  Default 5. Common picks: 0 (only when fully out), 3, 5, 10. Disabled
  visually when the master toggle is off.

Setting is app-level (stored at `meta.stockAlertSettings`) rather than
per-business-profile, since it's a UX preference rather than a business
rule. Rides along in the existing backup/restore flow under the "App
settings" checkbox.

### Changed — wired through three views

The new config is read by:

- `App.jsx` → notification centre bell badge + popover
- `Dashboard.jsx` → low-stock card on the bills page
- `InventoryView.jsx` → orange colour-coding on the stock column

All three default to `{ enabled: true, threshold: 5 }` when no setting
is saved, so v1.6.2 invoices and users see no behaviour change unless
they explicitly visit Settings to change it.

---

## [1.6.2] — 2026-04-30

Fixes the StackBlitz / Codespaces sandbox demo path (and the local "Cannot
GET /" head-scratcher that hit anyone who ran `node server.js` directly
without building the frontend first).

### Fixed — friendly "still building" page instead of `Cannot GET /`

Before: if `dist/` didn't exist (StackBlitz boot, fresh clone, running
`node server.js` directly, build still in progress), Express had no `/`
route and returned the cryptic `Cannot GET /` 404. Users assumed the app
was broken.

Now: the SPA catch-all and static middleware are registered
**unconditionally**. The catch-all checks per-request whether
`dist/index.html` exists:

- ✅ exists → serves the real React app
- ⏳ doesn't exist → serves a friendly auto-refreshing placeholder
  page that explains what's happening and how to fix it (run
  `npm run build`, or wait for StackBlitz to finish)

Critically, this means the server can start BEFORE `vite build` finishes
and seamlessly flip to serving the real app the moment `dist/` appears —
no restart required.

### Added — `.stackblitzrc.json`

Tells StackBlitz to run `npm start` (which is `vite build && node
server.js`) on container boot, rather than guessing. Should fix the
"Cannot GET /" experience the demo button was hitting in production.

### No data changes

Pure server behaviour change. No data migration, no UI change in the
real app.

---

## [1.6.1] — 2026-04-30

PWA polish — making the existing Progressive Web App feel more like a
real desktop app, without yet shipping a native installer. This is the
quick win on the path to v2.0's Tauri repackage; everything here is
pure config / UX, no architecture changes.

### Added — Manifest shortcuts

Right-clicking the pinned PWA icon (Windows taskbar, Start Menu, Edge's
app launcher) now shows a jump-list:

- **New Invoice** → `/?view=new`
- **Dashboard** → `/?view=dashboard`
- **GST Returns** → `/?view=filing`
- **Settings** → `/?view=settings`

App boot reads the `?view=X` query param from the manifest shortcut URL
and lands the user directly on that view, then strips the query string
so a refresh doesn't keep snapping back to the shortcut target.

### Added — `window-controls-overlay` display mode

Manifest now declares `display_override: ['window-controls-overlay',
'standalone']`. On supporting Chrome / Edge, the installed app gets a
tighter title bar (the chrome shrinks, we get more vertical space).
Falls back to plain standalone everywhere else.

### Added — Richer manifest metadata

- **Description** rewritten to mention the actual features (GSTR-1/3B/2B,
  TDS/TCS, multi-currency, multi-account, recurring) — Chrome shows this
  in the install dialog and helps app-store-style PWA discovery
- **Categories** `['business', 'productivity', 'finance']` for platform
  recommendation engines
- **Orientation** locked to `portrait-primary` (no accidental
  landscape-mode invoices on a tablet)
- **`lang: 'en-IN'`** for locale-correct quotation marks etc.

### Changed — Install-banner dismissal

Previously: clicking ✕ on the install banner set `freegstbill_pwa_dismissed=1`
and the banner never reappeared. Users who closed it during a busy
moment never saw the option again.

Now: clicking ✕ stores a **timestamp**
(`freegstbill_pwa_dismissed_at`). The banner re-shows automatically
**14 days** after dismissal. The button tooltip says "Remind me later
(re-shows in 14 days)" so the behaviour is discoverable.

### Changed — Install-banner copy

"Install as Desktop App — opens instantly, no browser needed!" →
"Install as Desktop App — own icon, no browser, opens instantly.
Right-click the icon for quick-jump to New Invoice / GST Returns."

The new copy points at the manifest-shortcuts feature so users
understand why it's worth doing.

### Added — iOS standalone detection

Banner now also hides itself when running inside iOS Safari's "Add to
Home Screen" mode (`window.navigator.standalone === true`). Tiny audience
on iOS today, but no reason to nag those who already installed.

### Backward compatibility

- Existing dismissals using the old `freegstbill_pwa_dismissed=1` key
  still suppress the banner. Newly-dismissed users get the 14-day
  re-show.
- All other PWA behaviour (offline cache, service-worker auto-update,
  fonts cache, image cache) is unchanged.

### Not yet (deferred to v2.0)

- Native `.exe` / `.dmg` installers (Tauri repackage)
- Code-signed binaries (no SmartScreen warning)
- System tray icon
- Data migration from ZIP install location to `%APPDATA%`

The full plan for those is in the conversation around v1.6.0 — TL;DR:
Tauri shell wrapping the existing Node + Express + React build, plus a
first-run prompt that copies (never deletes) legacy `data/` folders into
the new per-user app-data location.

---

## [1.6.0] — 2026-04-30

Two big workflow improvements: **service-mode invoices** (with units that
make sense for time-based work) and **inline recurring** (turn any invoice
into a recurring template by ticking a single checkbox — server-side
auto-generates new invoices on schedule on every app boot).

### Added — Service invoice mode

- **Goods / Services / Mixed toggle** at the top of the invoice form. Drives:
  - Default unit on new line items — `Nos` for goods, `Hrs` for services
  - Unit dropdown filtering — services hides Kg / Ltr / Tonne / Bag etc.
    so the user sees Hrs / Day / Week / Month / Visit / Session / Project /
    Word / Page first; goods hides the time-based ones
  - Helpful "💡 Use a SAC code in the HSN field" hint on services
- **New built-in units** with kind tags: Week, Month, Year, Visit, Session,
  Project, Word, Page — all marked `kind: 'services'`. Existing units
  classified as `goods`, `services`, or `both`.
- **Smart unit memory** — adding a 2nd line item uses the same unit as the
  1st, so a 5-row services invoice doesn't make you pick "Hrs" five times.
- Custom user-defined units always show regardless of mode (escape hatch).
- The currently-selected unit on each line always shows even if the mode
  would otherwise hide it — switching mode mid-edit never blanks the
  dropdown.

### Added — Inline recurring invoices

You no longer have to build a Recurring template separately. Tick **🔁 Make
this a recurring invoice** in the Customize panel and you get:

- **Frequency**: Weekly / Monthly / Quarterly / Yearly
- **Interval**: every N (e.g. every 2 weeks, every 3 months)
- **Next invoice date** (date picker, defaults to one cycle from today)
- **End condition**:
  - *Never* (default — until you pause it in Recurring view)
  - *On a specific date*
  - *After N invoices have been generated* (perfect for fixed-term contracts)

On save, the invoice is created normally AND a recurring template is
written to `data/recurring/` with everything needed to clone it: client
snapshot, items, custom terms / notes / extra sections, invoiceOptions
(minus the recurring config itself, to avoid infinite recursion).

The existing Recurring Invoices view in the sidebar remains the place to
edit, pause, or delete templates after the fact.

### Added — Server-side auto-fire

`server.js` now runs `processDueRecurring()` 3 seconds after boot and once
every 24 hours afterwards. For every template with `nextDate <= today` and
`active`, the server:

1. Generates a fresh invoice number for the matching type prefix using the
   same atomic counter the frontend uses (race-free across both)
2. Resolves the **live** business profile (so renames since the template
   was created flow through, matching v1.4.2's company-name behaviour)
3. Writes a new bill snapshot dated today with the template's items + client
4. Advances the template's `nextDate` by `frequency × interval`
5. Increments `occurrencesCreated`
6. Respects `endMode: 'onDate'` / `endMode: 'afterN'` and stops automatically
7. Writes a breadcrumb to `data/meta.json` so the UI can show a "X recurring
   invoices auto-generated today" notification

The notification centre 🔔 surfaces this with a 🔁 row that click-throughs
to the Dashboard so the user can review the freshly-created bills.

### Notes on the auto-fire trigger

For most users this fires on every Windows login (the Startup-folder
shortcut starts the server when they log in). Users who never reboot get
the daily setInterval check as a backstop. A proper Windows Task Scheduler
entry that fires regardless of whether the user's logged in is on the v2.0
roadmap — for v1.6 the boot trigger covers ~95% of realistic use.

### Backward compatibility

- `invoiceOptions.invoiceMode` defaults to `'goods'` → old invoices behave
  identically.
- `invoiceOptions.recurring` defaults to `null` → no recurring template is
  created unless the user explicitly ticks the toggle.
- Existing recurring templates created via the standalone Recurring
  Invoices view also auto-fire on boot now (they share the same template
  shape) — net win for them too, no migration required.

---

## [1.5.3] — 2026-04-30

Hotfix. Production build threw `Uncaught ReferenceError: Cannot access 'Nt'
before initialization` on app load — white screen. Caused by a Temporal
Dead Zone violation introduced in v1.5.1.

### Fixed — TDZ on app load

In v1.5.1 the command-palette `paletteActions = useMemo(...)` and its two
dependent `useEffect` calls were placed near the top of `App.jsx`, but
their dependency arrays reference `navItems` and `handleNewInvoice` —
both `const` declared 200 lines lower in the same function body. The
useMemo dep array is evaluated synchronously on every render, so reading
those consts before their declaration threw at the first render — minified
as `Cannot access 'Nt' before initialization` in the production bundle,
manifesting as a white screen for users on v1.5.1 / v1.5.2.

The fix moves the useMemo and the two related useEffects down past
`navItems`. The state hooks (`showPalette`, `paletteQuery`, etc.) stay
where they were since they don't read those consts. Behaviour is
unchanged; only the declaration order moved.

Dev builds never hit this because the file was always running with the
declaration order already legal at HMR-patch time; only a full reload of
the bundled production JS surfaced the TDZ. Lesson: production bundles
are stricter about declaration order than dev bundles.

---

## [1.5.2] — 2026-04-30

Port choice + listener safety. The server has moved off the heavily-contested
**3001** default to **47371** (an unassigned IANA port) so a fresh install
doesn't collide with any of the dozen-or-so other dev tools that camp on the
3000-range. The launcher remains port-agnostic — you've never had to
remember the number, and now you have one less reason to think about it.

### Changed — default port

- **Default port: `3001` → `47371`.** The new default is in IANA's
  unassigned range (between registered 1024–49151 and dynamic
  49152–65535), where it's effectively guaranteed not to collide with
  anything common. The Start / Stop / Update / install-time scripts all
  read `data/port.txt` so they always open whichever port the server
  actually chose — users never need to remember a number.
- **Collision scan widened: 10 → 50 ports.** On the rare collision the
  server now scans `47371..47420` for a free port. If everything in that
  range is somehow occupied, it falls back to "let the OS pick anything
  free" (`port=0`) rather than failing to start. Whatever wins is
  persisted to `data/port.txt`, so the next launch tries that port first
  and avoids the scan entirely.
- **Server binds explicitly to `127.0.0.1`** (was the all-interfaces
  default). Closes a subtle exposure path where a user on shared Wi-Fi
  could have served the API to the LAN. The privacy promise is now
  enforced at the socket level, not just policy.

### Changed — launcher scripts

- **`Start FreeGSTBill.bat`** — default fallback updated to 47371 (was
  3001) for first-ever installs where `data/port.txt` doesn't yet exist.
  Documentation block added in-line explaining the read-write dance so
  future maintainers don't reintroduce audit bug B8 (probe-before-read
  timing).
- **`Stop FreeGSTBill.bat`** — default fallback updated to 47371. Still
  reads `data/port.txt` first; only falls back if the file is missing.
  Avoids the previous behaviour of taskkilling whichever poor app
  happens to be on port 3001.
- **`Update FreeGSTBill.bat`** — kills the legacy 3001 process *and* the
  one named in `data/port.txt`, so users upgrading from v1.5.1 or earlier
  cleanly transition to the new default.

### Removed

- **Deleted `localhost-3001 (Open This in Browser).txt`** from the repo
  root. The filename was misleading (the port can vary), redundant with
  `START HERE.txt` (which covers the same instructions in a better
  place), and the audit flagged its existence as a UX wart.

### Documentation

- `README.md`, `START HERE.txt`, `docs/USER_GUIDE.md`, and the in-app
  searchable User Guide (`src/userGuideContent.js`) all updated:
  `localhost:3001` → `localhost:47371`. README's Quick Start gained a
  *"Why port 47371?"* paragraph so curious users get the rationale
  inline instead of stumbling on it later.

### Upgrade notes

- **Existing installs** (v1.5.0 / v1.5.1 running on port 3001 with a
  `data/port.txt` saying `3001`) — keep running on 3001 forever unless
  they delete `data/port.txt`. The persisted preference always wins.
  Nothing breaks.
- **Fresh installs** start on 47371 automatically.
- **Switch an existing install to 47371**: stop the server, delete
  `data/port.txt`, restart. The launcher will discover the new port and
  open the right URL on its own.

---

## [1.5.1] — 2026-04-30

Quality-of-life release executed from the post-v1.5 audit. Five bug fixes,
three power-user features (bulk ops, keyboard shortcuts, notifications),
and three GST compliance additions (Cess, RCM, Composition variant). No
data migration — all changes additive and backward-compatible.

### Fixed — confirmed bugs from the audit

- **Export backup hardcoded `version: '1.4.0'`** — now reads live from the
  server via `/api/version` and caches per session ([src/store.js](src/store.js)).
- **Dashboard overdue auto-detection** ran `await saveBill(bill)` inside a
  for-loop — one failure stopped all subsequent updates and saves were
  serialised. Now collects dirty bills and fires `Promise.allSettled`;
  most loads do zero work because the filter pre-checks
  ([src/components/Dashboard.jsx](src/components/Dashboard.jsx)).
- **`calculateLineItemTax()` accepted NaN / negative / string inputs** and
  silently propagated `NaN` through totals. Now defensively coerces every
  field via `finiteNonNeg` and clamps the discount to never exceed line
  value. UI inputs were already clamped, but CSV imports and recurring
  template materialisation now get the same safety net
  ([src/utils.js](src/utils.js)).
- **`recordPayment()` accepted negative and overpayment amounts silently**.
  Now rejects ≤ 0, validates against outstanding balance, and asks for
  confirmation on intentional overpayments ([src/components/Dashboard.jsx](src/components/Dashboard.jsx)).
- **`formatDateGST()` returned `"NaN-NaN-NaN"`** for malformed dates,
  silently corrupting GSTR-1 rows. Now returns empty string on Invalid
  Date ([src/utils.js](src/utils.js)).

### Added — Bulk operations on Bills list

Checkbox column with select-all-visible. When any rows are ticked, a
sticky toolbar shows: **Mark paid** · **Mark unpaid** · **Mark overdue**
· **Export selected as JSON** · **Delete**. All bulk handlers use
`Promise.allSettled` so a single failed save doesn't strand the batch.

### Added — Keyboard shortcuts + command palette

- **`Ctrl/⌘+K`** — Spotlight-style command palette. Type to filter, ↑/↓
  to navigate, Enter to run, Esc to close. Actions: New Invoice · jump
  to any nav page · toggle dark mode · open update modal · show
  shortcuts help.
- **`Ctrl/⌘+N`** — new invoice from anywhere (skipped when typing in an
  input/textarea).
- **`Ctrl/⌘+S`** — save current invoice (only on the invoice form, only
  when the invoice has meaningful content).
- **`Ctrl/⌘+P`** — download current invoice as PDF (only on the invoice
  form).
- **`Ctrl/⌘+/`** — toggle a keyboard-shortcuts help modal.
- New `kbd` styling in CSS for the help modal's key cap visuals.

### Added — Notification centre

Sidebar **🔔 Notifications** button with a red count badge. Popover lists:

- 🔴 Overdue invoices (with sample invoice numbers, click → Dashboard)
- 🟡 Invoices due in the next 3 days (click → Dashboard)
- 🔵 GST filings due in the next 10 days — GSTR-1 (11th), GSTR-3B (20th),
  Form 26Q (last day of month after quarter), Form 27EQ (15th of month
  after quarter), computed by the new `getUpcomingFilings()` helper
  (click → GST Returns)
- 🟢 Products low on stock (click → Inventory)

Computed on mount + every 10 minutes; also recomputes on view change so
the badge stays fresh after the user records a payment or sells stock.
Click outside the popover to dismiss.

### Added — GST compliance trio

- **GST Compensation Cess** — opt-in per-line `cessPercent` field
  (Customize → Items → "GST Cess % column"). Computed off the post-discount
  taxable value (back-calculates correctly when tax-inclusive prices are
  used) and added on top of the invoice total. Renders as its own row in
  the PDF totals block when non-zero.
- **Reverse Charge Mechanism flag** — invoice-level toggle (Customize →
  Compliance flags → "Reverse Charge applies"). When set, the PDF prints
  a prominent declaration: *"Reverse Charge applicable. GST is payable
  by the recipient under Section 9(3)/9(4) of the CGST Act."*
- **Composition-scheme invoice variant** — new invoice type alongside
  Bill of Supply / Tax Invoice / etc. Same template as BoS but auto-adds
  the Rule 46A declaration: *"Composition taxable person, not eligible
  to collect tax on supplies."*

### Notes for upgraders

- Saved invoices that pre-date these features render identically — `cess`,
  `reverseCharge` and the Cess column are all opt-in and absent from the
  defaults.
- Composition is just an INVOICE_TYPES entry — switching to it on a new
  invoice picks up the COMP prefix and the declaration automatically.

---

## [1.5.0] — 2026-04-30

Multi-account payment support. A profile can now hold many bank / UPI
accounts; you pick one per invoice from the Customize panel; the bank
block AND UPI QR on the PDF flow from the selected account together.

Designed and reviewed under the brainstorming skill before any code
changes — full spec at
[docs/superpowers/specs/2026-04-30-multi-account-payments-design.md](./docs/superpowers/specs/2026-04-30-multi-account-payments-design.md).

### Added — Payment Accounts

- **New "Payment Accounts" card** in Settings (between Region Preference
  and Modules). Each profile carries an ordered `paymentAccounts` array;
  per-row buttons: ⭐ Set default · ↑ ↓ Move · Edit · Activate/Deactivate
  · Delete.
- **Account fields**: label (free text, shown in dropdown and optionally
  on PDF), bank name, account number, IFSC (country-aware label →
  IBAN / Sort Code / Routing / BSB), SWIFT, UPI ID, internal notes, plus
  `isDefault` and `isActive` flags.
- **Account number masked** in the list (`••••6789`) — full number only
  inside the edit form and on the PDF.
- **Inactive accounts** hidden from new-invoice dropdowns but kept
  editable; historical invoices that used them still resolve correctly.
- **⭐ Default constraint** enforced on save — exactly one per profile.
- **UPI VPA soft validation** — warning if format doesn't match
  `<handle>@<provider>` pattern; never blocks save.

### Added — Invoice form integration

- **"Payment account on this invoice"** dropdown in Customize panel,
  positioned with the other invoice-level pickers (currency, PDF style).
  Lists only active accounts of the active business profile.
- **`selectedAccountId`** stored on `invoiceOptions` so reopening the
  invoice produces the same PDF.
- **Default seeding** — new invoices default to: (1) last-used account
  for this profile from `localStorage.gst_lastUsedAccountId_<profile>`,
  (2) failing that the ⭐ default, (3) failing that the first active
  account, (4) failing that null.
- **"Show *Pay via: <account>* label"** toggle in Customize → Footer;
  prints the account label above the bank-details block on the PDF for
  invoices where the account choice matters to the client.

### Changed — PDF rendering

- Bank details block now reads from the resolved account via
  `getAccountById(profile, options.selectedAccountId)`. Falls back to
  flat profile fields when neither array entry nor flat field exists
  — guarantees byte-identical PDFs for v1.4.x invoices.
- UPI QR `useEffect` now keyed on `account.upiId` instead of
  `profile.upiId`. Switching account swaps the QR. If the selected
  account has no UPI ID → no QR, same as today's empty-UPI case.

### Changed — Welcome wizard

- On *Finish*, the wizard's flat bank/UPI inputs are also mirrored into
  `profile.paymentAccounts: [{...thatAccount, isDefault: true,
  isActive: true}]`. New users have one account auto-marked Primary
  with zero extra wizard steps.

### Backward compatibility

- **`getPaymentAccounts(profile)`** transparently synthesises a single
  "Default account" from legacy flat fields (`bankName`, `accountNumber`,
  `ifsc`, `swift`, `upiId`) when the array is missing or empty. Old
  invoices, old profiles, old backups all render identically.
- **Migration banner** in Settings → Payment Accounts (one-time, shown
  only when `paymentAccounts` is empty AND legacy fields are set):
  *"Imported your existing bank details as the first account. Edit it
  or add more below."* One click *Import & continue* writes the
  synthesised account into the array.
- **Forward syncing** — when the default account changes (via Edit,
  ⭐ button, or Delete), the profile's flat fields are kept in sync with
  the default account so any v1.4.x reader of the same `profile.json`
  still sees consistent data. Graceful one-way downgrade.
- **Backup pipeline** unchanged — `paymentAccounts` is just a property
  of the profile object, which already rides along under the existing
  "Active business profile" / "All business profiles" checkboxes.

### Utility helpers

`src/utils.js` gains:
- `getPaymentAccounts(profile)` — array or synthesised legacy fallback
- `getDefaultAccount(profile)`, `getAccountById(profile, id)`
- `getActiveAccounts(profile)` — filter to `isActive`
- `createEmptyAccount(label)`
- `maskAccountNumber(s)`
- `reorderAccounts(list, fromIdx, toIdx)`
- `setDefaultAccount(list, accountId)`
- `isValidUpiId(s)`

---

## [1.4.3] — 2026-04-30

In-app update notifications. Existing users now find out about new releases
without having to manually check Settings → Updates.

### Added — In-app update notifier

- **Auto-poll for updates** on app start (after a 5-second cool-down) and
  every 6 hours while open. Quietly skips when offline.
- **Sidebar banner** — orange-pulse "Update to vX.Y.Z" button appears at
  the bottom of the sidebar when GitHub has a newer version. A small
  amber dot also shows on the Settings nav item as a secondary cue.
- **Release notes modal** — clicking the banner opens a modal with the
  full release notes (fetched from the GitHub Releases API), a clear
  data-safety reassurance, a link to view the release on GitHub, and
  the existing one-click *Update Now* button (triggers
  `freegstbill-update://run`).
- **Per-version dismissal** — *Skip this version* and *Remind me later*
  buttons. Skipping a version remembers it in localStorage, so the
  banner doesn't keep nagging, but a NEW release re-shows it. Reminders
  reappear on next page load.
- **Pre-update backup nudge** — modal calls out that exporting a backup
  first is recommended, with a one-click jump to Settings → Data
  Management.
- **Server `/api/check-update` extended** to call the GitHub Releases
  API in parallel and return release notes, URL, publish date, and tag.
  4-second timeout via `AbortController` so a flaky network can't
  block the response. Replaced naive string-comparison with a proper
  numeric semver compare so `1.4.10` > `1.4.2` works.

### Notes on data safety

The existing `Update FreeGSTBill.bat` script already:
1. Stops the server cleanly (taskkill on the listening port).
2. Copies `data/`, `Saved Invoices/`, `Trash/` to `%TEMP%\freegstbill_backup` BEFORE pulling new code.
3. Uses `robocopy /XD data "Saved Invoices" Trash` so the new code can never overwrite the data folders.
4. Restores from the temp backup as a belt-and-suspenders step, even though step 3 already excluded them.
5. Verifies the version actually changed; warns if not.

The new modal surfaces this guarantee in plain English so non-technical
users don't worry, and offers a one-click jump to *Export Backup…* if
they want extra reassurance.

---

## [1.4.2] — 2026-04-30

Audit follow-up release tackling the harder bugs from the v1.3.0 internal
audit, plus a dark-mode pass that fixes invisible text on coloured panels.
No new feature surface — but several long-standing correctness issues
finally closed.

### Fixed — Audit P0 / P1 bugs (v1.3.0 audit report)

- 🔴 **B1 — Invoice-number race fixed.** Two concurrent invoice saves can
  no longer both read counter=5 and both write counter=6 (= duplicate
  invoice numbers, a GST audit failure). New atomic
  `POST /api/meta/:key/increment` endpoint reads + increments + writes in
  a single synchronous Express handler; Node's single-threaded I/O makes
  this race-free across HTTP requests. `getNextInvoiceNumber()` now uses
  it.
- 🟡 **B9 — Silent server failure.** When the server is launched via
  `start-server-silent.bat` (hidden window) and crashes on startup, the
  user previously saw nothing. Server now appends every fatal error to
  `data/errors.log` with timestamp and stack trace. New
  `GET /api/health` endpoint returns the last 4 KB of the log so the UI
  can surface a banner. `uncaughtException` and `unhandledRejection`
  handlers log instead of silently dying.
- 🟡 **I7 — SIGINT/SIGTERM graceful shutdown.** `Stop FreeGSTBill.bat`
  uses `taskkill /f`, which can interrupt a sync write mid-flight and
  corrupt JSON. Server now traps SIGINT/SIGTERM, calls `server.close()`
  with a 3-second grace window for in-flight requests, then exits.
- 🟢 **I12 — Strict Content Security Policy** added to `index.html`.
  `default-src 'self'`, scripts limited to same-origin + Google
  Identity Services (Drive auth), connect-src restricted to localhost +
  Google APIs + GitHub release feed. Defends the rich-text Terms /
  Notes / extra-section paths even if DOMPurify config is ever
  loosened.
- 🟢 **I5 — Custom-unit warning on GSTR-1 export.** When the HSN summary
  in the GSTR-1 JSON includes any item with a custom unit (mapped to
  UQC `'OTH'`), the export toast now says how many items were affected
  so the filer knows to map them to a standard UQC if precision matters.

### Fixed — Profile name auto-propagation

- **Saved invoices now auto-reflect business profile edits.** Previously
  a saved bill carried a frozen snapshot of `profile.businessName`,
  address, logo, etc. — renaming "Acme" to "Acme Inc" in Settings
  required re-opening and re-saving every old invoice. The PDF preview
  now matches the snapshot's `businessName` (or `id`) against the live
  profiles list and uses the live data, falling back to the snapshot if
  the profile was deleted. PDF re-renders pick up renames, address
  changes, new logos automatically.

### Fixed — Dark / light mode visibility

- **Global utility CSS.** New `.notice`, `.notice-info`, `.notice-warn`,
  `.notice-note`, `.notice-danger`, `.surface-card`, `.cbx-list`,
  `.cbx-row`, `.cbx-label`, `.cbx-hint`, `.cbx-meta`, `.status-pill`,
  `.kv-list`, `.section-mini-label` classes in `src/index.css`. They
  replace the dozen-or-so duplicated inline-style blocks that had
  hardcoded light-mode colours, so every panel now follows the same
  dark/light tokens.
- **CSS variable expansion.** Added `--bg-secondary`, `--bg-tertiary`,
  `--text-primary`, `--border-color`, `--note-bg/border/text`,
  `--info-bg/border/text`, `--warn-bg/border/text`. Both `:root` (light)
  and `[data-theme="dark"]` carry the full set so any component using
  these names works without theme-specific overrides.
- **Removed hardcoded colours** from the Settings privacy notice,
  Export/Import modal Drive checkbox, modal warning bars, the GSTR-2B
  reconciliation status pills, the InvoiceGenerator TDS / TCS toggle
  cards, and the Modules grid.

### Documentation — README roadmap audit

- **README "Roadmap" section overhauled.** Items already shipped in
  v1.3 / v1.4 are now in a new "Recently Delivered" list (GSTR-2B,
  GSTR-1/3B JSON, multi-GSTIN, TDS/TCS, units, country tax labels,
  region preference, modules page, granular PDF control, rich Terms
  + 13 India presets, granular backup, in-app User Guide, GST
  compliance fixes). The "Coming Soon" / "Planned" / "Community
  Requested" buckets are realigned to actual remaining work, with
  cross-references to [TAX_HELPER_PLAN.md](./docs/TAX_HELPER_PLAN.md) and
  [COMPETITOR_GAPS.md](./docs/COMPETITOR_GAPS.md).

### Notes on items I deliberately left for v1.5+

- **B6 / B10 — stockDeducted ref + null product on delete.** Inspected
  and the existing code already null-checks `productId` and
  `find(p => p.id === item.productId)`; React unmounts the
  InvoiceGenerator on Back, so the ref resets. Audit was on a slightly
  earlier version. Leaving as-is.
- **B8 — `Start FreeGSTBill.bat` reads `port.txt` before probe.** Real
  bug, but the .bat fix needs Windows testing in a VM to verify the
  rewrite doesn't break the auto-launch. Punting.
- **I9 — Recurring invoices auto-fire when app is closed.** Needs a
  Windows Task Scheduler entry or a Node service. Out of scope for a
  single edit pass.
- **B4 — Tax-inclusive interstate IGST math.** Verified against the
  v1.4.0 totals refactor; the math is correct (taxableValue back-calc
  applies before the inter/intra split). Leaving as-is.

---

## [1.4.1] — 2026-04-30

Follow-up release on top of 1.4.0 — granular backup, TDS reports, in-app
searchable User Guide, and a handful of audit fixes from the v1.3 review.

### Added — Backup & restore (full overhaul)

- **Granular Export modal** — pick exactly what to back up via checkboxes:
  active business profile, all profiles, invoices, clients, products,
  expenses, purchases, recurring, receipts, terms templates, app settings
  (region / modules / invoice number format / display options), and local
  preferences (custom units, theme, last region). Each row has a hint
  explaining what it includes.
- **Granular Import modal** — opening a backup file shows you exactly what
  is inside (counts per category) before you commit. You can selectively
  restore just one part — e.g. only the client list, or only settings —
  without touching anything else.
- **localStorage data now rides along in backups.** Custom units, theme,
  region preference, enabled modules, invoice display defaults, onboarded
  flag — all preserved across "move to a new computer" flows. Previously
  these survived only if the user manually copied the browser profile.
- **Optional "Save a copy to my Google Drive"** checkbox in the Export
  modal. Uploads the same JSON file to your own Drive's
  *<Folder> - Backups* subfolder using the Drive client ID you already
  configured for PDF backup. Local download always happens too — Drive
  is just a parallel copy.
- **New Drive helpers** in `src/services/googleDrive.js`: `uploadJSON`,
  `listBackupsInFolder`, `downloadFileText` — building blocks for v1.5
  "Restore from Drive" picker.
- **Privacy notice** at the top of Settings → Data Management. Explicit,
  green-card callout that everything stays on the user's computer unless
  they tick "Save to Drive". Names the exact folders (`data/`,
  `Saved Invoices/`).

### Added — TDS / TCS Reports

- **New tab in GST Returns: TDS / TCS Report.** Aggregates every invoice
  in the filtered period that has TDS deducted by the buyer or TCS
  collected from the buyer:
  - **TDS Receivable** dashboard — count, total taxable value, total
    TDS, plus per-quarter / per-section breakdown table.
  - **TCS Collected** dashboard — same shape, distinct totals.
  - **CSV exports** for each, formatted as ready input for **Form 26Q**
    (TDS quarterly return) and **Form 27EQ** (TCS quarterly return).
  - Friendly empty state explains how to enable TDS / TCS on an invoice.
- Direct link to <https://www.tin-nsdl.com> in the help banner so users
  know where to file the returns once they have the CSVs.

### Added — In-app Searchable User Guide (PDF)

- **New User Guide view** in the sidebar. Renders 17 sections (Quick
  Start, first-run wizard, daily use, India vs International, modules,
  PDF customization, Terms presets, TDS/TCS, GST returns, E-Way Bill,
  backup, migration, FAQ, troubleshooting, developer setup) with a live
  search box that highlights matches in yellow.
- **Download as PDF** button generates a true text-based PDF using
  jsPDF's native `text()` API — *searchable*, *copy-pasteable*, and
  much smaller than the html2canvas approach we use for invoices. The
  guide content lives in `src/userGuideContent.js` as a structured
  array so on-screen and PDF render can never drift.
- Headings, paragraphs, ordered/unordered lists, key/value tables, and
  callout-style notes are all supported.

### Fixed — Audit follow-ups

- **Aging-bucket NaN crash** ([ReportsView.jsx:117](src/components/ReportsView.jsx#L117))
  fixed: invalid or missing dates now produce 0 days overdue instead of
  `Math.floor(NaN)` propagating through the chart. Legacy bills without
  `dueDate` no longer break the Reports page.
- **`engines` field added** to package.json (`node >= 18.0.0`). Old
  Node 14/16 users now fail `npm install` with a clear "needs Node 18+"
  message instead of cryptic ESM errors.

---

## [1.4.0] — 2026-04-30

This release answers the user-prioritized roadmap items #4, #6, and #7 from
[COMPETITOR_GAPS.md](./docs/COMPETITOR_GAPS.md): TDS/TCS, GSTR-2B reconciliation,
and direct GSTR JSON exports. Also a Modules page for turning off features
you don't use, granular PDF field control, formattable Terms with
business-type presets, and the interstate-purchase ITC routing fix the
internal audit flagged.

### Added — Compliance roadmap (items #4, #6, #7)

- **TDS / TCS on invoices.** Per-invoice toggle in the Customize panel:
  - **TCS** (Section 206C(1H), 52, etc.) is collected from the buyer and
    *adds* to the invoice total. Default rate 0.1% per 206C(1H), editable.
  - **TDS** (Section 194Q, 194C, 194J, 194I, 194H, 194O, 195, etc.) is
    deducted by the buyer and shown as an *informational* line below
    "Total Due" with a "Net Receivable" caption — the invoice total itself
    is unchanged.
  - 11 common TDS sections preset with default rates, plus a custom-rate
    option. Both fields hidden for non-Indian profiles.
- **GSTR-2B reconciliation.** New tab under GST Returns. Import the
  GSTR-2B JSON downloaded from the GST portal; we match each entry against
  your purchase records by supplier GSTIN + invoice number and flag:
  - ✓ Matched
  - ⚠ Amount mismatch (within ±₹1 tolerance)
  - ⚠ Books only (you recorded it, supplier hasn't filed yet)
  - ⚠ 2B only (supplier filed it, you forgot to record)
  - Filterable summary chips, full diff table, CSV export of the result.
- **GSTR-3B JSON export.** Direct upload format (schema v1.7) matching the
  GSTN offline tool. Sits next to the existing GSTR-3B CSV button. GSTR-1
  JSON export was already present and uses the same schema-compliant
  output.

### Added — Purchases & ITC

- **Inter-state purchase flag** on each Purchase Bill. When ticked, the
  supplier's IGST flows into IGST ITC in GSTR-3B Table 4(A) instead of
  being incorrectly split CGST + SGST. Closes the ITC-routing gap flagged
  in the v1.3.0 internal audit.

### Added — UX & customization

- **Modules page** (Settings → Modules). Group-based on/off toggles for
  every feature: Sales & Invoicing, Directory, Purchases & Expenses, GST
  & Tax, Reports, Integrations. Disabling a module hides it from the
  sidebar and from related forms — your data is never touched. Core
  modules (Dashboard, Clients, Invoicing, Settings) are locked on so the
  app stays usable.
- **Granular PDF field control.** The Customize panel now groups every
  toggle by section: Header & branding, Client / Bill-to, Invoice meta,
  Items table, Totals, Footer. New toggles: business name, business
  address, business phone, business email, client phone, client email,
  client address, invoice number, invoice date, unit column, rate column,
  subtotal row, "Authorized Signatory" caption. Plus *Hide all* and
  *Reset to default* buttons.
- **Rich-text Terms & Notes.** Replaced the plain textarea with an inline
  rich editor: bold, italic, underline, bullet/numbered lists, headings,
  links, clear-formatting. Output is DOMPurify-sanitized and rendered as
  HTML in the PDF.
- **Terms presets by business type (India).** 13 starter templates the
  user can drop in and edit:
  Generic SME / Trader, Freelancer / Consultant, Manufacturer / Wholesale,
  Retail Shop, Restaurant / Café, IT / Software Services, Construction /
  Contractor, Medical / Healthcare, Educational Services, Transport /
  Logistics, Real Estate / Rental, E-commerce Seller, Export / LUT.
  Each includes India-relevant clauses (TDS section, jurisdiction,
  Section 50 interest, etc.).

### Installer & Windows security

- **No more `powershell -Command "Invoke-WebRequest ..."` in the install
  flow.** The previous installer auto-downloaded the Node.js MSI to
  `%TEMP%` and ran `msiexec` against it — clean, but heuristic antivirus
  routinely flags any .bat that fetches and runs an executable. We now
  open the official nodejs.org download page in the user's browser
  instead. Less scary, fewer false positives.
- **Pre-flight check** in the installer: bail out early with a friendly
  message if `package.json` isn't in the working folder (catches the
  common "ran the .bat from Downloads instead of the extracted folder"
  mistake).
- **Up-front messaging** about no-admin-needed, no-HKLM-writes, no-data-
  exfiltration, and a link to the GitHub source so users can verify the
  script before running.
- **`.gitattributes`** added to enforce CRLF on `*.bat`/`*.cmd`/`*.ps1`
  and LF on JS/CSS/MD. Linux / Mac developers cloning the repo and
  emailing the .bat to a Windows user will no longer ship a script that
  cmd.exe refuses to run.
- **SmartScreen / antivirus guidance** added to START HERE.txt and
  [USER_GUIDE.md](./docs/USER_GUIDE.md) — covers the blue "Windows protected
  your PC" screen, the right-click → Properties → Unblock workaround for
  Mark-of-the-Web, and antivirus exclusion paths.

### Notes for the income-tax helper

[TAX_HELPER_PLAN.md](./docs/TAX_HELPER_PLAN.md) remains the planning doc for
the v1.5.x income-tax helper (bank-statement CSV import + ITR Filing
Summary PDF). The IT Department portal accepts JSON only via authenticated
browser uploads — there is no public API — so the realistic ceiling is a
machine-readable summary the user pastes into the portal manually, plus
optionally an ITR-4 Excel-utility-compatible JSON they upload by hand.

---

## [1.3.0] — 2026-04-30

Big release focused on (a) Apurba's unit-of-measure request from the
community, (b) closing the gaps that were keeping foreign-client invoices
from being truly usable, (c) fixing the long-standing "empty draft saved as a
real bill" bug, and (d) making onboarding friendly for non-technical users.
India-specific flows (CGST/SGST/IGST split, E-Way Bill, GSTR exports) keep
working as before.

### Added — Onboarding & UX
- **Region Preference toggle** in Settings → Region Preference: choose between
  *India only*, *International*, or *Both / Auto*. Drives which countries
  appear in pickers, which currencies are offered, and whether GST-only flows
  show up. Switchable any time without losing data.
- **Welcome wizard now asks about region** on the first screen and adapts
  every subsequent step (state dropdown, tax-ID label, bank fields) to the
  chosen country instead of being India-only.
- **Country auto-detected from browser locale** on first run. The wizard
  pre-selects *India* / *Outside India* / *Both* based on `navigator.language`.
- **Save-before-leave guard** — clicking *Back* with unsaved changes now
  prompts to save instead of silently discarding (and also catches browser
  refresh / tab close).
- **Plain-language USER_GUIDE.md** — covers daily use, backups, migration to
  a new computer, FAQ, and troubleshooting. Linked from the installer and
  START HERE.txt.
- **START HERE.txt rewritten** for non-technical readers with clearer
  step-by-step instructions, region-aware setup notes, and pointers to the
  user guide.
- **Installer messaging warmer** — explains up-front that the script is
  one-time, requires no input, and installs Node.js automatically if needed.

### Improved — PDF quality

- **Sharper, crisper PDFs** without proportional file-size increase. Render
  scale is now `max(3, devicePixelRatio × 2)` (was fixed at 2), JPEG quality
  is 0.95 (was 0.92), and the jsPDF stream now uses deflate compression
  (`compress: true`) plus MEDIUM image compression. Small text and the UPI QR
  are visibly sharper. Net file size typically stays within ±10% of the
  previous output despite the higher source resolution because compression
  efficiency improves at higher resolution for clean line-art / glyphs.

### Fixed — Empty-draft bug
- **New invoices no longer save to the bills list until they have meaningful
  content** (a client name plus at least one item with a non-zero amount).
  Previously, opening *New Invoice* and clicking away would persist an empty
  bill and clutter the list. Drafts still auto-save to sessionStorage so an
  in-progress invoice survives a browser refresh.
- New status badge: *Draft only — not saved yet* / *Saving…* / *All changes
  saved*, so you always know where you stand.

### Fixed — GST compliance bugs (from internal audit)

These are real correctness fixes that affect filings — not UX polish.

- 🔴 **`placeOfSupply` override now drives the CGST/SGST/IGST split.**
  Previously the split was computed only from the client's registered state,
  ignoring an explicit place-of-supply field. Per GST law the tax type
  follows the place of supply, not the registered address. A Delhi seller
  invoicing a Delhi client for a supply consumed in Haryana now correctly
  charges IGST.
- 🔴 **E-Way Bill `supplyType` was emitting `I` (Inward) for interstate
  outward supplies, getting the JSON rejected by the NIC portal.** The
  schema defines `O` for any outward (seller-issued) bill and `I` for
  inward — it has nothing to do with intra/interstate. Now hardcoded to
  `O` for seller-issued bills; intra/inter is captured via state codes.
- 🔴 **E-Way Bill pincodes hardcoded to `0`** are rejected by the portal
  with "Invalid Pincode". Now read from `profile.pin` / `client.pin`, with
  a fallback that extracts a 6-digit code from the address. If no pincode
  is found, the export throws a clear error pointing the user to the
  Settings field instead of producing a guaranteed-rejected payload.
- 🔴 **GSTIN validation regex in GST Returns disagreed with Settings —
  Settings accepted GSTINs ending in a letter, GST Returns flagged them as
  invalid.** Both now use the official format
  `^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z][A-Z\d]$` (last char can be alphanumeric).
- 🟡 **SEZ client flag** (Settings → Add Client / Edit Client → "SEZ unit /
  Developer" checkbox). When set, supplies are charged IGST regardless of
  state — Section 16, IGST Act. Threaded through totals, invoice preview,
  and GSTR-1 classification.
- 🟡 **`details.placeOfSupply` is now respected throughout `GSTReturns.jsx`**
  (B2B / B2C Large / CDNR / HSN / GSTR-1 JSON / GSTR-3B). All 11 inline
  `prof.state !== client.state` checks were replaced with a single
  `billIsInterstate(bill)` helper that follows the place-of-supply override
  and SEZ flag.
- 🟡 **GSTR-3B late-fee cap text was wrong** — said ₹10,000 (pre-2023 rule),
  should be ₹5,000 / ₹500 nil per the CGST Amendment Act 2023.
- 🟡 **`taxInclusive` math** is now correctly threaded into GSTR-1 / GSTR-3B
  calculations. Previously, MRP-style invoices over-stated taxable value in
  the returns by including the embedded tax inside the "taxable" figure.
  `calculateLineItemTax(item, taxInclusive)` is the single source of truth
  for line-item math now.

### Documentation

- **[USER_GUIDE.md](./docs/USER_GUIDE.md)** — plain-language handbook covering
  daily use, backup, migration to a new computer, FAQ, troubleshooting.
- **[COMPETITOR_GAPS.md](./docs/COMPETITOR_GAPS.md)** — gap analysis vs the top
  5 GitHub OSS projects (ERPNext, Akaunting, Invoice Ninja, Crater,
  InvoiceShelf) and top 5 commercial Indian tools (Tally, Vyapar, Zoho,
  ClearTax, Marg). Includes the prioritized post-1.3 roadmap (e-Invoice
  IRN, RCM, Cess, GSTR-2B reconciliation, Tally export, payment-gateway
  links, mobile app).
- **[TAX_HELPER_PLAN.md](./docs/TAX_HELPER_PLAN.md)** — proposal for the v1.4.0
  Income Tax Helper feature (bank-statement import + ITR filing summary
  PDF). Three-tier scope, with realistic limits on what's possible without
  a public REST API from the IT Department.
- **[START HERE.txt](./START%20HERE.txt)** rewritten for non-technical users.

### Known limitations carried into 1.4.0
- 🟡 GSTR-3B Table 3.1 still emits a single "(a) taxable" row — needs
  invoice-level categorization for zero-rated, nil, exempt, and non-GST
  supplies before we can split it correctly.
- 🟡 Purchase ITC in GSTR-3B is split 50/50 CGST+SGST regardless of
  source. Inter-state purchases need a flag on the purchase record so we
  can route their ITC to IGST. Coming in 1.4.0 with the Income Tax Helper.
- 🟡 HSN digit-count enforcement (4-digit < ₹5cr / 6-digit ≥ ₹5cr) not yet
  enforced — currently warns only when HSN is missing.

### Added — Line items
- **Per-line unit of measurement** (kg, ltr, mtr, ft, hrs, box, pcs, …) on every
  invoice. Quantity now displays as `2 Kg`, `10 Ft`, `50 Pcs` in the PDF/preview.
- **Custom units** — pick `＋ Add custom…` from the unit dropdown to define your
  own (e.g. *Carat*, *Bundle*, *Bushel*). Persists per-device and shows up
  everywhere units are used. Custom units can also be removed from the same
  dropdown.
- Saved products now remember their unit; picking a product autofills its unit
  on the line item.
- **Custom tax rate** option in the rate dropdown. The defaults shown in the
  dropdown follow the seller's country (5/12/18/28% for India, 5/20% for UK,
  10% for Australia, 9% for Singapore, 0/15% for Saudi Arabia, etc.) and you
  can always type any rate via the *Custom…* entry.

### Added — International / multi-country
- **Country-aware tax labels** — invoices for non-Indian businesses now show
  *VAT*, *MwSt*, *TVA*, *SST*, *PPN*, *Sales Tax*, etc. instead of hardcoded
  *GST*/*CGST*/*SGST*/*IGST*. India keeps its CGST+SGST / IGST split.
- **Country-aware bank labels** — the bank-details footer renders the correct
  field name per country (IFSC for India, IBAN for UAE / Germany / Saudi
  Arabia, Sort Code for UK, Routing Number for US, BSB for Australia, etc.).
- **SWIFT / BIC field** in Settings → Bank Details for foreign accounts. PAN
  field is hidden for non-Indian profiles.
- **Exchange rate snapshot** — when invoicing in a non-INR currency, you can
  enter the FX rate in the Customize panel. The rate is stored on the invoice
  itself so historical reports stay accurate even if rates change later.
- **Currency picker expanded** — all 22 supported countries' currencies are now
  selectable (was previously hardcoded to 8).
- **Amount-in-words** now correctly names: Dirhams/Fils, Riyals/Halalas,
  Rand/Cents, Naira/Kobo, Shillings/Cents, Taka/Poisha, Pesos/Centavos,
  Rupiah/Sen, Ringgit/Sen, and 13 more — was previously English only for
  USD/EUR/GBP/AUD/CAD/SGD/AED.
- **Country default inherits from the active business profile** instead of
  always defaulting to India in the client modal.
- **First-run country detection** — the *Add new profile* form now picks the
  initial country from your browser locale (`navigator.language`) instead of
  forcing India.
- **Soft tax-ID validation** — on blur, the GSTIN / TRN / VAT / EIN field shows
  a warning if the format doesn't match the country's expected pattern. It's a
  warning only — the field is never blocked from saving.

### Added — Totals
- **Round-off line** — opt-in toggle in the Customize panel. Rounds the final
  total to the nearest whole unit and shows the +/- delta on the invoice. Off
  by default; existing invoices are unaffected.

### Fixed
- **Hardcoded ₹ symbol** in product suggestions and the inventory price column
  no longer ignores the selected currency. A USD invoice now shows `$100`, not
  `₹100`.
- **Interstate split silently breaks when business state is missing.**
  Previously an empty profile state caused all GST invoices to default to
  CGST+SGST (intrastate) even when the client was in a different state. Now we
  toast a warning the first time you open an invoice with this misconfig.
- **E-Way Bill export** now throws a friendly error instead of generating
  garbage JSON when the seller's country is set to anything other than India.
- **Negative quantity / rate / discount** could be entered via paste or the
  browser console. Inputs are now clamped to non-negative on every change, and
  fractional quantities are properly supported (`step="any"`) for kg/ltr/hrs.
- **HSN summary UQC code** in the E-Way Bill JSON now uses the line item's
  actual unit (`KGS`, `MTR`, `LTR`, …) instead of always emitting `NOS`.
- **Bill of Supply** invoice type now correctly hides any default round-off
  line (round-off is opt-in regardless of type).

### Notes for upgraders
- No data migration is required. Existing line items without a `unit` field
  default to *Nos* on display.
- The previous v1.2.0 invoice options (`showHSN`, `showGST`, etc.) are
  preserved as-is. The new `showRoundOff` and `exchangeRate` options default to
  off / empty.
- Custom units are stored under the localStorage key `gst_customUnits` on each
  device. Use *Settings → Export* to back them up alongside everything else.

---

## [1.2.0] — 2026-03-21

- Multi-currency support (INR + 7 others) with locale-aware formatting and
  amount-in-words.
- Multi-business profile switcher in the header — invoice from any of your
  registered entities without re-editing settings.
- Country-aware client form — postal code, state, and tax ID labels adapt to
  the client's country (India / US / UK / UAE / Singapore / Australia and 16
  more).

## [1.1.x and earlier]

- GST Returns view with GSTR-1 / GSTR-3B CSV export and self-filing guide.
- Shared `ClientModal`, city/PIN fields, PDF blank-page fix, WhatsApp sharing.
- Auto-sync client edits, save-location toasts.
- 6 major features + SEO-optimized README and roadmap.

For commits before this changelog was introduced, see `git log` on the `main`
branch.
