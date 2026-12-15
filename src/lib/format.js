// Formatters: entry object → citation string in the target style.
// Italic runs are wrapped with italic(), superscripts with sup(); render.js
// turns those markers into HTML or plain text.

import {
  italic, sup, LRM, EN_MONTH_NAMES, HE_MONTH_NAMES, enOrdinal, toTitleCase,
  toSentenceCase, endPunct, hasPages, isRange, stripMarkers,
} from './util.js';
import { nameInverted, nameDirect, initials, isInitials } from './names.js';

// ---------------------------------------------------------------- terms --

const T = {
  en: {
    and: 'and', amp: '&', etal: 'et al.', ed: 'Ed.', eds: 'Eds.', trans: 'Trans.', in: 'In', pp: 'pp.', p: 'p.',
    vol: 'Vol.', nd: 'n.d.', editedBy: 'edited by', EditedBy: 'Edited by', translatedBy: 'translated by',
    TranslatedBy: 'Translated by', no: 'no.', accessed: 'Accessed', phd: 'PhD diss.', ma: "Master's thesis",
    origPub: 'Original work published', editor: 'editor', editors: 'editors', translator: 'translator',
  },
  he: {
    and: 'ו', amp: 'ו', etal: 'ואחרים', ed: 'עורך', eds: 'עורכים', trans: 'מתרגם', in: 'בתוך', pp: "עמ'", p: "עמ'",
    vol: 'כרך', nd: 'ללא תאריך', editedBy: 'בעריכת', EditedBy: 'בעריכת', translatedBy: 'תרגום',
    TranslatedBy: 'תרגם', no: "חוב'", accessed: 'נצפה ב-', phd: 'עבודת דוקטור', ma: 'עבודת מוסמך',
    origPub: 'פורסם במקור בשנת', editor: 'עורך', editors: 'עורכים', translator: 'מתרגם',
  },
};

const MLA_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

