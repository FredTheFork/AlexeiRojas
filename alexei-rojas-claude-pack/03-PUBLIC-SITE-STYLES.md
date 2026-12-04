# File 03 — Public site styles ★ the main styling file

**This is the file to edit for a visual redesign.** It contains every CSS rule that
styles the public website — the complete contents of the single `<style>` element in
`public/index.html` — annotated section by section, followed by the exact current
stylesheet as one block.

Back to file 01: [Design system and rules](01-DESIGN-SYSTEM-AND-RULES.md).

---

## Table of contents

- §3.0 How to use this file
- §3.1 The complete stylesheet (`css`, 947 lines, 18,246 characters) — **this is the real source**
- §3.2–§3.19 Annotation of every rule group, in the same order as the stylesheet

---

<a id="30"></a>
# §3.0 — How to use this file

1. Read §3.1 in full. It is the real stylesheet, formatted with Prettier, in the same
   order as production.
2. §3.2–§3.19 explain what each group does and what depends on it. Use them as the
   map; use §3.1 as the source of truth.
3. Make your edits **inside the §3.1 code block** (adding new rules at the end is
   fine) and return the file. Do not create a second CSS file: the whole stylesheet
   must remain inline in `public/index.html` because the site ships zero extra
   requests and the `<style>` element is part of the document.
4. Keep the file ASCII-only, with the single existing exception of an `É` inside
   one comment ("Hero: same-width ALEXÉI / ROJAS lockup"). Do not introduce any
   other non-ASCII character. Escape symbols instead (see file 01 §1.1 rule 1).

## How the stylesheet is organised

| Stylesheet block | Explained in |
|---|---|
| `:root` tokens, dark theme, the dark-band remap | §3.2 |
| Base reset, `html`/`body`, headings, paragraphs, links, section counter | §3.3 |
| Labels and leads (`.lb`, `.ey`, `.lead`) | §3.4 |
| Layout column and numbered sections (`.w`, `.sc`, `.band`) | §3.5 |
| Sticky header, brand, nav | §3.6 |
| Buttons, focus ring, `.row` | §3.7 |
| Grids and photos (`.g2`, `.g3`, `.fi`, `.r45`, `.r43`) | §3.8 |
| The photographic hero and its four layers | §3.9 |
| Page hero (`.ph1`) | §3.10 |
| Splits, fact lists, cards (`.ix`, `.fa`, `.cd`, `.wc`) | §3.11 |
| Timeline (`.tl`) | §3.12 |
| Press rows (`.pr`) | §3.13 |
| Gallery and bullet lists (`.gl`, `.ls`) | §3.14 |
| Forms (`.fm`, `.fl`, `.er`, `.hpot`, `.st`, `.ok`) | §3.15 |
| Footer (`.ft`, `.fc`, `.fg`, `.fn`, `.big`, `.cp`) | §3.16 |
| Responsive pass and reduced motion | §3.17 |
| The embedded base64 "Shirt Number" font | §3.18 |
| Brand extras — the header jersey patch | §3.19 |

The current file repeats a handful of declarations on purpose (for example
`:root` defines `--header-height` twice, and `.w` sets its padding twice). That is
how the production stylesheet evolved: earlier rules are kept and later "responsive
positioning" rules override them. **Do not spend your time de-duplicating this** —
make your change in the most appropriate place and leave the rest alone. If you do
clean up, do it deliberately and re-test both wide and narrow viewports.

---

<a id="31"></a>
# §3.1 — The complete stylesheet

This block is the full contents of the `<style>` element in `public/index.html`.
One block, one file: return it as the new stylesheet.

