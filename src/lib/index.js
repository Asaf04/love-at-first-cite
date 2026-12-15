// Public API of the citation engine, used by the React UI.
import { parseCitation, STYLES } from './parse.js';
import { formatEntry, missingFields, onlyInitials } from './format.js';
import { renderHtml, renderPlain, buildClipboardHtml, buildPlainText, buildDocBlob } from './render.js';
import { domToLines, sanitizePastedHtml } from './paste.js';
import { EXAMPLES } from './examples.js';
import { nameSortKey } from './names.js';
import { stripMarkers, hasHebrew, toSentenceCase } from './util.js';

export const STYLE_IDS = [...STYLES];
export { EXAMPLES, domToLines, sanitizePastedHtml, buildClipboardHtml, buildPlainText, buildDocBlob, parseCitation, formatEntry };

const GUESS_THRESHOLD = 0.6;

/**
 * Convert lines of citations.
 * @param {string[]} lines
 * @param {{from?: string, to?: string, sort?: boolean, adjustCase?: boolean}} options
 */
export function convertAll(lines, { from = 'auto', to = 'mla', sort = false, adjustCase = true } = {}) {
  const results = [];
  for (const raw of lines) {
    if (!stripMarkers(raw).trim()) continue;
    results.push(convertOne(raw, { from, to, adjustCase }));
  }
  if (sort) sortResults(results);
  return results;
}

export function convertOne(raw, { from = 'auto', to = 'mla', adjustCase = true } = {}) {
  const plainRaw = stripMarkers(raw).trim();
  const lang = hasHebrew(plainRaw) ? 'he' : 'en';
  const parsed = parseCitation(raw, from);
  if (!parsed) {
    return {
      ok: false, html: renderHtml(plainRaw), plain: plainRaw, dir: lang === 'he' ? 'rtl' : 'ltr', lang,
      detectedStyle: '', type: '', warnings: [{ code: 'unparsed' }], raw: plainRaw, sortKey: plainRaw.toLowerCase(),
    };
  }
  const { entry, style, score } = parsed;
  let text;
  try {
    text = formatEntry(entry, to, { adjustCase });
  } catch (err) {
    console.error(err);
    return {
      ok: false, html: renderHtml(plainRaw), plain: plainRaw, dir: lang === 'he' ? 'rtl' : 'ltr', lang,
      detectedStyle: style, type: entry.type, warnings: [{ code: 'unparsed' }], raw: plainRaw, sortKey: plainRaw.toLowerCase(),
    };
  }
  const warnings = [];
  const missing = missingFields(entry, to);
  if (missing.length) warnings.push({ code: 'missing', fields: missing });
  if (onlyInitials(entry, to)) warnings.push({ code: 'initials' });
  if (adjustCase && to === 'apa' && entry.lang === 'en' && entry.title && toSentenceCase(entry.title) !== entry.title) warnings.push({ code: 'case' });
  if (from === 'auto' && score < GUESS_THRESHOLD) warnings.push({ code: 'guess', style });
  return {
    ok: true,
    html: renderHtml(text),
    plain: renderPlain(text),
    dir: entry.lang === 'he' ? 'rtl' : 'ltr',
    lang: entry.lang,
    detectedStyle: style,
    type: entry.type,
    warnings,
    raw: plainRaw,
    entry,
    score,
    sortKey: entry.authors.length ? nameSortKey(entry.authors[0]) : (entry.title || '').toLowerCase(),
  };
}

const heCollator = new Intl.Collator('he');
const enCollator = new Intl.Collator('en', { sensitivity: 'base' });

/** Hebrew sources first (as is customary in Israeli bibliographies), then alphabetical. */
export function sortResults(results) {
  results.sort((a, b) => {
    if (a.lang !== b.lang) return a.lang === 'he' ? -1 : 1;
    const c = a.lang === 'he' ? heCollator : enCollator;
    return c.compare(a.sortKey, b.sortKey) || c.compare(a.plain, b.plain);
  });
  return results;
}
