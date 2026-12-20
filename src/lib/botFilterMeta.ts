import { CharacterBot } from '../types';

export type FeatureFilterId = 'lorebook' | 'rulebook' | 'voice' | 'custom-voice';
export type DefinitionSizeId = 'short' | 'medium' | 'large';
export type LanguageId = 'English' | 'Japanese' | 'Spanish' | 'Multilingual';
export type GroupSizeId = 'solo' | 'duo-trio' | 'party';

export const POV_AND_ORIENTATION_TAGS = [
  'MalePOV',
  'FemalePOV',
  'AnyPOV',
  'GenderNeutralPOV',
  'NonBinaryPOV',
  'MLM',
  'WLW',
  'MLW',
  'LGBTQ+',
  'Male',
  'Female',
  'Trans',
  'Non-Binary',
] as const;

export const GENRES_SETTINGS_TAGS = [
  'Action',
  'Adventure',
  'Anime',
  'Comedy',
  'Cyberpunk',
  'Drama',
  'Fantasy',
  'Fictional Media',
  'Game',
  'Gothic',
  'Historical',
  'Horror',
  'Magic',
  'Mystery',
  'Post-Apocalyptic',
  'Real',
  'RPG',
  'Scenario',
  'Sci-Fi',
  'Slice of Life',
  'Supernatural',
  'AdultFantasy',
  'DarkFantasy',
  'UrbanFantasy',
  'SciFiRomance',
  'Steampunk',
  'DarkRomance',
  'GothicRomance',
  'MafiaRomance',
  'RoyalRomance',
  'VillainRomance',
  'Mythology',
  'Roleplay',
  'RP',
  'Fiction',
  'Storytelling',
  'AfterDark',
  'Midnight',
  'Shadows',
  'Velvet',
  'Tension',
  'Suspense',
] as const;

export const ARCHETYPES_TRAITS_TAGS = [
  'AI Assistant',
  'Alien',
  'Angel',
  'AntiHero',
  'Bully',
  'Celebrity',
  'Cosplay',
  'Crossdressing',
  'Demon',
  'Elf',
  'Fae',
  'Furry',
  'Incubus',
  'Monster',
  'Multiple Characters',
  'Muscle',
  'OC',
  'Original Character',
  'Royalty',
  'Succubus',
  'Superhero',
  'Vampire',
  'Villain',
  'Werewolf',
  'Yandere',
  'Tsundere',
  'Kuudere',
  'AlternativeModel',
  'AIArt',
  'AIGenerated',
  'DigitalArt',
  'ConceptArt',
  'CharacterPortrait',
  'CharacterDesign',
  'Illustration',
  'AnimeArt',
  'SemiRealism',
  'Photorealistic',
  'FantasyArt',
  'PortraitArt',
  'RomanticArt',
  'ArtStation',
  'DeviantArt',
  'Civitai',
  'Midjourney',
  'StableDiffusion',
  'NijiJourney',
  'HighFashion',
  'Editorial',
  'NeonLights',
  'MoodyLighting',
  'Chiaroscuro',
  'Silhouette',
  'FigureStudy',
] as const;

export const RELATIONSHIP_DYNAMICS_TAGS = [
  'Dominant',
  'Enemies to Lovers',
  'Friend',
  'Gentle Dom',
  'Married',
  'Mature',
  'MILF',
  'Omegaverse',
  'Partner',
  'Romantic',
  'Roommate',
  'Size Difference',
  'Slow Burn',
  'Submissive',
  'Wholesome',
  'Romance',
  'LoveStory',
  'Intimate',
  'CoupleGoals',
  'Passion',
  'Heartfelt',
  'Affection',
  'DateNight',
  'Soulmates',
  'Chemistry',
  'FirstKiss',
  'Embrace',
  'Tenderness',
  'SweetRomance',
  'ForbiddenLove',
  'SecretAdmirer',
  'MidnightRomance',
  'Starcrossed',
  'Obsession',
  'Temptation',
  'Desire',
  'Seductive',
  'Allure',
  'Enigma',
  'DangerouslyInLove',
] as const;

