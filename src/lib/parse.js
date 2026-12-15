// Citation parsers for APA 7, MLA 9, Chicago 17 (notes-bibliography and
// author-date) and Bluebook / Israeli uniform legal citation.
// Every parser turns one line into a common entry object; parseCitation()
// runs them all and keeps the most convincing result.

import {
  normalize, stripMarkers, hasHebrew, clean, parseDate, YEAR_RX, parsePages,
  parseEdition, isNoDate, I_OPEN, I_CLOSE,
} from './util.js';
import { renderPlain } from './render.js';
import {
  parseInvertedList, parseFirstInvertedList, parseDirectList, isInitials,
  looksLikeName, isEtAl,
} from './names.js';

export const STYLES = ['apa', 'mla', 'chicago', 'chicago-ad', 'bluebook', 'biu-talmud'];

const VOL = `\\d+(?:[-–]\\d+)?|[\\u05D0-\\u05EA]{1,3}(?:"[\\u05D0-\\u05EA])?|[\\u05D0-\\u05EA]'`;
const PAGE = `[A-Za-z\\u05D0-\\u05EA]?\\d+[A-Za-z]?`;
const PAGES = `${PAGE}(?:\\s*[-–]\\s*${PAGE})?`;
const YEAR_ONLY = `(?:1[5-9]\\d\\d|20\\d\\d)[a-z]?|n\\.\\s?d\\.|ללא תאריך|ח"ת|ת"ת|[\\u05D0-\\u05EA]{1,3}"[\\u05D0-\\u05EA]|forthcoming|in press|בדפוס`;

const ED_WORD = `Eds?\\.?|ed\\.|eds\\.|editors?|עורכ(?:ים|ות|ת)|עורך`;
const TRANS_WORD = `Trans\\.|trans\\.|translators?|מתרגמ(?:ים|ות|ת)|מתרגם`;
const ABBREVS = new Set(['ed', 'eds', 'vol', 'vols', 'no', 'nos', 'pp', 'p', 'trans', 'rev', 'jr', 'sr', 'st', 'dr', 'mr', 'mrs', 'ms', 'prof', 'inc', 'ltd', 'co', 'corp', 'al', 'diss', 'ca', 'cf', 'vs', 'e.g', 'i.e', 'univ', 'dept', 'repr', 'n.d', 'esp', 'jan', 'feb', 'mar', 'apr', 'aug', 'sept', 'sep', 'oct', 'nov', 'dec', 'ph.d', 'm.a']);

const KNOWN_PLACES = /^(?:ירושלים|תל[ -]אביב(?:[ -]יפו)?|חיפה|באר[ -]שבע|רמת[ -]גן|בני[ -]ברק|רעננה|הרצליה|ראשון לציון|פתח תקווה|רחובות|קריית שדה בוקר|שדה בוקר|אור יהודה|לוד|מודיעין|ניו יורק|לונדון|New York|London|Oxford|Cambridge|Chicago|Boston|Philadelphia|Princeton|Berkeley|Los Angeles|San Francisco|Washington(?:, DC)?|Leiden|Berlin|Paris|Tübingen|Jerusalem|Tel Aviv|Haifa|Ramat Gan|Thousand Oaks|Hoboken|Abingdon|New Haven|Stanford|Baltimore|Ithaca|Toronto|Amsterdam)$/i;

// ---------------------------------------------------------------- helpers --

/** Positions of quote characters that open/close a quotation (skips Hebrew gershayim). */
function quoteSpans(s) {
  const spans = [];
  let open = -1;
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '"') continue;
    const prev = s[i - 1] || ' ';
    const next = s[i + 1] || ' ';
    const heb = /[א-ת]/;
    if (heb.test(prev) && heb.test(next)) continue; // gershayim inside a word
    if (open < 0) {
      if (/[\s(\[—–-]/.test(prev) || i === 0) open = i;
    } else {
      spans.push([open, i]);
      open = -1;
    }
  }
  return spans;
}

/** First quoted run in s: {before, inner, after} or null. */
function firstQuoted(s) {
  const spans = quoteSpans(s);
  if (!spans.length) return null;
  const [a, b] = spans[0];
  return { before: s.slice(0, a), inner: s.slice(a + 1, b), after: s.slice(b + 1), start: a };
}

/** Split at sentence boundaries (". ", "? ", "! "), skipping initials, abbreviations, quotes and brackets. */
export function splitSegments(s) {
  const out = [];
  const spans = quoteSpans(s);
  const inQuote = (i) => spans.some(([a, b]) => i > a && i < b);
  let depth = 0;
  let last = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '[') depth++;
    else if ((c === ')' || c === ']') && depth > 0) depth--;
    if (depth > 0 || inQuote(i)) continue;
    let end = -1;
    if (/[.?!]/.test(c) && s[i + 1] === ' ') end = i;
    else if (c === '"' && /[.?!]/.test(s[i - 1]) && s[i + 1] === ' ' && spans.some(([, b]) => b === i)) end = i;
    if (end < 0) continue;
    if (c === '.') {
      const word = s.slice(last, i).split(/[\s(]/).pop();
      if (/^[A-Z]$/.test(word)) continue; // initial
      if (ABBREVS.has(word.toLowerCase())) continue;
      if (/^\d+$/.test(word) && /^\d/.test(s.slice(i + 2))) continue;
    }
    out.push(s.slice(last, end + 1).trim());
    last = end + 2;
    i = end + 1;
  }
  if (last < s.length) out.push(s.slice(last).trim());
  return out.filter(Boolean);
}

/** Split on top-level commas (not inside quotes / brackets). */
function splitCommas(s) {
  const out = [];
  const spans = quoteSpans(s);
  let depth = 0;
  let last = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '[') depth++;
    else if ((c === ')' || c === ']') && depth > 0) depth--;
    else if (c === ',' && depth === 0 && !spans.some(([a, b]) => i > a && i < b)) {
      out.push(s.slice(last, i).trim());
      last = i + 1;
    }
  }
  out.push(s.slice(last).trim());
  return out.filter(Boolean);
}

/** Remove a final sentence period, but keep the period of a trailing initial ("Naomi S."). */
function dropSentencePeriod(s) {
  const t = (s || '').trim();
  if (/(?:^|[\s.])[A-Z]\.$/.test(t)) return t;
  return t.replace(/\.$/, '');
}

function stripFinal(s) {
  return (s || '').replace(/\s+$/, '').replace(/[.,;:]+$/, '').trim();
}

function unquoteTitle(s) {
  return stripFinal(s.replace(/^"|"$/g, '').trim().replace(/[.,]$/, ''));
}