```css title="public/index.html — <style> content"
:root {
  --gr: url("/assets/media/grass.jpg");
  --bg: #f3f1ec;
  --fg: #0e1011;
  --mu: #5c5d59;
  --ln: #d8d5cc;
  --cd: #eae7df;
  --ac: #c5321a;
  --ab: #c5321a;
  --bd: #0e1011;
  --bt: #f3f1ec;
  --bm: #a3a29c;
  --bl: #2b2d2f;
  --bc: #181a1c;
  --er: #b3261e;
  --s1: 8px;
  --s2: 16px;
  --s3: 24px;
  --s4: 40px;
  --s5: 72px;
  --s6: 112px;
  --fd: "Big Shoulders Display", Impact, "Arial Narrow", sans-serif;
  --fb: "Hanken Grotesk", system-ui, sans-serif;
  box-sizing: border-box;
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: #0e1011;
    --fg: #edeae3;
    --mu: #a3a29c;
    --ln: #2b2d2f;
    --cd: #181a1c;
    --ac: #ff7a5c;
    --bd: #171a1c;
    --bc: #202326;
    --er: #ff8a7a;
    color-scheme: dark;
  }
}
:root[data-theme="dark"] {
  --bg: #0e1011;
  --fg: #edeae3;
  --mu: #a3a29c;
  --ln: #2b2d2f;
  --cd: #181a1c;
  --ac: #ff7a5c;
  --bd: #171a1c;
  --bc: #202326;
  --er: #ff8a7a;
  color-scheme: dark;
}
.hero,
.band,
.ft {
  --bg: var(--bd);
  --fg: var(--bt);
  --mu: var(--bm);
  --ln: var(--bl);
  --cd: var(--bc);
  --ac: #ff7a5c;
  background: var(--bg);
  color: var(--fg);
}
*,
*::before,
*::after {
  box-sizing: inherit;
}
html {
  scroll-padding-top: calc(env(safe-area-inset-top, 0px) + 88px);
}
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font: 400 17px/1.65 var(--fb);
}
body::before {
  content: "";
  position: fixed;
  inset: 0 0 auto;
  height: env(safe-area-inset-top, 0px);
  background: var(--bg);
  z-index: 10;
}
h1,
h2 {
  font-family: var(--fd);
  text-transform: uppercase;
  line-height: 0.92;
  margin: 0 0 var(--s3);
  font-weight: 800;
  overflow-wrap: anywhere;
}
h1 {
  font-size: clamp(3rem, 7vw, 6.2rem);
}
h2 {
  font-size: clamp(2.2rem, 4.6vw, 3.9rem);
}
h3 {
  font: 600 1.2rem/1.3 var(--fb);
  margin: 0 0 var(--s1);
}
main {
  counter-reset: n;
}
.sc > h2::before {
  counter-increment: n;
  content: "(" counter(n, decimal-leading-zero) ")";
  display: block;
  font: 600 13px var(--fb);
  color: var(--ac);
  margin-bottom: var(--s1);
}
p {
  margin: 0 0 var(--s2);
  text-wrap: pretty;
  max-width: 64ch;
}
a {
  color: inherit;
}
.mu {
  color: var(--mu);
}
.w {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 var(--s3);
}
.sc {
  margin-top: var(--s6);
}
.sc::before {
  content: "";
  display: block;
  border-top: 1px solid var(--ln);
  margin-bottom: var(--s3);
}
.sc > h2 {
  margin-bottom: var(--s4);
}
.band {
  margin-top: var(--s6);
  padding: var(--s5) 0;
}
.band .sc {
  margin-top: 0;
}
.band .sc::before {
  display: none;
}
.lb,
.ey {
  font: 600 13px var(--fb);
  letter-spacing: 0.04em;
  color: var(--mu);
  margin: 0 0 var(--s2);
}
.lead {
  font-size: 1.2rem;
  color: var(--mu);
  max-width: 54ch;
}
.hd {
  position: sticky;
  top: env(safe-area-inset-top, 0px);
  z-index: 11;
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--ln);
}
.hd .w {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s1) var(--s3);
  padding-top: 10px;
  padding-bottom: 10px;
}
.lg {
  display: flex;
  align-items: center;
  gap: 10px;
  font: 600 15px var(--fb);
  text-decoration: none;
  margin-right: auto;
}
.mk {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--ab);
  color: #fff;
  font: 700 12px var(--fb);
}
nav {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  order: 3;
  width: 100%;
}
@media (min-width: 960px) {
  nav {
    order: 0;
    width: auto;
  }
}
nav a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  text-decoration: none;
  font-size: 15px;
  color: var(--mu);
  white-space: nowrap;
  transition: color 0.2s;
}
nav a:hover {
  color: var(--fg);
}
nav a[aria-current] {
  color: var(--fg);
  box-shadow: inset 0 -2px var(--ac);
}
.tm {
  margin: 0;
  font-size: 13px;
  color: var(--mu);
}
@media (max-width: 620px) {
  .tm {
    display: none;
  }
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 24px;
  border-radius: 999px;
  background: var(--ab);
  color: #fff;
  border: 1px solid var(--ab);
  font: 600 15px var(--fb);
  text-decoration: none;
  cursor: pointer;
  transition:
    filter 0.2s,
    background 0.2s,
    color 0.2s;
}
.btn.o {
  background: transparent;
  color: var(--fg);
  border-color: var(--fg);
}
.btn:hover {
  filter: brightness(0.9);
}
.btn.o:hover {
  filter: none;
  background: var(--fg);
  color: var(--bg);
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn.g::after {
  content: "\2192";
  margin-left: 10px;
}
:focus-visible {
  outline: 3px solid var(--ac);
  outline-offset: 3px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  margin-top: var(--s3);
}
.g2,
.g3 {
  display: grid;
  gap: var(--s3);
}
.g2 {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
}
.g3 {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
}
.fi {
  display: block;
  width: 100%;
  height: auto;
  object-fit: cover;
  border-radius: 8px;
  background: var(--cd);
}
.r45 {
  aspect-ratio: 4/5;
}
.r43 {
  aspect-ratio: 4/3;
}
.hero {
  position: relative;
  overflow: hidden;
  min-height: min(860px, calc(100svh - 64px));
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  isolation: isolate;
}
.hero::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: radial-gradient(60% 50% at 50% 42%, rgba(255, 255, 255, 0.055), transparent 70%);
}
.stage {
  position: relative;
  flex: none;
  width: max(min(92vw, 560px), min(92vw, 1180px, calc((100svh - var(--header-height, 64px) - 270px) * 1.2844)));
  aspect-ratio: 4814/3748;
  margin: clamp(32px, 6vh, 72px) auto 0;
  pointer-events: none;
  user-select: none;
}
.name-art {
  display: block;
  width: 100%;
  height: 100%;
  animation: heroIn 1s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
.hero-cutout {
  position: absolute;
  left: 50%;
  bottom: -1%;
  height: 107%;
  width: auto;
  max-width: none;
  transform: translateX(-50%);
  filter: drop-shadow(0 18px 34px rgba(0, 0, 0, 0.45));
  animation: cutIn 1.1s 0.15s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
.name-art {
  translate: calc(var(--sx, 0px) * -1) 0;
  will-change: translate;
}
.rojas {
  translate: var(--sx, 0px) 0;
  will-change: translate;
  position: absolute;
  left: 0;
  right: 0;
  top: 56.243%;
  height: 43.757%;
  overflow: hidden;
  background: #173a1c url(/assets/media/rojas-poster.webp) center/cover;
  -webkit-mask: url(/assets/media/rojas-mask.svg) center/100% 100% no-repeat;
  mask: url(/assets/media/rojas-mask.svg) center/100% 100% no-repeat;
  animation: heroIn 1s 0.05s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
.rojas video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: saturate(1.05) contrast(1.03);
}
@keyframes heroIn {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
}
@keyframes cutIn {
  from {
    opacity: 0;
    translate: 0 36px;
  }
}
.hh {
  position: relative;
  z-index: 4;
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--s3);
  padding-top: var(--s4);
  padding-bottom: var(--s4);
}
.hc {
  max-width: 520px;
}
.h1s {
  font-size: clamp(1.9rem, 3.2vw, 2.8rem);
  line-height: 1;
}
.hc .row {
  margin-top: var(--s3);
}
.now {
  background: var(--cd);
  border: 1px solid var(--ln);
  border-radius: 8px;
  padding: var(--s3);
  min-width: 240px;
}
.now b {
  display: block;
  font: 800 1.7rem/1 var(--fd);
  text-transform: uppercase;
  margin-bottom: 6px;
}
.now span {
  display: block;
  font-size: 14px;
  color: var(--mu);
}
.ix {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  gap: var(--s5);
  align-items: start;
}
@media (max-width: 820px) {
  .ix {
    grid-template-columns: 1fr;
    gap: var(--s4);
  }
  .ix .fi {
    max-width: 420px;
  }
}
.fa {
  margin: var(--s3) 0;
}
.fa div {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: var(--s2);
  padding: 14px 0;
  border-top: 1px solid var(--ln);
}
.fa div:last-child {
  border-bottom: 1px solid var(--ln);
}
.fa dt {
  font-size: 14px;
  color: var(--mu);
}
.fa dd {
  margin: 0;
}
.cd {
  display: block;
  background: var(--cd);
  border-radius: 8px;
  padding: var(--s3);
  text-decoration: none;
  color: inherit;
}
.cd p:last-child {
  margin: 0;
}
a.cd {
  transition: transform 0.25s;
}
a.cd:hover {
  transform: translateY(-3px);
}
a.cd:hover h3 {
  color: var(--ac);
}
.wc {
  display: block;
  text-decoration: none;
}
.wc .fi {
  margin-bottom: var(--s2);
}
.wc p {
  color: var(--mu);
  margin-bottom: var(--s1);
}
.wc h3 {
  font-size: 1.35rem;
}
.wc:hover h3 {
  color: var(--ac);
}
.wc .ar {
  font-weight: 600;
  font-size: 15px;
}
.ph1 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 380px);
  gap: var(--s5);
  align-items: end;
  padding-top: var(--s5);
}
.ph1 .fi {
  justify-self: end;
  max-width: 380px;
}
@media (max-width: 820px) {
  .ph1 {
    grid-template-columns: 1fr;
    gap: var(--s4);
  }
  .ph1 .fi {
    justify-self: start;
    max-width: 320px;
  }
}
.tl {
  list-style: none;
  margin: 0;
  padding: 0;
}
.tl li {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) minmax(0, 300px);
  gap: var(--s4);
  padding: var(--s3) 0;
  border-top: 1px solid var(--ln);
}
.tl li:last-child {
  border-bottom: 1px solid var(--ln);
}
.tl strong {
  font: 800 1.5rem/1 var(--fd);
  text-transform: uppercase;
}
.tl p {
  margin: 0;
}
.tl.sm li {
  grid-template-columns: 130px minmax(0, 1fr);
}
@media (max-width: 760px) {
  .tl li,
  .tl.sm li {
    grid-template-columns: 1fr;
    gap: var(--s1);
  }
}
.pr {
  display: grid;
  grid-template-columns: 180px 1fr auto;
  gap: var(--s3);
  align-items: baseline;
  padding: var(--s3) 0;
  border-top: 1px solid var(--ln);
  text-decoration: none;
}
.pr:last-of-type {
  border-bottom: 1px solid var(--ln);
}
.pr b {
  font-weight: 600;
}
.pr span {
  color: var(--mu);
  font-size: 15px;
}
.pr:hover b {
  color: var(--ac);
}
@media (max-width: 700px) {
  .pr {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
.gl {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  gap: var(--s2);
}
.ls {
  padding-left: 1.2em;
  margin: 0 0 var(--s2);
}
.ls li {
  margin-bottom: 6px;
}
.ls li::marker {
  color: var(--ac);
}
.fm {
  display: grid;
  gap: var(--s3);
  max-width: 700px;
}
.fl label {
  display: block;
  font-size: 14px;
  color: var(--mu);
  margin-bottom: 2px;
}
.fl label span {
  opacity: 0.8;
}
.fm input:not([type="checkbox"]),
.fm select,
.fm textarea {
  width: 100%;
  min-height: 48px;
  padding: 10px 0;
  font: 17px var(--fb);
  color: var(--fg);
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--mu);
  border-radius: 0;
}
.fm option {
  background: var(--cd);
}
.fm input:focus-visible,
.fm select:focus-visible,
.fm textarea:focus-visible {
  outline: none;
  border-bottom-color: var(--ac);
  box-shadow: 0 1px var(--ac);
}
.fm [aria-invalid="true"] {
  border-bottom: 2px solid var(--er);
}
.fm input[type="checkbox"] {
  width: 20px;
  height: 20px;
  margin-right: 10px;
  vertical-align: -4px;
  accent-color: var(--ab);
}
.fl label:has(input[type="checkbox"]) {
  color: var(--fg);
  font-size: 16px;
}
.er {
  display: block;
  color: var(--er);
  font-size: 14px;
}
.hpot {
  position: absolute;
  left: -9999px;
}
.st {
  margin: 0;
  color: var(--mu);
}
.ok {
  font: 800 2rem/1 var(--fd);
  text-transform: uppercase;
}
.ft {
  margin-top: var(--s6);
  padding-top: var(--s5);
  overflow: hidden;
}
.fc h2 {
  max-width: 14ch;
}
.fg {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--s4);
  margin-top: var(--s5);
  padding-top: var(--s3);
  border-top: 1px solid var(--ln);
}
@media (max-width: 700px) {
  .fg {
    grid-template-columns: 1fr;
  }
}
.fn {
  columns: 2;
}
.fn a {
  display: block;
  padding: 6px 0;
  text-decoration: none;
  color: var(--mu);
}
.fn a:hover {
  color: var(--fg);
}
.fb {
  font-weight: 600;
  margin-bottom: 4px;
}
.big {
  font: 900 clamp(6rem, 30vw, 28rem) / 0.72 var(--fd);
  text-transform: uppercase;
  color: var(--ln);
  text-align: center;
  margin: var(--s5) 0 0;
  max-width: none;
  white-space: nowrap;
}
.cp {
  font-size: 14px;
  color: var(--mu);
  padding: var(--s3) 0;
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation: none !important;
  }
}
/* Responsive positioning: preserve the original artwork and page design. */
:root {
  --header-height: 116px;
}
html {
  scroll-padding-top: calc(env(safe-area-inset-top, 0px) + var(--header-height) + 24px);
}
.w {
  padding-left: clamp(16px, 4vw, 24px);
  padding-right: clamp(16px, 4vw, 24px);
}
.g2 > *,
.g3 > *,
.ix > *,
.ph1 > *,
.fg > *,
.tl li > *,
.pr > *,
.fl {
  min-width: 0;
}
.fa dd,
.cd,
.pr,
.fn a,
.fm,
.fg p {
  overflow-wrap: anywhere;
}
img {
  max-width: 100%;
}
.btn {
  max-width: 100%;
  text-align: center;
}
.fm input,
.fm select,
.fm textarea {
  min-width: 0;
  max-width: 100%;
}
.fm textarea {
  resize: vertical;
}
.hero {
  min-height: clamp(700px, calc(100svh - var(--header-height)), 860px);
}
/* Hero: same-width ALEXÉI / ROJAS lockup; match video inside ROJAS; cutout in front. */
.now {
  min-width: 0;
  width: 240px;
  max-width: 100%;
}
@media (min-width: 1200px) {
  :root {
    --header-height: 64px;
  }
}
@media (max-width: 1199px) {
  nav {
    order: 3;
    width: 100%;
    min-width: 0;
    overscroll-behavior-x: contain;
  }
}
@media (max-width: 820px) {
  .hero {
    min-height: calc(100svh - var(--header-height));
  }
  .stage {
    width: 92vw;
    margin-top: 28px;
  }
  .hh {
    padding-top: 32px;
    gap: 24px;
  }
  .hc {
    max-width: 560px;
    width: 100%;
  }
  .now {
    width: 100%;
    max-width: 560px;
  }
}
@media (max-width: 620px) {
  :root {
    --s5: 40px;
    --s6: 64px;
  }
  .hd .w {
    column-gap: 8px;
  }
  .hd .btn {
    padding-left: 16px;
    padding-right: 16px;
  }
  .lg {
    font-size: 14px;
    gap: 8px;
  }
  .hh {
    padding-bottom: 32px;
  }
  .fa div {
    grid-template-columns: minmax(80px, 30%) minmax(0, 1fr);
    gap: 12px;
  }
  .ph1 {
    padding-top: 40px;
  }
  .row {
    gap: 12px;
  }
}
@media (max-width: 360px) {
  .hd .btn {
    font-size: 14px;
    padding-left: 12px;
    padding-right: 12px;
  }
  .btn {
    padding-left: 20px;
    padding-right: 20px;
  }
}
/* Header number: Teko (temporary jersey-style alternative, not the official Liga Portugal typeface). */
@font-face {
  font-family: "Shirt Number";
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url(data:font/ttf;base64,AAEAAAAPAIAAAwBwR1BPU0R0THUAAAEoAAAAHkdTVUKTxpPkAAAB2AAAADRPUy8y+WIV3QAAAoAAAABgU1RBVHmTauUAAAGsAAAAKmNtYXAAVwBrAAACRAAAADxnYXNwAAAAEAAAAQQAAAAIZ2x5Zkt06egAAALgAAAAqGhlYWQm1607AAACDAAAADZoaGVhCb7+UwAAAYgAAAAkaG10eAZmANEAAAEYAAAAEGxvY2EAewBpAAABDAAAAAptYXhwAB8BGQAAAUgAAAAgbmFtZTDOUNoAAAOIAAACSnBvc3T/nwAyAAABaAAAACBwcmVwaAaMhQAAAPwAAAAHuAH/hbAEjQAAAQAB//8ADwAAABUAJwBUAFQAAALyAKYBIgATAZ8AGACzAAAAAQAAAAoAHAAcAAFERkxUAAgABAAAAAD//wAAAAAAAAABAAAABACQAAwAhwAKAAEAAAAAAAAAAAAAAAAABAABAAMAAAAAAAD/nAAyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAA77+JQAAByz+Fvj9B+gAAQAAAAAAAAAAAAAAAAAAAAQAAQABAAgAAQAAABQAAQAAABwAAndnaHQBAAAAAAIAAQAAAAABBAJYAAAAAAABAAAACgAyADIABERGTFQAHmRldjIAGmRldmEAGmxhdG4AGgAAAAAABAAAAAD//wAAAAAAAQAAAAIAAB26ISVfDzz1AAMD6AAAAADg2/e3AAAAAODlcsb+Fv5DB+gDmAAAAAYAAgAAAAAAAAAAAAIAAAADAAAAFAADAAEAAAAUAAQAKAAAAAYABAABAAIAIAAy//8AAAAgADH////j/9AAAQAAAAAAAAAEAo0CWAAFAAACigJYAAAASwKKAlgAAAFeADIBJAAAAAAAAAAAAAAAAIAAgC9AACBKAAAACAAAAABJRkYgAMAAIAAyA77+JQAAA74B2wAAAJEAAAAAAeYCfAAAACAABAACAKYAAAJMAr0AAwAHAAAzESERAREhEaYBpv6jARUCvf1DAnn9ywI1AAACABMAAAD1AnwAAwAHAAATFSM1MzMRI7+sU4+PAnxpaf2EAAABABgAAAGEAnwAHgAAExUjNTQ2MzMyFhUVFAYHBzMVITU3NjY1NTQmIyMiBqePOkRsRDwcHYC7/pewGREMDxkODAH6VGc0Ozs0UDBEJbtpYewgMCE8DgsLAAAAAAoAfgADAAEECQAAAKIBKgADAAEECQABABoBEAADAAEECQACAA4BAgADAAEECQADAC4A1AADAAEECQAEABoBEAADAAEECQAFAGoAagADAAEECQAGABoAUAADAAEECQAOADQAHAADAAEECQEAAAwAEAADAAEECQEEABAAAABTAGUAbQBpAEIAbwBsAGQAVwBlAGkAZwBoAHQAaAB0AHQAcAA6AC8ALwBzAGMAcgBpAHAAdABzAC4AcwBpAGwALgBvAHIAZwAvAE8ARgBMAFQAZQBrAG8ALQBTAGUAbQBpAEIAbwBsAGQAVgBlAHIAcwBpAG8AbgAgADIALgAwADAAMAA7AGcAZgB0AG8AbwBsAHMAWwAwAC4AOQAuADIAOAAuAGQAZQB2ADkAKwBnADcAZAAyADEAMwA5AGQALgBkADIAMAAyADMAMAA3ADAANwBdADIALgAwADAAMAA7AEkARgBGADsAVABlAGsAbwAtAFMAZQBtAGkAQgBvAGwAZABSAGUAZwB1AGwAYQByAFQAZQBrAG8AIABTAGUAbQBpAEIAbwBsAGQAQwBvAHAAeQByAGkAZwBoAHQAIAAyADAAMgAzACAAVABoAGUAIABUAGUAawBvACAAUAByAG8AagBlAGMAdAAgAEEAdQB0AGgAbwByAHMAIAAoAGgAdAB0AHAAcwA6AC8ALwB3AHcAdwAuAGcAaQB0AGgAdQBiAC4AYwBvAG0ALwBnAG8AbwBnAGwAZQBmAG8AbgB0AHMALwB0AGUAawBvACkAAA==)
    format("truetype");
  unicode-range: U+0031-0032;
}
.hd .lg {
  gap: 12px;
  flex-shrink: 0;
}
.hd .mk {
  position: relative;
  flex-shrink: 0;
  width: 40px;
  height: 44px;
  border-radius: 5px;
  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%);
  font:
    600 35px/1 "Shirt Number",
    var(--fd);
  letter-spacing: -1px;
  padding-top: 3px;
}
.brand-name {
  display: block;
  font: 700 15px/1.2 var(--fb);
  letter-spacing: -0.02em;
}
.brand-role {
  display: block;
  margin-top: 5px;
  font: 600 9px/1 var(--fb);
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--mu);
}
.hd .btn {
  flex-shrink: 0;
}
@media (min-width: 1200px) {
  .hd nav {
    margin-left: auto;
    margin-right: auto;
  }
  .hd .lg {
    margin-right: 0;
  }
}
@media (max-width: 620px) {
  .hd .lg {
    gap: 9px;
  }
  .brand-name {
    font-size: 14px;
  }
  .brand-role {
    font-size: 8px;
    letter-spacing: 0.15em;
  }
  .hd .mk {
    width: 35px;
    height: 40px;
    font-size: 32px;
  }
}
@media (max-width: 360px) {
  .hd .lg {
    gap: 7px;
  }
  .brand-name {
    font-size: 13px;
  }
  .hd .mk {
    width: 31px;
    height: 38px;
    font-size: 30px;
  }
}
```


