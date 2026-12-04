# File 02 — Public site markup (shell and all nine pages)

**Contains:** the exact HTML of the public site — the document shell, the shared
header and footer, and all nine routed views, followed by the complete
`public/index.html` source.

Back to file 01: [Design system and rules](01-DESIGN-SYSTEM-AND-RULES.md).

---

## Table of contents

- §2.1 How the markup works (read this first)
- §2.2 The document shell, head, header and footer
- §2.3 Home (`#home`)
- §2.4 About (`#about`)
- §2.5 Career (`#career`)
- §2.6 Honours (`#honours`)
- §2.7 Speaking (`#speaking`)
- §2.8 Mentoring (`#mentoring`)
- §2.9 Impact (`#impact`)
- §2.10 Media (`#media`)
- §2.11 Contact (`#contact`)
- §2.12 The complete `public/index.html`

---

<a id="21-how-the-markup-works"></a>
# §2.1 — How the markup works (read this first)

The public site is **one HTML file**. Two different versions of the markup exist and
both matter:

1. **The source** (`public/index.html`) contains the shell and one complete
   pre-rendered copy of the home page inside `<main id="app">`. This is what a visitor
   or a search-engine crawler receives before any JavaScript runs. The head also
   carries the title, description, Open Graph / Twitter cards and JSON-LD `Person`
   schema.

2. **The templates** (file 04, `const P = { … }`) generate the same markup on every
   navigation. The router sets `#app.innerHTML` and updates `document.title` and the
   meta description from the arrays in `P`.

So the home page markup is written **twice** — once pre-rendered in `index.html` and
once as template strings in the script. They must stay in step. For the other eight
pages there is only the template version, which is why §2.4–§2.11 show the
**rendered output** of those templates (captured from the live site) — that is the
exact DOM your CSS will style, and it is also a faithful reference of what the
templates produce.

If you restyle without changing content, you normally only need file 03 (styles) and
the footer/hero markup in `index.html`. You generally do **not** need to edit the
templates, except when the redesign requires different classes inside a card, list
or hero block — in that case change both the template in file 04 and the pre-rendered
copy in `index.html`.

## Class naming

Class names are deliberately short but readable: `.w` column, `.sc` section, `.ph1`
page hero, `.ix` intro split, `.tl` timeline, `.pr` press, `.cd` card, `.wc` work
card, `.gl` gallery, `.ls` list, `.fm` form, `.fl` field, `.er` error, `.st` status,
`.ok` success, `.ft` footer, `.fn` footer links, `.big` giant wordmark, `.cp`
copyright. File 01 §1.6 maps every one to its purpose and its stylesheet section.

## Attributes you must not rename

`id="app"`, `id="nv"`, `id="fl"`, `id="spf"`, `data-sc`, `data-t`, `data-l`, the
nine route hashes, and every form `id`/`name`. They are load-bearing; see file 01
§1.1.


---

<a id="22-the-document-shell-head-header-and-footer"></a>
# §2.2 — The document shell, head, header and footer

## The head

The head sets language, icons, viewport (with `viewport-fit=cover` for the iPhone
safe areas), the SEO title/description, social cards and the single Google Fonts
request. Load-bearing parts:

- `<link rel="preload" as="image">` for the three hero assets and the grass texture
  (first-paint performance).
- `fonts.googleapis.com` preconnect and one stylesheet request for **Big Shoulders
  Display 700/800/900** and **Hanken Grotesk 400/600/700**.
- JSON-LD `Person` block (facts for search engines).
- The `<style>` element that holds the whole public stylesheet (file 03).

## Header

```html
<header class="hd">
  <div class="w">
    <a class="lg" href="#home" aria-label="Alexéi Rojas — home"><span class="mk" aria-hidden="true">12</span><span class="brand-name">Alexéi Rojas<span class="brand-role">Goalkeeper</span></span></a>
    <nav id="nv" aria-label="Main"><a href="#about">About</a><a href="#career">Career</a><a href="#speaking">Speaking</a><a href="#mentoring">Mentoring</a><a href="#impact">Impact</a><a href="#media">Media</a></nav>
    <a class="btn g" href="#contact">Get in touch</a>
  </div>
</header>
```

Notes for a redesign:

- `.mk` is the shirt-number roundel — a 40 × 44 px "jersey patch": red, clipped
  corner (`clip-path`), Teko digits. It is the strongest brand cue in the header.
- The nav here is the **pre-rendered** nav. On every navigation the router rewrites
  `#nv` with the same six links and adds `aria-current="page"`. Keep `id="nv"`.
- `.btn.g` appends the arrow via CSS (`content: "\2192"`), so the visible arrow is
  not in the markup.

## Footer

```html title="public/index.html — footer"
<footer class="ft"><div class="w"><div class="fc"><h2>Speaking, mentoring or a collaboration?</h2><div class="row"><a class="btn g" href="#speaking">Book me to speak</a><a class="btn o" href="#mentoring">Request mentoring</a><a class="btn o" href="#contact">Get in touch</a></div></div><div class="fg"><div><p class="fb">Alexéi Rojas Fedorushchenko</p><p class="mu">Goalkeeper at FC Penafiel, Liga Portugal 2. Speaker and mentor.</p></div><div class="fn" id="fl"><a href="#home">Home</a><a href="#about">About</a><a href="#career">Career</a><a href="#honours">Honours</a><a href="#speaking">Speaking</a><a href="#mentoring">Mentoring</a><a href="#impact">Impact</a><a href="#media">Media</a><a href="#contact">Contact</a><a href="/admin/">Admin</a></div></div><p class="big" aria-hidden="true">Rojas</p><p class="cp">© 2026 Alexéi Rojas Fedorushchenko. I use the details you send me only to reply to you.</p></div></footer>
```



