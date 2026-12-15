import { useI18n } from './I18n.jsx';
import { SwapIcon } from './Icons.jsx';
import { STYLE_IDS } from '../api.js';

export default function StyleBar({ from, to, onFrom, onTo, onSwap, canSwap }) {
  const { t } = useI18n();
  const swapLabel = canSwap ? t('swap_aria') : t('swap_disabled');
  return (
    <section className="style-bar" aria-label={`${t('label_from')} / ${t('label_to')}`}>
      <div className="field">
        <label htmlFor="from-style" className="field-label">{t('label_from')}</label>
        <div className="select-wrap">
          <select id="from-style" className="select" value={from} onChange={(e) => onFrom(e.target.value)}>
            <option value="auto">{t('opt_auto')}</option>
            {STYLE_IDS.map((id) => <option key={id} value={id}>{t(`opt_${id}`)}</option>)}
          </select>
        </div>
      </div>

      <button type="button" className="btn btn-icon swap-btn" onClick={onSwap}
              disabled={!canSwap} aria-label={swapLabel} title={swapLabel}>
        <SwapIcon className="icon" />
      </button>

      <div className="field">
        <label htmlFor="to-style" className="field-label">{t('label_to')}</label>
        <div className="select-wrap">
          <select id="to-style" className="select" value={to} onChange={(e) => onTo(e.target.value)}>
            {STYLE_IDS.map((id) => <option key={id} value={id}>{t(`opt_${id}`)}</option>)}
          </select>
        </div>
      </div>
    </section>
  );
}
