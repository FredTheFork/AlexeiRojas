# File 04 — Public site code

**Contains:** the complete public JavaScript — 665 lines, 29,638 characters —
exactly as it runs on the live site (the contents of the single `<script>` element in
`public/index.html`), preceded by a map of the code and the places a redesign touches.

Back to file 01: [Design system and rules](01-DESIGN-SYSTEM-AND-RULES.md).

---

## Table of contents

- §4.0 How to read and edit this code
- §4.1 The complete script
- §4.2 Structural map
- §4.3 The router (`go`)
- §4.4 The template helpers and the page table `P`
- §4.5 The form engine and the API contract
- §4.6 The hero layers and images (`HERO_STAGE`, `IM`, `AL`, `PI`, `TP`)
- §4.7 The scroll split

---

<a id="40"></a>
# §4.0 — How to read and edit this code

This is plain, dependency-free browser JavaScript. It is **not** a framework and it
has no build step: it is parsed and run top to bottom as a classic script.

- Everything is in one scope. It is written in template strings, so the HTML each
  page produces lives right next to the data.
- It escapes values that come from users in the admin app, and the public site's own
  content is trusted constants.
- **You normally do not need to touch this file for a visual redesign.** Styling is
  in file 03. Come here when the redesign needs a different HTML structure inside a
  card, hero, list or form, or when you want to change the hero/image pairing, the
  scroll behaviour or the form field layout.

## The three ways this script relates to a redesign

1. **It builds the DOM.** The classes inside the template helpers (`HD`, `S`, `L`,
   `TL`, `B`, `A`, `F`) are the same classes the stylesheet targets. If you add a
   wrapper, add it here **and** in `public/index.html` (file 02 §2.12) so first paint
   matches the routed pages.
2. **It owns the repeated content.** Timeline entries, speaking topics, press links,
   gallery order, form fields and page copy are data in this file. Changing copy is a
   change here, not in CSS.
3. **It owns the hero.** `HERO_STAGE` is the four-layer hero markup and the
   `heroIn`/`cutIn` animation classes; the scroll block at the bottom sets `--sx`.

## Non-negotiables in this file

- Keep `document.title` and the meta description updates in `go()` — they are the
  site's SEO and they are per-page.
- Keep the router's hash keys: `home about career honours speaking mentoring impact
  media contact`. Links across the site point at them.
- Keep `id="app"`, `id="nv"` and `id="spf"`.
- Keep `data-t` (form type), `data-l` (button label) and the `submissionId` logic —
  the API needs an idempotent UUID per submission.
- Keep the honeypot (`name="website"`) and its early return.
- Keep the `API_TIMEOUT` wrapper (25 s) and the timeout message.
- Keep the `prefers-reduced-motion` branch that pauses the hero video.
- Keep the scroll split's variable name `--sx` even if the CSS no longer uses it.

---

<a id="41"></a>
# §4.1 — The complete script

This block is the full contents of the `<script>` element in `public/index.html`.
One block, one file: return it as the new script.

```js title="public/index.html — <script> content"
const $ = (s) => document.querySelector(s);
const API_TIMEOUT = (ms) => {
  if (AbortSignal.timeout) return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(new DOMException('Connection timed out', 'TimeoutError')), ms);
  return c.signal;
};
const E = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const IM = {
  ab: '/assets/media/ab.webp',
  band: '/assets/media/band.webp',
  cm: '/assets/media/cm.webp',
  cmed: '/assets/media/cmed.webp',
  cs: '/assets/media/cs.webp',
  g10: '/assets/media/g10.webp',
  g11: '/assets/media/g11.webp',
  g13: '/assets/media/g13.webp',
  grass: '/assets/media/grass.jpg',
  ha: '/assets/media/ha.webp',
  hc: '/assets/media/hc.webp',
  hct: '/assets/media/hct.webp',
  hero: '/assets/media/hero.webp',
  hh: '/assets/media/hh.webp',
  hi: '/assets/media/hi.jpg',
  hm: '/assets/media/hm.webp',
  hmed: '/assets/media/hmed.webp',
  hs: '/assets/media/hs.webp',
  intro: '/assets/media/intro.webp',
  t10: '/assets/media/t10.webp',
  t15: '/assets/media/t15.webp',
  tm: '/assets/media/tm.webp',
  tp: '/assets/media/tp.webp',
};
const HERO_STAGE =
  '<div class="stage" aria-hidden="true"><img class="name-art" src="/assets/media/hero-alexei.svg" alt="" width="4814" height="3748" decoding="async" fetchpriority="high"><div class="rojas"><video muted autoplay loop playsinline preload="auto" poster="/assets/media/rojas-poster.webp" width="1152" height="392"><source src="/assets/media/rojas.webm" type="video/webm"><source src="/assets/media/rojas.mp4" type="video/mp4"></video></div><img class="hero-cutout" src="/assets/media/hero-cutout.webp" alt="" width="1000" height="1060" decoding="async" fetchpriority="high"></div>';
