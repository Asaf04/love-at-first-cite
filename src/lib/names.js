// Parsing and formatting personal / corporate names, in Hebrew and English.
import { hasHebrew, clean } from './util.js';

const PARTICLES = new Set(['van', 'von', 'de', 'der', 'den', 'del', 'della', 'di', 'da', 'du', 'des', 'la', 'le', 'ten', 'ter', 'bin', 'ibn', 'al', 'el', 'dos', 'das', 'st.', 'בן', 'בר', 'אבן', 'בת', 'די', 'דה', 'ון', 'פון', 'אל']);
const SUFFIX_RE = /^(Jr\.?|Sr\.?|II|III|IV|הבן)$/;

// Hebrew initial: one letter + geresh, or letters joined by gershayim (ש"י).
const HE_INIT = `[\\u05D0-\\u05EA](?:'|"[\\u05D0-\\u05EA])`;
// English initial: A. / A.B. / J.-P. / Th.
const EN_INIT = `(?:[A-Z][a-z]?\\.(?:-[A-Z][a-z]?\\.)?)`;
const INITIALS_RE = new RegExp(`^(?:(?:${EN_INIT})(?:\\s*${EN_INIT})*|(?:${HE_INIT})(?:\\s*${HE_INIT})*)$`);

export function isInitials(s) {
  return INITIALS_RE.test((s || '').trim());
}

export function isEtAl(s) {
  return /^(et\s+al\.?|and others|ואחרים|ואח'|ועוד|וחב')$/i.test((s || '').trim());
}

/** Does a string look like it could be one personal name (2-5 words, no digits)? */
export function looksLikeName(s) {
  const t = (s || '').trim();
  if (!t || /\d/.test(t) || t.length > 60) return false;
  const words = t.split(/\s+/);
  return words.length >= 1 && words.length <= 5;
}

/** Split a direct-order name "Given Middle Family" into {given, family}. */
export function splitDirectName(raw) {
  const s = clean(raw);
  if (!s) return null;
  if (isEtAl(s)) return { etal: true };
  const words = s.split(/\s+/);
  if (words.length === 1) return { family: s, given: '' };
  // Leading initials belong to given name: "A. B. Smith", "ד' רוט-הלר".
  let i = 0;
  const given = [];
  while (i < words.length - 1 && isInitials(words[i])) given.push(words[i++]);
  if (given.length) return { given: given.join(' '), family: words.slice(i).join(' ') };
  let suffix = '';
  if (words.length > 2 && SUFFIX_RE.test(words[words.length - 1])) suffix = words.pop();
  let start = words.length - 1;
  while (start - 1 > 0 && PARTICLES.has(words[start - 1].toLowerCase())) start--;
  return { given: words.slice(0, start).join(' '), family: words.slice(start).join(' ') + (suffix ? ' ' + suffix : '') };
}

/** "Family, Given" → {family, given}. */
export function splitInvertedName(raw) {
  const s = clean(raw);
  const k = s.indexOf(',');
  if (k < 0) return { family: s, given: '' };
  return { family: s.slice(0, k).trim(), given: clean(s.slice(k + 1)) };
}