---

# §3.2 — Tokens, dark theme and the band remap

Covered in detail in file 01 §1.3 and §1.11. The rules live at the very top of the
stylesheet:

```css
:root { /* all --bg, --fg, --mu, --ln, --cd, --ac, --ab, --er, --bd, --bt, --bm, --bl, --bc, --s1…--s6, --fd, --fb, --gr */ }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { … } }
:root[data-theme="dark"] { … }
.hero, .band, .ft { --bg: var(--bd); --fg: var(--bt); … }
```

`.hero`, `.band` and `.ft` are the three dark surfaces. Everything nested inside them
inherits the flipped values, which is why the career timeline inside `.band` needs no
special-case CSS: its borders use `--ln`, which is already `--bl` there.

`--gr` (grass texture) and `--header-height` are also declared here, and
`--header-height` is **redeclared** further down (116 px, then 64 px at ≥1200 px);
the later declaration wins.

---

# §3.3 — Base and typography

```css
*, *::before, *::after { box-sizing: inherit; }
html { scroll-padding-top: calc(env(safe-area-inset-top, 0px) + 88px); }
body { margin: 0; background: var(--bg); color: var(--fg); font: 400 17px/1.65 var(--fb); }
body::before { /* paints the safe-area strip above an iPhone notch */ }
h1, h2 { font-family: var(--fd); text-transform: uppercase; line-height: .92;
         margin: 0 0 var(--s3); font-weight: 800; overflow-wrap: anywhere; }
h1 { font-size: clamp(3rem, 7vw, 6.2rem); }
h2 { font-size: clamp(2.2rem, 4.6vw, 3.9rem); }
h3 { font: 600 1.2rem/1.3 var(--fb); margin: 0 0 var(--s1); }
p  { margin: 0 0 var(--s2); text-wrap: pretty; max-width: 64ch; }
a  { color: inherit; }
.mu { color: var(--mu); }
```