The footer is the same on all nine pages. `.fc` is the call-to-action block, `.fg`
the two-column information block, `.fn` the ten-link index (CSS multi-column, 2
columns), `.big` the decorative wordmark that is clipped by `overflow: hidden` on
`.ft`, `.cp` the privacy line.

---

## The remaining pages

§2.3–§2.11 show the **rendered HTML fragment** for each route (exactly what the
router places inside `<main id="app">`), without the header or footer, which are
shared and are shown above. The fragments are already formatted and every attribute
is real.


---

<a id="23-home"></a>
# §2.3 — Home (`#home`)

Photographic hero, intro, services, dark career band, press.

```html title="rendered fragment — home"
<section class="hero"><div class="stage" aria-hidden="true"><img class="name-art" src="/assets/media/hero-alexei.svg" alt="" width="4814" height="3748" decoding="async" fetchpriority="high"><div class="rojas"><video muted autoplay loop playsinline preload="auto" poster="/assets/media/rojas-poster.webp" width="1152" height="392"><source src="/assets/media/rojas.webm" type="video/webm"><source src="/assets/media/rojas.mp4" type="video/mp4"></video></div><img class="hero-cutout" src="/assets/media/hero-cutout.webp" alt="" width="1000" height="1060" decoding="async" fetchpriority="high"></div>
<div class="w hh"><div class="hc"><p class="lb">Goalkeeper · FC Penafiel · Colombia youth international</p><h1 class="h1s">I’m Alexéi Rojas Fedorushchenko, a goalkeeper, speaker and mentor.</h1><div class="row"><a class="btn g" href="#speaking">Book me to speak</a><a class="btn o" href="#mentoring">Request mentoring</a></div></div>
<div class="now"><p class="lb">Currently</p><b>FC Penafiel</b><span>Liga Portugal 2 · 2026/27</span><span>Shirt 12</span></div></div></section>
<section class="w sc"><h2>About me</h2><div class="ix"><img class="fi r45" src="/assets/media/intro.webp" alt="Close portrait of me speaking on a panel" loading="lazy" decoding="async"><div><p class="lead">I came through Chelsea’s and Arsenal’s academies, trained in Arsenal’s first-team environment and now play in Portugal. I also play for Colombia at youth level.</p><p>I was born in England to a Colombian father and a Russian mother. Away from the pitch I speak at events and mentor young players on the route to professional football, sustainability in sport and growing up between cultures.</p><dl class="fa"><div><dt>Born</dt><dd>28 September 2005, Basildon, England</dd></div><div><dt>Position</dt><dd>Goalkeeper</dd></div><div><dt>Height</dt><dd>1.86 m (approx.)</dd></div><div><dt>Languages</dt><dd>English, Spanish and Russian</dd></div><div><dt>Club</dt><dd>FC Penafiel, shirt 12</dd></div></dl><a class="btn o" href="#about">More about me</a></div></div></section>
<section class="w sc"><h2>How I can work with you</h2><div class="g3"><a class="wc" href="#speaking"><img class="fi r43" src="/assets/media/cs.webp" alt="Speaking on a panel at the LSE Festival" loading="lazy" decoding="async"><h3>Speaking</h3><p>Conferences, panels, schools and universities. Tell me about your event.</p><span class="ar">Find out more →</span></a><a class="wc" href="#mentoring"><img class="fi r43" src="/assets/media/cm.webp" alt="Me mid-volley on a training pitch under a clear sky" loading="lazy" decoding="async"><h3>Mentoring</h3><p>One-to-one conversations drawing on my own route through trials, academies and a move abroad.</p><span class="ar">Find out more →</span></a><a class="wc" href="#contact"><img class="fi r43" src="/assets/media/cmed.webp" alt="In conversation with an interviewer on stage" loading="lazy" decoding="async"><h3>Media and partnerships</h3><p>Interviews, podcasts, collaborations and professional football enquiries.</p><span class="ar">Find out more →</span></a></div></section>
<div class="band"><section class="w sc"><h2>My career so far</h2><div class="ix"><img class="fi r45" src="/assets/media/band.webp" alt="Walking across the pitch in my Penafiel kit with my gloves in my hand" loading="lazy" decoding="async"><div><ol class="tl sm"><li><strong>2016–2019</strong><div><h3>Chelsea Academy</h3><p>Where I first trained against older players.</p></div></li><li><strong>2019–2026</strong><div><h3>Arsenal</h3><p>Academy, U21s and the first-team environment.</p></div></li><li><strong>Youth</strong><div><h3>Colombia U17 and U20</h3><p>Third place at the 2025 FIFA U20 World Cup in Chile.</p></div></li><li><strong>2026–</strong><div><h3>Penafiel</h3><p>Liga Portugal 2, shirt 12.</p></div></li></ol><div class="row"><a class="btn g" href="#career">My full career</a><a class="btn o" href="#honours">Honours</a></div></div></div></section></div>
<section class="w sc"><h2>In the press</h2><div><a class="pr" href="https://www.theguardian.com/sport/2026/oct/12/alexei-rojas-sustainability-arsenal-environment-hotspot" rel="noopener"><span>The Guardian · October 2026</span><b>Sustainability, Arsenal, Charity Boots and Penafiel</b><span>↗</span></a><a class="pr" href="https://www.clarosports.com/futbol/premier-league/alexei-rojas-tras-siete-anos-en-arsenal-es-hora-de-tomar-nuevos-desafios/" rel="noopener"><span>Claro Sports · June 2026</span><b>Leaving Arsenal after seven years</b><span>↗</span></a><a class="pr" href="https://bonito.football/articles/2025-02-26-arsenals-alexei-rojas-sustainability-and-the-modern-professional-footballer" rel="noopener"><span>Bonito · February 2025</span><b>Childhood, resilience, goalkeeping and sustainability</b><span>↗</span></a></div><div class="row"><a class="btn o" href="#media">All media and photos</a></div></section>
```


