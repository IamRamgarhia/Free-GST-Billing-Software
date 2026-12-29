/* Free GST Billing - start-up guard (v1.10.83). A plain script, loaded before
   the app, so it runs even when the app's code cannot load.

   After an update, the browser's offline cache can still hold the previous
   version's page, which asks for code files the update removed. The app then
   cannot start and the window stays blank until a second refresh. When that
   happens, clear the app's offline cache once and load again. Only the cached
   app files are cleared: invoices, clients and settings live in the data
   folder and are never touched. */
(function () {
  var KEY = 'fgsb-boot-retry';
  // v1.10.84 - only when the app's server answers. With the server stopped a
  // file fails to load for that reason alone; clearing the offline copy then
  // left only the browser's "can't be reached" page instead of the app's own
  // "Needs a Quick Start". HEAD, because the offline copy only answers GET.
  function recover() {
    fetch('/api/profile', { method: 'HEAD', cache: 'no-store' })
      .then(function (r) { if (r.ok) clearAndReload(); })
      .catch(function () { /* server not running: the app says so itself */ });
  }
  var failed = []; // the files that did not load, for the message below
  function clearAndReload() {
    try {
      if (sessionStorage.getItem(KEY)) { showProblem(); return; } // tried once this session: do not loop
      sessionStorage.setItem(KEY, '1');
    } catch { showProblem(); return; }
    var jobs = [];
    if (navigator.serviceWorker) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
        return Promise.all(regs.map(function (r) { return r.unregister(); }));
      }));
    }
    if (window.caches) {
      jobs.push(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }));
    }
    Promise.all(jobs).catch(function () {}).then(function () { location.reload(); });
  }
  // v1.10.91 - the retry did not help either: the window stayed white with
  // nothing to go on. Now a message with details to copy into a report.
  function showProblem() {
    if (window.__fgsbBooted || document.getElementById('fgsb-boot-problem')) return;
    var text = [
      'Free GST Billing could not load its screens.',
      'When: ' + new Date().toString(),
      'Address: ' + location.href,
      'Browser: ' + navigator.userAgent,
      'Files that did not load: ' + (failed.length ? failed.join(', ') : 'none reported (the app code did not start)')
    ].join('\n');
    var box = document.createElement('div');
    box.id = 'fgsb-boot-problem';
    box.style.cssText = 'font:15px/1.5 system-ui,sans-serif;max-width:640px;margin:48px auto;padding:24px;color:#1f2937';
    var h = document.createElement('h1');
    h.style.cssText = 'font-size:20px;margin:0 0 8px';
    h.textContent = 'The app could not load';
    var p = document.createElement('p');
    p.textContent = 'Your invoices and settings are safe: they are in the data folder, not here. Close the app and open it again. If this keeps happening, copy the details below into a report on GitHub (Issues).';
    var pre = document.createElement('textarea');
    pre.readOnly = true;
    pre.value = text;
    pre.style.cssText = 'width:100%;height:150px;font:12px/1.4 monospace;box-sizing:border-box';
    var row = document.createElement('p');
    function button(label, act) {
      var el = document.createElement('button');
      el.type = 'button';
      el.textContent = label;
      el.style.cssText = 'margin-right:8px;padding:8px 14px;font:inherit;cursor:pointer';
      el.addEventListener('click', act);
      row.appendChild(el);
      return el;
    }
    var copy = button('Copy details', function () {
      pre.select();
      var done = function () { copy.textContent = 'Copied'; };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { try { document.execCommand('copy'); done(); } catch { /* select is enough */ } });
      else { try { document.execCommand('copy'); done(); } catch { /* select is enough */ } }
    });
    button('Try again', function () { try { sessionStorage.removeItem(KEY); } catch { /* blocked */ } location.reload(); });
    box.appendChild(h); box.appendChild(p); box.appendChild(pre); box.appendChild(row);
    (document.body || document.documentElement).appendChild(box);
  }
  // The app's code (or a file it needs) failed to load.
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'SCRIPT' && t.type === 'module') { failed.push(t.src); recover(); }
  }, true);
  // Belt and braces: main.jsx sets __fgsbBooted as soon as it runs.
  window.addEventListener('load', function () {
    setTimeout(function () { if (!window.__fgsbBooted) recover(); }, 3000);
  });
})();
