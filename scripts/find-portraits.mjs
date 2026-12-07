// Finds free portrait photos for people without one (or with a logo/building in place of a face).
// Step 1, review:  node scripts/find-portraits.mjs            -> scripts/data/portrait-candidates.json + .html
//   Sources: Wikidata P18, Wikimedia Commons file search, Openverse and Flickr (CC0/PDM/CC BY/CC BY-SA only).
//   Open the .html, pick one photo (or none) per person, press "Save choices" -> portrait-choices.json.
// Step 2, write:   node scripts/find-portraits.mjs --write scripts/data/portrait-choices.json
//   -> a migration in supabase/migrations/ that sets the chosen portraits and clears unpicked REPLACE ones (deploy with `supabase db push`).
// Needs PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY (public read only); Flickr also needs FLICKR_API_KEY
// (free key; skipped without it). Run with `node --env-file=.env scripts/find-portraits.mjs` to load them from .env.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'scripts', 'data');
const UA = 'WealthlinePortraits/1.0 (https://github.com/haseebahmad1521-alt/wealthline)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (v) => (v == null || v === '' ? 'null' : `'${String(v).replace(/'/g, "''")}'`);

// Logos, buildings, crests, signatures and group shots are not portraits.
const NOT_A_FACE = /logo|coat[ _]of[ _]arms|wappen|escudo|signature|autograph|building|headquarters|tower|house|yacht|grave|tomb|map|\.svg|\.pdf|\.tif|cover|magazine|painting|drawing|caricature|quote|cartoon|statue|residence|meeting|[ _]&[ _]|%26|\band\b|\bwith\b/i;
// Existing portraits that are not a photo of the person (checked by eye).
const REPLACE = new Set(['amancio-ortega', 'friedhelm-loh', 'richard-kinder', 'john-fredriksen', 'todd-graves', 'zhang-yiming']);
const FREE = /^(CC[ -]?(BY|0)|Public domain|PD[ -]|PD$|No restrictions|Attribution)/i;
const NONFREE = /-(NC|ND)\b|\bNC\b|\bND\b/i;

async function getJson(url) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
      await sleep((Number(r.headers.get('retry-after')) || 2 * (i + 1)) * 1000);
    } catch { await sleep(2000 * (i + 1)); }
  }
  console.error('giving up on', url);
  return null;
}

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const cleanName = (n) => n.replace(/\s*&\s*family/i, '').replace(/\b(jr|sr|ii|iii|iv)\.?$/i, '').trim();
// Every first/last name token must appear in the title, so "John Mars" never matches "Mars rover".
function nameIn(text, name) {
  const t = ` ${norm(text)} `;
  const toks = norm(cleanName(name)).split(' ').filter((w) => w.length > 1);
  return [toks[0], toks.at(-1)].every((w) => t.includes(` ${w} `) || t.includes(` ${w}`));
}

function fromCommons(info, title, source) {
  const md = info.extmetadata ?? {};
  const lic = md.LicenseShortName?.value ?? '';
  if (!FREE.test(lic) || NONFREE.test(lic)) return null;
  return {
    source, file: title.replace(/^File:/, ''), url: info.thumburl, page: info.descriptionurl,
    author: (md.Artist?.value ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || null,
    license: lic, licenseUrl: md.LicenseUrl?.value ?? null,
    w: info.width, h: info.height,
  };
}

async function commonsInfo(titles) {
  const r = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=600&titles=${encodeURIComponent(titles.join('|'))}`);
  return Object.values(r?.query?.pages ?? {});
}

async function wikidataP18(qids) {
  const map = {};
  for (let i = 0; i < qids.length; i += 50) {
    const r = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|sitelinks&ids=${qids.slice(i, i + 50).join('|')}`);
    for (const [id, e] of Object.entries(r?.entities ?? {})) {
      const v = (p) => e.claims?.[p]?.[0]?.mainsnak?.datavalue?.value;
      map[id] = { image: v('P18'), category: v('P373'), sites: Object.values(e.sitelinks ?? {}) };
    }
  }
  return map;
}

// Files in the person's own Commons category are about them, so no name match is needed.
async function commonsCategory(cat) {
  const r = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers&gcmtype=file&gcmlimit=15&gcmtitle=${encodeURIComponent('Category:' + cat)}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=600`);
  return Object.values(r?.query?.pages ?? {})
    .filter((p) => p.imageinfo && !NOT_A_FACE.test(p.title) && /\.(jpe?g|png|webp)$/i.test(p.title))
    .map((p) => fromCommons(p.imageinfo[0], p.title, 'Commons category')).filter(Boolean);
}

