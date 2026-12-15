import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from './components/I18n.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import StyleBar from './components/StyleBar.jsx';
import CitationInput from './components/CitationInput.jsx';
import Options from './components/Options.jsx';
import ResultsList from './components/ResultsList.jsx';
import Toast from './components/Toast.jsx';
import { CopyIcon, DownloadIcon } from './components/Icons.jsx';
import {
  convertAll, EXAMPLES, buildClipboardHtml, buildPlainText, buildDocBlob,
} from './api.js';

const DEBOUNCE_MS = 250;

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const h = setTimeout(() => setV(value), ms);
    return () => clearTimeout(h);
  }, [value, ms]);
  return [v, setV];
}

/** Most frequent detected style among successful results ('' if none). */
function dominantStyle(results) {
  const counts = {};
  for (const r of results) if (r.ok && r.detectedStyle) counts[r.detectedStyle] = (counts[r.detectedStyle] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

export default function App() {
  const { t } = useI18n();
  const inputRef = useRef(null);

  const [from, setFrom] = useState('auto');
  const [to, setTo] = useState('mla');
  const [sort, setSort] = useState(false);
  const [adjustCase, setAdjustCase] = useState(true);
  const [lines, setLines] = useState([]);
  const [debouncedLines, setDebouncedLines] = useDebounced(lines, DEBOUNCE_MS);
  const [toast, setToast] = useState(null);

  const results = useMemo(() => {
    if (!debouncedLines.length) return [];
    try {
      return convertAll(debouncedLines, { from, to, sort, adjustCase });
    } catch (err) {
      console.error(err);
      return debouncedLines.map((raw) => ({
        ok: false, html: '', plain: raw, dir: 'auto', lang: '', detectedStyle: '', type: '',
        warnings: [{ code: 'unparsed' }], raw,
      }));
    }
  }, [debouncedLines, from, to, sort, adjustCase]);

  const notify = useCallback((key, kind = 'info') => setToast({ id: Date.now(), text: t(key), kind }), [t]);

  // Lines loaded programmatically (examples / clear) skip the debounce.
  const loadLines = (next) => { setLines(next); setDebouncedLines(next); };

  const detected = from === 'auto' ? dominantStyle(results) : from;
  const canSwap = Boolean(detected) && detected !== to;
  const swap = () => {
    if (!canSwap) return;
    setFrom(to);
    setTo(detected);
  };

  const review = results.filter((r) => !r.ok || r.warnings?.length).length;
  const status = !results.length
    ? t('status_empty')
    : [
      results.length === 1 ? t('status_converted_one') : t('status_converted', { n: results.length }),
      review ? (review === 1 ? t('status_review_one') : t('status_review', { n: review })) : '',
    ].filter(Boolean).join(' · ');

  const copyRich = async () => {
    const html = buildClipboardHtml(results);
    const plain = buildPlainText(results);
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' }),
        })]);
      } else {
        await navigator.clipboard.writeText(plain);
      }
      notify('copied');
    } catch {
      try { await navigator.clipboard.writeText(plain); notify('copied'); } catch { notify('copy_failed', 'error'); }
    }
  };

  const copyPlain = async () => {
    try { await navigator.clipboard.writeText(buildPlainText(results)); notify('copied'); } catch { notify('copy_failed', 'error'); }
  };

  const download = () => {
    const url = URL.createObjectURL(buildDocBlob(results));
    const a = Object.assign(document.createElement('a'), { href: url, download: `citations-${to}.doc` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('downloaded');
  };

  const hasResults = results.length > 0;
  const pending = lines !== debouncedLines;

  return (
    <>
      <a className="skip-link" href="#citation-input-title">{t('skip_link')}</a>
      <Header />

      <main className="wrap main">
        <StyleBar from={from} to={to} onFrom={setFrom} onTo={setTo} onSwap={swap} canSwap={canSwap} />

        <div className="panels">
          <section className="panel panel-input" aria-labelledby="citation-input-title">
            <div className="panel-head">
              <h2 id="citation-input-title" className="panel-title" tabIndex={-1}>{t('input_title')}</h2>
              <p id="citation-input-hint" className="panel-hint">{t('input_hint')}</p>
            </div>
            <CitationInput ref={inputRef} onLines={setLines} isEmpty={!lines.length}
                           labelId="citation-input-title" hintId="citation-input-hint" />
            <div className="button-row">
              <button type="button" className="btn btn-secondary" onClick={() => loadLines(inputRef.current.setLines(EXAMPLES))}>
                {t('examples_btn')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => loadLines(inputRef.current.clear())}
                      disabled={!lines.length}>
                {t('clear_btn')}
              </button>
            </div>
            <Options sort={sort} adjustCase={adjustCase} onSort={setSort} onAdjustCase={setAdjustCase} />
          </section>

          <section className="panel panel-output" aria-labelledby="output-title" aria-busy={pending}>
            <div className="panel-head">
              <h2 id="output-title" className="panel-title">{t('output_title')}</h2>
              <p className={`status${review ? ' status-review' : ''}${pending ? ' is-pending' : ''}`}
                 role="status" aria-live="polite">{status}</p>
            </div>
            <ResultsList results={results} labelId="output-title" />
            <div className="button-row">
              <button type="button" className="btn btn-primary" onClick={copyRich} disabled={!hasResults}>
                <CopyIcon className="icon" />
                <span>{t('copy_rich')}</span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={copyPlain} disabled={!hasResults}>
                {t('copy_plain')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={download} disabled={!hasResults}>
                <DownloadIcon className="icon" />
                <span>{t('download_btn')}</span>
              </button>
            </div>
          </section>
        </div>
      </main>

      <Footer />
      <Toast toast={toast} />
    </>
  );
}
