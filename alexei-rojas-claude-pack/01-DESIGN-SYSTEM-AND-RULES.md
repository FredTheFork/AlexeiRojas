# Alexéi Rojas — Website Design System, Markup, Styles and Code

**One-file brief for a full visual redesign of the Alexéi Rojas website.**

This pack was generated directly from the live repository
(`FredTheFork/AlexeiRojas`, branch `main`, commit `768a8e9`). It contains 100 % of the
code that renders the public website, plus the complete admin app, service worker,
backend API, database schema, configuration and asset inventory. Nothing has been
summarised away — where code appears, it is the real, complete source, formatted
only with Prettier for readability.

> **If you only read one thing:** read the [Rules](#rules-for-this-whole-pack-read-before-editing-anything)
> and then [§1.3](#13--the-design-token-system-the-whole-brand-in-one-block). Those two
> sections contain everything needed to restyle the site safely.

---

## Table of contents

- **File 01 — Design system and rules** *(this file)*
  - §1.1 Rules for the whole pack
  - §1.2 Brand, positioning and voice
  - §1.3 The design token system (the whole brand in one block)
  - §1.4 Type scale
  - §1.5 Space scale and layout grid
  - §1.6 The component inventory (every visual pattern on the site)
  - §1.7 Page anatomy, page by page
  - §1.8 Responsive behaviour
  - §1.9 Motion
  - §1.10 Accessibility
  - §1.11 Dark mode
  - §1.12 How to do a redesign in four steps
- **File 02 — Public site markup** — shell + all nine pages with exact HTML
- **File 03 — Public site styles** — the complete stylesheet, annotated
- **File 04 — Public site code** — the complete JavaScript
- **File 05 — Platform, admin and deployment**

---

# Rules for this whole pack (read before editing anything)

You are working on the **Alexéi Rojas** website — a personal site for a professional
goalkeeper at FC Penafiel (Liga Portugal 2) who is also a speaker and mentor. It is
built from plain HTML, CSS and vanilla JavaScript. **There is no framework, no build
step, no Tailwind, no React.** Everything you change is hand-written CSS and small
template strings inside JavaScript.

## How the pack is ordered

| Order | File | What it covers |
|---|---|---|
| 1 | `01-DESIGN-SYSTEM-AND-RULES.md` | **Read first.** Brand, colour tokens, type scale, spacing, every pattern, editing rules |
| 2 | `02-PUBLIC-SITE-MARKUP.md` | The exact HTML of the shell, header, footer and all 9 public pages, page by page |
| 3 | `03-PUBLIC-SITE-STYLES.md` | **(★ the main styling file)** Every rule of the public stylesheet |
| 4 | `04-PUBLIC-SITE-CODE.md` | Public JavaScript: page router, templates, form engine, scroll animation |
| 5 | `05-PLATFORM-ADMIN-AND-DEPLOYMENT.md` | Admin PWA, service worker, backend API, database, deployment config, fonts and media inventory |

`02`, `04` and `05` also contain the real, complete, formatted source code. Nothing is
abridged and nothing is summarised away. Fonts, icons, photographs and video are
binary files and cannot live in a Markdown file; the complete inventory with exact
paths, pixel sizes and alt text is in file `05`, so you always know what each file is.

## What happens to your changes (important)

The maintainer takes your edited file, extracts the code blocks and restores them to
the repository. So that this round-trip is lossless:

1. **Change code only inside fenced code blocks.** Prose outside code blocks can be
   edited freely — it is guidance, not deployed code.
2. Keep each file's **code fence info strings** as they are. The fences used are
   `html`, `css`, `js`, `json`, `python`, `bash` and `text`. One fence = one original
   source file, and the heading immediately above the fence names that file's path.
   If a fence has a title attribute such as `title="public/index.html"`, that path is
   the destination. Two documentation files that themselves contain Markdown fences
   (`README.md`, `DEPLOYMENT.md`) are wrapped in **four** backticks so they cannot end
   their own block early — keep the four-backtick form for those.
3. **Do not reformat beyond what your change needs.** The code has already been
   formatted once with Prettier; the source uses 2-space indentation, single quotes in
   JavaScript and ASCII-only CSS (see below). Keep line endings as LF.
4. **Never edit the two placeholder blocks of `public/index.html`.** That file contains
   two lines that look like this:

   ```
   __PACK_PUBLIC_CSS__      (inside <style>)      placeholder for file 03 §3.1
   __PACK_PUBLIC_JS__       (inside <script>)     placeholder for file 04 §4.1
   ```

   They are markers for the build pipeline that produced this pack. Always return
   file `public/index.html` with those two marker lines still in place, unedited.

## Non-negotiables (the site breaks or fails its tests without them)

1. **Keep the stylesheet ASCII-only.** The public CSS contains exactly one
   non-ASCII character today — an `É` inside a comment ("Hero: same-width ALEXÉI /
   ROJAS lockup"). Do not add any others. Write `\2192` for →, `\201C` / `\201D`
   for “ ”, `\2019` for ’, `\00A0` for a non-breaking space inside `content:`.
   Typographic characters are fine in HTML and inside JavaScript strings (those
   files are UTF-8), including curly quotes, the en dash –, the accented é and the
   arrow →.
2. **JavaScript stays vanilla.** No modules, no imports, no bundler. The public
   script is one inline classic `<script>` executed in document order. Do not use
   `type="module"` on the public site.
3. **All hooks stay put.** These attributes are read by scripts or tests. Styling
   changes must never rename or delete them:
   - `data-sc`, `data-t`, `data-l`, `data-submission-id` — the public form engine
   - `#app`, `#nv`, `#fl`, `id="spf"` — the public router and anchor targets
   - the nine route keys `home about career honours speaking mentoring impact media
     contact` — the `location.hash` routes
   - `data-action`, `data-nav`, `data-enquiry`, `data-category`, `data-stat`,
     `data-pref`, `data-disable-device`, `data-notification` — the admin PWA
   - form ids and input names (`#contact-name`, `#mentoring-email`, `name="website"`
     honeypot, …) — the API validates these exact names in `server/app.js`
4. **Accessibility is part of the design.** Keep visible focus rings
   (`:focus-visible`), keep `aria-*` attributes, keep the 44 px minimum touch target
   on interactive elements, keep the `prefers-reduced-motion` escape hatch and keep
   the honeypot field (`class="hpot"`) visually hidden, not removed.
5. **No external dependencies.** No new CDN links, no Google Fonts beyond the one
   `<link>` that already exists, no icon libraries, no animation libraries. The
   Content-Security-Policy for `/admin/*` even forbids them (`default-src 'self'`).
6. **Do not put secrets in code.** Never write API keys, passwords or tokens into
   any file in this pack.
7. **Media paths must not change.** If a design needs a different image, choose a
   different key from the existing inventory in file 05 §5.9 — never point at a file
   that does not exist.
8. **No screenshots or fake content.** Never replace live text with lorem ipsum or a
   placeholder image. All copy is real, factual biography; keep facts accurate.

## The one-paragraph summary of the brand

The site is an editorial, typographic portfolio — not a template. It pairs a
condensed, extra-bold display typeface (Big Shoulders Display) set in tightly
tracked uppercase with a quiet grotesque for body copy (Hanken Grotesk). The main
surface is a warm paper tone, the ink is near-black, and one saturated brick red is
the only accent. Dark "bands" (career, hero, footer) punctuate the page. Layouts
are built from a small set of primitives: a 1200 px column (`.w`), numbered
sections (`.sc` with an automatic 01, 02, 03… counter), horizontal rules between
sections, and generous 72–112 px spacing. A photographic hero has an animated,
scroll-reactive wordmark and a looping video inside the word "ROJAS". Restraint
matters: generous white space, few colours, no shadows except the hero cut-out, and
a single pill button shape.


---

# §1.2 — Brand, positioning and voice

## Who the site is for

Alexéi Rojas Fedorushchenko — goalkeeper at FC Penafiel (Liga Portugal 2, shirt 12),
Colombia youth international (U17/U20, third place at the 2025 FIFA U20 World Cup),
former Chelsea and Arsenal academy player, speaker and mentor. Born 28 September
2005 in Basildon, England, to a Colombian father and a Russian mother. He speaks
English, Spanish and Russian.

## The three things the site sells

1. **Speaking** — keynotes, panels, school and university visits on football,
   sustainability in sport, resilience and growing up between cultures.
2. **Mentoring** — one-to-one conversations with young footballers and goalkeepers.
3. **Media and partnerships** — interviews, podcasts, collaborations.

## Voice

First person, plain-spoken, specific, modest. Say "I", not "Alexéi". Short factual
sentences ("I trained under Mikel Arteta alongside David Raya."). Never oversell and
never invent honours. Where a claim is limited, the copy says so — keep that tone
("I did not make a senior appearance for Arsenal", "I support the initiative and did
not found it"). British spelling (organisation, recognise, favourite, colour),
"€" only if ever needed, and dates in British order (18 July 2026). Use the correct
accents: **Alexéi** and **Fedórushchenko**-style diacritics as already used; the name
is written "Alexéi Rojas Fedorushchenko".

## Numbers and facts that must stay true

| Fact | Value used on the site |
|---|---|
| Shirt number | 12 (used as the brand mark) |
| Club | FC Penafiel, Liga Portugal 2, 2026/27 |
| Born | 28 September 2005, Basildon, England |
| Height | 1.86 m (approx.) |
| Languages | English, Spanish and Russian |
| School | Parmiter's School, Hertfordshire |
| Arsenal years | 2019–2026, first professional contract July 2024 |
| Goalkeeping heroes | Petr Čech, David Ospina, David Raya |
| Colombia honours | 2025 U20 World Cup 3rd, 2025 & 2023 South American U20 3rd, 2022 Bolivarian Games bronze |
| Club honour | 2022–23 FA Youth Cup runner-up (Arsenal U21) |

## Image and art direction

- Photographic, documentary style. Real match, training and stage photography.
- Palette of grass green, floodlight dark, warm paper and brick red.
- Typography does most of the work. Prefer type and space to decoration.
- The wordmark is artwork (`hero-alexei.svg`), not live text — do not try to retype it.
- If you introduce a new visual idea, keep it quiet and typographic so it feels
  native to the existing pages.


---

# §1.3 — The design token system (the whole brand in one block)

The entire public site is themed by CSS custom properties declared on `:root` in
`public/index.html` (file 03 §3.1). Every component reads these variables, so a
redesign can start here. This is the exact current declaration, formatted — the
shipped **Floodlight** palette:

```css
:root {
  /* Asset token */
  --gr: url("/assets/media/grass.jpg");     /* pitch-grass texture (declared, not yet used by a rule) */

  /* Dark theme surfaces — the default */
  --bg: #0b0b0c;   /* page background — warm near-black */
  --fg: #f1ede6;   /* primary ink — warm off-white */
  --mu: #a9a7a0;   /* muted text — warm grey */
  --ln: #26262a;   /* hairline rules and borders */
  --cd: #141416;   /* card / inset surface */

  /* Accents and action */
  --ac: #ff6a47;   /* accent — signal red used for numerals, hovers, marks */
  --ab: #ff5a36;   /* stronger signal red, for small text that must clear AA */
  --oa: #0b0b0c;   /* ink that sits on the accent */
  --er: #ff8a7a;   /* error red */

  /* Paper "band" surfaces — the inverse of the page */
  --bd: #ece8df;   /* band background — paper */
  --bt: #0d0d0e;   /* band text */
  --bm: #55554f;   /* band muted text */
  --bl: #cfcac0;   /* band hairline */
  --bc: #e2ddd2;   /* band card surface */
  --bac: #b52e18;  /* band accent (one step darker so it passes AA on band cards) */
  --bai: #ffffff;  /* ink that sits on the band accent */

  /* Outline numerals */
  --nr: #f1ede6;   /* the ring colour for outline numerals (flips per surface) */

  /* Space scale */
  --s1: 8px;
  --s2: 16px;
  --s3: 24px;
  --s4: 40px;
  --s5: 72px;
  --s6: 112px;

  /* Type families */
  --fd: "Big Shoulders Display", Impact, "Arial Narrow", sans-serif;  /* display */
  --fb: "Hanken Grotesk", system-ui, sans-serif;                       /* body */

  box-sizing: border-box;
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  color-scheme: dark;
}
```

**The default is dark.** A browser in light mode gets the paper palette through
`@media (prefers-color-scheme: light)`. Both explicit overrides exist too, so a future
toggle can pin either palette:

```css
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) { /* paper values */ }
}
:root[data-theme="dark"]  { /* dark values, restated */ }
:root[data-theme="light"] { /* paper values, restated */ }
```

In light mode every token flips: `--bg: #f3f1ec`, `--fg: #0e1011`, `--mu: #5c5d59`,
`--ln: #d8d5cc`, `--cd: #eae7df`, `--ac/--ab: #b52e18`, `--oa: #ffffff`,
`--er: #b3261e`, `--bd: #0e1011`, `--bt: #f3f1ec`, `--bm: #a3a29c`, `--bl: #2b2d2f`,
`--bc: #181a1c`, `--bac: #ff7a5c`, `--bai: #0b0b0c`, `--nr: #0e1011`. Note
`color-scheme` flips too, so form controls and scrollbars match.

**How the two remapped scopes work.** `.hero` and `.ft` are always dark; `.band` is
always the inverse of the page. They do not use a different stylesheet — they
re-declare the same variable names on themselves, so every nested component flips
automatically:

```css
.hero, .ft { --bg: #0b0b0c; --fg: #f1ede6; --mu: #a9a7a0; --ln: #26262a;
             --cd: #141416; --ac: #ff6a47; --ab: #ff5a36; --oa: #0b0b0c;
             --er: #ff8a7a; --nr: #f1ede6; }

.band { --bg: var(--bd); --fg: var(--bt); --mu: var(--bm); --ln: var(--bl);
        --cd: var(--bc); --ac: var(--bac); --ab: var(--bac); --oa: var(--bai);
        --nr: var(--bt); }
```

That trick is the heart of the design system: **components are written once against
`--bg/--fg/--mu/--ln/--cd/--ac` and they work on paper and on dark automatically.**

> **Legacy (pre-Floodlight).** The default used to be light, with
> `--bg: #F3F1EC`, `--fg: #0E1011`, `--ac: #C5321A`, and a shared dark set
> (`--bd: #0E1011`, `--bt: #F3F1EC`, `--bm: #A3A29C`, `--bl: #2B2D2F`,
> `--bc: #181A1C`) applied to `.hero`, `.band` **and** `.ft` together. If a
> reference file still shows those values, it describes the previous design.

**Colours in use (complete list).** Public site: `#0b0b0c`, `#f1ede6`, `#a9a7a0`,
`#26262a`, `#141416`, `#ff6a47`, `#ff5a36`, `#ff8a7a`, `#ece8df`, `#0d0d0e`,
`#55554f`, `#cfcac0`, `#e2ddd2`, `#b52e18`, `#ffffff`, `#f3f1ec`, `#0e1011`,
`#5c5d59`, `#d8d5cc`, `#eae7df`, `#b3261e`, `#a3a29c`, `#2b2d2f`, `#181a1c`,
`#ff7a5c`, `#173a1c` (the video letterbox behind the ROJAS mask). Admin app: its own
palette of 64 values (see file 05 §5.4) led by `#F3F1EC` paper, `#171A1C` ink,
`#C5321A` red, `#3F6752` green.

**Contrast.** Every text pair in every mode clears WCAG AA (4.5:1): body ink is
16.9:1, muted text 8.2:1 (dark) and 5.9:1 (light), and accent text 6.9:1 on the dark
page. The paper accent is `#b52e18` rather than `#c5321a` because `#c5321a` reaches
only 4.42:1 on the light card surface; `#b52e18` reaches 5.04:1.

**Fonts.** Two families, both self-hosted for the admin app and loaded from Google
Fonts for the public site:

| Token | Family | Weights used | Where the file lives |
|---|---|---|---|
| `--fd` | Big Shoulders Display | 700, 800, 900 (ExtraBold file is 800) | Google Fonts for `/`; `/admin/assets/display.ttf` for `/admin/` |
| `--fb` | Hanken Grotesk | 400, 600, 700 | Google Fonts for `/`; `/admin/assets/body*.ttf` |
| (admin only) | Teko SemiBold — "Shirt Number" | 600 | `/admin/assets/number.ttf`, also embedded base64 inside `public/index.html` |

The shirt-number face appears in two places: the admin brand mark and the roundel in
the public header (`.mk`, the "12"). It is embedded as a base64 `@font-face` inside
the public stylesheet, restricted to the digits 1–2 (`unicode-range: U+0031-0032`) —
that big `data:font/ttf;base64,…` line in the stylesheet is intentional, not noise.


---

# §1.4 — Type scale

All display headings are uppercase, tightly leaded (line-height 0.92), extra bold and
allowed to wrap anywhere (`overflow-wrap: anywhere`) so long words never overflow.

| Role | Selector | Size | Family / weight | Notes |
|---|---|---|---|---|
| Page hero title | `.h1s` | `clamp(1.9rem, 3.2vw, 2.8rem)` | display 800 | line-height 1; used on the home hero |
| Sub-page title | `.ph1 h1` | `clamp(3rem, 7vw, 6.2rem)` | display 800 | every page except home |
| Section heading | `.sc > h2` | `clamp(2.2rem, 4.6vw, 3.9rem)` | display 800 | preceded by the automatic `(01)` counter |
| Band heading / footer call to action | `.ft h2`, `.fc h2` | inherits `h2` | display 800 | `.fc h2` is capped at `14ch` |
| Card title | `h3` | `1.2rem` | body 600 | `.wc h3` is `1.35rem` |
| Wordmark callout in footer | `.big` | `clamp(6rem, 30vw, 28rem)` | display 900 | colour `--ln`, the giant "ROJAS" |
| Currently card figure | `.now b` | `1.7rem` | display 800 | |
| Timeline year | `.tl strong` | `1.5rem` | display 800 | |
| Body copy | `body` | `17px / 1.65` | body 400 | `max-width: 64ch` on paragraphs |
| Lead paragraph | `.lead` | `1.2rem` | body 400, `--mu` | `max-width: 54ch` |
| Small label / eyebrow | `.lb`, `.ey` | `13px` | body 600, `letter-spacing: .04em` | `--mu` |
| Table-ish definition label | `.fa dt` | `14px` | body 400 | `--mu` |
| Button | `.btn` | `15px` | body 600 | |
| Nav link | `nav a` | `15px` | body 400 | |
| Brand name / role | `.brand-name` / `.brand-role` | `15px` / `9px` | 700 / 600, `letter-spacing -.02em` / `.18em` | |
| Micro copy | `.cp`, `.tm` | `13–14px` | body 400 | |

The whole hierarchy is fluid: three `clamp()` values plus one 30 vw clamp for the
footer wordmark. There are no fixed breakpoint type jumps apart from the small-screen
space-scale reduction at 620 px.

**Section numbering.** `main` resets a CSS counter. Each `.sc` section heading
increments it and prints `(01)`, `(02)`, … in `--ac` above the title:

```css
main { counter-reset: n; }
.sc > h2::before {
  counter-increment: n;
  content: "(" counter(n, decimal-leading-zero) ")";
  display: block;
  font: 600 13px var(--fb);
  color: var(--ac);
  margin-bottom: var(--s1);
}
```

This is a signature part of the design. If you restyle headings, keep the numbering
or deliberately replace it with something equally distinctive.


---

# §1.5 — Space scale and layout

```
--s1: 8px    --s2: 16px   --s3: 24px   --s4: 40px   --s5: 72px   --s6: 112px
```

`--s5` and `--s6` collapse to 40 px and 64 px below 620 px, which is the only
responsive change to the scale.

## The column

`.w` is the single layout container: `max-width: 1200px; margin: 0 auto`, with
horizontal padding `clamp(16px, 4vw, 24px)`. Every section uses it. There is no
separate narrow or wide variant; narrower measures are achieved by the element's own
`max-width` (`p` 64ch, `.lead` 54ch, `.fc h2` 14ch, forms 700px).

## Section rhythm

```css
.sc { margin-top: var(--s6); }          /* 112px before every section */
.sc::before {                            /* hairline rule above the section */
  content: ""; display: block;
  border-top: 1px solid var(--ln);
  margin-bottom: var(--s3);
}
.sc > h2 { margin-bottom: var(--s4); }   /* 40px under every section title */
```

A `.band` is the dark version: it removes the hairline (`.band .sc::before` is
hidden), adds 72 px vertical padding and a 112 px top margin.

## Grids

| Class | Behaviour |
|---|---|
| `.g2` | `repeat(auto-fit, minmax(min(100%, 320px), 1fr))`, 24 px gap |
| `.g3` | `repeat(auto-fit, minmax(min(100%, 300px), 1fr))`, 24 px gap |
| `.gl` | gallery: four fixed columns with a 2 × 2 lead frame and `grid-auto-flow: dense`; two columns below 820 px |
| `.ix` | fixed two-column intro: `minmax(0, 5fr) minmax(0, 6fr)`, 72 px gap; stacks below 820 px |
| `.ph1` | page hero: text column + 380 px portrait, aligned to the bottom; stacks below 820 px |
| `.tl` | timeline rows: `150px | 1fr | 300px` (the third column only when a photo exists); `.tl.sm` uses `130px | 1fr` |
| `.pr` | press rows: `180px | 1fr | auto`; below 700 px the meta line and arrow share row one and the headline wraps beneath |
| `.fg` | footer: two equal columns; stacks below 700 px |
| `.fn` | footer links: CSS `columns: 2` |

All grid children are forced to `min-width: 0` so long words cannot blow the grid out
(`.g2 > *, .g3 > *, .ix > *, .ph1 > *, .fg > *, .tl li > *, .pr > *, .fl`).

## Buttons and rows

`.row` is the button cluster: flex, wraps, 16 px gap, 24 px top margin.

`.btn` is a 48 px minimum-height pill: `border-radius: 999px`, 26 px horizontal
padding, 1 px border, `font: 700 13px` uppercase with .08em tracking. Three variants:

- **filled** (default) — `--fg` background with `--bg` text, so it inverts with the
  theme; hovers to `--ab` red with `--bai` ink, and lifts 2 px
- **`.o` outline** — transparent with a `--fg` (38% mixed) border; hovers to the same
  red fill
- **`.g` with arrow** — appends a `\2192` arrow inside a 28 px circular chip that
  inverts on hover

The filled button deliberately paints with *ink* rather than a fixed accent: a
hard-coded red fill cannot follow a theme, and on paper it would clash with the
band's own accent.


---

# §1.6 — The component inventory

Every visual pattern on the public site, with the exact markup and the stylesheet
section that owns it. Use this as a checklist while redesigning: if a component is
missing from your redesign, it will still appear on the site.

| # | Pattern | Class(es) | Lives on | Stylesheet section |
|---|---|---|---|---|
| 1 | Sticky header with brand roundel and nav | `.hd`, `.lg`, `.mk`, `.brand-name`, `.brand-role`, `nav` | all pages | 03 §3.6 |
| 2 | Photographic hero with animated wordmark and video | `.hero`, `.stage`, `.name-art`, `.rojas`, `.hero-cutout`, `.hh`, `.hc`, `.h1s` | home | 03 §3.8 |
| 3 | "Currently" fact card | `.now` | home | 03 §3.8 |
| 4 | Page hero (title left, portrait right) | `.ph1`, `.ti` | about, career, honours, speaking, mentoring, impact, media, contact | 03 §3.9 |
| 5 | Numbered section | `.sc` | everywhere | 03 §3.5 |
| 6 | Dark band | `.band` | home (career) | 03 §3.5 |
| 7 | Image + text split | `.ix` | home about, home career, career | 03 §3.9 |
| 8 | Lead + body paragraph pair | `.lead` | page heroes, about | 03 §3.4 |
| 9 | Fact definition list | `.fa` | home about | 03 §3.10 |
| 10 | Service card with photo ("How I can work with you") | `.wc`, `.ar` | home | 03 §3.11 |
| 11 | Content card | `.cd` | honours, speaking topics, impact partners, media cards | 03 §3.11 |
| 12 | Timeline / history list | `.tl`, `.tl.sm`, `strong` | home career, career, speaking history | 03 §3.12 |
| 13 | Press row | `.pr` | home press | 03 §3.13 |
| 14 | Photo gallery | `.gl` | media | 03 §3.14 |
| 15 | Bulleted list with red markers | `.ls` | about, speaking, mentoring, career | 03 §3.14 |
| 16 | Form + floating-style underline inputs | `.fm`, `.fl`, `.er`, `.hpot`, `.st`, `.ok` | speaking, mentoring, contact | 03 §3.15 |
| 17 | Success state | `.ok` | after any form submit | 03 §3.15 |
| 18 | Footer with call to action, link columns and giant wordmark | `.ft`, `.fc`, `.fg`, `.fn`, `.fb`, `.big`, `.cp` | all pages | 03 §3.16 |
| 19 | Media ratio helpers | `.fi`, `.r45`, `.r43` | everywhere | 03 §3.7 |
| 20 | Layout helpers | `.w`, `.row`, `.g2`, `.g3` | everywhere | 03 §3.5, §3.7 |

## The markup of the most reused patterns

These are verbatim from the live site (formatting only). They show the class
contracts the stylesheet expects.

**Numbered section**

```html
<section class="w sc">
  <h2>About me</h2>
  ...
</section>
```

**Dark band**

```html
<div class="band">
  <section class="w sc">
    <h2>My career so far</h2>
    ...
  </section>
</div>
```

**Content card**

```html
<div class="cd">
  <h3>Charity Boots</h3>
  <p class="mu">I have helped redistribute donated football equipment…</p>
</div>
```

When a card links somewhere it uses `<a class="cd" href="…">` and gains the hover lift.

**Service card**

```html
<a class="wc" href="#speaking">
  <img class="fi r43" src="/assets/media/cs.webp" alt="Speaking on a panel at the LSE Festival" loading="lazy" decoding="async">
  <h3>Speaking</h3>
  <p>Conferences, panels, schools and universities. Tell me about your event.</p>
  <span class="ar">Find out more →</span>
</a>
```

**Timeline row**

```html
<li>
  <strong>2019–2026</strong>
  <div>
    <h3>Arsenal</h3>
    <p>Academy, U21s and the first-team environment.</p>
  </div>
</li>
```

A row gains a third column automatically in JS when the entry has a photograph key
(`TP` in file 04).

**Press row**

```html
<a class="pr" href="https://…" rel="noopener">
  <span>The Guardian · October 2026</span>
  <b>Sustainability, Arsenal, Charity Boots and Penafiel</b>
  <span>↗</span>
</a>
```

**Form field group**

```html
<div class="fl">
  <label for="contact-name">Your name</label>
  <input id="contact-name" name="name" type="text" required aria-required="true">
  <small class="er" aria-live="polite"></small>
</div>
```

Optional fields carry `<span>(optional)</span>` inside the label. The checkbox
acknowledgement on the mentoring form is a `<label>` wrapping its own `<input
type="checkbox">`, and is styled by `.fl label:has(input[type=checkbox])`.


---

# §1.7 — Page anatomy, page by page

The public site is a **single HTML file with a hash router**. Nine views share one
header and one footer. `public/index.html` contains a pre-rendered copy of the home
page for first paint and for search engines; JavaScript then replaces `#app` on
navigation. The complete, exact markup of every view is in file 02.

| Route | Title (`document.title`) | Page hero | Sections in order |
|---|---|---|---|
| `#home` (also bare `/`) | Alexéi Rojas Fedorushchenko — Goalkeeper, speaker and mentor | Photographic hero | About me · How I can work with you · **dark band** My career so far · In the press |
| `#about` | About Alexéi Rojas | "About me / Between England, Colombia and Russia" | Why I represent Colombia · Why I became a goalkeeper · Beyond football |
| `#career` | Football career — Alexéi Rojas | "Football career / From grassroots to Liga Portugal 2" | One full-width timeline (10 entries) + Honours button |
| `#honours` | Honours — Alexéi Rojas | "Honours / Medals and team results" | International with Colombia (4 cards) · Club (1 card) |
| `#speaking` | Speaking — Alexéi Rojas | "Speaking / Book me for your event" | What I speak about (8 cards) · Formats (list) · Where I have spoken (timeline) · Speaking enquiry form |
| `#mentoring` | Mentoring — Alexéi Rojas | "Mentoring / One-to-one conversations" | What we can talk about (two lists) · How it works (list) · Request a session (form) |
| `#impact` | Impact and sustainability — Alexéi Rojas | "Impact and sustainability / What I have done beyond the pitch" | At Arsenal's academy · Partners and projects (4 cards) |
| `#media` | Media and press — Alexéi Rojas | "Media and press / Interviews and coverage" | Press cards (6) · Photo gallery (8) |
| `#contact` | Contact — Alexéi Rojas | "Contact / Get in touch" | Contact form |

`#admin` is intercepted and redirected to `/admin/` (the private app).

## The shared shell (identical on every page)

```html
<body>
<header class="hd">
  <div class="w">
    <a class="lg" href="#home" aria-label="Alexéi Rojas — home">
      <span class="mk" aria-hidden="true">12</span>
      <span class="brand-name">Alexéi Rojas<span class="brand-role">Goalkeeper</span></span>
    </a>
    <nav id="nv" aria-label="Main">
      <a href="#about">About</a><a href="#career">Career</a><a href="#speaking">Speaking</a>
      <a href="#mentoring">Mentoring</a><a href="#impact">Impact</a><a href="#media">Media</a>
    </nav>
    <a class="btn g" href="#contact">Get in touch</a>
  </div>
</header>
<main id="app" tabindex="-1"> … the current page … </main>
<footer class="ft"> … identical everywhere … </footer>
</body>
```

The nav in the header is re-generated on every route by the router so the current
page gets `aria-current="page"` (styled as a 2 px inner bottom border in `--ac`).

The footer contains: a call-to-action headline ("Speaking, mentoring or a
collaboration?") with three buttons, a two-column block (name/role + ten links
including `/admin/`), the giant decorative "ROJAS" wordmark and a one-line privacy
note. Its exact markup is in file 02 §2.2.

## The photographic hero (home)

The distinctive centrepiece. Four absolutely-positioned layers compose one image:

1. `.name-art` — the SVG wordmark "ALEXÉI" (`hero-alexei.svg`, viewBox
   4814 × 3748, single path, fill `#F3F1EC`). Slides **left** on scroll.
2. `.rojas` — a masked box below the wordmark containing a looping, muted, autoplay
   video. Masked to the shape of the word "ROJAS" by `rojas-mask.svg`, with
   `rojas-poster.webp` as the poster and `#173a1c` as the letterbox. Slides **right**.
3. `.hero-cutout` — the cut-out photograph of Alexéi (`hero-cutout.webp`), anchored
   to the bottom centre, 107 % of the stage height, with a drop shadow. Sits in front.
4. `.hh` — the text block and "Currently" card, at the bottom of the hero, above the
   art.

The scroll split is one line of CSS driven by one line of JS (file 04 §4.1, the
"Scroll split" block): the stage gets `--sx` set to the scroll position clamped to
the viewport width, and `.name-art` translates `calc(var(--sx) * -1)` while `.rojas`
translates `var(--sx)`. Do not "fix" this by editing the JS; if a redesign moves
away from the split, edit the CSS transform rules and leave the JS variable
harmless.

The stage width is computed to keep the whole lockup visible on short screens:

```css
.stage {
  width: max(min(92vw, 560px), min(92vw, 1180px, calc((100svh - var(--header-height, 64px) - 270px) * 1.2844)));
  aspect-ratio: 4814 / 3748;   /* the SVG's own ratio */
}
```


---

# §1.8 — Responsive behaviour

Breakpoints are mobile-first-exception style: the base styles are the desktop
design and a small number of `max-width` queries adjust. There is no mobile-only
stylesheet.

| Query | What changes |
|---|---|
| `min-width: 960px` | nav moves from its own row (order 3, full width) onto the header line |
| `min-width: 1200px` | `--header-height` drops from 116 px to 64 px; nav centres (`margin: auto` on both sides) |
| `max-width: 1199px` | nav stays on its own row, full width, horizontal scroll with `overscroll-behavior-x: contain` |
| `max-width: 820px` | hero height becomes `100svh − header`; stage is flat 92 vw; intro grid, page-hero grid and `.tl` collapse to one column; `.now` card goes full width; the `.ph1` portrait (max 320 px) and `.ix` image (max 420 px) move to the start |
| `max-width: 760px` | timeline rows become single-column stacked |
| `max-width: 700px` | press rows and footer grid become single column |
| `max-width: 620px` | space scale shrinks (`--s5: 40px; --s6: 64px`); header gaps tighten; brand type shrinks; clock/time display `.tm` hides; hero padding tightens; fact-list label column narrows to 30 %; button gaps tighten |
| `max-width: 360px` | header button and brand shrink further; buttons get 20 px side padding |

Safe areas: the header is sticky at `top: env(safe-area-inset-top)`; `body::before`
paints a strip of `--bg` above the notch; `:root` carries top/bottom safe-area
padding; `scroll-padding-top` is `safe-area + header + 24px` so anchor jumps never
hide a heading under the sticky header.

Viewport is declared `width=device-width, initial-scale=1, viewport-fit=cover`.

## Testing note

The project's browser scripts check for horizontal overflow at 320, 390, 768, 1024
and 1440 px and assert `document.documentElement.scrollWidth <= viewport`. A
redesign must keep that true — see §1.12 step 4.


---

# §1.9 — Motion

Motion is minimal by design and there are only three moving things:

1. **Hero entrance** — `@keyframes heroIn` (opacity 0 → 1, translateY 18 px → 0) on
   `.name-art`, `.rojas` (0.05 s delay) and `@keyframes cutIn` (translate 36 px → 0)
   on `.hero-cutout` (0.15 s delay). Easing `cubic-bezier(.2,.7,.2,1)`, durations
   1 s / 1.1 s.
2. **Scroll split** — described in §1.7; 1 px of translation per 1 px of scroll,
   clamped to the viewport width, driven by `requestAnimationFrame`.
3. **Micro-transitions** — 0.2 s colour transitions on nav links and buttons,
   0.25 s lift (`translateY(-3px)`) and colour change on card hover.

Everything is disabled for users who ask:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: .01ms !important; animation: none !important; }
}
```

The scroll handler also checks the same media query and freezes `--sx` at 0; the
video is paused and autoplay removed. **Keep all three behaviours** if you redesign:
an animation is optional, but respecting reduced motion is not.


---

# §1.10 — Accessibility contract

The site is written to be usable with a keyboard and a screen reader. A redesign must
preserve:

- **Focus rings** — `:focus-visible { outline: 3px solid var(--ac); outline-offset: 3px; }`
  globally, and never `outline: none` without a visible replacement.
- **Landmarks** — one `<header>`, one `<main id="app">` (focus target), one `<footer>`,
  nav labelled `aria-label="Main"`.
- **Current page state** — `aria-current="page"` on the active nav link (set by JS).
- **Live regions** — form error `<small class="er" aria-live="polite">`, status
  `<p class="st" role="status">`, success `<p class="ok" role="status">`, the admin
  toast (`#toast` is `role="status" aria-live="polite"`).
- **Labels** — every input has a real `<label for>`; the honeypot input is
  `aria-hidden="true"` and off-screen; icon-only buttons carry `aria-label`.
- **Touch targets** — 44 px minimum height on buttons, nav links and icon buttons.
- **Text alternatives** — every photograph has a written `alt` (alt text lives in the
  `AL` map in file 04 and inline in the pre-rendered HTML); purely decorative art
  (wordmark, cut-out, giant footer wordmark) is `aria-hidden="true"` with `alt=""`.
- **Reduced motion** — see §1.9.
- **Contrast** — every text pair clears 4.5:1 in all four theme modes. Body ink is
  16.9:1 (dark) and 16.9:1 (paper); muted text 8.2:1 / 5.9:1; accent text 6.9:1 on
  the dark page and 5.0:1 on paper cards. If you change the accent, re-check accent
  text on both the page and the card surfaces.
- **Language** — `<html lang="en">`.

The admin app additionally has a skip link, `role="status"` toasts, a native
`<dialog>` modal, `<header>/<main>/<nav>` landmarks, `sr-only` labels for icon-only
controls and an explicit `prefers-reduced-motion` block.


---

# §1.11 — Dark mode in full

**Dark is the default.** A visitor with no preference gets the near-black page; a
light-mode OS gets the paper page. These are the exact values, in source order:

```css
/* 1. default — dark */
:root { --bg: #0b0b0c; --fg: #f1ede6; --mu: #a9a7a0; --ln: #26262a; --cd: #141416;
        --ac: #ff6a47; --ab: #ff5a36; --oa: #0b0b0c; --er: #ff8a7a;
        --bd: #ece8df; --bt: #0d0d0e; --bm: #55554f; --bl: #cfcac0; --bc: #e2ddd2;
        --bac: #b52e18; --bai: #ffffff; --nr: #f1ede6; color-scheme: dark; }

/* 2. light, only when the OS asks for it */
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    --bg: #f3f1ec; --fg: #0e1011; --mu: #5c5d59; --ln: #d8d5cc; --cd: #eae7df;
    --ac: #b52e18; --ab: #b52e18; --oa: #ffffff; --er: #b3261e;
    --bd: #0e1011; --bt: #f3f1ec; --bm: #a3a29c; --bl: #2b2d2f; --bc: #181a1c;
    --bac: #ff7a5c; --bai: #0b0b0c; --nr: #0e1011; color-scheme: light;
  }
}

/* 3 & 4. explicit overrides, so a toggle can pin either palette */
:root[data-theme="dark"]  { /* the dark set again */ color-scheme: dark; }
:root[data-theme="light"] { /* the light set again */ color-scheme: light; }
```

Unlike the earlier design, **every surface token flips** in light mode. The paper
`--bd` becomes dark (`#0e1011`) and the band accent becomes `--bac: #ff7a5c`, so the
relationship "band is the inverse of the page" survives the switch. In both modes the
hero and footer stay dark and the band stays the opposite of the page; see §1.3.

Order matters: `:root[data-theme="light"]` must come **after** the media query, or a
light-mode OS would override an explicit dark choice (attribute selectors and media
queries have the same specificity, so document order decides).

The admin app is deliberately **light-only** (`color-scheme: light`, fixed palette),
because it is installed as a phone app and its paper/ink palette is part of its
identity. Do not add dark mode to `/admin/` unless asked.


---

# §1.12 — How to do the redesign in four steps

### Step 1 — Choose a direction and write it down

Decide before writing CSS: is the site going lighter/darker, more editorial, more
athletic, more minimal? Name the typefaces (they must be free and loadable — the
public site uses Google Fonts, the admin app must self-host its own files because of
the CSP), the two or three colours, and the one idea that makes it distinctive.

### Step 2 — Edit tokens first (file 03 §3.1)

Ninety percent of a palette and typeface change is done by editing the `:root` block
and the three font declarations. Then look at the site again — most components will
already have followed. Only then touch component rules.

### Step 3 — Edit components top-down

Header → hero → sections → cards → forms → footer. Keep the class names. Add new
rules at the **end** of the stylesheet (after the "responsive positioning" comment)
rather than editing carefully tuned earlier rules, unless you are replacing the idea
outright. Remember the dark-band remap: anything you restyle that appears inside
`.hero`, `.band` or `.ft` must look right on both surfaces.

### Step 4 — Self-check every change against this list

- Does every one of the nine routes still render, with header, footer and nav?
- Does the page have no horizontal scroll at 320 px? (Long words, wide grids.)
- Do the three forms still show every field, with visible labels and the error text?
- Are the nav `aria-current` underline and all focus rings still visible?
- Does the hero hold together: wordmark, masked video, cut-out, text, on a short
  laptop screen and on a phone?
- Do dark bands still read as intentional contrast?
- Is `prefers-reduced-motion` still respected?
- Is the CSS still ASCII-only?
- Are all the hooks in the §1.1 list untouched?

### What "done" looks like in the reply

Return the changed files unchanged in structure, with your edits inside the code
blocks, and list at the top of your reply: which files changed, what the new
direction is in one sentence, and anything you deliberately left alone.