The section counter lives here too (`main { counter-reset: n; }` and the
`.sc > h2::before` rule). See file 01 §1.4.

`scroll-padding-top` is declared twice (88 px here, then `header-height + 24px`
later). The later one is the effective value.

---

# §3.4 — Labels, leads and links

```css
.lb, .ey { font: 600 13px var(--fb); letter-spacing: .04em; color: var(--mu);
           margin: 0 0 var(--s2); }
.lead    { font-size: 1.2rem; color: var(--mu); max-width: 54ch; }
```

`.lb` ("label") is the small uppercase-ish kicker above headings and inside the
"Currently" card. `.ey` ("eyebrow") is the same style used on press/media cards.
`.lead` is the opening paragraph of every page hero.

---

# §3.5 — Layout: the column, numbered sections, bands

```css
.w  { max-width: 1200px; margin: 0 auto; padding: 0 var(--s3); }
.sc { margin-top: var(--s6); }
.sc::before { content: ""; display: block; border-top: 1px solid var(--ln); margin-bottom: var(--s3); }
.sc > h2 { margin-bottom: var(--s4); }
.band { margin-top: var(--s6); padding: var(--s5) 0; }
.band .sc { margin-top: 0; }
.band .sc::before { display: none; }
```

Every page is a stack of `.w .sc` sections. The hairline above each section and the
automatic `(01)` counter are the two structural signatures of the site.

