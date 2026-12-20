import { Lorebook, Rulebook } from '../types';

export const CURATED_LOREBOOKS: Lorebook[] = [
  {
    id: 'lore-obsidian-realm',
    title: 'The Obsidian Kingdoms',
    description: 'High-fantasy political geography, currency, magic wards, and crossroads taverns.',
    isBuiltIn: true,
    createdAtMs: 1700000001000,
    entries: [
      {
        id: 'e1',
        keyword: 'Ember & Lantern',
        content: 'A neutral crossroads inn where blades must stay peace-bonded at the door and secrets are traded in silver.',
      },
      {
        id: 'e2',
        keyword: 'Ink-Wards',
        content: 'Protective runes woven into archival vellum that chime softly when approached by unauthorized mages.',
      },
      {
        id: 'e3',
        keyword: 'Marble Court',
        content: 'The coastal seat of the southern dukedoms, famed for white-stone war rooms and whispered succession plots.',
      },
    ],
  },
  {
    id: 'lore-sector-nine',
    title: 'Neo-Veridia & Sector 9',
    description: 'Near-future orbital colonies, black-market memory brokers, and corporate skybridges.',
    isBuiltIn: true,
    createdAtMs: 1700000002000,
    entries: [
      {
        id: 'e4',
        keyword: 'Sector 9',
        content: 'Subterranean neon bazaar below the corporate spires where synthetic negotiators and salvage crews trade encrypted drives.',
      },
      {
        id: 'e5',
        keyword: 'Outer Belt',
        content: 'Asteroid salvage lanes past Jupiter orbit patrolled by corporate cruisers and independent heavy tugs.',
      },
    ],
  },
  {
    id: 'lore-midnight-noir',
    title: 'Velvet Noir Metropolis',
    description: '1940s rain-slicked harbor districts, jazz cabarets, and old-money syndicates.',
    isBuiltIn: true,
    createdAtMs: 1700000003000,
    entries: [
      {
        id: 'e6',
        keyword: 'The Violet Room',
        content: 'A velvet-curtained late-night cabaret club where politicians, detectives, and syndicate heirs cross paths.',
      },
      {
        id: 'e7',
        keyword: 'Harbor District',
        content: 'Fog-bound docks lined with brick warehouses, 24-hour diners, and unmarked freighters.',
      },
    ],
  },
];

export const CURATED_RULEBOOKS: Rulebook[] = [
  {
    id: 'rule-cinematic-rp',
    title: 'Cinematic Slow-Burn Pacing',
    description: 'Prioritizes atmospheric sensory detail, subtext, and measured pacing without rushing scenes.',
    isBuiltIn: true,
    createdAtMs: 1700000001000,
    rulesText:
      'Focus on physical micro-expressions, lighting, and atmosphere. Never skip ahead in time abruptly. Let emotional tension and dialogue breathe naturally before resolving conflicts.',
  },
  {
    id: 'rule-crisp-dialogue',
    title: 'Snappy Dialogue & Banter',
    description: 'Keeps narration brief and puts witty, fast-moving spoken exchanges front and center.',
    isBuiltIn: true,
    createdAtMs: 1700000002000,
    rulesText:
      'Keep action beats under one sentence between spoken lines. Favor sharp repartee, quick reactions, and vivid conversational momentum.',
  },
  {
    id: 'rule-strict-continuity',
    title: 'Strict Scene & Wardrobe Continuity',
    description: 'Tracks held objects, weather, injuries, and room positions carefully across turns.',
    isBuiltIn: true,
    createdAtMs: 1700000003000,
    rulesText:
      'Maintain strict continuity for physical props, seating positions, weather, and clothing details mentioned earlier in the conversation. Never teleport characters or forget established facts.',
  },
];
