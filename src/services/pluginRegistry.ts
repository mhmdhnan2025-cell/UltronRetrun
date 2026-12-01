export type PluginCategory =
  | 'all'
  | 'connected'
  | 'productivity'
  | 'media'
  | 'professional'
  | 'developer'
  | 'automation'
  | 'communication';

export interface PluginDefinition {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: PluginCategory;
  developer: string;
  verified: boolean;
  version: string;
  rating: number; // 4.5 - 5.0
  installs: string; // e.g. "250K+"
  iconKey: string;
  tags: string[];
  realLogic: boolean;
  isConnectedByDefault: boolean;
  actionLabel?: string;
}

export const MASTER_PLUGINS_CATALOG: PluginDefinition[] = [
  // 1. Google Workspace
  {
    id: 'gmail_calendar',
    name: 'Gmail & Google Calendar',
    tagline: 'Zero-open inbox intelligence & calendar synchronization',
    description:
      'Inspect unread emails across personal & university accounts without marking them as read. Synthesize executive briefings, manage scheduled email queues with offline recovery, and sync appointments with Google Calendar.',
    category: 'productivity',
    developer: 'Google Workspace Official',
    verified: true,
    version: '3.4.0',
    rating: 4.9,
    installs: '850K+',
    iconKey: 'mail',
    tags: ['Email', 'Calendar', 'Zero-Open AI', 'OAuth 2.0'],
    realLogic: true,
    isConnectedByDefault: true,
    actionLabel: 'Open Suite',
  },
  // 2. Spotify
  {
    id: 'spotify',
    name: 'Spotify Music & Media',
    tagline: 'Stream, search tracks, and control desktop playback',
    description:
      'Search millions of tracks, albums, and playlists. Play 30s audio previews right inside Ultron, launch desktop Spotify URI deep links, adjust volume, and control media seamlessly through voice and chat.',
    category: 'media',
    developer: 'Spotify AB',
    verified: true,
    version: '2.8.1',
    rating: 4.9,
    installs: '1.2M+',
    iconKey: 'music',
    tags: ['Streaming', 'Real Playback', 'Web API', 'Audio Control'],
    realLogic: true,
    isConnectedByDefault: true,
    actionLabel: 'Open Player',
  },
  // 3. LinkedIn
  {
    id: 'linkedin',
    name: 'LinkedIn Professional Suite',
    tagline: 'AI ghostwriting, viral post generator & feed publisher',
    description:
      'Draft thought-leadership posts, hiring announcements, and milestones with customizable tone and viral hooks. Includes 1-click share directly to your LinkedIn feed, draft history, and profile search.',
    category: 'professional',
    developer: 'LinkedIn Corp / ULTRON',
    verified: true,
    version: '2.1.0',
    rating: 4.8,
    installs: '420K+',
    iconKey: 'linkedin',
    tags: ['Social', 'AI Ghostwriter', 'Direct Share', 'Networking'],
    realLogic: true,
    isConnectedByDefault: true,
    actionLabel: 'Launch Drafter',
  },
  // 4. Chrome CDP Agent
  {
    id: 'browser_cdp',
    name: 'Chrome CDP Browser Agent',
    tagline: 'Authoritative Chrome DevTools tab & window orchestration',
    description:
      'Live zero-extension Chrome control bridge. Inspect active tabs, search open windows in sub-milliseconds, close duplicates, extract page text, and perform multi-step web research autonomously.',
    category: 'automation',
    developer: 'Google Chrome / ULTRON CDP',
    verified: true,
    version: '4.0.2',
    rating: 5.0,
    installs: '680K+',
    iconKey: 'globe',
    tags: ['Chrome Tabs', 'CDP Protocol', 'Autonomous Agent', 'Web Scraping'],
    realLogic: true,
    isConnectedByDefault: true,
    actionLabel: 'Tab Manager',
  },
  // 5. Windows Desktop Bridge
  {
    id: 'windows_desktop',
    name: 'Windows Desktop & Shell Hub',
    tagline: 'Native application launcher, screen analysis & process control',
    description:
      'Execute PowerShell commands, launch software (VS Code, Spotify, Notepad, Terminal), control system volume, monitor CPU/RAM telemetry, and inspect desktop screen frames via Gemini Vision.',
    category: 'automation',
    developer: 'Microsoft Windows Bridge',
    verified: true,
    version: '3.1.2',
    rating: 4.9,
    installs: '540K+',
    iconKey: 'sliders',
    tags: ['System Shell', 'Processes', 'Volume', 'Vision'],
    realLogic: true,
    isConnectedByDefault: true,
    actionLabel: 'Windows Deck',
  },
  // 6. WhatsApp Cloud Bot
  {
    id: 'whatsapp',
    name: 'WhatsApp Cloud Webhooks',
    tagline: 'Bi-directional WhatsApp messaging & remote task triggering',
    description:
      'Send and receive tasks on WhatsApp from your smartphone. Ultron executes commands on your computer and reports execution results directly back to your WhatsApp chat in real time.',
    category: 'communication',
    developer: 'Meta Cloud API',
    verified: true,
    version: '2.5.0',
    rating: 4.8,
    installs: '390K+',
    iconKey: 'message',
    tags: ['Meta Cloud', 'Webhooks', 'Remote Assistant'],
    realLogic: true,
    isConnectedByDefault: true,
    actionLabel: 'Webhook Settings',
  },
  // 7. GitHub
  {
    id: 'github',
    name: 'GitHub Repos & Pull Requests',
    tagline: 'Track repository issues, commits, and pull requests',
    description:
      'Search GitHub repositories, analyze pull request diffs, track commit milestones, and automate issue triage directly from your companion conversation.',
    category: 'developer',
    developer: 'GitHub Inc',
    verified: true,
    version: '2.0.4',
    rating: 4.9,
    installs: '920K+',
    iconKey: 'github',
    tags: ['Code', 'Pull Requests', 'Issues', 'Git'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 8. Notion
  {
    id: 'notion',
    name: 'Notion Workspace Sync',
    tagline: 'Quick-capture notes, sync databases & document outlines',
    description:
      'Capture meeting minutes and transcripts into Notion pages, create database records, and query your personal knowledge base on demand.',
    category: 'productivity',
    developer: 'Notion Labs',
    verified: true,
    version: '1.9.0',
    rating: 4.8,
    installs: '780K+',
    iconKey: 'file-text',
    tags: ['Notes', 'Databases', 'Knowledge Base'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 9. Slack
  {
    id: 'slack',
    name: 'Slack Team Channels',
    tagline: 'Team collaboration, status sync & channel announcements',
    description:
      'Broadcast updates to workplace Slack channels, summarize unread threads, update your user presence, and query team discussions.',
    category: 'communication',
    developer: 'Slack Technologies',
    verified: true,
    version: '2.2.1',
    rating: 4.7,
    installs: '650K+',
    iconKey: 'hash',
    tags: ['Team Chat', 'Channels', 'Workspace'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 10. Figma
  {
    id: 'figma',
    name: 'Figma Design Inspector',
    tagline: 'Search design frames, design tokens & UI components',
    description:
      'Inspect Figma design files, pull design token CSS values, retrieve frame preview thumbnails, and share component links effortlessly.',
    category: 'developer',
    developer: 'Figma Design',
    verified: true,
    version: '1.6.3',
    rating: 4.9,
    installs: '510K+',
    iconKey: 'figma',
    tags: ['Design', 'UI/UX', 'Vector Components'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 11. Wolfram Alpha
  {
    id: 'wolfram',
    name: 'Wolfram|Alpha Computational Engine',
    tagline: 'Dynamic computation, mathematical plotting & scientific data',
    description:
      'Access computational intelligence for complex mathematics, physics formulas, chemical formulas, astronomy metrics, and algorithmic analysis.',
    category: 'productivity',
    developer: 'Wolfram Research',
    verified: true,
    version: '3.0.1',
    rating: 4.9,
    installs: '610K+',
    iconKey: 'calculator',
    tags: ['Math', 'Calculus', 'Science', 'Plotting'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 12. Canva
  {
    id: 'canva',
    name: 'Canva Design Studio',
    tagline: 'Create social banners, slide decks & graphic templates',
    description:
      'Generate starter templates for presentations, social media cards, infographics, and marketing collateral with rapid export.',
    category: 'media',
    developer: 'Canva Pty Ltd',
    verified: true,
    version: '1.4.2',
    rating: 4.7,
    installs: '480K+',
    iconKey: 'palette',
    tags: ['Graphics', 'Banners', 'Social Media'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 13. Zoom
  {
    id: 'zoom',
    name: 'Zoom Cloud Meetings',
    tagline: 'Instant video conference launcher & calendar agenda sync',
    description:
      'Launch instant Zoom meetings, copy join invitation links, view scheduled webinars, and sync meeting summaries.',
    category: 'communication',
    developer: 'Zoom Video Communications',
    verified: true,
    version: '2.1.0',
    rating: 4.6,
    installs: '730K+',
    iconKey: 'video',
    tags: ['Video Call', 'Conferences', 'Webinars'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 14. Google Drive
  {
    id: 'gdrive',
    name: 'Google Drive Cloud Storage',
    tagline: 'Search docs, sheets, presentations & cloud file attachments',
    description:
      'Browse and search files stored on Google Drive, share permission links, and read document summaries across your cloud drives.',
    category: 'productivity',
    developer: 'Google Workspace',
    verified: true,
    version: '2.8.0',
    rating: 4.8,
    installs: '890K+',
    iconKey: 'hard-drive',
    tags: ['Cloud Storage', 'Docs', 'Sheets'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 15. OpenWeather
  {
    id: 'weather',
    name: 'OpenWeather Global Telemetry',
    tagline: 'Real-time weather forecasts, radar & meteorological radar',
    description:
      'Check current weather conditions, 7-day precipitation forecasts, wind speeds, and severe weather alerts for any city in the world.',
    category: 'productivity',
    developer: 'OpenWeatherMap',
    verified: true,
    version: '2.0.0',
    rating: 4.7,
    installs: '390K+',
    iconKey: 'cloud-sun',
    tags: ['Weather', 'Forecasts', 'Radar'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 16. X / Twitter
  {
    id: 'x_twitter',
    name: 'X (Twitter) Social Scout',
    tagline: 'Search trending topics, draft tweets & monitor hashtags',
    description:
      'Scout trending hashtags, draft high-engagement tweets and threads, and monitor public discussion sentiment in real time.',
    category: 'professional',
    developer: 'X Corp',
    verified: true,
    version: '1.8.0',
    rating: 4.5,
    installs: '580K+',
    iconKey: 'twitter',
    tags: ['Social', 'Tweets', 'Trends'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 17. Zapier
  {
    id: 'zapier',
    name: 'Zapier Webhook Automation',
    tagline: 'Connect 5,000+ business applications with automated zaps',
    description:
      'Trigger multi-app workflow zaps across CRM, email marketing, payment systems, and accounting platforms with webhook payloads.',
    category: 'automation',
    developer: 'Zapier Inc',
    verified: true,
    version: '2.4.0',
    rating: 4.8,
    installs: '670K+',
    iconKey: 'zap',
    tags: ['Workflows', 'Webhooks', 'Integration'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 18. Jira Software
  {
    id: 'jira',
    name: 'Jira Agile Sprint Tracker',
    tagline: 'Sprint backlog management, bug tracking & ticket updates',
    description:
      'View assigned Jira sprint tickets, transition status flags (To Do, In Progress, Done), log work estimates, and create bug reports.',
    category: 'developer',
    developer: 'Atlassian',
    verified: true,
    version: '2.3.1',
    rating: 4.6,
    installs: '490K+',
    iconKey: 'check-square',
    tags: ['Agile', 'Scrum', 'Bug Tracker'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 19. YouTube Transcripts & Summaries
  {
    id: 'youtube',
    name: 'YouTube Insights & Transcripts',
    tagline: 'Video breakdown, chapter extraction & educational summaries',
    description:
      'Fetch full video transcripts, extract chapter timestamps, synthesize key takeaways, and search educational lectures without watching the entire video.',
    category: 'media',
    developer: 'YouTube / Alphabet',
    verified: true,
    version: '3.1.0',
    rating: 4.9,
    installs: '1.4M+',
    iconKey: 'youtube',
    tags: ['Video', 'Transcripts', 'Lectures', 'Summaries'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 20. Reddit Community Trends
  {
    id: 'reddit',
    name: 'Reddit Discussions & Trends',
    tagline: 'Explore subreddit sentiment, top comments & viral memes',
    description:
      'Search authentic community discussions, uncover tech recommendations, track AMA threads, and analyze public reactions across Reddit communities.',
    category: 'communication',
    developer: 'Reddit Inc',
    verified: true,
    version: '1.7.2',
    rating: 4.7,
    installs: '620K+',
    iconKey: 'reddit',
    tags: ['Community', 'Forums', 'Sentiment', 'Memes'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 21. Wikipedia Knowledge Explorer
  {
    id: 'wikipedia',
    name: 'Wikipedia Global Encyclopedia',
    tagline: 'Deep research, historical chronologies & verified citations',
    description:
      'Instant access to 60+ million verified encyclopedia articles. Explore historical events, scientific discoveries, biographical summaries, and academic references.',
    category: 'productivity',
    developer: 'Wikimedia Foundation',
    verified: true,
    version: '4.2.0',
    rating: 4.9,
    installs: '1.1M+',
    iconKey: 'wikipedia',
    tags: ['Knowledge', 'Encyclopedia', 'History', 'Citations'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 22. Trello Boards & Kanban
  {
    id: 'trello',
    name: 'Trello Visual Kanban',
    tagline: 'Organize cards, project lists & collaborative checklists',
    description:
      'Manage visual Kanban boards, move task cards between stages (Idea, In Progress, Completed), and add team members to task checklists.',
    category: 'productivity',
    developer: 'Atlassian / Trello',
    verified: true,
    version: '2.0.1',
    rating: 4.7,
    installs: '530K+',
    iconKey: 'trello',
    tags: ['Kanban', 'Cards', 'Lists', 'Team'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 23. DALL-E Visual Generator
  {
    id: 'dalle',
    name: 'DALL-E Visual Generation',
    tagline: 'Photorealistic art, UI mockups & stylized visual concepts',
    description:
      'Generate ultra-high definition illustrations, 3D renders, cinematic scenes, and concept art directly through assistant prompts.',
    category: 'media',
    developer: 'OpenAI / Visual Lab',
    verified: true,
    version: '3.0.0',
    rating: 4.8,
    installs: '980K+',
    iconKey: 'sparkles',
    tags: ['AI Art', 'Generative', 'Concept Design'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 24. Linear Product Cycles
  {
    id: 'linear',
    name: 'Linear Issue Tracking',
    tagline: 'Streamlined software sprints, roadmap cycles & issue triage',
    description:
      'Sync software development sprints, assign story points, track cycle progress, and link pull requests to Linear issues.',
    category: 'developer',
    developer: 'Linear Orbit Inc',
    verified: true,
    version: '2.2.0',
    rating: 4.9,
    installs: '410K+',
    iconKey: 'activity',
    tags: ['Sprints', 'Issues', 'Engineering', 'Roadmaps'],
    realLogic: false,
    isConnectedByDefault: false,
  },
  // 25. Google Maps & Navigation
  {
    id: 'gmaps',
    name: 'Google Maps Places & Routes',
    tagline: 'Nearby search, navigation ETA & location recommendations',
    description:
      'Discover top-rated restaurants, calculate driving/transit routes, check live traffic ETA, and explore places with opening hours.',
    category: 'automation',
    developer: 'Google Maps Platform',
    verified: true,
    version: '3.5.0',
    rating: 4.9,
    installs: '1.3M+',
    iconKey: 'compass',
    tags: ['Navigation', 'Places', 'Traffic', 'Routes'],
    realLogic: false,
    isConnectedByDefault: false,
  },
];

const STORAGE_KEY = 'aura_installed_plugins_v1';

export function getInstalledPluginIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  // Default connected/installed list
  return ['gmail_calendar', 'spotify', 'linkedin', 'browser_cdp', 'windows_desktop', 'whatsapp'];
}

export function saveInstalledPluginIds(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {}
}

export function togglePluginInstallation(pluginId: string): boolean {
  const current = getInstalledPluginIds();
  const exists = current.includes(pluginId);
  const updated = exists ? current.filter((id) => id !== pluginId) : [...current, pluginId];
  saveInstalledPluginIds(updated);
  return !exists;
}
