import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Minus, Search, X } from 'lucide-react';
import {
  ADULT_KINK_TAG_SET,
  ALL_OFFICIAL_DISCOVERY_TAGS,
  BotDerivedMeta,
  DefinitionSizeId,
  FeatureFilterId,
  GroupSizeId,
  LanguageId,
  OFFICIAL_TAG_GROUPS,
  TagCategoryGroup,
} from '../lib/botFilterMeta';

export interface FilterCriteria {
  includedTags: string[];
  excludedTags: string[];
  includedFeatures: FeatureFilterId[];
  excludedFeatures: FeatureFilterId[];
  includedDefSizes: DefinitionSizeId[];
  excludedDefSizes: DefinitionSizeId[];
  includedLanguages: LanguageId[];
  excludedLanguages: LanguageId[];
  includedGroupSizes: GroupSizeId[];
  excludedGroupSizes: GroupSizeId[];
}

export const EMPTY_FILTER_CRITERIA: FilterCriteria = {
  includedTags: [],
  excludedTags: [],
  includedFeatures: [],
  excludedFeatures: [],
  includedDefSizes: [],
  excludedDefSizes: [],
  includedLanguages: [],
  excludedLanguages: [],
  includedGroupSizes: [],
  excludedGroupSizes: [],
};

interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  criteria: FilterCriteria;
  onChange: (next: FilterCriteria) => void;
  onEnsureNsfwEnabled: () => void;
  botMetas: Array<{ id: string; meta: BotDerivedMeta }>;
  nsfwCount: number;
  resultCount: number;
  initialTagGroup?: 'all' | TagCategoryGroup['id'];
}

const PRIORITY_TAGS = ALL_OFFICIAL_DISCOVERY_TAGS;

const FEATURE_ITEMS: Array<{ id: FeatureFilterId; label: string; desc: string }> = [
  { id: 'lorebook', label: 'Lorebook', desc: 'Has a Lorebook attached to it' },
  { id: 'rulebook', label: 'Rulebook', desc: 'Has meters & story rules' },
  { id: 'voice', label: 'Voice', desc: 'Creator chosen from default voices' },
  { id: 'custom-voice', label: 'Custom Voice', desc: 'Crafted by a creator' },
];

const DEF_SIZE_ITEMS: Array<{ id: DefinitionSizeId; label: string; desc: string }> = [
  { id: 'short', label: 'Short (< 240 tokens)', desc: 'Compact character prompt' },
  { id: 'medium', label: 'Medium (240–359 tokens)', desc: 'Balanced personality & scenario' },
  { id: 'large', label: 'Large (360+ tokens)', desc: 'Rich lore, scenario & examples' },
];

const LANGUAGE_ITEMS: Array<{ id: LanguageId; label: string }> = [
  { id: 'English', label: 'English' },
  { id: 'Japanese', label: 'Japanese' },
  { id: 'Spanish', label: 'Spanish' },
  { id: 'Multilingual', label: 'Multilingual' },
];

const GROUP_SIZE_ITEMS: Array<{ id: GroupSizeId; label: string; desc: string }> = [
  { id: 'solo', label: 'Solo (1-on-1)', desc: 'Single character scenes' },
  { id: 'duo-trio', label: 'Duo / Trio (2–3)', desc: 'Small group roleplay' },
  { id: 'party', label: 'Party (4+)', desc: 'Ensemble cast scenes' },
];

function toggleIncludeExclude<T extends string>(
  included: T[],
  excluded: T[],
  item: T,
  mode: 'include' | 'exclude'
): { included: T[]; excluded: T[] } {
  if (mode === 'include') {
    const exists = included.includes(item);
    return {
      included: exists ? included.filter((x) => x !== item) : [...included, item],
      excluded: excluded.filter((x) => x !== item),
    };
  }
  const exists = excluded.includes(item);
  return {
    included: included.filter((x) => x !== item),
    excluded: exists ? excluded.filter((x) => x !== item) : [...excluded, item],
  };
}