---

# §3.6 — Header and navigation

```css
.hd { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 11;
      background: color-mix(in srgb, var(--bg) 90%, transparent);
      backdrop-filter: blur(12px); border-bottom: 1px solid var(--ln); }
.hd .w { display: flex; flex-wrap: wrap; align-items: center;
         gap: var(--s1) var(--s3); padding-top: 10px; padding-bottom: 10px; }
.lg { display: flex; align-items: center; gap: 10px; font: 600 15px var(--fb);
      text-decoration: none; margin-right: auto; }
.mk { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%;
      background: var(--ab); color: #fff; font: 700 12px var(--fb); }
nav { display: flex; gap: 2px; overflow-x: auto; order: 3; width: 100%; }
nav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px;
        text-decoration: none; font-size: 15px; color: var(--mu); white-space: nowrap;
        transition: color .2s; }
nav a[aria-current] { color: var(--fg); box-shadow: inset 0 -2px var(--ac); }
```

The header is translucent and blurred (`color-mix` + `backdrop-filter`), sticky under
the iPhone safe area, with a hairline bottom border. On wide screens the nav sits on
the header line; below 1200 px it drops to its own scrollable row. The active page
gets an inner 2 px underline in `--ac`.

The `.mk` rule here is later overridden by the brand-extras block at the end of the
stylesheet, which turns the circle into the 40 × 44 px "jersey patch" with a cut
corner and Teko digits. Both declarations exist in the file.

