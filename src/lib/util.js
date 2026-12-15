// Shared helpers: text normalisation, language detection, dates, markers.

// Private-use characters mark italic runs inside strings.
export const I_OPEN = '\uE000';
export const I_CLOSE = '\uE001';
export const S_OPEN = '\uE002';
export const S_CLOSE = '\uE003';
export const LRM = '\u200E';

export const HEB = '\u0590-\u05FF\uFB1D-\uFB4F';
const HEB_RE = new RegExp(`[${HEB}]`);
const HEB_LETTER = '[א-ת]';
export const HEB_LETTER_RE = new RegExp(HEB_LETTER);

export function hasHebrew(s) {
  return HEB_RE.test(s || '');
}

export function sup(s) {
  return s ? S_OPEN + s + S_CLOSE : '';
}

export function italic(s) {
  return s ? I_OPEN + s + I_CLOSE : '';
}

export function stripMarkers(s) {
  return (s || '').replace(/[\uE000-\uE003]/g, '');
}

/** Normalise a pasted citation line. Keeps italic markers. */
export function normalize(line) {
  let s = line;
  s = s.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g, '');
  s = s.replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000\t]/g, ' ');
  // Hebrew punctuation → ASCII equivalents (gershayim/geresh).
  s = s.replace(/\u05F4/g, '"').replace(/\u05F3/g, "'");
  // Curly / typographic double quotes → straight.
  s = s.replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB\u2033]/g, '"');
  // Curly single quotes: apostrophes and single quotes.
  s = s.replace(/[\u2018\u2019\u201A\u201B\u2032\u00B4`]/g, "'");
  // Dashes.
  s = s.replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\u05BE]/g, (m) => (m === '\u05BE' || m === '\u2010' || m === '\u2011' ? '-' : m === '\u2014' || m === '\u2015' ? '\u2014' : '\u2013'));
  // Ellipsis.
  s = s.replace(/\u2026/g, '...');
  // Move italic markers off surrounding spaces and merge adjacent runs.
  s = s.replace(/\uE000(\s+)/g, '$1\uE000').replace(/(\s+)\uE001/g, '\uE001$1');
  s = s.replace(/\uE001(\s*)\uE000/g, '$1');
  s = s.replace(/\uE000\uE001/g, '');
  s = s.replace(/ {2,}/g, ' ').trim();
  // Remove list numbering: "1.", "1)", "[1]", bullets.
  s = s.replace(/^(?:\[\d{1,3}\]|\d{1,3}[.)](?=\s)|[\u2022\u00B7\u25AA\u25E6\-*])\s+/, '');
  return s.trim();
}

/** Clean a field value: trims spaces and stray punctuation at the edges. */
export function clean(s, { keepFinalPeriod = false } = {}) {
  if (s == null) return '';
  let t = String(s).replace(/\s+/g, ' ').trim();
  t = t.replace(/^[,;:.\s]+/, '');
  if (!keepFinalPeriod) t = t.replace(/[,;:\s]+$/, '').replace(/(?<![A-Z]|\bal|\bed|\bvol|\bno|\bJr|\bSr|\bInc|\bLtd|\bCo|\bCorp|\bSt)\.$/, '');
  else t = t.replace(/[,;:\s]+$/, '');
  return t.trim();
}

// ---------- Months ----------
const EN_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const EN_MONTH_NAMES = EN_MONTHS.map((m) => m[0].toUpperCase() + m.slice(1));
export const HE_MONTH_NAMES = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const HE_MONTH_ALIASES = { 'מרס': 3, 'מארס': 3, 'אוגוסט': 8, 'יונ': 6, 'יול': 7 };

export function monthIndex(word) {
  if (!word) return 0;
  const w = word.toLowerCase().replace(/[.,]/g, '').replace(/^ב-?(?=[א-ת])/, '');
  if (/^[a-z]+$/.test(w) && w.length >= 3) {
    return EN_MONTHS.findIndex((m) => m === w || m.startsWith(w)) + 1;
  }
  const hi = HE_MONTH_NAMES.indexOf(w);
  if (hi >= 0) return hi + 1;
  return HE_MONTH_ALIASES[w] || 0;
}

const MONTH_WORD = `(?:[A-Za-z]{3,9}\\.?|ב?-?[א-ת]{3,7})`;

/**
 * Parse a free-form date fragment ("May 3, 2020", "3 May 2020", "2020, May 3",
 * "3 במאי 2020", "2020, דצמבר 17"). Returns {year, month, day} or null.
 */
export function parseDate(text) {
  if (!text) return null;
  const s = text.trim().replace(/[.,]$/, '');
  let m;
  // ISO
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return { year: m[1], month: +m[2], day: +m[3] };
  // 2020, May 3  |  2020, דצמבר 17
  if ((m = s.match(new RegExp(`^(\\d{4}[a-z]?),\\s*(${MONTH_WORD})(?:\\s+(\\d{1,2})(?:[-\u2013]\\d{1,2})?)?$`)))) {
    const mo = monthIndex(m[2]);
    if (mo) return { year: m[1], month: mo, day: m[3] ? +m[3] : 0 };
    // seasons etc: keep raw
    return { year: m[1], month: 0, day: 0, extra: m[2] + (m[3] ? ' ' + m[3] : '') };
  }
  // May 3, 2020
  if ((m = s.match(new RegExp(`^(${MONTH_WORD})\\s+(\\d{1,2}),?\\s+(\\d{4})$`)))) {
    const mo = monthIndex(m[1]);
    if (mo) return { year: m[3], month: mo, day: +m[2] };
  }
  // 3 May 2020 | 3 במאי 2020 | 3 ב-מאי 2020
  if ((m = s.match(new RegExp(`^(\\d{1,2})\\s+(${MONTH_WORD})\\s+(\\d{4})$`)))) {
    const mo = monthIndex(m[2]);
    if (mo) return { year: m[3], month: mo, day: +m[1] };
  }
  // May 2020
  if ((m = s.match(new RegExp(`^(${MONTH_WORD})\\s+(\\d{4})$`)))) {
    const mo = monthIndex(m[1]);
    if (mo) return { year: m[2], month: mo, day: 0 };
  }
  if ((m = s.match(/^(\d{4}[a-z]?)$/))) return { year: m[1], month: 0, day: 0 };
  // d/m/yyyy or d.m.yyyy (Israeli order)
  if ((m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/))) return { year: m[3], month: +m[2], day: +m[1] };
  return null;
}

/** A year token: 2020, 2020a, תש"ם, n.d., ח"ת, ללא תאריך, in press, בדפוס. */
export const YEAR_RX = `(?:1[5-9]\\d\\d|20\\d\\d)[a-z]?|n\\.\\s?d\\.|ללא תאריך|ח"ת|ת"ת|ל"ת|in press|בדפוס|[א-ת]{1,3}"[א-ת]`;

export function isNoDate(y) {
  return !y || /^(n\.\s?d\.?|ללא תאריך|ח"ת|ת"ת|ל"ת)$/.test(y);
}

// ---------- Pages ----------
export function parsePages(s) {
  if (!s) return null;
  const t = s.replace(/^(?:pp?\.|עמ'|עמודים|עמוד|ע'|at)\s*/i, '').replace(/\.$/, '').trim();
  const HN = '[א-ת]{1,4}(?:"[א-ת])?';
  const hm = t.match(new RegExp(`^(${HN})\\s*[-\u2013]\\s*(${HN})$`));
  if (hm) return { start: hm[1], end: hm[2] };
  if (new RegExp(`^${HN}$`).test(t)) return { start: t, end: '' };
  const m = t.match(/^([A-Za-zא-ת]?\d+[A-Za-z]?)\s*[-\u2013]\s*([A-Za-zא-ת]?\d+[A-Za-z]?)$/);
  if (m) {
    let [a, b] = [m[1], m[2]];
    // Hebrew text often stores ranges in visual (reversed) order.
    if (/^\d+$/.test(a) && /^\d+$/.test(b)) {
      if (+a > +b && b.length === a.length) [a, b] = [b, a];
      else if (+a > +b && b.length < a.length) b = a.slice(0, a.length - b.length) + b; // 123-45 \u2192 123-145
    }
    return { start: a, end: b };
  }
  if (/^[A-Za-zא-ת]?\d+[A-Za-z]?$/.test(t)) return { start: t, end: '' };
  if (/^[\dA-Za-zא-ת,\s\u2013-]+$/.test(t)) return { start: t, end: '' };
  return null;
}

export function hasPages(p) {
  return !!(p && p.start);
}

export function isRange(p) {
  return !!(p && p.start && p.end);
}

// ---------- Ordinals / editions ----------
const EN_ORD_WORDS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
const HE_ORD_WORDS = { 'ראשונה': 1, 'שנייה': 2, 'שניה': 2, 'שלישית': 3, 'רביעית': 4, 'חמישית': 5, 'שישית': 6, 'שביעית': 7, 'שמינית': 8, 'תשיעית': 9, 'עשירית': 10 };
const HE_LETTER_NUM = { 'א': 1, 'ב': 2, 'ג': 3, 'ד': 4, 'ה': 5, 'ו': 6, 'ז': 7, 'ח': 8, 'ט': 9, 'י': 10 };

/** "2nd ed." / "2d ed." / "מהד' 2" / "מהדורה שנייה" / "Rev. ed." → "2" or raw text. */
export function parseEdition(s) {
  if (!s) return '';
  let t = s.trim().replace(/[.,;]$/, '');
  t = t.replace(/\b(?:ed|edn|edition)\.?$/i, '').replace(/^(?:מהדורה|מהד')\s*/, '').replace(/\s*(?:מהדורה|מהד')$/, '').trim();
  let m;
  if ((m = t.match(/^(\d+)\s*(?:st|nd|rd|th|d)?$/i))) return m[1];
  if (EN_ORD_WORDS[t.toLowerCase()]) return String(EN_ORD_WORDS[t.toLowerCase()]);
  const first = t.split(/\s+/)[0];
  if (HE_ORD_WORDS[first]) return String(HE_ORD_WORDS[first]) + (t.includes(' ') ? ' ' + t.split(/\s+/).slice(1).join(' ') : '');
  if ((m = t.match(/^([א-י])'(\s.*)?$/))) return String(HE_LETTER_NUM[m[1]]) + (m[2] || '');
  return t;
}

export function enOrdinal(n, bluebook = false) {
  const x = +n;
  if (!Number.isFinite(x) || String(n).trim() !== String(x)) return String(n);
  const mod100 = x % 100;
  if (mod100 >= 11 && mod100 <= 13) return x + 'th';
  const last = x % 10;
  if (last === 1) return x + 'st';
  if (last === 2) return x + (bluebook ? 'd' : 'nd');
  if (last === 3) return x + (bluebook ? 'd' : 'rd');
  return x + 'th';
}

// ---------- Title capitalisation ----------
const MINOR = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'as', 'at', 'by', 'in', 'of', 'off', 'on', 'per', 'to', 'up', 'via', 'vs', 'vs.', 'from', 'into', 'onto', 'with', 'over', 'than', 'upon']);

/** Title Case (Chicago/MLA): lowercase minor words except first/last/after colon. */
export function toTitleCase(title) {
  if (!title || hasHebrew(title)) return title;
  const words = title.split(/(\s+)/);
  const idx = words.map((w, i) => (/\S/.test(w) ? i : -1)).filter((i) => i >= 0);
  const firstI = idx[0];
  const lastI = idx[idx.length - 1];
  let afterColon = false;
  return words
    .map((w, i) => {
      if (!/\S/.test(w)) return w;
      const forceCap = i === firstI || i === lastI || afterColon;
      afterColon = /[:?!\u2014]$/.test(w);
      const core = w.replace(/^[^A-Za-z]+|[^A-Za-z.]+$/g, '');
      if (!core) return w;
      if (/[A-Z].*[A-Z]|\d|\.[a-z]/.test(core) || /[a-z][A-Z]/.test(core)) return w; // acronyms, iPhone, URLs
      if (!forceCap && MINOR.has(core.toLowerCase())) return w.replace(core, core.toLowerCase());
      return w.replace(/[A-Za-z]/, (c) => c.toUpperCase()).replace(/-([a-z])/g, (m, c) => '-' + c.toUpperCase());
    })
    .join('');
}

/** Sentence case (APA): keeps acronyms and capitalised words after a colon. */
export function toSentenceCase(title) {
  if (!title || hasHebrew(title)) return title;
  const words = title.split(/(\s+)/);
  let first = true;
  let afterColon = false;
  return words
    .map((w) => {
      if (!/\S/.test(w)) return w;
      const keepCap = first || afterColon;
      first = false;
      afterColon = /[:?!\u2014]$/.test(w) || (/[a-z0-9]\.$/i.test(w) && !/^(?:[A-Z]|vol|no|pp?|ed|eds|vs|e\.g|i\.e)\.$/i.test(w));
      const core = w.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
      if (!core) return w;
      if (/[A-Z].*[A-Z]/.test(core) || /\d/.test(core) || /[a-z][A-Z]/.test(core)) return w; // acronyms
      if (core === 'I' || /^I'/.test(core)) return w;
      if (keepCap) return w.replace(/[A-Za-z]/, (c) => c.toUpperCase());
      return w.replace(core, core[0].toLowerCase() + core.slice(1));
    })
    .join('');
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** Ensure a string ends with terminal punctuation (adds "." unless it ends with .?!). */
export function endPunct(s, mark = '.') {
  const t = s.replace(/\s+$/, '');
  const visible = stripMarkers(t);
  if (/[.?!]["\u201D']?$/.test(visible)) return t;
  return t + mark;
}

/** Remove a trailing period from a fragment (before adding our own punctuation). */
export function dropFinalPeriod(s) {
  return (s || '').replace(/\.$/, '');
}