---

<a id="24-about"></a>
# §2.4 — About (`#about`)

Page hero, Colombia, why a goalkeeper, beyond football.

```html title="rendered fragment — about"
<section class="w ph1"><div class="ti"><p class="lb">About me</p><h1>Between England, Colombia and Russia</h1><p class="lead">I was born in Basildon, England, in 2005 and grew up there. My father is Colombian and my mother is Russian, so three languages and three cultures were part of my childhood.</p></div><img class="fi r45" src="/assets/media/ha.webp" alt="Me on a London rooftop with the Shard behind"></section><section class="w sc"><h2>Why I represent Colombia</h2><p>I was eligible to play for England, Colombia and Russia. I had been involved with England’s youth setup and was called into a Russia U17 environment, but I chose Colombia. At home I grew up with Spanish, Colombian food, music and family, which is why Colombia is where I feel I belong. I speak English, Spanish and Russian.</p></section><section class="w sc"><h2>Why I became a goalkeeper</h2><div class="g2"><div><p>I started playing at about four, kicking a ball around with my father and my younger brother. At five I joined my first organised team, and within about two months I had decided I wanted to be a goalkeeper. I liked the responsibility of the position and the fact that it was different.</p><p>Petr Čech, David Ospina and David Raya are the goalkeepers I have looked up to. I later trained alongside David Raya at Arsenal.</p><p>I went to Parmiter’s School in Hertfordshire.</p></div><img class="fi r45" src="/assets/media/ab.webp" alt="Crouching on the pitch in an Arsenal goalkeeper kit" loading="lazy" decoding="async"></div></section><section class="w sc"><h2>Beyond football</h2><p>Sustainability and social impact are a large part of my life away from the pitch. My mother works in wind energy, and visiting her workplace is where my interest in renewable energy started.</p><a class="btn o" href="#impact">My work on impact and sustainability</a></section>
```


---

<a id="25-career"></a>
# §2.5 — Career (`#career`)

Page hero and the ten-entry full career timeline.

```html title="rendered fragment — career"
<section class="w ph1"><div class="ti"><p class="lb">Football career</p><h1>From grassroots to Liga Portugal 2</h1><p class="lead">I am a goalkeeper who came through English academy football and represents Colombia at youth level. This is the route in order.</p></div><img class="fi r45" src="/assets/media/hc.webp" alt="The back of my Penafiel goalkeeper shirt, number 12, as I applaud the stands"></section><section class="w sc"><ol class="tl "><li><strong>Age 4–5</strong><div><h3>Where it started</h3><p>I began playing with my father and my brother, and joined my first team at five.</p></div></li><li><strong>Grassroots</strong><div><h3>Boreham Wood, St Albans City and London Colney Colts</h3><p>I also had trials at clubs that did not select me, and I kept working towards my goal.</p></div></li><li><strong>2016–2019</strong><div><h3>Chelsea Academy</h3><p>I trained and played against older players and met Petr Čech, who gave me advice.</p></div></li><li><strong>2019</strong><div><h3>Arsenal Academy</h3><p>I joined aged about 13 after a trial of roughly five weeks, and developed through the age groups.</p></div><img class="fi r43" src="/assets/media/t15.webp" alt="Signing for Arsenal as a teenager beneath the club crest" loading="lazy" decoding="async"></li><li><strong>2022–23</strong><div><h3>Arsenal U21 and Colombia</h3><p>We reached the FA Youth Cup final. I was also in Colombia’s squads for the 2022 Bolivarian Games and the 2023 South American U20 Championship.</p></div></li><li><strong>July 2024</strong><div><h3>First professional contract</h3><p>I signed my first professional contract with Arsenal.</p></div></li><li><strong>2024–2026</strong><div><h3>Arsenal’s first-team environment</h3><p>I trained under Mikel Arteta alongside David Raya and Kepa Arrizabalaga, went on the pre-season tours to the USA, Hong Kong and Singapore, and was named in matchday squads: Bournemouth in October 2024, the Carabao Cup, and Slavia Prague in the Champions League on 4 November 2025. I did not make a senior appearance for Arsenal.</p></div><img class="fi r43" src="/assets/media/t10.webp" alt="Applauding supporters at the Emirates Stadium in an Arsenal training bib" loading="lazy" decoding="async"></li><li><strong>2025</strong><div><h3>South American U20 Championship and FIFA U20 World Cup</h3><p>Colombia finished third in both, and I was in the squad for each.</p></div><img class="fi r43" src="/assets/media/tm.webp" alt="Receiving my bronze medal at the FIFA U20 World Cup in Chile" loading="lazy" decoding="async"></li><li><strong>June 2026</strong><div><h3>Leaving Arsenal</h3><p>After seven years I left to find regular senior football.</p></div></li><li><strong>18 July 2026</strong><div><h3>FC Penafiel</h3><p>I joined Penafiel in Liga Portugal 2 for the 2026/27 season and wear number 12. The club pointed to my security between the posts, my ability to build play from the back and my leadership.</p></div><img class="fi r43" src="/assets/media/tp.webp" alt="Playing the ball out from my goal area in my Penafiel kit" loading="lazy" decoding="async"></li></ol><a class="btn o" href="#honours">Honours and medals</a></section>
```


---

<a id="26-honours"></a>
# §2.6 — Honours (`#honours`)

Page hero, four international cards, one club card.

