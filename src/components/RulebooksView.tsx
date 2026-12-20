import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, ScrollText, Search, Trash2, X } from 'lucide-react';
import { Rulebook } from '../types';

interface RulebooksViewProps {
  mode: 'all' | 'mine';
  rulebooks: Rulebook[];
  openCreatorOnMount?: boolean;
  onConsumeCreatorTrigger?: () => void;
  onSaveRulebook: (rulebook: Rulebook) => void;
  onDeleteRulebook: (id: string) => void;
}

export function RulebooksView({
  mode,
  rulebooks,
  openCreatorOnMount,
  onConsumeCreatorTrigger,
  onSaveRulebook,
  onDeleteRulebook,
}: RulebooksViewProps) {
  const [search, setSearch] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rulesText, setRulesText] = useState('');

  const startCreate = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setRulesText('');
    setIsEditing(true);
  };

  useEffect(() => {
    if (openCreatorOnMount) {
      startCreate();
      onConsumeCreatorTrigger?.();
    }
  }, [openCreatorOnMount, onConsumeCreatorTrigger]);

  const startEdit = (rb: Rulebook) => {
    setEditingId(rb.id);
    setTitle(rb.title);
    setDescription(rb.description);
    setRulesText(rb.rulesText);
    setIsEditing(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rulebooks.filter((rb) => {
      if (mode === 'mine' && rb.isBuiltIn) return false;
      if (!q) return true;
      return (
        rb.title.toLowerCase().includes(q) ||
        rb.description.toLowerCase().includes(q) ||
        rb.rulesText.toLowerCase().includes(q)
      );
    });
  }, [rulebooks, mode, search]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rulesText.trim()) return;
    onSaveRulebook({
      id: editingId || `rule_${Date.now().toString(36)}`,
      title: title.trim().slice(0, 80),
      description: description.trim().slice(0, 240),
      rulesText: rulesText.trim().slice(0, 1200),
      isBuiltIn: false,
      createdAtMs: Date.now(),
    });
    setIsEditing(false);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold text-white">
            {mode === 'mine' ? 'My Rulebooks' : 'Rulebooks'}
          </h1>
          <p className="text-sm text-[#A5A1B8]">
            Writing style, pacing, and continuity instructions you can toggle inside any chat.
          </p>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Rulebook</span>
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#8B87A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search rulebooks..."
          aria-label="Search rulebooks"
          className="w-full pl-10 pr-4 py-2 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white placeholder-[#736F8C] focus:outline-none focus:border-[#8B5CF6]"
        />
      </div>

      {isEditing && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#14121D] border border-[#8B5CF6]/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              {editingId ? 'Edit Rulebook' : 'New Rulebook'}
            </h2>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="p-1.5 rounded-lg text-[#A5A1B8] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="rule-title" className="block text-xs font-medium text-[#D4D2E0]">
                Title *
              </label>
              <input
                id="rule-title"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. First-Person Present Tense"
                className="w-full px-3 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rule-desc" className="block text-xs font-medium text-[#D4D2E0]">
                Summary
              </label>
              <input
                id="rule-desc"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of what this rulebook enforces..."
                className="w-full px-3 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="rule-text" className="block text-xs font-medium text-[#D4D2E0]">
              Behavior & Formatting Instructions *
            </label>
            <textarea
              id="rule-text"
              required
              rows={4}
              maxLength={1200}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              placeholder="Write explicit instructions injected into the AI prompt..."
              className="w-full px-3 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-lg bg-[#1B1826] border border-white/10 text-xs font-medium text-[#D4D2E0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white"
            >
              Save Rulebook
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="bg-[#14121D] border border-white/8 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#A5A1B8]">
            {mode === 'mine'
              ? 'You have not created any custom rulebooks yet.'
              : 'No rulebooks match your search.'}
          </p>
          <button
            type="button"
            onClick={startCreate}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white"
          >
            Create Rulebook
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rb) => (
            <article
              key={rb.id}
              className="bg-[#14121D] border border-white/8 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#C4B5FD] shrink-0">
                    <ScrollText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-white truncate">
                      {rb.title}
                    </h3>
                    <p className="text-[11px] text-[#8B87A3]">
                      {rb.isBuiltIn ? 'Built-in' : 'Custom Rulebook'}
                    </p>
                  </div>
                </div>

                {!rb.isBuiltIn && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(rb)}
                      aria-label={`Edit ${rb.title}`}
                      className="p-1.5 rounded text-[#8B87A3] hover:text-white"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRulebook(rb.id)}
                      aria-label={`Delete ${rb.title}`}
                      className="p-1.5 rounded text-[#8B87A3] hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {rb.description && (
                <p className="text-xs text-[#D4D2E0] leading-relaxed">{rb.description}</p>
              )}

              <p className="text-xs text-[#A5A1B8] bg-[#0B0A10] border border-white/6 rounded-lg p-3 leading-relaxed">
                {rb.rulesText}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