const AL = {
  hero: 'Portrait of me in a green goalkeeper shirt, lit from above in a dark tunnel',
  grass: 'Corner of a goalpost and its shadow across the grass',
  ha: 'Me on a London rooftop with the Shard behind',
  hc: 'The back of my Penafiel goalkeeper shirt, number 12, as I applaud the stands',
  hh: 'Receiving my bronze medal at the FIFA U20 World Cup in Chile',
  hs: 'Speaking on a panel at the LSE Festival',
  hm: 'Me mid-volley on a training pitch under a clear sky',
  hi: 'Corner of a goalpost and its shadow across the grass',
  hmed: 'Speaking on a panel in a navy suit',
  hct: 'Me lined up in my Penafiel goalkeeper kit before a match',
  cs: 'Speaking on a panel at the LSE Festival',
  cm: 'Me mid-volley on a training pitch under a clear sky',
  cmed: 'In conversation with an interviewer on stage',
  intro: 'Close portrait of me speaking on a panel',
  band: 'Walking across the pitch in my Penafiel kit with my gloves in my hand',
  t15: 'Signing for Arsenal as a teenager beneath the club crest',
  t10: 'Applauding supporters at the Emirates Stadium in an Arsenal training bib',
  tm: 'Receiving my bronze medal at the FIFA U20 World Cup in Chile',
  tp: 'Playing the ball out from my goal area in my Penafiel kit',
  ab: 'Crouching on the pitch in an Arsenal goalkeeper kit',
  g13: 'Stretching to tip a shot away at full length under floodlights',
  g11: 'Walking out in Arsenal’s yellow goalkeeper kit',
  g10: 'Applauding supporters at the Emirates Stadium',
};
const PI = {
  about: 'ha',
  career: 'hc',
  honours: 'hh',
  speaking: 'hs',
  mentoring: 'hm',
  impact: 'hi',
  media: 'hmed',
  contact: 'hct',
};
const TP = {
  'Arsenal Academy': 't15',
  'Arsenal’s first-team environment': 't10',
  'South American U20 Championship and FIFA U20 World Cup': 'tm',
  'FC Penafiel': 'tp',
};

const A = (h, t, c = '') => `<a class="btn ${c}" href="${h}">${t}</a>`;
const HD = (e, h, p) => {
  const i = PI[location.hash.slice(1)];
  return `<section class="w ph1"><div class="ti"><p class="lb">${e}</p><h1>${h}</h1><p class="lead">${p}</p></div>${i ? `<img class="fi r45" src="${IM[i]}" alt="${AL[i]}">` : ''}</section>`;
};
const S = (h, b) => `<section class="w sc"><h2>${h}</h2>${b}</section>`;
const L = (a) => `<ul class="ls">${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const TL = (a, c = '') =>
  `<ol class="tl ${c}">${a.map(([y, t, p]) => `<li><strong>${y}</strong><div><h3>${t}</h3><p>${p}</p></div>${TP[t] && !c ? `<img class="fi r43" src="${IM[TP[t]]}" alt="${AL[TP[t]]}" loading="lazy" decoding="async">` : ''}</li>`).join('')}</ol>`;
const B = (h, b) => `<div class="band">${S(h, b)}</div>`;
const CARD = (h, t, p) => `<a class="cd" href="${h}"><h3>${t}</h3><p class="mu">${p}</p></a>`;
const F = (type, fs, btn) =>
  `<form class="fm" data-t="${type}" data-l="${btn}" novalidate><p class="mu">Fields not marked optional are required.</p>` +
  fs
    .map(([n, l, k, o, r]) => {
      const id = type + '-' + n,
        q = r === 0 ? '' : ' required aria-required="true"';
      let i;
      if (k === 'textarea') i = `<textarea id="${id}" name="${n}" rows="5"${q}></textarea>`;
      else if (k === 'select')
        i = `<select id="${id}" name="${n}"${q}><option value="">Select…</option>${o.map((x) => `<option>${x}</option>`).join('')}</select>`;
      else if (k === 'check')
        return `<div class="fl"><label><input type="checkbox" name="${n}"${q}>${l}</label><small class="er"></small></div>`;
      else
        i = `<input id="${id}" name="${n}" type="${k}"${q}${k === 'email' ? ' autocomplete="email"' : ''}>`;
      return `<div class="fl"><label for="${id}">${l}${r === 0 ? ' <span>(optional)</span>' : ''}</label>${i}<small class="er" aria-live="polite"></small></div>`;
    })
    .join('') +
  `<input class="hpot" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn g" type="submit">${btn}</button><p class="st" role="status"></p></form>`;

const SPK = F(
  'speaking',
  [
    ['name', 'Your name', 'text'],
    ['org', 'Organisation', 'text'],
    ['email', 'Email', 'email'],
    ['phone', 'Phone', 'tel', 0, 0],
    ['event', 'Event name', 'text'],
    ['date', 'Event date', 'date'],
    ['place', 'Location (or online)', 'text'],
    [
      'format',
      'Format',
      'select',
      ['Keynote', 'Panel', 'Workshop', 'School or university visit', 'Interview or fireside chat'],
    ],
    ['size', 'Expected audience size', 'text'],
    ['topic', 'Topic you have in mind', 'text'],
    ['budget', 'Budget range', 'text', 0, 0],
    ['msg', 'Anything else I should know', 'textarea', 0, 0],
  ],
  'Send speaking enquiry',
);
const MEN = F(
  'mentoring',
  [
    ['name', 'Your name', 'text'],
    ['email', 'Email', 'email'],
    [
      'session',
      'Session',
      'select',
      [
        'Introductory conversation (15–20 min)',
        'One-to-one mentoring (30–60 min)',
        'Follow-up session',
      ],
    ],
    ['date', 'Preferred date', 'date'],
    ['time', 'Preferred time (UK time)', 'select', ['Morning', 'Afternoon', 'Evening']],
    [
      'who',
      'Who is the mentoring for?',
      'select',
      ['Myself, I am 18 or over', 'My child (I am their parent or guardian)'],
    ],
    ['goal', 'What would you like to talk about?', 'textarea'],
    [
      'ok',
      'I understand mentoring is based on Alexéi’s experience and is not therapy or accredited coaching',
      'check',
    ],
  ],
  'Request this session',
);
const CON = F(
  'contact',
  [
    ['name', 'Your name', 'text'],
    ['email', 'Email', 'email'],
    [
      'cat',
      'What is your enquiry about?',
      'select',
      [
        'Speaking',
        'Mentoring',
        'Media or podcast',
        'Partnership',
        'Football',
        'Education',
        'Social impact',
        'General',
      ],
    ],
    ['msg', 'Message', 'textarea'],
  ],
  'Send message',
);

