import '../styles/logo.css';

/**
 * Brand mark: two quotation marks, one ink and one rubric red, leaning together into a heart.
 * Colors come from the theme tokens (--ink / --accent) via logo.css, so it follows light/dark.
 * Decorative by default (the brand name is always visible next to it); pass `title` to label it.
 */
export default function Logo({ title, className = '', ...rest }) {
  const labelled = Boolean(title);
  return (
    <svg viewBox="0 0 48 48" className={`logo-mark ${className}`.trim()}
         {...(labelled ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
         focusable="false" {...rest}>
      <path className="logo-quote logo-quote-ink"
            d="M15 7.5A8.5 8.5 0 0 0 7.64 20.25C10.5 26.5 17 33 23.3 40.5C23.8 34 22.6 27.6 19.25 23.36A8.5 8.5 0 0 0 15 7.5Z" />
      <path className="logo-quote logo-quote-accent"
            d="M33 7.5A8.5 8.5 0 0 1 40.36 20.25C37.5 26.5 31 33 24.7 40.5C24.2 34 25.4 27.6 28.75 23.36A8.5 8.5 0 0 1 33 7.5Z" />
    </svg>
  );
}
