// Turn marked-up citation strings into HTML / plain text and export formats.
import { I_OPEN, I_CLOSE, S_OPEN, S_CLOSE, escapeHtml, stripMarkers } from './util.js';

export function renderHtml(text) {
  return escapeHtml(text)
    .split(I_OPEN).join('<i>')
    .split(I_CLOSE).join('</i>')
    .split(S_OPEN).join('<sup>')
    .split(S_CLOSE).join('</sup>');
}

const SUPERSCRIPT = { 0: '\u2070', 1: '\u00B9', 2: '\u00B2', 3: '\u00B3', 4: '\u2074', 5: '\u2075', 6: '\u2076', 7: '\u2077', 8: '\u2078', 9: '\u2079' };

/** Plain text: drop italics, keep superscript digits as Unicode superscripts. */
export function renderPlain(text) {
  const sup = text.replace(new RegExp(`${S_OPEN}([^${S_CLOSE}]*)${S_CLOSE}`, 'g'), (m, d) => d.replace(/\d/g, (c) => SUPERSCRIPT[c]));
  return stripMarkers(sup);
}

const FONT = "'David', 'Times New Roman', serif";

function paragraph(r, forWord) {
  const align = r.dir === 'rtl' ? 'right' : 'left';
  const indentSide = r.dir === 'rtl' ? 'margin-right' : 'margin-left';
  const style = `${indentSide}:0.5in;text-indent:-0.5in;text-align:${align};direction:${r.dir};font-family:${FONT};font-size:12pt;line-height:1.5;margin-top:0;margin-bottom:6pt`;
  const extra = forWord && r.dir === 'rtl' ? ' lang="HE"' : '';
  return `<p dir="${r.dir}"${extra} style="${style}">${r.html}</p>`;
}

export function buildClipboardHtml(results) {
  return `<div>${results.map((r) => paragraph(r, false)).join('')}</div>`;
}

export function buildPlainText(results) {
  return results.map((r) => r.plain).join('\n');
}

/** A Word-compatible HTML document (.doc) with hanging indents and per-paragraph direction. */
export function buildDocBlob(results) {
  const body = results.map((r) => paragraph(r, true)).join('\n');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Bibliography</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->
<style>body{font-family:${FONT};font-size:12pt}</style></head>
<body>${body}</body></html>`;
  return new Blob(['﻿', html], { type: 'application/msword' });
}
