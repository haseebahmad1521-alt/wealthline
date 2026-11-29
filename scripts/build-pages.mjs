// Builds the GitHub Pages artifact: pages-dist/{index.html (shell + landing), app/** (Expo web export), privacy/, terms/, 404.html, qr.*}.
import { execFileSync, execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const pagesBase = (process.env.PAGES_BASE ?? '').replace(/\/$/, '');
const appBase = `${pagesBase}/app`;
const pagesUrl = process.env.PAGES_URL ?? 'https://app.wealthline.arctim.no/';
// The QR opens the app itself, not this preview page.
const appUrl = `${pagesUrl.replace(/\/$/, '')}/app/`;
const repo = process.env.GITHUB_REPOSITORY ?? 'haseebahmad1521-alt/wealthline';
const sha =
  process.env.GITHUB_SHA ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
// Windows runs npx through its .cmd shim, which needs a shell, so there the command goes as one line (the arguments
// here are fixed, never user input).
const run = (cmd, args, env = {}) => {
  const opts = { stdio: 'inherit', env: { ...process.env, ...env } };
  if (process.platform === 'win32') execSync([cmd, ...args].join(' '), opts);
  else execFileSync(cmd, args, opts);
};

rmSync('dist', { recursive: true, force: true });
rmSync('pages-dist', { recursive: true, force: true });

try {
  run('npx', ['expo', 'export', '-p', 'web'], { EXPO_BASE_URL: appBase, EXPO_PUBLIC_BASE_URL: appBase });
} catch (e) {
  // On Windows the export sometimes crashes with an access violation while shutting down, after it has written
  // everything; metadata.json is its last file, so that crash is harmless only when it exists.
  if (!(process.platform === 'win32' && e.status === 3221225477 && existsSync('dist/metadata.json'))) throw e;
}

// Prefix the template's root-relative URLs with the app base and register the service worker (production only).
const sw = `<script>
      if ('serviceWorker' in navigator) {
        // A new deploy's worker takes over (skipWaiting/clientsClaim); reload once so nobody keeps the old build.
        var hadController = !!navigator.serviceWorker.controller, reloaded = false;
        navigator.serviceWorker.addEventListener('controllerchange', function () {
          if (hadController && !reloaded) { reloaded = true; location.reload(); }
        });
        addEventListener('load', function () {
          navigator.serviceWorker.register('${appBase}/sw.js', { scope: '${appBase}/' }).catch(function () {});
        });
      }
    </script>`;
let html = readFileSync('dist/index.html', 'utf8');
for (const p of ['/manifest.json', '/icons/wealthline.svg', '/icons/apple-touch-icon.png']) {
  html = html.replace(`href="${p}"`, `href="${appBase}${p}"`);
}
html = html.replace('<!--SW-->', sw);
if (!html.includes(`${appBase}/manifest.json`) || !html.includes('serviceWorker')) throw new Error('index.html template rewrite failed');
writeFileSync('dist/index.html', html);

run('npx', ['workbox', 'generateSW', 'workbox-config.cjs'], { EXPO_BASE_URL: appBase });

mkdirSync('pages-dist');
cpSync('dist', 'pages-dist/app', { recursive: true, filter: (s) => !s.endsWith('.DS_Store') });
writeFileSync('pages-dist/.nojekyll', '');

// Shell + 404 recovery.
const sub = (file, vars) =>
  Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{{${k}}}`, v), readFileSync(file, 'utf8'));
writeFileSync(
  'pages-dist/index.html',
  sub('preview/index.html', {
    APP_SRC: './app/',
    APP_URL: appUrl,
    QR_NOTE: 'Scan to open the app directly. Add it to your Home Screen from Account.',
    MODE_NOTE: `Deployed from commit <a href="https://github.com/${repo}/commit/${sha}">${sha.slice(0, 7)}</a>`,
  }),
);
for (const page of ['privacy', 'terms']) {
  mkdirSync(`pages-dist/${page}`);
  cpSync(`preview/${page}.html`, `pages-dist/${page}/index.html`);
}
writeFileSync('pages-dist/404.html', sub('preview/404.html', { APP_PREFIX: `${appBase}/`, SHELL_URL: `${pagesBase}/` }));

run('node', ['scripts/preview-qr.mjs', '--url', appUrl, '--out', 'pages-dist/qr']);
console.log(`\npages-dist ready (commit ${sha.slice(0, 7)}, app base ${appBase})`);
