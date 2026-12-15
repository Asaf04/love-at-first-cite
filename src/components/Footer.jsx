import { useI18n } from './I18n.jsx';

const CONTACT_EMAIL = 'asafya007@gmail.com';

const iconBase = {
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false',
};

const BugIcon = (p) => (
  <svg {...iconBase} {...p}>
    <rect x="7.5" y="8" width="9" height="12" rx="4.5" />
    <path d="M9.5 8V6.8a2.5 2.5 0 0 1 5 0V8M12 12v8M3.5 13h4M16.5 13h4M4.5 8.5l3.2 2M19.5 8.5l-3.2 2M4.5 18.5l3.3-1.8M19.5 18.5l-3.3-1.8" />
  </svg>
);

const CollabIcon = (p) => (
  <svg {...iconBase} {...p}>
    <circle cx="8.5" cy="8" r="3" />
    <circle cx="16.5" cy="9.5" r="2.5" />
    <path d="M3 19.5c.4-3.2 2.7-5.2 5.5-5.2s5.1 2 5.5 5.2M14.2 14.6c.7-.4 1.5-.6 2.3-.6 2.3 0 4.1 1.7 4.5 4.4" />
  </svg>
);

const MailIcon = (p) => (
  <svg {...iconBase} {...p}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
    <path d="m4 7 8 6 8-6" />
  </svg>
);

function mailto(subject, body = '') {
  const params = [`subject=${encodeURIComponent(subject)}`];
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}?${params.join('&')}`;
}

function ContactCard({ icon: Icon, tone, title, text, action, href }) {
  return (
    <section className={`contact-card contact-card--${tone}`}>
      <span className="contact-card__icon"><Icon /></span>
      <div className="contact-card__body">
        <h2 className="contact-card__title">{title}</h2>
        <p className="contact-card__text">{text}</p>
        <a className="contact-card__link" href={href}>
          <MailIcon className="icon" />
          <span>{action}</span>
        </a>
      </div>
    </section>
  );
}

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="contact-grid">
          <ContactCard
            icon={BugIcon}
            tone="bug"
            title={t('footer_bug_title')}
            text={t('footer_bug_text')}
            action={t('footer_bug_action')}
            href={mailto(t('footer_bug_subject'), t('footer_bug_body'))}
          />
          <ContactCard
            icon={CollabIcon}
            tone="collab"
            title={t('footer_dh_title')}
            text={t('footer_dh_text')}
            action={t('footer_dh_action')}
            href={mailto(t('footer_dh_subject'))}
          />
        </div>
        <p className="footer-meta">
          <span>Love at First Cite</span>
          <span aria-hidden="true">·</span>
          <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a>
        </p>
      </div>
    </footer>
  );
}
