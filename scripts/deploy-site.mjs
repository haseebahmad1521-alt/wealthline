// Uploads site/ (landing, privacy, terms) to the DirectAdmin subdomain folder through the DirectAdmin file manager API.
// Reads DA_URL, DA_USER, DA_KEY and SITE_PATH from .env at run time (shell env wins) and never prints them.
// One multipart POST per folder; Node's own fetch is used, so Git Bash path rewriting (MSYS_NO_PATHCONV) doesn't apply.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseEnv } from 'node:util';

const root = join(import.meta.dirname, '..');
const site = join(root, 'site');
const envFile = join(root, '.env');
const keys = ['DA_URL', 'DA_USER', 'DA_KEY', 'SITE_PATH'];
const env = { ...(existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {}), ...pick(process.env) };
const missing = keys.filter((k) => !env[k]?.trim());
if (missing.length) fail(`Missing in .env: ${missing.join(', ')}`);

const api = `${env.DA_URL.trim().replace(/\/+$/, '')}/CMD_API_FILE_MANAGER`;
const auth = `Basic ${Buffer.from(`${env.DA_USER.trim()}:${env.DA_KEY.trim()}`).toString('base64')}`;
const base = env.SITE_PATH.trim().replace(/\/+$/, '');

// Folders in site/, parents first, each with the files directly inside it.
const folders = [];
(function walk(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  folders.push({ rel: relative(site, dir).replaceAll('\\', '/'), files: entries.filter((e) => e.isFile()).map((e) => join(dir, e.name)) });
  for (const e of entries) if (e.isDirectory()) walk(join(dir, e.name));
})(site);

let count = 0;
for (const { rel, files } of folders) {
  const path = rel ? `${base}/${rel}` : base;
  const label = rel || '(root)';
  if (rel) {
    // Creating a folder that already exists just returns an error, which is fine here.
    const i = rel.lastIndexOf('/');
    await post({ action: 'folder', path: i < 0 ? base : `${base}/${rel.slice(0, i)}`, name: rel.slice(i + 1) });
  }
  if (!files.length) continue;
  const form = new FormData();
  form.set('action', 'upload');
  form.set('path', path);
  files.forEach((f, n) => form.set(`file${n + 1}`, new Blob([readFileSync(f)]), f.split(/[\\/]/).pop()));
  const reply = await post(form);
  if (!/(^|&)error=0(&|$)/.test(reply.trim())) fail(`Upload of ${label} failed: ${clean(reply)}`);
  console.log(`Uploaded ${label}: ${files.length} file(s).`);
  count += files.length;
}
console.log(`Deployed ${count} files from site/.`);

async function post(body) {
  const form = body instanceof FormData ? body : new URLSearchParams(body);
  let res;
  try {
    res = await fetch(api, { method: 'POST', headers: { Authorization: auth }, body: form });
  } catch (e) {
    fail(`Could not reach DirectAdmin (${e.cause?.code ?? e.message}).`);
  }
  const text = await res.text();
  if (res.status === 401 || res.status === 403) fail(`DirectAdmin refused the login (HTTP ${res.status}). Check DA_USER and DA_KEY.`);
  if (!res.ok) fail(`DirectAdmin answered HTTP ${res.status}: ${clean(text)}`);
  return text;
}

// DirectAdmin replies are URL-encoded (error=1&text=...&details=...); keep only the readable message.
function clean(reply) {
  const p = new URLSearchParams(reply.trim());
  const msg = [p.get('text'), p.get('details')].filter(Boolean).join(': ');
  return (msg || reply.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 300).replaceAll(env.DA_KEY.trim(), '***');
}

function pick(e) {
  return Object.fromEntries(Object.entries(e).filter(([k, v]) => keys.includes(k) && v));
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