```html title="rendered fragment — honours"
<section class="w ph1"><div class="ti"><p class="lb">Honours</p><h1>Medals and team results</h1><p class="lead">These are team results. I was a member of each squad, and the list does not claim individual awards.</p></div><img class="fi r45" src="/assets/media/hh.webp" alt="Receiving my bronze medal at the FIFA U20 World Cup in Chile"></section><section class="w sc"><h2>International with Colombia</h2><div class="g2"><div class="cd"><h3>2025 FIFA U20 World Cup</h3><p class="mu">Third place · Chile</p></div><div class="cd"><h3>2025 South American U20 Championship</h3><p class="mu">Third place · Venezuela</p></div><div class="cd"><h3>2023 South American U20 Championship</h3><p class="mu">Third place · Colombia</p></div><div class="cd"><h3>2022 Bolivarian Games</h3><p class="mu">Bronze medal · Valledupar</p></div></div></section><section class="w sc"><h2>Club</h2><div class="cd"><h3>2022–23 FA Youth Cup</h3><p class="mu">Runner-up · Arsenal U21</p></div></section>
```


---

<a id="27-speaking"></a>
# §2.7 — Speaking (`#speaking`)

Page hero, eight topic cards, formats, venues, enquiry form.

```html title="rendered fragment — speaking"
<section class="w ph1"><div class="ti"><p class="lb">Speaking</p><h1>Book me for your event</h1><p class="lead">I speak about professional football, sustainability in sport and growing up between cultures. I have spoken at the Eden Project and the LSE Festival, and I visit schools as an ambassador.</p></div><img class="fi r45" src="/assets/media/hs.webp" alt="Speaking on a panel at the LSE Festival"></section><div class="w"><div class="row"><button class="btn g" data-sc="spf">Send an enquiry</button></div></div><section class="w sc"><h2>What I speak about</h2><div class="g2"><div class="cd"><h3>Rejected trials and persistence</h3><p class="mu">What I learned from clubs that did not select me</p></div><div class="cd"><h3>The route to professional football</h3><p class="mu">Grassroots, Chelsea, Arsenal and Penafiel</p></div><div class="cd"><h3>Professional standards</h3><p class="mu">Training next to first-team goalkeepers</p></div><div class="cd"><h3>Sustainability in sport</h3><p class="mu">What I raised at Arsenal’s academy and why</p></div><div class="cd"><h3>Football and climate action</h3><p class="mu">Why climate change threatens grassroots football</p></div><div class="cd"><h3>Sport for social impact</h3><p class="mu">Charity Boots and access to equipment</p></div><div class="cd"><h3>Growing up between cultures</h3><p class="mu">England, Colombia and Russia</p></div><div class="cd"><h3>Languages and opportunity</h3><p class="mu">Speaking English, Spanish and Russian</p></div></div></section><section class="w sc"><h2>Formats</h2><ul class="ls"><li>Keynotes at corporate, sports and sustainability events</li><li>Panels and fireside chats</li><li>School assemblies and university sessions</li><li>Workshops and interviews</li></ul></section><section class="w sc"><h2>Where I have spoken</h2><ol class="tl "><li><strong>Jan 2024</strong><div><h3>The Eden Project, Reclaim</h3><p>“Can Football Save the World?”, a discussion with Elliot Arthur-Worsop, founder of Football For Future.</p></div></li><li><strong>20 Jun 2026</strong><div><h3>LSE Festival</h3><p>“Can Football Catalyse Climate Action?”</p></div></li><li><strong>2026</strong><div><h3>Sustainability LIVE, Net Zero Summit</h3><p>I was listed as a speaker.</p></div></li><li><strong>Ongoing</strong><div><h3>Mingalaba</h3><p>I am the organisation’s first ambassador, visiting schools to talk about my journey and the value of languages.</p></div></li></ol></section><section class="w sc" id="spf"><h2>Speaking enquiry</h2><p>Tell me about your event. I read every enquiry and reply by email.</p><form class="fm" data-t="speaking" data-l="Send speaking enquiry" novalidate><p class="mu">Fields not marked optional are required.</p><div class="fl"><label for="speaking-name">Your name</label><input id="speaking-name" name="name" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-org">Organisation</label><input id="speaking-org" name="org" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-email">Email</label><input id="speaking-email" name="email" type="email" required aria-required="true" autocomplete="email"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-phone">Phone <span>(optional)</span></label><input id="speaking-phone" name="phone" type="tel"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-event">Event name</label><input id="speaking-event" name="event" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-date">Event date</label><input id="speaking-date" name="date" type="date" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-place">Location (or online)</label><input id="speaking-place" name="place" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-format">Format</label><select id="speaking-format" name="format" required aria-required="true"><option value="">Select…</option><option>Keynote</option><option>Panel</option><option>Workshop</option><option>School or university visit</option><option>Interview or fireside chat</option></select><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-size">Expected audience size</label><input id="speaking-size" name="size" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-topic">Topic you have in mind</label><input id="speaking-topic" name="topic" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-budget">Budget range <span>(optional)</span></label><input id="speaking-budget" name="budget" type="text"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="speaking-msg">Anything else I should know <span>(optional)</span></label><textarea id="speaking-msg" name="msg" rows="5"></textarea><small class="er" aria-live="polite"></small></div><input class="hpot" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn g" type="submit">Send speaking enquiry</button><p class="st" role="status"></p></form></section>
```


---

<a id="28-mentoring"></a>
# §2.8 — Mentoring (`#mentoring`)

Page hero, two topic lists, how it works, request form.

