import { FormEvent, useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { UserPersona } from '../types';

interface PersonaViewProps {
  persona: UserPersona;
  savedPersonas: UserPersona[];
  openNewOnMount?: boolean;
  onConsumeNewTrigger?: () => void;
  onSelectPersona: (persona: UserPersona) => Promise<void>;
  onSave: (persona: UserPersona) => Promise<void>;
  onDeletePersona: (id: string) => void;
  onBack: () => void;
}

const PRESETS: UserPersona[] = [
  {
    id: 'preset_traveler',
    name: 'Traveler',
    bio: 'An observant wanderer who speaks little, notices every detail, and prefers listening before acting.',
  },
  {
    id: 'preset_alex',
    name: 'Alex Vance',
    bio: 'A resourceful investigative journalist carrying a worn press badge, sharp instincts, and too much curiosity.',
  },
  {
    id: 'preset_sora',
    name: 'Sora Sato',
    bio: 'A quiet night-shift robotics technician with grease-stained cuffs and a dry sense of humor.',
  },
  {
    id: 'preset_rowan',
    name: 'Lady Rowan',
    bio: 'An exiled diplomat accustomed to courtly wit, velvet cloaks, and reading hidden agendas across a room.',
  },
];

export function PersonaView({
  persona,
  savedPersonas,
  openNewOnMount,
  onConsumeNewTrigger,
  onSelectPersona,
  onSave,
  onDeletePersona,
  onBack,
}: PersonaViewProps) {
  const [editingId, setEditingId] = useState<string | undefined>(persona.id);
  const [name, setName] = useState(persona.name);
  const [bio, setBio] = useState(persona.bio);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (openNewOnMount) {
      setEditingId(undefined);
      setName('');
      setBio('');
      onConsumeNewTrigger?.();
    }
  }, [openNewOnMount, onConsumeNewTrigger]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const nextId = editingId || `persona_${Date.now().toString(36)}`;
      const payload: UserPersona = {
        id: nextId,
        name: name.trim().slice(0, 60) || 'Traveler',
        bio: bio.trim().slice(0, 1000),
      };
      setEditingId(nextId);
      await onSave(payload);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold text-white">My Personas</h1>
          <p className="text-sm text-[#A5A1B8]">
            Create and switch between custom personas that bots recognize in conversation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingId(undefined);
            setName('');
            setBio('');
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New Persona</span>
        </button>
      </div>

      {/* Saved Personas */}
      {savedPersonas.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-medium text-[#8B87A3]">Saved Personas</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {savedPersonas.map((p) => {
              const isActive =
                (p.id && p.id === persona.id) ||
                (!p.id && p.name === persona.name && p.bio === persona.bio);
              return (
                <div
                  key={p.id || p.name}
                  onClick={() => {
                    setEditingId(p.id);
                    setName(p.name);
                    setBio(p.bio);
                    onSelectPersona(p);
                  }}
                  className={`flex items-start justify-between gap-2 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#1B1826] border-[#8B5CF6]'
                      : 'bg-[#14121D] border-white/8 hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white truncate">{p.name}</span>
                      {isActive && (
                        <span className="text-[11px] text-[#C4B5FD]">Active</span>
                      )}
                    </div>
                    <p className="text-xs text-[#8B87A3] line-clamp-2 mt-0.5">{p.bio}</p>
                  </div>
                  {p.id && savedPersonas.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePersona(p.id!);
                      }}
                      aria-label={`Delete ${p.name}`}
                      className="p-1 text-[#736F8C] hover:text-red-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Presets */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-[#8B87A3]">Quick Presets</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                setEditingId(undefined);
                setName(preset.name);
                setBio(preset.bio);
              }}
              className="text-left p-3 rounded-xl bg-[#14121D] hover:bg-[#1B1826] border border-white/8 hover:border-[#8B5CF6]/50 transition-colors"
            >
              <span className="block text-xs font-medium text-white truncate">{preset.name}</span>
              <span className="block text-[11px] text-[#8B87A3] line-clamp-1 mt-0.5">
                Load preset
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Persona Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#14121D] border border-white/8 rounded-xl p-5 space-y-4"
      >
        <div className="space-y-1.5">
          <label htmlFor="persona-name" className="block text-xs font-medium text-[#D4D2E0]">
            Display Name *
          </label>
          <input
            id="persona-name"
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="How should bots call you?"
            className="w-full px-3.5 py-2.5 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="persona-bio" className="block text-xs font-medium text-[#D4D2E0]">
            Background & Vibe
          </label>
          <textarea
            id="persona-bio"
            rows={4}
            maxLength={1000}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe your character appearance or role..."
            className="w-full px-3.5 py-2.5 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-white/10 text-xs font-medium text-[#D4D2E0] transition-colors"
          >
            Back
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors disabled:opacity-50"
          >
            {saved ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved & Active</span>
              </>
            ) : (
              <span>{isSaving ? 'Saving...' : 'Save & Activate Persona'}</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
