import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { ArrowLeft, ImagePlus, Trash2, Wand2 } from 'lucide-react';
import {
  BotCategory,
  BotPov,
  CharacterBot,
  MotifType,
  ThemePalette,
} from '../types';
import {
  ADULT_KINK_TAG_SET,
  OFFICIAL_TAG_GROUPS,
  TagCategoryGroup,
} from '../lib/botFilterMeta';
import { CharacterPortrait } from './CharacterPortrait';

interface CreateBotViewProps {
  editingBot?: CharacterBot | null;
  isSignedIn: boolean;
  onSave: (
    draft: Omit<CharacterBot, 'id' | 'isBuiltIn' | 'chatCount' | 'creatorId' | 'creatorName'> & {
      id?: string;
    }
  ) => Promise<void>;
  onCancel: () => void;
}

const CATEGORIES: BotCategory[] = [
  'Fantasy',
  'Sci-Fi',
  'Mystery',
  'Drama',
  'Romance',
  'Slice of Life',
  'Mentors',
  'Comedy',
];

const POV_OPTIONS: BotPov[] = ['Any POV', 'Female POV', 'Male POV'];

const PALETTES: Array<{ id: ThemePalette; label: string; swatch: string }> = [
  { id: 'violet', label: 'Violet', swatch: 'bg-[#8B5CF6]' },
  { id: 'plum', label: 'Plum', swatch: 'bg-[#A855F7]' },
  { id: 'crimson', label: 'Rose', swatch: 'bg-[#C04A6C]' },
  { id: 'amber', label: 'Amber', swatch: 'bg-[#D98A3C]' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-[#34A87A]' },
  { id: 'slate', label: 'Slate', swatch: 'bg-[#7C7FA6]' },
];

const MOTIFS: Array<{ id: MotifType; label: string }> = [
  { id: 'flame', label: 'Flame' },
  { id: 'crown', label: 'Crown' },
  { id: 'compass', label: 'Compass' },
  { id: 'moon', label: 'Moon' },
  { id: 'quill', label: 'Quill' },
  { id: 'blade', label: 'Blade' },
];

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const targetW = 480;
        const targetH = 640;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable.'));
          return;
        }

        const scale = Math.max(targetW / img.width, targetH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (targetW - drawW) / 2;
        const dy = (targetH - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function CreateBotView({
  editingBot,
  isSignedIn,
  onSave,
  onCancel,
}: CreateBotViewProps) {
  const [name, setName] = useState(editingBot?.name ?? '');
  const [tagline, setTagline] = useState(editingBot?.tagline ?? '');
  const [category, setCategory] = useState<BotCategory>(editingBot?.category ?? 'Fantasy');
  const [pov, setPov] = useState<BotPov>(editingBot?.pov ?? 'Any POV');
  const [tagsText, setTagsText] = useState(editingBot?.tags.join(', ') ?? '');
  const [greeting, setGreeting] = useState(editingBot?.greeting ?? '');
  const [systemPrompt, setSystemPrompt] = useState(editingBot?.systemPrompt ?? '');
  const [scenario, setScenario] = useState(editingBot?.scenario ?? '');
  const [exampleDialogue, setExampleDialogue] = useState(editingBot?.exampleDialogue ?? '');
  const [avatarUrl, setAvatarUrl] = useState(editingBot?.avatarUrl ?? '');
  const [themePalette, setThemePalette] = useState<ThemePalette>(
    editingBot?.themePalette ?? 'violet'
  );
  const [motif, setMotif] = useState<MotifType>(editingBot?.motif ?? 'flame');
  const [isMature, setIsMature] = useState(editingBot?.isMature ?? false);
  const [isPublic, setIsPublic] = useState(editingBot?.isPublic ?? true);

  const [conceptInput, setConceptInput] = useState('');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTagGroup, setActiveTagGroup] = useState<TagCategoryGroup['id']>('genres');
  const [tagMenuFilter, setTagMenuFilter] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsedTags = tagsText
    .split(',')
    .map((t) => t.trim().replace(/^#+/, '').slice(0, 32))
    .filter(Boolean)
    .slice(0, 12);

  const toggleTropeTag = (trope: string) => {
    const exists = parsedTags.some((t) => t.toLowerCase() === trope.toLowerCase());
    if (exists) {
      setTagsText(
        parsedTags.filter((t) => t.toLowerCase() !== trope.toLowerCase()).join(', ')
      );
    } else if (parsedTags.length < 12) {
      setTagsText([...parsedTags, trope].join(', '));
      if (ADULT_KINK_TAG_SET.has(trope)) {
        setIsMature(true);
      }
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const res = await fetch('/api/bots/upload-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed.');
      if (data.url) {
        setAvatarUrl(data.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleEnhanceWithAI = async () => {
    if (!conceptInput.trim() || isEnhancing) return;
    setIsEnhancing(true);
    setError(null);
    try {
      const res = await fetch('/api/bots/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          concept: conceptInput.trim(),
          name: name.trim(),
          category,
          pov,
          isMature,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not draft character.');
      const draft = data.draft;
      if (draft) {
        if (draft.name) setName(String(draft.name).slice(0, 60));
        if (draft.tagline) setTagline(String(draft.tagline).slice(0, 180));
        if (Array.isArray(draft.tags)) setTagsText(draft.tags.slice(0, 12).join(', '));
        if (draft.greeting) setGreeting(String(draft.greeting).slice(0, 1500));
        if (draft.systemPrompt) setSystemPrompt(String(draft.systemPrompt).slice(0, 3000));
        if (draft.scenario) setScenario(String(draft.scenario).slice(0, 1500));
        if (draft.exampleDialogue) setExampleDialogue(String(draft.exampleDialogue).slice(0, 1500));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate draft.');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !tagline.trim() || !greeting.trim() || !systemPrompt.trim()) {
      setError('Please fill out Name, Tagline, Greeting, and Personality.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await onSave({
        id: editingBot?.id,
        name: name.trim().slice(0, 60),
        tagline: tagline.trim().slice(0, 180),
        category,
        pov,
        tags: parsedTags,
        greeting: greeting.trim().slice(0, 1500),
        systemPrompt: systemPrompt.trim().slice(0, 3000),
        scenario: scenario.trim().slice(0, 1500),
        exampleDialogue: exampleDialogue.trim().slice(0, 1500),
        avatarUrl: avatarUrl.trim().slice(0, 512) || undefined,
        themePalette,
        motif,
        isMature,
        isPublic,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save character.');
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="p-2 rounded-lg bg-[#14121D] hover:bg-[#1B1826] border border-white/10 text-[#A5A1B8] hover:text-white transition-colors"
          aria-label="Back to discover"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">
            {editingBot ? `Edit ${editingBot.name}` : 'Create Bot'}
          </h1>
          <p className="text-xs text-[#8B87A3]">
            {isSignedIn
              ? 'Saved to your account.'
              : 'Sign in to save and publish custom bots.'}
          </p>
        </div>
      </div>

      {!editingBot && (
        <div className="bg-[#14121D] border border-white/8 rounded-xl p-4 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD] shrink-0">
            <Wand2 className="w-4 h-4 text-[#8B5CF6]" />
            <span>AI Draft</span>
          </div>
          <input
            type="text"
            value={conceptInput}
            onChange={(e) => setConceptInput(e.target.value)}
            placeholder="Describe a bot concept in one line..."
            className="flex-1 px-3 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white placeholder-[#736F8C] focus:outline-none focus:border-[#8B5CF6]"
          />
          <button
            type="button"
            onClick={handleEnhanceWithAI}
            disabled={!conceptInput.trim() || isEnhancing}
            className="px-4 py-2 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-white/10 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isEnhancing ? 'Drafting...' : 'Auto-Fill'}
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="bot-name" className="block text-xs font-medium text-[#D4D2E0]">
                Name *
              </label>
              <input
                id="bot-name"
                type="text"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Character name"
                className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bot-category" className="block text-xs font-medium text-[#D4D2E0]">
                Category
              </label>
              <select
                id="bot-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as BotCategory)}
                className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bot-pov" className="block text-xs font-medium text-[#D4D2E0]">
                Target POV
              </label>
              <select
                id="bot-pov"
                value={pov}
                onChange={(e) => setPov(e.target.value as BotPov)}
                className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                {POV_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p === 'Male POV'
                      ? 'Male POV (Girl bot for Boys)'
                      : p === 'Female POV'
                        ? 'Female POV (Boy bot for Girls)'
                        : 'Any POV (Open)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bot-tagline" className="block text-xs font-medium text-[#D4D2E0]">
              Tagline *
            </label>
            <input
              id="bot-tagline"
              type="text"
              required
              maxLength={180}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Short one-line description"
              className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="bot-tags" className="block text-xs font-medium text-[#D4D2E0]">
                Official Discovery Tags (up to 12)
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#C4B5FD]">
                {parsedTags.length}/12 selected
              </span>
            </div>

            <input
              id="bot-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Select up to 12 tags below or type comma-separated tags..."
              className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
            />

            <div className="bg-[#14121D] border border-white/8 rounded-xl p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {OFFICIAL_TAG_GROUPS.map((grp) => (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => setActiveTagGroup(grp.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        activeTagGroup === grp.id
                          ? 'bg-[#8B5CF6] text-white'
                          : 'bg-[#0B0A10] text-[#A5A1B8] hover:text-white border border-white/8'
                      }`}
                    >
                      {grp.label}
                    </button>
                  ))}
                </div>

                <input
                  type="search"
                  value={tagMenuFilter}
                  onChange={(e) => setTagMenuFilter(e.target.value)}
                  placeholder="Find a tag..."
                  aria-label="Filter official tags"
                  className="px-2.5 py-1 bg-[#0B0A10] border border-white/10 rounded text-xs text-white placeholder-[#736F8C] focus:outline-none focus:border-[#8B5CF6] w-full sm:w-40"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                {(tagMenuFilter.trim()
                  ? Array.from(new Set(OFFICIAL_TAG_GROUPS.flatMap((g) => g.tags))).filter((t) => {
                      const q = tagMenuFilter.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '');
                      return t.toLowerCase().replace(/\s+/g, '').includes(q);
                    })
                  : OFFICIAL_TAG_GROUPS.find((g) => g.id === activeTagGroup)?.tags ?? []
                ).map((tag) => {
                  const active = parsedTags.some((t) => t.toLowerCase() === tag.toLowerCase());
                  const atLimit = !active && parsedTags.length >= 12;
                  return (
                    <button
                      key={tag}
                      type="button"
                      disabled={atLimit}
                      onClick={() => toggleTropeTag(tag)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#8B5CF6]/25 border-[#8B5CF6]/70 text-white'
                          : 'bg-[#0B0A10] border-white/8 text-[#A5A1B8] hover:text-white disabled:opacity-35'
                      }`}
                    >
                      {active ? '✓ #' : '#'}{tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bot-greeting" className="block text-xs font-medium text-[#D4D2E0]">
              Greeting *
            </label>
            <textarea
              id="bot-greeting"
              required
              rows={3}
              maxLength={1500}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              placeholder="First message the bot sends..."
              className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bot-system" className="block text-xs font-medium text-[#D4D2E0]">
              Personality & Instructions *
            </label>
            <textarea
              id="bot-system"
              required
              rows={4}
              maxLength={3000}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="How the character thinks, talks, and acts..."
              className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="bot-scenario" className="block text-xs font-medium text-[#D4D2E0]">
                Scenario
              </label>
              <textarea
                id="bot-scenario"
                rows={3}
                maxLength={1500}
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                placeholder="Optional setting..."
                className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bot-example" className="block text-xs font-medium text-[#D4D2E0]">
                Example Dialogue
              </label>
              <textarea
                id="bot-example"
                rows={3}
                maxLength={1500}
                value={exampleDialogue}
                onChange={(e) => setExampleDialogue(e.target.value)}
                placeholder="Optional sample lines..."
                className="w-full px-3.5 py-2.5 bg-[#14121D] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/8">
            <div className="flex flex-wrap items-center gap-5">
              <label className="flex items-center gap-2 text-xs text-[#D4D2E0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isMature}
                  onChange={(e) => setIsMature(e.target.checked)}
                  className="w-4 h-4 accent-[#8B5CF6]"
                />
                <span>NSFW / Mature (18+)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-[#D4D2E0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 accent-[#8B5CF6]"
                />
                <span>Public Bot</span>
              </label>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-lg bg-[#14121D] hover:bg-[#1B1826] border border-white/10 text-xs font-medium text-[#D4D2E0] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : editingBot ? 'Save Bot' : 'Create Bot'}
              </button>
            </div>
          </div>
        </form>

        {/* Right Portrait Upload & Preview */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-[#14121D] border border-white/8 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white">Bot Portrait</h2>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="inline-flex items-center gap-1 text-xs text-[#A5A1B8] hover:text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="aspect-[3/4] w-full rounded-xl overflow-hidden relative border border-white/10">
              <CharacterPortrait
                name={name || 'New Bot'}
                avatarUrl={avatarUrl || undefined}
                themePalette={themePalette}
                motif={motif}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A10] via-[#0B0A10]/45 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 space-y-1">
                <h3 className="font-display text-base font-semibold text-white truncate">
                  {name || 'Untitled Bot'}
                </h3>
                <p className="text-[11px] text-[#C4B5FD]">
                  {category} · {pov}
                  {isMature ? ' · 18+' : ''}
                </p>
                <p className="text-xs text-[#D4D2E0] line-clamp-2">
                  {tagline || 'Tagline preview...'}
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingImage}
              className="w-full py-2.5 px-3 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-[#8B5CF6]/40 text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4 text-[#A78BFA]" />
              <span>{isUploadingImage ? 'Uploading Image...' : 'Upload Portrait Image'}</span>
            </button>

            {!avatarUrl && (
              <>
                <div className="space-y-1.5 pt-1">
                  <span className="block text-xs text-[#A5A1B8]">Fallback Theme</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PALETTES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setThemePalette(p.id)}
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs transition-colors ${
                          themePalette === p.id
                            ? 'border-[#8B5CF6] bg-[#1B1826] text-white'
                            : 'border-white/10 bg-[#0B0A10] text-[#A5A1B8] hover:text-white'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${p.swatch}`} />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-[#A5A1B8]">Emblem</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MOTIFS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMotif(m.id)}
                        className={`px-2 py-1.5 rounded-lg border text-xs transition-colors ${
                          motif === m.id
                            ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                            : 'border-white/10 bg-[#0B0A10] text-[#A5A1B8] hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
