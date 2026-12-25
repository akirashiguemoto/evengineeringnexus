export const SITE = {
  name: 'EV Engineering Nexus',
  description:
    'Clear explanations of electric vehicles and the technology changing how they are designed, built, and used.',
  substack: 'https://evengineeringnexus.substack.com',
  subscribeUrl: 'https://evengineeringnexus.substack.com/subscribe',
  youtube: 'https://www.youtube.com/@EVEngineeringNexus',
  // Needed to import videos. Starts with "UC".
  youtubeChannelId: 'UCm3NP4wqePclBM1HQocWEkA',
  // From Cloudflare Web Analytics, added at launch. Empty means no statistics script.
  analyticsToken: '570c904995b64686ba2a0fa0fd9b11ac',
  contact: 'evnexus@zohomailcloud.ca',
};

export const TOPICS = [
  { slug: 'batteries', name: 'Batteries', blurb: 'Cells, packs, chemistry and thermal design' },
  { slug: 'charging', name: 'Charging', blurb: 'Connectors, depots, megawatt and grid' },
  { slug: 'motors', name: 'Motors', blurb: 'Machine types, windings and cooling' },
  { slug: 'power-electronics', name: 'Power Electronics', blurb: 'Inverters, SiC, converters and 800 V' },
  { slug: 'gearboxes', name: 'Gearboxes & Drivetrains', blurb: 'Reductions, multi-speed units and e-axles' },
  { slug: 'manufacturing', name: 'Manufacturing & Supply Chain', blurb: 'Plants, materials and scale-up' },
  { slug: 'software', name: 'Software & Electronics', blurb: 'Vehicle compute, controls and architecture' },
  { slug: 'policy', name: 'Policy & Markets', blurb: 'Regulation, trade and demand' },
];