// Lead images of the person's article on other-language Wikipedias, free (Commons) files only.
async function wikiLeadImages(sites) {
  const files = new Set();
  for (const { site, title } of sites) {
    const lang = site.match(/^([a-z_]+)wiki$/)?.[1];
    if (!lang || lang === 'commons') continue;
    const r = await getJson(`https://${lang.replace(/_/g, '-')}.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name&pilicense=free&titles=${encodeURIComponent(title)}`);
    const f = Object.values(r?.query?.pages ?? {})[0]?.pageimage;
    if (f && !NOT_A_FACE.test(f)) files.add(`File:${f}`);
  }
  if (!files.size) return [];
  return (await commonsInfo([...files])).filter((p) => p.imageinfo)
    .map((p) => fromCommons(p.imageinfo[0], p.title, 'Wikipedia (other language)')).filter(Boolean);
}

async function commonsSearch(name) {
  const r = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(`"${cleanName(name)}" filetype:bitmap`)}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=600`);
  return Object.values(r?.query?.pages ?? {})
    .filter((p) => p.imageinfo && nameIn(p.title, name) && !NOT_A_FACE.test(p.title))
    .map((p) => fromCommons(p.imageinfo[0], p.title, 'Commons search')).filter(Boolean);
}

const OV_LIC = { cc0: 'CC0', pdm: 'Public domain', by: 'CC BY', 'by-sa': 'CC BY-SA' };
async function openverse(name) {
  const r = await getJson(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(`"${cleanName(name)}"`)}&license=cc0,pdm,by,by-sa&page_size=10&mature=false`);
  await sleep(1500); // anonymous Openverse is rate limited
  return (r?.results ?? [])
    .filter((x) => nameIn(x.title ?? '', name) && !NOT_A_FACE.test(x.title ?? '') && OV_LIC[x.license])
    // Wikimedia hits are already covered by the Commons search, with better metadata.
    .filter((x) => x.source !== 'wikimedia')
    .map((x) => ({
      source: `Openverse (${x.source})`, file: x.title, url: x.url, page: x.foreign_landing_url,
      author: x.creator ?? null, license: `${OV_LIC[x.license]}${x.license_version && !/cc0|pdm/.test(x.license) ? ' ' + x.license_version : ''}`,
      licenseUrl: x.license_url ?? null, w: x.width, h: x.height,
    }));
}

// Flickr's own search finds more than Openverse's index of it. License ids: 4 CC BY 2.0, 5 CC BY-SA 2.0, 9 CC0, 10 PDM.
const FLICKR_LIC = {
  4: ['CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'],
  5: ['CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0/'],
  9: ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
  10: ['Public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'],
};
async function flickr(name) {
  const key = process.env.FLICKR_API_KEY;
  if (!key) return [];
  const r = await getJson(`https://api.flickr.com/services/rest/?method=flickr.photos.search&api_key=${encodeURIComponent(key)}&text=${encodeURIComponent(`"${cleanName(name)}"`)}&license=4,5,9,10&content_type=1&media=photos&sort=relevance&per_page=15&extras=license,owner_name,url_c,url_z,o_dims&format=json&nojsoncallback=1`);
  return (r?.photos?.photo ?? [])
    .filter((x) => nameIn(x.title ?? '', name) && !NOT_A_FACE.test(x.title ?? '') && FLICKR_LIC[x.license] && (x.url_c || x.url_z))
    .map((x) => ({
      // Same page form as Openverse's Flickr links, so the two dedupe.
      source: 'Flickr', file: x.title, url: x.url_c || x.url_z, page: `https://www.flickr.com/photos/${x.owner}/${x.id}`,
      author: x.ownername || null, license: FLICKR_LIC[x.license][0], licenseUrl: FLICKR_LIC[x.license][1],
      w: Number(x.width_c || x.width_z) || null, h: Number(x.height_c || x.height_z) || null,
    }));
}

// Higher is better: cropped head shots, portrait aspect, recent years.
function score(c) {
  let s = 0;
  if (/crop/i.test(c.file)) s += 3;
  if (c.w && c.h) s += c.h >= c.w * 0.9 ? 2 : c.h >= c.w * 0.6 ? 0 : -3;
  const y = Number(c.file.match(/(19[89]\d|20[0-3]\d)/)?.[1]);
  if (y) s += (y - 2000) / 10;
  if (c.source === 'Wikidata P18') s += 6;
  if (c.source === 'Commons category' || c.source === 'Wikipedia (other language)') s += 4;
  return s;
}

