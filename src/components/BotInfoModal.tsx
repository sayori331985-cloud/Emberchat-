import { Heart, MessageSquare, ThumbsUp, X } from 'lucide-react';
import { CharacterBot } from '../types';
import { CharacterPortrait } from './CharacterPortrait';

interface BotInfoModalProps {
  bot: CharacterBot | null;
  isFavorite: boolean;
  isLiked: boolean;
  onClose: () => void;
  onStartChat: (bot: CharacterBot) => void;
  onToggleFavorite: (botId: string) => void;
  onToggleLike: (botId: string) => void;
}

function estimateTokens(bot: CharacterBot): number {
  const chars =
    (bot.systemPrompt?.length || 0) +
    (bot.scenario?.length || 0) +
    (bot.greeting?.length || 0) +
    (bot.exampleDialogue?.length || 0);
  return Math.max(120, Math.round(chars / 4));
}

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function BotInfoModal({
  bot,
  isFavorite,
  isLiked,
  onClose,
  onStartChat,
  onToggleFavorite,
  onToggleLike,
}: BotInfoModalProps) {
  if (!bot) return null;

  const baseRating = 84 + (bot.name.charCodeAt(0) % 14);
  const displayRating = Math.min(99, baseRating + (isLiked ? 1 : 0));
  const tokens = estimateTokens(bot);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${bot.name} character details`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] bg-[#100E18] border border-white/[0.12] rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Hero */}
        <div className="relative h-56 sm:h-64 w-full shrink-0 bg-[#08070D]">
          <CharacterPortrait
            name={bot.name}
            avatarUrl={bot.avatarUrl}
            themePalette={bot.themePalette}
            motif={bot.motif}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#100E18] via-[#100E18]/50 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close character details"
            className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3 left-5 right-5 space-y-1">
            <h2 className="font-display text-2xl font-semibold text-white truncate">
              {bot.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#C4B5FD]">
              <span>@{bot.creatorName.replace(/\s+/g, '').toLowerCase()}</span>
              <span aria-hidden="true">·</span>
              <span>{bot.category}</span>
              <span aria-hidden="true">·</span>
              <span>{bot.pov}</span>
              {bot.isMature && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E9A3B8] font-medium">NSFW (18+)</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Details */}
        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          <p className="text-[#E6E4F0] leading-relaxed">{bot.tagline}</p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#C4B5FD]">
            {bot.tags.map((tag) => (
              <span key={tag}>#{tag.replace(/^#+/, '').replace(/\s+/g, '')}</span>
            ))}
          </div>

          <div className="flex items-center gap-5 py-2.5 border-y border-white/8 text-xs text-[#A5A1B8] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#A78BFA]" />
              {formatCount(bot.chatCount)} chats
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ThumbsUp className="w-3.5 h-3.5 text-[#A78BFA]" />
              {displayRating}% positive
            </span>
            <span>{tokens} tokens</span>
          </div>

          {bot.scenario && (
            <div className="space-y-1">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#8B87A3]">
                Scenario
              </h3>
              <p className="text-xs text-[#D4D2E0] leading-relaxed">{bot.scenario}</p>
            </div>
          )}

          <div className="space-y-1.5">
            <h3 className="text-xs font-medium uppercase tracking-wider text-[#8B87A3]">
              Opening Greeting
            </h3>
            <div className="p-3.5 rounded-xl bg-[#08070D] border border-white/[0.08] text-xs text-[#D4D2E0] leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
              {bot.greeting}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/[0.08] bg-[#0C0A13] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(bot.id)}
              aria-label={isFavorite ? 'Remove favorite' : 'Add to favorites'}
              className={`h-10 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                isFavorite
                  ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/60 text-white'
                  : 'bg-[#14121D] border-white/10 text-[#A5A1B8] hover:text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#8B5CF6] text-[#8B5CF6]' : ''}`} />
              <span>{isFavorite ? 'Favorited' : 'Favorite'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleLike(bot.id)}
              aria-label={isLiked ? 'Unlike character' : 'Like character'}
              className={`h-10 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                isLiked
                  ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/60 text-white'
                  : 'bg-[#14121D] border-white/10 text-[#A5A1B8] hover:text-white'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${isLiked ? 'text-[#A78BFA]' : ''}`} />
              <span>{isLiked ? 'Liked' : 'Like'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartChat(bot);
            }}
            className="h-10 px-5 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            Start Chat
          </button>
        </div>
      </div>
    </div>
  );
}
