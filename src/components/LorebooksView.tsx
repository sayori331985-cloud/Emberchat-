import { FormEvent, useEffect, useMemo, useState } from 'react';
import { BookOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Lorebook, LorebookEntry } from '../types';

interface LorebooksViewProps {
  mode: 'all' | 'mine';
  lorebooks: Lorebook[];
  openCreatorOnMount?: boolean;
  onConsumeCreatorTrigger?: () => void;
  onSaveLorebook: (lorebook: Lorebook) => void;
  onDeleteLorebook: (id: string) => void;
}

export function LorebooksView({
  mode,
  lorebooks,
  openCreatorOnMount,
  onConsumeCreatorTrigger,
  onSaveLorebook,
  onDeleteLorebook,
}: LorebooksViewProps) {
  const [search, setSearch] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [entries, setEntries] = useState<LorebookEntry[]>([
    { id: 'e1', keyword: '', content: '' },
  ]);

  const startCreate = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setEntries([{ id: `entry_${Date.now()}`, keyword: '', content: '' }]);
    setIsEditing(true);
  };

  useEffect(() => {
    if (openCreatorOnMount) {
      startCreate();
      onConsumeCreatorTrigger?.();
    }
  }, [openCreatorOnMount, onConsumeCreatorTrigger]);

  const startEdit = (lb: Lorebook) => {
    setEditingId(lb.id);
    setTitle(lb.title);
    setDescription(lb.description);
    setEntries(
      lb.entries.length > 0
        ? lb.entries
        : [{ id: `entry_${Date.now()}`, keyword: '', content: '' }]
    );
    setIsEditing(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lorebooks.filter((lb) => {
      if (mode === 'mine' && lb.isBuiltIn) return false;
      if (!q) return true;
      return (
        lb.title.toLowerCase().includes(q) ||
        lb.description.toLowerCase().includes(q) ||
        lb.entries.some(
          (e) =>
            e.keyword.toLowerCase().includes(q) || e.content.toLowerCase().includes(q)
        )
      );
    });
  }, [lorebooks, mode, search]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedEntries = entries
      .map((entry) => ({
        id: entry.id,
        keyword: entry.keyword.trim().slice(0, 80),
        content: entry.content.trim().slice(0, 500),
      }))
      .filter((entry) => entry.keyword && entry.content);

    if (!title.trim() || cleanedEntries.length === 0) return;

    onSaveLorebook({
      id: editingId || `lore_${Date.now().toString(36)}`,
      title: title.trim().slice(0, 80),
      description: description.trim().slice(0, 240),
      entries: cleanedEntries,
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
            {mode === 'mine' ? 'My Lorebooks' : 'Lorebooks'}
          </h1>
          <p className="text-sm text-[#A5A1B8]">
            World-building encyclopedias you can attach to any chat inside the Info drawer.
          </p>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Lorebook</span>
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#8B87A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search lorebooks or keywords..."
          aria-label="Search lorebooks"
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
              {editingId ? 'Edit Lorebook' : 'New Lorebook'}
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
              <label htmlFor="lore-title" className="block text-xs font-medium text-[#D4D2E0]">
                Title *
              </label>
              <input
                id="lore-title"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Crimson Harbor Syndicate"
                className="w-full px-3 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="lore-desc" className="block text-xs font-medium text-[#D4D2E0]">
                Description
              </label>
              <input
                id="lore-desc"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of this setting..."
                className="w-full px-3 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#D4D2E0]">Lore Entries *</span>
              <button
                type="button"
                onClick={() =>
                  setEntries((prev) => [
                    ...prev,
                    { id: `entry_${Date.now()}_${prev.length}`, keyword: '', content: '' },
                  ])
                }
                className="text-xs text-[#A78BFA] hover:text-white"
              >
                + Add Entry
              </button>
            </div>

            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-2 items-start bg-[#0B0A10] p-3 rounded-lg border border-white/8"
              >
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={entry.keyword}
                  onChange={(e) =>
                    setEntries((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, keyword: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Keyword / Location"
                  className="w-full px-2.5 py-1.5 bg-[#14121D] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                />
                <textarea
                  required
                  rows={2}
                  maxLength={500}
                  value={entry.content}
                  onChange={(e) =>
                    setEntries((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, content: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Lore details injected into context..."
                  className="w-full px-2.5 py-1.5 bg-[#14121D] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
                />
                {entries.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setEntries((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove entry"
                    className="p-1.5 text-[#736F8C] hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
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
              Save Lorebook
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="bg-[#14121D] border border-white/8 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#A5A1B8]">
            {mode === 'mine'
              ? 'You have not created any custom lorebooks yet.'
              : 'No lorebooks match your search.'}
          </p>
          <button
            type="button"
            onClick={startCreate}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white"
          >
            Create Lorebook
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((lb) => (
            <article
              key={lb.id}
              className="bg-[#14121D] border border-white/8 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#C4B5FD] shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-white truncate">
                        {lb.title}
                      </h3>
                      <p className="text-[11px] text-[#8B87A3]">
                        {lb.isBuiltIn ? 'Built-in' : 'Custom'} · {lb.entries.length}{' '}
                        {lb.entries.length === 1 ? 'entry' : 'entries'}
                      </p>
                    </div>
                  </div>

                  {!lb.isBuiltIn && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(lb)}
                        aria-label={`Edit ${lb.title}`}
                        className="p-1.5 rounded text-[#8B87A3] hover:text-white"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLorebook(lb.id)}
                        aria-label={`Delete ${lb.title}`}
                        className="p-1.5 rounded text-[#8B87A3] hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {lb.description && (
                  <p className="text-xs text-[#D4D2E0] leading-relaxed">{lb.description}</p>
                )}

                <div className="space-y-1.5 pt-2 border-t border-white/8">
                  {lb.entries.slice(0, 3).map((entry) => (
                    <div key={entry.id} className="text-xs text-[#A5A1B8]">
                      <span className="text-[#C4B5FD] font-medium">{entry.keyword}: </span>
                      <span>{entry.content}</span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