function ltr(s, lang) {
  return lang === 'he' && /^[\d(]/.test(s) ? LRM + s : s;
}

function pagesStr(p, lang, { hyphen = false } = {}) {
  if (!hasPages(p)) return '';
  const dash = hyphen ? '-' : '–';
  return ltr(isRange(p) ? `${p.start}${dash}${p.end}` : p.start, lang);
}

function pagesLabel(p, lang, longLabel = true) {
  const t = T[lang];
  if (!hasPages(p)) return '';
  if (lang === 'he') return `${t.pp} ${pagesStr(p, lang)}`;
  return `${isRange(p) || !longLabel ? t.pp : t.p} ${pagesStr(p, lang)}`;
}

function heEdition(ed) {
  return `מהד' ${ed}`;
}

function enEdition(ed, bluebook = false) {
  if (/^\d+$/.test(ed)) return `${enOrdinal(ed, bluebook)} ed.`;
  return /ed\.?$/i.test(ed) ? ed : `${ed} ed.`;
}

function editionStr(e, lang, bluebook = false) {
  if (!e.edition) return '';
  return lang === 'he' ? heEdition(e.edition) : enEdition(e.edition, bluebook);
}

/** Join a list with commas and a final conjunction. Hebrew attaches "ו" to the last item. */
function joinList(items, lang, { conj = 'and', serial = true } = {}) {
  const n = items.length;
  if (n === 0) return '';
  if (n === 1) return items[0];
  if (lang === 'he') {
    const last = items[n - 1];
    const vav = /^[A-Za-z0-9"']/.test(last) ? 'ו-' : 'ו';
    return items.slice(0, -1).join(', ') + ' ' + vav + last;
  }
  if (n === 2) return `${items[0]}${conj === '&' && serial ? ',' : ''} ${conj} ${items[1]}`;
  return items.slice(0, -1).join(', ') + `${serial ? ',' : ''} ${conj} ` + items[n - 1];
}

function enDate(e, { mla = false, monthFirst = true } = {}) {
  if (!e.year) return '';
  if (!e.month) return e.year;
  const m = mla ? MLA_MONTHS[e.month - 1] : EN_MONTH_NAMES[e.month - 1];
  if (monthFirst) return e.day ? `${m} ${e.day}, ${e.year}` : `${m} ${e.year}`;
  return e.day ? `${e.day} ${m} ${e.year}` : `${m} ${e.year}`;
}

function heDate(e) {
  if (!e.year) return '';
  if (!e.month) return e.year;
  const m = HE_MONTH_NAMES[e.month - 1];
  return e.day ? `${e.day} ב${m} ${e.year}` : `${m} ${e.year}`;
}

function dateText(e, lang, opts) {
  return lang === 'he' ? heDate(e) : enDate(e, opts);
}

function accessedText(d, lang, opts) {
  if (!d) return '';
  return lang === 'he' ? heDate(d) : enDate(d, opts);
}

function doiUrl(e) {
  if (e.doi) return `https://doi.org/${e.doi}`;
  return e.url || '';
}

function quoteTitle(title, lang, trailing = '') {
  // English: punctuation inside the quotes; Hebrew: outside.
  if (lang === 'he') return `"${title}"${trailing}`;
  if (trailing && /[?!]$/.test(title)) return `“${title}”`;
  return `“${title}${trailing}”`;
}

function caseTitle(title, mode, opts) {
  if (!opts.adjustCase || !title) return title;
  return mode === 'sentence' ? toSentenceCase(title) : toTitleCase(title);
}

function roleWord(e, lang, kind, plural) {
  // Keep a Hebrew gendered role the user wrote (עורכת / מתרגמת) when it fits.
  const t = T[lang];
  const stored = kind === 'ed' ? (e.authorsAreEditors ? e.authorRole : e.editorRole) : (e.authorsAreTranslators ? e.authorRole : e.translatorRole);
  if (lang === 'he' && /^[א-ת]+$/.test(stored || '')) {
    if (kind === 'ed') return plural ? (/ות$/.test(stored) ? stored : 'עורכים') : (/(ת|ך)$/.test(stored) && !/ים$/.test(stored) ? stored : 'עורך');
    return plural ? 'מתרגמים' : (stored === 'מתרגמת' ? 'מתרגמת' : 'מתרגם');
  }
  if (kind === 'ed') return plural ? t.eds : t.ed;
  return t.trans;
}

// ------------------------------------------------------------------- APA --

function apaNames(names, lang, etal) {
  const list = names.map((n) => nameInverted(n, { useInitials: true }));
  if (list.length === 0) return '';
  if (list.length >= 21) {
    return list.slice(0, 19).join(', ') + ', . . . ' + list[list.length - 1];
  }
  let out;
  if (lang === 'he') out = joinList(list, 'he');
  else out = list.length === 2 ? `${list[0]}, & ${list[1]}` : joinList(list, 'en', { conj: '&' });
  if (etal) out += lang === 'he' ? ' ואחרים' : ', et al.';
  return out;
}

function apaDirectNames(names, lang) {
  const list = names.map((n) => nameDirect(n, { useInitials: true }));
  if (lang === 'he') return joinList(list, 'he');
  if (list.length === 2) return `${list[0]} & ${list[1]}`;
  return joinList(list, 'en', { conj: '&' });
}

function apaDate(e, lang) {
  if (!e.year) return `(${T[lang].nd})`;
  let d = e.year;
  if (e.month) {
    const m = lang === 'he' ? HE_MONTH_NAMES[e.month - 1] : EN_MONTH_NAMES[e.month - 1];
    d += `, ${m}${e.day ? ' ' + e.day : ''}`;
  } else if (e.dateExtra) d += `, ${e.dateExtra}`;
  return `(${d})`;
}

function formatAPA(e, opts) {
  const lang = e.lang;
  const t = T[lang];
  const parts = [];
  const title = ['article', 'chapter', 'newspaper'].includes(e.type) || true ? caseTitle(e.title, 'sentence', opts) : e.title;

  let titleBlock;
  const bookParen = [];
  if (e.type === 'book' || e.type === 'web' || e.type === 'thesis') {
    if (e.edition) bookParen.push(lang === 'he' ? heEdition(e.edition) : enEdition(e.edition));
    if (e.volume && e.type === 'book') bookParen.push(`${t.vol} ${ltr(e.volume, lang)}`);
  }
  const contributorParen = [];
  if (e.translators.length && !e.authorsAreTranslators) contributorParen.push(`${apaDirectNames(e.translators, lang)}, ${roleWord(e, lang, 'tr', e.translators.length > 1)}`);
  if (e.editors.length && e.type !== 'chapter' && !e.authorsAreEditors) contributorParen.push(`${apaDirectNames(e.editors, lang)}, ${roleWord(e, lang, 'ed', e.editors.length > 1)}`);

  switch (e.type) {
    case 'article':
    case 'newspaper': {
      titleBlock = endPunct(title);
      break;
    }
    case 'chapter':
      titleBlock = endPunct(title);
      break;
    case 'thesis': {
      const deg = lang === 'he'
        ? (e.degree === 'ma' ? 'עבודה לשם קבלת תואר מוסמך' : 'עבודה לשם קבלת תואר דוקטור')
        : (e.degree === 'ma' ? "Master's thesis" : 'Doctoral dissertation');
      titleBlock = italic(title) + (bookParen.length ? ` (${bookParen.join(', ')})` : '') + ` [${deg}${e.institution ? ', ' + e.institution : ''}].`;
      break;
    }
    default: {
      let s = italic(title);
      if (bookParen.length) s += ` (${bookParen.join(', ')})`;
      if (contributorParen.length) s += ` (${contributorParen.join('; ')})`;
      titleBlock = endPunct(s);
    }
  }

  // Author element (or title moved to author position).
  if (e.authors.length) {
    let a = apaNames(e.authors, lang, e.etal);
    if (e.authorsAreEditors) a += ` (${roleWord(e, lang, 'ed', e.authors.length > 1)})`;
    else if (e.authorsAreTranslators) a += ` (${roleWord(e, lang, 'tr', e.authors.length > 1)})`;
    parts.push(lang === 'he' && /['"]$/.test(a) ? a : endPunct(a));
    parts.push(apaDate(e, lang) + '.');
    parts.push(titleBlock);
  } else {
    parts.push(titleBlock);
    parts.push(apaDate(e, lang) + '.');
  }

  switch (e.type) {
    case 'article': {
      let s = italic(e.container);
      if (e.volume) s += ', ' + ltr(italic(e.volume) + (e.issue ? `(${e.issue})` : ''), lang);
      else if (e.issue) s += `, (${e.issue})`;
      if (e.articleNumber) s += lang === 'he' ? `, מאמר ${e.articleNumber}` : `, Article ${e.articleNumber}`;
      else if (hasPages(e.pages)) s += ', ' + pagesStr(e.pages, lang);
      parts.push(s + '.');
      break;
    }
    case 'newspaper': {
      let s = italic(e.container);
      if (hasPages(e.pages)) s += ', ' + pagesStr(e.pages, lang);
      if (s) parts.push(s + '.');
      break;
    }
    case 'chapter': {
      let s = t.in + ' ';
      if (e.editors.length) s += `${apaDirectNames(e.editors, lang)} (${roleWord(e, lang, 'ed', e.editors.length > 1)}), `;
      s += italic(e.container);
      const paren = [];
      if (e.edition) paren.push(lang === 'he' ? heEdition(e.edition) : enEdition(e.edition));
      if (e.volume) paren.push(`${t.vol} ${e.volume}`);
      if (hasPages(e.pages)) paren.push(pagesLabel(e.pages, lang));
      if (paren.length) s += ` (${paren.join(', ')})`;
      parts.push(s + '.');
      if (e.publisher) parts.push(endPunct(e.publisher));
      break;
    }
    case 'web':
      if (e.container && !e.authors.some((a) => a.literal === e.container)) parts.push(endPunct(e.container));
      break;
    case 'thesis':
      if (e.publisher) parts.push(endPunct(e.publisher));
      break;
    default:
      if (e.publisher && !e.authors.some((a) => a.literal === e.publisher)) parts.push(endPunct(e.publisher));
  }
  const link = doiUrl(e);
  if (link) parts.push(link);
  if (e.originalYear) parts.push(`(${t.origPub} ${e.originalYear})`);
  return parts.join(' ');
}

// ------------------------------------------------------------------- MLA --

function mlaNames(names, lang, etal) {
  if (!names.length) return '';
  const first = nameInverted(names[0]);
  if (names.length >= 3 || etal) return `${first}, ${T[lang].etal}`;
  if (names.length === 1) return first;
  const second = nameDirect(names[1]);
  return lang === 'he' ? `${first} ו${second}` : `${first}, and ${second}`;
}

function formatMLA(e, opts) {
  const lang = e.lang;
  const t = T[lang];
  const parts = [];
  if (e.authors.length) {
    let a = mlaNames(e.authors, lang, e.etal);
    const plural = e.authors.length > 1 || e.etal;
    if (e.authorsAreEditors) a += `, ${plural ? t.editors : t.editor}`;
    else if (e.authorsAreTranslators) a += `, ${t.translator}`;
    parts.push(endPunct(a));
  }
  const title = caseTitle(e.title, 'title', opts);
  const container = e.container;
  const quoted = ['article', 'chapter', 'web', 'newspaper'].includes(e.type);
  if (quoted) parts.push(quoteTitle(endPunct(title).replace(/\.$/, lang === 'he' ? '' : '.'), lang, lang === 'he' ? '.' : ''));
  else parts.push(endPunct(italic(title)));

  // Container elements, comma separated.
  const els = [];
  if (quoted && container) els.push(italic(container));
  if (e.editors.length && !e.authorsAreEditors) {
    const ed = e.editors.length > 2 ? `${nameDirect(e.editors[0])} ${t.etal}` : joinList(e.editors.map((n) => nameDirect(n)), lang);
    els.push(`${t.editedBy} ${ed}`);
  }
  if (e.translators.length && !e.authorsAreTranslators) els.push(`${t.translatedBy} ${joinList(e.translators.map((n) => nameDirect(n)), lang)}`);
  if (e.edition) els.push(editionStr(e, lang));
  if (e.volume) els.push(`${lang === 'he' ? 'כרך' : 'vol.'} ${e.volume}`);
  if (e.issue) els.push(`${t.no} ${e.issue}`);
  if (e.type === 'thesis') {
    if (e.year) parts.push(e.year + '.');
    const deg = lang === 'he' ? (e.degree === 'ma' ? 'עבודת מוסמך' : 'עבודת דוקטור') : (e.degree === 'ma' ? 'MA thesis' : 'PhD dissertation');
    els.push(...[e.institution || e.publisher, deg].filter(Boolean));
  } else {
    if (e.publisher && !(e.authors.length === 1 && e.authors[0].literal === e.publisher)) els.push(e.publisher);
    const d = dateText(e, lang, { mla: true, monthFirst: false });
    if (d) els.push(lang === 'he' ? ltr(d, lang) : d);
    if (hasPages(e.pages)) els.push(pagesLabel(e.pages, lang));
  }
  const link = e.doi ? `https://doi.org/${e.doi}` : (e.url || '').replace(/^https?:\/\//, '');
  if (link) els.push(link);
  if (els.length) parts.push(endPunct(els.join(', ')));
  if (e.accessed && !e.doi) parts.push(`${t.accessed}${lang === 'he' ? '' : ' '}${accessedText(e.accessed, lang, { mla: true, monthFirst: false })}.`);
  return parts.join(' ');
}

// --------------------------------------------------------------- Chicago --

function chicagoNames(names, lang, etal) {
  if (!names.length) return '';
  let list = names.map((n, i) => (i === 0 ? nameInverted(n) : nameDirect(n)));
  if (list.length > 10) return list.slice(0, 7).join(', ') + `, ${T[lang].etal}`;
  let out = lang === 'en' && list.length === 2 ? `${list[0]}, and ${list[1]}` : joinList(list, lang);
  if (etal) out += lang === 'he' ? ' ואחרים' : ', et al.';
  return out;
}

function pubInfo(e, lang, withYear) {
  let s = '';
  if (e.place && e.publisher) s = `${e.place}: ${e.publisher}`;
  else s = e.place || e.publisher || '';
  if (withYear) {
    const y = e.year || (lang === 'he' ? 'ללא תאריך' : 'n.d.');
    s = s ? `${s}, ${y}` : y;
  }
  return s;
}

function formatChicago(e, opts, authorDate) {
  const lang = e.lang;
  const t = T[lang];
  const parts = [];
  if (e.authors.length) {
    let a = chicagoNames(e.authors, lang, e.etal);
    const plural = e.authors.length > 1;
    if (e.authorsAreEditors) a += lang === 'he' ? `, ${plural ? 'עורכים' : 'עורך'}` : `, ${plural ? 'eds' : 'ed'}.`;
    else if (e.authorsAreTranslators) a += lang === 'he' ? ', מתרגם' : ', trans.';
    parts.push(endPunct(a));
  }
  const yearStr = e.year || t.nd;
  if (authorDate) {
    if (e.authors.length) parts.push(endPunct(yearStr));
  }
  const title = caseTitle(e.title, 'title', opts);
  const quoted = ['article', 'chapter', 'web', 'newspaper', 'thesis'].includes(e.type);
  if (quoted) parts.push(lang === 'he' ? `"${title}".` : quoteTitle(/[?!]$/.test(title) ? title : title + '.', lang));
  else parts.push(endPunct(italic(title)));
  if (authorDate && !e.authors.length) parts.push(endPunct(yearStr));

  const editorsDirect = () => joinList(e.editors.map((n) => nameDirect(n)), lang);
  const transDirect = () => joinList(e.translators.map((n) => nameDirect(n)), lang);

  switch (e.type) {
    case 'article': {
      let s = italic(e.container);
      if (authorDate) {
        if (e.volume) s += ' ' + ltr(e.volume + (e.issue ? ` (${e.issue})` : ''), lang);
        if (hasPages(e.pages)) s += ': ' + pagesStr(e.pages, lang);
      } else {
        if (e.volume) s += ' ' + e.volume;
        if (e.issue) s += `, ${t.no} ${e.issue}`;
        const d = e.month ? dateText(e, lang) : e.year;
        s += ` (${d || t.nd})`;
        if (hasPages(e.pages)) s += ': ' + pagesStr(e.pages, lang);
      }
      parts.push(endPunct(s));
      break;
    }
    case 'chapter': {
      let s = `${t.in} ${italic(e.container)}`;
      if (e.editors.length) s += `, ${t.editedBy} ${editorsDirect()}`;
      if (e.translators.length) s += `, ${t.translatedBy} ${transDirect()}`;
      if (e.volume) s += `, ${lang === 'he' ? 'כרך' : 'vol.'} ${e.volume}`;
      if (hasPages(e.pages)) s += ', ' + pagesStr(e.pages, lang);
      parts.push(endPunct(s));
      if (e.edition) parts.push(endPunct(editionStr(e, lang)));
      const pi = pubInfo(e, lang, !authorDate);
      if (pi) parts.push(endPunct(pi));
      break;
    }
    case 'thesis': {
      const deg = lang === 'he' ? (e.degree === 'ma' ? 'עבודת מוסמך' : 'עבודת דוקטור') : (e.degree === 'ma' ? "Master's thesis" : 'PhD diss.');
      const bits = [deg, e.institution || e.publisher];
      if (!authorDate && e.year) bits.push(e.year);
      parts.push(endPunct(bits.filter(Boolean).join(', ')));
      break;
    }
    case 'web':
    case 'newspaper': {
      const d = dateText(e, lang);
      if (e.type === 'newspaper') {
        let s = italic(e.container);
        if (d && (!authorDate || e.month)) s += (s ? ', ' : '') + d;
        if (s) parts.push(endPunct(s));
      } else {
        if (e.container) parts.push(endPunct(e.container));
        if (e.month && d) parts.push(endPunct(d));
        else if (!authorDate && e.year) parts.push(endPunct(e.year));
      }
      break;
    }
    default: {
      if (e.editors.length && !e.authorsAreEditors) parts.push(endPunct(`${t.EditedBy} ${editorsDirect()}`));
      if (e.translators.length && !e.authorsAreTranslators) parts.push(endPunct(`${t.TranslatedBy} ${transDirect()}`));
      if (e.edition) parts.push(endPunct(editionStr(e, lang)));
      if (e.volume) parts.push(endPunct(`${lang === 'he' ? 'כרך' : 'Vol.'} ${e.volume}`));
      const pi = pubInfo(e, lang, !authorDate);
      if (pi) parts.push(endPunct(pi));
    }
  }
  const link = doiUrl(e);
  if (e.accessed && !e.month && !e.doi && link) parts.push(endPunct(`${lang === 'he' ? 'נצפה ב-' : 'Accessed '}${accessedText(e.accessed, lang)}`));
  if (link) parts.push(endPunct(link));
  return parts.join(' ');
}

// -------------------------------------------- Bluebook / Israeli uniform --

const BB_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

function bbNames(names, lang, etal) {
  if (!names.length) return '';
  const list = names.map((n) => nameDirect(n));
  if (list.length >= 3 || etal) return lang === 'he' ? `${list[0]} ואח'` : `${list[0]} et al.`;
  if (lang === 'he') return joinList(list, 'he');
  return list.join(' & ');
}

function formatBluebook(e, opts) {
  if (e.lang === 'he') return formatIsraeli(e);
  const title = caseTitle(e.title, 'title', opts);
  const authors = bbNames(e.authors, 'en', e.etal);
  const head = authors ? authors + ', ' : '';
  const year = e.year || 'n.d.';
  const paren = (extra) => `(${[extra, year].filter(Boolean).join(' ')})`;
  const edStr = e.edition ? enEdition(e.edition, true) : '';
  const link = doiUrl(e);
  let s;
  switch (e.type) {
    case 'article': {
      const vol = e.volume ? e.volume + ' ' : '';
      const first = e.pages ? ' ' + e.pages.start : '';
      s = `${head}${italic(title)}, ${vol}${e.container}${first} (${e.month ? BB_MONTHS[e.month - 1] + ' ' : ''}${year})`;
      break;
    }
    case 'chapter': {
      const eds = e.editors.length ? `${bbNames(e.editors, 'en')} ${e.editors.length > 1 ? 'eds.' : 'ed.'}, ` : '';
      const first = e.pages ? ' ' + e.pages.start : '';
      s = `${head}${italic(title)}, ${italic('in')} ${italic(e.container)}${first} (${eds}${edStr ? edStr + ' ' : ''}${year})`;
      break;
    }
    case 'web':
    case 'newspaper': {
      const d = e.month ? `${BB_MONTHS[e.month - 1]} ${e.day ? e.day + ', ' : ''}${e.year}` : year;
      s = `${head}${italic(title)}, ${e.container ? (e.type === 'newspaper' ? e.container : e.container) + ' ' : ''}(${d})`;
      if (link) s += `, ${link}`;
      return s + '.';
    }
    case 'thesis': {
      const deg = e.degree === 'ma' ? "Master's thesis" : 'Ph.D. dissertation';
      s = `${head}${italic(title)} (${year}) (${deg}${e.institution ? ', ' + e.institution : ''})`;
      break;
    }
    default: {
      const eds = e.editors.length && !e.authorsAreEditors ? `${bbNames(e.editors, 'en')} ${e.editors.length > 1 ? 'eds.' : 'ed.'}` : '';
      const tr = e.translators.length ? `${bbNames(e.translators, 'en')} trans.` : '';
      const extra = [eds, tr].filter(Boolean).join(', ');
      const inside = [extra && extra + (edStr || year ? ',' : ''), edStr, year].filter(Boolean).join(' ');
      const vol = e.volume ? e.volume + ' ' : '';
      const first = hasPages(e.pages) ? ' ' + e.pages.start : '';
      s = `${vol}${head}${italic(title)}${first} (${inside})`;
      if (e.authorsAreEditors) s = `${vol}${italic(title)}${first} (${authors} ${e.authors.length > 1 ? 'eds.' : 'ed.'}, ${edStr ? edStr + ' ' : ''}${year})`;
    }
  }
  if (link && e.type !== 'article') s += `, ${link}`;
  return s + '.';
}

/** Israeli uniform citation rules (כללי האזכור האחיד) for Hebrew sources. */
function formatIsraeli(e) {
  const authors = bbNames(e.authors, 'he', e.etal);
  const head = authors ? authors + ' ' : '';
  const year = e.year || 'ללא תאריך';
  const ed = e.edition ? `מהדורה ${e.edition}` : '';
  const link = doiUrl(e);
  let s;
  switch (e.type) {
    case 'article':
      s = `${head}"${e.title}" ${e.container}${e.volume ? ' ' + e.volume : ''}${e.pages ? ' ' + ltr(e.pages.start, 'he') : ''} (${e.month ? heDate(e) : year})`;
      break;
    case 'chapter': {
      const eds = e.editors.length ? `${bbNames(e.editors, 'he')} ${e.editors.length > 1 ? 'עורכים' : 'עורך'}, ` : '';
      s = `${head}"${e.title}" ${e.container}${e.pages ? ' ' + ltr(e.pages.start, 'he') : ''} (${eds}${ed ? ed + ', ' : ''}${year})`;
      break;
    }
    case 'web':
    case 'newspaper': {
      const d = e.month ? heDate(e) : year;
      s = `${head}"${e.title}" ${e.container ? e.container + ' ' : ''}(${d})`;
      break;
    }
    case 'thesis': {
      const deg = e.degree === 'ma' ? 'עבודת גמר לתואר מוסמך' : 'עבודת דוקטור';
      s = `${head}${e.title} (${deg}${e.institution ? ', ' + e.institution : ''}, ${year})`;
      break;
    }
    default: {
      const vol = e.volume ? ` כרך ${e.volume}` : '';
      const eds = e.editors.length && !e.authorsAreEditors ? `${bbNames(e.editors, 'he')} ${e.editors.length > 1 ? 'עורכים' : 'עורך'}` : '';
      const inside = [eds, ed, year].filter(Boolean).join(', ');
      s = `${head}${e.title}${vol}${hasPages(e.pages) ? ' ' + ltr(e.pages.start, 'he') : ''} (${inside})`;
      if (e.authorsAreEditors) s = `${e.title}${vol} (${authors} ${e.authors.length > 1 ? 'עורכים' : 'עורך'}, ${[ed, year].filter(Boolean).join(', ')})`;
    }
  }
  if (link) s += ` ${link}`;
  return s;
}

// ----------------------------------------------------- BIU Talmud Dept. --
// Bibliography form from the Talmud Department guide: elements separated by
// commas, surname first, article titles in quotes, year in parentheses for
// journals, "עמ'"/"pp." before page ranges, edition as a superscript.

function biuNames(names, lang, etal) {
  if (!names.length) return '';
  const list = names.map((n, i) => (i === 0 ? nameInverted(n) : nameDirect(n)));
  let out = joinList(list, lang, { serial: false });
  if (etal) out += lang === 'he' ? ' ואחרים' : ' et al.';
  return out;
}

function biuEditors(names, lang) {
  if (names.length > 2) return `${nameDirect(names[0])} ${lang === 'he' ? 'ואחרים' : 'et al.'}`;
  return joinList(names.map((n) => nameDirect(n)), lang, { serial: false });
}

function biuYear(e, lang) {
  const y = e.year || (lang === 'he' ? 'חש"ד' : 'n.d.');
  return e.edition && /^\d+$/.test(e.edition) ? y + sup(e.edition) : y;
}

function biuPub(e, lang) {
  const pp = e.place && e.publisher ? `${e.place}: ${e.publisher}` : e.place || e.publisher || (lang === 'he' ? 'חמ"ד' : '');
  return [pp, biuYear(e, lang)].filter(Boolean).join(', ');
}

function formatBIU(e, opts) {
  const lang = e.lang;
  const els = [];
  if (e.authors.length) {
    let a = biuNames(e.authors, lang, e.etal);
    if (e.authorsAreEditors) a += lang === 'he' ? ` (${e.authors.length > 1 ? 'עורכים' : 'עורך'})` : ` (${e.authors.length > 1 ? 'eds.' : 'ed.'})`;
    els.push(a);
  }
  const title = caseTitle(e.title, 'title', opts);
  const pages = hasPages(e.pages) ? `${lang === 'he' ? "עמ'" : isRange(e.pages) ? 'pp.' : 'p.'} ${pagesStr(e.pages, lang)}` : '';
  const editionNonNumeric = e.edition && !/^\d+$/.test(e.edition) ? (lang === 'he' ? heEdition(e.edition) : enEdition(e.edition)) : '';
  switch (e.type) {
    case 'article':
    case 'newspaper': {
      els.push(lang === 'he' ? `"${title}"` : `“${title}”`);
      const vol = e.volume ? e.volume + (e.issue ? '/' + e.issue : '') : '';
      const d = e.month ? dateText(e, lang) : e.year || (lang === 'he' ? 'חש"ד' : 'n.d.');
      if (vol) {
        els.push(italic(e.container));
        els.push(`${ltr(vol, lang)} (${d})`);
      } else els.push(`${italic(e.container)} (${d})`);
      if (pages) els.push(pages);
      break;
    }
    case 'chapter': {
      els.push(lang === 'he' ? `"${title}"` : `“${title}”`);
      let book = italic(e.container);
      if (e.editors.length) book += lang === 'he' ? ` (בעריכת ${biuEditors(e.editors, lang)})` : ` (ed. ${biuEditors(e.editors, lang)})`;
      els.push(book);
      if (e.volume) els.push(`${lang === 'he' ? 'כרך' : 'vol.'} ${e.volume}`);
      if (editionNonNumeric) els.push(editionNonNumeric);
      els.push(biuPub(e, lang));
      if (pages) els.push(pages);
      break;
    }
    case 'thesis': {
      els.push(italic(title));
      els.push(lang === 'he'
        ? (e.degree === 'ma' ? 'עבודת גמר לתואר השני' : 'עבודה לשם קבלת תואר דוקטור')
        : (e.degree === 'ma' ? "Master's thesis" : 'PhD dissertation'));
      if (e.institution) els.push(e.institution);
      if (e.place) els.push(e.place);
      els.push(e.year || (lang === 'he' ? 'חש"ד' : 'n.d.'));
      break;
    }
    case 'web': {
      els.push(lang === 'he' ? `"${title}"` : `“${title}”`);
      if (e.container) els.push(e.container);
      if (e.month) els.push(dateText(e, lang));
      break;
    }
    default: {
      els.push(italic(title));
      if (e.editors.length && !e.authorsAreEditors) els.push(lang === 'he' ? `בעריכת ${biuEditors(e.editors, lang)}` : `ed. ${biuEditors(e.editors, lang)}`);
      if (e.translators.length) els.push(lang === 'he' ? `תרגם ${biuEditors(e.translators, lang)}` : `trans. ${biuEditors(e.translators, lang)}`);
      if (e.volume) els.push(`${lang === 'he' ? 'כרך' : 'vol.'} ${e.volume}`);
      if (editionNonNumeric) els.push(editionNonNumeric);
      els.push(biuPub(e, lang));
      if (pages) els.push(pages);
    }
  }
  const link = doiUrl(e);
  if (link) els.push(link);
  return els.filter(Boolean).join(', ');
}

// ------------------------------------------------------------------ API --

export const FORMATTERS = {
  apa: formatAPA,
  mla: formatMLA,
  chicago: (e, o) => formatChicago(e, o, false),
  'chicago-ad': (e, o) => formatChicago(e, o, true),
  bluebook: formatBluebook,
  'biu-talmud': formatBIU,
};

/** Which fields a target style needs for a given source type. */
const REQUIRED = {
  apa: { book: ['year', 'title', 'publisher'], article: ['year', 'title', 'container', 'volume'], chapter: ['year', 'title', 'container', 'publisher'], web: ['title'], thesis: ['year', 'title', 'institution'], newspaper: ['year', 'title', 'container'] },
  mla: { book: ['title', 'publisher', 'year'], article: ['title', 'container', 'year'], chapter: ['title', 'container', 'publisher', 'year'], web: ['title', 'container'], thesis: ['title', 'year', 'institution'], newspaper: ['title', 'container', 'year'] },
  chicago: { book: ['title', 'place', 'publisher', 'year'], article: ['title', 'container', 'volume', 'year'], chapter: ['title', 'container', 'place', 'publisher', 'year', 'pages'], web: ['title', 'container'], thesis: ['title', 'institution', 'year'], newspaper: ['title', 'container', 'year'] },
  'chicago-ad': { book: ['year', 'title', 'place', 'publisher'], article: ['year', 'title', 'container', 'volume'], chapter: ['year', 'title', 'container', 'place', 'publisher', 'pages'], web: ['title', 'container'], thesis: ['year', 'title', 'institution'], newspaper: ['year', 'title', 'container'] },
  bluebook: { book: ['title', 'year'], article: ['title', 'volume', 'container', 'pages', 'year'], chapter: ['title', 'container', 'pages', 'year'], web: ['title'], thesis: ['title', 'year'], newspaper: ['title', 'container', 'year'] },
  'biu-talmud': { book: ['title', 'place', 'year'], article: ['title', 'container', 'year', 'pages'], chapter: ['title', 'container', 'place', 'year', 'pages'], web: ['title'], thesis: ['title', 'institution', 'year'], newspaper: ['title', 'container', 'year'] },
};

export function missingFields(e, style) {
  const req = (REQUIRED[style] || {})[e.type] || [];
  const out = req.filter((f) => {
    const v = e[f];
    if (f === 'pages') return !hasPages(v);
    if (f === 'year') return !v && !e.noDate;
    if (f === 'place' && style === 'biu-talmud') return !e.place && !e.publisher;
    return !v;
  });
  if (!e.authors.length && !['web', 'newspaper'].includes(e.type)) out.unshift('author');
  return out;
}

/** True when a target style needs full given names but the entry only has initials. */
export function onlyInitials(e, style) {
  if (style === 'apa') return false;
  return e.authors.some((n) => n.given && isInitials(n.given));
}

export function formatEntry(e, style, opts = {}) {
  const f = FORMATTERS[style];
  if (!f) throw new Error(`Unknown style ${style}`);
  return f(e, { adjustCase: true, ...opts }).replace(/\s{2,}/g, ' ').replace(/\.\./g, '.').replace(/\s+([,.])/g, '$1').trim();
}

export { initials, stripMarkers };
