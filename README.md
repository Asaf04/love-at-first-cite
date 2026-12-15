<p align="center"><img src="public/logo.svg" alt="Love at First Cite" width="420"></p>

# Love at First Cite

Paste a reference list in one citation style and get it back in another, in Hebrew and English.
Everything runs in the browser, so nothing you paste leaves your computer. The site is static and hosted on GitHub Pages.

**Live site:** https://asaf04.github.io/love-at-first-cite/

## Supported styles

These are the styles listed on the [Bar-Ilan University Library reference tools page](https://lib.biu.ac.il/referencetools), plus the BIU Talmud Department format:

| Style | Notes |
|---|---|
| APA 7 | Hebrew follows common Israeli practice: `ו` instead of `&`, `(עורכים)`, `בתוך`, `עמ'`, `[עבודה לשם קבלת תואר …]` |
| MLA 9 | |
| Chicago 17: notes & bibliography | Bibliography entries |
| Chicago 17: author-date | Reference-list entries |
| Bluebook | Hebrew sources use the Israeli uniform citation rules (כללי האזכור האחיד) |
| BIU Talmud Dept. | Bibliography form from the department's guide *הנחיות לכתיבת עבודת מחקר*: elements separated by commas, edition shown as a superscript, `חמ"ד`/`חש"ד` for a missing place or year |

Supported source types: books (authored, edited, translated, multi-edition), journal articles, chapters in edited volumes, theses and dissertations, web pages and newspaper articles.

## How it works

* **Auto-detect**: every line is tried against all six parsers, and the most convincing parse wins. You can also choose the source style yourself.
* **Hebrew and English**: each line is handled in its own language and direction. Hebrew years (תש"ס), Hebrew numerals for volumes and pages, gershayim and geresh are all understood. Number ranges in Hebrew lines get a direction mark, so they display correctly.
* **Italics**: paste from Word or a web page and the italics are used as hints. *Copy (with italics)* and *Download .doc* keep the formatting and hanging indents.
* **Warnings**: each converted entry shows what is missing for the target style (for example, place of publication for Chicago). It also flags when only initials are available, or when the title's capitalisation was changed.

Always proofread the output. Automatic conversion is a starting point, not a substitute for the style guide.

## Development

```bash
npm install
npm run dev     # http://localhost:5173/love-at-first-cite/
npm test        # round-trip tests: every style × every source type, Hebrew and English
npm run build   # static site in dist/
```

* `src/lib/`: the citation engine (framework-free JavaScript). `parse.js` holds the parsers, `format.js` the formatters, `names.js` the name handling, and `index.js` the public API.
* `src/components/`, `src/App.jsx`: the React UI. `src/i18n.js` holds the Hebrew and English interface strings.
* `DESIGN.md`: the design language.

## Deployment

Each push to `main` runs the tests, builds the site and deploys it to GitHub Pages (`.github/workflows/deploy.yml`).
One-time setup: in the repository, go to **Settings → Pages → Source** and choose **GitHub Actions**.