```html title="rendered fragment — mentoring"
<section class="w ph1"><div class="ti"><p class="lb">Mentoring</p><h1>One-to-one conversations</h1><p class="lead">I mentor young footballers, goalkeepers and other young people who want a straight conversation with someone who has been through trials, rejection, academy football and a move abroad.</p></div><img class="fi r45" src="/assets/media/hm.webp" alt="Me mid-volley on a training pitch under a clear sky"></section><section class="w sc"><h2>What we can talk about</h2><div class="g2"><div><h3>Football</h3><ul class="ls"><li>How academies and trials work</li><li>Building professional habits</li><li>Goalkeeping from my own playing experience</li></ul></div><div><h3>Mindset and growth</h3><ul class="ls"><li>Handling rejection and setbacks</li><li>Staying motivated and setting realistic goals</li><li>Confidence, communication and leadership</li></ul></div></div><p class="mu">My mentoring draws on my own experience. It is not therapy, medical advice or accredited coaching. If you are under 18, a parent or guardian needs to make the request.</p></section><section class="w sc"><h2>How it works</h2><ul class="ls"><li>Request an introductory conversation or a one-to-one session below.</li><li>I confirm the time and send a video link by email.</li><li>Lengths and availability are confirmed when I reply.</li></ul></section><section class="w sc"><h2>Request a session</h2><form class="fm" data-t="mentoring" data-l="Request this session" novalidate><p class="mu">Fields not marked optional are required.</p><div class="fl"><label for="mentoring-name">Your name</label><input id="mentoring-name" name="name" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="mentoring-email">Email</label><input id="mentoring-email" name="email" type="email" required aria-required="true" autocomplete="email"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="mentoring-session">Session</label><select id="mentoring-session" name="session" required aria-required="true"><option value="">Select…</option><option>Introductory conversation (15–20 min)</option><option>One-to-one mentoring (30–60 min)</option><option>Follow-up session</option></select><small class="er" aria-live="polite"></small></div><div class="fl"><label for="mentoring-date">Preferred date</label><input id="mentoring-date" name="date" type="date" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="mentoring-time">Preferred time (UK time)</label><select id="mentoring-time" name="time" required aria-required="true"><option value="">Select…</option><option>Morning</option><option>Afternoon</option><option>Evening</option></select><small class="er" aria-live="polite"></small></div><div class="fl"><label for="mentoring-who">Who is the mentoring for?</label><select id="mentoring-who" name="who" required aria-required="true"><option value="">Select…</option><option>Myself, I am 18 or over</option><option>My child (I am their parent or guardian)</option></select><small class="er" aria-live="polite"></small></div><div class="fl"><label for="mentoring-goal">What would you like to talk about?</label><textarea id="mentoring-goal" name="goal" rows="5" required aria-required="true"></textarea><small class="er" aria-live="polite"></small></div><div class="fl"><label><input type="checkbox" name="ok" required aria-required="true">I understand mentoring is based on Alexéi’s experience and is not therapy or accredited coaching</label><small class="er"></small></div><input class="hpot" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn g" type="submit">Request this session</button><p class="st" role="status"></p></form></section>
```


---

<a id="29-impact"></a>
# §2.9 — Impact (`#impact`)

Page hero, Arsenal academy, partners and projects.

```html title="rendered fragment — impact"
<section class="w ph1"><div class="ti"><p class="lb">Impact and sustainability</p><h1>What I have done beyond the pitch</h1><p class="lead">My mother works in wind energy, and that is where my interest in sustainability began. I wanted to act on it inside football.</p></div><img class="fi r45" src="/assets/media/hi.jpg" alt="Corner of a goalpost and its shadow across the grass"></section><section class="w sc"><h2>At Arsenal’s academy</h2><p>At around 15 I raised concerns at Hale End about the lack of recycling, the amount of single-use plastic and lights left on. I talked to people at the academy about changes, and more of my teammates began using reusable bottles.</p><p>I believe climate change can eventually stop grassroots teams from playing at all, which is why I speak about it.</p></section><section class="w sc"><h2>Partners and projects</h2><div class="g2"><div class="cd"><h3>Charity Boots</h3><p class="mu">I have helped redistribute donated football equipment, including a trip to Kenya where more than 500 pairs of used boots and kits were donated. I support the initiative and did not found it.</p></div><div class="cd"><h3>Football For Future</h3><p class="mu">I have supported the Fields of Change handbook, which helps sport-for-good organisations understand and reduce their environmental impact.</p></div><div class="cd"><h3>Common Goal</h3><p class="mu">I work with the Common Goal movement on social and environmental projects.</p></div><a class="cd" href="https://www.un.org/en/footballforthegoals/alexei-rojas" rel="noopener"><h3>United Nations, Football for the Goals</h3><p class="mu">The UN features me in its Football for the Goals initiative. I am not a UN employee or spokesperson. View the profile →</p></a></div></section>
```


---

<a id="210-media"></a>
# §2.10 — Media (`#media`)

Page hero, six press cards, eight-photo gallery.

