import { forwardRef, useImperativeHandle, useRef } from 'react';
import { useI18n } from './I18n.jsx';
import { domToLines, sanitizePastedHtml } from '../api.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lineToHtml = (s) => esc(s).replaceAll('', '<i>').replaceAll('', '</i>');

function insertHtmlAtCaret(html) {
  // execCommand keeps native undo; fall back to the Range API if it is unavailable.
  if (document.queryCommandSupported?.('insertHTML') && document.execCommand('insertHTML', false, html)) return;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  const frag = range.createContextualFragment(html);
  const last = frag.lastChild;
  range.insertNode(frag);
  if (last) { range.setStartAfter(last); range.collapse(true); sel.removeAllRanges(); sel.addRange(range); }
}

/**
 * Uncontrolled contenteditable box (React must not own its DOM, or the caret jumps).
 * Reports lines via onLines; the parent can load lines or clear via the ref.
 */
const CitationInput = forwardRef(function CitationInput({ onLines, isEmpty, labelId, hintId }, ref) {
  const { t } = useI18n();
  const el = useRef(null);

  const emit = () => {
    const lines = domToLines(el.current);
    onLines(lines);
    return lines;
  };

  useImperativeHandle(ref, () => ({
    setLines(lines) {
      el.current.innerHTML = lines.map((l) => `<div>${lineToHtml(l)}</div>`).join('');
      return emit();
    },
    clear() {
      el.current.innerHTML = '';
      el.current.focus();
      return emit();
    },
  }));

  const onPaste = (e) => {
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    e.preventDefault();
    if (html) insertHtmlAtCaret(sanitizePastedHtml(html));
    else insertHtmlAtCaret(esc(text).replace(/\r?\n/g, '<br>'));
    emit();
  };

  return (
    <div
      ref={el}
      className={`citation-input${isEmpty ? ' is-empty' : ''}`}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-labelledby={labelId}
      aria-describedby={hintId}
      aria-placeholder={t('input_placeholder')}
      data-placeholder={t('input_placeholder')}
      dir="auto"
      spellCheck={false}
      onInput={emit}
      onPaste={onPaste}
    />
  );
});

export default CitationInput;