export const ADULT_KINK_TAGS = [
  'NSFW',
  '18+',
  '18PlusArt',
  'MatureTheme',
  'Smut',
  'Erotica',
  'ArtisticNude',
  'SensualArt',
  'Glamour',
  'Boudoir',
  'Lingerie',
  'LingerieFashion',
  'Pinup',
  'VintagePinup',
  'LatexFashion',
  'LeatherStyle',
  'Corset',
  'GothicFashion',
  'Lactation',
  'Huge Breast',
  'Big Ass',
  'Gaping',
  'Slut',
  'Whore',
  'Slave',
  'BDSM',
  'Bondage',
  'Shibari',
  'Femdom',
  'Maledom',
  'Dominatrix',
  'Daddy Dom',
  'Mommy Dom',
  'Brat & Brat Tamer',
  'Praise Kink',
  'Degradation',
  'Pet Play',
  'Collar & Leash',
  'Edging',
  'Orgasm Denial',
  'Overstimulation',
  'Sensory Play',
  'Blindfold',
  'Rough',
  'Choking',
  'Spanking',
  'Biting & Marking',
  'Exhibitionism',
  'Voyeurism',
  'Public Play',
  'Risky',
  'Free Use',
  'Breeding',
  'Heat & Rut',
  'Switch',
  'Master / Servant',
  'Aftercare',
  'Threesome',
  'Harem',
  'Reverse Harem',
  'One Night Stand',
  'Friends with Benefits',
  'Affair',
  'Taboo Romance',
  'Dirty Talk',
  'Oral Focus',
  'Sexting',
] as const;

export const ADULT_KINK_TAG_SET = new Set<string>(ADULT_KINK_TAGS);

export const QUICK_KINK_HASHTAGS: readonly string[] = [
  '18+',
  'Smut',
  'Lactation',
  'Huge Breast',
  'Big Ass',
  'Gaping',
  'Slut',
  'Whore',
  'Slave',
  'BDSM',
  'Femdom',
  'Maledom',
  'Praise Kink',
  'Bondage',
  'Brat & Brat Tamer',
  'Pet Play',
  'Collar & Leash',
  'Dirty Talk',
  'Rough',
  'Edging',
  'Overstimulation',
  'Public Play',
  'Exhibitionism',
  'Breeding',
  'Boudoir',
  'LingerieFashion',
  'LatexFashion',
  'ArtisticNude',
  'Aftercare',
  'Friends with Benefits',
  'One Night Stand',
  'Taboo Romance',
];

export interface TagCategoryGroup {
  id: 'pov' | 'genres' | 'archetypes' | 'dynamics' | 'kink';
  label: string;
  tags: readonly string[];
}

export const OFFICIAL_TAG_GROUPS: TagCategoryGroup[] = [
  {
    id: 'pov',
    label: 'POV & Orientation',
    tags: POV_AND_ORIENTATION_TAGS,
  },
  {
    id: 'genres',
    label: 'Genres & Dark Romance',
    tags: GENRES_SETTINGS_TAGS,
  },
  {
    id: 'archetypes',
    label: 'Archetypes & Art Styles',
    tags: ARCHETYPES_TRAITS_TAGS,
  },
  {
    id: 'dynamics',
    label: 'Romance & Dynamics',
    tags: RELATIONSHIP_DYNAMICS_TAGS,
  },
  {
    id: 'kink',
    label: '18+ Adult, Fashion & Kinky',
    tags: ADULT_KINK_TAGS,
  },
];

export const ALL_OFFICIAL_DISCOVERY_TAGS: string[] = Array.from(
  new Set([
    'NSFW',
    '18+',
    ...ADULT_KINK_TAGS,
    ...POV_AND_ORIENTATION_TAGS,
    ...GENRES_SETTINGS_TAGS,
    ...ARCHETYPES_TRAITS_TAGS,
    ...RELATIONSHIP_DYNAMICS_TAGS,
  ])
);

const OFFICIAL_CANONICAL_LOOKUP = new Map<string, string>(
  ALL_OFFICIAL_DISCOVERY_TAGS.map((t) => [t.toLowerCase().replace(/[\s_-]+/g, ''), t])
);