const SP = [
  ['Rejected trials and persistence', 'What I learned from clubs that did not select me'],
  ['The route to professional football', 'Grassroots, Chelsea, Arsenal and Penafiel'],
  ['Professional standards', 'Training next to first-team goalkeepers'],
  ['Sustainability in sport', 'What I raised at Arsenal’s academy and why'],
  ['Football and climate action', 'Why climate change threatens grassroots football'],
  ['Sport for social impact', 'Charity Boots and access to equipment'],
  ['Growing up between cultures', 'England, Colombia and Russia'],
  ['Languages and opportunity', 'Speaking English, Spanish and Russian'],
];

const P = {
  home: [
    'Alexéi Rojas Fedorushchenko — Goalkeeper, speaker and mentor',
    'Goalkeeper at FC Penafiel and Colombia youth international. Book me to speak or arrange a mentoring conversation.',
    () => `
<section class="hero">${HERO_STAGE}
<div class="w hh"><div class="hc"><p class="lb">Goalkeeper · FC Penafiel · Colombia youth international</p><h1 class="h1s">I’m Alexéi Rojas Fedorushchenko, a goalkeeper, speaker and mentor.</h1><div class="row">${A('#speaking', 'Book me to speak', 'g')}${A('#mentoring', 'Request mentoring', 'o')}</div></div>
<div class="now"><p class="lb">Currently</p><b>FC Penafiel</b><span>Liga Portugal 2 · 2026/27</span><span>Shirt 12</span></div></div></section>
${S('About me', `<div class="ix"><img class="fi r45" src="${IM.intro}" alt="${AL.intro}" loading="lazy" decoding="async"><div><p class="lead">I came through Chelsea’s and Arsenal’s academies, trained in Arsenal’s first-team environment and now play in Portugal. I also play for Colombia at youth level.</p><p>I was born in England to a Colombian father and a Russian mother. Away from the pitch I speak at events and mentor young players on the route to professional football, sustainability in sport and growing up between cultures.</p><dl class="fa"><div><dt>Born</dt><dd>28 September 2005, Basildon, England</dd></div><div><dt>Position</dt><dd>Goalkeeper</dd></div><div><dt>Height</dt><dd>1.86 m (approx.)</dd></div><div><dt>Languages</dt><dd>English, Spanish and Russian</dd></div><div><dt>Club</dt><dd>FC Penafiel, shirt 12</dd></div></dl>${A('#about', 'More about me', 'o')}</div></div>`)}
${S(
  'How I can work with you',
  `<div class="g3">${[
    [
      '#speaking',
      'cs',
      'Speaking',
      'Conferences, panels, schools and universities. Tell me about your event.',
    ],
    [
      '#mentoring',
      'cm',
      'Mentoring',
      'One-to-one conversations drawing on my own route through trials, academies and a move abroad.',
    ],
    [
      '#contact',
      'cmed',
      'Media and partnerships',
      'Interviews, podcasts, collaborations and professional football enquiries.',
    ],
  ]
    .map(
      ([h, k, t, d]) =>
        `<a class="wc" href="${h}"><img class="fi r43" src="${IM[k]}" alt="${AL[k]}" loading="lazy" decoding="async"><h3>${t}</h3><p>${d}</p><span class="ar">Find out more →</span></a>`,
    )
    .join('')}</div>`,
)}
${B(
  'My career so far',
  `<div class="ix"><img class="fi r45" src="${IM.band}" alt="${AL.band}" loading="lazy" decoding="async"><div>${TL(
    [
      ['2016–2019', 'Chelsea Academy', 'Where I first trained against older players.'],
      ['2019–2026', 'Arsenal', 'Academy, U21s and the first-team environment.'],
      ['Youth', 'Colombia U17 and U20', 'Third place at the 2025 FIFA U20 World Cup in Chile.'],
      ['2026–', 'Penafiel', 'Liga Portugal 2, shirt 12.'],
    ],
    'sm',
  )}<div class="row">${A('#career', 'My full career', 'g')}${A('#honours', 'Honours', 'o')}</div></div></div>`,
)}
${S(
  'In the press',
  `<div>${[
    [
      'The Guardian',
      'October 2026',
      'Sustainability, Arsenal, Charity Boots and Penafiel',
      'https://www.theguardian.com/sport/2026/oct/12/alexei-rojas-sustainability-arsenal-environment-hotspot',
    ],
    [
      'Claro Sports',
      'June 2026',
      'Leaving Arsenal after seven years',
      'https://www.clarosports.com/futbol/premier-league/alexei-rojas-tras-siete-anos-en-arsenal-es-hora-de-tomar-nuevos-desafios/',
    ],
    [
      'Bonito',
      'February 2025',
      'Childhood, resilience, goalkeeping and sustainability',
      'https://bonito.football/articles/2025-02-26-arsenals-alexei-rojas-sustainability-and-the-modern-professional-footballer',
    ],
  ]
    .map(
      ([s, d, t, u]) =>
        `<a class="pr" href="${u}" rel="noopener"><span>${s} · ${d}</span><b>${t}</b><span>↗</span></a>`,
    )
    .join('')}</div><div class="row">${A('#media', 'All media and photos', 'o')}</div>`,
)}`,
  ],

  about: [
    'About Alexéi Rojas',
    'Born in Basildon to a Colombian father and Russian mother. My background, languages and why I became a goalkeeper.',
    () =>
      HD(
        'About me',
        'Between England, Colombia and Russia',
        'I was born in Basildon, England, in 2005 and grew up there. My father is Colombian and my mother is Russian, so three languages and three cultures were part of my childhood.',
      ) +
      S(
        'Why I represent Colombia',
        `<p>I was eligible to play for England, Colombia and Russia. I had been involved with England’s youth setup and was called into a Russia U17 environment, but I chose Colombia. At home I grew up with Spanish, Colombian food, music and family, which is why Colombia is where I feel I belong. I speak English, Spanish and Russian.</p>`,
      ) +
      S(
        'Why I became a goalkeeper',
        `<div class="g2"><div><p>I started playing at about four, kicking a ball around with my father and my younger brother. At five I joined my first organised team, and within about two months I had decided I wanted to be a goalkeeper. I liked the responsibility of the position and the fact that it was different.</p><p>Petr Čech, David Ospina and David Raya are the goalkeepers I have looked up to. I later trained alongside David Raya at Arsenal.</p><p>I went to Parmiter’s School in Hertfordshire.</p></div><img class="fi r45" src="${IM.ab}" alt="${AL.ab}" loading="lazy" decoding="async"></div>`,
      ) +
      S(
        'Beyond football',
        `<p>Sustainability and social impact are a large part of my life away from the pitch. My mother works in wind energy, and visiting her workplace is where my interest in renewable energy started.</p>${A('#impact', 'My work on impact and sustainability', 'o')}`,
      ),
  ],

  career: [
    'Football career — Alexéi Rojas',
    'My football career: grassroots, Chelsea, Arsenal, Colombia and FC Penafiel.',
    () =>
      HD(
        'Football career',
        'From grassroots to Liga Portugal 2',
        'I am a goalkeeper who came through English academy football and represents Colombia at youth level. This is the route in order.',
      ) +
      `<section class="w sc">${TL([
        [
          'Age 4–5',
          'Where it started',
          'I began playing with my father and my brother, and joined my first team at five.',
        ],
        [
          'Grassroots',
          'Boreham Wood, St Albans City and London Colney Colts',
          'I also had trials at clubs that did not select me, and I kept working towards my goal.',
        ],
        [
          '2016–2019',
          'Chelsea Academy',
          'I trained and played against older players and met Petr Čech, who gave me advice.',
        ],
        [
          '2019',
          'Arsenal Academy',
          'I joined aged about 13 after a trial of roughly five weeks, and developed through the age groups.',
        ],
        [
          '2022–23',
          'Arsenal U21 and Colombia',
          'We reached the FA Youth Cup final. I was also in Colombia’s squads for the 2022 Bolivarian Games and the 2023 South American U20 Championship.',
        ],
        [
          'July 2024',
          'First professional contract',
          'I signed my first professional contract with Arsenal.',
        ],
        [
          '2024–2026',
          'Arsenal’s first-team environment',
          'I trained under Mikel Arteta alongside David Raya and Kepa Arrizabalaga, went on the pre-season tours to the USA, Hong Kong and Singapore, and was named in matchday squads: Bournemouth in October 2024, the Carabao Cup, and Slavia Prague in the Champions League on 4 November 2025. I did not make a senior appearance for Arsenal.',
        ],
        [
          '2025',
          'South American U20 Championship and FIFA U20 World Cup',
          'Colombia finished third in both, and I was in the squad for each.',
        ],
        [
          'June 2026',
          'Leaving Arsenal',
          'After seven years I left to find regular senior football.',
        ],
        [
          '18 July 2026',
          'FC Penafiel',
          'I joined Penafiel in Liga Portugal 2 for the 2026/27 season and wear number 12. The club pointed to my security between the posts, my ability to build play from the back and my leadership.',
        ],
      ])}${A('#honours', 'Honours and medals', 'o')}</section>`,
  ],

  honours: [
    'Honours — Alexéi Rojas',
    'Colombia youth honours and Arsenal U21 FA Youth Cup runner-up.',
    () =>
      HD(
        'Honours',
        'Medals and team results',
        'These are team results. I was a member of each squad, and the list does not claim individual awards.',
      ) +
      S(
        'International with Colombia',
        `<div class="g2">${[
          ['2025 FIFA U20 World Cup', 'Third place · Chile'],
          ['2025 South American U20 Championship', 'Third place · Venezuela'],
          ['2023 South American U20 Championship', 'Third place · Colombia'],
          ['2022 Bolivarian Games', 'Bronze medal · Valledupar'],
        ]
          .map(([t, p]) => `<div class="cd"><h3>${t}</h3><p class="mu">${p}</p></div>`)
          .join('')}</div>`,
      ) +
      S(
        'Club',
        `<div class="cd"><h3>2022–23 FA Youth Cup</h3><p class="mu">Runner-up · Arsenal U21</p></div>`,
      ),
  ],

  speaking: [
    'Speaking — Alexéi Rojas',
    'Book Alexéi Rojas for keynotes, panels, school and university visits on football, sustainability and resilience.',
    () =>
      HD(
        'Speaking',
        'Book me for your event',
        'I speak about professional football, sustainability in sport and growing up between cultures. I have spoken at the Eden Project and the LSE Festival, and I visit schools as an ambassador.',
      ) +
      `<div class="w"><div class="row">${`<button class="btn g" data-sc="spf">Send an enquiry</button>`}</div></div>` +
      S(
        'What I speak about',
        `<div class="g2">${SP.map(([t, p]) => `<div class="cd"><h3>${t}</h3><p class="mu">${p}</p></div>`).join('')}</div>`,
      ) +
      S(
        'Formats',
        L([
          'Keynotes at corporate, sports and sustainability events',
          'Panels and fireside chats',
          'School assemblies and university sessions',
          'Workshops and interviews',
        ]),
      ) +
      S(
        'Where I have spoken',
        TL([
          [
            'Jan 2024',
            'The Eden Project, Reclaim',
            '“Can Football Save the World?”, a discussion with Elliot Arthur-Worsop, founder of Football For Future.',
          ],
          ['20 Jun 2026', 'LSE Festival', '“Can Football Catalyse Climate Action?”'],
          ['2026', 'Sustainability LIVE, Net Zero Summit', 'I was listed as a speaker.'],
          [
            'Ongoing',
            'Mingalaba',
            'I am the organisation’s first ambassador, visiting schools to talk about my journey and the value of languages.',
          ],
        ]),
      ) +
      `<section class="w sc" id="spf"><h2>Speaking enquiry</h2><p>Tell me about your event. I read every enquiry and reply by email.</p>${SPK}</section>`,
  ],

  mentoring: [
    'Mentoring — Alexéi Rojas',
    'One-to-one mentoring for young footballers, goalkeepers and anyone dealing with setbacks. Request a session.',
    () =>
      HD(
        'Mentoring',
        'One-to-one conversations',
        'I mentor young footballers, goalkeepers and other young people who want a straight conversation with someone who has been through trials, rejection, academy football and a move abroad.',
      ) +
      S(
        'What we can talk about',
        `<div class="g2"><div><h3>Football</h3>${L(['How academies and trials work', 'Building professional habits', 'Goalkeeping from my own playing experience'])}</div><div><h3>Mindset and growth</h3>${L(['Handling rejection and setbacks', 'Staying motivated and setting realistic goals', 'Confidence, communication and leadership'])}</div></div><p class="mu">My mentoring draws on my own experience. It is not therapy, medical advice or accredited coaching. If you are under 18, a parent or guardian needs to make the request.</p>`,
      ) +
      S(
        'How it works',
        L([
          'Request an introductory conversation or a one-to-one session below.',
          'I confirm the time and send a video link by email.',
          'Lengths and availability are confirmed when I reply.',
        ]),
      ) +
      `<section class="w sc"><h2>Request a session</h2>${MEN}</section>`,
  ],

  impact: [
    'Impact and sustainability — Alexéi Rojas',
    'My sustainability advocacy at Arsenal, Charity Boots in Kenya, Football For Future and my UN Football for the Goals profile.',
    () =>
      HD(
        'Impact and sustainability',
        'What I have done beyond the pitch',
        'My mother works in wind energy, and that is where my interest in sustainability began. I wanted to act on it inside football.',
      ) +
      S(
        'At Arsenal’s academy',
        `<p>At around 15 I raised concerns at Hale End about the lack of recycling, the amount of single-use plastic and lights left on. I talked to people at the academy about changes, and more of my teammates began using reusable bottles.</p><p>I believe climate change can eventually stop grassroots teams from playing at all, which is why I speak about it.</p>`,
      ) +
      S(
        'Partners and projects',
        `<div class="g2"><div class="cd"><h3>Charity Boots</h3><p class="mu">I have helped redistribute donated football equipment, including a trip to Kenya where more than 500 pairs of used boots and kits were donated. I support the initiative and did not found it.</p></div><div class="cd"><h3>Football For Future</h3><p class="mu">I have supported the Fields of Change handbook, which helps sport-for-good organisations understand and reduce their environmental impact.</p></div><div class="cd"><h3>Common Goal</h3><p class="mu">I work with the Common Goal movement on social and environmental projects.</p></div><a class="cd" href="https://www.un.org/en/footballforthegoals/alexei-rojas" rel="noopener"><h3>United Nations, Football for the Goals</h3><p class="mu">The UN features me in its Football for the Goals initiative. I am not a UN employee or spokesperson. View the profile →</p></a></div>`,
      ),
  ],

  media: [
    'Media and press — Alexéi Rojas',
    'Interviews and coverage of Alexéi Rojas in The Guardian, Claro Sports, AS Colombia, Noticias Caracol and Bonito.',
    () =>
      HD(
        'Media and press',
        'Interviews and coverage',
        'These are independent articles and interviews about my career and my work on sustainability. For interviews or podcasts, use the contact form and choose Media.',
      ) +
      `<section class="w sc"><div class="g2">${[
        [
          'The Guardian',
          'October 2026',
          'Sustainability, Arsenal, Charity Boots and Penafiel',
          'https://www.theguardian.com/sport/2026/oct/12/alexei-rojas-sustainability-arsenal-environment-hotspot',
        ],
        [
          'Claro Sports',
          'June 2026',
          'Leaving Arsenal after seven years',
          'https://www.clarosports.com/futbol/premier-league/alexei-rojas-tras-siete-anos-en-arsenal-es-hora-de-tomar-nuevos-desafios/',
        ],
        [
          'Bonito',
          'February 2025',
          'Childhood, resilience, goalkeeping and sustainability',
          'https://bonito.football/articles/2025-02-26-arsenals-alexei-rojas-sustainability-and-the-modern-professional-footballer',
        ],
        [
          'AS Colombia',
          'November 2024',
          'Arsenal and my ambitions with Colombia',
          'https://colombia.as.com/futbol/colombianos-por-el-mundo/alexei-rojas-de-las-charlas-con-arteta-al-sueno-con-colombia-n/',
        ],
        [
          'Noticias Caracol',
          'October 2024',
          'First-team exposure at Arsenal',
          'https://www.noticiascaracol.com/golcaracol/colombianos-en-el-exterior/alexei-rojas-quiero-ser-el-mejor-arquero-del-mundo-y-en-arsenal-estoy-con-jugadores-top-ex40',
        ],
        [
          'LSE Festival',
          'June 2026',
          'Can Football Catalyse Climate Action?',
          'https://www.lse.ac.uk/events/lse-festival/2026/can-football-catalyse-climate-action',
        ],
      ]
        .map(
          ([s, d, t, u]) =>
            `<a class="cd" href="${u}" rel="noopener"><p class="ey">${s} · ${d}</p><h3>${t}</h3></a>`,
        )
        .join('')}</div></section>` +
      S(
        'Photo gallery',
        `<p class="mu">Photographs for press and event listings. Please contact me before using them.</p><div class="gl">${['g13', 'hh', 'hm', 'band', 'g11', 'g10', 'hs', 'intro'].map((k) => `<img class="fi r45" src="${IM[k]}" alt="${AL[k]}" loading="lazy" decoding="async">`).join('')}</div>`,
      ),
  ],

  contact: [
    'Contact — Alexéi Rojas',
    'Contact Alexéi Rojas about speaking, mentoring, media, partnerships or football.',
    () =>
      HD(
        'Contact',
        'Get in touch',
        'Choose the subject that fits so your message reaches the right place. For speaking engagements the speaking form is more useful, and for mentoring use the mentoring page.',
      ) + `<section class="w sc">${CON}</section>`,
  ],
};