---

# §3.7 — Buttons, focus and rows

```css
.btn { display: inline-flex; align-items: center; justify-content: center;
       min-height: 44px; padding: 0 24px; border-radius: 999px;
       background: var(--ab); color: #fff; border: 1px solid var(--ab);
       font: 600 15px var(--fb); text-decoration: none; cursor: pointer;
       transition: filter .2s, background .2s, color .2s; }
.btn.o { background: transparent; color: var(--fg); border-color: var(--fg); }
.btn:hover { filter: brightness(.9); }
.btn.o:hover { filter: none; background: var(--fg); color: var(--bg); }
.btn:disabled { opacity: .5; cursor: not-allowed; }
.btn.g::after { content: "\2192"; margin-left: 10px; }
:focus-visible { outline: 3px solid var(--ac); outline-offset: 3px; }
.row { display: flex; flex-wrap: wrap; gap: var(--s2); margin-top: var(--s3); }
```

`.btn.g` is the "arrow button" used everywhere for forward actions. The arrow is
CSS content, so a redesign can change it in one place. The focus ring is global and
must survive any redesign.

---

# §3.8 — Grids and media

```css
.g2, .g3 { display: grid; gap: var(--s3); }
.g2 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); }
.g3 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
.fi  { display: block; width: 100%; height: auto; object-fit: cover;
       border-radius: 8px; background: var(--cd); }
.r45 { aspect-ratio: 4/5; }
.r43 { aspect-ratio: 4/3; }
```

`min(100%, 320px)` is the trick that stops a single-column layout from overflowing on
a 320 px phone. `.fi` is the "photo" class: 8 px radius, cover-cropped, with the card
surface as a placeholder colour while loading.

---

# §3.9 — The photographic hero

This is the most intricate block in the file. Read it slowly:

```css
.hero { position: relative; overflow: hidden;
        min-height: min(860px, calc(100svh - 64px));
        display: flex; flex-direction: column; justify-content: space-between;
        isolation: isolate; }
.hero::before { /* a soft radial highlight behind the art */ }
.stage { position: relative; flex: none;
         width: max(min(92vw, 560px), min(92vw, 1180px, calc((100svh - var(--header-height, 64px) - 270px) * 1.2844)));
         aspect-ratio: 4814 / 3748;
         margin: clamp(32px, 6vh, 72px) auto 0;
         pointer-events: none; user-select: none; }
.name-art { display: block; width: 100%; height: 100%;
            animation: heroIn 1s cubic-bezier(.2,.7,.2,1) both; }
.hero-cutout { position: absolute; left: 50%; bottom: -1%; height: 107%; width: auto;
               max-width: none; transform: translateX(-50%);
               filter: drop-shadow(0 18px 34px rgba(0,0,0,.45));
               animation: cutIn 1.1s .15s cubic-bezier(.2,.7,.2,1) both; }
.name-art { translate: calc(var(--sx, 0px) * -1) 0; will-change: translate; }
.rojas { translate: var(--sx, 0px) 0; will-change: translate;
         position: absolute; left: 0; right: 0; top: 56.243%; height: 43.757%;
         overflow: hidden;
         background: #173a1c url(/assets/media/rojas-poster.webp) center/cover;
         -webkit-mask: url(/assets/media/rojas-mask.svg) center/100% 100% no-repeat;
         mask: url(/assets/media/rojas-mask.svg) center/100% 100% no-repeat;
         animation: heroIn 1s .05s cubic-bezier(.2,.7,.2,1) both; }
.rojas video { display: block; width: 100%; height: 100%; object-fit: cover;
               filter: saturate(1.05) contrast(1.03); }
@keyframes heroIn { from { opacity: 0; transform: translateY(18px); } }
@keyframes cutIn  { from { opacity: 0; translate: 0 36px; } }
```

