// The site's template pages (url-standard.md section 8, #102): the privacy page and the not-found
// page, with the kit's fixed structure and the product's data from product.json.
// The kit (Workbench's site.mjs) writes these pages only in US English and only for a site it builds
// whole; Batuque's copy is Brazilian Portuguese and its site is built here, so this module keeps the
// kit's structure, order and title form («<Page> | <Brand>») with the kit's fixed words translated.
// shortcut: a copy of the kit's structure, until the kit serves a site in another language and
// built elsewhere (martonpaulo/workbench#3249); then these pages come from the kit.
// The colours and the mono stack come from src/theme.js, their one owner; the site is dark only.

import { COLORS, fgAlpha, MONO_FONT } from '../src/theme.js';

/** The kit's fixed words (Workbench's assets/site/strings.json), in the site's language. */
export const TEMPLATE_COPY = {
  skip: 'Pular para o conteúdo',
  home: 'Ir para a página inicial',
  privacyLink: 'privacidade',
  sourceLink: 'código-fonte',
  notFound: { code: '404', title: 'Página não encontrada', detail: 'Confira o endereço ou comece pela página inicial.' },
  privacy: {
    title: 'Política de privacidade',
    description: 'Como o Batuque trata os seus dados: o que coleta, onde guarda, com quem compartilha, por quanto tempo e quais são os seus direitos.',
    collected: 'O que coleta',
    nothingCollected: 'Nada.',
    kept: 'Onde fica guardado',
    shared: 'Com quem compartilha',
    nobody: 'Com ninguém. O Batuque não vende nada e não mostra anúncios.',
    signIn: 'Serviços de login',
    noSignIn: 'O Batuque não entra em nenhum serviço: não tem conta nem login.',
    retention: 'Por quanto tempo',
    rights: 'Os seus direitos',
    contact: 'Contato',
    write: 'Para uma pergunta sobre os seus dados, escreva para',
    changed: 'Última alteração',
  },
};

const LANGUAGE = 'pt-BR';
const SOURCE = 'https://github.com/martonpaulo/batuque';
const SCHEMA = 'https://schema.org'; // the structured data's vocabulary, as index.html's
const DESCRIPTION = Object.freeze({ min: 110, max: 160 }); // what a search result shows (public-pages.md section 3)

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const STYLE = `
  @font-face { font-family: "JetBrains Mono"; font-style: normal; font-weight: 100 800; font-display: swap; src: url("/fonts/jetbrains-mono-latin.woff2") format("woff2"); }
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; background: ${COLORS.void}; color: ${COLORS.fg};
    font: 1rem/1.6 ${MONO_FONT}; }
  a { color: ${COLORS.amber}; }
  a:focus-visible { outline: 0.125rem solid ${COLORS.fg}; outline-offset: 0.125rem; }
  .skip { position: absolute; left: -100vw; }
  .skip:focus { position: static; display: block; padding: 0.5rem 1rem; }
  header, main, footer { box-sizing: border-box; width: 100%; max-width: 42rem; margin: 0 auto; padding: 1rem; }
  .brand { display: inline-flex; align-items: center; gap: 0.625rem; color: ${COLORS.fg}; font-weight: 700; text-decoration: none; }
  main { flex: 1; }
  h1 { font-size: 1.75rem; line-height: 1.2; margin: 1.5rem 0 1rem; text-transform: uppercase; }
  h2 { font-size: 1rem; margin: 2rem 0 0.5rem; color: ${COLORS.amber}; }
  p { margin: 0 0 0.75rem; }
  .result { text-align: center; padding-top: 3rem; }
  .code { font-size: 3rem; font-weight: 800; margin: 0; color: ${COLORS.amber}; }
  .button { display: inline-block; margin-top: 1rem; padding: 0.5rem 1rem; border: 1px solid ${COLORS.amber}; border-radius: 999px; text-decoration: none; }
  footer { display: flex; gap: 1rem; flex-wrap: wrap; font-size: 0.875rem; color: ${fgAlpha('.62')}; }
  footer a { color: ${fgAlpha('.62')}; }
`;

