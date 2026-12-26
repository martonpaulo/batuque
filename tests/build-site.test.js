// The deployed site has one page per rhythm path (tools/build-site.mjs), at `<id>/index.html`, and the
// local server answers `/<id>/` with it and `/<id>` with 301 to `/<id>/`, as GitHub Pages does (#102).
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { MOVED, RHYTHMS, ROUTES } from '../src/rhythms/index.js';
import { PREPARING } from '../src/rhythms/preparing.js';
import { buildSite, DEVELOPMENT_MODULES, PUBLISHED_MARK, preparingPage, published, routeFile } from '../tools/build-site.mjs';
import { startStaticServer } from '../tools/static-server.mjs';

const HOME_TITLE_LIMIT = 60; // characters: a longer title is cut in a search result
const JPEG_START = [0xff, 0xd8, 0xff];
const CARD_BYTES_LIMIT = 300000; // WhatsApp's soft limit for a preview's picture

test('every rhythm path answers 200 from the built site at /<id>/, and 301 without the slash; a shipped one is the show, one being prepared says so', async () => {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'baque-site-'));
  const out = path.join(parent, 'site');
  buildSite(out);
  const server = await startStaticServer(out, 0);
  try {
    assert.equal((await fetch(server.url)).status, 200, '/');
    for (const id of [...ROUTES, ...Object.keys(MOVED)]) {
      assert.equal((await fetch(`${server.url}${id}/`)).status, 200, `/${id}/`);
      // #102: a page's address ends in a slash; the slashless one moves there, the query kept
      const slashless = await fetch(`${server.url}${id}?x=1`, { redirect: 'manual' });
      assert.equal(slashless.status, 301, `/${id}`);
      assert.equal(slashless.headers.get('location'), `/${id}/?x=1`, `/${id}`);
    }
    assert.equal((await fetch(`${server.url}nenhum`)).status, 404);
    const page = id => readFileSync(path.join(out, routeFile(id)), 'utf8');
    const index = readFileSync(path.join(out, 'index.html'), 'utf8');
    // a shipped rhythm: index.html with its own title and address, so the show is the same page
    assert.match(page('forro'), /<title>Forró \| Batuque<\/title>/);
    assert.match(page('forro'), /<link rel="canonical" href="https:\/\/batuque\.martonpaulo\.com\/forro\/">/);
    const showOnly = html =>
      html
        .replace(/<title>.*<\/title>/, '')
        .replace(/<meta property="og:title"[^>]*>/, '')
        .replace(/<meta (?:name|property)="(?:og|twitter):image(?::type|:alt)?" [^>]*>/g, '') // the card, its type and its words
        .replace(/<meta (?:name|property)="(?:og:)?description"[^>]*>/g, '')
        .replace(/<script type="application\/ld\+json">.*<\/script>/, '')
        .replace(/https:\/\/batuque\.martonpaulo\.com\/[a-z-]*\/?/g, '');
    assert.equal(showOnly(page('maracatu')), showOnly(index));
    // a rhythm being prepared (none is today; a test entry): its name, one line, the selector, and no show
    PREPARING.teste = { selector: 'teste', name: 'Teste', description: 'Teste.' };
    try {
      const preparing = preparingPage(index, 'teste');
      assert.match(preparing, /<h1>Teste<\/h1>/);
      assert.match(preparing, /<p>O show de teste está sendo preparado\.<\/p>/);
      assert.equal((preparing.match(/class="chip"/g) || []).length, ROUTES.length);
      assert.doesNotMatch(preparing, /<script type="module"|id="stage"/);
    } finally {
      delete PREPARING.teste;
    }
    // a path that was live before the rename (#37): it answers and moves to the new path, query kept
    for (const [from, to] of Object.entries(MOVED)) {
      assert.equal((await fetch(`${server.url}${from}`)).status, 200, `/${from}`);
      assert.match(page(from), new RegExp(`location\\.replace\\('/${to}/' \\+ location\\.search`));
      assert.match(page(from), new RegExp(`<link rel="canonical" href="https://batuque\\.martonpaulo\\.com/${to}/">`));
      assert.match(page(from), new RegExp(`<meta http-equiv="refresh" content="0; url=/${to}/">`));
    }
  } finally {
    await server.close();
    rmSync(parent, { recursive: true, force: true });
  }
});

