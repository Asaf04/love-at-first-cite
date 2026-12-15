import { useI18n } from './I18n.jsx';
import { GlobeIcon } from './Icons.jsx';
import Logo from './Logo.jsx';

// Typographic wordmark: italicise the small "at" when the name is the canonical one.
function Wordmark({ name }) {
  const m = /^(Love) (at) (First Cite)$/.exec(name);
  if (!m) return name;
  return <>{m[1]} <span className="wm-at">{m[2]}</span> {m[3]}</>;
}

export default function Header() {
  const { t, lang, toggle } = useI18n();
  const target = lang === 'he' ? 'en' : 'he';
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <div className="brand">
          <Logo />
          <div>
            <h1 className="brand-name" lang="en" dir="ltr"><Wordmark name={t('app_name')} /></h1>
            <p className="tagline">{t('tagline')}</p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost lang-toggle" onClick={toggle}
                lang={target} aria-label={t('ui_toggle_aria')}>
          <GlobeIcon className="icon" />
          <span>{t('ui_toggle')}</span>
        </button>
      </div>
    </header>
  );
}