```html title="rendered fragment — media"
<section class="w ph1"><div class="ti"><p class="lb">Media and press</p><h1>Interviews and coverage</h1><p class="lead">These are independent articles and interviews about my career and my work on sustainability. For interviews or podcasts, use the contact form and choose Media.</p></div><img class="fi r45" src="/assets/media/hmed.webp" alt="Speaking on a panel in a navy suit"></section><section class="w sc"><div class="g2"><a class="cd" href="https://www.theguardian.com/sport/2026/oct/12/alexei-rojas-sustainability-arsenal-environment-hotspot" rel="noopener"><p class="ey">The Guardian · October 2026</p><h3>Sustainability, Arsenal, Charity Boots and Penafiel</h3></a><a class="cd" href="https://www.clarosports.com/futbol/premier-league/alexei-rojas-tras-siete-anos-en-arsenal-es-hora-de-tomar-nuevos-desafios/" rel="noopener"><p class="ey">Claro Sports · June 2026</p><h3>Leaving Arsenal after seven years</h3></a><a class="cd" href="https://bonito.football/articles/2025-02-26-arsenals-alexei-rojas-sustainability-and-the-modern-professional-footballer" rel="noopener"><p class="ey">Bonito · February 2025</p><h3>Childhood, resilience, goalkeeping and sustainability</h3></a><a class="cd" href="https://colombia.as.com/futbol/colombianos-por-el-mundo/alexei-rojas-de-las-charlas-con-arteta-al-sueno-con-colombia-n/" rel="noopener"><p class="ey">AS Colombia · November 2024</p><h3>Arsenal and my ambitions with Colombia</h3></a><a class="cd" href="https://www.noticiascaracol.com/golcaracol/colombianos-en-el-exterior/alexei-rojas-quiero-ser-el-mejor-arquero-del-mundo-y-en-arsenal-estoy-con-jugadores-top-ex40" rel="noopener"><p class="ey">Noticias Caracol · October 2024</p><h3>First-team exposure at Arsenal</h3></a><a class="cd" href="https://www.lse.ac.uk/events/lse-festival/2026/can-football-catalyse-climate-action" rel="noopener"><p class="ey">LSE Festival · June 2026</p><h3>Can Football Catalyse Climate Action?</h3></a></div></section><section class="w sc"><h2>Photo gallery</h2><p class="mu">Photographs for press and event listings. Please contact me before using them.</p><div class="gl"><img class="fi r45" src="/assets/media/g13.webp" alt="Stretching to tip a shot away at full length under floodlights" loading="lazy" decoding="async"><img class="fi r45" src="/assets/media/hh.webp" alt="Receiving my bronze medal at the FIFA U20 World Cup in Chile" loading="lazy" decoding="async"><img class="fi r45" src="/assets/media/hm.webp" alt="Me mid-volley on a training pitch under a clear sky" loading="lazy" decoding="async"><img class="fi r45" src="/assets/media/band.webp" alt="Walking across the pitch in my Penafiel kit with my gloves in my hand" loading="lazy" decoding="async"><img class="fi r45" src="/assets/media/g11.webp" alt="Walking out in Arsenal’s yellow goalkeeper kit" loading="lazy" decoding="async"><img class="fi r45" src="/assets/media/g10.webp" alt="Applauding supporters at the Emirates Stadium" loading="lazy" decoding="async"><img class="fi r45" src="/assets/media/hs.webp" alt="Speaking on a panel at the LSE Festival" loading="lazy" decoding="async"><img class="fi r45" src="/assets/media/intro.webp" alt="Close portrait of me speaking on a panel" loading="lazy" decoding="async"></div></section>
```


---

<a id="211-contact"></a>
# §2.11 — Contact (`#contact`)

Page hero and the contact form.

```html title="rendered fragment — contact"
<section class="w ph1"><div class="ti"><p class="lb">Contact</p><h1>Get in touch</h1><p class="lead">Choose the subject that fits so your message reaches the right place. For speaking engagements the speaking form is more useful, and for mentoring use the mentoring page.</p></div><img class="fi r45" src="/assets/media/hct.webp" alt="Me lined up in my Penafiel goalkeeper kit before a match"></section><section class="w sc"><form class="fm" data-t="contact" data-l="Send message" novalidate><p class="mu">Fields not marked optional are required.</p><div class="fl"><label for="contact-name">Your name</label><input id="contact-name" name="name" type="text" required aria-required="true"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="contact-email">Email</label><input id="contact-email" name="email" type="email" required aria-required="true" autocomplete="email"><small class="er" aria-live="polite"></small></div><div class="fl"><label for="contact-cat">What is your enquiry about?</label><select id="contact-cat" name="cat" required aria-required="true"><option value="">Select…</option><option>Speaking</option><option>Mentoring</option><option>Media or podcast</option><option>Partnership</option><option>Football</option><option>Education</option><option>Social impact</option><option>General</option></select><small class="er" aria-live="polite"></small></div><div class="fl"><label for="contact-msg">Message</label><textarea id="contact-msg" name="msg" rows="5" required aria-required="true"></textarea><small class="er" aria-live="polite"></small></div><input class="hpot" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn g" type="submit">Send message</button><p class="st" role="status"></p></form></section>
```


---

---

<a id="212"></a>
# §2.12 — The complete `public/index.html`

This is the **entire document** exactly as it lives in the repository, with two
differences that keep this file readable:

- The stylesheet and the script have been replaced by two placeholder lines. Those
  lines are build markers: `__PACK_PUBLIC_CSS__` (inside `<style>`) is restored from
  the complete stylesheet in file 03 §3.1, and `__PACK_PUBLIC_JS__` (inside
  `<script>`) is restored from the complete script in file 04 §4.1.
- It has been formatted with Prettier (attributes wrapped, indentation added). That is
  whitespace only; every element, attribute, class and text node is identical to the
  live file. The live file is minified onto long lines to save bytes over the wire.

**Leave both marker lines exactly as they are** (the markers must remain the entire
content of their line).