// #35: after a deploy, a page loaded the new HTML with modules cached from the previous build.
test('a versioned build loads only its own modules, stylesheet and sounds', () => {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'baque-site-'));
  try {
    const pages = version => {
      const out = path.join(parent, version);
      buildSite(out, undefined, version);
      assert.equal(readFileSync(path.join(out, 'build.txt'), 'utf8'), `${version}\n`);
      return ['index.html', ...ROUTES.map(routeFile)].map(file => [file, readFileSync(path.join(out, file), 'utf8'), out]);
    };
    const [a, b] = ['aaaaaaa', 'bbbbbbb'];
    const built = pages(a);
    pages(b);
    for (const [id, html, out] of built) {
      assert.doesNotMatch(html, new RegExp(b), id);
      // every local script, module and stylesheet carries this build's version
      const refs = [...html.matchAll(/(?:src|href)="((?:src\/|styles)[^"]*)"/g)].map(match => match[1]);
      assert.ok(refs.length > 0, id);
      for (const ref of refs) assert.ok(ref.endsWith(`?v=${a}`), `${id}: ${ref}`);
      if (!html.includes('<script type="module"')) continue;
      // the import map comes before any module, and every relative import inside src/ resolves to a
      // module the map sends to this build
      const mapAt = html.indexOf('<script type="importmap">');
      assert.ok(mapAt >= 0 && mapAt < html.search(/<script type="module"|<link rel="modulepreload"/), id);
      const { imports } = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]);
      for (const value of Object.values(imports)) assert.ok(value.endsWith(`?v=${a}`), value);
      for (const module of Object.keys(imports)) {
        const source = readFileSync(path.join(out, module), 'utf8');
        for (const [, spec] of source.matchAll(/(?:from|import)\s*'(\.[^']+)'/g)) {
          const target = new URL(spec, `https://site${module}`).pathname;
          assert.ok(imports[target], `${module} imports ${target}, which the import map misses`);
        }
      }
    }
    // the sounds take the version from the URL of src/audio.js
    assert.match(readFileSync(path.join(built[0][2], 'src/audio.js'), 'utf8'), /SOUND_EXTENSION\}\$\{BUILD_QUERY\}/);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

// #31: each path has its own title, description, address and structured data; the sitemap lists them.
test('each rhythm path has its own description and structured data, and the sitemap lists every path', () => {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'baque-site-'));
  const out = path.join(parent, 'site');
  try {
    buildSite(out);
    const descriptions = new Set();
    for (const id of ROUTES) {
      const html = readFileSync(path.join(out, routeFile(id)), 'utf8');
      const description = html.match(/<meta name="description" content="([^"]+)">/)[1];
      assert.equal(html.match(/<meta property="og:description" content="([^"]+)">/)[1], description, id);
      assert.match(html, /<title>[^<]+ \| Batuque<\/title>/, id);
      assert.match(html, /<meta property="og:locale" content="pt_BR">/, id);
      const rhythm = RHYTHMS.find(candidate => candidate.id === id);
      if (rhythm) assert.equal(html.match(/<meta name="theme-color" content="([^"]+)">/)[1], rhythm.copy.themeColor, id); // the rhythm's own ground
      descriptions.add(description);
      const data = html.match(/<script type="application\/ld\+json">(.*)<\/script>/);
      if (data) assert.equal(JSON.parse(data[1]).url, `https://batuque.martonpaulo.com/${id}/`, id);
    }
    assert.equal(descriptions.size, ROUTES.length, 'no two paths share a description');
    // a shipped rhythm's preview is its own card (tools/make-images.mjs), served by the site, with its type and its words
    const metaOf = (html, key) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)">`))?.[1];
    for (const rhythm of RHYTHMS) {
      const html = readFileSync(path.join(out, routeFile(rhythm.id)), 'utf8');
      assert.equal(metaOf(html, 'og:image'), `https://batuque.martonpaulo.com/social/${rhythm.id}.png`);
      assert.equal(metaOf(html, 'twitter:image'), metaOf(html, 'og:image'), rhythm.id);
      assert.equal(metaOf(html, 'og:image:type'), 'image/png', rhythm.id);
      assert.match(metaOf(html, 'og:image:alt'), new RegExp(`^«${html.match(/<title>([^<]+) \| Batuque<\/title>/)[1]}»`), rhythm.id);
      assert.ok(existsSync(path.join(out, 'social', `${rhythm.id}.png`)), rhythm.id);
    }
    // #69: the home page leads with the brand, and its card is the host's one JPEG, described in words
    const home = readFileSync(path.join(out, 'index.html'), 'utf8'),
      homeTitle = home.match(/<title>([^<]+)<\/title>/)[1];
    assert.match(homeTitle, /^Batuque \| \S/); // public-pages.md section 2: ` | ` joins a title's parts (#102)
    assert.ok(homeTitle.length <= HOME_TITLE_LIMIT, `${homeTitle.length} characters`);
    assert.equal(metaOf(home, 'og:title'), homeTitle);
    assert.equal(metaOf(home, 'og:image'), 'https://batuque.martonpaulo.com/social-card.jpg');
    assert.equal(metaOf(home, 'twitter:image'), metaOf(home, 'og:image'));
    assert.equal(metaOf(home, 'og:image:type'), 'image/jpeg');
    assert.ok(metaOf(home, 'og:image:alt').length > 0);
    const card = readFileSync(path.join(out, 'social-card.jpg'));
    assert.deepEqual([...card.subarray(0, 3)], JPEG_START, 'a JPEG file');
    assert.ok(card.length < CARD_BYTES_LIMIT, `${card.length} bytes`);
    assert.ok(existsSync(path.join(out, 'favicon.ico')));
    // a rhythm being prepared has no card of its own: its page keeps the site's
    for (const id of ROUTES.filter(route => !RHYTHMS.some(rhythm => rhythm.id === route)))
      assert.equal(metaOf(readFileSync(path.join(out, routeFile(id)), 'utf8'), 'og:image:type'), 'image/jpeg', id);
    const sitemap = readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
    assert.deepEqual(
      [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]),
      ['', ...ROUTES.map(id => `${id}/`), 'privacy/'].map(at => `https://batuque.martonpaulo.com/${at}`),
    );
    for (const from of Object.keys(MOVED)) assert.doesNotMatch(sitemap, new RegExp(`/${from}<`));
    assert.equal(readFileSync(path.join(out, 'robots.txt'), 'utf8'), 'User-agent: *\nAllow: /\n\nSitemap: https://batuque.martonpaulo.com/sitemap.xml\n');
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

