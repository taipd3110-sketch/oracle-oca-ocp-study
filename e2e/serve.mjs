// E2E web server: builds the site twice (base "/" and "/oracle-oca-ocp-study/") into
// their own outDirs, then serves each with a tiny static server that behaves like
// GitHub Pages (directory index, 301 to trailing slash, 404.html with status 404).
// Builds run one after the other because they share .astro/ and the Vite cache.
// E2E_SKIP_BUILD=1 reuses the last build.
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const SITES = [
  { base: '/', port: 4410, outDir: '/tmp/e2e-dist-root' },
  { base: '/oracle-oca-ocp-study/', port: 4411, outDir: '/tmp/e2e-dist-base' },
];

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain',
  '.xml': 'application/xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.pf_meta': 'application/octet-stream',
};

function build({ base, outDir }) {
  const env = { ...process.env, BASE_PATH: base };
  // No Supabase in E2E: AuthGate is skipped, sync is a no-op.
  delete env.PUBLIC_SUPABASE_URL;
  delete env.PUBLIC_SUPABASE_ANON_KEY;
  console.log(`[e2e] astro build base=${base} -> ${outDir}`);
  const r = spawnSync('npx', ['astro', 'build', '--outDir', outDir], { env, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function serve({ base, port, outDir }) {
  const send = (res, status, file, headers = {}) => {
    res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', ...headers });
    createReadStream(file).pipe(res);
  };
  const notFound = res => {
    const f = join(outDir, '404.html');
    if (existsSync(f)) send(res, 404, f); else { res.writeHead(404); res.end('Not found'); }
  };
  createServer((req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    let path;
    try { path = decodeURIComponent(u.pathname); } catch { return notFound(res); }
    if (!path.startsWith(base)) return notFound(res);
    const rel = normalize(path.slice(base.length));
    if (rel.startsWith('..')) return notFound(res);
    let file = join(outDir, rel);
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) { res.writeHead(301, { location: path + '/' + u.search }); return res.end(); }
      file = join(file, 'index.html');
    }
    if (!existsSync(file) || !statSync(file).isFile()) return notFound(res);
    send(res, 200, file);
  }).listen(port, '127.0.0.1', () => console.log(`[e2e] serving ${outDir} at http://127.0.0.1:${port}${base}`));
}

if (!process.env.E2E_SKIP_BUILD) SITES.forEach(build);
SITES.forEach(serve);
