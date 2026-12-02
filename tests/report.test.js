// #97: the «relatar um problema» link opens the shared bug form, filled by its field ids.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { REPORT_FORM, reportUrl } from '../src/report.js';

const read = relative => readFileSync(new URL(relative, import.meta.url), 'utf8');
const SAMPLE = { version: '0123abc', system: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/157.0' };

test('the report link opens the bug form of this repository, with the product as the title prefix', () => {
  const url = new URL(reportUrl());
  assert.equal(`${url.origin}${url.pathname}`, 'https://github.com/martonpaulo/batuque/issues/new');
  assert.deepEqual(Object.fromEntries(url.searchParams), { template: REPORT_FORM, title: 'Batuque: ' });
  assert.match(reportUrl(), /title=Batuque%3A%20$/); // spaces as %20, the standard's shape
});

test('the report link fills the version and the system, each into the field of that id', () => {
  const url = new URL(reportUrl(SAMPLE));
  assert.deepEqual(Object.fromEntries(url.searchParams), { template: REPORT_FORM, title: 'Batuque: ', ...SAMPLE });
  const form = read(`../.github/ISSUE_TEMPLATE/${REPORT_FORM}`);
  for (const id of Object.keys(SAMPLE)) assert.match(form, new RegExp(`^\\s+id: ${id}$`, 'm'), `the form has no field «${id}»`);
});

test('the page without its script links to the same form, with nothing the page would have to guess', () => {
  const href = read('../index.html').match(/<a id="report" href="([^"]+)"/)?.[1];
  assert.equal(href?.replaceAll('&amp;', '&'), reportUrl());
});
