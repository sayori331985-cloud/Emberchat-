import { useMemo, useState } from 'react';
import { Info, MessageSquare, ThumbsUp, Trophy } from 'lucide-react';
import { BotCategory, CharacterBot } from '../types';
import { CharacterPortrait } from './CharacterPortrait';

interface LeaderboardViewProps {
  bots: CharacterBot[];
  likedIds: string[];
  showMature: boolean;
  onStartChat: (bot: CharacterBot) => void;
  onInspectBot: (bot: CharacterBot) => void;
}

const CATEGORIES: Array<'All' | BotCategory> = [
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

export function LeaderboardView({
  bots,
  likedIds,
  showMature,
  onStartChat,
  onInspectBot,
}: LeaderboardViewProps) {
  const [category, setCategory] = useState<'All' | BotCategory>('All');

  const ranked = useMemo(() => {
    return bots
      .filter((b) => (showMature || !b.isMature) && (category === 'All' || b.category === category))
      .sort((a, b) => b.chatCount - a.chatCount)
      .slice(0, 30);
  }, [bots, showMature, category]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 flex items-center justify-center text-[#C4B5FD]">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">Leaderboard</h1>
            <p className="text-sm text-[#A5A1B8]">
              Most-chatted AI characters across Emberchat.
            </p>
          </div>
        </div>

        <select
          aria-label="Filter leaderboard by category"
          value={category}
          onChange={(e) => setCategory(e.target.value as 'All' | BotCategory)}
          className="px-3 py-2 bg-[#14121D] border border-white/10 rounded-lg text-xs font-medium text-[#E6E4F0] focus:outline-none focus:border-[#8B5CF6]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-[#14121D] border border-white/8 rounded-xl divide-y divide-white/8">
        {ranked.map((bot, idx) => {
          const isLiked = likedIds.includes(bot.id);
          const likePct = Math.min(
            99,
            84 + (bot.name.charCodeAt(0) % 14) + (isLiked ? 1 : 0)
          );
          return (
            <div
              key={bot.id}
              onClick={() => onStartChat(bot)}
              className="flex items-center justify-between gap-3 p-3.5 sm:px-5 hover:bg-white/[0.03] cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`w-7 text-center font-mono text-sm font-semibold tabular-nums shrink-0 ${
                    idx < 3 ? 'text-[#C4B5FD]' : 'text-[#736F8C]'
                  }`}
                >
                  #{idx + 1}
                </span>

                <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-white/10">
                  <CharacterPortrait
                    name={bot.name}
                    avatarUrl={bot.avatarUrl}
                    themePalette={bot.themePalette}
                    motif={bot.motif}
                  />
                </div>

                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-base font-semibold text-white truncate">
                    {bot.name}
                  </h3>
                  <p className="text-xs text-[#8B87A3] truncate">
                    {bot.category} · {bot.pov}
                    {bot.isMature ? ' · NSFW' : ''}
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-4 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="hidden sm:flex items-center gap-4 text-xs text-[#A5A1B8] font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5" />
                    {formatCount(bot.chatCount)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ThumbsUp className="w-3.5 h-3.5" />
                    {likePct}%
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectBot(bot)}
                  aria-label={`Inspect ${bot.name}`}
                  className="p-2 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-white/10 text-[#C4B5FD]"
                >
                  <Info className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartChat(bot)}
                  className="px-3.5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white whitespace-nowrap shrink-0"
                >
                  Chat
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