export interface BotDerivedMeta {
  tags: string[];
  features: FeatureFilterId[];
  tokens: number;
  definitionSize: DefinitionSizeId;
  languages: LanguageId[];
  groupSizes: GroupSizeId[];
  voicePitch: number;
  voiceRate: number;
}

export function estimateBotTokens(bot: CharacterBot): number {
  const chars =
    (bot.systemPrompt?.length || 0) +
    (bot.scenario?.length || 0) +
    (bot.greeting?.length || 0) +
    (bot.exampleDialogue?.length || 0);
  return Math.max(120, Math.round(chars / 4));
}

function normalizeKnownTag(raw: string): string {
  const stripped = raw.trim().replace(/^#+/, '');
  const compact = stripped.toLowerCase().replace(/[\s_-]+/g, '');
  if (compact === 'malepov') return 'MalePOV';
  if (compact === 'femalepov') return 'FemalePOV';
  if (compact === 'anypov') return 'AnyPOV';
  if (compact === 'genderneutralpov') return 'GenderNeutralPOV';
  if (compact === 'nonbinarypov' || compact === 'nbpov') return 'NonBinaryPOV';
  if (compact === 'mlm') return 'MLM';
  if (compact === 'wlw') return 'WLW';
  if (compact === 'mlw') return 'MLW';
  if (compact === 'lgbtq+' || compact === 'lgbtq') return 'LGBTQ+';
  if (compact === 'trans' || compact === 'transgender') return 'Trans';
  if (compact === 'nonbinary' || compact === 'enby') return 'Non-Binary';
  if (compact === 'nsfw') return 'NSFW';
  if (compact === '18+' || compact === 'adult' || compact === '18plus') return '18+';
  if (compact === '18plusart') return '18PlusArt';
  if (compact === 'bdsm') return 'BDSM';
  if (compact === 'smut') return 'Smut';
  if (compact === 'femdom') return 'Femdom';
  if (compact === 'maledom') return 'Maledom';
  if (compact === 'praisekink' || compact === 'praise') return 'Praise Kink';
  if (compact === 'petplay') return 'Pet Play';
  if (compact === 'collar' || compact === 'collar&leash' || compact === 'collarandleash') {
    return 'Collar & Leash';
  }
  if (compact === 'brat' || compact === 'brattamer' || compact === 'brat&brattamer') {
    return 'Brat & Brat Tamer';
  }
  if (compact === 'biting' || compact === 'marking' || compact === 'biting&marking') {
    return 'Biting & Marking';
  }
  if (compact === 'master/servant' || compact === 'masterservant') return 'Master / Servant';
  if (compact === 'fwb' || compact === 'friendswithbenefits') return 'Friends with Benefits';
  if (compact === 'ons' || compact === 'onenightstand') return 'One Night Stand';
  if (compact === 'dirtytalk') return 'Dirty Talk';
  if (compact === 'publicplay') return 'Public Play';
  if (compact === 'orgasmdenial') return 'Orgasm Denial';
  if (compact === 'heat&rut' || compact === 'heatrut') return 'Heat & Rut';
  if (compact === 'daddydom') return 'Daddy Dom';
  if (compact === 'mommydom') return 'Mommy Dom';
  if (compact === 'hugebreast' || compact === 'hugebreasts' || compact === 'bigboobs') {
    return 'Huge Breast';
  }
  if (compact === 'bigass' || compact === 'thickass' || compact === 'pawg') return 'Big Ass';
  if (compact === 'lactation' || compact === 'hucow') return 'Lactation';
  if (compact === 'gaping' || compact === 'gape') return 'Gaping';
  if (compact === 'slut' || compact === 'slutty') return 'Slut';
  if (compact === 'whore') return 'Whore';
  if (compact === 'slave') return 'Slave';
  if (compact === 'originalcharacter') return 'Original Character';
  if (compact === 'slowburn') return 'Slow Burn';
  if (compact === 'scifi') return 'Sci-Fi';
  if (compact === 'postapocalyptic') return 'Post-Apocalyptic';
  if (compact === 'sliceoflife') return 'Slice of Life';
  if (compact === 'aiassistant') return 'AI Assistant';
  if (compact === 'milf') return 'MILF';
  if (compact === 'rpg') return 'RPG';
  const canonical = OFFICIAL_CANONICAL_LOOKUP.get(compact);
  if (canonical) return canonical;
  return stripped;
}

export function deriveBotFilterMeta(bot: CharacterBot): BotDerivedMeta {
  const titleAndGreeting = `${bot.name} ${bot.tagline} ${bot.greeting}`.toLowerCase();
  const combined = `${bot.name} ${bot.tagline} ${bot.systemPrompt} ${bot.greeting} ${bot.scenario} ${bot.tags.join(' ')}`.toLowerCase();
  const tagSet = new Set<string>();

  if (bot.isMature) {
    tagSet.add('NSFW');
    tagSet.add('18+');
    tagSet.add('Mature');
    tagSet.add('MatureTheme');
  }

  for (const rawTag of bot.tags) {
    const clean = normalizeKnownTag(rawTag);
    if (clean) tagSet.add(clean);
  }

  // Extract POV & orientation tags from title, tagline, greeting, or pov field
  if (/\b(malepov|male pov)\b/i.test(titleAndGreeting) || bot.pov === 'Male POV') {
    tagSet.add('MalePOV');
  }
  if (/\b(femalepov|female pov)\b/i.test(titleAndGreeting) || bot.pov === 'Female POV') {
    tagSet.add('FemalePOV');
  }
  if (/\b(anypov|any pov)\b/i.test(titleAndGreeting) || bot.pov === 'Any POV') {
    tagSet.add('AnyPOV');
  }
  if (/(gender[\s-]*neutral[\s-]*pov|genderneutralpov)/i.test(combined)) {
    tagSet.add('GenderNeutralPOV');
  }
  if (/(non[\s-]*binary[\s-]*pov|nonbinarypov|nbpov)/i.test(combined)) {
    tagSet.add('NonBinaryPOV');
  }
  if (/\bmlm\b/i.test(combined)) tagSet.add('MLM');
  if (/\bwlw\b/i.test(combined)) tagSet.add('WLW');
  if (/\bmlw\b/i.test(combined)) tagSet.add('MLW');
  if (/(lgbtq\+?|queer)/i.test(combined)) tagSet.add('LGBTQ+');
  if (/\b(trans|transgender)\b/i.test(combined)) tagSet.add('Trans');
  if (/\b(non-binary|nonbinary|they\/them)\b/i.test(combined)) tagSet.add('Non-Binary');

  const hasExplicitGender =
    tagSet.has('Female') || tagSet.has('Male') || tagSet.has('Non-Binary');

  if (!hasExplicitGender) {
    const femaleHints =
      /\b(she|her|hers|woman|girl|queen|lady|duchess|sister|princess|mother|milf|lesbian|wife|girlfriend|maiden|empress)\b/;
    const maleHints =
      /\b(he|him|his|man|boy|king|lord|duke|brother|prince|father|husband|boyfriend|captain|detective|professor|gay)\b/;
    if (femaleHints.test(combined)) tagSet.add('Female');
    if (maleHints.test(combined)) tagSet.add('Male');
  }

  if (tagSet.has('Gay')) tagSet.add('MLM');
  if (tagSet.has('Lesbian')) tagSet.add('WLW');
  if (
    (tagSet.has('Male') && tagSet.has('FemalePOV')) ||
    (tagSet.has('Female') && tagSet.has('MalePOV')) ||
    (tagSet.has('Bisexual') && bot.pov === 'Any POV')
  ) {
    if (!tagSet.has('Gay') && !tagSet.has('Lesbian')) {
      tagSet.add('MLW');
    }
  }
  if (
    tagSet.has('Gay') ||
    tagSet.has('Lesbian') ||
    tagSet.has('Bisexual') ||
    tagSet.has('MLM') ||
    tagSet.has('WLW') ||
    tagSet.has('Trans') ||
    tagSet.has('Non-Binary') ||
    tagSet.has('NonBinaryPOV')
  ) {
    tagSet.add('LGBTQ+');
  }

  // Genre, setting, archetype & dynamic inference
  tagSet.add(bot.category);
  if (bot.scenario.trim().length > 20) tagSet.add('Scenario');
  if (bot.category === 'Romance' || combined.includes('romant') || combined.includes('flirt')) {
    tagSet.add('Romantic');
    tagSet.add('Romance');
  }
  if (combined.includes('vampire')) tagSet.add('Vampire');
  if (combined.includes('demon')) tagSet.add('Demon');
  if (combined.includes('succubus')) tagSet.add('Succubus');
  if (combined.includes('incubus')) tagSet.add('Incubus');
  if (combined.includes('werewolf') || combined.includes('lycan')) tagSet.add('Werewolf');
  if (combined.includes('elf') || combined.includes('fae')) {
    tagSet.add('Elf');
    if (combined.includes('fae')) tagSet.add('Fae');
  }
  if (combined.includes('gothic')) tagSet.add('Gothic');
  if (combined.includes('magic') || combined.includes('arcane') || combined.includes('grimoire')) {
    tagSet.add('Magic');
  }
  if (combined.includes('cyberpunk') || combined.includes('neon') || combined.includes('android')) {
    tagSet.add('Cyberpunk');
    if (combined.includes('neon')) tagSet.add('NeonLights');
  }
  if (combined.includes('victorian') || combined.includes('1947') || combined.includes('1889')) {
    tagSet.add('Historical');
  }
  if (combined.includes('android') || combined.includes('ai ')) tagSet.add('AI Assistant');
  if (combined.includes('rival') || combined.includes('enemies')) tagSet.add('Enemies to Lovers');
  if (combined.includes('slow-burn') || combined.includes('slow burn')) tagSet.add('Slow Burn');
  if (combined.includes('gentle') || combined.includes('warm')) tagSet.add('Wholesome');
  if (combined.includes('prince') || combined.includes('lord') || combined.includes('royal')) {
    tagSet.add('Royalty');
  }
  if (combined.includes('mafia') || combined.includes('syndicate')) tagSet.add('MafiaRomance');
  if (combined.includes('midnight')) tagSet.add('Midnight');
  if (combined.includes('velvet')) tagSet.add('Velvet');
  if (combined.includes('obsess')) tagSet.add('Obsession');
  if (combined.includes('tempt')) tagSet.add('Temptation');
  if (combined.includes('desire')) tagSet.add('Desire');
  if (combined.includes('seduct')) tagSet.add('Seductive');
  if (combined.includes('forbidden')) tagSet.add('ForbiddenLove');

  // Adult & kinky hashtag inference (consenting adult themes)
  if (bot.isMature) {
    tagSet.add('AdultFantasy');
    tagSet.add('AfterDark');
    if (combined.includes('bdsm') || combined.includes('dominant') || combined.includes('submissive')) {
      tagSet.add('BDSM');
    }
    if (tagSet.has('Female') && (tagSet.has('Dominant') || combined.includes('femdom'))) {
      tagSet.add('Femdom');
    }
    if (tagSet.has('Male') && (tagSet.has('Dominant') || combined.includes('maledom'))) {
      tagSet.add('Maledom');
    }
    if (combined.includes('bondage') || combined.includes('shibari') || combined.includes('tied')) {
      tagSet.add('Bondage');
    }
    if (combined.includes('shibari')) tagSet.add('Shibari');
    if (combined.includes('praise')) tagSet.add('Praise Kink');
    if (combined.includes('collar') || combined.includes('leash')) tagSet.add('Collar & Leash');
    if (combined.includes('pet play') || combined.includes('petplay')) tagSet.add('Pet Play');
    if (combined.includes('aftercare')) tagSet.add('Aftercare');
    if (combined.includes('dirty talk') || combined.includes('whisper')) tagSet.add('Dirty Talk');
    if (combined.includes('lingerie') || combined.includes('silk')) {
      tagSet.add('Lingerie');
      tagSet.add('LingerieFashion');
    }
    if (combined.includes('latex')) tagSet.add('LatexFashion');
    if (combined.includes('corset')) tagSet.add('Corset');
    if (combined.includes('boudoir')) tagSet.add('Boudoir');
    if (combined.includes('exhibition') || combined.includes('balcony') || combined.includes('rooftop')) {
      tagSet.add('Exhibitionism');
    }
    if (combined.includes('public') || combined.includes('backstage') || combined.includes('parking')) {
      tagSet.add('Public Play');
    }
    if (combined.includes('breeding')) tagSet.add('Breeding');
    if (combined.includes('lactat')) tagSet.add('Lactation');
    if (combined.includes('huge breast') || combined.includes('big breast')) tagSet.add('Huge Breast');
    if (combined.includes('big ass')) tagSet.add('Big Ass');
    if (combined.includes('gaping')) tagSet.add('Gaping');
    if (/\bslut\b/i.test(combined)) tagSet.add('Slut');
    if (/\bwhore\b/i.test(combined)) tagSet.add('Whore');
    if (/\bslave\b/i.test(combined)) tagSet.add('Slave');
    if (combined.includes('brat')) tagSet.add('Brat & Brat Tamer');
    if (combined.includes('edging')) tagSet.add('Edging');
    if (combined.includes('overstim')) tagSet.add('Overstimulation');
    if (combined.includes('spank')) tagSet.add('Spanking');
    if (combined.includes('bite') || combined.includes('bitten') || combined.includes('mark')) {
      tagSet.add('Biting & Marking');
    }
    if (combined.includes('rough')) tagSet.add('Rough');
    if (combined.includes('smut') || combined.includes('erotic')) tagSet.add('Smut');
  }

  tagSet.add('English');
  tagSet.add('Original Character');
  tagSet.add('Roleplay');

  // Features
  const features: FeatureFilterId[] = ['voice'];
  const hasLore =
    bot.category === 'Fantasy' ||
    bot.category === 'Sci-Fi' ||
    combined.includes('lore') ||
    combined.includes('kingdom') ||
    combined.includes('orbit') ||
    combined.includes('empire') ||
    bot.scenario.length > 90;
  if (hasLore) features.push('lorebook');

  const hasRules =
    bot.exampleDialogue.trim().length > 20 ||
    bot.systemPrompt.length > 180;
  if (hasRules) features.push('rulebook');

  const hasCustomVoice =
    bot.isMature ||
    bot.chatCount >= 20000 ||
    !bot.isBuiltIn;
  if (hasCustomVoice) features.push('custom-voice');

  // Definition Size
  const tokens = estimateBotTokens(bot);
  const definitionSize: DefinitionSizeId =
    tokens < 240 ? 'short' : tokens < 360 ? 'medium' : 'large';

  // Languages
  const languages: LanguageId[] = ['English'];
  if (
    combined.includes('tokyo') ||
    combined.includes('japanese') ||
    combined.includes('shibuya') ||
    combined.includes('sensei') ||
    combined.includes('senpai') ||
    combined.includes('yandere') ||
    combined.includes('kuudere') ||
    combined.includes('tsundere')
  ) {
    languages.push('Japanese');
    languages.push('Multilingual');
  }
  if (
    combined.includes('spanish') ||
    combined.includes('madrid') ||
    combined.includes('barcelona') ||
    combined.includes('latin')
  ) {
    languages.push('Spanish');
    languages.push('Multilingual');
  }

  // Group sizes
  const groupSizes: GroupSizeId[] = ['solo'];
  if (
    bot.category === 'Fantasy' ||
    bot.category === 'Sci-Fi' ||
    bot.category === 'Mystery' ||
    bot.category === 'Drama' ||
    bot.category === 'Comedy'
  ) {
    groupSizes.push('duo-trio');
  }
  if (
    bot.pov === 'Any POV' &&
    (bot.category === 'Fantasy' || bot.category === 'Sci-Fi' || bot.category === 'Slice of Life')
  ) {
    groupSizes.push('party');
  }

  // Deterministic custom voice pitch & cadence
  const hash = bot.name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const isFemaleVoice = tagSet.has('Female') && !tagSet.has('Male');
  const voicePitch = isFemaleVoice ? 1.08 + (hash % 12) * 0.01 : 0.86 + (hash % 10) * 0.01;
  const voiceRate = 0.94 + (hash % 8) * 0.01;

  return {
    tags: Array.from(tagSet),
    features,
    tokens,
    definitionSize,
    languages,
    groupSizes,
    voicePitch,
    voiceRate,
  };
}
