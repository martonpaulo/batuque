// The «relatar um problema» link (#97): GitHub's new-issue page for this repository, opened on the
// shared bug form (.github/ISSUE_TEMPLATE/bug_report.yml) with fields filled by their `id`, as
// https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue#creating-an-issue-from-a-url-query
// describes. It fills only what the page knows: the deployed commit and the browser. No personal
// data; the person reads the form before sending it.

export const REPORT_ISSUES = 'https://github.com/martonpaulo/batuque/issues/new';
export const REPORT_FORM = 'bug_report.yml';
export const REPORT_TITLE = 'Batuque: ';

/** The link's address; `version` and `system` are left out when empty. */
export function reportUrl({ version = '', system = '' } = {}) {
  const fields = { template: REPORT_FORM, title: REPORT_TITLE, version, system };
  const query = Object.entries(fields)
    .filter(([, value]) => value)
    .map(([id, value]) => `${id}=${encodeURIComponent(value)}`)
    .join('&');
  return `${REPORT_ISSUES}?${query}`;
}