The percentages `56.243%` / `43.757%` position the video block exactly over the
"ROJAS" letters inside the SVG wordmark. The mask is what makes the video appear
*inside* the letters. If you redraw the wordmark you must redraw both the SVG and the
mask, and these percentages must be re-derived.

The two `translate` declarations are the scroll split (see file 01 §1.7): the JS only
sets the `--sx` variable on `.stage`, and the CSS turns it into opposite directions.
A redesign that removes the split should set both rules to a static `translate: 0 0`
rather than deleting them, so the inline variable stays harmless.

Hero text block:

```css
.hh { position: relative; z-index: 4; width: 100%; display: flex; flex-wrap: wrap;
      justify-content: space-between; align-items: flex-end; gap: var(--s3);
      padding-top: var(--s4); padding-bottom: var(--s4); }
.hc { max-width: 520px; }
.h1s { font-size: clamp(1.9rem, 3.2vw, 2.8rem); line-height: 1; }
.now { background: var(--cd); border: 1px solid var(--ln); border-radius: 8px;
       padding: var(--s3); min-width: 240px; }
.now b { display: block; font: 800 1.7rem/1 var(--fd); text-transform: uppercase; }
```

`.now` is the "Currently" card. On a band it is dark; its borders and fill flip via
the remapped tokens.

---

# §3.10 — Page hero (`.ph1`)

```css
.ph1 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 380px);
       gap: var(--s5); align-items: end; padding-top: var(--s5); }
.ph1 .fi { justify-self: end; max-width: 380px; }
```

The title/lead left, portrait right, both bottom-aligned. `.ti` (the text wrapper)
has no rules of its own — it exists purely as a grouping element in the markup. Below
820 px the grid becomes one column and the portrait moves left and shrinks to 320 px.

The portrait is chosen in JS by route via the `PI` map (file 04), so every page gets a
different photo without extra markup.

---

# §3.11 — Splits, fact lists and cards

```css
.ix { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
      gap: var(--s5); align-items: start; }              /* image + text */
.fa { margin: var(--s3) 0; }                              /* fact list */
.fa div { display: grid; grid-template-columns: 140px 1fr; gap: var(--s2);
          padding: 14px 0; border-top: 1px solid var(--ln); }
.fa div:last-child { border-bottom: 1px solid var(--ln); }
.fa dt { font-size: 14px; color: var(--mu); }
.fa dd { margin: 0; }
.cd { display: block; background: var(--cd); border-radius: 8px; padding: var(--s3);
      text-decoration: none; color: inherit; }
a.cd { transition: transform .25s; }
a.cd:hover { transform: translateY(-3px); }
a.cd:hover h3 { color: var(--ac); }
.wc { display: block; text-decoration: none; }            /* service card */
.wc .fi { margin-bottom: var(--s2); }
.wc p { color: var(--mu); margin-bottom: var(--s1); }
.wc h3 { font-size: 1.35rem; }
.wc:hover h3 { color: var(--ac); }
.wc .ar { font-weight: 600; font-size: 15px; }
```

`.cd` is the plain card (honours, speaking topics, impact partners, media links) — a
soft inset panel with no border. On hover, linked cards lift 3 px and their title
turns accent red. `.wc` is the photo-led service card used by "How I can work with
you": image, title, sentence, "Find out more →".

---

# §3.12 — Timeline (`.tl`)

```css
.tl { list-style: none; margin: 0; padding: 0; }
.tl li { display: grid; grid-template-columns: 150px minmax(0, 1fr) minmax(0, 300px);
         gap: var(--s4); padding: var(--s3) 0; border-top: 1px solid var(--ln); }
.tl li:last-child { border-bottom: 1px solid var(--ln); }
.tl strong { font: 800 1.5rem/1 var(--fd); text-transform: uppercase; }
.tl p { margin: 0; }
.tl.sm li { grid-template-columns: 130px minmax(0, 1fr); }
```

Three columns — year, description, optional photo. The third column only receives
content when the JS `TP` map matches the entry title and the list was not created
with the `sm` (compact) flag. On the home career band the list uses `tl sm` so it has
no photos. The full career page uses the plain `tl` and gets the Arsenal signing,
Emirates, medal and Penafiel photos inline.

---

# §3.13 — Press rows (`.pr`)

```css
.pr { display: grid; grid-template-columns: 180px 1fr auto; gap: var(--s3);
      align-items: baseline; padding: var(--s3) 0; border-top: 1px solid var(--ln);
      text-decoration: none; }
.pr:last-of-type { border-bottom: 1px solid var(--ln); }
.pr b { font-weight: 600; }
.pr span { color: var(--mu); font-size: 15px; }
.pr:hover b { color: var(--ac); }
```

A three-column list row: publication · date, headline, diagonal arrow. It behaves
like a table without being one. Below 700 px it becomes a single-column stack with a
4 px gap.

---

# §3.14 — Gallery and lists

```css
.gl { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
      gap: var(--s2); }
.ls { padding-left: 1.2em; margin: 0 0 var(--s2); }
.ls li { margin-bottom: 6px; }
.ls li::marker { color: var(--ac); }
```

The gallery is a dense auto-fill grid (unlike `.g2`/`.g3`, which are auto-fit and
therefore stretch). `.ls` is the red-marker bullet list used on the speaking,
mentoring, career and about pages.

---

# §3.15 — Forms