/** Remove Hebrew conjunction ו from the start of the final name in a list. */
function stripVav(s) {
  const t = s.trim();
  if (/^ו-?[א-ת]/.test(t) && !/^ו['"]/.test(t)) return t.replace(/^ו-?/, '');
  return t;
}

/** Split a list on "and"/"&"/Hebrew ו; returns [chunks, hadExplicitAnd]. */
function splitAnd(s, { hebrewVav = true, minWords = 2 } = {}) {
  let t = ' ' + s + ' ';
  let had = false;
  t = t.replace(/,?\s+(?:&|and|und|et|y)\s+/gi, () => {
    had = true;
    return ' \u0001 ';
  });
  let parts = t.split('\u0001').map((x) => x.trim()).filter(Boolean);
  if (hebrewVav && !had && hasHebrew(s)) {
    // Hebrew: the last name is attached to "ו". Split at the last " ו" that starts a new name.
    const out = [];
    for (const p of parts) out.push(p);
    const last = out.pop();
    const m = splitLastVav(last, minWords);
    out.push(...m.parts);
    if (m.split) had = true;
    parts = out;
  }
  return [parts, had];
}

/**
 * Find " ו<name>" that begins the last author in a Hebrew chunk. The left side
 * must already hold a complete name (2+ words, or end with an initial).
 */
function splitLastVav(chunk, minWords = 2) {
  const re = /(,?\s+)ו-?(?=[א-ת])/g;
  let m;
  let best = -1;
  let bestLen = 0;
  while ((m = re.exec(chunk))) {
    const left = chunk.slice(0, m.index).split(',').pop().trim();
    const leftWords = left.split(/\s+/).filter(Boolean);
    const leftEndsInitial = /['"]$/.test(left);
    if (m[1].includes(',') || leftWords.length >= minWords || leftEndsInitial) {
      best = m.index;
      bestLen = m[0].length;
    }
  }
  if (best < 0) return { parts: [chunk], split: false };
  return { parts: [chunk.slice(0, best).trim(), chunk.slice(best + bestLen).trim()], split: true };
}

function corporate(s) {
  return { literal: clean(s) };
}

/**
 * APA-style list where every name is inverted: "Cohen, L. G., Levi, A., & Smith, J."
 * Hebrew: "פרס, י' ויער-יוכטמן, א'".
 */
export function parseInvertedList(raw) {
  let s = clean(raw);
  if (!s) return { names: [] };
  let etal = false;
  s = s.replace(/,?\s*(?:et al\.?|ואחרים|ואח')\s*$/i, () => {
    etal = true;
    return '';
  });
  // APA 21+ authors: "A, B, ... Z"
  s = s.replace(/,?\s*(?:\.\.\.|…)\s*/g, ', ');
  // Hebrew: initial followed by " ו<surname>" → separator.
  s = s.replace(/(['"])\s+ו-?(?=[א-ת](?!['"]))/g, '$1, ');
  s = s.replace(/,?\s+(?:&|and)\s+/gi, ', ');
  const tokens = s.split(/\s*,\s*/).filter(Boolean);
  const names = [];
  const hasAnyInitials = tokens.some((t) => isInitials(t));
  if (!hasAnyInitials) {
    if (tokens.length === 1) return { names: [corporate(tokens[0])], etal };
    if (tokens.length % 2 === 0 && tokens.every(looksLikeName)) {
      for (let i = 0; i < tokens.length; i += 2) names.push({ family: tokens[i], given: tokens[i + 1] });
      return { names, etal };
    }
    return { names: [corporate(s)], etal };
  }
  for (const tok of tokens) {
    const prev = names[names.length - 1];
    if (prev && !prev.given && !prev.literal && (isInitials(tok) || /^[A-Z][a-z]+(?:\s+[A-Z]\.)*$/.test(tok) && tokens.length === 2)) {
      prev.given = tok;
    } else if (prev && SUFFIX_RE.test(tok)) {
      prev.suffix = tok;
    } else {
      names.push({ family: tok, given: '' });
    }
  }
  return { names, etal };
}

/**
 * MLA / Chicago list: first name inverted, rest direct.
 * "Cohen, Louis, Lawrence Manion, and Keith Morrison"; "כהן, אברהם, ומשה לוי".
 */
export function parseFirstInvertedList(raw) {
  let s = clean(raw);
  if (!s) return { names: [] };
  let etal = false;
  s = s.replace(/,?\s*(?:et al\.?|and others|ואחרים|ואח'|ועוד)\s*$/i, () => {
    etal = true;
    return '';
  });
  const commaParts = s.split(/\s*,\s*/);
  if (commaParts.length === 1) {
    // No comma: either corporate author or a direct-order single name.
    const parts = splitAnd(s)[0];
    if (parts.length > 1) return { names: parts.map(splitDirectName), etal };
    return { names: [corporate(s)], etal };
  }
  const family = commaParts[0];
  const restStr = commaParts.slice(1).join(', ');
  // The given name of the first author ends at the first comma or "and".
  const [chunks] = splitAnd(restStr, { minWords: 1 });
  const flat = [];
  chunks.forEach((c) => c.split(/\s*,\s*/).forEach((x) => x && flat.push(x)));
  const names = [];
  let given = flat.shift() || '';
  // Hebrew "כהן, אברהם ומשה לוי" (no comma before ו) handled by splitAnd.
  if (SUFFIX_RE.test(flat[0] || '')) given += ', ' + flat.shift();
  names.push({ family, given });
  flat.forEach((x, i) => {
    let t = x;
    if (i === flat.length - 1 && hasHebrew(t)) t = stripVav(t);
    if (isEtAl(t)) etal = true;
    else names.push(splitDirectName(t));
  });
  return { names, etal };
}

/** Bluebook / direct-order list: "Given Family & Given Family", "A. Editor, B. Editor, & C. Editor". */
export function parseDirectList(raw) {
  let s = clean(raw);
  if (!s) return { names: [] };
  let etal = false;
  s = s.replace(/,?\s*(?:et al\.?|ואחרים|ואח'|ועוד)\s*$/i, () => {
    etal = true;
    return '';
  });
  const [chunks] = splitAnd(s);
  const names = [];
  const flat = [];
  chunks.forEach((c) => c.split(/\s*,\s*/).forEach((x) => x && flat.push(x)));
  flat.forEach((x, i) => {
    let t = x;
    if (i === flat.length - 1 && flat.length > 1 && hasHebrew(t)) t = stripVav(t);
    if (SUFFIX_RE.test(t) && names.length) names[names.length - 1].family += ' ' + t;
    else names.push(splitDirectName(t));
  });
  return { names, etal };
}

// ---------- Formatting ----------

/** Initials from a given name: "Lawrence Simon" → "L. S."; Hebrew "שמואל יוסף" → ש"י, "אברהם" → א'. */
export function initials(given) {
  const g = (given || '').trim();
  if (!g) return '';
  if (isInitials(g)) {
    if (hasHebrew(g)) return g;
    return g.replace(/\.(?=[A-Z])/g, '. ');
  }
  if (hasHebrew(g)) {
    const letters = g.split(/[\s-]+/).filter(Boolean).map((w) => w.replace(/^["']|["']$/g, '')[0]);
    if (letters.length === 1) return letters[0] + "'";
    return letters.slice(0, -1).join('') + '"' + letters[letters.length - 1];
  }
  return g
    .split(/\s+/)
    .map((w) => {
      if (/^[A-Z]\.?$/.test(w)) return w[0] + '.';
      if (w.includes('-')) return w.split('-').map((p) => (p ? p[0].toUpperCase() + '.' : '')).join('-');
      if (/^\(.*\)$/.test(w)) return '';
      return w[0].toUpperCase() + '.';
    })
    .filter(Boolean)
    .join(' ');
}

export function nameInverted(n, { useInitials = false } = {}) {
  if (n.literal) return n.literal;
  const given = useInitials ? initials(n.given) : n.given;
  let out = n.family + (given ? ', ' + given : '');
  if (n.suffix) out += ', ' + n.suffix;
  return out;
}

export function nameDirect(n, { useInitials = false } = {}) {
  if (n.literal) return n.literal;
  const given = useInitials ? initials(n.given) : n.given;
  return (given ? given + ' ' : '') + n.family + (n.suffix ? ', ' + n.suffix : '');
}

export function nameSortKey(n) {
  if (!n) return '';
  return (n.literal || n.family + ' ' + (n.given || '')).toLowerCase();
}
