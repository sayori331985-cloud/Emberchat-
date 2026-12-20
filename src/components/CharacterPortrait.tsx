import { useState } from 'react';
import { Compass, Crown, Flame, Moon, Feather, Sword } from 'lucide-react';
import { MotifType, ThemePalette } from '../types';

interface CharacterPortraitProps {
  name: string;
  avatarUrl?: string;
  themePalette: ThemePalette;
  motif: MotifType;
  className?: string;
}

const PALETTE_STYLES: Record<
  ThemePalette,
  { bg: string; glow: string; stroke: string; accent: string }
> = {
  violet: {
    bg: 'from-[#22143B] via-[#151024] to-[#0B0A10]',
    glow: 'bg-[#8B5CF6]/25',
    stroke: 'text-[#C4B5FD]',
    accent: '#8B5CF6',
  },
  plum: {
    bg: 'from-[#2E132B] via-[#190E1B] to-[#0B0A10]',
    glow: 'bg-[#A855F7]/25',
    stroke: 'text-[#D8B4FE]',
    accent: '#A855F7',
  },
  crimson: {
    bg: 'from-[#2A101A] via-[#170D14] to-[#0B0A10]',
    glow: 'bg-[#C04A6C]/25',
    stroke: 'text-[#E9A3B8]',
    accent: '#C04A6C',
  },
  amber: {
    bg: 'from-[#291C12] via-[#17120F] to-[#0B0A10]',
    glow: 'bg-[#D98A3C]/22',
    stroke: 'text-[#EAB06E]',
    accent: '#D98A3C',
  },
  emerald: {
    bg: 'from-[#0E241E] via-[#0D1615] to-[#0B0A10]',
    glow: 'bg-[#34A87A]/22',
    stroke: 'text-[#6CD4A8]',
    accent: '#34A87A',
  },
  slate: {
    bg: 'from-[#1B1D29] via-[#13141C] to-[#0B0A10]',
    glow: 'bg-[#7C7FA6]/22',
    stroke: 'text-[#CBD5E1]',
    accent: '#7C7FA6',
  },
};

function MotifGlyph({ motif, className }: { motif: MotifType; className?: string }) {
  switch (motif) {
    case 'crown':
      return <Crown className={className} strokeWidth={1.35} />;
    case 'compass':
      return <Compass className={className} strokeWidth={1.35} />;
    case 'flame':
      return <Flame className={className} strokeWidth={1.35} />;
    case 'moon':
      return <Moon className={className} strokeWidth={1.35} />;
    case 'quill':
      return <Feather className={className} strokeWidth={1.35} />;
    case 'blade':
      return <Sword className={className} strokeWidth={1.35} />;
  }
}

export function CharacterPortrait({
  name,
  avatarUrl,
  themePalette,
  motif,
  className = '',
}: CharacterPortraitProps) {
  const [imgError, setImgError] = useState(false);
  const style = PALETTE_STYLES[themePalette] ?? PALETTE_STYLES.violet;

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={`Portrait of ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`w-full h-full object-cover object-top ${className}`}
      />
    );
  }

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${style.bg} select-none ${className}`}
    >
      <div
        className={`absolute -top-10 -right-10 w-44 h-44 rounded-full blur-3xl ${style.glow}`}
      />
      <div
        className={`absolute bottom-8 -left-12 w-40 h-40 rounded-full blur-3xl ${style.glow} opacity-60`}
      />

      <svg
        viewBox="0 0 300 400"
        className="absolute inset-0 w-full h-full opacity-25"
        aria-hidden="true"
      >
        <circle
          cx="150"
          cy="165"
          r="88"
          fill="none"
          stroke={style.accent}
          strokeWidth="0.75"
          strokeDasharray="3 5"
        />
        <circle
          cx="150"
          cy="165"
          r="64"
          fill="none"
          stroke={style.accent}
          strokeWidth="0.75"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center justify-center h-full pb-12">
        <div
          className={`flex items-center justify-center w-14 h-14 rounded-full border border-white/10 bg-black/30 mb-2.5 ${style.stroke}`}
        >
          <MotifGlyph motif={motif} className="w-6 h-6" />
        </div>
        <span className="font-display text-xl font-semibold tracking-wider text-white/85">
          {initials}
        </span>
      </div>
    </div>
  );
}