```css
.fm { display: grid; gap: var(--s3); max-width: 700px; }
.fl label { display: block; font-size: 14px; color: var(--mu); margin-bottom: 2px; }
.fm input:not([type=checkbox]), .fm select, .fm textarea {
  width: 100%; min-height: 48px; padding: 10px 0; font: 17px var(--fb);
  color: var(--fg); background: transparent; border: 0;
  border-bottom: 1px solid var(--mu); border-radius: 0; }
.fm input:focus-visible, .fm select:focus-visible, .fm textarea:focus-visible {
  outline: none; border-bottom-color: var(--ac); box-shadow: 0 1px var(--ac); }
.fm [aria-invalid=true] { border-bottom: 2px solid var(--er); }
.fm input[type=checkbox] { width: 20px; height: 20px; margin-right: 10px;
                           vertical-align: -4px; accent-color: var(--ab); }
.fl label:has(input[type=checkbox]) { color: var(--fg); font-size: 16px; }
.er { display: block; color: var(--er); font-size: 14px; }
.hpot { position: absolute; left: -9999px; }
.st { margin: 0; color: var(--mu); }
.ok { font: 800 2rem/1 var(--fd); text-transform: uppercase; }
```

The form language is "editorial underline": no boxes, no fills, just a 1 px bottom
rule that turns accent red on focus. Errors are red text under the field plus a 2 px
red underline (`aria-invalid`). The honeypot `.hpot` must stay off-screen but
present. `.ok` replaces the entire form on success, so it must remain a large,
legible confirmation.

---

# §3.16 — Footer

```css
.ft { margin-top: var(--s6); padding-top: var(--s5); overflow: hidden; }
.fc h2 { max-width: 14ch; }
.fg { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: var(--s4); margin-top: var(--s5); padding-top: var(--s3);
      border-top: 1px solid var(--ln); }
.fn { columns: 2; }
.fn a { display: block; padding: 6px 0; text-decoration: none; color: var(--mu); }
.fn a:hover { color: var(--fg); }
.fb { font-weight: 600; margin-bottom: 4px; }
.big { font: 900 clamp(6rem, 30vw, 28rem)/.72 var(--fd); text-transform: uppercase;
       color: var(--ln); text-align: center; margin: var(--s5) 0 0; max-width: none;
       white-space: nowrap; }
.cp { font-size: 14px; color: var(--mu); padding: var(--s3) 0; }
```

The footer is a dark band. `.big` prints a giant "ROJAS" that is deliberately
clipped by `overflow: hidden` — it is a graphic, not content (`aria-hidden="true"`).
`.fn` is a two-column link index including the discreet Admin link.

---

# §3.17 — Responsive and reduced motion

The full responsive pass is at the end of the stylesheet (file 01 §1.8 tabulates
every breakpoint). Two blocks matter most for a redesign:

```css
/* the "responsive positioning" pass */
:root { --header-height: 116px; }
html { scroll-padding-top: calc(env(safe-area-inset-top, 0px) + var(--header-height) + 24px); }
.w { padding-left: clamp(16px, 4vw, 24px); padding-right: clamp(16px, 4vw, 24px); }
.g2 > *, .g3 > *, .ix > *, .ph1 > *, .fg > *, .tl li > *, .pr > *, .fl { min-width: 0; }
.fa dd, .cd, .pr, .fn a, .fm, .fg p { overflow-wrap: anywhere; }
img { max-width: 100%; }
.btn { max-width: 100%; text-align: center; }
.fm textarea { resize: vertical; }
@media (min-width: 1200px) { :root { --header-height: 64px; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: .01ms !important; animation: none !important; }
}
```

Those `min-width: 0` and `overflow-wrap: anywhere` lines are guard rails against
horizontal scroll. Keep them (or keep an equivalent) in any redesign — the project's
tests assert there is no horizontal overflow at 320 px.

---

# §3.18 — The embedded "Shirt Number" font

The last block before the brand extras is a single enormous line:

```css
/* Header number: Teko (temporary jersey-style alternative…) */
@font-face {
  font-family: "Shirt Number";
  font-style: normal; font-weight: 600; font-display: swap;
  src: url(data:font/ttf;base64,AAEAAAAPAIAAAwBwR1BPU0R0THU…) format("truetype");
  unicode-range: U+0031-0032;   /* digits 1 and 2 only */
}
```

It is the Teko SemiBold font, base64-inlined so the header's "12" needs no extra
request and no external host. `unicode-range` limits it to the digits it is used for.
Leave it byte-for-byte intact unless you are replacing the shirt-number idea
altogether — if you do replace it, remember the same face is also loaded as a normal
file for the admin app (`/admin/assets/number.ttf`).

---

# §3.19 — Brand extras (the header patch)

```css
.hd .lg { gap: 12px; flex-shrink: 0; }
.hd .mk { position: relative; flex-shrink: 0; width: 40px; height: 44px;
          border-radius: 5px;
          clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%);
          font: 600 35px/1 "Shirt Number", var(--fd);
          letter-spacing: -1px; padding-top: 3px; }
.brand-name { display: block; font: 700 15px/1.2 var(--fb); letter-spacing: -.02em; }
.brand-role { display: block; margin-top: 5px; font: 600 9px/1 var(--fb);
              letter-spacing: .18em; text-transform: uppercase; color: var(--mu); }
.hd .btn { flex-shrink: 0; }
@media (min-width: 1200px) { .hd nav { margin-left: auto; margin-right: auto; } .hd .lg { margin-right: 0; } }
@media (max-width: 620px) { /* smaller patch, brand type and gaps */ }
@media (max-width: 360px) { /* smallest patch and brand type */ }
```

The `clip-path` cuts the top-right corner of the red patch, echoing a football shirt
number. `.brand-name` stacks the name over the word "Goalkeeper" in small tracked
caps. Together with `.mk` this is the strongest identity element on the site — a
redesign that removes it changes the brand, so change it deliberately.
