// Round-trip tests: format canonical entries in every style, then auto-detect,
// re-parse and re-format. The output must be stable and key fields preserved.
// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCitation } from '../src/lib/parse.js';
import { formatEntry } from '../src/lib/format.js';
import { renderPlain } from '../src/lib/render.js';

const base = {
  authors: [], authorRole: '', editors: [], editorRole: '', translators: [], translatorRole: '', etal: false,
  year: '', month: 0, day: 0, dateExtra: '', title: '', container: '', volume: '', issue: '', pages: null,
  edition: '', publisher: '', place: '', degree: '', institution: '', doi: '', url: '', accessed: null,
  originalYear: '', lang: 'en',
};
const E = (o) => ({ ...base, ...o });

export const ENTRIES = {
  enBook: E({ type: 'book', authors: [{ family: 'Sperber', given: 'Daniel' }], year: '1994', title: 'Magic and Folklore in Rabbinic Literature', place: 'Ramat Gan', publisher: 'Bar-Ilan University Press' }),
  enBook2: E({ type: 'book', authors: [{ family: 'Cohen', given: 'Louis' }, { family: 'Manion', given: 'Lawrence' }], year: '2018', title: 'Research Methods in Education', edition: '8', place: 'London', publisher: 'Routledge' }),
  enArticle: E({ type: 'article', authors: [{ family: 'Hampton', given: 'Keith N.' }, { family: 'Lee', given: 'Chul-joo' }, { family: 'Her', given: 'Eun Ja' }], year: '2011', title: 'How New Media Affords Network Diversity', container: 'New Media & Society', volume: '13', issue: '7', pages: { start: '1031', end: '1049' }, doi: '10.1177/1461444810390342' }),
  enChapter: E({ type: 'chapter', authors: [{ family: 'Friedman', given: 'Shamma' }], year: '1999', title: 'The Primacy of Tosefta to Mishnah in Synoptic Parallels', container: 'Introducing Tosefta', editors: [{ family: 'Fox', given: 'Harry' }, { family: 'Meacham', given: 'Tirzah' }], pages: { start: '99', end: '121' }, place: 'Hoboken', publisher: 'Ktav' }),
  enThesis: E({ type: 'thesis', authors: [{ family: 'Levy', given: 'Sarah' }], year: '2015', title: 'Prayer and Community in Late Antiquity', degree: 'phd', institution: 'Bar-Ilan University' }),
  enWeb: E({ type: 'web', authors: [{ family: 'Tabory', given: 'Joseph' }], year: '2020', month: 5, day: 3, title: 'A Second Temple Non-Temple Liturgy', container: 'Orion Center', url: 'https://orion.mscc.huji.ac.il/symposiums/5th.html' }),
  heBook: E({ type: 'book', lang: 'he', authors: [{ family: 'תבורי', given: 'יוסף' }], year: '1996', title: 'פסח דורות: פרקים בתולדות ליל הסדר', place: 'תל-אביב', publisher: 'הקיבוץ המאוחד' }),
  heArticle: E({ type: 'article', lang: 'he', authors: [{ family: 'הנשקה', given: 'דוד' }], year: '2000', title: 'קדושת ירושלים: עיון חוזר', container: 'תרביץ', volume: '69', pages: { start: '145', end: '150' } }),
  heArticle2: E({ type: 'article', lang: 'he', authors: [{ family: 'פרס', given: 'יוחנן' }, { family: 'יער-יוכטמן', given: 'אפרים' }], year: '1998', title: 'בין הסכמה למחלוקת', container: 'מגמות', volume: '39', issue: '2', pages: { start: '12', end: '34' } }),
  heChapter: E({ type: 'chapter', lang: 'he', authors: [{ family: 'טלמון', given: 'יונינה' }], year: '1986', title: 'המשפחה בקבוץ', container: 'היחיד והסדר החברתי', editors: [{ family: 'רוט-הלר', given: 'דבורה' }, { family: 'נוה', given: 'נחום' }], pages: { start: '423', end: '426' }, place: 'תל-אביב', publisher: 'עם עובד' }),
  heThesis: E({ type: 'thesis', lang: 'he', authors: [{ family: 'פאר', given: 'דליה' }], year: '1994', title: 'עיצוב זהות אצל מתבגרים', degree: 'ma', institution: 'אוניברסיטת בר-אילן' }),
};

const STYLES = ['apa', 'mla', 'chicago', 'chicago-ad', 'bluebook', 'biu-talmud'];

// Fields a style does not carry (so they cannot survive a round trip).
const DROPPED = {
  apa: ['place'],
  mla: ['place'],
  bluebook: ['place', 'publisher', 'issue', 'doi'],
  'biu-talmud': [],
  chicago: [],
  'chicago-ad': [],
};

function plain(s) {
  return renderPlain(s).replace(/‎/g, '');
}

for (const style of STYLES) {
  for (const [name, entry] of Object.entries(ENTRIES)) {
    test(`${style} · ${name}: auto-detect + stable round trip`, () => {
      const out1 = formatEntry(entry, style, { adjustCase: false });
      const parsed = parseCitation(out1, 'auto');
      assert.ok(parsed, `could not parse: ${plain(out1)}`);
      const out2 = formatEntry(parsed.entry, style, { adjustCase: false });
      assert.equal(plain(out2), plain(out1), `detected as ${parsed.style}/${parsed.entry.type}`);
      assert.equal(parsed.entry.type === 'newspaper' ? 'web' : parsed.entry.type, entry.type === 'newspaper' ? 'web' : entry.type, `type (detected ${parsed.style})`);
    });
    test(`${style} · ${name}: forced-style parse keeps key fields`, () => {
      const out1 = formatEntry(entry, style, { adjustCase: false });
      const parsed = parseCitation(out1, style);
      assert.ok(parsed, `could not parse: ${plain(out1)}`);
      const p = parsed.entry;
      assert.equal(p.title, entry.title, 'title');
      if (!DROPPED[style].includes('container') && entry.container) assert.equal(p.container, entry.container, 'container');
      if (entry.year) assert.equal(p.year, entry.year, 'year');
      if (entry.volume) assert.equal(p.volume, entry.volume, 'volume');
      if (entry.pages && style !== 'bluebook') assert.deepEqual(p.pages, entry.pages, 'pages');
      assert.equal(p.authors[0].family, entry.authors[0].family, 'first author family');
      if (entry.publisher && !DROPPED[style].includes('publisher')) assert.equal(p.publisher, entry.publisher, 'publisher');
    });
  }
}