async function review() {
  const U = process.env.PUBLIC_SUPABASE_URL, K = process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!U || !K) throw new Error('Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  const all = await (await fetch(`${U}/rest/v1/people?select=slug,name,wikidata_id,portrait_url&order=forbes_rank`, { headers: { apikey: K } })).json();
  const people = all.filter((p) => !p.portrait_url || REPLACE.has(p.slug));
  console.error(`${people.length} people need a portrait`);
  const p18 = await wikidataP18(people.map((p) => p.wikidata_id).filter(Boolean));
  const rows = [];
  for (const p of people) {
    const cands = [];
    const wd = p18[p.wikidata_id] ?? {};
    const f = wd.image;
    if (f && !NOT_A_FACE.test(f)) {
      const [pg] = await commonsInfo([`File:${f}`]);
      const c = pg?.imageinfo && fromCommons(pg.imageinfo[0], pg.title, 'Wikidata P18');
      if (c) cands.push(c);
    }
    if (wd.sites?.length) cands.push(...await wikiLeadImages(wd.sites));
    if (wd.category) cands.push(...await commonsCategory(wd.category));
    cands.push(...await commonsSearch(p.name), ...await openverse(p.name), ...await flickr(p.name));
    const seen = new Set();
    const uniq = cands.filter((c) => !seen.has(c.page.replace(/\/$/, '')) && seen.add(c.page.replace(/\/$/, ''))).sort((a, b) => score(b) - score(a)).slice(0, 6);
    rows.push({ slug: p.slug, name: p.name, replaces: p.portrait_url ?? null, candidates: uniq });
    console.error(`${p.name}: ${uniq.length}`);
  }
  writeFileSync(join(out, 'portrait-candidates.json'), JSON.stringify(rows, null, 1));
  writeFileSync(join(out, 'portrait-candidates.html'), page(rows));
  console.log(`${rows.filter((r) => r.candidates.length).length}/${rows.length} have at least one candidate. Review scripts/data/portrait-candidates.html`);
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function page(rows) {
  const cards = rows.map((r, i) => `<section><h2>${esc(r.name)}${r.replaces ? ' <small>(replaces current)</small>' : ''}</h2><div class=row>
${r.candidates.map((c, j) => `<label><input type=radio name=p${i} value=${j}><img loading=lazy src="${esc(c.url)}" alt="${esc(r.name)} candidate ${j + 1}"><span>${esc(c.source)} | ${esc(c.license)}<br><a href="${esc(c.page)}" target=_blank rel=noopener>${esc(c.file).slice(0, 60)}</a></span></label>`).join('\n')}
<label class=none><input type=radio name=p${i} value=-1 checked><span>None of these</span></label></div></section>`).join('\n');
  return `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Portrait review</title>
<style>body{font:15px system-ui;margin:16px;background:#fbfbfd;color:#1d1d1f}section{border-bottom:1px solid #ddd;padding:8px 0}h2{font-size:17px;margin:4px 0}
.row{display:flex;gap:10px;overflow-x:auto}label{width:170px;flex:none;border:3px solid transparent;border-radius:12px;padding:4px;cursor:pointer}
label:has(input:checked){border-color:#0071e3;background:#e8f1fc}label input{display:block}img{width:160px;height:200px;object-fit:cover;object-position:top;border-radius:8px;background:#eee}
span{font-size:12px;word-break:break-all}.none{width:110px}button{position:sticky;top:8px;font-size:16px;padding:10px 18px;border-radius:12px;border:0;background:#0071e3;color:#fff;z-index:1}</style>
<button onclick="save()">Save choices</button> Every person starts on "None of these" (many hits are a different person with the same name): pick only photos that really show them.
${cards}
<script>const rows=${JSON.stringify(rows).replace(/</g, '\\u003c')};
function save(){const pick=rows.map((r,i)=>{const v=+document.querySelector('input[name=p'+i+']:checked').value;return v<0?null:{slug:r.slug,name:r.name,...r.candidates[v]}}).filter(Boolean);
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(pick,null,1)],{type:'application/json'}));a.download='portrait-choices.json';a.click();}</script>`;
}

function write(file) {
  const picks = JSON.parse(readFileSync(file, 'utf8'));
  const sql = picks.map((c) => {
    if (!/^[a-z0-9-]+$/.test(c.slug) || !/^https:\/\//.test(c.url) || !/^https:\/\//.test(c.page) || NONFREE.test(c.license)) throw new Error(`bad pick ${c.slug}`);
    return `update public.people set portrait_url = ${q(c.url)}, portrait_page_url = ${q(c.page)}, portrait_author = ${q(c.author)}, portrait_license = ${q(c.license)}, portrait_license_url = ${q(c.licenseUrl)} where slug = ${q(c.slug)};`;
  });
  // A replaced portrait with no better photo falls back to initials rather than a logo or building.
  const picked = new Set(picks.map((c) => c.slug));
  for (const slug of REPLACE) if (!picked.has(slug)) sql.push(`update public.people set portrait_url = null, portrait_page_url = null, portrait_author = null, portrait_license = null, portrait_license_url = null where slug = ${q(slug)};`);
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const path = join(root, 'supabase', 'migrations', `${stamp}000200_portraits.sql`);
  writeFileSync(path, `-- Free portraits picked by the owner from scripts/find-portraits.mjs (${picks.length} people; logos and buildings cleared).\nbegin;\n${sql.join('\n')}\ncommit;\n`);
  console.log(`wrote ${path}`);
}

if (process.argv[2] === '--write') write(process.argv[3]); else await review();