```html title="public/index.html"
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/admin/assets/icon-180.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="dark light" />
    <meta name="theme-color" content="#0b0b0c" media="(prefers-color-scheme: dark)" />
    <meta name="theme-color" content="#f3f1ec" media="(prefers-color-scheme: light)" />
    <title>Alexéi Rojas Fedorushchenko — Goalkeeper, speaker and mentor</title>
    <meta
      name="description"
      content="Goalkeeper at FC Penafiel and Colombia youth international. Book me to speak or arrange a one-to-one mentoring conversation."
    />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="Alexéi Rojas Fedorushchenko — Goalkeeper, speaker and mentor" />
    <meta
      property="og:description"
      content="Goalkeeper at FC Penafiel and Colombia youth international. Book me to speak or arrange a one-to-one mentoring conversation."
    />
    <meta property="og:image" content="/assets/media/og-cover.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Alexéi Rojas Fedorushchenko — Goalkeeper, speaker and mentor" />
    <meta
      name="twitter:description"
      content="Goalkeeper at FC Penafiel and Colombia youth international. Book me to speak or arrange a one-to-one mentoring conversation."
    />
    <meta name="twitter:image" content="/assets/media/og-cover.jpg" />
    <link rel="preload" as="image" href="/assets/media/hero-alexei.svg" type="image/svg+xml" fetchpriority="high" />
    <link rel="preload" as="image" href="/assets/media/hero-cutout.webp" type="image/webp" fetchpriority="high" />
    <link rel="preload" as="image" href="/assets/media/rojas-mask.svg" type="image/svg+xml" />
    <link rel="preload" as="image" href="/assets/media/grass.jpg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Hanken+Grotesk:wght@400;600;700&display=swap"
      rel="stylesheet"
    />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "Person",
        "name": "Alexéi Rojas Fedorushchenko",
        "jobTitle": "Professional goalkeeper and public speaker",
        "birthDate": "2005-09-28",
        "birthPlace": "Basildon, England",
        "knowsLanguage": ["en", "es", "ru"],
        "affiliation": { "@type": "SportsTeam", "name": "FC Penafiel" }
      }
    </script>
    <style>
      __PACK_PUBLIC_CSS__
    </style>
  </head>
  <body>
    <header class="hd">
      <div class="w">
        <a class="lg" href="#home" aria-label="Alexéi Rojas — home">
          <span class="mk" aria-hidden="true">12</span>
          <span class="brand-name">
            Alexéi Rojas
            <span class="brand-role">Goalkeeper</span>
          </span>
        </a>
        <nav id="nv" aria-label="Main">
          <a href="#about">About</a>
          <a href="#career">Career</a>
          <a href="#speaking">Speaking</a>
          <a href="#mentoring">Mentoring</a>
          <a href="#impact">Impact</a>
          <a href="#media">Media</a>
        </nav>
        <a class="btn g" href="#contact">Get in touch</a>
      </div>
    </header>
    <main id="app" tabindex="-1">
      <section class="hero">
        <div class="stage" aria-hidden="true">
          <img
            class="name-art"
            src="/assets/media/hero-alexei.svg"
            alt=""
            width="4814"
            height="3748"
            decoding="async"
            fetchpriority="high"
          />
          <div class="rojas">
            <video
              muted
              autoplay
              loop
              playsinline
              preload="auto"
              poster="/assets/media/rojas-poster.webp"
              width="1152"
              height="392"
            >
              <source src="/assets/media/rojas.webm" type="video/webm" />
              <source src="/assets/media/rojas.mp4" type="video/mp4" />
            </video>
          </div>
          <img
            class="hero-cutout"
            src="/assets/media/hero-cutout.webp"
            alt=""
            width="1000"
            height="1060"
            decoding="async"
            fetchpriority="high"
          />
        </div>
        <div class="w hh">
          <div class="hc">
            <p class="lb">Goalkeeper · FC Penafiel · Colombia youth international</p>
            <h1 class="h1s">I’m Alexéi Rojas Fedorushchenko, a goalkeeper, speaker and mentor.</h1>
            <div class="row">
              <a class="btn g" href="#speaking">Book me to speak</a>
              <a class="btn o" href="#mentoring">Request mentoring</a>
            </div>
          </div>
          <div class="now">
            <p class="lb">Currently</p>
            <b>FC Penafiel</b>
            <span>Liga Portugal 2 · 2026/27</span>
            <span>Shirt 12</span>
          </div>
        </div>
      </section>
      <section class="w sc">
        <h2>About me</h2>
        <div class="ix">
          <img
            class="fi r45"
            src="/assets/media/intro.webp"
            alt="Close portrait of me speaking on a panel"
            loading="lazy"
            decoding="async"
          />
          <div>
            <p class="lead">
              I came through Chelsea’s and Arsenal’s academies, trained in Arsenal’s first-team environment and now play
              in Portugal. I also play for Colombia at youth level.
            </p>
            <p>
              I was born in England to a Colombian father and a Russian mother. Away from the pitch I speak at events
              and mentor young players on the route to professional football, sustainability in sport and growing up
              between cultures.
            </p>
            <dl class="fa">
              <div>
                <dt>Born</dt>
                <dd>28 September 2005, Basildon, England</dd>
              </div>
              <div>
                <dt>Position</dt>
                <dd>Goalkeeper</dd>
              </div>
              <div>
                <dt>Height</dt>
                <dd>1.86 m (approx.)</dd>
              </div>
              <div>
                <dt>Languages</dt>
                <dd>English, Spanish and Russian</dd>
              </div>
              <div>
                <dt>Club</dt>
                <dd>FC Penafiel, shirt 12</dd>
              </div>
            </dl>
            <a class="btn o" href="#about">More about me</a>
          </div>
        </div>
      </section>
      <section class="w sc">
        <h2>How I can work with you</h2>
        <div class="g3">
          <a class="wc" href="#speaking">
            <img
              class="fi r43"
              src="/assets/media/cs.webp"
              alt="Speaking on a panel at the LSE Festival"
              loading="lazy"
              decoding="async"
            />
            <h3>Speaking</h3>
            <p>Conferences, panels, schools and universities. Tell me about your event.</p>
            <span class="ar">Find out more →</span>
          </a>
          <a class="wc" href="#mentoring">
            <img
              class="fi r43"
              src="/assets/media/cm.webp"
              alt="Me mid-volley on a training pitch under a clear sky"
              loading="lazy"
              decoding="async"
            />
            <h3>Mentoring</h3>
            <p>One-to-one conversations drawing on my own route through trials, academies and a move abroad.</p>
            <span class="ar">Find out more →</span>
          </a>
          <a class="wc" href="#contact">
            <img
              class="fi r43"
              src="/assets/media/cmed.webp"
              alt="In conversation with an interviewer on stage"
              loading="lazy"
              decoding="async"
            />
            <h3>Media and partnerships</h3>
            <p>Interviews, podcasts, collaborations and professional football enquiries.</p>
            <span class="ar">Find out more →</span>
          </a>
        </div>
      </section>
      <div class="band">
        <section class="w sc">
          <h2>My career so far</h2>
          <div class="ix">
            <img
              class="fi r45"
              src="/assets/media/band.webp"
              alt="Walking across the pitch in my Penafiel kit with my gloves in my hand"
              loading="lazy"
              decoding="async"
            />
            <div>
              <ol class="tl sm">
                <li>
                  <strong>2016–2019</strong>
                  <div>
                    <h3>Chelsea Academy</h3>
                    <p>Where I first trained against older players.</p>
                  </div>
                </li>
                <li>
                  <strong>2019–2026</strong>
                  <div>
                    <h3>Arsenal</h3>
                    <p>Academy, U21s and the first-team environment.</p>
                  </div>
                </li>
                <li>
                  <strong>Youth</strong>
                  <div>
                    <h3>Colombia U17 and U20</h3>
                    <p>Third place at the 2025 FIFA U20 World Cup in Chile.</p>
                  </div>
                </li>
                <li>
                  <strong>2026–</strong>
                  <div>
                    <h3>Penafiel</h3>
                    <p>Liga Portugal 2, shirt 12.</p>
                  </div>
                </li>
              </ol>
              <div class="row">
                <a class="btn g" href="#career">My full career</a>
                <a class="btn o" href="#honours">Honours</a>
              </div>
            </div>
          </div>
        </section>
      </div>
      <section class="w sc">
        <h2>In the press</h2>
        <div>
          <a
            class="pr"
            href="https://www.theguardian.com/sport/2026/oct/12/alexei-rojas-sustainability-arsenal-environment-hotspot"
            rel="noopener"
          >
            <span>The Guardian · October 2026</span>
            <b>Sustainability, Arsenal, Charity Boots and Penafiel</b>
            <span>↗</span>
          </a>
          <a
            class="pr"
            href="https://www.clarosports.com/futbol/premier-league/alexei-rojas-tras-siete-anos-en-arsenal-es-hora-de-tomar-nuevos-desafios/"
            rel="noopener"
          >
            <span>Claro Sports · June 2026</span>
            <b>Leaving Arsenal after seven years</b>
            <span>↗</span>
          </a>
          <a
            class="pr"
            href="https://bonito.football/articles/2025-02-26-arsenals-alexei-rojas-sustainability-and-the-modern-professional-footballer"
            rel="noopener"
          >
            <span>Bonito · February 2025</span>
            <b>Childhood, resilience, goalkeeping and sustainability</b>
            <span>↗</span>
          </a>
        </div>
        <div class="row"><a class="btn o" href="#media">All media and photos</a></div>
      </section>
    </main>
    <footer class="ft">
      <div class="w">
        <div class="fc">
          <h2>Speaking, mentoring or a collaboration?</h2>
          <div class="row">
            <a class="btn g" href="#speaking">Book me to speak</a>
            <a class="btn o" href="#mentoring">Request mentoring</a>
            <a class="btn o" href="#contact">Get in touch</a>
          </div>
        </div>
        <div class="fg">
          <div>
            <p class="fb">Alexéi Rojas Fedorushchenko</p>
            <p class="mu">Goalkeeper at FC Penafiel, Liga Portugal 2. Speaker and mentor.</p>
          </div>
          <div class="fn" id="fl">
            <a href="#home">Home</a>
            <a href="#about">About</a>
            <a href="#career">Career</a>
            <a href="#honours">Honours</a>
            <a href="#speaking">Speaking</a>
            <a href="#mentoring">Mentoring</a>
            <a href="#impact">Impact</a>
            <a href="#media">Media</a>
            <a href="#contact">Contact</a>
            <a href="/admin/">Admin</a>
          </div>
        </div>
        <p class="big" aria-hidden="true">Rojas</p>
        <p class="cp">© 2026 Alexéi Rojas Fedorushchenko. I use the details you send me only to reply to you.</p>
      </div>
    </footer>
    <script>
      __PACK_PUBLIC_JS__
    </script>
  </body>
</html>
```