function go(boot) {
  if (location.hash === '#admin') {
    location.replace('/admin/');
    return;
  }
  const k = location.hash.slice(1),
    p = P[k] || P.home,
    cur = P[k] ? k : 'home';
  if (!(boot === true && cur === 'home' && $('#app').children.length)) {
    $('#app').innerHTML = p[2]();
    document.title = p[0];
    document.querySelector('meta[name=description]').content = p[1];
  }
  document.querySelectorAll('.rojas video').forEach((v) => {
    v.muted = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      v.removeAttribute('autoplay');
      v.pause();
    } else {
      const q = v.play();
      q && q.catch(() => {});
    }
  });
  $('#nv').innerHTML = [
    ['about', 'About'],
    ['career', 'Career'],
    ['speaking', 'Speaking'],
    ['mentoring', 'Mentoring'],
    ['impact', 'Impact'],
    ['media', 'Media'],
  ]
    .map(([h, t]) => `<a href="#${h}"${cur === h ? ' aria-current="page"' : ''}>${t}</a>`)
    .join('');
  if (boot !== true) scrollTo(0, 0);
}
addEventListener('hashchange', () => go(false));
go(true);
/* Scroll split: ALEXÉI slides left and ROJAS (with its video) slides right, 1px per 1px scrolled. */
{
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  let tk = 0,
    last = -1;
  const sp = () => {
    tk = 0;
    const st = document.querySelector('.hero .stage');
    if (!st) return;
    const x = rm.matches ? 0 : Math.round(Math.min(Math.max(0, scrollY), innerWidth));
    if (x !== last || st.style.getPropertyValue('--sx') === '') {
      last = x;
      st.style.setProperty('--sx', x + 'px');
    }
  };
  const q = () => {
    if (!tk) tk = requestAnimationFrame(sp);
  };
  addEventListener('scroll', q, { passive: true });
  addEventListener('resize', q);
  addEventListener('hashchange', () => setTimeout(sp, 0));
  rm.addEventListener?.('change', sp);
  sp();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-sc]');
  if (t) document.getElementById(t.dataset.sc).scrollIntoView();
});
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form.fm');
  if (!f) return;
  e.preventDefault();
  const st = f.querySelector('.st'),
    b = f.querySelector('button');
  let ok = true;
  f.querySelectorAll('.fl').forEach((d) => {
    const i = d.querySelector('input,select,textarea'),
      er = d.querySelector('.er'),
      bad = !i.checkValidity();
    er.textContent = bad
      ? i.type === 'email' && i.value
        ? 'Enter a valid email address.'
        : 'This field is required.'
      : '';
    i.setAttribute('aria-invalid', bad);
    if (bad) ok = false;
  });
  if (!ok) {
    st.textContent = 'Please complete the fields marked in red.';
    f.querySelector('[aria-invalid=true]').focus();
    return;
  }
  const d = Object.fromEntries(new FormData(f));
  if (d.website) return;
  delete d.website;
  b.disabled = true;
  b.textContent = 'Sending…';
  try {
    const submissionId = f.dataset.submissionId || (f.dataset.submissionId = crypto.randomUUID());
    const response = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ submissionId, type: f.dataset.t, fields: d }),
      signal: API_TIMEOUT(25000),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to submit.');
    f.innerHTML =
      '<p class="ok" role="status">Thank you. Your enquiry has been received and I’ll reply by email.</p>';
  } catch (error) {
    b.disabled = false;
    b.textContent = f.dataset.l;
    st.textContent =
      error.name === 'TimeoutError'
        ? 'The connection timed out. Please retry; your request will not be duplicated.'
        : error.message || 'Your message could not be sent. Please try again.';
  }
});
```


---

<a id="42"></a>
# §4.2 — Structural map

Read the file top to bottom in this order:

| Lines (in §4.1) | Name | What it is |
|---|---|---|
| 1–12 | `$`, `API_TIMEOUT`, `E` | tiny helpers: one-element query, 25 s abort signal, HTML escaper |
| 13–37 | `IM` | the image map: 23 short keys → `/assets/media/*` paths |
| 38–39 | `HERO_STAGE` | the four-layer hero markup string (used by home + pre-render) |
| 40–64 | `AL` | alt text for every image key (23 entries) |
| 65–74 | `PI` | page → portrait key, for the `.ph1` page heroes |
| 75–81 | `TP` | timeline title → photo key, for the `tl` third column |
| 82–92 | `A`, `HD`, `S`, `L`, `TL`, `B`, `CARD` | the template helpers every page uses |
| 93–111 | `F` | the form builder: fields in, complete `<form>` out |
| 112–134 | `SPK` | the speaking enquiry form (12 fields) |
| 135–166 | `MEN` | the mentoring request form (7 fields + acknowledgement) |
| 167–191 | `CON` | the contact form (4 fields) |
| 192–202 | `SP` | the eight speaking topics |
| 203–548 | `P` | the page table: nine routes, each `[title, description, render]` |
| 549–585 | `go` | the router |
| 587–610 | scroll split | the hero's scroll-driven translation |
| 612–614 | click | `data-sc` scroll-to-form button |
| 616–end | submit | the form engine: validation, POST, success/error states |

## The template helpers

```js
const A  = (h, t, c = '') => `<a class="btn ${c}" href="${h}">${t}</a>`;
const HD = (e, h, p) => { … }   // page hero: eyebrow, h1, lead + portrait from PI
const S  = (h, b) => `<section class="w sc"><h2>${h}</h2>${b}</section>`;
const L  = (a) => `<ul class="ls">…</ul>`;
const TL = (a, c = '') => `<ol class="tl ${c}">…</ol>`;
const B  = (h, b) => `<div class="band">${S(h, b)}</div>`;
const CARD = (h, t, p) => `<a class="cd" href="${h}">…</a>`;   // defined, currently unused
```

`HD` picks its portrait from `PI` by reading `location.hash`, which is why every
sub-page hero gets a different photograph without a single extra parameter.

`TL` decides whether a timeline row gets a third (photo) column by looking up the
entry title in `TP`; passing the second argument `"sm"` disables photos (used by the
home career band).

`E` (the HTML escaper) is defined but not used on the public site, because all public
content is authored constants. Leave it: it costs nothing and it is used by anyone
extending the site with dynamic content.

## The page table

`P` is an object with one key per route. Each value is a three-element array:

```js
home: [
  'Alexéi Rojas Fedorushchenko — Goalkeeper, speaker and mentor',  // document.title
  'Goalkeeper at FC Penafiel and Colombia youth international…',   // meta description
  () => `…the page HTML…`                                          // render function
]
```

The home page's render function starts with `${HERO_STAGE}` and then the four home
sections. Every other page starts with `HD(...)` and chains sections with `+`.

---

<a id="43"></a>
# §4.3 — The router (`go`)

```js
function go(boot) {
  if (location.hash === '#admin') { location.replace('/admin/'); return; }
  const k = location.hash.slice(1), p = P[k] || P.home, cur = P[k] ? k : 'home';
  if (!(boot === true && cur === 'home' && $('#app').children.length)) {
    $('#app').innerHTML = p[2]();
    document.title = p[0];
    document.querySelector('meta[name=description]').content = p[1];
  }
  // start / pause the hero video, respecting reduced motion
  // rebuild the nav with aria-current on the active route
  if (boot !== true) scrollTo(0, 0);
}
addEventListener('hashchange', () => go(false));
go(true);
```

Behaviour worth knowing before you touch it:

- On first load, if the visitor is on `#home` and the pre-rendered markup is already
  in `#app`, the router **skips** re-rendering. That is why `index.html`'s home
  markup must match the template exactly.
- Unknown hashes fall back to the home page (but `document.title` then stays
  whatever it was — a small existing quirk).
- `#admin` redirects to the private app.
- The nav is rebuilt every time, inside `#nv`, from a literal list of six
  `[hash, label]` pairs. That list is `[['about','About'], …]`; the brand link and the
  "Get in touch" button are static markup in the header.
- Navigation always scrolls to the top (`boot !== true`), while in-page anchors
  (`#spf` etc.) are handled separately by the `data-sc` click handler.

---

<a id="44"></a>
# §4.4 — The form engine and the API contract

The forms are generated by `F(type, fields, buttonLabel)` and submitted by one
delegated `submit` listener. The contract:

1. Every form has `class="fm"`, `data-t="speaking|mentoring|contact"` and
   `data-l="<button label>"`.
2. Fields validate natively (`checkValidity()`), except that the script paints its own
   messages: "This field is required." or "Enter a valid email address." into the
   sibling `.er` element and sets `aria-invalid`.
3. If valid, the script builds a JSON body —
   `{ submissionId, type, fields }` — and POSTs to `/api/enquiries`.
4. `submissionId` is a `crypto.randomUUID()` cached on the form element, so a retry
   after a timeout cannot create a duplicate.
5. The honeypot input `name="website"` is removed from the payload; if it is
   non-empty the script silently pretends success.
6. On success the whole form is replaced by `‹p class="ok" role="status"›Thank you…`.
7. On failure the button is restored and `.st` explains, with a special message for
   a timeout.

The server re-validates everything (`server/app.js`, file 05 §5.2): field names,
maximum lengths, allowed select values, email format, date format and the mentoring
acknowledgement. So **do not rename fields** while restyling forms.

Field inventory (names are the API contract):

| Form | Fields (required unless marked opt.) |
|---|---|
| Speaking | `name`, `org`, `email`, `phone` (opt.), `event`, `date`, `place`, `format` (select: Keynote, Panel, Workshop, School or university visit, Interview or fireside chat), `size`, `topic`, `budget` (opt.), `msg` (opt., textarea) |
| Mentoring | `name`, `email`, `session` (select: Introductory conversation (15–20 min), One-to-one mentoring (30–60 min), Follow-up session), `date`, `time` (select: Morning, Afternoon, Evening), `who` (select: Myself, I am 18 or over / My child (I am their parent or guardian)), `goal` (textarea), `ok` (checkbox acknowledgement) |
| Contact | `name`, `email`, `cat` (select: Speaking, Mentoring, Media or podcast, Partnership, Football, Education, Social impact, General), `msg` (textarea) |

Decorative but load-bearing: `.fm`, `.fl`, `.er`, `.hpot`, `.st`, `.ok` and the
`novalidate` attribute. The success copy is authored in this file; if you reword it,
keep the "reply by email" promise truthful.

---

<a id="45"></a>
# §4.5 — The hero layers and images

`HERO_STAGE` is a plain string, deliberately inline (not built with helpers), because
the exact markup is also pre-rendered in `index.html`:

```html
<div class="stage" aria-hidden="true">
  <img class="name-art" src="/assets/media/hero-alexei.svg" …>
  <div class="rojas">
    <video muted autoplay loop playsinline preload="auto"
           poster="/assets/media/rojas-poster.webp" width="1152" height="392">
      <source src="/assets/media/rojas.webm" type="video/webm">
      <source src="/assets/media/rojas.mp4" type="video/mp4">
    </video>
  </div>
  <img class="hero-cutout" src="/assets/media/hero-cutout.webp" …>
</div>
```

`IM` maps 23 keys to media. The two "unused" keys `hero` and `grass` are declared for
completeness (the grass texture is also a CSS token `--gr`); `IM.hero` is not
referenced by current templates. Use them if your redesign needs a full-bleed
portrait or texture.

`AL` holds a descriptive alt for every key — written in the first person, describing
what is actually in the photograph. If you swap images, update the matching alt text
here **and** in `index.html` where the home page is pre-rendered.

`PI` (page hero portraits) and `TP` (timeline photos) are listed with their images in
file 05 §5.9.

---

<a id="46"></a>
# §4.6 — The scroll split

```js
{
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  let tk = 0, last = -1;
  const sp = () => {
    tk = 0;
    const st = document.querySelector('.hero .stage');
    if (!st) return;
    const x = rm.matches ? 0 : Math.round(Math.min(Math.max(0, scrollY), innerWidth));
    if (x !== last || st.style.getPropertyValue('--sx') === '') {
      last = x;
      st.style.setProperty('--sx', x + 'px');
    }
  };
  const q = () => { if (!tk) tk = requestAnimationFrame(sp); };
  addEventListener('scroll', q, { passive: true });
  addEventListener('resize', q);
  addEventListener('hashchange', () => setTimeout(sp, 0));
  rm.addEventListener?.('change', sp);
  sp();
}
```

One variable, `--sx`, set on `.stage`, clamped to the viewport width, throttled with
`requestAnimationFrame`, and forced to zero when reduced motion is requested. The two
CSS rules in file 03 §3.9 turn it into the opposite translations. If your redesign
does not want the split, change the CSS translations; this block can stay untouched
and harmless.
