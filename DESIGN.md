# Love at First Cite – design language

## Concept
**A reading room, not a dashboard.** Warm paper surfaces, a deep library-binding teal for ink, and one
rubric red used sparingly (errors, the "love" in the name). Citation text is set like a printed
reference list: a serif face, generous leading and a hanging indent. UI chrome stays in a clear
Hebrew/Latin sans so the citations are the most "bookish" thing on the page. No gradients, no glow.

## Color tokens (`src/styles.css`, `:root`)
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f6f3ec` | `#14181b` | page |
| `--surface` | `#fffdf8` | `#1c2125` | panels, controls |
| `--surface-sunk` | `#f1ede4` | `#171b1e` | input well, footer |
| `--border` / `--border-strong` | `#ddd5c6` / `#b9ae9b` | `#2f373d` / `#4a545b` | hairlines / control outlines |
| `--text` | `#1c2226` | `#e9e5dc` | body |
| `--text-muted` | `#59636b` | `#a6adb3` | hints, labels (≥ 5.5:1 on surface) |
| `--ink` / `--ink-hover` | `#1f5964` / `#17474f` | `#7fc4ce` / `#9dd4dc` | primary buttons, links, focus family |
| `--ink-soft` | `#e3eeee` | `#1f3337` | type badge, hover wash |
| `--on-ink` | `#ffffff` | `#0f1b1e` | text on `--ink` (≥ 7:1) |
| `--accent` / `--accent-soft` | `#a3343f` / `#f7e6e6` | `#ec8c95` / `#3a2226` | error toast |
| `--warn-text` / `--warn-bg` / `--warn-border` | `#7a4b00` / `#fbf0d6` / `#e7c983` | `#f1c86f` / `#2d2615` / `#6b5520` | warning notes |
| `--fail-bg` / `--fail-border` | `#fbeceb` / `#d99a96` | `#2f1d1d` / `#7a3f3c` | unparsed entries |
| `--focus` | `#2b7a88` | `#8fd3dd` | focus ring |

Dark values switch automatically via `prefers-color-scheme: dark`.

## Typography
- **UI:** Assistant (Google Fonts, Hebrew + Latin) → Segoe UI, Arial Hebrew, Arial, system-ui.
- **Citations:** Source Serif 4 for Latin (true italics, old-style figures) with Frank Ruhl Libre picked up
  per glyph for Hebrew → David Libre, David, Times New Roman, Georgia. Source Serif has no Hebrew glyphs,
  so the browser falls through to Frank Ruhl Libre for Hebrew automatically.
- Loaded via `<link>` with `display=swap`.
- Scale (rem): 0.8125 · 0.9375 · **1.0625 (base)** · 1.25 · 1.625 · 2.125. UI line-height 1.5, citations 1.7.
- Field labels: small caps-style uppercase + tracking in English; plain, slightly larger, untracked in Hebrew.
- Hebrew has no real italic. `<i>` inside Hebrew citations also gets weight 500 so emphasis stays visible.

## Spacing & shape
- Spacing on a 4 px grid: `--sp-1..7` = 4, 8, 12, 16, 24, 32, 48 px.
- Radii: `--r-sm` 6 (notes), `--r-md` 10 (controls, wells), `--r-lg` 14 (panels), `--r-pill` (badges, toast, icon button).
- Controls are at least 44 px tall (`--control-h`).
- Hanging indent: `--hang` 2.25em (1.75em on mobile).

## Components
- **Buttons:** `.btn-primary` (ink fill, one per panel at most), `.btn-secondary` (surface + strong
  border, ink text), `.btn-ghost` (text only), `.btn-icon` (round, 44 px). Hover darkens or washes; active
  nudges 1 px; disabled at 45 % opacity.
- **Select:** native `<select>` with `appearance: none`, a CSS chevron placed with `inset-inline-end`
  (the chevron itself uses physical borders so it does not mirror).
- **Checkbox:** native input, `accent-color: var(--ink)`, 1.2 rem, the whole label is clickable.
- **Panel:** surface, 1 px border, `--r-lg`, soft shadow, 24 px padding (16 on mobile).
- **Input well:** sunk surface, serif, `unicode-bidi: plaintext` so each line takes its own direction;
  the placeholder comes from `data-placeholder`.
- **Result entry:** hairline separators. A 3 px `border-inline-start` shows state: transparent when ok,
  warn-border when there are warnings, fail-border + fail-bg when unparsed. It fades in with a 4 px rise.
- **Badges:** pill, 13 px semibold. `badge-type` uses an ink-soft fill; `badge-style` is outlined and muted.
- **Warning note:** warn-bg chip with a triangle icon, fit to content, under the badges.
- **Toast:** dark pill (inverted text/bg), bottom center, fades and rises 200 ms, auto-hides after 2.4 s.
  `.toast-error` uses the accent.
- **Empty state:** centered serif message over faint ruled lines like a notebook.

## RTL / LTR
- Only logical properties (`margin-inline`, `padding-inline-start`, `inset-inline-end`,
  `border-inline-start`, `text-align: start`), so `<html dir="rtl">` mirrors the whole layout.
- The UI language sets `<html lang dir>`, written before first paint from `localStorage('ui-lang')`.
- Every result `<li>` gets its own `dir`/`lang` from the converter. Badges and warnings sit on the
  citation's start side but carry `dir`/`lang` of the UI language so their text reads correctly.
- The brand name is always Latin (`lang="en" dir="ltr"`).
- Symmetric icons (swap ⇄) are not mirrored.

## Accessibility
- Text and UI contrast is WCAG AA or better in both themes (body ≥ 12:1, muted ≥ 5.5:1, on-ink ≥ 7:1,
  warn text on warn bg ≥ 6:1).
- Visible 3 px `--focus` outline on every focusable element via `:focus-visible`. Inputs use a 3 px halo.
- Skip link, labelled selects, `fieldset/legend` for options, `role="textbox" aria-multiline` on the
  editor, `role="status"` for the status line and the toast.
- `prefers-reduced-motion` removes animations and transitions. `forced-colors` restores borders.
- 44 px touch targets. On ≤ 520 px the swap button rotates to ↕ between the stacked selects.

## Layout & print
- Max width 76 rem. Style bar with from / swap / to, then two equal panels (stacked at ≤ 800 px).
- Print shows only the converted list: no chrome, no meta, 12 pt serif, entries kept whole.