/** One template page: header with the icon and name, the content, one footer; `noindex` pages have no canonical. */
function page({ brand, origin, title, description, path, noindex, main, extraHead = '' }) {
  const fullTitle = escapeHtml(`${title} | ${brand}`);
  const text = escapeHtml(description);
  const head = noindex
    ? '<meta name="robots" content="noindex">'
    : `<link rel="canonical" href="${origin}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${escapeHtml(brand)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:url" content="${origin}${path}">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${text}">
<meta property="og:image" content="${origin}/social-card.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${origin}/social-card.jpg">`;
  return `<!doctype html>
<html lang="${LANGUAGE}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${text}">
${head}
<meta name="theme-color" content="${COLORS.void}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${extraHead}<style>${STYLE}</style>
</head>
<body>
<a class="skip" href="#main">${TEMPLATE_COPY.skip}</a>
<header><a class="brand" href="/"><img src="/icon.svg" alt="" width="32" height="32">${escapeHtml(brand)}</a></header>
<main id="main">
${main}
</main>
<footer><a href="/privacy/">${TEMPLATE_COPY.privacyLink}</a><a href="${SOURCE}">${TEMPLATE_COPY.sourceLink}</a></footer>
</body>
</html>
`;
}

/** The not-found page (url-standard.md section 8): the code, one sentence, one button home; noindex. */
export function notFoundPage(brand, origin) {
  const { code, title, detail } = TEMPLATE_COPY.notFound;
  return page({
    brand,
    origin,
    title,
    description: detail,
    path: '/404.html',
    noindex: true,
    main: `<section class="result">
<p class="code">${code}</p>
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(detail)}</p>
<p><a class="button" href="/">${TEMPLATE_COPY.home}</a></p>
</section>`,
  });
}

/** A product.json text, present and not blank. */
function needText(record, key) {
  if (typeof record?.[key] !== 'string' || !record[key].trim()) throw new Error(`product.json privacy.${key}: the privacy page needs this text`);
  return record[key];
}

/** The date as the site writes it: «25 de dezembro de 2026». */
const longDate = iso => {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(LANGUAGE, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
};

/** The privacy page (url-standard.md section 8): the kit's titles in their order, the data from product.json `privacy`. */
export function privacyPage(product, brand, origin) {
  const words = TEMPLATE_COPY.privacy;
  const data = product.privacy;
  if (!data) throw new Error('product.json: paths lists /privacy/ but privacy is missing');
  if ((product.sign_in || []).length) throw new Error('product.json: sign_in lists a service, which this privacy page does not describe');
  const summary = needText(data, 'summary');
  const contact = needText(data, 'contact');
  const paragraphs = (items, none) => (items.length ? items : [none]).map(text => `<p>${escapeHtml(text)}</p>`).join('\n');
  const part = (id, title, body) => `<section aria-labelledby="${id}">\n<h2 id="${id}">${escapeHtml(title)}</h2>\n${body}\n</section>`;
  const breadcrumb = {
    '@context': SCHEMA,
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: brand, item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: words.title, item: `${origin}/privacy/` },
    ],
  };
  const description = summary.length >= DESCRIPTION.min && summary.length <= DESCRIPTION.max ? summary : words.description;
  return page({
    brand,
    origin,
    title: words.title,
    description,
    path: '/privacy/',
    extraHead: `<script type="application/ld+json">${JSON.stringify(breadcrumb).replace(/</g, '\\u003c')}</script>\n`,
    main: [
      `<h1>${escapeHtml(words.title)}</h1>\n<p>${escapeHtml(summary)}</p>`,
      part('collected', words.collected, paragraphs(data.collected, words.nothingCollected)),
      part('kept', words.kept, paragraphs([needText(data, 'kept')])),
      part('shared', words.shared, paragraphs(data.services, words.nobody)),
      part('sign-in', words.signIn, paragraphs([], words.noSignIn)),
      part('retention', words.retention, paragraphs([needText(data, 'retention')])),
      part('rights', words.rights, paragraphs([needText(data, 'rights')])),
      part('contact', words.contact, `<p>${escapeHtml(words.write)} <a href="mailto:${escapeHtml(contact)}">${escapeHtml(contact)}</a>.</p>`),
      part('changed', words.changed, `<p>${longDate(data.changed)}.</p>`),
    ].join('\n'),
  });
}

/** One year: RFC 9116 asks for an Expires less than a year ahead, and each deploy writes it again. */
const SECURITY_TXT_DAYS = 364;
const DAY_MS = 24 * 60 * 60 * 1000;

/** /.well-known/security.txt (RFC 9116): Contact, Expires and Policy, as url-standard.md section 2 asks. */
export function securityTxt(product, origin, now = new Date()) {
  const contact = needText(product.privacy, 'contact');
  const expires = new Date(now.getTime() + SECURITY_TXT_DAYS * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return `Contact: mailto:${contact}
Expires: ${expires}
Policy: ${SOURCE}/blob/main/CONTRIBUTING.md#report-a-bug
Preferred-Languages: pt, en
Canonical: ${origin}/.well-known/security.txt
`;
}
