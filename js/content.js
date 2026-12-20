/* =====================================================================
   EDIT ME. This is the only file you need to change to update the site.
   The career entries come from the owner's master resume.

   The town builds itself from this data:
   - Every entry in `places` becomes one building, in travel order
     (oldest first, so the road ends at your current role). Add an entry
     and the town grows by a building. Remove one and it shrinks.
   - `kind` picks the look of the building:
       'work'      houses in cycling colours, with varied roofs and floors
       'education' school with a tower or stepped roof
       'project'   flat-roofed workshop with a flag
       'store'     the scroll shop. Its `scrolls` list is shown as old scrolls
                   (title, issuer, when, optional seal / note / tags).
     Optional per-entry overrides: wall, roof (hex colours), style
     ('gable' | 'hip' | 'cone' | 'stepped' | 'flat'), w (width in pixels).
   - `sign` is the plaque on the building. Keep it to 9 characters
     (5 for the gate). Longer signs are cut off and a warning is logged.
   - `gate` is the welcome sign at the start; `oracle` is the end of the
     road and holds your contact details.
   - `townsfolk` gives the villagers their trades and the things they say.
   - Public site: no phone numbers or home addresses in here.
   ===================================================================== */
Town.data = (() => {
/* Every way to reach the owner, shown by both the Oracle and the Sage. A card with `copy` offers copy-to-clipboard
   as well as the link. This is a public site: only list contacts you want public. */
const CONTACT_LINKS = [
  { label: 'EMAIL', text: 'zehash.developer@gmail.com', href: 'mailto:zehash.developer@gmail.com', copy: 'zehash.developer@gmail.com' },
  { label: 'GITHUB', text: 'github.com/zehash-developer', href: 'https://github.com/zehash-developer' },
  { label: 'LINKEDIN', text: 'linkedin.com/in/zehash-r', href: 'https://www.linkedin.com/in/zehash-r/' }
];

return {
  name: 'Muhammad Hashim Raza',
  shortName: 'Hashim Raza',
  tagline: 'Tech lead and senior software engineer. Twelve years of building the web for big brands. Walk the road and see where.',

  gate: {
    sign: 'START',
    title: 'The town gate',
    org: 'Hashim Raza',
    blurb: 'Welcome, traveller. This town is my career: a tech lead and senior software engineer who has spent twelve years building and leading teams on enterprise web platforms, from banks and insurers to universities, with AEM, React, Next.js and now AI-assisted delivery. Each building is a place I studied or worked, oldest first. The scroll shop holds my certifications. The road ends at the Oracle, who knows how to reach me.',
    points: [
      'Walk with WASD or the arrow keys. On a touch screen, drag to steer or tap to walk.',
      'Stand at a door and press E (or tap the button) to go in.',
      'Greet the villagers and pet the creatures you meet. They like it.',
      'Open MAP at any time to jump to a stop.'
    ]
  },

  places: [
    { kind: 'education', sign: 'UNIMELB', title: 'Master of Information Technology', org: 'The University of Melbourne',
      blurb: 'Where the road starts: postgraduate study in information technology, specialising in distributed systems.',
      points: ['Master of Information Technology, in distributed systems.'],
      tags: ['Information technology', 'Distributed systems'] },
    { kind: 'education', sign: 'RMIT', title: 'Master of Computer Science', org: 'RMIT University',
      blurb: 'A second postgraduate degree, this time in computer science.',
      points: ['Master of Computer Science.'],
      tags: ['Computer science'] },

    { kind: 'work', sign: 'PETHOME', title: 'Full-stack developer', org: 'PetHomeStay', when: 'Nov 2014 – Nov 2015',
      blurb: 'The first job: the only developer, building a pet-boarding platform end to end with the founders.',
      points: [
        'Hired as the sole developer to build and maintain the online platform, working directly with the founders.',
        'Built booking flows, search, payments and user dashboards on Ruby on Rails with an AngularJS front end.',
        'Wrote custom Gulp builders and watchers, and hosted and deployed on Heroku.',
        'Owned the whole lifecycle: coding, testing, deployment and production support.'
      ],
      tags: ['Ruby on Rails', 'AngularJS', 'Gulp', 'Heroku'] },
    { kind: 'work', sign: 'MEDIBANK', title: 'Software engineer', org: 'Medibank', when: 'Oct 2015 – May 2016',
      blurb: 'Part of the AEM 5.6 to 6.0 upgrade of a national health insurer\u2019s digital platform.',
      points: [
        'Built new templates, dialogs and customer-facing components during the AEM upgrade.',
        'Made navigation, forms and content modules responsive and fast on desktop and mobile.',
        'Raised accessibility to WCAG AA+ with semantic HTML, ARIA roles and keyboard navigation.',
        'Integrated New Relic to spot performance bottlenecks early.'
      ],
      tags: ['AEM', 'HTL', 'Sling Models', 'WCAG', 'New Relic'] },
    { kind: 'work', sign: 'MEDIAMONK', title: 'Solutions architect and lead engineer', org: 'MediaMonks (formerly BizTech)', when: 'May 2016 – May 2021',
      blurb: 'Five years across banks, insurers, energy and tourism clients, from NAB to NEOM.',
      points: [
        'NAB (first two years): React transactions component and search in Internet Banking, AEM Forms and calculators on nab.com.au, and the AEM 6.0 to 6.2 migration that cut custom components from 120+ to under 40.',
        'ANZ: built and maintained GoLang APIs with the security team, and worked on anz.com.au with React, AEM and Redux.',
        'Adobe work for Cineplex, Cbus, AIA and Origin: Target and Launch, whitelabel AEM Forms, and Adobe Campaign email, push and SMS.',
        'Partnered with sales on RFPs, pitches and demos, and trained developers as a practice lead.'
      ],
      tags: ['AEM', 'React', 'Angular', 'GoLang', 'Adobe Target', 'Adobe Campaign', 'AWS'] },
    { kind: 'work', sign: 'LEXUS', title: 'Front-end developer', org: 'IE Digital, for Lexus Australia', when: 'Jun 2021 – Oct 2021',
      blurb: 'A journey planner for Lexus\u2019s electrification launch.',
      points: [
        'Built the Journey Planner: Google Maps routes with Chargefox data, showing EV charging stations along the way.',
        'Added custom logic that widens the search radius so stations within reach appear on longer trips.',
        'Extended the Lexus UI library and Storybook, with unit and integration tests.'
      ],
      tags: ['React', 'TypeScript', 'Sitecore', 'Google Maps', 'Chargefox'] },
    { kind: 'work', sign: 'BYONYKS', title: 'Lead engineer, React Native and AWS (freelance)', org: 'Byonyks', when: '2021 – 2022',
      blurb: 'A health-tech mobile app for portable dialysis machines.',
      points: [
        'Built an event-driven AWS architecture (Lambda, API Gateway, DynamoDB) for IoT medical devices.',
        'Built React Native screens for real-time monitoring and patient dashboards.',
        'Secured patient and admin sign-in with Auth0, and worked with hardware engineers on device-to-cloud connectivity.'
      ],
      tags: ['React Native', 'AWS Lambda', 'DynamoDB', 'IoT', 'Auth0'] },
    { kind: 'work', sign: 'CAPGEMINI', title: 'Practice lead and front-end solutions lead', org: 'Capgemini', when: 'Oct 2021 – Jul 2022',
      blurb: 'Led the front-end team across several enterprise AEM builds, and built the front-end practice.',
      points: [
        'Led the Aware Super website revamp: WCAG AA+ throughout, and Lighthouse up from 68 to 99.',
        'Managed a team of 5, set standards, ran releases, and took part in hiring and mentoring.',
        'Built custom AEM components with Sling Models, dialogs and Java unit tests, plus Dispatcher IP rules.',
        'Introduced Storybook, and built pre-sales demos and proofs of concept for pitches.'
      ],
      tags: ['AEM', 'HTL', 'React', 'Storybook', 'Team lead', 'WCAG'] },
    { kind: 'work', sign: 'AICD', title: 'Lead engineer and solutions architect', org: 'Australian Institute of Company Directors', when: 'Mar 2023 – Oct 2024',
      blurb: 'A hybrid AEM and Vue.js platform that modernised the member experience.',
      points: [
        'Rebuilt a 9-page checkout with Stripe, caching so buyers could resume later, and cut API calls from 9 to 2 per page.',
        'Added PayPal checkout flows, and a course filter by location, type, name, duration and cost, with tracked marketing links.',
        'Connected MuleSoft APIs, and implemented Adobe Target and Adobe Launch.',
        'Introduced Storybook, coding standards, Husky commit hooks and code reviews, and lifted accessibility to WCAG AA+.'
      ],
      tags: ['AEM', 'Vue.js', 'Stripe', 'MuleSoft', 'Adobe Target', 'Storybook'] },
    { kind: 'work', sign: 'UNISUPER', title: 'Sitecore and Angular developer', org: 'Infosys, for UniSuper', when: 'Nov 2024 – Feb 2025',
      blurb: 'Member-portal forms and fixes for a superannuation fund.',
      points: [
        'Delivered Sitecore forms and customisations for the member portal.',
        'Enhanced Angular front-end features with responsive design and WCAG accessibility.',
        'Triaged production issues with stakeholders and supported releases and handover.'
      ],
      tags: ['Sitecore', 'Angular', 'TypeScript', 'WCAG'] },
    { kind: 'work', sign: 'INFOSYS', title: 'Senior principal', org: 'Infosys Consulting, for Westpac', when: 'Dec 2025 – present',
      blurb: 'Leading the rebuild of Westpac\u2019s digital experience on AEM Edge Delivery Services. The new site went live on 21 August 2026.',
      points: [
        'Lead the front-end team: built it from the ground up, onshore and offshore, and own technical direction, delivery and quality.',
        'Built Westpac\u2019s AI-assisted site search on Google Vertex AI, live sitewide, plus the observability layer with Datadog and New Relic.',
        'Pioneered an AI tooling offering that turns requirements into reviewed, accessible, Storybook-documented EDS blocks in one or two commands.',
        'Built Site Forge, a presales tool that rebuilds a prospect\u2019s website as a live, editable EDS demo in hours.',
        'Built Gridline and Accessline, Chrome tools for checking pages against the Figma grid and auditing accessibility.',
        'Lead technical presales: RFPs, demos, client presentations and contract engagement.'
      ],
      tags: ['AEM', 'Edge Delivery Services', 'Vertex AI', 'AI agents', 'Datadog', 'Presales', 'Leadership'] },

    { kind: 'store', sign: 'SCROLLS', title: 'The Scroll Shop', org: 'Certifications',
      blurb: 'Every certification, kept as an old scroll. Pick one to unroll it.',
      scrolls: [
        { title: 'Adobe Certified Professional: AEM Architect', issuer: 'Adobe', when: '2025', seal: 'Ad',
          tags: ['AEM', 'Architecture'] },
        { title: 'AWS Certified Solutions Architect: Associate', issuer: 'Amazon Web Services', when: 'September 2026', seal: 'AWS',
          tags: ['AWS', 'Architecture'] },
        { title: 'AWS Certified Generative AI Developer: Professional', issuer: 'Amazon Web Services', when: 'October 2026', seal: 'AWS',
          note: 'Backed by hands-on Amazon Bedrock agent work across text, image-recognition and voice.',
          tags: ['AWS', 'Generative AI', 'Amazon Bedrock'] }
      ] }
  ],

  /* Villagers: each one is given a trade in turn, and says a random line when greeted. */
  townsfolk: {
    roles: ['Baker', 'Courier', 'Scribe', 'Lamplighter', 'Gardener', 'Fisher', 'Bard', 'Cartographer', 'Miller', 'Traveller'],
    lines: [
      'Lovely dusk for a walk.',
      'Have you met the Oracle yet?',
      'Every building is a chapter. Start at the schools.',
      'Mind the Blobbits. They bounce.',
      'The scroll shop has the shiniest certificates.',
      'Press E on the little creatures. They like it.',
      'The road is long, but the lamps are lit.',
      'Hashim\u2019s town never sleeps.'
    ]
  },

  /* Bodacious Bulls, the cattle farm: a barn you can walk into, with one bull per contract client. Walk up to a bull
     and it opens that client's story. Client entries carry no dates. Each client's `sign`
     is the plate over its stall (5 characters at most). The barn's plaque and the yard signboard are `sign` and `board` in
     `scenery.farm` below (the board is two short lines, nine characters each at most). `farmer` is required: a name and
     some lines. */
  farm: {
    title: 'Bodacious Bulls',
    org: 'Est. 2018',
    blurb: 'A one-person digital agency, taking contract work since 2018: front-end and full-stack engineering, MarTech and platform delivery for a herd of repeat clients.',
    points: [
      'Taking contract digital agency work since 2018.',
      'Every bull in the barn is one of those clients. Walk in and talk to them.'
    ],
    tags: ['Contract work', 'Front end', 'Full stack', 'MarTech'],
    /* The ranch gate stays shut until the visitor has seen `unlockAfter` stops (a Pokemon-style gate). `locked` may use {need}
       (stops still to visit). `plaque` is the short name over the gate (5 characters at most). */
    unlockAfter: 6,
    gate: {
      plaque: 'BULLS',
      prompt: 'Knock on the ranch gate',
      locked: 'The ranch is closed to strangers. Visit {need} more stops and come back.',
      opened: 'The ranch gate is open. Find Bodacious Bulls on the map, or follow the signpost.',
      mapNote: 'needs {need} more stops',
      welcome: 'Come in, come in. Mind the horns.'
    },
    farmer: {
      name: 'The Farmer',
      lines: [
        'Mind the horns. They are all very friendly clients.',
        'Every bull in that barn keeps the lights on.',
        'Established 2018, and the hay has never been better.'
      ]
    },
    clients: [
      {
        "sign": "PRIME",
        "name": "Prime Motive",
        "title": "Full-stack developer (freelance)",
        "org": "Prime Motive / RMIT Online",
        "blurb": "The orientation platform that served 20,000+ students in a single week.",
        "points": [
          "Led the build of RMIT’s Orientation Platform, a React and Next.js app with an events and schedule planner.",
          "Integrated Prismic CMS, MongoDB and AWS services, with personalised schedules and live event updates.",
          "Set up CI/CD, Storybook and test coverage, and wrote the handover documentation."
        ],
        "tags": [
          "React",
          "Next.js",
          "TypeScript",
          "Prismic",
          "MongoDB",
          "AWS"
        ]
      },
      {
        "sign": "NHP",
        "name": "NHP",
        "title": "Lead front-end engineer (contract)",
        "org": "NHP",
        "blurb": "The rebuild of a B2B ecommerce platform, from Sitecore SXA to a headless Next.js front end.",
        "points": [
          "Led the migration from Sitecore SXA to Next.js with Sitecore JSS, switching users over page by page with feature flags.",
          "Set up TypeScript, Storybook, Chromatic, ESLint and Husky from the start, and built a design system.",
          "Built the multi-step checkout, product listings with filtering, product pages with thousands of attributes, and an API-driven search with autocomplete.",
          "Mentored developers, and added New Relic dashboards for API and Core Web Vitals tracking."
        ],
        "tags": [
          "Next.js",
          "TypeScript",
          "Sitecore JSS",
          "GraphQL",
          "Storybook",
          "Chromatic"
        ]
      },
      {
        "sign": "ADEL",
        "name": "Uni Adelaide",
        "title": "React and MarTech developer (freelance)",
        "org": "University of Adelaide",
        "blurb": "Helped a marketing team test, measure and campaign.",
        "points": [
          "Designed and ran A/B tests in Adobe Target to improve journeys and conversion.",
          "Configured Adobe Launch and data layers feeding Google Analytics and Adobe Analytics.",
          "Built custom analytics dashboards so stakeholders could follow campaign KPIs."
        ],
        "tags": [
          "React",
          "Adobe Target",
          "Adobe Launch",
          "Adobe Analytics",
          "Google Analytics"
        ]
      },
      {
        "sign": "ANGLE",
        "name": "Angle Auto",
        "title": "Lead engineer (contract)",
        "org": "Angle Auto",
        "blurb": "The customer portal for car-loan credit applications.",
        "points": [
          "Led the front-end team on a multi-stage onboarding journey: Auth0, MuleSoft APIs, KYC checks, then document generation returned over a WebSocket channel.",
          "Reworked parts of the design that did not survive real Auth0, pub/sub and payload behaviour.",
          "Delivered the loan and repayments dashboard in Next.js, and advised back-end developers on API contracts."
        ],
        "tags": [
          "Next.js",
          "TypeScript",
          "Azure",
          "Auth0",
          "MuleSoft"
        ]
      },
      {
        "sign": "ADOBE",
        "name": "Adobe",
        "title": "Tech lead and senior software engineer (contract)",
        "org": "Adobe, for AGL",
        "blurb": "Enterprise AEM delivery for AGL, plus contributions to Adobe’s own Edge Delivery practice.",
        "points": [
          "Built a custom AEM Component Builder CLI that scaffolds component files from markdown specs, and showed it at Adobe knowledge-sharing sessions.",
          "Delivered AEM components to AAA accessibility with strong performance.",
          "Built reusable Edge Delivery components (Timeline, Carousel) and set documentation standards.",
          "Reviewed CVs, interviewed contractor candidates, and mentored the team in code reviews."
        ],
        "tags": [
          "AEM",
          "Edge Delivery Services",
          "Java",
          "TypeScript",
          "WCAG AAA",
          "CLI tooling"
        ]
      }
    ]
  },

  /* The lake in the south-east corner has a dock, boats, and a fisher at the end of the dock. His `lines` are what he says
     when greeted (he also makes a fish leap). */
  lake: {
    fisher: {
      name: 'The Fisher',
      lines: [
        'Nothing yet. The big one is out there.',
        'Shh. You will scare the fish.',
        'Caught a boot earlier. It was a good boot.',
        'Best seat in town, this dock.'
      ]
    }
  },

  /* The things to do around town. `prompt` is the button label; a random `line` is spoken when you use it.
     The cafe's `sign` is painted on its plaque (9 characters at most). */
  scenery: {
    fountain: { prompt: 'Toss a coin in the fountain', lines: ['Plink! You make a wish.', 'The coin sinks. Good luck is on its way.', 'The water glitters back at you.'] },
    campfire: { prompt: 'Warm your hands', lines: ['The fire crackles and leaps up.', 'Cosy. Stay a while.', 'Someone left marshmallows. Gone already.'] },
    swing: { prompt: 'Push the swing', lines: ['Wheee!', 'Higher! Higher!', 'The swing creaks happily.'] },
    cafe: { sign: 'CAFE', prompt: 'Order a coffee', lines: ['One flat white, coming up.', 'Extra hot. Enjoy!', 'The barista nods. Fresh beans today.'] },
    market: { prompt: 'Browse the flea market', lines: ['Old records, odd lamps and a very loud parrot.', 'Apples, three for a coin.', 'Nothing here is for sale. Look as long as you like.', 'A teapot with a map painted on it. Curious.'] },
    bonfire: { prompt: 'Warm your hands at the bonfire', lines: ['The bonfire roars. Everyone leans in.', 'Someone is telling a story. You missed the start.', 'Sparks climb into the dusk.'] },
    waypost: { labels: { ranch: 'RANCH', lake: 'LAKE', oracle: 'ORACLE' } },
    farm: { prompt: 'Read the Bodacious Bulls sign', sign: 'BODACIOUS', board: ['BULLS', 'EST. 2018'] },
    scarecrow: { prompt: 'Greet the scarecrow', lines: ['...', 'The scarecrow says nothing. The crows approve.', 'A crow lands on its hat and nods.'] }
  },

  /* Hashim Raza, the sage who waits beside the Oracle. Talk to him and he gives you every link. */
  sage: {
    name: 'Hashim Raza',
    title: 'THE SAGE',
    role: 'Tech lead and senior software engineer',
    lines: [
      'Ah, a traveller who walked the whole road. I am Hashim Raza.',
      'If the road left you curious, write to me. My email, my GitHub and my LinkedIn are all below. Come and see what I am building next.'
    ],
    contacts: CONTACT_LINKS
  },

  oracle: {
    lines: [
      'Ah. You walked the whole road.',
      'Few travellers do. Ask what you came to ask, and I will tell you how to reach Hashim.'
    ],
    contacts: CONTACT_LINKS
  }
};
})();   // Town.data
