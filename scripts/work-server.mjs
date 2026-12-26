// v1.10.90 (#298, #297) - a throw-away server for staff-salary-test.mjs and
// job-work-test.mjs: a copy of server.js in a temp folder, its books in
// another (FGSB_HOME), on test port 47424. Never the real books.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..');
const PORT = 47424;
export const BASE = `http://127.0.0.1:${PORT}/api`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Resolves to { call(method, url, body), books, stop() }.
export async function startServer() {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-work-test-'));
  const APP = path.join(T, 'app');
  const books = path.join(T, 'books');
  for (const f of ['server.js', 'package.json', 'src/utils.js', ...fs.readdirSync(path.join(ROOT, 'src', 'utils')).filter((n) => n.endsWith('.js') || n.endsWith('.json')).map((n) => `src/utils/${n}`)]) {
    fs.mkdirSync(path.dirname(path.join(APP, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(APP, f));
  }
  // node_modules: this checkout's, else the main checkout's (a git worktree has none of its own).
  const modules = [path.join(ROOT, 'node_modules'), path.resolve(ROOT, '..', '..', '..', 'node_modules')].find((p) => fs.existsSync(p));
  fs.symlinkSync(modules, path.join(APP, 'node_modules'), 'junction');
  fs.mkdirSync(path.join(books, 'data'), { recursive: true });
  fs.writeFileSync(path.join(books, 'data', 'port.txt'), String(PORT));
  const child = spawn(process.execPath, [path.join(APP, 'server.js')], {
    cwd: APP, env: { ...process.env, FGSB_HOME: books, FGSB_PHONE_ACCESS: '', FGSB_PIN: '' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const exited = new Promise((r) => child.on('exit', r));
  const stop = async () => {
    child.kill();
    await Promise.race([exited, sleep(3000)]);
    fs.rmSync(T, { recursive: true, force: true });
  };
  let up = false;
  for (const end = Date.now() + 20000; Date.now() < end && !up; await sleep(250)) {
    try { up = (await fetch(`${BASE}/version`)).ok; } catch { /* starting */ }
  }
  if (!up) { await stop(); throw new Error(`server did not start:\n${out}`); }
  const call = async (method, url, body) => {
    const res = await fetch(BASE + url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    let json = null;
    try { json = await res.json(); } catch { /* none */ }
    return { status: res.status, json };
  };
  return { call, books, stop };
}
