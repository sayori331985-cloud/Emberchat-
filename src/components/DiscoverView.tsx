import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Heart,
  Info,
  LayoutGrid,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { BotCategory, CharacterBot } from '../types';
import {
  ADULT_KINK_TAG_SET,
  deriveBotFilterMeta,
  QUICK_KINK_HASHTAGS,
  TagCategoryGroup,
} from '../lib/botFilterMeta';
import { CharacterPortrait } from './CharacterPortrait';
import {
  EMPTY_FILTER_CRITERIA,
  FilterCriteria,
  FilterDrawer,
} from './FilterDrawer';

export type DiscoverMode = 'all' | 'favorites' | 'recommendations' | 'my-chatbots';

interface DiscoverViewProps {
  mode?: DiscoverMode;
  bots: CharacterBot[];
  favoriteIds: string[];
  likedIds: string[];
  blockedCreators?: string[];
  currentUserId?: string;
  showMature: boolean;
  onToggleMature: (next: boolean) => void;
  onStartChat: (bot: CharacterBot) => void;
  onInspectBot: (bot: CharacterBot) => void;
  onToggleFavorite: (botId: string) => void;
  onToggleLike: (botId: string) => void;
  onUnblockAllCreators?: () => void;
  onCreateBot: () => void;
  onEditBot: (bot: CharacterBot) => void;
  onDeleteBot: (bot: CharacterBot) => void;
}

type FilterOption = 'All' | BotCategory;
type PovFocus = 'all' | 'girls-malepov' | 'boys-femalepov' | 'any-lgbtq';
type SortOption = 'trending' | 'popular' | 'top-rated' | 'newest' | 'az';

const CATEGORIES: FilterOption[] = [
  'All',
  'Fantasy',
  'Sci-Fi',
  'Mystery',
  'Drama',
  'Romance',
  'Slice of Life',
  'Mentors',
  'Comedy',
];

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function getLikePercentage(bot: CharacterBot, isLiked: boolean): number {
  const base = 84 + (bot.name.charCodeAt(0) % 14);
  return Math.min(99, base + (isLiked ? 1 : 0));
}