// #72: the video export is a tool of the development page. The published site marks every page, which
// src/main.js reads to build no export control, and holds neither the export's modules nor vendor/.
test('the built site marks every page as published and holds no part of the video export', () => {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'baque-site-'));
  try {
    for (const version of ['', 'aaaaaaa']) {
      const out = path.join(parent, version || 'plain');
      buildSite(out, undefined, version);
      for (const id of ['index', ...ROUTES]) {
        const html = readFileSync(path.join(out, id === 'index' ? 'index.html' : routeFile(id)), 'utf8');
        assert.match(html, new RegExp(`<html [^>]*${PUBLISHED_MARK}>`), id);
        assert.doesNotMatch(html, /export\.js|stage-capture|vendor\//, id);
      }
      assert.equal(existsSync(path.join(out, 'vendor')), false);
      for (const module of DEVELOPMENT_MODULES) assert.equal(existsSync(path.join(out, module)), false, module);
      // no module of the site loads a development module with the page: every static import is a file of the site
      for (const name of readdirSync(path.join(out, 'src'), { recursive: true }).filter(file => file.endsWith('.js'))) {
        const source = readFileSync(path.join(out, 'src', name), 'utf8');
        for (const [, spec] of source.matchAll(/^(?:import|export)\b[^'\n]*\bfrom '(\.[^']+)'/gm))
          assert.ok(existsSync(path.join(out, 'src', path.dirname(name), spec)), `src/${name} imports ${spec}`);
      }
    }
    // the repository's own page, the development page, carries no mark; a page with nothing to mark fails the build
    assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), new RegExp(PUBLISHED_MARK));
    assert.throws(() => published('<html><body></body></html>'), /no <html> tag/);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

// #102: the template pages of url-standard.md section 8, from product.json, and security.txt.
test('the built site has the privacy page, the 404 page and security.txt, from product.json', async () => {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'baque-site-'));
  const out = path.join(parent, 'site');
  try {
    buildSite(out, undefined, '', new Date('2026-12-25T00:00:00Z'));
    const product = JSON.parse(readFileSync(new URL('../product.json', import.meta.url), 'utf8'));
    const privacy = readFileSync(path.join(out, 'privacy', 'index.html'), 'utf8');
    assert.match(privacy, /<html lang="pt-BR">/);
    assert.match(privacy, /<title>Política de privacidade \| Batuque<\/title>/);
    assert.match(privacy, /<link rel="canonical" href="https:\/\/batuque\.martonpaulo\.com\/privacy\/">/);
    assert.doesNotMatch(privacy, /noindex/);
    // the kit's parts, in the kit's order, and the product's own words
    const order = [...privacy.matchAll(/<h2 id="([a-z-]+)">/g)].map(match => match[1]);
    assert.deepEqual(order, ['collected', 'kept', 'shared', 'sign-in', 'retention', 'rights', 'contact', 'changed']);
    for (const text of [product.privacy.summary, product.privacy.kept, ...product.privacy.services]) assert.ok(privacy.includes(text), text);
    assert.match(privacy, /<a href="mailto:info\+batuque@martonpaulo\.com">/);
    assert.match(privacy, /<p>25 de dezembro de 2026\.<\/p>/);
    const description = privacy.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(description.length >= 110 && description.length <= 160, `${description.length} characters`);

    const missing = readFileSync(path.join(out, '404.html'), 'utf8');
    assert.match(missing, /<title>Página não encontrada \| Batuque<\/title>/);
    assert.match(missing, /<meta name="robots" content="noindex">/);
    assert.match(missing, /<p class="code">404<\/p>/);
    assert.match(missing, /<a class="button" href="\/">/);

    const security = readFileSync(path.join(out, '.well-known', 'security.txt'), 'utf8');
    assert.match(security, /^Contact: mailto:info\+batuque@martonpaulo\.com$/m);
    assert.match(security, /^Expires: 2027-12-24T00:00:00Z$/m); // less than a year after the build (RFC 9116)
    assert.match(security, /^Policy: https:\/\/\S+$/m);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

// #102: the privacy page is reachable from every page of the show, not only by typing its address.
test('the home page and every rhythm page link to the privacy page', () => {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'baque-site-'));
  const out = path.join(parent, 'site');
  try {
    buildSite(out);
    for (const file of ['index.html', ...ROUTES.map(routeFile)])
      assert.match(readFileSync(path.join(out, file), 'utf8'), /<a href="\/privacy\/">privacidade<\/a>/, file);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});
