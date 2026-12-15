import { useI18n } from './I18n.jsx';

export default function Options({ sort, adjustCase, onSort, onAdjustCase }) {
  const { t } = useI18n();
  return (
    <fieldset className="options">
      <legend className="field-label">{t('options_legend')}</legend>
      <label className="check">
        <input type="checkbox" checked={sort} onChange={(e) => onSort(e.target.checked)} />
        <span>{t('opt_sort')}</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={adjustCase} onChange={(e) => onAdjustCase(e.target.checked)} />
        <span>{t('opt_case')}</span>
      </label>
    </fieldset>
  );
}