/** Extract URL, DOI and access date from the line. */
function takeLinks(s) {
  const e = {};
  let t = s;
  const doiM = t.match(/(?:https?:\/\/)?(?:dx\.)?doi\.org\/(10\.\d{3,9}\/[^\s]+)|\bdoi:?\s*(10\.\d{3,9}\/[^\s]+)/i);
  if (doiM) {
    e.doi = (doiM[1] || doiM[2]).replace(/[.,;]+$/, '');
    t = t.replace(doiM[0], ' ');
  }
  const urlRe = /(?:https?:\/\/|www\.)[^\s<>]+/gi;
  let urls = t.match(urlRe);
  if (!urls) {
    const bare = t.match(/(?:^|\s)((?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s<>]*)\.?\s*(?:Accessed.*|נצפה.*)?$/i);
    if (bare) urls = [bare[1]];
  }
  if (urls) {
    let u = urls[urls.length - 1].replace(/[.,;]+$/, '');
    if (/\)$/.test(u) && !u.includes('(')) u = u.slice(0, -1);
    e.url = u;
    t = t.replace(urls[urls.length - 1], ' ');
  }
  // Access / retrieval dates.
  const DATE_FRAG = `([A-Za-z\\u05D0-\\u05EA]{3,9}\\.?\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}\\s+(?:ב-?)?[A-Za-z\\u05D0-\\u05EA]{3,9}\\.?\\s+\\d{4}|\\d{1,2}[./]\\d{1,2}[./]\\d{4}|\\d{4}-\\d{2}-\\d{2})`;
  const accRe = new RegExp(`(?:Accessed|Retrieved(?: on)?|Viewed|Last modified|Last updated|Consulted|נצפה(?: ב)?|אוחזר(?: ב)?|נדלה(?: ב)?|תאריך כניסה:?|תאריך אחזור:?|נבדק(?: ב)?)\\s*-?\\s*${DATE_FRAG}`, 'i');
  const am = t.match(accRe);
  if (am) {
    const d = parseDate(am[1].replace(/^(\d{1,2})\s+ב-?/, '$1 '));
    if (d) e.accessed = d;
    t = t.replace(am[0], ' ');
  }
  // Leftover "Retrieved from", "Available at" phrases.
  t = t.replace(/[,.]?\s*(?:Retrieved from|Retrieved|Available (?:at|from):?|Accessed|from|URL:?|DOI:?|אוחזר מ(?:תוך|-)?|נדלה מ(?:תוך|-)?|זמין ב(?:כתובת)?:?|מתוך:?|לקוח מ-?)\s*[.,]?\s*$/i, '');
  t = t.replace(/\s+([.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  t = t.replace(/[,]\s*$/, '').trim();
  if (t && !/[.?!"]$/.test(t)) t += '.';
  return { text: t, links: e };
}

function emptyEntry() {
  return {
    type: 'book', authors: [], authorRole: '', editors: [], editorRole: '', translators: [], translatorRole: '',
    etal: false, year: '', month: 0, day: 0, dateExtra: '', title: '', container: '', volume: '', issue: '',
    pages: null, edition: '', publisher: '', place: '', degree: '', institution: '', doi: '', url: '',
    accessed: null, originalYear: '', lang: 'en',
  };
}

function applyDate(e, text) {
  if (!text) return;
  const y = text.trim();
  if (isNoDate(y)) {
    e.year = '';
    e.noDate = true;
    return;
  }
  const d = parseDate(y);
  if (d) {
    e.year = d.year;
    e.month = d.month;
    e.day = d.day;
    if (d.extra) e.dateExtra = d.extra;
  } else e.year = y;
}

function isPublisherLike(s) {
  return /Press|Publish|Books|Verlag|Editions|Éditions|Brill|Routledge|Wiley|Springer|Elsevier|Sage|Palgrave|Blackwell|Mohr|Gruyter|Pearson|McGraw|Penguin|Random House|HarperCollins|University|Univ\.|הוצא|ספרי|ספרית|ספרים|מאגנס|עם עובד|כרמל|רסלינג|הקיבוץ המאוחד|ידיעות|כנרת|זמורה|מוסד ביאליק|יד יצחק בן-?צבי|ון ליר|דביר|שוקן|אוניברסיט|האוניברסיטה|מכון|מוסד|הוצאה|עליית הגג|מודן|אחיאסף|יבנה|מאגנס|כתר|נבו|בבל|אריה ניר|פרדס|סלע מאיר|אח/.test(s);
}

function parsePubInfo(s, e) {
  // "Place: Publisher, 2020" | "Place: Publisher" | "Publisher, 2020" | "ירושלים תש"ם"
  let t = stripFinal(s);
  const ym = t.match(new RegExp(`(?:,\\s*|\\s+)(${YEAR_ONLY})$`));
  if (ym) {
    if (!e.year) applyDate(e, ym[1]);
    t = t.slice(0, ym.index).trim();
  }
  const cm = t.match(/^([^:]{2,40}):\s*(.+)$/);
  if (cm && !/^https?/.test(t)) {
    e.place = cm[1].trim();
    e.publisher = cm[2].trim();
  } else if (KNOWN_PLACES.test(t)) e.place = t;
  else if (t) e.publisher = t;
}

function roleFromWord(w) {
  return (w || '').replace(/[().,]/g, '').trim();
}

// Remove a trailing editor/translator marker from an author string.
function stripAuthorRole(s) {
  let role = '';
  let kind = '';
  const t = s.replace(new RegExp(`(?:,\\s*|\\s*\\()(${ED_WORD}|${TRANS_WORD}|compilers?|comp\\.|ערכ(?:ו|ה)?)\\)?\\.?\\s*$`), (m, w) => {
    role = roleFromWord(w);
    kind = new RegExp(`^(?:${TRANS_WORD})$`).test(w) ? 'translators' : 'editors';
    return '';
  });
  return { text: t.trim(), role, kind };
}

/** Parse "In X (Eds.)" / "edited by X" etc. → editor names. */
function editorsFrom(s) {
  return parseDirectList(stripFinal(s)).names.filter((n) => !n.etal);
}

function finalizeLang(e) {
  const probe = [e.title, e.container, e.publisher, ...e.authors.map((a) => a.family || a.literal || '')].join(' ');
  e.lang = hasHebrew(e.title || probe) ? 'he' : 'en';
  return e;
}

// Parse a paren list such as "2nd ed., Vol. 2, pp. 12-34" or "R. Ginzburg, Trans."
function parseParenInfo(text, e) {
  const parts = text.split(/\s*;\s*/);
  for (const part of parts) {
    const role = part.match(new RegExp(`^(.*?),\\s*(${TRANS_WORD}|${ED_WORD})\\.?$`));
    if (role) {
      const names = parseDirectList(role[1]).names;
      if (new RegExp(`^(?:${TRANS_WORD})$`).test(role[2])) {
        e.translators = names;
        e.translatorRole = roleFromWord(role[2]);
      } else {
        e.editors = names;
        e.editorRole = roleFromWord(role[2]);
      }
      continue;
    }
    for (const bit of splitCommas(part)) {
      let m;
      if ((m = bit.match(/^(?:pp?\.|עמ'|עמודים|עמ)\s*(.+)$/i))) e.pages = parsePages(m[1]);
      else if ((m = bit.match(/^(?:Vols?\.|כרך|כרכים)\s*(.+)$/i))) e.volume = m[1].trim();
      else if (/\bed\.?$|edition|מהד'|מהדורה/i.test(bit)) e.edition = parseEdition(bit);
      else if ((m = bit.match(/^(?:No\.|חוברת|חוב')\s*(.+)$/i))) e.issue = m[1].trim();
      else if (/^\d+(?:\s*[-–]\s*\d+)?$/.test(bit)) e.pages = parsePages(bit);
    }
  }
}

// ------------------------------------------------------------------- APA --

function parseAPA(line) {
  const head = line.match(new RegExp(`^(.*?)\\s*\\((${YEAR_RX})((?:,\\s*[^)]*)?)\\)\\.\\s*(.*)$`));
  if (!head) return null;
  let [, authorStr, year, dateRest, rest] = head;
  authorStr = authorStr.trim();
  if (!rest.trim()) return null;
  if (/"/.test(authorStr.replace(/[א-ת]"[א-ת]/g, '')) || authorStr.length > 400) return null;
  const e = emptyEntry();
  applyDate(e, year + (dateRest || ''));
  let score = 0.8;

  const { text: links, links: L } = takeLinks(rest);
  Object.assign(e, L);
  rest = links;

  let noAuthorTitle = '';
  if (authorStr) {
    const roleM = authorStr.match(new RegExp(`^(.*?)\\s*\\((${ED_WORD}|${TRANS_WORD})\\)\\.?$`));
    let aStr = authorStr;
    if (roleM) {
      aStr = roleM[1];
      e.authorRole = roleFromWord(roleM[2]);
      e.authorsAreEditors = true;
    }
    aStr = aStr.replace(/[,;:\s]+$/, '');
    const { names, etal } = parseInvertedList(aStr);
    e.etal = etal;
    if (names.length && names.every((n) => n.given && isInitials(n.given))) score = 0.95;
    else if (names.length === 1 && names[0].literal) {
      const words = names[0].literal.split(/\s+/).length;
      if (words > 14) return null;
      score = 0.72;
    } else if (names.some((n) => n.literal)) score = 0.6;
    e.authors = names;
  }

  parseApaRest(rest, e);

  // "Title. (Year). Publisher." – no author, title first.
  if (e.authors.length === 1 && e.authors[0].literal && e.type === 'book' && !e.publisher && !e.url && !e.doi) {
    noAuthorTitle = e.authors[0].literal;
    e.publisher = e.title;
    e.title = noAuthorTitle;
    e.authors = [];
  }
  if (!e.title) return null;
  return { entry: finalizeLang(e), score };
}

function parseApaRest(rest, e) {
  let r = rest.trim();
  // (Original work published 1914)
  r = r.replace(/\s*\(\s*(?:Original work published|פורסם במקור(?: בשנת)?|יצא לאור לראשונה(?: בשנת)?|פורסם לראשונה(?: בשנת)?)\s*(\d{4})\s*\)\.?\s*$/i, (m, y) => {
    e.originalYear = y;
    return '';
  });

  // Thesis: "Title [Doctoral dissertation, University]. Database."
  let m = r.match(/^(.*?)\s*[\[(]((?:[^\])]*?)(?:dissertation|thesis|עבוד[הת]|דוקטור|מוסמך|תזה|מאסטר)[^\])]*)[\])]\.?\s*(.*)$/i);
  if (m) {
    e.type = 'thesis';
    e.title = stripFinal(m[1]);
    const inner = splitCommas(m[2]);
    e.degree = classifyDegree(inner[0]);
    e.institution = inner.slice(1).join(', ').trim();
    if (stripFinal(m[3])) e.publisher = stripFinal(m[3]);
    return;
  }

  // Chapter: "Title. In A. Editor (Ed.), Book (pp. 1–2). Publisher."
  m = r.match(/^(.*?[.?!])\s+(?:In|בתוך|ב:)[: ]\s*(.*)$/);
  if (m) {
    e.type = 'chapter';
    e.title = stripFinal(m[1]);
    let book = m[2];
    const ed = book.match(new RegExp(`^(.*?)\\s*\\((${ED_WORD})\\),\\s*(.*)$`));
    if (ed) {
      e.editors = editorsFrom(ed[1]);
      e.editorRole = roleFromWord(ed[2]);
      book = ed[3];
    }
    const paren = book.match(/^(.*?)\s*\(([^()]*(?:pp?\.|עמ'|עמודים|Vol\.|כרך|ed\.|מהד'|מהדורה)[^()]*)\)\s*\.?\s*(.*)$/i);
    if (paren) {
      e.container = stripFinal(paren[1]);
      parseParenInfo(paren[2], e);
      e.publisher = stripFinal(paren[3]);
    } else {
      const segs = splitSegments(book);
      e.container = stripFinal(segs[0] || '');
      e.publisher = stripFinal(segs.slice(1).join(' '));
    }
    return;
  }

  // Journal article: "Title. Journal, 12(3), 45–67."
  m = r.match(new RegExp(`^(.*?[.?!])\\s+([^.?!]*?),\\s*(${VOL})\\s*(?:\\(([^)]+)\\))?(?:,\\s*((?:Article|מאמר)\\s+\\S+|${PAGES}))?\\.?$`));
  if (m && !/^\d{4}$/.test(m[3])) {
    e.type = 'article';
    e.title = stripFinal(m[1]);
    e.container = stripFinal(m[2]);
    e.volume = m[3];
    e.issue = m[4] || '';
    if (m[5]) {
      if (/^(Article|מאמר)/.test(m[5])) e.articleNumber = m[5].replace(/^(Article|מאמר)\s+/, '');
      else e.pages = parsePages(m[5]);
    }
    return;
  }
  // Issue-only article: "Journal, (3), 45" is rare; newspaper with page: "Title. Haaretz, B1."
  m = r.match(new RegExp(`^(.*?[.?!])\\s+([^.?!]+?),\\s*(${PAGES})\\.?$`));
  if (m && (e.month || /[A-Z]\d/.test(m[3]))) {
    e.type = 'newspaper';
    e.title = stripFinal(m[1]);
    e.container = stripFinal(m[2]);
    e.pages = parsePages(m[3]);
    return;
  }

  // Book (with optional edition / volume / translator parenthetical)
  m = r.match(new RegExp(`^(.*?)\\s*\\(([^()]*?(?:ed\\.|edition|מהד'|מהדורה|Vols?\\.|כרך|${TRANS_WORD}|${ED_WORD})[^()]*)\\)\\s*(?:\\[[^\\]]*\\])?\\.\\s*(.*)$`));
  if (m) {
    e.type = 'book';
    e.title = stripFinal(m[1]);
    parseParenInfo(m[2], e);
    e.publisher = stripFinal(m[3]);
    return;
  }
  r = r.replace(/\s*\[[^\]]*\]/g, '');
  const segs = splitSegments(r);
  if (segs.length === 1) {
    e.title = stripFinal(segs[0]);
    e.type = e.url && !e.doi ? 'web' : 'book';
    return;
  }
  const title = segs.slice(0, -1).join(' ');
  const last = stripFinal(segs[segs.length - 1]);
  e.title = stripFinal(title);
  if (e.month || (e.url && !e.doi && !isPublisherLike(last))) {
    e.type = e.month && !e.url ? 'newspaper' : 'web';
    e.container = last;
  } else {
    e.type = 'book';
    e.publisher = last;
  }
}

function classifyDegree(s) {
  const t = (s || '').toLowerCase();
  if (/doctor|ph\.?\s?d|dissertation|דוקטור/.test(t)) return 'phd';
  if (/master|m\.?a\.?|mse?|מוסמך|מאסטר|thesis|תזה/.test(t)) return 'ma';
  return 'phd';
}

// ------------------------------------------------- author head (MLA/Chicago) --

/** Validate that s looks like an author list in "Family, Given" (first-inverted) form. */
function validAuthorHead(s) {
  const t = s.trim();
  if (!t || t.length > 250 || /\d{3,}/.test(t)) return false;
  if (/[:?!]/.test(t)) return false;
  if (quoteSpans(t).length) return false;
  if (splitSegments(t).length > 1) return false;
  const { names } = parseFirstInvertedList(stripAuthorRole(stripFinal(t)).text);
  if (!names.length) return false;
  return names.every((n) => (n.literal ? n.literal.split(/\s+/).length <= 8 : looksLikeName(n.family) && n.family.split(/\s+/).length <= 4 && (!n.given || n.given.split(/\s+/).length <= 4)));
}

/** Split "Authors. Rest" for MLA / Chicago lines. */
function splitAuthorHead(line) {
  const q = firstQuoted(line);
  if (q && q.before.trim() && validAuthorHead(q.before.replace(/\.\s*$/, ''))) {
    return { author: dropSentencePeriod(q.before.trim()), rest: line.slice(q.start) };
  }
  if (q && !q.before.trim()) return { author: '', rest: line };
  const segs = splitSegments(line);
  if (segs.length >= 3 || (segs.length === 2 && /^"/.test(segs[1]))) {
    const cand = dropSentencePeriod(segs[0]);
    if (validAuthorHead(cand)) return { author: cand, rest: segs.slice(1).join(' ') };
  }
  return { author: '', rest: line };
}

function applyAuthors(e, authorStr) {
  if (!authorStr) return;
  const { text, role, kind } = stripAuthorRole(dropSentencePeriod(authorStr.trim().replace(/[,;:\s]+$/, '')));
  const { names, etal } = parseFirstInvertedList(text);
  e.authors = names;
  e.etal = etal;
  if (role) {
    e.authorRole = role;
    if (kind === 'translators') e.authorsAreTranslators = true;
    else e.authorsAreEditors = true;
  }
}

// ------------------------------------------------------------------- MLA --

function parseMLA(line) {
  const { text, links } = takeLinks(line);
  const e = emptyEntry();
  Object.assign(e, links);
  const { author, rest } = splitAuthorHead(text);
  applyAuthors(e, author);
  let score = 0.5;
  let r = rest.trim();
  let elements;
  const q = /^"/.test(r) ? firstQuoted(r) : null;
  if (q && !/[.,?!]$/.test(q.inner.trim()) && !/^\s*[.,]/.test(q.after)) score -= 0.3;
  if (q) {
    e.title = unquoteTitle(q.inner);
    elements = mlaElements(q.after.replace(/^[\s.,]+/, ''));
    const first = elements[0];
    if (first && !classifyMla(first).kind) {
      e.container = stripFinal(first);
      elements.shift();
    }
  } else {
    const segs = splitSegments(r);
    e.title = stripFinal(segs.shift() || '');
    elements = mlaElements(segs.join(' '));
  }
  let sawYearComma = false;
  let pendingUniversity = '';
  for (const el of elements) {
    const c = classifyMla(el);
    switch (c.kind) {
      case 'vol': e.volume = c.value; score += 0.15; break;
      case 'issue': e.issue = c.value; score += 0.1; break;
      case 'pages': e.pages = parsePages(c.value); score += 0.1; break;
      case 'editors': e.editors = editorsFrom(c.value); score += 0.15; break;
      case 'translators': e.translators = editorsFrom(c.value); score += 0.1; break;
      case 'edition': e.edition = parseEdition(el); break;
      case 'date': if (!e.year) { applyDate(e, c.value); sawYearComma = true; } break;
      case 'degree': e.type = 'thesis'; e.degree = classifyDegree(el); if (pendingUniversity) e.institution = pendingUniversity; break;
      default:
        if (!e.publisher && !e.container && q) e.container = stripFinal(el);
        else if (!e.publisher) { e.publisher = stripFinal(el); pendingUniversity = e.publisher; }
        else e.publisher += ', ' + stripFinal(el);
    }
  }
  if (e.type === 'thesis' && e.institution && e.publisher === e.institution) e.publisher = '';
  if (sawYearComma) score += 0.1;
  if (author && sawYearComma && !/[.]\s+(?:In|בתוך)\s/.test(text) && !/[^\s,.]:\s+[^,]+,\s*\S+\.?\s*$/.test(stripFinal(text)) && /,\s*(?:\d{4}|[\u05D0-\u05EA]{1,3}"[\u05D0-\u05EA])\.?$/.test(stripFinal(text.replace(/\s*(?:https?:\/\/|www\.)\S+$/, '')) + '.') ) score += 0.08;
  if (/,\s*(?:vol\.|no\.|pp?\.|כרך|חוב')/.test(text)) score += 0.1;
  if (/:\s*[^\s]/.test(rest.replace(/https?:\/\/\S+/g, '')) && !/:\s*\d/.test(rest)) score -= 0.05; // Chicago-like "Place: Publisher"
  if (new RegExp(`\\((?:${YEAR_ONLY})\\)\\s*:`).test(text)) score -= 0.3;

  if (e.type !== 'thesis') {
    if (q) {
      if (e.volume || e.issue) e.type = 'article';
      else if (e.editors.length || (e.pages && e.publisher)) e.type = 'chapter';
      else if (e.url || e.month) e.type = e.url ? 'web' : 'newspaper';
      else if (e.pages) e.type = 'article';
      else e.type = 'web';
    } else e.type = 'book';
  }
  if (!e.title) return null;
  return { entry: finalizeLang(e), score: Math.min(score, 0.92) };
}

function mlaElements(s) {
  const segs = splitSegments(s.trim());
  const out = [];
  segs.forEach((seg) => splitCommas(stripFinal(seg)).forEach((x) => x && out.push(x)));
  // Re-join "edited by A, B, and C" lists and "May 3, 2020" dates that were split on commas.
  const merged = [];
  for (const el of out) {
    const prev = merged[merged.length - 1];
    if (prev && /^(?:edited|translated) by|^(?:בעריכת|תרגום|תרגם|תרגמה)/i.test(prev) && !/\sand\s|\sו[א-ת]/.test(prev) && /^(?:and\s+)?[A-Zא-ת][^\d]*$/.test(el) && !isPublisherLike(el) && looksLikeName(el.replace(/^and\s+/, ''))) {
      merged[merged.length - 1] = prev + ', ' + el;
    } else if (prev && /^[A-Za-z]{3,9}\.?\s+\d{1,2}$/.test(prev) && /^\d{4}$/.test(el)) {
      merged[merged.length - 1] = prev + ', ' + el;
    } else merged.push(el);
  }
  return merged;
}

function classifyMla(el) {
  const t = el.trim();
  let m;
  if ((m = t.match(/^(?:vol\.|volume|כרך)\s*(.+)$/i))) return { kind: 'vol', value: m[1] };
  if ((m = t.match(/^(?:no\.|issue|חוב'|חוברת|גיליון|גל')\s*(.+)$/i))) return { kind: 'issue', value: m[1] };
  if ((m = t.match(/^(?:pp?\.|עמ'|עמודים)\s*(.+)$/i))) return { kind: 'pages', value: m[1] };
  if ((m = t.match(/^(?:edited by|ed\. by|בעריכת|ערך|ערכה|ערכו)\s+(.+)$/i))) return { kind: 'editors', value: m[1] };
  if ((m = t.match(/^(?:translated by|trans\. by|תרגום(?: מ\S+)?:?|תרגם|תרגמה|תרגמו|בתרגום)\s+(.+)$/i))) return { kind: 'translators', value: m[1] };
  if (/^(?:\d+(?:st|nd|rd|th)|rev\.|revised|expanded|updated)\s+ed(?:\.|ition)?$|^(?:מהד'|מהדורה)/i.test(t)) return { kind: 'edition' };
  if (/dissertation|thesis|עבודת|עבודה לשם|דוקטור|מוסמך/i.test(t)) return { kind: 'degree' };
  const d = parseDate(t);
  if (d || isNoDate(t)) return { kind: 'date', value: t };
  return { kind: '' };
}

// --------------------------------------------------------------- Chicago --

function parseChicago(line, authorDate) {
  const { text, links } = takeLinks(line);
  const e = emptyEntry();
  Object.assign(e, links);
  let score = 0.5;
  let rest;
  if (authorDate) {
    const m = text.match(new RegExp(`^(.*?)\\.\\s+(${YEAR_ONLY})(?:[a-z])?\\.\\s+(.*)$`, 'i'));
    if (!m || !validAuthorHead(m[1])) return null;
    applyAuthors(e, m[1]);
    applyDate(e, m[2]);
    rest = m[3];
    score = 0.88;
  } else {
    const h = splitAuthorHead(text);
    applyAuthors(e, h.author);
    rest = h.rest;
    if (new RegExp(`^(.*?)\\.\\s+(${YEAR_ONLY})\\.\\s+`).test(text) && validAuthorHead(text.split('. ')[0])) score -= 0.3;
  }
  let r = rest.trim();
  const q = /^"/.test(r) ? firstQuoted(r) : null;
  if (q && !/[.,?!]$/.test(q.inner.trim()) && !/^\s*[.,]/.test(q.after)) score -= 0.3;
  if (q) {
    e.title = unquoteTitle(q.inner);
    let after = q.after.replace(/^[\s.,]+/, '');
    let m;
    if ((m = after.match(/^(?:In|בתוך|ב:)\s+(.*)$/))) {
      e.type = 'chapter';
      score += 0.2;
      const segs = splitSegments(m[1]);
      const bookPart = segs.shift() || '';
      parseChicagoBookPart(bookPart, e);
      // NB style may put pages in a following segment.
      const remain = [];
      for (const seg of segs) {
        const s = stripFinal(seg);
        if (/^\d+\s*[-–]\s*\d+$/.test(s) && !e.pages) e.pages = parsePages(s);
        else if (/^(?:edited by|בעריכת)/i.test(s)) e.editors = editorsFrom(s.replace(/^(?:edited by|בעריכת)\s+/i, ''));
        else remain.push(seg);
      }
      chicagoTail(remain, e);
    } else if ((m = after.match(/^((?:Ph\.?\s?D\.?|PhD|Doctoral|MA|M\.A\.|Master's)\s+(?:diss\.|dissertation|thesis)|(?:עבודת|עבודה לשם קבלת תואר)\s+[^,]+|תזה)\s*,\s*(.+)$/i))) {
      e.type = 'thesis';
      score += 0.25;
      e.degree = classifyDegree(m[1]);
      const parts = splitCommas(stripFinal(m[2]));
      const yi = parts.findIndex((p) => new RegExp(`^(?:${YEAR_ONLY})$`).test(p));
      if (yi >= 0) { if (!e.year) applyDate(e, parts[yi]); parts.splice(yi, 1); }
      e.institution = parts.join(', ');
    } else if ((m = after.match(new RegExp(`^(.*?)\\s+(${VOL})(?:,\\s*(?:no\\.|חוב'|חוברת|גיליון)\\s*(\\S+?))?\\s*\\(([^)]*)\\)\\s*(?::\\s*(${PAGES}))?\\.?\\s*$`))) && !authorDate) {
      e.type = 'article';
      score += 0.35;
      e.container = stripFinal(m[1]);
      e.volume = m[2];
      e.issue = m[3] || '';
      applyDate(e, m[4]);
      if (m[5]) e.pages = parsePages(m[5]);
    } else if ((m = after.match(new RegExp(`^(.*?)\\s+(${VOL})\\s*(?:\\(([^)]+)\\))?\\s*:\\s*(${PAGES})\\.?\\s*$`))) && authorDate) {
      e.type = 'article';
      score += 0.07;
      e.container = stripFinal(m[1]);
      e.volume = m[2];
      e.issue = m[3] || '';
      e.pages = parsePages(m[4]);
    } else {
      // Web page / newspaper: "Site. May 3, 2020." or "Site, May 3, 2020."
      const segs = splitSegments(after);
      const parts = [];
      segs.forEach((s) => splitCommas(stripFinal(s)).forEach((x) => parts.push(x)));
      const merged = [];
      parts.forEach((p) => {
        const prev = merged[merged.length - 1];
        if (prev && /^[A-Za-z]{3,9}\.?\s+\d{1,2}$/.test(prev) && /^\d{4}$/.test(p)) merged[merged.length - 1] = prev + ', ' + p;
        else merged.push(p);
      });
      for (const p of merged) {
        const cleanP = p.replace(/^(?:Last modified|Published|Updated|עודכן(?: לאחרונה)?|פורסם)\s+/i, '');
        const d = parseDate(cleanP);
        if (d && !e.month && (d.month || !e.year)) {
          if (!e.year || d.month) { e.year = d.year; e.month = d.month; e.day = d.day; }
        } else if (/^(?:pp?\.|עמ')/.test(p)) e.pages = parsePages(p);
        else if (!e.container) e.container = p;
      }
      e.type = e.url ? 'web' : (e.month ? 'newspaper' : 'web');
    }
  } else {
    const segs = splitSegments(r);
    e.title = stripFinal(segs.shift() || '');
    e.type = 'book';
    chicagoTail(segs, e);
    if (e.place) score += 0.3;
  }
  if (!e.title) return null;
  return { entry: finalizeLang(e), score: Math.min(score, 0.93) };
}

function parseChicagoBookPart(s, e) {
  const parts = splitCommas(stripFinal(s));
  const titleBits = [];
  let i = 0;
  for (; i < parts.length; i++) {
    if (/^(?:edited by|ed\. by|בעריכת|ערך|ערכה|ערכו|translated by|תרגום)\s/i.test(parts[i])) break;
    if (/^(?:\d+\s*[-–]\s*\d+|vol\.\s*\d+)$/i.test(parts[i]) && i > 0) break;
    titleBits.push(parts[i]);
  }
  e.container = titleBits.join(', ');
  for (; i < parts.length; i++) {
    const p = parts[i];
    let m;
    if ((m = p.match(/^(?:edited by|ed\. by|בעריכת|ערך|ערכה|ערכו)\s+(.+)$/i))) {
      let names = m[1];
      while (i + 1 < parts.length && /^(?:and\s+)?[A-Zא-ת]/.test(parts[i + 1]) && !/^\d/.test(parts[i + 1]) && looksLikeName(parts[i + 1].replace(/^and\s+/, '')) && !/^(?:translated|vol)/i.test(parts[i + 1])) {
        names += ', ' + parts[++i];
      }
      e.editors = editorsFrom(names);
    } else if ((m = p.match(/^(?:translated by|תרגום|תרגם|תרגמה)\s+(.+)$/i))) e.translators = editorsFrom(m[1]);
    else if ((m = p.match(/^(?:vol\.|כרך)\s*(.+)$/i))) e.volume = m[1];
    else if (/^\d+\s*[-–]\s*\d+$|^\d+$/.test(p)) e.pages = parsePages(p);
  }
}

function chicagoTail(segs, e) {
  for (const seg of segs) {
    const s = stripFinal(seg);
    let m;
    if (!s) continue;
    if (/^(?:\d+(?:st|nd|rd|th)|rev\.|revised|expanded)\s+ed(?:\.|ition)?$|^(?:מהד'|מהדורה)/i.test(s)) e.edition = parseEdition(s);
    else if ((m = s.match(/^(?:edited by|ed\. by|בעריכת|ערך|ערכה|ערכו)\s+(.+)$/i))) e.editors = editorsFrom(m[1]);
    else if ((m = s.match(/^(?:translated by|תרגום(?: מ\S+)?:?|תרגם|תרגמה|תרגמו)\s+(.+)$/i))) e.translators = editorsFrom(m[1]);
    else if ((m = s.match(/^(?:vol\.|כרך)\s*(.+)$/i))) e.volume = m[1];
    else if (new RegExp(`^(?:${YEAR_ONLY})$`).test(s)) { if (!e.year) applyDate(e, s); }
    else if ((m = s.match(/^(?:First published|Originally published|נדפס לראשונה|יצא לאור לראשונה)\s+(?:in\s+)?(\d{4})/i))) e.originalYear = m[1];
    else if (!e.publisher && !e.place) parsePubInfo(s, e);
    else if (!e.year && parseDate(s)) applyDate(e, s);
  }
}

// -------------------------------------------------------------- Bluebook --

function parseBluebook(line) {
  const { text, links } = takeLinks(line);
  const t = stripFinal(text);
  const e = emptyEntry();
  Object.assign(e, links);
  let tt = t;
  const thesisParen = tt.match(/^(.*\(\s*(?:\d{4})\s*\))\s*\(((?:Ph\.?D\.?|LL\.?M\.?|J\.?S\.?D\.?|M\.?A\.?|Master's|Doctoral)[^()]*)\)$/i);
  if (thesisParen) {
    tt = thesisParen[1];
    e.type = 'thesis';
    const bits = splitCommas(thesisParen[2]);
    e.degree = classifyDegree(bits[0]);
    e.institution = bits.slice(1).join(', ');
  }
  const endParen = tt.match(/^(.*?)\s*\(([^()]*?)\)$/);
  if (!endParen) return null;
  const inside = endParen[2].trim();
  const ym = inside.match(new RegExp(`(?:^|\\s|,)(${YEAR_ONLY}|(?:[A-Za-z\\u05D0-\\u05EA]{3,9}\\.?\\s+\\d{1,2},\\s+)?\\d{4})$`));
  if (!ym) return null;
  applyDate(e, ym[1]);
  const before = inside.slice(0, ym.index).replace(/,\s*$/, '').trim();
  if (before) {
    let m;
    if (/(?:dissertation|thesis|עבודת|עבודה לשם)/i.test(before)) {
      e.type = 'thesis';
      const bits = splitCommas(before);
      e.degree = classifyDegree(bits[0]);
      e.institution = bits.slice(1).join(', ');
    } else if (!/^\d+(?:st|nd|rd|th|d)\s+ed\.?$/.test(before) && ((m = before.match(/^(.*?)\s+eds?\.?$/i)) || (m = before.match(/^(.*?)\s+(?:עורך|עורכת|עורכים|עורכות)$/)))) e.editors = editorsFrom(m[1].replace(/,\s*\d+(?:st|nd|rd|th|d)\s+ed$/, ''));
    const ed = before.match(/(\d+)(?:st|nd|rd|th|d)\s+ed\.?|(?:מהדורה|מהד')\s*(\S+)/);
    if (ed) e.edition = ed[1] || parseEdition(ed[2]);
  }
  let main = endParen[1].trim();
  let score = 0.78;

  let author = '';
  let body = main;
  const q = firstQuoted(main);
  const heb = hasHebrew(main);
  if (q && q.before.trim()) {
    author = q.before.replace(/,\s*$/, '').trim();
    e.title = unquoteTitle(q.inner);
    body = q.after.replace(/^[\s,]+/, '');
  } else {
    const k = main.indexOf(', ');
    if (k > 0 && looksLikeName(main.slice(0, k).replace(/\s*&\s*.*$/, '')) && !/^\d/.test(main.slice(k + 2))) {
      author = main.slice(0, k);
      body = main.slice(k + 2);
      // Extra authors joined with "&" or ", ".
      while (/^[A-Z][\w.'-]*(?:\s+[A-Z][\w.'-]*){0,3},\s/.test(body) && /&|et al/.test(author + body.slice(0, 40)) && false) break;
    } else if (heb) {
      // Israeli style without commas: first two words are the author.
      const words = main.split(/\s+/);
      const n = words.length > 3 && /^(?:בן|בר|אבן|די|דה)$/.test(words[1]) ? 3 : 2;
      author = words.slice(0, n).join(' ');
      body = words.slice(n).join(' ');
      score = 0.6;
    } else return null;
  }
  if (!author || !looksLikeName(author.split(/\s*(?:&|,)\s*/)[0])) return null;
  const { names, etal } = parseDirectList(author);
  e.authors = names;
  e.etal = etal;

  let m;
  if (e.type === 'thesis') {
    if (!e.title) e.title = stripFinal(body);
  } else if ((m = body.match(/^(.*?),\s+(?:in|בתוך)\s+(.*?)\s+(\d+)(?:,\s*(\d+))?$/)) || (q && heb && e.editors.length && (m = (', in ' + body).match(/^(.*?),\s+in\s+(.*?)\s+(\d+)()$/)))) {
    e.type = 'chapter';
    if (!e.title) e.title = stripFinal(m[1]);
    e.container = m[2];
    e.pages = parsePages(m[3]);
  } else if (q && heb && (m = body.match(new RegExp(`^(.+?)\\s+(${VOL})\\s+(${PAGE})$`)))) {
    e.type = 'article';
    e.container = m[1];
    e.volume = m[2];
    e.pages = parsePages(m[3]);
    score += 0.1;
  } else if (q && heb && (m = body.match(new RegExp(`^(.+?)\\s+(${PAGE})$`))) && e.editors.length) {
    e.type = 'chapter';
    e.container = m[1];
    e.pages = parsePages(m[2]);
  } else if ((m = body.match(new RegExp(`^(?:(.*?),\\s+)?(${VOL})\\s+(.+?)\\s+(${PAGE})(?:,\\s*(${PAGES}))?$`))) && (m[1] || e.title)) {
    e.type = 'article';
    if (!e.title) e.title = stripFinal(m[1]);
    e.volume = m[2];
    e.container = m[3];
    e.pages = parsePages(m[4]);
    if (m[5]) e.pinpoint = m[5];
    score += 0.1;
  } else if (!e.title && (m = body.match(/^(.*?),\s+(.+)$/)) && (e.url || e.month)) {
    e.type = 'web';
    e.title = stripFinal(m[1]);
    e.container = stripFinal(m[2]);
  } else {
    e.type = 'book';
    const bm = body.match(new RegExp(`^(.*?)(?:\\s+(?:vol\\.|כרך)\\s*(\\S+))?(?:\\s+(\\d+))?$`, 'i'));
    if (!e.title) e.title = stripFinal(bm[1]);
    if (bm[2]) e.volume = bm[2];
    if (bm[3]) e.pages = parsePages(bm[3]);
    if (q && body) {
      e.type = e.url ? 'web' : 'article';
      e.container = stripFinal(body);
    }
    // A Bluebook book may put the volume before the author: handled loosely.
  }
  if (!e.title) return null;
  if (!/\(\s*[^)]*\d{4}\s*\)\.?$/.test(text)) score -= 0.2;
  return { entry: finalizeLang(e), score };
}

// ----------------------------------------------------- BIU Talmud Dept. --
// "תבורי, יוסף, פסח דורות: פרקים בתולדות ליל הסדר, תל-אביב: הקיבוץ המאוחד, 1996"
// "הנשקה, דוד, "קדושת ירושלים...", תרביץ, סט (תש"ס), עמ' 150–145"

const SUP_DIGITS = { '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

function biuYear(s, e) {
  const t = s.trim();
  let m = t.match(new RegExp(`^((?:${YEAR_ONLY}))([\\u00B9\\u00B2\\u00B3\\u2074-\\u2079])$`));
  if (m) { applyDate(e, m[1]); e.edition = SUP_DIGITS[m[2]]; return true; }
  m = t.match(/^([א-ת]{1,3}"[א-ת])\s*(\d)$/);
  if (m) { applyDate(e, m[1]); e.edition = m[2]; return true; }
  if (/^(?:חש"ד|חמוש"ד)$/.test(t)) { e.noDate = true; return true; }
  if (new RegExp(`^(?:${YEAR_ONLY})$`).test(t)) { applyDate(e, t); return true; }
  return false;
}

function parseBIU(line) {
  const { text, links } = takeLinks(line);
  const e = emptyEntry();
  Object.assign(e, links);
  const t = stripFinal(text);
  const segs = splitSegments(t);
  let score = segs.length > 1 ? 0.35 : 0.62;
  const parts = splitCommas(t);
  if (parts.length < 3) return null;

  // ---- authors
  let i = 0;
  const qi = parts.findIndex((p) => /^["']/.test(p) && quoteSpans(p).length);
  const isQuoted = (p) => /^"/.test(p) && /"$/.test(p) && quoteSpans(p).length > 0;
  if (qi > 0) {
    i = qi;
  } else if (parts.length >= 4 && looksLikeName(parts[0]) && parts[0].split(/\s+/).length <= 3 && looksLikeName(parts[1]) && isGivenPart(parts[1])) {
    i = 2;
  } else if (looksLikeName(parts[0]) && parts[0].split(/\s+/).length >= 2 && parts[0].split(/\s+/).length <= 4) {
    i = 1; // footnote order "יוסף תבורי, ..."
  }
  if (i > 0) {
    const aStr = parts.slice(0, i).join(', ');
    const { text: at, role, kind } = stripAuthorRole(aStr);
    const res = i === 1 && !at.includes(',') ? parseDirectList(at) : parseFirstInvertedList(at);
    e.authors = res.names;
    e.etal = res.etal;
    if (role) { e.authorRole = role; if (kind === 'editors') e.authorsAreEditors = true; else e.authorsAreTranslators = true; }
  }
  let rest = parts.slice(i);

  // ---- trailing pages
  const last = rest[rest.length - 1];
  let m = last.match(/^(?:עמ'|עמודים|pp?\.)\s*(.+)$/i);
  if (m) {
    e.pages = parsePages(m[1]);
    rest.pop();
    score += 0.08;
  }
  // "Vol. III (2000) pp. 95–121" packed in one element
  m = rest[rest.length - 1].match(/^(.*?)\s+(?:pp?\.|עמ')\s*(\S+)$/i);
  if (m && !e.pages) {
    e.pages = parsePages(m[2]);
    rest[rest.length - 1] = m[1];
  }

  if (isQuoted(rest[0])) {
    e.title = unquoteTitle(rest[0]);
    rest = rest.slice(1);
    const edIdx = rest.findIndex((p) => /\((?:בעריכת|ed\.|eds\.|edited by)\s/i.test(p));
    if (edIdx >= 0) {
      e.type = 'chapter';
      const joined = rest.slice(0, edIdx + 1).join(', ');
      // Editors may contain commas: take everything from "(בעריכת" to the matching ")".
      const all = rest.join(', ');
      const start = all.search(/\((?:בעריכת|ed\.|eds\.|edited by)\s/i);
      let depth = 0;
      let end = start;
      for (; end < all.length; end++) {
        if (all[end] === '(') depth++;
        else if (all[end] === ')' && --depth === 0) break;
      }
      e.container = stripFinal(all.slice(0, start));
      const inner = all.slice(start + 1, end).replace(/^(?:בעריכת|ed\.|eds\.|edited by)\s+/i, '');
      // "(בעריכת יוסף תבורי; ירושלים: אורחות, תשנ"ט)" packs publication data inside.
      const [edPart, pubPart] = inner.split(/\s*;\s*/);
      e.editors = editorsFrom(edPart);
      let after = splitCommas(all.slice(end + 1).replace(/^\s*,\s*/, ''));
      if (pubPart) after = [...splitCommas(pubPart), ...after];
      biuPubTail(after, e);
      score += 0.2;
      void joined;
    } else if (/(?:עבודת גמר|עבודה לשם קבלת תואר|dissertation|thesis|עבודת דוקטור)/i.test(rest.join(' '))) {
      biuThesis(rest, e);
      score += 0.15;
    } else {
      e.type = 'article';
      e.container = stripFinal(rest[0] || '');
      const volPart = rest.slice(1).join(', ');
      m = volPart.match(new RegExp(`^(?:(?:Vol\\.|כרך)\\s*)?(${VOL}|[IVXLC]+|\\d+[-–]\\d+)?(?:\\s*\\/\\s*(\\S+?))?\\s*(?:\\[([^\\]]+)\\])?\\s*\\(([^)]+)\\)$`, 'i'));
      if (m) {
        if (m[1]) e.volume = m[1];
        if (m[2]) e.issue = m[2];
        else if (m[3]) e.issue = m[3];
        const inner = m[4].trim();
        const d = parseDate(inner);
        if (d) applyDate(e, inner);
        else {
          const ym = inner.match(new RegExp(`(${YEAR_ONLY})$`));
          if (ym) { applyDate(e, ym[1]); e.dateExtra = inner.slice(0, ym.index).replace(/[,\s]+$/, ''); } else e.year = inner;
        }
        score += 0.2;
      } else if (volPart && parseDate(volPart)) {
        applyDate(e, volPart);
        e.type = e.url ? 'web' : 'newspaper';
        score += 0.1;
      } else if (volPart) {
        // e.g. "Rhetorik, 15" with no year
        if (/^\d+$/.test(volPart)) e.volume = volPart;
        else if (e.url) { e.type = 'web'; }
      } else if (e.url) e.type = 'web';
    }
  } else {
    // Book or thesis.
    if (/(?:עבודת גמר|עבודה לשם קבלת תואר|dissertation|thesis|עבודת דוקטור)/i.test(rest.join(' '))) {
      biuThesis(rest, e);
      score += 0.1;
    } else {
      e.type = 'book';
      // Find publication element: from the end, a year, then "Place: Publisher".
      let k = rest.length - 1;
      if (biuYear(rest[k], e)) k--;
      else {
        // "ירושלים: מאגנס תש"ס" or "רמת-גן תש"ס"
        const ym = rest[k].match(new RegExp(`^(.*?)\\s+((?:${YEAR_ONLY})\\d?)$`));
        if (ym) { biuYear(ym[2], e); rest[k] = ym[1]; }
      }
      const pubIdx = rest.findIndex((p, idx) => idx > 0 && idx <= k && (/^[^:]{2,40}:\s*\S/.test(p) || KNOWN_PLACES.test(p) || p === 'חמ"ד'));
      const tEnd = pubIdx > 0 ? pubIdx : k + 1;
      const titleParts = rest.slice(0, tEnd);
      // Edited-by / translated-by elements after the title.
      const tb = [];
      for (const p of titleParts) {
        let mm;
        if (tb.length && (mm = p.match(/^(?:בעריכת|ed\.|edited by)\s+(.+)$/i))) e.editors = editorsFrom(mm[1]);
        else if (tb.length && (mm = p.match(/^(?:תרגם|תרגמה|תרגום|trans\.|translated by)\s+(.+)$/i))) e.translators = editorsFrom(mm[1]);
        else if (tb.length && (mm = p.match(/^(?:כרך|vol\.)\s*(.+)$/i))) e.volume = mm[1];
        else if (tb.length && /^(?:מהד'|מהדורה)/.test(p)) e.edition = parseEdition(p);
        else tb.push(p);
      }
      e.title = tb.join(', ');
      if (pubIdx > 0) {
        for (const p of rest.slice(pubIdx, k + 1)) {
          if (p === 'חמ"ד') continue;
          if (!e.place && !e.publisher) parsePubInfo(p, e);
          else e.publisher = e.publisher ? `${e.publisher}, ${p}` : p;
        }
        score += 0.2;
      }
    }
  }
  if (!e.title) return null;
  if (!e.year && !e.noDate) score -= 0.15;
  return { entry: finalizeLang(e), score: Math.min(score, 0.9) };
}

/** "Given" or "Given and Given Family" (a co-author) — not a title fragment. */
function isGivenPart(p) {
  const words = p.trim().split(/\s+/);
  const m = p.match(/^(.*?)\s+(?:and|&|ו(?=[\u05D0-\u05EA]))\s*(.+)$/);
  if (!m) return words.length <= 3;
  const left = m[1].split(/\s+/).length;
  const right = m[2].split(/\s+/).length;
  return left <= 2 && right >= 2 && right <= 3;
}

function biuPubTail(after, e) {
  const items = after.map((s) => s.trim()).filter(Boolean);
  for (const p of items) {
    if (biuYear(p, e)) continue;
    const ym = p.match(new RegExp(`^(.*?)\\s+((?:${YEAR_ONLY})\\d?)$`));
    if (ym && !e.year) {
      biuYear(ym[2], e);
      if (!e.place && !e.publisher) parsePubInfo(ym[1], e);
      continue;
    }
    if (/^\(.*\)$/.test(p)) continue; // trailing notes "(קובץ לזכרו של ...)"
    if (!e.place && !e.publisher) parsePubInfo(p, e);
  }
}

function biuThesis(rest, e) {
  e.type = 'thesis';
  const di = rest.findIndex((p) => /(?:עבודת גמר|עבודה לשם קבלת תואר|dissertation|thesis|עבודת דוקטור)/i.test(p));
  e.title = stripFinal(rest.slice(0, di).join(', ').replace(/^"|"$/g, ''));
  e.degree = classifyDegree(/תואר השני|מוסמך|master|M\.A/i.test(rest[di]) ? 'ma' : 'phd');
  const tail = rest.slice(di + 1);
  if (tail.length && biuYear(tail[tail.length - 1], e)) tail.pop();
  e.institution = tail[0] || '';
  if (tail[1]) e.place = tail.slice(1).join(', ');
}

// ------------------------------------------------------------------ main --

const PARSERS = {
  apa: parseAPA,
  mla: parseMLA,
  chicago: (l) => parseChicago(l, false),
  'chicago-ad': (l) => parseChicago(l, true),
  bluebook: parseBluebook,
  'biu-talmud': parseBIU,
};

/** Extract italic runs (marked by I_OPEN/I_CLOSE) as plain strings. */
function italicRuns(s) {
  const out = [];
  const re = new RegExp(`${I_OPEN}([^${I_CLOSE}]*)${I_CLOSE}`, 'g');
  let m;
  while ((m = re.exec(s))) out.push(m[1].trim());
  return out;
}

/**
 * Parse one citation line.
 * @param {string} rawLine
 * @param {string} from 'auto' or a style id
 * @returns {{entry, style, score} | null}
 */
export function parseCitation(rawLine, from = 'auto') {
  const norm = normalize(rawLine);
  const runs = italicRuns(norm);
  const line = renderPlain(norm);
  if (!line) return null;
  const candidates = from === 'auto' ? STYLES : [from];
  let best = null;
  for (const style of candidates) {
    let res = null;
    try {
      res = PARSERS[style](line);
    } catch (err) {
      console.warn(`parser ${style} failed`, err);
    }
    if (!res) continue;
    res.score += completeness(res.entry) * 0.05;
    if (runs.length) res.score += italicAgreement(res.entry, runs) * 0.1;
    if (!best || res.score > best.score) best = { ...res, style };
  }
  if (best) {
    best.entry.raw = rawLine;
    best.entry.italics = runs;
  }
  return best;
}

function completeness(e) {
  const fields = ['title', 'year', 'container', 'publisher', 'volume', 'pages'];
  return fields.filter((f) => e[f] && (typeof e[f] !== 'object' || e[f].start)).length / fields.length + (e.authors.length ? 0.2 : 0);
}

/** How well the italic runs in the source match where the parser thinks titles are. */
function italicAgreement(e, runs) {
  const italicField = ['book', 'thesis', 'web'].includes(e.type) ? e.title : e.container;
  if (!italicField) return 0;
  const f = italicField.replace(/[.,]$/, '');
  return runs.some((r) => r.replace(/[.,]$/, '') === f || f.includes(r) && r.length > 3) ? 1 : -0.5;
}

export function detectStyleName(id) {
  return { apa: 'APA 7', mla: 'MLA 9', chicago: 'Chicago 17 (notes-bibliography)', 'chicago-ad': 'Chicago 17 (author-date)', bluebook: 'Bluebook', 'biu-talmud': 'BIU Talmud' }[id] || id;
}

export { splitCommas as _splitCommas, quoteSpans as _quoteSpans, isEtAl as _isEtAl };
