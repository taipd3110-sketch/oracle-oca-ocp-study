#!/usr/bin/env node
// Internal link checker for the built site (T-02). No dependencies.
// Usage: node tests/check-links.mjs [distDir=dist] [base=/]
// - Checks every internal href/src in dist/**/*.html resolves to a file in dist
//   (path, path/index.html, or path.html).
// - Checks "#x" and "page/#x" anchors have an element with id="x" (or name="x") in the target page.
// - Checks every lesson/lab link in src/data/roadmap.ts resolves to a built page.
// Exits 1 if anything is broken.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const distDir = resolve(process.argv[2] ?? 'dist');
let base = process.argv[3] ?? '/';
if (!base.startsWith('/')) base = '/' + base;
if (!base.endsWith('/')) base += '/';

if (!existsSync(distDir)) {
  console.error(`check-links: dist directory not found: ${distDir}`);
  process.exit(2);
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

const htmlFiles = walk(distDir);
const idCache = new Map();

/** URL path (without base) of a built HTML file, e.g. lessons/oca/01/index.html -> /lessons/oca/01/ */
function pageUrl(file) {
  const rel = relative(distDir, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

function stripNonMarkup(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, '');
}

const ATTR = (name) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'gi');

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function attrValues(html, name) {
  const vals = [];
  for (const m of html.matchAll(ATTR(name))) vals.push(decodeEntities(m[1] ?? m[2] ?? m[3] ?? ''));
  return vals;
}

function safeDecode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

function idsOf(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, 'utf8');
    const set = new Set([...attrValues(html, 'id'), ...attrValues(html, 'name')]);
    idCache.set(file, set);
  }
  return idCache.get(file);
}

/** Map a site path (base already stripped, starts with "/") to a file in dist, or null. */
function resolveTarget(sitePath) {
  const p = safeDecode(sitePath).replace(/^\/+/, '');
  const candidates = [];
  if (p === '' || p.endsWith('/')) candidates.push(join(distDir, p, 'index.html'));
  else candidates.push(join(distDir, p), join(distDir, p, 'index.html'), join(distDir, p + '.html'));
  for (const c of candidates) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

const SKIP = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i; // http:, https:, mailto:, tel:, data:, javascript:, protocol-relative

const broken = new Map(); // source -> [{ target, reason }]
function report(source, target, reason) {
  if (!broken.has(source)) broken.set(source, []);
  const list = broken.get(source);
  if (!list.some((b) => b.target === target && b.reason === reason)) list.push({ target, reason });
}

let checked = 0;

/** Check one raw link found on page `srcUrl` (base-less site path of the page). */
function checkLink(raw, srcUrl, srcFile, srcLabel) {
  const v = raw.trim();
  if (!v || v === '#' || SKIP.test(v)) return;
  checked++;

  const hashIdx = v.indexOf('#');
  const frag = hashIdx >= 0 ? v.slice(hashIdx + 1) : '';
  let pathPart = (hashIdx >= 0 ? v.slice(0, hashIdx) : v).split('?')[0];

  // Same-page anchor "#x"
  if (pathPart === '') {
    if (frag && srcFile && !idsOf(srcFile).has(safeDecode(frag))) report(srcLabel, v, `không có id="${safeDecode(frag)}" trong trang`);
    return;
  }

  let sitePath;
  if (pathPart.startsWith('/')) {
    if (pathPart.startsWith(base)) sitePath = '/' + pathPart.slice(base.length);
    else if (pathPart + '/' === base) sitePath = '/';
    else {
      report(srcLabel, v, `thiếu tiền tố base ${base}`);
      return;
    }
  } else {
    // relative link: resolve against the page URL
    sitePath = new URL(pathPart, 'http://x' + srcUrl).pathname;
  }

  const file = resolveTarget(sitePath);
  if (!file) {
    report(srcLabel, v, 'không tồn tại trong dist');
    return;
  }
  if (frag && file.endsWith('.html') && !idsOf(file).has(safeDecode(frag))) {
    report(srcLabel, v, `trang đích không có id="${safeDecode(frag)}"`);
  }
}

for (const file of htmlFiles) {
  const url = pageUrl(file);
  const label = base.replace(/\/$/, '') + url;
  const html = stripNonMarkup(readFileSync(file, 'utf8'));
  for (const v of [...attrValues(html, 'href'), ...attrValues(html, 'src')]) checkLink(v, url, file, label);
}

// Roadmap lesson/lab links (stored base-less; the UI prefixes the base at render time).
const roadmapFile = resolve('src/data/roadmap.ts');
let roadmapCount = 0;
if (existsSync(roadmapFile)) {
  const src = readFileSync(roadmapFile, 'utf8');
  const label = 'src/data/roadmap.ts';
  for (const m of src.matchAll(/\b(L|LAB)\('([^']+)'\)/g)) {
    const path = m[1] === 'L' ? `/lessons/${m[2]}/` : `/labs/${m[2]}/`;
    roadmapCount++;
    checked++;
    if (!resolveTarget(path)) report(label, path, 'roadmap trỏ tới trang chưa được build');
  }
}

const total = [...broken.values()].reduce((n, l) => n + l.length, 0);
console.log(`check-links: dist=${relative(process.cwd(), distDir) || '.'} base=${base}`);
console.log(`  ${htmlFiles.length} trang HTML, ${checked} link nội bộ đã kiểm tra (${roadmapCount} link từ roadmap.ts)`);
if (total === 0) {
  console.log('  OK: không có link hỏng.');
  process.exit(0);
}
console.log(`  LỖI: ${total} link hỏng trên ${broken.size} nguồn\n`);
for (const [source, list] of [...broken.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.log(source);
  for (const { target, reason } of list) console.log(`  -> ${target}  (${reason})`);
}
process.exit(1);
