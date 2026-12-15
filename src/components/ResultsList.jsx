import { useI18n } from './I18n.jsx';
import { AlertIcon } from './Icons.jsx';

function warningText(w, t) {
  switch (w.code) {
    case 'missing':
      return t('warn_missing', { fields: (w.fields || []).map((f) => t(`field_${f}`)).join(t('list_sep')) });
    case 'unparsed': return t('warn_unparsed');
    case 'initials': return t('warn_initials');
    case 'case': return t('warn_case');
    case 'guess': return t('warn_guess', { style: t(`style_${w.style}`) });
    default: return w.code;
  }
}

function ResultItem({ r, index }) {
  const { t, dir: uiDir, lang: uiLang } = useI18n();
  const cls = `result${r.ok ? '' : ' result-failed'}${r.warnings?.length ? ' has-warnings' : ''}`;
  return (
    <li className={cls} dir={r.dir} lang={r.lang} style={{ '--i': Math.min(index, 12) }}>
      <div className="result-text" dangerouslySetInnerHTML={{ __html: r.html }} />
      {(r.ok || r.warnings?.length > 0) && (
        // Meta sits on the citation's start side, but each chip reads in the UI language.
        <div className="result-meta" lang={uiLang}>
          {r.ok && r.type && <span className="badge badge-type" dir={uiDir}>{t(`type_${r.type}`)}</span>}
          {r.ok && r.detectedStyle && (
            <span className="badge badge-style" dir={uiDir}>{t('detected_from', { style: t(`style_${r.detectedStyle}`) })}</span>
          )}
          {r.warnings?.length > 0 && (
            <ul className="warnings">
              {r.warnings.map((w, i) => (
                <li key={i} className={`warning warning-${w.code}`} dir={uiDir}>
                  <AlertIcon className="icon" />
                  <span>{warningText(w, t)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function ResultsList({ results, labelId }) {
  const { t } = useI18n();
  return (
    <div className="citation-output" aria-labelledby={labelId} role="region" tabIndex={-1}>
      {results.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">{t('empty_state')}</p>
          <p className="empty-hint">{t('empty_hint')}</p>
        </div>
      ) : (
        <ol className="results">
          {results.map((r, i) => <ResultItem key={`${i}:${r.raw}`} r={r} index={i} />)}
        </ol>
      )}
    </div>
  );
}
