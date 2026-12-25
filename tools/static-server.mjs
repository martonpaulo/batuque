// Minimal static file server for local preview, tests and the video exporter (no dependencies).
//   node tools/static-server.mjs [port]   → serves the repository root
// As GitHub Pages does, `/<name>` serves `<name>.html` when there is no `<name>` file, and a folder
// named without its final slash answers 301 to `/<name>/`, the query kept. On the repository root,
// which has no per-rhythm pages (tools/build-site.mjs writes them at deploy time), a rhythm's path
// (`ROUTES`) serves index.html at `/<id>/`, which reads the rhythm from the path, and `/<id>` answers
// 301 to it, as the built site's `<id>/index.html` does (#102).

import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOVED, ROUTES } from '../src/rhythms/index.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MOVED_PERMANENTLY = 301; // a folder or route named without its final slash (#102)
const OK = 200,
  FORBIDDEN = 403,
  NOT_FOUND = 404;
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
};

/** True when `file` is `base` or inside it (a sibling such as `<base>-private` is outside). */
const isInside = (base, file) => {
  const relative = path.relative(base, file);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
};
/** A dot segment (`.git`, `.scratch`) is local state, never part of the site. */
const hasHiddenSegment = urlPath => urlPath.split('/').some(segment => segment.startsWith('.'));

const exists = file =>
  stat(file).then(
    () => true,
    () => false,
  );
/** What a request path names: `{ file }` (a folder's index.html, `<name>.html`, or index.html for a
 * route) or `{ slash: true }` for a folder or route named without its final slash. */
async function resolveFile(base, file, routes, slashed) {
  const route = path.dirname(file) === base && routes.includes(path.basename(file));
  if (await exists(file)) {
    if (!(await stat(file)).isDirectory()) return { file };
    return slashed ? { file: path.join(file, 'index.html') } : { slash: true };
  }
  if (path.extname(file) === '' && !slashed && (await exists(`${file}.html`))) return { file: `${file}.html` };
  if (route) return slashed ? { file: path.join(base, 'index.html') } : { slash: true };
  return { file }; // missing: the read fails and the request gets 404
}

/**
 * Serve `root` on 127.0.0.1. Resolves to { url, close() } once listening. Only requests addressed to
 * this server by name (127.0.0.1 or localhost) are answered, so a page that rebinds its own domain
 * to 127.0.0.1 cannot read the working tree. A missing `/<id>/` for an id in `routes` serves index.html.
 */
export function startStaticServer(root = REPO_ROOT, port = 0, { routes = [] } = {}) {
  const base = path.resolve(root);
  const server = createServer(async (request, response) => {
    try {
      const { port: listening } = server.address();
      if (![`127.0.0.1:${listening}`, `localhost:${listening}`].includes(request.headers.host)) {
        response.writeHead(FORBIDDEN).end();
        return;
      }
      const url = new URL(request.url, 'http://localhost');
      const urlPath = decodeURIComponent(url.pathname);
      const asked = path.resolve(base, `.${urlPath}`);
      if (!isInside(base, asked) || hasHiddenSegment(urlPath)) {
        response.writeHead(FORBIDDEN).end();
        return;
      }
      const { file, slash } = await resolveFile(base, asked, routes, urlPath.endsWith('/'));
      if (slash) {
        response.writeHead(MOVED_PERMANENTLY, { Location: `${url.pathname}/${url.search}` }).end();
        return;
      }
      const body = await readFile(file);
      response.writeHead(OK, { 'Content-Type': CONTENT_TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(NOT_FOUND).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () =>
      resolve({
        url: `http://127.0.0.1:${server.address().port}/`,
        close: () => new Promise(done => server.close(done)),
      }),
    );
  });
}

// the platform's own flag, never a comparison of paths: called through a linked folder, the path Node
// was given is not the file's real path (tests/linked-tools.test.js)
if (import.meta.main) {
  const { url } = await startStaticServer(REPO_ROOT, Number(process.argv[2]) || 8000, { routes: [...ROUTES, ...Object.keys(MOVED)] });
  console.log(`serving ${REPO_ROOT} at ${url}`);
}