export function DiscoverView({
  mode = 'all',
  bots,
  favoriteIds,
  likedIds,
  blockedCreators = [],
  currentUserId,
  showMature,
  onToggleMature,
  onStartChat,
  onInspectBot,
  onToggleFavorite,
  onToggleLike,
  onUnblockAllCreators,
  onCreateBot,
  onEditBot,
  onDeleteBot,
}: DiscoverViewProps) {
  const [filter, setFilter] = useState<FilterOption>('All');
  const [povFocus, setPovFocus] = useState<PovFocus>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('trending');
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [drawerTagGroup, setDrawerTagGroup] = useState<'all' | TagCategoryGroup['id']>('all');
  const [criteria, setCriteria] = useState<FilterCriteria>(EMPTY_FILTER_CRITERIA);

  const toggleQuickHashtag = (tag: string) => {
    const active = criteria.includedTags.includes(tag);
    if (!active && (tag === 'NSFW' || ADULT_KINK_TAG_SET.has(tag)) && !showMature) {
      onToggleMature(true);
    }
    setCriteria((prev) => ({
      ...prev,
      includedTags: active
        ? prev.includedTags.filter((t) => t !== tag)
        : [...prev.includedTags, tag],
      excludedTags: prev.excludedTags.filter((t) => t !== tag),
    }));
  };

  const botMetaMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof deriveBotFilterMeta>>();
    for (const bot of bots) {
      map.set(bot.id, deriveBotFilterMeta(bot));
    }
    return map;
  }, [bots]);

  const botMetasForCounts = useMemo(() => {
    return bots
      .filter((bot) => showMature || !bot.isMature)
      .map((bot) => ({ id: bot.id, meta: botMetaMap.get(bot.id)! }));
  }, [bots, showMature, botMetaMap]);

  const recommendedSet = useMemo(() => {
    const favBots = bots.filter((b) => favoriteIds.includes(b.id) || likedIds.includes(b.id));
    const preferredCategories = new Set(favBots.map((b) => b.category));
    const preferredTags = new Set(favBots.flatMap((b) => b.tags.map((t) => t.toLowerCase())));
    const set = new Set<string>();
    for (const bot of bots) {
      const matchesCat = preferredCategories.has(bot.category);
      const matchesTag = bot.tags.some((t) => preferredTags.has(t.toLowerCase()));
      if (matchesCat || matchesTag || bot.chatCount >= 18000) {
        set.add(bot.id);
      }
    }
    return set;
  }, [bots, favoriteIds, likedIds]);

  const filteredBots = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = bots.filter((bot) => {
      const meta = botMetaMap.get(bot.id)!;

      if (!showMature && bot.isMature) return false;
      if (
        blockedCreators.length > 0 &&
        blockedCreators.some((c) => c.toLowerCase() === bot.creatorName.toLowerCase())
      ) {
        return false;
      }

      if (mode === 'favorites' && !favoriteIds.includes(bot.id)) return false;
      if (mode === 'recommendations' && !recommendedSet.has(bot.id)) return false;
      if (mode === 'my-chatbots') {
        const isMine = !bot.isBuiltIn && (!currentUserId || bot.creatorId === currentUserId);
        if (!isMine) return false;
      }

      if (filter !== 'All' && bot.category !== filter) return false;

      if (povFocus === 'girls-malepov') {
        const isGirlForMale =
          meta.tags.includes('Female') &&
          (bot.pov === 'Male POV' || meta.tags.includes('MalePOV'));
        if (!isGirlForMale) return false;
      } else if (povFocus === 'boys-femalepov') {
        const isBoyForFemale =
          meta.tags.includes('Male') &&
          (bot.pov === 'Female POV' || meta.tags.includes('FemalePOV'));
        if (!isBoyForFemale) return false;
      } else if (povFocus === 'any-lgbtq') {
        const isOpenOrQueer =
          bot.pov === 'Any POV' ||
          meta.tags.includes('MLM') ||
          meta.tags.includes('WLW') ||
          meta.tags.includes('NonBinaryPOV') ||
          meta.tags.includes('GenderNeutralPOV');
        if (!isOpenOrQueer) return false;
      }

      // Narrow by Tag (include = must have all; exclude = must have none)
      if (criteria.includedTags.length > 0) {
        const hasAll = criteria.includedTags.every((t) =>
          meta.tags.some((bt) => bt.toLowerCase() === t.toLowerCase())
        );
        if (!hasAll) return false;
      }
      if (criteria.excludedTags.length > 0) {
        const hasExcluded = criteria.excludedTags.some((t) =>
          meta.tags.some((bt) => bt.toLowerCase() === t.toLowerCase())
        );
        if (hasExcluded) return false;
      }

      // Narrow by Features
      if (criteria.includedFeatures.length > 0) {
        if (!criteria.includedFeatures.every((f) => meta.features.includes(f))) return false;
      }
      if (criteria.excludedFeatures.length > 0) {
        if (criteria.excludedFeatures.some((f) => meta.features.includes(f))) return false;
      }

      // Narrow by Definition size
      if (criteria.includedDefSizes.length > 0) {
        if (!criteria.includedDefSizes.includes(meta.definitionSize)) return false;
      }
      if (criteria.excludedDefSizes.length > 0) {
        if (criteria.excludedDefSizes.includes(meta.definitionSize)) return false;
      }

      // Narrow by Language
      if (criteria.includedLanguages.length > 0) {
        if (!criteria.includedLanguages.some((l) => meta.languages.includes(l))) return false;
      }
      if (criteria.excludedLanguages.length > 0) {
        if (criteria.excludedLanguages.some((l) => meta.languages.includes(l))) return false;
      }

      // Narrow by Group Size
      if (criteria.includedGroupSizes.length > 0) {
        if (!criteria.includedGroupSizes.some((g) => meta.groupSizes.includes(g))) return false;
      }
      if (criteria.excludedGroupSizes.length > 0) {
        if (criteria.excludedGroupSizes.some((g) => meta.groupSizes.includes(g))) return false;
      }

      if (!q) return true;
      return (
        bot.name.toLowerCase().includes(q) ||
        bot.tagline.toLowerCase().includes(q) ||
        bot.category.toLowerCase().includes(q) ||
        bot.pov.toLowerCase().includes(q) ||
        bot.creatorName.toLowerCase().includes(q) ||
        meta.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'az') return a.name.localeCompare(b.name);
      if (sortBy === 'newest') return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
      if (sortBy === 'top-rated') {
        return (
          getLikePercentage(b, likedIds.includes(b.id)) -
          getLikePercentage(a, likedIds.includes(a.id))
        );
      }
      if (sortBy === 'popular') return b.chatCount - a.chatCount;
      const scoreA = a.chatCount + (recommendedSet.has(a.id) ? 3500 : 0);
      const scoreB = b.chatCount + (recommendedSet.has(b.id) ? 3500 : 0);
      return scoreB - scoreA;
    });
  }, [
    bots,
    botMetaMap,
    showMature,
    mode,
    blockedCreators,
    favoriteIds,
    recommendedSet,
    currentUserId,
    filter,
    povFocus,
    criteria,
    search,
    sortBy,
    likedIds,
  ]);

  const matureCount = useMemo(() => bots.filter((b) => b.isMature).length, [bots]);

  const drawerActiveCount =
    criteria.includedTags.length +
    criteria.excludedTags.length +
    criteria.includedFeatures.length +
    criteria.excludedFeatures.length +
    criteria.includedDefSizes.length +
    criteria.excludedDefSizes.length +
    criteria.includedLanguages.length +
    criteria.excludedLanguages.length +
    criteria.includedGroupSizes.length +
    criteria.excludedGroupSizes.length;

  const headingLabel =
    mode === 'favorites'
      ? 'Favorites'
      : mode === 'recommendations'
        ? 'Recommendations For You'
        : mode === 'my-chatbots'
          ? 'My Chatbots'
          : '';

  const isUnfilteredHome =
    mode === 'all' &&
    filter === 'All' &&
    povFocus === 'all' &&
    !search.trim() &&
    drawerActiveCount === 0;

  const spotlightBot = isUnfilteredHome ? filteredBots[0] ?? null : null;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <FilterDrawer
        open={showFilterDrawer}
        onClose={() => setShowFilterDrawer(false)}
        criteria={criteria}
        onChange={setCriteria}
        onEnsureNsfwEnabled={() => {
          if (!showMature) onToggleMature(true);
        }}
        botMetas={botMetasForCounts}
        nsfwCount={matureCount}
        resultCount={filteredBots.length}
        initialTagGroup={drawerTagGroup}
      />

      {headingLabel && (
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {headingLabel}
          </h1>
          {mode === 'my-chatbots' && (
            <button
              type="button"
              onClick={onCreateBot}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Chatbot</span>
            </button>
          )}
        </div>
      )}

      {/* Featured Character Spotlight (Default Home Only) */}
      {spotlightBot && (
        <section
          aria-label="Featured character spotlight"
          className="bg-[#100E18] border border-white/[0.08] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-[1.25fr_0.95fr] items-stretch"
        >
          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C4B5FD]">
                Featured Spotlight · {spotlightBot.category} · {spotlightBot.pov}
                {spotlightBot.isMature ? ' · 18+' : ''}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.08]">
                {spotlightBot.name}
              </h1>
              <p className="text-sm sm:text-base text-[#D4D2E0] leading-relaxed max-w-xl">
                {spotlightBot.tagline}
              </p>
              {spotlightBot.scenario && (
                <p className="text-xs text-[#9E99B5] leading-relaxed max-w-xl line-clamp-2">
                  {spotlightBot.scenario}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/[0.07]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onStartChat(spotlightBot)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap"
                >
                  <span>Start Scene</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onInspectBot(spotlightBot)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#171422] hover:bg-[#221D34] border border-white/[0.1] text-xs sm:text-sm font-medium text-[#E6E4F0] transition-colors whitespace-nowrap"
                >
                  <Info className="w-4 h-4 text-[#C4B5FD]" />
                  <span>Character Info</span>
                </button>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[#9E99B5]">
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#A78BFA]" />
                  {formatCount(spotlightBot.chatCount)} chats
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ThumbsUp className="w-3.5 h-3.5 text-[#A78BFA]" />
                  {getLikePercentage(spotlightBot, likedIds.includes(spotlightBot.id))}%
                </span>
              </div>
            </div>
          </div>

          <div
            onClick={() => onStartChat(spotlightBot)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStartChat(spotlightBot);
              }
            }}
            aria-label={`Chat with ${spotlightBot.name}`}
            className="relative min-h-[240px] lg:min-h-[300px] bg-[#08070D] cursor-pointer group overflow-hidden"
          >
            <CharacterPortrait
              name={spotlightBot.name}
              avatarUrl={spotlightBot.avatarUrl}
              themePalette={spotlightBot.themePalette}
              motif={spotlightBot.motif}
              className="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#100E18] via-[#100E18]/25 to-transparent hidden lg:block pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#100E18] via-transparent to-transparent lg:hidden pointer-events-none" />
          </div>
        </section>
      )}

      {/* Search + NSFW Switch + Filter Drawer Trigger + Trending Sort */}
      <section className="space-y-3 bg-[#100E18] border border-white/[0.07] rounded-2xl p-3.5 sm:p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8B87A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search characters, POVs, genres, or tropes..."
            aria-label="Search bots"
            className="w-full pl-10 pr-4 py-2.5 bg-[#08070D] border border-white/[0.09] rounded-xl text-sm text-white placeholder-[#736F8C] focus:outline-none focus:border-[#8B5CF6] transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={showMature}
            onClick={() => onToggleMature(!showMature)}
            className="inline-flex items-center gap-2.5 py-1 text-xs sm:text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] rounded"
          >
            <span
              aria-hidden="true"
              className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                showMature ? 'bg-[#8B5CF6] justify-end' : 'bg-white/18 justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white block" />
            </span>
            <span className={showMature ? 'text-white' : 'text-[#A5A1B8]'}>NSFW (18+)</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setDrawerTagGroup('all');
                setShowFilterDrawer(true);
              }}
              aria-label="Open filters drawer"
              className={`h-9 px-3 rounded-lg border inline-flex items-center gap-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                drawerActiveCount > 0
                  ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/60 text-white'
                  : 'bg-[#08070D] border-white/[0.09] text-[#E6E4F0] hover:border-white/20'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter</span>
              {drawerActiveCount > 0 && (
                <span className="text-[11px] font-mono text-[#C4B5FD]">
                  ({drawerActiveCount})
                </span>
              )}
            </button>

            <select
              aria-label="Sort characters"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-9 px-3 bg-[#08070D] border border-white/[0.09] rounded-lg text-xs font-medium text-[#E6E4F0] focus:outline-none focus:border-[#8B5CF6]"
            >
              <option value="trending">Trending</option>
              <option value="popular">Popular</option>
              <option value="top-rated">Top Rated</option>
              <option value="newest">Newest</option>
              <option value="az">A–Z</option>
            </select>

            <button
              type="button"
              onClick={onCreateBot}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 px-3.5 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </div>
        </div>

        {/* Gender & POV Audience Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Bot audience filter">
          {(
            [
              ['all', 'All Bots'],
              ['girls-malepov', 'Girls · #MalePOV'],
              ['boys-femalepov', 'Boys · #FemalePOV'],
              ['any-lgbtq', 'AnyPOV & LGBTQ+'],
            ] as Array<[PovFocus, string]>
          ).map(([id, label]) => {
            const active = povFocus === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPovFocus(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                    : 'bg-[#14121D] border-white/8 text-[#A5A1B8] hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Category Bar */}
        <div
          role="tablist"
          aria-label="Character categories"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {CATEGORIES.map((cat) => {
            const active = filter === cat;
            return (
              <button
                key={cat}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] ${
                  active
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#14121D] text-[#A5A1B8] hover:text-white border border-white/6 hover:border-white/15'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* 18+ Adult & Kinky Hashtag Quick-Filter Strip */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-white/[0.06]"
          aria-label="18+ and kinky hashtags"
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-rose-300/90 whitespace-nowrap shrink-0 pr-1">
            18+ Hashtags
          </span>
          {QUICK_KINK_HASHTAGS.map((tag) => {
            const active = criteria.includedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleQuickHashtag(tag)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-rose-500/25 border-rose-400/70 text-white'
                    : 'bg-[#0B0A10] border-white/8 text-[#A5A1B8] hover:text-white hover:border-rose-400/40'
                }`}
              >
                #{tag}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setDrawerTagGroup('kink');
              setShowFilterDrawer(true);
            }}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 border border-[#8B5CF6]/40 bg-[#8B5CF6]/10 text-[#C4B5FD] hover:bg-[#8B5CF6]/20 transition-colors"
          >
            All 18+ #Tags
          </button>
        </div>
      </section>

      {/* Results count + active reset */}
      <div className="flex items-center justify-between text-xs text-[#8B87A3]">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-mono tabular-nums text-[#D4D2E0]">
            {filteredBots.length} {filteredBots.length === 1 ? 'result' : 'results'} found
            {!showMature && matureCount > 0 ? ` · ${matureCount} NSFW hidden` : ''}
          </span>
          {blockedCreators.length > 0 && onUnblockAllCreators && (
            <button
              type="button"
              onClick={onUnblockAllCreators}
              className="text-xs text-[#A78BFA] hover:text-white"
            >
              Unblock {blockedCreators.length} {blockedCreators.length === 1 ? 'creator' : 'creators'}
            </button>
          )}
        </div>
        {(drawerActiveCount > 0 || filter !== 'All' || povFocus !== 'all' || search) && (
          <button
            type="button"
            onClick={() => {
              setCriteria(EMPTY_FILTER_CRITERIA);
              setFilter('All');
              setPovFocus('all');
              setSearch('');
            }}
            className="text-xs text-[#A78BFA] hover:text-white"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Character Grid */}
      <section aria-label="AI characters directory">
        {filteredBots.length === 0 ? (
          <div className="bg-[#14121D] border border-white/8 rounded-xl p-10 text-center space-y-4">
            <p className="text-sm font-medium text-white">
              {mode === 'favorites'
                ? 'You have no favorited chatbots yet.'
                : mode === 'my-chatbots'
                  ? 'You have not created any chatbots yet.'
                  : 'No chatbots match this filter.'}
            </p>
            <div className="flex items-center justify-center gap-3">
              {!showMature && (
                <button
                  type="button"
                  onClick={() => onToggleMature(true)}
                  className="px-4 py-2 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-white/10 text-xs font-medium text-white transition-colors"
                >
                  Enable NSFW (18+)
                </button>
              )}
              {mode === 'my-chatbots' ? (
                <button
                  type="button"
                  onClick={onCreateBot}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors"
                >
                  Create Chatbot
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('All');
                    setCriteria(EMPTY_FILTER_CRITERIA);
                    setSearch('');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
            {filteredBots.map((bot) => {
              const isFav = favoriteIds.includes(bot.id);
              const isLiked = likedIds.includes(bot.id);
              const canManage =
                !bot.isBuiltIn && (!bot.creatorId || bot.creatorId === currentUserId);
              const isRecommended = recommendedSet.has(bot.id);
              const likePct = getLikePercentage(bot, isLiked);
              const meta = botMetaMap.get(bot.id)!;
              const inlineTraits = [
                isRecommended ? 'Featured' : null,
                bot.isMature ? '18+' : null,
                bot.pov,
                meta.tags.includes('Female')
                  ? 'Girl'
                  : meta.tags.includes('Male')
                    ? 'Boy'
                    : 'Any',
                ...bot.tags
                  .filter(
                    (t) =>
                      ![
                        'malepov',
                        'femalepov',
                        'anypov',
                        'female',
                        'male',
                        'nsfw',
                        '18+',
                        'mature',
                        'mlw',
                      ].includes(t.toLowerCase().replace(/[\s_-]+/g, ''))
                  )
                  .slice(0, 3)
                  .map((t) => `#${t.replace(/^#+/, '')}`),
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <article
                  key={bot.id}
                  onClick={() => onStartChat(bot)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStartChat(bot);
                    }
                  }}
                  className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#100E18] border border-white/[0.08] hover:border-[#8B5CF6]/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
                >
                  <CharacterPortrait
                    name={bot.name}
                    avatarUrl={bot.avatarUrl}
                    themePalette={bot.themePalette}
                    motif={bot.motif}
                    className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-[#08070D] via-[#08070D]/70 to-black/10 pointer-events-none" />

                  {/* Top-left Favorite Heart */}
                  <div
                    className="absolute top-2.5 left-2.5 z-10"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(bot.id)}
                      aria-label={
                        isFav ? `Remove ${bot.name} from favorites` : `Favorite ${bot.name}`
                      }
                      className="w-8 h-8 rounded-lg bg-black/60 hover:bg-black/85 border border-white/15 flex items-center justify-center transition-colors"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isFav ? 'fill-[#8B5CF6] text-[#8B5CF6]' : 'text-white/85'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Top-right Info + Owner Controls */}
                  <div
                    className="absolute top-2.5 right-2.5 flex items-center gap-1 z-10"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditBot(bot)}
                          aria-label={`Edit ${bot.name}`}
                          className="w-8 h-8 rounded-lg bg-black/60 hover:bg-black/85 border border-white/15 flex items-center justify-center text-white/85 hover:text-white transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBot(bot)}
                          aria-label={`Delete ${bot.name}`}
                          className="w-8 h-8 rounded-lg bg-black/60 hover:bg-red-950/90 border border-white/15 flex items-center justify-center text-white/85 hover:text-red-300 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onInspectBot(bot)}
                      aria-label={`View info for ${bot.name}`}
                      className="w-8 h-8 rounded-lg bg-[#141022]/85 hover:bg-[#8B5CF6] border border-[#8B5CF6]/45 flex items-center justify-center text-[#C4B5FD] hover:text-white transition-colors"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Bottom Card Content */}
                  <div className="absolute inset-x-0 bottom-0 p-3.5 space-y-1.5">
                    <div className="pointer-events-none">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#C4B5FD] truncate">
                        {inlineTraits}
                      </p>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-white truncate mt-0.5">
                        {bot.name}
                      </h3>
                      <p className="text-[11px] text-[#9E99B5] truncate">
                        @{bot.creatorName.replace(/\s+/g, '').toLowerCase()}
                      </p>
                    </div>

                    <p className="text-xs text-[#D4D2E0] line-clamp-2 leading-snug pointer-events-none">
                      {bot.tagline}
                    </p>

                    <div
                      className="pt-1 flex items-center justify-between text-[11px] text-[#8B87A3] font-mono tabular-nums border-t border-white/[0.08]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3 h-3" />
                          {formatCount(bot.chatCount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleLike(bot.id)}
                          aria-label={`Like ${bot.name}`}
                          className={`inline-flex items-center gap-1 transition-colors ${
                            isLiked ? 'text-[#C4B5FD]' : 'hover:text-white'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" />
                          {likePct}%
                        </button>
                      </div>
                      <span className="inline-flex items-center gap-1 group-hover:text-[#C4B5FD] transition-colors">
                        <LayoutGrid className="w-3 h-3" />
                        {meta.tokens}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