---

<a id="213"></a>
# §2.13 — HTTP delivery details that affect the markup

These are configuration, not markup, but they change how the HTML above is served:

| Item | Value | Where |
|---|---|---|
| Public HTML caching | default static caching on Vercel (the file is pre-rendered) | `vercel.json` (file 05 §5.10) |
| Asset caching | `public, max-age=31536000, immutable` for `/assets/**` | `vercel.json` |
| Admin asset caching | same immutable rule for `/admin/assets/**` | `vercel.json` |
| `/admin/*` HTML/JS/CSS | `Cache-Control: no-cache` | `vercel.json` |
| Service worker | `no-cache, no-store, must-revalidate` + `Service-Worker-Allowed: /admin/` | `vercel.json` |
| API | `no-store`, `Vary: Cookie` | `vercel.json` + `server/app.js` |
| Crawlers | `robots.txt` disallows `/admin/` and `/api/` | `public/robots.txt` |
| Compression | Vercel gzips/brotli compresses the HTML automatically; the live `index.html` is about 16.3 KB gzipped | — |

The live HTML is deliberately written on long lines to keep the uncompressed byte
count down (no build step, no minifier in the repo). Formatting it, as this pack
does, changes nothing except whitespace between block-level elements.

## `public/robots.txt`

```text title="public/robots.txt"
User-agent: *
Disallow: /admin/
Disallow: /api/
```

