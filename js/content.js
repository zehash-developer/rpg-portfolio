/* =====================================================================
   EDIT ME. This is the only file you need to change to update the site.

   The town builds itself from this data:
   - Every entry in `places` becomes one building, in travel order
     (oldest first, so the road ends at your current role). Add an entry
     and the town grows by a building (and a new row of houses every 3
     entries). Remove one and it shrinks.
   - `kind` picks the look of the building:
       'work'      houses in cycling colours (gable and cone roofs)
       'education' purple school with a cone roof
       'project'   flat-roofed workshop with a flag
     Optional per-entry overrides: wall, roof (hex colours), style
     ('gable' | 'cone' | 'flat').
   - `sign` is the plaque on the building. Keep it to 9 characters
     (5 for the gate). Longer signs are cut off and a warning is logged.
   - `gate` is the welcome sign at the start; `oracle` is the end of the
     road and holds your contact details.
   ===================================================================== */
Town.data = {
  name: 'Muhammad Hashim Raza',
  shortName: 'Hashim Raza',
  tagline: 'Full-stack developer. Ten years of building the web for big brands. Walk the road and see where.',

  gate: {
    sign: 'START',
    title: 'The town gate',
    org: 'Hashim Raza',
    blurb: 'Welcome, traveller. This town is my career: a JavaScript full-stack developer with over ten years of product, business and consultancy experience, leading teams on digital transformation projects. Each building is a place I studied or worked, oldest first. The road ends at the Oracle, who knows how to reach me.',
    points: [
      'Walk with WASD or the arrow keys. On a touch screen, drag to steer or tap to walk.',
      'Stand at a door and press E (or tap the button) to go in.',
      'Pet the creatures you meet. They like it.',
      'Open MAP at any time to jump to a stop.'
    ]
  },

  places: [
    { kind: 'education', sign: 'UNIMELB', title: 'Master of Information Technology', org: 'University of Melbourne', when: '2015',
      blurb: 'Where the road starts: a postgraduate degree that turned a developer into a consultant.',
      points: ['Master of Information Technology, completed 2015.'],
      tags: ['Information technology'] },
    { kind: 'work', sign: 'MEDIAMONK', title: 'Full-stack consultant', org: 'MediaMonks', when: '2015 – 2021',
      blurb: 'Six years estimating and delivering digital transformation projects for global corporate clients.',
      points: [
        'Wrote RFPs and gave new-client presentations to win business.',
        'Analysed and estimated client implementation projects, then led the teams that delivered them end to end.',
        'Built components and templates in React, Vue, Angular, JavaScript and AEM.',
        'Integrated Adobe and Google analytics, and built A/B testing capacity for client marketing teams.'
      ],
      tags: ['React', 'Vue', 'Angular', 'AEM', 'Analytics', 'A/B testing'] },
    { kind: 'work', sign: 'CAPGEMINI', title: 'Lead full-stack consultant', org: 'Capgemini', when: '2021 – 2022',
      blurb: 'Estimation and delivery of digital transformation projects for Capgemini corporate clients.',
      points: [
        'Built RFPs and presented to new clients to win business.',
        'Gave analysis and estimates on implementation projects, and led teams delivering them end to end.',
        'Built components and templates with React, JavaScript and AEM.'
      ],
      tags: ['React', 'JavaScript', 'AEM', 'Team lead'] },
    { kind: 'work', sign: 'RMIT', title: 'Senior React developer', org: 'RMIT University', when: '2021 – 2022 (6 months)',
      blurb: 'A live orientation-day planner for a whole university intake.',
      points: [
        'Built the 2021 course orientation day planner with 600 events and over 20,000 live, concurrent viewers.',
        'Added Google Calendar integration so students could save their schedule.'
      ],
      tags: ['React', 'GraphQL', 'MongoDB'] },
    { kind: 'work', sign: 'LEXUS', title: 'Senior full-stack developer', org: 'Lexus', when: '2021 – 2022 (6 months)',
      blurb: 'A charging integration for Lexus\u2019s electric car journey planner, built from the ground up.',
      points: [
        'Built the charging-point integration for the electric vehicle journey planner from scratch.',
        'Combined Next.js, GraphQL, Sitecore and Google Maps.'
      ],
      tags: ['Next.js', 'GraphQL', 'Sitecore', 'Google Maps'] },
    { kind: 'work', sign: 'CBUS', title: 'Senior front-end AEM developer', org: 'Cbus Super', when: '2022 (6 months, contract)',
      blurb: 'Contract developer for a new consolidated super form.',
      points: ['Developed a new consolidated super form with integrations to third-party services.'],
      tags: ['AEM', 'Front end', 'Integrations'] },
    { kind: 'work', sign: 'ADELAIDE', title: 'Analytics developer', org: 'University of Adelaide', when: '2022 – 2023 (part-time, contract)',
      blurb: 'Contractor helping the marketing team test, measure and campaign.',
      points: [
        'Built A/B tests in Adobe Target from marketing specifications and market segments.',
        'Configured Adobe Tag Manager and the site data layer to track variables in Adobe Analytics and Google Analytics.',
        'Created new analytics views in both tools and helped develop new campaigns.'
      ],
      tags: ['Adobe Target', 'Adobe Analytics', 'Google Analytics', 'Tag Manager'] },
    { kind: 'work', sign: 'NHP', title: 'Lead full-stack developer', org: 'NHP', when: '2022 – 2024',
      blurb: 'Consultant hired to design and build the new NHP website.',
      points: [
        'Set up Storybook with Chromatic and a style-guide library with UI reviews.',
        'Built components in Next.js with a JSS integration into the Sitecore CMS.',
        'Integrated back-end APIs and services using Axios and GraphQL.',
        'Took part in monthly releases, code reviews and requirements estimation.'
      ],
      tags: ['Next.js', 'Sitecore JSS', 'GraphQL', 'Storybook'] },
    { kind: 'work', sign: 'AICD', title: 'Senior AEM front-end developer', org: 'AICD', when: '2023 \u2013 present',
      blurb: 'Design and development of the AICD website and its connected systems. This is the end of the road, so far.',
      points: [
        'Built a new course search and list experience that increased AICD revenue by 85% over the previous version.',
        'Decoupled and updated the whole purchase flow, cutting 11 API calls per page down to 2.',
        'Designed and developed new components and integrations across the site.',
        'Took part in monthly releases, code reviews and requirements estimation.'
      ],
      tags: ['AEM', 'JavaScript', 'APIs', 'Performance'] }
  ],

  oracle: {
    lines: [
      'Ah. You walked the whole road.',
      'Few travellers do. Ask what you came to ask, and I will tell you how to reach Hashim.'
    ],
    contacts: [
      { label: 'EMAIL', text: 'zehash.developer@gmail.com', href: 'mailto:zehash.developer@gmail.com', copy: 'zehash.developer@gmail.com' },
      { label: 'GITHUB', text: 'github.com/zehash-developer', href: 'https://github.com/zehash-developer' }
    ]
  }
};
