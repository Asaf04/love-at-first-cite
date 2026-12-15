// Reading the rich-text input: keeps line breaks and italics, drops everything else.
import { I_OPEN, I_CLOSE, escapeHtml } from './util.js';

const BLOCK = new Set(['P', 'DIV', 'LI', 'TR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TABLE', 'UL', 'OL', 'SECTION', 'ARTICLE']);

function isItalic(el) {
  if (el.nodeName === 'I' || el.nodeName === 'EM') return true;
  const st = el.getAttribute && el.getAttribute('style');
  return !!(st && /font-style\s*:\s*italic/i.test(st));
}

/** Walk a DOM tree, emitting text with italic markers and "\n" for block / <br> boundaries. */
function walk(node, out, inItalic) {
  if (node.nodeType === 3) {
    const text = node.nodeValue.replace(/[\r\n]+/g, ' ');
    if (text) out.push(inItalic ? I_OPEN + text + I_CLOSE : text);
    return;
  }
  if (node.nodeType !== 1) return;
  const name = node.nodeName;
  if (name === 'BR') {
    out.push('\n');
    return;
  }
  if (name === 'SUP' && /^\s*\d+\s*$/.test(node.textContent)) {
    const SUP = '\u2070\u00B9\u00B2\u00B3\u2074\u2075\u2076\u2077\u2078\u2079';
    out.push(node.textContent.trim().replace(/\d/g, (d) => SUP[d]));
    return;
  }
  if (name === 'STYLE' || name === 'SCRIPT' || name === 'HEAD' || name === 'META' || name === 'TITLE') return;
  const ital = inItalic || isItalic(node);
  const block = BLOCK.has(name);
  if (block) out.push('\n');
  for (const child of node.childNodes) walk(child, out, ital);
  if (block) out.push('\n');
}

/** Lines (with italic markers) from a contenteditable element or any DOM node. */
export function domToLines(root) {
  const out = [];
  walk(root, out, false);
  return out
    .join('')
    .split('\n')
    .map((l) => l.replace(new RegExp(`${I_CLOSE}${I_OPEN}`, 'g'), '').replace(/\s+/g, ' ').trim())
    .filter((l) => l.replace(new RegExp(`[${I_OPEN}${I_CLOSE}]`, 'g'), '').trim());
}

/**
 * Clean pasted HTML (e.g. from Word or a web page) down to paragraphs + italics.
 * Returns safe HTML: only <p>, <i> and text.
 */
export function sanitizePastedHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const lines = domToLines(doc.body);
  return lines
    .map((l) => {
      const safe = escapeHtml(l).split(I_OPEN).join('<i>').split(I_CLOSE).join('</i>');
      return `<p>${safe}</p>`;
    })
    .join('');
}

/** Plain text → safe HTML paragraphs. */
export function plainToHtml(text) {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => `<p>${escapeHtml(l)}</p>`)
    .join('');
}