export function FilterDrawer({
  open,
  onClose,
  criteria,
  onChange,
  onEnsureNsfwEnabled,
  botMetas,
  nsfwCount,
  resultCount,
  initialTagGroup,
}: FilterDrawerProps) {
  const [tagSearch, setTagSearch] = useState('');
  const [tagGroupFilter, setTagGroupFilter] = useState<
    'all' | TagCategoryGroup['id']
  >(initialTagGroup ?? 'all');
  const [openTagSection, setOpenTagSection] = useState(true);
  const [openFeaturesSection, setOpenFeaturesSection] = useState(true);
  const [openDefSizeSection, setOpenDefSizeSection] = useState(false);
  const [openLanguageSection, setOpenLanguageSection] = useState(false);
  const [openGroupSizeSection, setOpenGroupSizeSection] = useState(false);

  useEffect(() => {
    if (open && initialTagGroup) {
      setTagGroupFilter(initialTagGroup);
      setOpenTagSection(true);
    }
  }, [open, initialTagGroup]);

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { meta } of botMetas) {
      for (const tag of meta.tags) {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      }
    }
    if (!counts.get('NSFW') && nsfwCount > 0) {
      counts.set('NSFW', nsfwCount);
    }
    return counts;
  }, [botMetas, nsfwCount]);

  const orderedTags = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ tag: string; count: number }> = [];

    const sourceList =
      tagGroupFilter === 'all'
        ? PRIORITY_TAGS
        : OFFICIAL_TAG_GROUPS.find((g) => g.id === tagGroupFilter)?.tags ?? [];

    for (const p of sourceList) {
      const count = tagCounts.get(p) || 0;
      seen.add(p);
      list.push({ tag: p, count });
    }

    if (tagGroupFilter === 'all') {
      const extras = Array.from(tagCounts.entries())
        .filter(([tag]) => !seen.has(tag))
        .sort((a, b) => b[1] - a[1]);

      for (const [tag, count] of extras) {
        list.push({ tag, count });
      }
    }

    const q = tagSearch.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '');
    if (!q) return list;
    return list.filter((item) => item.tag.toLowerCase().replace(/\s+/g, '').includes(q));
  }, [tagCounts, tagSearch, tagGroupFilter]);

  const featureCounts = useMemo(() => {
    const map: Record<FeatureFilterId, number> = {
      lorebook: 0,
      rulebook: 0,
      voice: 0,
      'custom-voice': 0,
    };
    for (const { meta } of botMetas) {
      for (const f of meta.features) {
        map[f] = (map[f] || 0) + 1;
      }
    }
    return map;
  }, [botMetas]);

  const defSizeCounts = useMemo(() => {
    const map: Record<DefinitionSizeId, number> = { short: 0, medium: 0, large: 0 };
    for (const { meta } of botMetas) {
      map[meta.definitionSize] += 1;
    }
    return map;
  }, [botMetas]);

  const languageCounts = useMemo(() => {
    const map: Record<LanguageId, number> = {
      English: 0,
      Japanese: 0,
      Spanish: 0,
      Multilingual: 0,
    };
    for (const { meta } of botMetas) {
      for (const l of meta.languages) {
        map[l] += 1;
      }
    }
    return map;
  }, [botMetas]);

  const groupSizeCounts = useMemo(() => {
    const map: Record<GroupSizeId, number> = { solo: 0, 'duo-trio': 0, party: 0 };
    for (const { meta } of botMetas) {
      for (const g of meta.groupSizes) {
        map[g] += 1;
      }
    }
    return map;
  }, [botMetas]);

  if (!open) return null;

  const totalActive =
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

  const renderRow = (
    key: string,
    label: string,
    count: number,
    isIncluded: boolean,
    isExcluded: boolean,
    onToggleInclude: () => void,
    onToggleExclude: () => void,
    desc?: string
  ) => (
    <div key={key} className="flex items-start justify-between gap-2.5 py-1.5">
      <button
        type="button"
        onClick={onToggleInclude}
        className="flex items-start gap-3 flex-1 min-w-0 text-left group"
      >
        <span
          aria-hidden="true"
          className={`mt-0.5 w-4.5 h-4.5 rounded flex items-center justify-center border shrink-0 transition-colors ${
            isIncluded
              ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
              : 'bg-[#1D1A2B] border-white/15 group-hover:border-[#8B5CF6]/60'
          }`}
        >
          {isIncluded && <Check className="w-3 h-3 stroke-[3]" />}
        </span>
        <span className="min-w-0">
          <span
            className={`block text-sm leading-tight truncate ${
              isIncluded ? 'text-white font-medium' : 'text-[#E6E4F0]'
            }`}
          >
            {label}
          </span>
          {desc && (
            <span className="block text-[11px] text-[#736F8C] leading-snug mt-0.5">
              {desc}
            </span>
          )}
        </span>
      </button>

      <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
        <span className="text-xs italic font-mono tabular-nums text-[#8B87A3]">
          {count}
        </span>
        <button
          type="button"
          onClick={onToggleExclude}
          aria-label={`Exclude ${label}`}
          title={`Exclude ${label}`}
          className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
            isExcluded
              ? 'bg-rose-600/25 border-rose-500 text-rose-300'
              : 'border-white/25 text-[#8B87A3] hover:text-white hover:border-white/45'
          }`}
        >
          <Minus className="w-3 h-3" />
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Filter chatbots"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full max-w-[360px] h-full bg-[#100E17] border-l border-white/10 flex flex-col">
        {/* Top Drawer Bar */}
        <div className="px-4 h-14 border-b border-white/8 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-semibold text-white">Filters</h2>
            {totalActive > 0 && (
              <span className="text-xs font-mono text-[#C4B5FD]">({totalActive})</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {totalActive > 0 && (
              <button
                type="button"
                onClick={() => onChange(EMPTY_FILTER_CRITERIA)}
                className="text-xs text-[#A78BFA] hover:text-white px-2 py-1"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="p-1.5 rounded-lg text-[#A5A1B8] hover:text-white hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Accordion Stack */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* 1. Narrow by Tag */}
          <div className="bg-[#14121D] border border-white/8 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenTagSection((v) => !v)}
              aria-expanded={openTagSection}
              className="w-full px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-white hover:bg-white/[0.02]"
            >
              {openTagSection ? (
                <ChevronDown className="w-4 h-4 text-[#A5A1B8]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#A5A1B8]" />
              )}
              <span>Narrow by Tag</span>
            </button>

            {openTagSection && (
              <div className="px-3.5 pb-3.5 space-y-2.5 border-t border-white/6 pt-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#736F8C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={tagSearch}
                    onChange={(e) => setTagSearch(e.target.value)}
                    placeholder="Search tags"
                    aria-label="Search tags"
                    className="w-full pl-8 pr-3 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-xs text-white placeholder-[#736F8C] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {(
                    [
                      ['all', 'All'],
                      ['kink', '18+ & Kinky'],
                      ['pov', 'POV'],
                      ['genres', 'Genres'],
                      ['archetypes', 'Archetypes'],
                      ['dynamics', 'Dynamics'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTagGroupFilter(id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                        tagGroupFilter === id
                          ? 'bg-[#8B5CF6] text-white'
                          : 'bg-[#0B0A10] text-[#8B87A3] hover:text-white border border-white/8'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="max-h-64 overflow-y-auto pr-1 space-y-0.5">
                  {orderedTags.map(({ tag, count }) =>
                    renderRow(
                      tag,
                      `#${tag}`,
                      count,
                      criteria.includedTags.includes(tag),
                      criteria.excludedTags.includes(tag),
                      () => {
                        if (
                          (tag === 'NSFW' || ADULT_KINK_TAG_SET.has(tag)) &&
                          !criteria.includedTags.includes(tag)
                        ) {
                          onEnsureNsfwEnabled();
                        }
                        const next = toggleIncludeExclude(
                          criteria.includedTags,
                          criteria.excludedTags,
                          tag,
                          'include'
                        );
                        onChange({
                          ...criteria,
                          includedTags: next.included,
                          excludedTags: next.excluded,
                        });
                      },
                      () => {
                        const next = toggleIncludeExclude(
                          criteria.includedTags,
                          criteria.excludedTags,
                          tag,
                          'exclude'
                        );
                        onChange({
                          ...criteria,
                          includedTags: next.included,
                          excludedTags: next.excluded,
                        });
                      }
                    )
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. Narrow by Features */}
          <div className="bg-[#14121D] border border-white/8 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenFeaturesSection((v) => !v)}
              aria-expanded={openFeaturesSection}
              className="w-full px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-white hover:bg-white/[0.02]"
            >
              {openFeaturesSection ? (
                <ChevronDown className="w-4 h-4 text-[#A5A1B8]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#A5A1B8]" />
              )}
              <span>Narrow by Features</span>
            </button>

            {openFeaturesSection && (
              <div className="px-3.5 pb-3 border-t border-white/6 pt-2 space-y-1">
                {FEATURE_ITEMS.map((item) =>
                  renderRow(
                    item.id,
                    item.label,
                    featureCounts[item.id] || 0,
                    criteria.includedFeatures.includes(item.id),
                    criteria.excludedFeatures.includes(item.id),
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedFeatures,
                        criteria.excludedFeatures,
                        item.id,
                        'include'
                      );
                      onChange({
                        ...criteria,
                        includedFeatures: next.included,
                        excludedFeatures: next.excluded,
                      });
                    },
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedFeatures,
                        criteria.excludedFeatures,
                        item.id,
                        'exclude'
                      );
                      onChange({
                        ...criteria,
                        includedFeatures: next.included,
                        excludedFeatures: next.excluded,
                      });
                    },
                    item.desc
                  )
                )}
              </div>
            )}
          </div>

          {/* 3. Narrow by Definition size */}
          <div className="bg-[#14121D] border border-white/8 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenDefSizeSection((v) => !v)}
              aria-expanded={openDefSizeSection}
              className="w-full px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-white hover:bg-white/[0.02]"
            >
              {openDefSizeSection ? (
                <ChevronDown className="w-4 h-4 text-[#A5A1B8]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#A5A1B8]" />
              )}
              <span>Narrow by Definition size</span>
            </button>

            {openDefSizeSection && (
              <div className="px-3.5 pb-3 border-t border-white/6 pt-2 space-y-1">
                {DEF_SIZE_ITEMS.map((item) =>
                  renderRow(
                    item.id,
                    item.label,
                    defSizeCounts[item.id] || 0,
                    criteria.includedDefSizes.includes(item.id),
                    criteria.excludedDefSizes.includes(item.id),
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedDefSizes,
                        criteria.excludedDefSizes,
                        item.id,
                        'include'
                      );
                      onChange({
                        ...criteria,
                        includedDefSizes: next.included,
                        excludedDefSizes: next.excluded,
                      });
                    },
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedDefSizes,
                        criteria.excludedDefSizes,
                        item.id,
                        'exclude'
                      );
                      onChange({
                        ...criteria,
                        includedDefSizes: next.included,
                        excludedDefSizes: next.excluded,
                      });
                    },
                    item.desc
                  )
                )}
              </div>
            )}
          </div>

          {/* 4. Narrow by Language */}
          <div className="bg-[#14121D] border border-white/8 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenLanguageSection((v) => !v)}
              aria-expanded={openLanguageSection}
              className="w-full px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-white hover:bg-white/[0.02]"
            >
              {openLanguageSection ? (
                <ChevronDown className="w-4 h-4 text-[#A5A1B8]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#A5A1B8]" />
              )}
              <span>Narrow by Language</span>
            </button>

            {openLanguageSection && (
              <div className="px-3.5 pb-3 border-t border-white/6 pt-2 space-y-1">
                {LANGUAGE_ITEMS.map((item) =>
                  renderRow(
                    item.id,
                    item.label,
                    languageCounts[item.id] || 0,
                    criteria.includedLanguages.includes(item.id),
                    criteria.excludedLanguages.includes(item.id),
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedLanguages,
                        criteria.excludedLanguages,
                        item.id,
                        'include'
                      );
                      onChange({
                        ...criteria,
                        includedLanguages: next.included,
                        excludedLanguages: next.excluded,
                      });
                    },
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedLanguages,
                        criteria.excludedLanguages,
                        item.id,
                        'exclude'
                      );
                      onChange({
                        ...criteria,
                        includedLanguages: next.included,
                        excludedLanguages: next.excluded,
                      });
                    }
                  )
                )}
              </div>
            )}
          </div>

          {/* 5. Narrow by Group Size */}
          <div className="bg-[#14121D] border border-white/8 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenGroupSizeSection((v) => !v)}
              aria-expanded={openGroupSizeSection}
              className="w-full px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-white hover:bg-white/[0.02]"
            >
              {openGroupSizeSection ? (
                <ChevronDown className="w-4 h-4 text-[#A5A1B8]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#A5A1B8]" />
              )}
              <span>Narrow by Group Size</span>
            </button>

            {openGroupSizeSection && (
              <div className="px-3.5 pb-3 border-t border-white/6 pt-2 space-y-1">
                {GROUP_SIZE_ITEMS.map((item) =>
                  renderRow(
                    item.id,
                    item.label,
                    groupSizeCounts[item.id] || 0,
                    criteria.includedGroupSizes.includes(item.id),
                    criteria.excludedGroupSizes.includes(item.id),
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedGroupSizes,
                        criteria.excludedGroupSizes,
                        item.id,
                        'include'
                      );
                      onChange({
                        ...criteria,
                        includedGroupSizes: next.included,
                        excludedGroupSizes: next.excluded,
                      });
                    },
                    () => {
                      const next = toggleIncludeExclude(
                        criteria.includedGroupSizes,
                        criteria.excludedGroupSizes,
                        item.id,
                        'exclude'
                      );
                      onChange({
                        ...criteria,
                        includedGroupSizes: next.included,
                        excludedGroupSizes: next.excluded,
                      });
                    },
                    item.desc
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="p-3.5 border-t border-white/8 bg-[#100E17] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTER_CRITERIA)}
            disabled={totalActive === 0}
            className="px-4 py-2 rounded-lg bg-[#14121D] hover:bg-[#1B1826] border border-white/10 text-xs font-medium text-[#D4D2E0] disabled:opacity-40"
          >
            Clear All
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors"
          >
            Show {resultCount} {resultCount === 1 ? 'Result' : 'Results'}
          </button>
        </div>
      </aside>
    </div>
  );
}
