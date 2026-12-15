// UI strings for Hebrew and English. React wiring lives in components/I18n.jsx.

export const STRINGS = {
  en: {
    app_name: 'Love at First Cite',
    tagline: 'Paste your references in one citation style – get them back in another.',
    ui_toggle: 'עברית',
    ui_toggle_aria: 'Switch the interface to Hebrew',
    skip_link: 'Skip to the citation box',

    label_from: 'From',
    label_to: 'To',
    opt_auto: 'Auto-detect',
    'opt_apa': 'APA 7',
    'opt_mla': 'MLA 9',
    'opt_chicago': 'Chicago 17 – notes & bibliography',
    'opt_chicago-ad': 'Chicago 17 – author-date',
    'opt_bluebook': 'Bluebook (Israeli uniform citation for Hebrew)',
    'opt_biu-talmud': 'BIU Talmud Dept.',
    swap_aria: 'Swap source and target styles',
    swap_disabled: 'Choose a source style to swap',

    input_title: 'Your citations',
    input_hint: 'One citation per line. Hebrew and English can be mixed; italics are kept.',
    input_placeholder: 'Paste your reference list here – one citation per line…',
    examples_btn: 'Load examples',
    clear_btn: 'Clear',
    options_legend: 'Options',
    opt_sort: 'Sort alphabetically – Hebrew sources first',
    opt_case: 'Adjust English title capitalization',

    output_title: 'Converted list',
    empty_state: 'Your converted citations will appear here.',
    empty_hint: 'Paste a list into the citation box, or try the examples.',
    copy_rich: 'Copy (with italics)',
    copy_plain: 'Copy as plain text',
    download_btn: 'Download .doc',

    footer_bug_title: 'Found a bug?',
    footer_bug_text: 'If a citation was converted incorrectly or something isn’t working as expected, I’d be grateful to hear about it. Including the original citation helps a great deal.',
    footer_bug_action: 'Report an issue',
    footer_bug_subject: 'Love at First Cite – bug report',
    footer_bug_body: 'Original citation:\n\nSource style → target style:\n\nWhat went wrong:\n',
    footer_dh_title: 'Collaborations in Digital Humanities',
    footer_dh_text: 'Know of a Digital Humanities project that could use another pair of hands? I’d be glad to hear about it and explore how I might contribute.',
    footer_dh_action: 'Get in touch',
    footer_dh_subject: 'Digital Humanities collaboration',
    footer_author: 'Asaf Yahalom',
    contact_gmail: 'Write in Gmail',
    contact_outlook: 'Write in Outlook.com',
    contact_default: 'Open my email app',
    contact_copy: 'Copy email address',
    contact_copied: 'Address copied',

    status_converted: '{n} citations converted',
    status_converted_one: '1 citation converted',
    status_review: '{n} need review',
    status_review_one: '1 needs review',
    status_empty: 'Nothing to convert yet',
    copied: 'Copied to the clipboard',
    copy_failed: 'Copying failed – select the list and copy it manually',
    downloaded: 'Word file downloaded',

    warn_missing: 'Missing: {fields}',
    warn_unparsed: 'Could not recognise this citation – left unchanged',
    warn_initials: 'Only initials available – full first names are needed',
    warn_guess: 'Detected style: {style} – check the result',
    warn_case: 'Title changed to sentence case – check that proper nouns kept their capitals',
    list_sep: ', ',

    field_author: 'author',
    field_year: 'year',
    field_title: 'title',
    field_container: 'journal / book title',
    field_publisher: 'publisher',
    field_place: 'place of publication',
    field_volume: 'volume',
    field_pages: 'pages',
    field_institution: 'institution',

    type_book: 'Book',
    type_article: 'Journal article',
    type_chapter: 'Book chapter',
    type_web: 'Web page',
    type_thesis: 'Thesis',
    type_newspaper: 'Newspaper',

    detected_from: 'from {style}',
    'style_apa': 'APA',
    'style_mla': 'MLA',
    'style_chicago': 'Chicago',
    'style_chicago-ad': 'Chicago A-D',
    'style_bluebook': 'Bluebook',
    'style_biu-talmud': 'BIU Talmud',
  },

  he: {
    app_name: 'Love at First Cite',
    tagline: 'מדביקים רשימת מקורות בסגנון ציטוט אחד – ומקבלים אותה בסגנון אחר.',
    ui_toggle: 'English',
    ui_toggle_aria: 'Switch the interface to English',
    skip_link: 'דילוג לתיבת המקורות',

    label_from: 'מסגנון',
    label_to: 'לסגנון',
    opt_auto: 'זיהוי אוטומטי',
    'opt_apa': 'APA 7',
    'opt_mla': 'MLA 9',
    'opt_chicago': 'שיקגו 17 – הערות וביבליוגרפיה',
    'opt_chicago-ad': 'שיקגו 17 – מחבר-שנה',
    'opt_bluebook': 'Bluebook (כללי האזכור האחיד בעברית)',
    'opt_biu-talmud': 'המחלקה לתלמוד, בר-אילן',
    swap_aria: 'החלפה בין סגנון המקור לסגנון היעד',
    swap_disabled: 'יש לבחור סגנון מקור כדי להחליף',

    input_title: 'המקורות שלך',
    input_hint: 'מקור אחד בכל שורה. אפשר לשלב עברית ואנגלית; ההטיות (אותיות נטויות) נשמרות.',
    input_placeholder: 'הדביקו כאן את רשימת המקורות – מקור אחד בכל שורה…',
    examples_btn: 'טעינת דוגמאות',
    clear_btn: 'ניקוי',
    options_legend: 'אפשרויות',
    opt_sort: 'מיון אלפביתי – מקורות בעברית תחילה',
    opt_case: 'התאמת אותיות רישיות בכותרות באנגלית',

    output_title: 'הרשימה המומרת',
    empty_state: 'המקורות המומרים יופיעו כאן.',
    empty_hint: 'הדביקו רשימה בתיבת המקורות, או נסו את הדוגמאות.',
    copy_rich: 'העתקה (עם הטיות)',
    copy_plain: 'העתקה כטקסט פשוט',
    download_btn: 'הורדה כקובץ Word',

    footer_bug_title: 'מצאתם תקלה?',
    footer_bug_text: 'אם מקור הומר באופן שגוי או שמשהו אינו פועל כמצופה, אשמח לשמוע. צירוף המקור המקורי יעזור מאוד באיתור הבעיה.',
    footer_bug_action: 'דיווח על תקלה',
    footer_bug_subject: 'Love at First Cite – דיווח על תקלה',
    footer_bug_body: 'המקור המקורי:\n\nמסגנון → לסגנון:\n\nמה השתבש:\n',
    footer_dh_title: 'שיתופי פעולה במדעי הרוח הדיגיטליים',
    footer_dh_text: 'מכירים פרויקט במדעי הרוח הדיגיטליים שזקוק לזוג ידיים נוסף? אשמח לשמוע עליו ולבחון כיצד אוכל לתרום.',
    footer_dh_action: 'צרו קשר',
    footer_dh_subject: 'שיתוף פעולה במדעי הרוח הדיגיטליים',
    footer_author: 'אסף יהלום',
    contact_gmail: 'כתיבה ב-Gmail',
    contact_outlook: 'כתיבה ב-Outlook.com',
    contact_default: 'פתיחה בתוכנת הדואר שלי',
    contact_copy: 'העתקת כתובת הדוא"ל',
    contact_copied: 'הכתובת הועתקה',

    status_converted: '{n} מקורות הומרו',
    status_converted_one: 'מקור אחד הומר',
    status_review: '{n} דורשים בדיקה',
    status_review_one: 'אחד דורש בדיקה',
    status_empty: 'אין עדיין מה להמיר',
    copied: 'הועתק ללוח',
    copy_failed: 'ההעתקה נכשלה – סמנו את הרשימה והעתיקו ידנית',
    downloaded: 'קובץ ה-Word ירד למחשב',

    warn_missing: 'חסר: {fields}',
    warn_unparsed: 'לא הצלחנו לזהות את המקור – הוא נשאר כמו שהוא',
    warn_initials: 'מופיעים ראשי תיבות בלבד – נדרשים שמות פרטיים מלאים',
    warn_guess: 'זוהה סגנון {style} – כדאי לבדוק את התוצאה',
    warn_case: 'הכותרת הומרה לאותיות קטנות (sentence case) – כדאי לוודא ששמות פרטיים נשארו באות גדולה',
    list_sep: ', ',

    field_author: 'מחבר',
    field_year: 'שנה',
    field_title: 'כותר',
    field_container: 'שם כתב העת / הספר',
    field_publisher: 'הוצאה לאור',
    field_place: 'מקום הוצאה',
    field_volume: 'כרך',
    field_pages: 'עמודים',
    field_institution: 'מוסד',

    type_book: 'ספר',
    type_article: 'מאמר בכתב עת',
    type_chapter: 'פרק בספר',
    type_web: 'דף אינטרנט',
    type_thesis: 'עבודת גמר',
    type_newspaper: 'עיתון',

    detected_from: 'מ-{style}',
    'style_apa': 'APA',
    'style_mla': 'MLA',
    'style_chicago': 'שיקגו',
    'style_chicago-ad': 'שיקגו מחבר-שנה',
    'style_bluebook': 'Bluebook',
    'style_biu-talmud': 'תלמוד בר-אילן',
  },
};

export const LANGS = ['en', 'he'];
const KEY = 'ui-lang';

export function initialLang() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'he' || saved === 'en') return saved;
  } catch { /* storage unavailable */ }
  return (navigator.language || '').toLowerCase().startsWith('he') ? 'he' : 'en';
}

export function storeLang(lang) {
  try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
}

export function dirOf(lang) {
  return lang === 'he' ? 'rtl' : 'ltr';
}

/** Look up a key for a language, interpolating {var}s. Falls back to English, then the key. */
export function translate(lang, key, vars) {
  const s = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
}
