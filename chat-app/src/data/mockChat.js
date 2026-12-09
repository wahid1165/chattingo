/**
 * Discord-style workspace data: Servers (guilds), Channels, DMs, Members, and Messages.
 * Clean copy, realistic studio names, and crisp SVG visual attachments.
 */

function svgDataUrl(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const MEDIA_ASSETS = {
  wireframe: svgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#1c1a18"/>
      <rect x="36" y="36" width="728" height="428" rx="16" fill="#12110f" stroke="#efe9de" stroke-opacity="0.12"/>
      <rect x="64" y="68" width="180" height="364" rx="10" fill="#1c1a18" stroke="#efe9de" stroke-opacity="0.08"/>
      <rect x="84" y="92" width="110" height="14" rx="4" fill="#efe9de" fill-opacity="0.75"/>
      <rect x="84" y="128" width="140" height="28" rx="6" fill="#e87b35" fill-opacity="0.22" stroke="#e87b35" stroke-opacity="0.5"/>
      <rect x="84" y="168" width="124" height="20" rx="5" fill="#262421"/>
      <rect x="84" y="198" width="132" height="20" rx="5" fill="#262421"/>
      <rect x="84" y="228" width="108" height="20" rx="5" fill="#262421"/>
      <rect x="272" y="68" width="464" height="170" rx="12" fill="#262421" stroke="#efe9de" stroke-opacity="0.08"/>
      <path d="M300 198 C355 170, 410 112, 470 132 C530 152, 590 92, 696 108" fill="none" stroke="#e87b35" stroke-width="4" stroke-linecap="round"/>
      <circle cx="470" cy="132" r="6" fill="#e87b35"/>
      <circle cx="696" cy="108" r="6" fill="#4cc38a"/>
      <rect x="272" y="258" width="222" height="174" rx="12" fill="#1c1a18" stroke="#efe9de" stroke-opacity="0.08"/>
      <rect x="296" y="286" width="90" height="12" rx="4" fill="#aaa398" fill-opacity="0.5"/>
      <rect x="296" y="314" width="136" height="28" rx="6" fill="#efe9de" fill-opacity="0.88"/>
      <rect x="296" y="360" width="174" height="44" rx="8" fill="#262421"/>
      <rect x="514" y="258" width="222" height="174" rx="12" fill="#1c1a18" stroke="#efe9de" stroke-opacity="0.08"/>
      <rect x="538" y="286" width="110" height="12" rx="4" fill="#aaa398" fill-opacity="0.5"/>
      <rect x="538" y="320" width="174" height="18" rx="6" fill="#4cc38a" fill-opacity="0.28"/>
      <rect x="538" y="350" width="140" height="18" rx="6" fill="#262421"/>
      <rect x="538" y="380" width="158" height="18" rx="6" fill="#262421"/>
    </svg>
  `),
  studioDesk: svgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#161513"/>
      <rect x="0" y="360" width="800" height="140" fill="#262421"/>
      <rect x="170" y="106" width="460" height="262" rx="14" fill="#12110f" stroke="#efe9de" stroke-opacity="0.16" stroke-width="3"/>
      <rect x="190" y="126" width="420" height="222" rx="8" fill="#1c1a18"/>
      <rect x="218" y="156" width="160" height="14" rx="4" fill="#e87b35"/>
      <rect x="218" y="186" width="340" height="12" rx="4" fill="#efe9de" fill-opacity="0.65"/>
      <rect x="218" y="210" width="290" height="12" rx="4" fill="#aaa398" fill-opacity="0.45"/>
      <rect x="218" y="246" width="168" height="72" rx="8" fill="#262421" stroke="#efe9de" stroke-opacity="0.08"/>
      <rect x="404" y="246" width="176" height="72" rx="8" fill="#262421" stroke="#efe9de" stroke-opacity="0.08"/>
      <rect x="355" y="368" width="90" height="28" fill="#1c1a18"/>
      <rect x="315" y="394" width="170" height="10" rx="5" fill="#3a352f"/>
      <circle cx="116" cy="378" r="22" fill="#e87b35" fill-opacity="0.85"/>
    </svg>
  `),
  tokensGrid: svgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#191714"/>
      <rect x="52" y="52" width="696" height="396" rx="16" fill="#12110f" stroke="#efe9de" stroke-opacity="0.1"/>
      <rect x="88" y="92" width="136" height="146" rx="12" fill="#1c1a18"/>
      <rect x="104" y="108" width="104" height="72" rx="8" fill="#e87b35"/>
      <rect x="104" y="194" width="64" height="10" rx="3" fill="#efe9de" fill-opacity="0.8"/>
      <rect x="248" y="92" width="136" height="146" rx="12" fill="#1c1a18"/>
      <rect x="264" y="108" width="104" height="72" rx="8" fill="#4cc38a"/>
      <rect x="264" y="194" width="64" height="10" rx="3" fill="#efe9de" fill-opacity="0.8"/>
      <rect x="408" y="92" width="136" height="146" rx="12" fill="#1c1a18"/>
      <rect x="424" y="108" width="104" height="72" rx="8" fill="#efe9de"/>
      <rect x="424" y="194" width="64" height="10" rx="3" fill="#efe9de" fill-opacity="0.8"/>
      <rect x="568" y="92" width="144" height="146" rx="12" fill="#1c1a18"/>
      <rect x="584" y="108" width="112" height="72" rx="8" fill="#2e2b27" stroke="#efe9de" stroke-opacity="0.14"/>
      <rect x="88" y="264" width="624" height="144" rx="12" fill="#1c1a18"/>
      <rect x="116" y="294" width="240" height="14" rx="4" fill="#efe9de" fill-opacity="0.85"/>
      <rect x="116" y="324" width="540" height="10" rx="4" fill="#aaa398" fill-opacity="0.45"/>
      <rect x="116" y="370" width="180" height="10" rx="4" fill="#e87b35" fill-opacity="0.7"/>
    </svg>
  `),
};

export const TEAM_MEMBERS = {
  me: {
    id: 'me',
    name: 'Wahid Khan',
    initials: 'WK',
    role: 'Product Engineer',
    status: 'online',
    activity: 'Building Relay',
    tone: '#e87b35',
  },
  nora: {
    id: 'nora',
    name: 'Nora Lindqvist',
    initials: 'NL',
    role: 'Design Lead',
    status: 'online',
    activity: 'Reviewing tokens',
    tone: '#4cc38a',
  },
  tarik: {
    id: 'tarik',
    name: 'Tarik Mansour',
    initials: 'TM',
    role: 'Motion & Systems',
    status: 'online',
    activity: 'Spring curves',
    tone: '#d4a359',
  },
  maya: {
    id: 'maya',
    name: 'Maya Sato',
    initials: 'MS',
    role: 'Staff Frontend',
    status: 'away',
    activity: 'In design review',
    tone: '#7fa8c9',
  },
  devon: {
    id: 'devon',
    name: 'Devon Brooks',
    initials: 'DB',
    role: 'Infra & Realtime',
    status: 'offline',
    activity: 'Back at 14:00',
    tone: '#a68bc4',
  },
};

export const SERVER_COLORS = [
  { id: 'ember', hex: '#e87b35', label: 'Ember' },
  { id: 'moss', hex: '#4cc38a', label: 'Sage' },
  { id: 'slate', hex: '#7fa8c9', label: 'Slate' },
  { id: 'ochre', hex: '#d4a359', label: 'Ochre' },
];

export const INITIAL_SERVERS = [
  {
    id: 'srv-studio',
    name: 'Relay Studio',
    initials: 'RS',
    color: '#e87b35',
    members: ['me', 'nora', 'tarik', 'maya', 'devon'],
  },
  {
    id: 'srv-design',
    name: 'Design Systems',
    initials: 'DS',
    color: '#4cc38a',
    members: ['me', 'nora', 'maya'],
  },
  {
    id: 'srv-weekend',
    name: 'Weekend Lab',
    initials: 'WL',
    color: '#7fa8c9',
    members: ['me', 'tarik', 'devon'],
  },
];

export const INITIAL_CHANNELS = [
  // Relay Studio
  {
    id: 'design-crit',
    serverId: 'srv-studio',
    name: 'design-crit',
    kind: 'text',
    pinned: true,
    unread: 3,
    description: 'Interface reviews, interaction timing, and motion checks.',
    slowLoad: false,
    lastActivity: 1733730200,
  },
  {
    id: 'general',
    serverId: 'srv-studio',
    name: 'general',
    kind: 'text',
    pinned: false,
    unread: 0,
    description: 'Team updates, daily check-ins, and quick questions.',
    slowLoad: false,
    lastActivity: 1733729900,
  },
  {
    id: 'motion-lab',
    serverId: 'srv-studio',
    name: 'motion-lab',
    kind: 'text',
    pinned: false,
    unread: 1,
    description: 'Spring curves, gesture physics, and shared element transitions.',
    slowLoad: true,
    lastActivity: 1733727200,
  },
  {
    id: 'voice-lounge',
    serverId: 'srv-studio',
    name: 'Studio Lounge',
    kind: 'voice',
    pinned: false,
    unread: 0,
    description: 'Drop-in voice room for pairing and critiques.',
    slowLoad: false,
    lastActivity: 1733725000,
    activeSpeakers: ['nora', 'tarik'],
  },

  // Design Systems
  {
    id: 'tokens',
    serverId: 'srv-design',
    name: 'tokens',
    kind: 'text',
    pinned: true,
    unread: 2,
    description: 'Neutral ramps, 4px grid spacing, and type scales.',
    slowLoad: false,
    lastActivity: 1733729600,
  },
  {
    id: 'components',
    serverId: 'srv-design',
    name: 'components',
    kind: 'text',
    pinned: false,
    unread: 0,
    description: 'Buttons, modals, menus, and accessibility reviews.',
    slowLoad: false,
    lastActivity: 1733724000,
  },
  {
    id: 'voice-crit',
    serverId: 'srv-design',
    name: 'Design Sync',
    kind: 'voice',
    pinned: false,
    unread: 0,
    description: 'Weekly component walkthrough voice channel.',
    slowLoad: false,
    lastActivity: 1733721000,
    activeSpeakers: [],
  },

  // Weekend Lab
  {
    id: 'prototypes',
    serverId: 'srv-weekend',
    name: 'prototypes',
    kind: 'text',
    pinned: false,
    unread: 1,
    description: 'Small experiments and interaction sketches.',
    slowLoad: false,
    lastActivity: 1733726400,
  },

  // Direct Messages (Home view)
  {
    id: 'dm-nora',
    serverId: 'home',
    name: 'Nora Lindqvist',
    kind: 'dm',
    memberId: 'nora',
    pinned: false,
    unread: 2,
    description: 'Direct message with Nora Lindqvist',
    slowLoad: false,
    lastActivity: 1733729400,
  },
  {
    id: 'dm-tarik',
    serverId: 'home',
    name: 'Tarik Mansour',
    kind: 'dm',
    memberId: 'tarik',
    pinned: false,
    unread: 0,
    description: 'Direct message with Tarik Mansour',
    slowLoad: false,
    lastActivity: 1733722000,
  },
  {
    id: 'dm-maya',
    serverId: 'home',
    name: 'Maya Sato',
    kind: 'dm',
    memberId: 'maya',
    pinned: false,
    unread: 0,
    description: 'Direct message with Maya Sato',
    slowLoad: false,
    lastActivity: 1733719000,
  },
];

export const INITIAL_MESSAGES = {
  'design-crit': [
    {
      id: 'm-101',
      senderId: 'nora',
      dateGroup: 'Yesterday',
      time: '16:40',
      text: 'Uploaded the updated composer frame and spacing tokens. Kept the chrome warm graphite with a single ember accent.',
      attachment: {
        id: 'att-1',
        title: 'Composer layout v4.svg',
        caption: '4px spacing grid across sidebar, stream, and composer',
        src: MEDIA_ASSETS.wireframe,
        kind: 'image',
      },
      reactions: [
        { key: 'heart', label: 'Heart', count: 4, active: false },
        { key: 'thumbs', label: 'Approve', count: 2, active: true },
      ],
      pinned: true,
    },
    {
      id: 'm-102',
      senderId: 'tarik',
      dateGroup: 'Yesterday',
      time: '17:04',
      text: 'Adjusted exit timings to 120ms ease-in so menus close twice as fast as they open.',
      reactions: [{ key: 'flame', label: 'Ship', count: 3, active: false }],
      pinned: false,
    },
    {
      id: 'm-103',
      senderId: 'maya',
      dateGroup: 'Today',
      time: '09:12',
      text: 'Tested the shared element zoom on desktop and touch. The card radius interpolates cleanly without stretching.',
      attachment: {
        id: 'att-2',
        title: 'Token palette board.svg',
        caption: 'Neutral ramp comparison and contrast verification',
        src: MEDIA_ASSETS.tokensGrid,
        kind: 'image',
      },
      reactions: [{ key: 'thumbs', label: 'Approve', count: 5, active: false }],
      pinned: false,
    },
    {
      id: 'm-104',
      senderId: 'nora',
      dateGroup: 'Today',
      time: '09:38',
      text: 'Swipe any message right to reply, or hover Options in the top bar for advanced thread tools.',
      reactions: [{ key: 'heart', label: 'Heart', count: 2, active: false }],
      pinned: false,
    },
  ],
  general: [
    {
      id: 'm-201',
      senderId: 'devon',
      dateGroup: 'Today',
      time: '08:50',
      text: 'Realtime presence and server switching are live. Try creating a new server from the + button on the left rail.',
      reactions: [{ key: 'thumbs', label: 'Approve', count: 3, active: true }],
      pinned: true,
    },
  ],
  'motion-lab': [
    {
      id: 'm-301',
      senderId: 'tarik',
      dateGroup: 'Today',
      time: '09:05',
      text: 'Pinned channel drag handles track the pointer 1:1 with zero lerp while held, then ease into the slot on release.',
      attachment: {
        id: 'att-4',
        title: 'Studio workstation.svg',
        caption: 'Desk reference for warm neutral contrast',
        src: MEDIA_ASSETS.studioDesk,
        kind: 'image',
      },
      reactions: [{ key: 'heart', label: 'Heart', count: 6, active: true }],
      pinned: true,
    },
  ],
  tokens: [
    {
      id: 'm-401',
      senderId: 'nora',
      dateGroup: 'Today',
      time: '09:18',
      text: 'Published the warm graphite and light paper token scales.',
      attachment: {
        id: 'att-5',
        title: 'Token palette board.svg',
        caption: 'Contrast verified >= 4.5:1',
        src: MEDIA_ASSETS.tokensGrid,
        kind: 'image',
      },
      reactions: [{ key: 'thumbs', label: 'Approve', count: 4, active: false }],
      pinned: true,
    },
  ],
  components: [
    {
      id: 'm-451',
      senderId: 'maya',
      dateGroup: 'Today',
      time: '09:30',
      text: 'Hover menus now use menu-aim safe polygons so diagonal mouse paths stay steady.',
      reactions: [],
      pinned: false,
    },
  ],
  prototypes: [
    {
      id: 'm-481',
      senderId: 'tarik',
      dateGroup: 'Today',
      time: '09:42',
      text: 'Dropped the latest server switcher squircle spring prototype here.',
      reactions: [{ key: 'flame', label: 'Ship', count: 2, active: false }],
      pinned: false,
    },
  ],
  'dm-nora': [
    {
      id: 'm-501',
      senderId: 'nora',
      dateGroup: 'Today',
      time: '09:26',
      text: 'Do you want to test the new server creation flow before noon?',
      reactions: [],
      pinned: false,
    },
  ],
  'dm-tarik': [
    {
      id: 'm-601',
      senderId: 'tarik',
      dateGroup: 'Yesterday',
      time: '18:10',
      text: 'Added rubber banding past the edge using the 0.55 resistance curve.',
      reactions: [{ key: 'flame', label: 'Ship', count: 2, active: false }],
      pinned: false,
    },
  ],
  'dm-maya': [
    {
      id: 'm-701',
      senderId: 'maya',
      dateGroup: 'Today',
      time: '09:02',
      text: 'Checked mobile sheet fling thresholds — feels snappy on trackpad and touch.',
      reactions: [],
      pinned: false,
    },
  ],
};

export const SIMULATED_REPLIES = [
  'Got that on my screen now. Looks clean.',
  'Tested the spring feel — lands right on the mark.',
  'Logged that in the server notes.',
  'Checked contrast against the warm surface and it passes 4.5:1.',
  'Pinned that reference so the rest of the server sees it.',
];
