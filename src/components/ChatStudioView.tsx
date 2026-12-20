import { Fragment, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Coins,
  Command,
  Copy,
  Cpu,
  Globe,
  Heart,
  ImagePlus,
  Lightbulb,
  List,
  Lock,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  MoreHorizontal,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  ScrollText,
  Send,
  Share2,
  SlidersHorizontal,
  Sparkles,
  ThumbsUp,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  CharacterBot,
  ChatMessage,
  ChatSession,
  Lorebook,
  ResponseStyle,
  Rulebook,
  UserPersona,
} from '../types';
import {
  AI_MODELS,
  AIModelId,
  DEFAULT_AI_MODEL_ID,
  getAIModelSpec,
} from '../lib/aiModels';
import { deriveBotFilterMeta } from '../lib/botFilterMeta';
import {
  ChatAppearanceSettings,
  GenerationSettings,
  VoiceSettings,
  loadChatAppearance,
  loadChatAttachments,
  loadGenerationSettings,
  loadVoiceSettings,
  saveChatAppearance,
  saveChatAttachments,
  saveGenerationSettings,
  saveVoiceSettings,
} from '../lib/workspaceStorage';
import { CharacterPortrait } from './CharacterPortrait';

interface ChatStudioViewProps {
  userId?: string;
  bots: CharacterBot[];
  sessions: ChatSession[];
  activeSession: ChatSession | null;
  activeBot: CharacterBot | null;
  messages: ChatMessage[];
  persona: UserPersona;
  savedPersonas: UserPersona[];
  lorebooks: Lorebook[];
  rulebooks: Rulebook[];
  isFavorite: boolean;
  isLiked: boolean;
  isLoadingMessages: boolean;
  selectedModelId: AIModelId;
  tokenBalance: number;
  modelAvailability: Record<string, boolean>;
  onSelectModel: (modelId: AIModelId) => void;
  onDeductModelTokens: (
    modelId: AIModelId,
    modelName: string,
    tokenCost: number
  ) => Promise<{ ok: boolean; fellBackToDefault?: boolean }>;
  onOpenPlans: () => void;
  onSelectSession: (session: ChatSession) => void;
  onStartNewChat: (bot: CharacterBot) => void;
  onDeleteSession: (sessionId: string) => void;
  onAppendMessage: (role: 'user' | 'model', content: string) => Promise<void>;
  onUpdateMessage: (messageId: string, content: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onUpdateMemory: (memoryNote: string) => Promise<void>;
  onToggleFavorite: (botId: string) => void;
  onToggleLike: (botId: string) => void;
  onSelectPersona: (persona: UserPersona) => void;
  onBlockCreator: (creatorName: string) => void;
  onBackToDiscover: () => void;
  onOpenPersonaSettings: () => void;
}

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function renderFormattedLine(
  text: string,
  actionClass: string
) {
  const tokens = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\(OOC:[^)\n]+\))/gi);
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className={`${actionClass} italic font-normal`}>
          {part.slice(1, -1)}
        </em>
      );
    }
    if (/^\(OOC:/i.test(part) && part.endsWith(')')) {
      return (
        <span key={idx} className="text-xs text-[#9E99B5] font-mono">
          {part}
        </span>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function renderRoleplayContent(
  content: string,
  actionColor: ChatAppearanceSettings['actionColor']
) {
  const actionClass =
    actionColor === 'cyan'
      ? 'text-sky-300'
      : actionColor === 'rose'
        ? 'text-rose-300'
        : 'text-[#C4B5FD]';

  const lines = content.split('\n');
  return lines.map((line, i) => (
    <Fragment key={i}>
      {renderFormattedLine(line, actionClass)}
      {i < lines.length - 1 && <br />}
    </Fragment>
  ));
}

function formatRelativeTime(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

function formatCreatorHandle(name: string): string {
  return `@${name.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'creator'}`;
}

export function ChatStudioView({
  userId,
  bots,
  sessions,
  activeSession,
  activeBot,
  messages,
  persona,
  savedPersonas,
  lorebooks,
  rulebooks,
  isFavorite,
  isLiked,
  isLoadingMessages,
  selectedModelId,
  tokenBalance,
  modelAvailability,
  onSelectModel,
  onDeductModelTokens,
  onOpenPlans,
  onSelectSession,
  onStartNewChat,
  onDeleteSession,
  onAppendMessage,
  onUpdateMessage,
  onDeleteMessage,
  onUpdateMemory,
  onToggleFavorite,
  onToggleLike,
  onSelectPersona,
  onBlockCreator,
  onBackToDiscover,
  onOpenPersonaSettings,
}: ChatStudioViewProps) {
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [showDossier, setShowDossier] = useState(false);
  const [showDesktopThreads, setShowDesktopThreads] = useState(true);
  const [showMobileThreads, setShowMobileThreads] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState(activeSession?.memoryNote ?? '');
  const [memorySavedNotice, setMemorySavedNotice] = useState(false);
  const [attachedLorebookIds, setAttachedLorebookIds] = useState<string[]>([]);
  const [attachedRulebookIds, setAttachedRulebookIds] = useState<string[]>([]);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  // Screenshot-inspired menus, tools & settings
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);
  const [showPersonaMenu, setShowPersonaMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [openMessageMenuId, setOpenMessageMenuId] = useState<string | null>(null);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [attachedImage, setAttachedImage] = useState<{
    name: string;
    dataUrl: string;
  } | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const [activeSettingsModal, setActiveSettingsModal] = useState<
    null | 'appearance' | 'generation' | 'voice'
  >(null);

  const [appearance, setAppearance] = useState<ChatAppearanceSettings>(() =>
    loadChatAppearance(userId)
  );
  const [generationSettings, setGenerationSettings] = useState<GenerationSettings>(() =>
    loadGenerationSettings(userId)
  );
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() =>
    loadVoiceSettings(userId)
  );

  const feedEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const dossierRef = useRef<HTMLElement>(null);

  const showToast = (text: string) => {
    setToastText(text);
    setTimeout(() => {
      setToastText((prev) => (prev === text ? null : prev));
    }, 2600);
  };

  useEffect(() => {
    setAppearance(loadChatAppearance(userId));
    setGenerationSettings(loadGenerationSettings(userId));
    setVoiceSettings(loadVoiceSettings(userId));
  }, [userId]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, [activeSession?.id]);

  useEffect(() => {
    setMemoryDraft(activeSession?.memoryNote ?? '');
    setSuggestions([]);
    setStreamError(null);
    setAttachedImage(null);
    if (activeSession?.id) {
      const saved = loadChatAttachments(activeSession.id);
      setAttachedLorebookIds(saved.lorebookIds);
      setAttachedRulebookIds(saved.rulebookIds);
    } else {
      setAttachedLorebookIds([]);
      setAttachedRulebookIds([]);
    }
  }, [activeSession?.id, activeSession?.memoryNote]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText]);

  const updateAppearance = (patch: Partial<ChatAppearanceSettings>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      saveChatAppearance(next, userId);
      return next;
    });
  };

  const updateGeneration = (patch: Partial<GenerationSettings>) => {
    setGenerationSettings((prev) => {
      const next = { ...prev, ...patch };
      saveGenerationSettings(next, userId);
      return next;
    });
  };

  const updateVoice = (patch: Partial<VoiceSettings>) => {
    setVoiceSettings((prev) => {
      const next = { ...prev, ...patch };
      saveVoiceSettings(next, userId);
      return next;
    });
  };

  const toggleLorebookAttachment = (id: string) => {
    if (!activeSession) return;
    const next = attachedLorebookIds.includes(id)
      ? attachedLorebookIds.filter((item) => item !== id)
      : [...attachedLorebookIds, id];
    setAttachedLorebookIds(next);
    saveChatAttachments(activeSession.id, next, attachedRulebookIds);
  };

  const toggleRulebookAttachment = (id: string) => {
    if (!activeSession) return;
    const next = attachedRulebookIds.includes(id)
      ? attachedRulebookIds.filter((item) => item !== id)
      : [...attachedRulebookIds, id];
    setAttachedRulebookIds(next);
    saveChatAttachments(activeSession.id, attachedLorebookIds, next);
  };

  const speakText = (msgId: string, rawText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !activeBot) return;
    window.speechSynthesis.cancel();
    if (speakingMsgId === msgId) {
      setSpeakingMsgId(null);
      return;
    }
    const cleanText = rawText.replace(/\*[^*\n]+\*/g, '').replace(/\s+/g, ' ').trim() || rawText;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const meta = deriveBotFilterMeta(activeBot);
    utterance.pitch = Math.max(0.5, Math.min(2, meta.voicePitch + voiceSettings.pitchOffset));
    utterance.rate = Math.max(0.6, Math.min(1.6, voiceSettings.rate));
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const streamReply = async (
    historyForModel: ChatMessage[],
    imagePayloadDataUrl?: string
  ) => {
    if (!activeBot) return;
    setIsStreaming(true);
    setStreamingText('');
    setStreamError(null);
    setSuggestions([]);

    const requestedSpec = getAIModelSpec(selectedModelId);
    const shouldFallback =
      requestedSpec.tokenCost > 0 && tokenBalance < requestedSpec.tokenCost;
    const modelToUse = shouldFallback
      ? getAIModelSpec(DEFAULT_AI_MODEL_ID)
      : requestedSpec;

    if (shouldFallback) {
      onSelectModel(DEFAULT_AI_MODEL_ID);
      showToast('Out of tokens — switched to Default Ember Standard (Free).');
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const loreEntries = lorebooks
      .filter((lb) => attachedLorebookIds.includes(lb.id))
      .flatMap((lb) => lb.entries.map((e) => ({ keyword: e.keyword, content: e.content })));

    const ruleTexts = rulebooks
      .filter((rb) => attachedRulebookIds.includes(rb.id))
      .map((rb) => `${rb.title}: ${rb.rulesText}`);

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          bot: {
            name: activeBot.name,
            tagline: activeBot.tagline,
            category: activeBot.category,
            pov: activeBot.pov,
            tags: activeBot.tags,
            systemPrompt: activeBot.systemPrompt,
            scenario: activeBot.scenario,
            exampleDialogue: activeBot.exampleDialogue,
            isMature: activeBot.isMature,
          },
          messages: historyForModel.map((m) => ({ role: m.role, content: m.content })),
          persona,
          memoryNote: memoryDraft,
          responseStyle: generationSettings.responseStyle,
          temperature: generationSettings.temperature,
          maxContextMessages: generationSettings.maxContextMessages,
          webSearch: webSearchEnabled,
          attachedImageDataUrl: imagePayloadDataUrl,
          loreEntries,
          ruleTexts,
          modelId: modelToUse.id,
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const parsed = JSON.parse(payloadStr) as {
              text?: string;
              done?: boolean;
              error?: string;
            };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.text) {
              accumulated += parsed.text;
              setStreamingText(accumulated);
            }
          } catch (e) {
            if (e instanceof Error && !e.message.includes('JSON')) {
              throw e;
            }
          }
        }
      }

      if (accumulated.trim()) {
        const finalReply = accumulated.trim();
        await onAppendMessage('model', finalReply);
        if (modelToUse.tokenCost > 0) {
          const deduction = await onDeductModelTokens(
            modelToUse.id,
            modelToUse.name,
            modelToUse.tokenCost
          );
          if (deduction.fellBackToDefault) {
            showToast('Token balance low — next reply uses Default Ember Standard.');
          }
        }
        if (voiceSettings.autoSpeak) {
          speakText('auto_latest', finalReply);
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setStreamError(err instanceof Error ? err.message : 'Unable to reach AI service.');
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      abortRef.current = null;
    }
  };

  const handleSend = async (overrideText?: string) => {
    const rawText = (overrideText ?? input).trim();
    const pendingImg = !overrideText ? attachedImage : null;
    if ((!rawText && !pendingImg) || isStreaming || !activeBot || !activeSession) return;

    const messageContent =
      rawText || `[Shared image: ${pendingImg?.name || 'photo'}]`;

    if (!overrideText) {
      setInput('');
      setAttachedImage(null);
    }

    const optimisticHistory: ChatMessage[] = [
      ...messages,
      { id: 'pending_user', role: 'user', content: messageContent, createdAtMs: Date.now() },
    ];
    await onAppendMessage('user', messageContent);
    await streamReply(optimisticHistory, pendingImg?.dataUrl);
  };

  const handleContinueScene = async () => {
    if (isStreaming || !activeBot || messages.length === 0) return;
    const continuationHistory: ChatMessage[] = [
      ...messages,
      {
        id: 'continue_prompt',
        role: 'user',
        content:
          '(OOC: Continue the scene seamlessly as your character from where the last message left off, advancing the moment naturally.)',
        createdAtMs: Date.now(),
      },
    ];
    await streamReply(continuationHistory);
  };

  const handleRegenerate = async () => {
    if (isStreaming || !activeBot || messages.length === 0) return;
    const last = messages[messages.length - 1];
    let baseHistory = messages;
    if (last.role === 'model' && messages.length > 1) {
      await onDeleteMessage(last.id);
      baseHistory = messages.slice(0, -1);
    }
    await streamReply(baseHistory);
  };

  const handleFetchSuggestions = async () => {
    if (!activeBot || isLoadingSuggestions || isStreaming) return;
    setIsLoadingSuggestions(true);
    setStreamError(null);
    try {
      const res = await fetch('/api/chat/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bot: { name: activeBot.name, tagline: activeBot.tagline },
          messages: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
          persona,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate suggestions.');
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
    } catch (err) {
      setStreamError(err instanceof Error ? err.message : 'Failed to load suggestions.');
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  const handleSaveMemory = async () => {
    await onUpdateMemory(memoryDraft);
    setMemorySavedNotice(true);
    setTimeout(() => setMemorySavedNotice(false), 2000);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const applyFormatSnippet = (prefix: string, suffix: string, fallbackInner = '') => {
    const el = textareaRef.current;
    if (!el) {
      setInput((prev) => `${prev}${prefix}${fallbackInner}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const selected = input.slice(start, end);
    const inner = selected || fallbackInner;
    const nextValue = `${input.slice(0, start)}${prefix}${inner}${suffix}${input.slice(end)}`;
    setInput(nextValue);

    const nextCursor = selected
      ? start + prefix.length + inner.length + suffix.length
      : start + prefix.length + fallbackInner.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleImagePicked = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Please select a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Image must be 2MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachedImage({ name: file.name, dataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice dictation is not supported in this browser.');
      return;
    }
    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      const firstResult = event.results?.[0]?.[0]?.transcript;
      if (firstResult) {
        setInput((prev) => (prev ? `${prev} ${firstResult}` : firstResult));
      }
    };
    rec.onerror = () => {
      setIsListening(false);
      showToast('Could not capture audio. Check microphone permissions.');
    };
    rec.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleShareBot = async () => {
    if (!activeBot) return;
    const shareSummary = `${activeBot.name} (${formatCreatorHandle(activeBot.creatorName)}) — ${activeBot.tagline}`;
    try {
      await navigator.clipboard.writeText(shareSummary);
      showToast('Character summary copied to clipboard.');
    } catch {
      showToast('Unable to access clipboard.');
    }
  };

  if (!activeSession || !activeBot) {
    return (
      <div className="max-w-md mx-auto px-6 py-20 text-center space-y-5">
        <h2 className="font-display text-2xl font-semibold text-white">No Active Chat</h2>
        <p className="text-sm text-[#A5A1B8]">
          Pick any bot from the directory to start a conversation.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onBackToDiscover}
            className="px-5 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-sm font-medium text-white transition-colors"
          >
            Browse Bots
          </button>
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectSession(sessions[0])}
              className="px-5 py-2.5 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-white/10 text-sm font-medium text-white transition-colors"
            >
              Resume Latest
            </button>
          )}
        </div>
      </div>
    );
  }

  const canvasBgClass =
    appearance.theme === 'midnight'
      ? 'bg-[#070912]'
      : appearance.theme === 'obsidian'
        ? 'bg-[#060608]'
        : 'bg-[#08070D]';

  const bubbleSizeClass =
    appearance.fontSize === 'sm'
      ? 'text-sm leading-relaxed'
      : appearance.fontSize === 'lg'
        ? 'text-base leading-[1.72]'
        : 'text-[15px] leading-[1.65]';

  const bubblePaddingClass = appearance.compactBubbles ? 'px-3.5 py-2.5' : 'px-4 py-3';

  const personaChoices: UserPersona[] =
    savedPersonas.length > 0 ? savedPersonas : [persona];

  return (
    <div className={`relative flex h-[calc(100vh-64px)] overflow-hidden ${canvasBgClass}`}>
      {/* Toast Notification */}
      {toastText && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1B1826] border border-[#8B5CF6]/45 text-xs font-medium text-white shadow-xl pointer-events-none">
          {toastText}
        </div>
      )}

      {/* Backdrop for dropdowns */}
      {(showOverflowMenu || showPersonaMenu || showModelMenu || showPlusMenu || openMessageMenuId) && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setShowOverflowMenu(false);
            setShowPersonaMenu(false);
            setShowModelMenu(false);
            setShowPlusMenu(false);
            setOpenMessageMenuId(null);
          }}
        />
      )}

      {showMobileThreads && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setShowMobileThreads(false)}
        />
      )}

      {/* Left Sidebar: Saved Chats */}
      <aside
        aria-label="Conversation history"
        className={`${
          showMobileThreads ? 'translate-x-0' : '-translate-x-full'
        } ${
          showDesktopThreads ? 'lg:translate-x-0 lg:static' : 'lg:hidden'
        } fixed inset-y-0 left-0 z-50 w-[250px] shrink-0 bg-[#0C0A13] border-r border-white/[0.07] flex flex-col transition-transform duration-200`}
      >
        <div className="p-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <span className="font-display text-sm font-semibold text-white">Saved Chats</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onStartNewChat(activeBot)}
              title="Start New Chat"
              className="p-2 rounded-lg text-[#A5A1B8] hover:text-white hover:bg-white/5 transition-colors"
            >
              <MessageSquarePlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowMobileThreads(false)}
              className="p-2 rounded-lg text-[#A5A1B8] hover:text-white lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 ? (
            <p className="text-xs text-[#736F8C] p-3">No saved chats yet.</p>
          ) : (
            sessions.map((s) => {
              const isSelected = s.id === activeSession.id;
              const botForSession = bots.find((b) => b.id === s.botId);
              return (
                <div
                  key={s.id}
                  className={`group flex items-center gap-2.5 p-2 rounded-lg cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#1B1826] border border-[#8B5CF6]/35'
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                  onClick={() => {
                    onSelectSession(s);
                    setShowMobileThreads(false);
                  }}
                >
                  <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-white/10">
                    <CharacterPortrait
                      name={s.botName}
                      avatarUrl={botForSession?.avatarUrl}
                      themePalette={botForSession?.themePalette ?? 'violet'}
                      motif={botForSession?.motif ?? 'flame'}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-medium text-white truncate">
                        {s.botName}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#736F8C] shrink-0">
                        {formatRelativeTime(s.updatedAtMs)}
                      </span>
                    </div>
                    <p className="text-xs text-[#8B87A3] truncate mt-0.5">
                      {s.lastMessagePreview || s.botCategory}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(s.id);
                    }}
                    aria-label={`Delete conversation with ${s.botName}`}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded text-[#736F8C] hover:text-red-400 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Center Stage */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top Chat Header Bar (Screenshot 1) */}
        <div className="relative z-40 px-3 sm:px-5 py-2.5 border-b border-white/[0.07] bg-[#0C0A13] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowMobileThreads(true)}
              aria-label="Open conversations list"
              className="p-2 rounded-lg text-[#A5A1B8] hover:text-white hover:bg-white/5 lg:hidden shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBackToDiscover}
              aria-label="Back to character directory"
              className="p-2 rounded-lg text-[#A5A1B8] hover:text-white hover:bg-white/5 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-white/10">
              <CharacterPortrait
                name={activeBot.name}
                avatarUrl={activeBot.avatarUrl}
                themePalette={activeBot.themePalette}
                motif={activeBot.motif}
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-white truncate leading-tight">
                {activeBot.name}
              </h2>
              <p className="text-xs text-[#9E99B5] truncate">
                {formatCreatorHandle(activeBot.creatorName)}
                <span className="hidden sm:inline text-[#736F8C]">
                  {' '}
                  · {activeBot.pov}
                  {activeBot.isMature ? ' · 18+' : ''}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => onToggleLike(activeBot.id)}
              aria-label={isLiked ? 'Unlike character' : 'Like character'}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
                isLiked
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6]/60 text-[#C4B5FD]'
                  : 'bg-[#14121D] border-white/12 text-[#D4D2E0] hover:text-white hover:border-white/25'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-[#8B5CF6]/40' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setShowDossier((v) => !v)}
              aria-label="Toggle character info & rulebooks"
              title="Character info, memory & rulebooks"
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
                showDossier
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6]/60 text-white'
                  : 'bg-[#14121D] border-white/12 text-[#D4D2E0] hover:text-white hover:border-white/25'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowOverflowMenu((v) => !v)}
              aria-label="Chat options menu"
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
                showOverflowMenu
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6]/60 text-white'
                  : 'bg-[#14121D] border-white/12 text-[#D4D2E0] hover:text-white hover:border-white/25'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {/* Screenshot 2: Overflow Menu Dropdown */}
            {showOverflowMenu && (
              <div
                role="menu"
                aria-label="Chat options"
                className="absolute right-0 top-11 z-50 w-72 rounded-2xl bg-[#161321] border border-white/12 shadow-2xl py-2 overflow-hidden"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    onStartNewChat(activeBot);
                  }}
                  className="w-full px-4 py-2.5 flex items-start gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <MessageSquarePlus className="w-4 h-4 text-[#C4B5FD] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-white">Start New Chat</div>
                    <div className="text-[11px] text-[#8B87A3]">Current Chat Will Be Saved</div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    handleShareBot();
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <Share2 className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span className="text-sm font-medium text-white">Share Chatbot</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    if (window.innerWidth >= 1024) {
                      setShowDesktopThreads((v) => !v);
                    } else {
                      setShowMobileThreads(true);
                    }
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <List className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span className="text-sm font-medium text-white">View Saved Chats</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    setShowPersonaMenu(true);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <UserCheck className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span className="text-sm font-medium text-white">Change Persona</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    setShowDossier(true);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <ScrollText className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span className="text-sm font-medium text-white">Attach Rulebook</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    onToggleFavorite(activeBot.id);
                    showToast(
                      isFavorite ? 'Removed from favorites.' : 'Added bot to favorites.'
                    );
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <Heart
                    className={`w-4 h-4 shrink-0 ${
                      isFavorite ? 'fill-[#8B5CF6] text-[#8B5CF6]' : 'text-[#C4B5FD]'
                    }`}
                  />
                  <span className="text-sm font-medium text-white">
                    {isFavorite ? 'Remove from Favorite' : 'Add Bot to Favorite'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    onBlockCreator(activeBot.creatorName);
                    showToast(`Blocked ${activeBot.creatorName}.`);
                  }}
                  className="w-full px-4 py-2.5 flex items-start gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <Ban className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-white">Block Creator</div>
                    <div className="text-[11px] text-[#8B87A3]">
                      Creator&apos;s bots will all be blocked
                    </div>
                  </div>
                </button>

                <div className="my-1 border-t border-white/8" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    setActiveSettingsModal('voice');
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <Volume2 className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span className="text-sm font-medium text-white">Voice &amp; Audio Settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    setActiveSettingsModal('appearance');
                  }}
                  className="w-full px-4 py-2.5 flex items-start gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <Wand2 className="w-4 h-4 text-[#C4B5FD] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-white">Chat appearance</div>
                    <div className="text-[11px] text-[#8B87A3]">
                      Theme, colors, text and bubbles
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    setActiveSettingsModal('generation');
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span className="text-sm font-medium text-white">Generation Settings</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Centered "Playing as [Persona]" + AI Model Switcher Bar */}
        <div className="relative z-30 border-b border-white/[0.06] bg-[#0A0810] py-1.5 px-3 sm:px-4 flex flex-wrap items-center justify-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowModelMenu(false);
                setShowPersonaMenu((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#100E18] hover:bg-[#191526] border border-white/[0.09] text-xs transition-colors"
            >
              <span className="w-5 h-5 rounded-full bg-[#8B5CF6] text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                {(persona.name || 'Y').slice(0, 2).toUpperCase()}
              </span>
              <span className="text-[#9E99B5]">
                Playing as <strong className="font-medium text-white">{persona.name || 'You'}</strong>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#9E99B5]" />
            </button>

            {showPersonaMenu && (
              <div className="absolute left-1/2 -translate-x-1/2 top-9 z-50 w-60 rounded-xl bg-[#161321] border border-white/12 shadow-2xl py-1.5 overflow-hidden">
                <div className="px-3 py-1.5 text-[11px] font-medium text-[#8B87A3] border-b border-white/8">
                  Switch Active Persona
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {personaChoices.map((p, idx) => {
                    const isCurrent = p.name === persona.name && p.bio === persona.bio;
                    return (
                      <button
                        key={p.id || `${p.name}_${idx}`}
                        type="button"
                        onClick={() => {
                          onSelectPersona(p);
                          setShowPersonaMenu(false);
                          showToast(`Playing as ${p.name}`);
                        }}
                        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/5 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-white truncate">{p.name}</div>
                          {p.bio && (
                            <div className="text-[11px] text-[#8B87A3] truncate">{p.bio}</div>
                          )}
                        </div>
                        {isCurrent && <Check className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <div className="border-t border-white/8 mt-1 pt-1 px-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPersonaMenu(false);
                      onOpenPersonaSettings();
                    }}
                    className="w-full py-1.5 px-2 rounded-lg text-xs font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/15 text-left transition-colors"
                  >
                    + Manage Personas
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* AI Engine & Token Switcher */}
          <div className="relative">
            {(() => {
              const activeSpec = getAIModelSpec(selectedModelId);
              return (
                <button
                  type="button"
                  onClick={() => {
                    setShowPersonaMenu(false);
                    setShowModelMenu((v) => !v);
                  }}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#100E18] hover:bg-[#191526] border border-white/[0.09] text-xs transition-colors"
                >
                  <Cpu className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                  <span className="text-white font-medium">{activeSpec.name}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#9E99B5]">
                    {activeSpec.tokenCost === 0 ? 'Free' : `${activeSpec.tokenCost} tok`}
                  </span>
                  <span className="h-3 w-px bg-white/15" />
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-[#D4C8FF]">
                    <Coins className="w-3 h-3 text-[#C4B5FD]" />
                    {tokenBalance.toLocaleString()}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#9E99B5]" />
                </button>
              );
            })()}

            {showModelMenu && (
              <div className="absolute right-0 sm:left-1/2 sm:-translate-x-1/2 top-9 z-50 w-72 rounded-xl bg-[#161321] border border-white/12 shadow-2xl py-1.5 overflow-hidden">
                <div className="px-3 py-1.5 flex items-center justify-between border-b border-white/8">
                  <span className="text-[11px] font-medium text-[#8B87A3]">Select AI Engine</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#C4B5FD]">
                    {tokenBalance.toLocaleString()} tokens
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-white/5">
                  {AI_MODELS.map((model) => {
                    const isSelected = selectedModelId === model.id;
                    const needsTokens = model.tokenCost > 0 && tokenBalance < model.tokenCost;
                    const isReady = modelAvailability[model.id] ?? !model.envKeyName;

                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => {
                          setShowModelMenu(false);
                          if (needsTokens) {
                            showToast(`Recharge tokens to unlock ${model.name}.`);
                            onOpenPlans();
                            return;
                          }
                          if (!isReady && model.envKeyName) {
                            showToast(
                              `${model.name} needs ${model.envKeyName} in server Secrets. Try Gemini 4 Pro!`
                            );
                            return;
                          }
                          onSelectModel(model.id);
                          showToast(`Switched AI to ${model.name}`);
                        }}
                        className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                          isSelected ? 'bg-[#8B5CF6]/15' : 'hover:bg-white/5'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-white truncate">
                              {model.name}
                            </span>
                            {model.id === DEFAULT_AI_MODEL_ID && (
                              <span className="text-[10px] text-emerald-300 font-medium">
                                Default
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#8B87A3] truncate">
                            {model.provider}
                            {!isReady && model.envKeyName ? ` · Needs ${model.envKeyName}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] font-mono tabular-nums text-[#D4C8FF]">
                            {model.tokenCost === 0 ? 'Free' : `${model.tokenCost} tok`}
                          </span>
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5 text-[#8B5CF6]" />
                          ) : needsTokens ? (
                            <Lock className="w-3.5 h-3.5 text-[#8B87A3]" />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="border-t border-white/8 mt-1 pt-1 px-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModelMenu(false);
                      onOpenPlans();
                    }}
                    className="w-full py-1.5 px-2 rounded-lg text-xs font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/15 text-left transition-colors flex items-center justify-between"
                  >
                    <span>+ Recharge Tokens &amp; Plans</span>
                    <Coins className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5">
          <div className="max-w-2xl mx-auto space-y-5">
            {/* Compact Bot Intro Banner (matches Screenshot 2 background header) */}
            <div className="text-center space-y-2 pb-2">
              <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden border border-white/12">
                <CharacterPortrait
                  name={activeBot.name}
                  avatarUrl={activeBot.avatarUrl}
                  themePalette={activeBot.themePalette}
                  motif={activeBot.motif}
                />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  {activeBot.name}
                </h3>
                <p className="text-xs text-[#A5A1B8] max-w-md mx-auto line-clamp-2 mt-0.5">
                  {activeBot.tagline}
                </p>
              </div>
              <p className="text-[11px] text-[#736F8C]">
                This is an AI chatbot. All conversations are fictional.
              </p>
            </div>

            {isLoadingMessages ? (
              <div className="space-y-4 py-4">
                <div className="h-20 rounded-xl bg-[#14121D] animate-pulse w-3/4" />
                <div className="h-14 rounded-xl bg-[#14121D] animate-pulse w-1/2 ml-auto" />
              </div>
            ) : (
              messages.map((msg, index) => {
                const isUser = msg.role === 'user';
                const isLast = index === messages.length - 1;
                const isEditing = editingMsgId === msg.id;
                const menuOpen = openMessageMenuId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`group flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-1 border border-white/10">
                        <CharacterPortrait
                          name={activeBot.name}
                          avatarUrl={activeBot.avatarUrl}
                          themePalette={activeBot.themePalette}
                          motif={activeBot.motif}
                        />
                      </div>
                    )}

                    <div
                      className={`max-w-[88%] sm:max-w-[82%] space-y-1 relative ${
                        isUser ? 'items-end flex flex-col' : ''
                      }`}
                    >
                      {isEditing ? (
                        <div className="w-full min-w-[260px] sm:min-w-[400px] bg-[#14121D] border border-[#8B5CF6]/45 rounded-xl p-3 space-y-2">
                          <textarea
                            value={editingDraft}
                            onChange={(e) => setEditingDraft(e.target.value)}
                            rows={4}
                            className="w-full bg-transparent text-sm text-white focus:outline-none resize-y"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="px-3 py-1 rounded-md text-xs text-[#A5A1B8] hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const trimmed = editingDraft.trim();
                                if (trimmed) {
                                  await onUpdateMessage(msg.id, trimmed);
                                }
                                setEditingMsgId(null);
                              }}
                              className="px-3 py-1 rounded-md bg-[#8B5CF6] text-xs font-medium text-white"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`rounded-2xl ${bubblePaddingClass} ${bubbleSizeClass} whitespace-pre-wrap ${
                            isUser
                              ? 'bg-[#22193A] border border-[#8B5CF6]/35 text-[#F4F3F8]'
                              : 'bg-[#100E18] border border-white/[0.08] text-[#F4F3F8]'
                          }`}
                        >
                          {/* Card Top Row: Name + ⋮ Menu (Matches Screenshot 1) */}
                          <div className="flex items-center justify-between gap-4 mb-1.5">
                            <span className="text-xs font-semibold text-white">
                              {isUser ? persona.name || 'You' : activeBot.name}
                            </span>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMessageMenuId(menuOpen ? null : msg.id)
                                }
                                aria-label="Message actions"
                                className="p-1 rounded-md text-[#8B87A3] hover:text-white hover:bg-white/5 transition-colors"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>

                              {menuOpen && (
                                <div className="absolute right-0 top-7 z-50 w-44 rounded-xl bg-[#1A1626] border border-white/12 shadow-xl py-1 text-xs">
                                  {!isUser && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMessageMenuId(null);
                                        speakText(msg.id, msg.content);
                                      }}
                                      className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#E6E4F0] hover:bg-white/5"
                                    >
                                      {speakingMsgId === msg.id ? (
                                        <VolumeX className="w-3.5 h-3.5 text-[#C4B5FD]" />
                                      ) : (
                                        <Volume2 className="w-3.5 h-3.5 text-[#C4B5FD]" />
                                      )}
                                      <span>
                                        {speakingMsgId === msg.id ? 'Stop Voice' : 'Speak Message'}
                                      </span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMessageMenuId(null);
                                      handleCopy(msg.id, msg.content);
                                      showToast('Message copied');
                                    }}
                                    className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#E6E4F0] hover:bg-white/5"
                                  >
                                    <Copy className="w-3.5 h-3.5 text-[#C4B5FD]" />
                                    <span>Copy</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMessageMenuId(null);
                                      setEditingMsgId(msg.id);
                                      setEditingDraft(msg.content);
                                    }}
                                    className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#E6E4F0] hover:bg-white/5"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#C4B5FD]" />
                                    <span>Edit</span>
                                  </button>
                                  {!isUser && isLast && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMessageMenuId(null);
                                        handleRegenerate();
                                      }}
                                      disabled={isStreaming}
                                      className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#E6E4F0] hover:bg-white/5 disabled:opacity-50"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5 text-[#C4B5FD]" />
                                      <span>Regenerate</span>
                                    </button>
                                  )}
                                  {messages.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMessageMenuId(null);
                                        onDeleteMessage(msg.id);
                                      }}
                                      className="w-full px-3 py-2 flex items-center gap-2 text-left text-rose-300 hover:bg-white/5"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div>{renderRoleplayContent(msg.content, appearance.actionColor)}</div>
                        </div>
                      )}

                      {!isEditing && (
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity px-1">
                          {!isUser && (
                            <button
                              type="button"
                              onClick={() => speakText(msg.id, msg.content)}
                              title={speakingMsgId === msg.id ? 'Stop voice' : 'Play voice'}
                              className={`p-1 rounded transition-colors ${
                                speakingMsgId === msg.id
                                  ? 'text-[#A78BFA]'
                                  : 'text-[#736F8C] hover:text-white'
                              }`}
                            >
                              {speakingMsgId === msg.id ? (
                                <VolumeX className="w-3.5 h-3.5" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            title="Copy"
                            className="p-1 rounded text-[#736F8C] hover:text-white transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {!isUser && isLast && (
                            <button
                              type="button"
                              onClick={handleRegenerate}
                              disabled={isStreaming}
                              title="Regenerate"
                              className="p-1 rounded text-[#736F8C] hover:text-white transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {isStreaming && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-1 border border-white/10">
                  <CharacterPortrait
                    name={activeBot.name}
                    avatarUrl={activeBot.avatarUrl}
                    themePalette={activeBot.themePalette}
                    motif={activeBot.motif}
                  />
                </div>
                <div className="max-w-[88%] sm:max-w-[82%] space-y-1">
                  <div
                    className={`rounded-2xl ${bubblePaddingClass} ${bubbleSizeClass} whitespace-pre-wrap bg-[#14121D] border border-white/8 text-[#F4F3F8]`}
                  >
                    <div className="text-xs font-semibold text-white mb-1.5">{activeBot.name}</div>
                    {streamingText ? (
                      renderRoleplayContent(streamingText, appearance.actionColor)
                    ) : (
                      <span className="text-sm text-[#8B87A3]">Typing...</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {streamError && (
              <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/30 text-xs text-red-200 flex items-center justify-between gap-3">
                <span>{streamError}</span>
                <button
                  type="button"
                  onClick={handleRegenerate}
                  className="px-3 py-1 rounded bg-red-500/20 hover:bg-red-500/30 text-white font-medium shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            <div ref={feedEndRef} />
          </div>
        </div>

        {/* Composer + Plus Popover + Formatting Toolbar (Screenshots 3 & 4) */}
        <div className="relative z-40 border-t border-white/[0.07] bg-[#0C0A13] px-3 sm:px-6 py-2.5">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              handleImagePicked(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div className="max-w-2xl mx-auto space-y-2 relative">
            {/* Active attachments / Web search indicator */}
            {(attachedImage || webSearchEnabled) && (
              <div className="flex flex-wrap items-center gap-2">
                {attachedImage && (
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#1B1826] border border-[#8B5CF6]/40 text-xs text-white">
                    <img
                      src={attachedImage.dataUrl}
                      alt={attachedImage.name}
                      className="w-6 h-6 rounded object-cover"
                    />
                    <span className="max-w-[140px] truncate">{attachedImage.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachedImage(null)}
                      aria-label="Remove attached image"
                      className="text-[#9E99B5] hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {webSearchEnabled && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/50 text-xs text-[#C4B5FD]">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Web Search On</span>
                    <button
                      type="button"
                      onClick={() => setWebSearchEnabled(false)}
                      aria-label="Disable web search"
                      className="hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* AI Reply Ideas Chips */}
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="text-left text-xs px-3 py-1.5 rounded-lg bg-[#14121D] hover:bg-[#1B1826] border border-white/10 text-[#E6E4F0] transition-colors max-w-full"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Screenshot 4: "+" Popover Menu */}
            {showPlusMenu && (
              <div
                role="menu"
                aria-label="Composer tools"
                className="absolute left-0 bottom-24 z-50 w-56 rounded-2xl bg-[#1A1626] border border-white/12 shadow-2xl py-1.5 overflow-hidden"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowPlusMenu(false);
                    imageInputRef.current?.click();
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left text-sm text-white hover:bg-white/5 transition-colors"
                >
                  <Camera className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span>Attach Image</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWebSearchEnabled((v) => !v);
                    setShowPlusMenu(false);
                    showToast(
                      !webSearchEnabled
                        ? 'Web Search enabled for next reply.'
                        : 'Web Search disabled.'
                    );
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left text-sm text-white hover:bg-white/5 transition-colors"
                >
                  <span className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                    <span>Web Search</span>
                  </span>
                  {webSearchEnabled && <Check className="w-4 h-4 text-[#8B5CF6]" />}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowPlusMenu(false);
                    applyFormatSnippet('(OOC: ', ')');
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left text-sm text-white hover:bg-white/5 transition-colors"
                >
                  <Command className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                  <span>Command (OOC)</span>
                </button>
              </div>
            )}

            {/* Main Composer Row (Screenshots 1, 3 & 4) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setShowPlusMenu((v) => !v)}
                aria-label="More message tools"
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                  showPlusMenu
                    ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                    : 'bg-[#181523] border-white/10 text-[#D4D2E0] hover:text-white'
                }`}
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                aria-label="Attach image"
                title="Attach Image"
                className="w-9 h-9 rounded-lg text-[#B4B0C8] hover:text-white hover:bg-white/5 flex items-center justify-center transition-colors shrink-0"
              >
                <ImagePlus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleFetchSuggestions}
                disabled={isLoadingSuggestions || isStreaming}
                aria-label="Reply ideas"
                title="Inspire reply"
                className="w-9 h-9 rounded-lg text-[#B4B0C8] hover:text-[#C4B5FD] hover:bg-white/5 flex items-center justify-center transition-colors shrink-0 disabled:opacity-50"
              >
                <Lightbulb
                  className={`w-4 h-4 ${isLoadingSuggestions ? 'animate-pulse text-[#C4B5FD]' : ''}`}
                />
              </button>

              <div className="flex-1 bg-[#181523] border border-white/10 focus-within:border-[#8B5CF6] rounded-full px-4 py-2 flex items-center gap-2">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Message..."
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-white placeholder-[#736F8C] focus:outline-none resize-none max-h-32 leading-snug"
                />
              </div>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="h-10 px-3 rounded-full bg-[#1B1826] hover:bg-[#242033] border border-white/12 text-xs font-medium text-white shrink-0"
                >
                  Stop
                </button>
              ) : input.trim() || attachedImage ? (
                <button
                  type="button"
                  onClick={() => handleSend()}
                  aria-label="Send message"
                  className="w-10 h-10 rounded-full bg-[#8B5CF6] hover:bg-[#9D74F7] text-white flex items-center justify-center transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                  title={isListening ? 'Listening...' : 'Voice input'}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                    isListening
                      ? 'bg-rose-500/25 border-rose-400/60 text-rose-200 animate-pulse'
                      : 'bg-[#181523] border-white/10 text-[#D4D2E0] hover:text-white'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
            </div>

            {/* Screenshot 3: Formatting Toolbar (* Action | " Dialogue | ** Bold | () | ->) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => applyFormatSnippet('*', '*')}
                className="flex-1 min-w-[74px] h-8 px-2.5 rounded-lg bg-[#181523] hover:bg-[#211C31] border border-white/8 text-xs font-medium text-[#E6E4F0] inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
              >
                <span className="text-[#C4B5FD] font-semibold">*</span>
                <span>Action</span>
              </button>

              <button
                type="button"
                onClick={() => applyFormatSnippet('"', '"')}
                className="flex-1 min-w-[82px] h-8 px-2.5 rounded-lg bg-[#181523] hover:bg-[#211C31] border border-white/8 text-xs font-medium text-[#E6E4F0] inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
              >
                <span className="text-[#C4B5FD] font-semibold">&quot;</span>
                <span>Dialogue</span>
              </button>

              <button
                type="button"
                onClick={() => applyFormatSnippet('**', '**')}
                className="flex-1 min-w-[72px] h-8 px-2.5 rounded-lg bg-[#181523] hover:bg-[#211C31] border border-white/8 text-xs font-medium text-[#E6E4F0] inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
              >
                <span className="text-[#C4B5FD] font-semibold">**</span>
                <span>Bold</span>
              </button>

              <button
                type="button"
                onClick={() => applyFormatSnippet('(OOC: ', ')')}
                title="Out-of-character note"
                className="h-8 px-3.5 rounded-lg bg-[#181523] hover:bg-[#211C31] border border-white/8 text-xs font-medium text-[#E6E4F0] inline-flex items-center justify-center whitespace-nowrap transition-colors"
              >
                ()
              </button>

              <button
                type="button"
                onClick={handleContinueScene}
                disabled={isStreaming || messages.length === 0}
                title="Continue character response"
                aria-label="Continue scene"
                className="h-8 px-3.5 rounded-lg bg-[#181523] hover:bg-[#211C31] border border-white/8 text-xs font-medium text-[#C4B5FD] hover:text-white inline-flex items-center justify-center whitespace-nowrap transition-colors disabled:opacity-40"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Dossier Drawer (Responsive on both Desktop & Mobile) */}
      {showDossier && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
            onClick={() => setShowDossier(false)}
          />
          <aside
            ref={dossierRef}
            aria-label="Character info, memory, lorebooks, and rulebooks"
            className="fixed md:static inset-y-0 right-0 z-50 w-[300px] shrink-0 bg-[#0C0A13] border-l border-white/[0.07] flex flex-col overflow-y-auto"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden shrink-0">
              <CharacterPortrait
                name={activeBot.name}
                avatarUrl={activeBot.avatarUrl}
                themePalette={activeBot.themePalette}
                motif={activeBot.motif}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#100E17] via-transparent to-transparent" />
              <button
                type="button"
                onClick={() => setShowDossier(false)}
                aria-label="Close character drawer"
                className="md:hidden absolute top-3 right-3 w-8 h-8 rounded-full bg-black/65 border border-white/15 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-5">
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-white">{activeBot.name}</h3>
                <p className="text-xs text-[#8B87A3]">
                  {activeBot.category} · {activeBot.pov}
                  {activeBot.isMature ? ' · 18+' : ''} · {formatCreatorHandle(activeBot.creatorName)}
                </p>
                <p className="text-xs text-[#D4D2E0] leading-relaxed">{activeBot.tagline}</p>
              </div>

              {activeBot.scenario && (
                <div className="pt-3 border-t border-white/8 space-y-1">
                  <span className="text-xs font-medium text-white">Scenario</span>
                  <p className="text-xs text-[#A5A1B8] leading-relaxed">{activeBot.scenario}</p>
                </div>
              )}

              <div className="pt-3 border-t border-white/8 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="chat-memory-note" className="text-xs font-medium text-white">
                    Memory Note
                  </label>
                  {memorySavedNotice && (
                    <span className="text-xs text-emerald-400">Saved</span>
                  )}
                </div>
                <textarea
                  id="chat-memory-note"
                  value={memoryDraft}
                  onChange={(e) => setMemoryDraft(e.target.value)}
                  onBlur={handleSaveMemory}
                  rows={3}
                  maxLength={1000}
                  placeholder="Pin plot details to remember..."
                  className="w-full p-2.5 bg-[#14121D] border border-white/10 rounded-lg text-xs text-white placeholder-[#736F8C] focus:outline-none focus:border-[#8B5CF6] resize-y"
                />
                <button
                  type="button"
                  onClick={handleSaveMemory}
                  className="w-full py-2 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-white/10 text-xs font-medium text-white transition-colors"
                >
                  Save Memory
                </button>
              </div>

              <div className="pt-3 border-t border-white/8 space-y-2">
                <span className="text-xs font-medium text-white flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#C4B5FD]" />
                  Attach Lorebooks
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {lorebooks.map((lb) => {
                    const checked = attachedLorebookIds.includes(lb.id);
                    return (
                      <label
                        key={lb.id}
                        className="flex items-center gap-2 text-xs text-[#D4D2E0] cursor-pointer hover:text-white"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLorebookAttachment(lb.id)}
                          className="accent-[#8B5CF6]"
                        />
                        <span className="truncate">{lb.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-white/8 space-y-2">
                <span className="text-xs font-medium text-white flex items-center gap-1.5">
                  <ScrollText className="w-3.5 h-3.5 text-[#C4B5FD]" />
                  Attach Rulebooks
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {rulebooks.map((rb) => {
                    const checked = attachedRulebookIds.includes(rb.id);
                    return (
                      <label
                        key={rb.id}
                        className="flex items-center gap-2 text-xs text-[#D4D2E0] cursor-pointer hover:text-white"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRulebookAttachment(rb.id)}
                          className="accent-[#8B5CF6]"
                        />
                        <span className="truncate">{rb.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-white/8 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-white">Active Persona</span>
                  <button
                    type="button"
                    onClick={onOpenPersonaSettings}
                    className="text-xs text-[#A78BFA] hover:text-white"
                  >
                    Manage
                  </button>
                </div>
                <p className="text-xs text-[#D4D2E0]">{persona.name}</p>
              </div>
            </div>
          </aside>
        </>
      )}

      {/* Settings Modals (Appearance / Generation / Voice) */}
      {activeSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveSettingsModal(null)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-[#14121D] border border-white/12 p-5 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/8 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                {activeSettingsModal === 'appearance'
                  ? 'Chat Appearance'
                  : activeSettingsModal === 'generation'
                    ? 'Generation Settings'
                    : 'Voice & Audio Settings'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSettingsModal(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-[#9E99B5] hover:text-white hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeSettingsModal === 'appearance' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-xs font-medium text-[#D4D2E0] block">Canvas Theme</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['purple', 'Purple Void'],
                        ['midnight', 'Midnight'],
                        ['obsidian', 'Obsidian'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateAppearance({ theme: id })}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                          appearance.theme === id
                            ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                            : 'bg-[#181523] border-white/10 text-[#A5A1B8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-medium text-[#D4D2E0] block">
                    *Action* Highlight Color
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['lavender', 'Lavender'],
                        ['cyan', 'Sky Cyan'],
                        ['rose', 'Soft Rose'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateAppearance({ actionColor: id })}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                          appearance.actionColor === id
                            ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                            : 'bg-[#181523] border-white/10 text-[#A5A1B8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-medium text-[#D4D2E0] block">Text Size</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['sm', 'Small'],
                        ['base', 'Medium'],
                        ['lg', 'Large'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateAppearance({ fontSize: id })}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                          appearance.fontSize === id
                            ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                            : 'bg-[#181523] border-white/10 text-[#A5A1B8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between pt-1 cursor-pointer">
                  <span className="text-xs font-medium text-[#D4D2E0]">Compact Message Bubbles</span>
                  <input
                    type="checkbox"
                    checked={appearance.compactBubbles}
                    onChange={(e) => updateAppearance({ compactBubbles: e.target.checked })}
                    className="accent-[#8B5CF6]"
                  />
                </label>
              </div>
            )}

            {activeSettingsModal === 'generation' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-xs font-medium text-[#D4D2E0] block">Response Length</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['concise', 'Concise'],
                        ['balanced', 'Balanced'],
                        ['novel', 'Detailed'],
                      ] as Array<[ResponseStyle, string]>
                    ).map(([style, label]) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateGeneration({ responseStyle: style })}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                          generationSettings.responseStyle === style
                            ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                            : 'bg-[#181523] border-white/10 text-[#A5A1B8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#D4D2E0]">Creativity (Temperature)</span>
                    <span className="font-mono text-[#C4B5FD]">
                      {generationSettings.temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.4}
                    step={0.05}
                    value={generationSettings.temperature}
                    onChange={(e) =>
                      updateGeneration({ temperature: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#8B5CF6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#D4D2E0]">Context Memory Window</span>
                    <span className="font-mono text-[#C4B5FD]">
                      {generationSettings.maxContextMessages} turns
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={30}
                    step={2}
                    value={generationSettings.maxContextMessages}
                    onChange={(e) =>
                      updateGeneration({ maxContextMessages: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-[#8B5CF6]"
                  />
                </div>
              </div>
            )}

            {activeSettingsModal === 'voice' && (
              <div className="space-y-4">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-white">Auto-Speak Replies</div>
                    <div className="text-[11px] text-[#8B87A3]">
                      Read new character messages aloud automatically
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={voiceSettings.autoSpeak}
                    onChange={(e) => updateVoice({ autoSpeak: e.target.checked })}
                    className="accent-[#8B5CF6]"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#D4D2E0]">Pitch Adjustment</span>
                    <span className="font-mono text-[#C4B5FD]">
                      {voiceSettings.pitchOffset >= 0 ? '+' : ''}
                      {voiceSettings.pitchOffset.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.3}
                    max={0.3}
                    step={0.05}
                    value={voiceSettings.pitchOffset}
                    onChange={(e) =>
                      updateVoice({ pitchOffset: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#8B5CF6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#D4D2E0]">Speech Speed</span>
                    <span className="font-mono text-[#C4B5FD]">
                      {voiceSettings.rate.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    value={voiceSettings.rate}
                    onChange={(e) => updateVoice({ rate: parseFloat(e.target.value) })}
                    className="w-full accent-[#8B5CF6]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      'voice_preview',
                      `Hello ${persona.name || 'there'}. This is how ${activeBot.name} sounds right now.`
                    )
                  }
                  className="w-full py-2 rounded-lg bg-[#1B1826] hover:bg-[#242033] border border-white/10 text-xs font-medium text-white transition-colors"
                >
                  Preview Character Voice
                </button>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setActiveSettingsModal(null)}
                className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
