import { useCallback, useEffect, useMemo, useState } from 'react';
import { Coins, Menu } from 'lucide-react';
import { CURATED_BOTS } from './data/curatedBots';
import { CURATED_LOREBOOKS, CURATED_RULEBOOKS } from './data/curatedResources';
import {
  AIModelId,
  DEFAULT_AI_MODEL_ID,
  RechargePlan,
  getAIModelSpec,
} from './lib/aiModels';
import {
  addMongoMessage,
  bootstrapMongoAccount,
  clearMongoToken,
  createMongoSession,
  deductMongoWalletTokens,
  deleteMongoBot,
  deleteMongoMessage,
  deleteMongoSession,
  fetchMongoMessages,
  fetchPublicMongoBots,
  incrementMongoBotChatCount,
  rechargeMongoWallet,
  saveMongoBot,
  saveMongoProfile,
  updateMongoMemory,
  updateMongoMessage,
} from './lib/mongoClient';
import {
  loadGuestFavorites,
  loadGuestPersona,
  loadMaturePreference,
  saveGuestFavorites,
  saveGuestPersona,
  saveMaturePreference,
} from './lib/storage';
import {
  loadBlockedCreators,
  loadGroupRooms,
  loadLikedBotIds,
  loadSavedPersonas,
  loadUserLorebooks,
  loadUserRulebooks,
  saveBlockedCreators,
  saveGroupRooms,
  saveLikedBotIds,
  saveSavedPersonas,
  saveUserLorebooks,
  saveUserRulebooks,
} from './lib/workspaceStorage';
import {
  AppUser,
  AppView,
  CharacterBot,
  ChatMessage,
  ChatSession,
  GroupChatRoom,
  Lorebook,
  Rulebook,
  UserPersona,
  UserWallet,
  WalletTransaction,
} from './types';
import { Sidebar, CreateTarget } from './components/Sidebar';
import { DiscoverView } from './components/DiscoverView';
import { BotInfoModal } from './components/BotInfoModal';
import { ChatStudioView } from './components/ChatStudioView';
import { CreateBotView } from './components/CreateBotView';
import { PersonaView } from './components/PersonaView';
import { LorebooksView } from './components/LorebooksView';
import { RulebooksView } from './components/RulebooksView';
import { GroupsView } from './components/GroupsView';
import { LeaderboardView } from './components/LeaderboardView';
import { PlansWalletView } from './components/PlansWalletView';
import { AuthModal } from './components/AuthModal';

const EMPTY_WALLET: UserWallet = {
  ownerId: '',
  tokenBalance: 0,
  activePlanId: 'free',
  totalRechargedCents: 0,
  totalTokensPurchased: 0,
  totalTokensUsed: 0,
  updatedAtMs: 0,
};

const PROTECTED_VIEWS = new Set<AppView>([
  'chats',
  'create',
  'my-chatbots',
  'my-lorebooks',
  'my-rulebooks',
  'groups',
  'persona',
]);

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [user, setUser] = useState<AppUser | null>(null);

  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [customBots, setCustomBots] = useState<CharacterBot[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadGuestFavorites());
  const [likedIds, setLikedIds] = useState<string[]>(() => loadLikedBotIds());
  const [persona, setPersona] = useState<UserPersona>(() => loadGuestPersona());
  const [savedPersonas, setSavedPersonas] = useState<UserPersona[]>(() => loadSavedPersonas());
  const [userLorebooks, setUserLorebooks] = useState<Lorebook[]>(() => loadUserLorebooks());
  const [userRulebooks, setUserRulebooks] = useState<Rulebook[]>(() => loadUserRulebooks());
  const [groupRooms, setGroupRooms] = useState<GroupChatRoom[]>(() => loadGroupRooms());
  const [blockedCreators, setBlockedCreators] = useState<string[]>(() => loadBlockedCreators());
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [showMature, setShowMature] = useState<boolean>(() => loadMaturePreference());

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [editingBot, setEditingBot] = useState<CharacterBot | null>(null);
  const [inspectedBot, setInspectedBot] = useState<CharacterBot | null>(null);

  const [triggerCreateLore, setTriggerCreateLore] = useState(false);
  const [triggerCreateRule, setTriggerCreateRule] = useState(false);
  const [triggerCreateGroup, setTriggerCreateGroup] = useState(false);
  const [triggerCreatePersona, setTriggerCreatePersona] = useState(false);

  const [authError, setAuthError] = useState<string | null>(null);
  const [signInGateOpen, setSignInGateOpen] = useState(false);
  const [pendingBotAfterAuth, setPendingBotAfterAuth] = useState<CharacterBot | null>(null);
  const [pendingViewAfterAuth, setPendingViewAfterAuth] = useState<AppView | null>(null);

  const [wallet, setWallet] = useState<UserWallet>(EMPTY_WALLET);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<AIModelId>(DEFAULT_AI_MODEL_ID);
  const [modelAvailability, setModelAvailability] = useState<Record<string, boolean>>({
    'ember-default': true,
    'gemini-pro-xhigh': true,
    'gemini-literary': true,
  });

  useEffect(() => {
    fetch('/api/models')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.availability) {
          setModelAvailability(data.availability);
        }
      })
      .catch(() => {
        // ignore network failure on initial probe
      });
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const uid = user?.uid;
      if (!cancelled) {
        setUserLorebooks(loadUserLorebooks(uid));
        setUserRulebooks(loadUserRulebooks(uid));
        setGroupRooms(loadGroupRooms(uid));
        setLikedIds(loadLikedBotIds(uid));
        setBlockedCreators(loadBlockedCreators(uid));
      }

      if (user) {
        try {
          const mongoData = await bootstrapMongoAccount();
          if (!cancelled) {
            setCustomBots(mongoData.bots.map((b) => ({ ...b, isBuiltIn: false })));

            const activeP: UserPersona = {
              id: mongoData.persona.id || 'active_persona',
              name: mongoData.persona.name,
              bio: mongoData.persona.bio,
            };
            setPersona(activeP);
            const storedList = loadSavedPersonas(user.uid);
            setSavedPersonas(storedList.length > 0 ? storedList : [activeP]);
            setFavoriteIds(mongoData.favoriteBotIds);
            setSessions(mongoData.sessions);
            setWallet(mongoData.wallet);
            setWalletTransactions(mongoData.transactions);
          }
        } catch (err) {
          console.error('Failed to hydrate MongoDB account:', err);
          if (!cancelled) {
            setAuthError(
              err instanceof Error ? err.message : 'Unable to load your MongoDB account data.'
            );
          }
        }
        return;
      }

      try {
        const publicBots = await fetchPublicMongoBots();
        if (!cancelled) {
          setCustomBots(publicBots);
        }
      } catch (err) {
        console.error('Failed to load community bots:', err);
      }

      if (!cancelled) {
        setSessions([]);
        setActiveSessionId(null);
        setMessages([]);
        setFavoriteIds(loadGuestFavorites());
        setPersona(loadGuestPersona());
        setSavedPersonas(loadSavedPersonas());
        setWallet(EMPTY_WALLET);
        setWalletTransactions([]);
        setSelectedModelId(DEFAULT_AI_MODEL_ID);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const spec = getAIModelSpec(selectedModelId);
    if (spec.tokenCost > 0 && wallet.tokenBalance < spec.tokenCost) {
      setSelectedModelId(DEFAULT_AI_MODEL_ID);
    }
  }, [selectedModelId, wallet.tokenBalance]);

  const allBots = useMemo(() => {
    const seen = new Set<string>();
    const combined: CharacterBot[] = [];
    for (const bot of [...customBots, ...CURATED_BOTS]) {
      if (!seen.has(bot.id)) {
        seen.add(bot.id);
        combined.push(bot);
      }
    }
    return combined;
  }, [customBots]);

  const allLorebooks = useMemo(
    () => [...userLorebooks, ...CURATED_LOREBOOKS],
    [userLorebooks]
  );

  const allRulebooks = useMemo(
    () => [...userRulebooks, ...CURATED_RULEBOOKS],
    [userRulebooks]
  );

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  const activeBot = useMemo(() => {
    if (!activeSession) return null;
    return allBots.find((b) => b.id === activeSession.botId) ?? null;
  }, [allBots, activeSession]);

  const handleToggleMature = useCallback((next: boolean) => {
    setShowMature(next);
    saveMaturePreference(next);
  }, []);

  const openSession = useCallback(
    async (session: ChatSession) => {
      if (!user) {
        setSignInGateOpen(true);
        return;
      }
      setActiveSessionId(session.id);
      setView('chats');
      setIsLoadingMessages(true);
      try {
        const loaded = await fetchMongoMessages(session.id);
        setMessages(loaded);
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [user]
  );

  const handleStartChat = useCallback(
    async (bot: CharacterBot, forceNew = false) => {
      if (!user) {
        setPendingBotAfterAuth(bot);
        setSignInGateOpen(true);
        return;
      }

      const existing = !forceNew ? sessions.find((s) => s.botId === bot.id) : undefined;
      if (existing) {
        await openSession(existing);
        return;
      }

      const { session, initialMessage } = await createMongoSession(bot);
      setSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      setMessages([initialMessage]);
      setView('chats');
      if (!bot.isBuiltIn && bot.isPublic) {
        void incrementMongoBotChatCount(bot.id);
      }
    },
    [sessions, user, openSession]
  );

  const navigateToView = useCallback(
    (nextView: AppView) => {
      if (PROTECTED_VIEWS.has(nextView) && !user) {
        setPendingViewAfterAuth(nextView);
        setSignInGateOpen(true);
        return;
      }
      setEditingBot(null);
      if (nextView === 'chats' && !activeSessionId && sessions[0]) {
        openSession(sessions[0]);
        return;
      }
      setView(nextView);
    },
    [user, activeSessionId, sessions, openSession]
  );

  const handleCreateAction = useCallback(
    (target: CreateTarget) => {
      if (!user) {
        setPendingViewAfterAuth(
          target === 'chatbot'
            ? 'create'
            : target === 'lorebook'
              ? 'lorebooks'
              : target === 'rulebook'
                ? 'rulebooks'
                : target === 'group'
                  ? 'groups'
                  : 'persona'
        );
        setSignInGateOpen(true);
        return;
      }
      setEditingBot(null);
      if (target === 'chatbot') {
        setView('create');
      } else if (target === 'lorebook') {
        setTriggerCreateLore(true);
        setView('lorebooks');
      } else if (target === 'rulebook') {
        setTriggerCreateRule(true);
        setView('rulebooks');
      } else if (target === 'group') {
        setTriggerCreateGroup(true);
        setView('groups');
      } else if (target === 'persona') {
        setTriggerCreatePersona(true);
        setView('persona');
      }
    },
    [user]
  );

  useEffect(() => {
    if (!user) return;
    if (pendingBotAfterAuth) {
      const bot = pendingBotAfterAuth;
      setPendingBotAfterAuth(null);
      handleStartChat(bot);
    } else if (pendingViewAfterAuth) {
      const next = pendingViewAfterAuth;
      setPendingViewAfterAuth(null);
      navigateToView(next);
    }
  }, [user, pendingBotAfterAuth, pendingViewAfterAuth, handleStartChat, navigateToView]);

  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      if (!user) return;
      const nextSessions = sessions.filter((s) => s.id !== sessionId);
      setSessions(nextSessions);
      if (activeSessionId === sessionId) {
        setActiveSessionId(nextSessions[0]?.id ?? null);
        if (nextSessions[0]) {
          openSession(nextSessions[0]);
        } else {
          setMessages([]);
        }
      }
      await deleteMongoSession(sessionId);
    },
    [sessions, activeSessionId, user, openSession]
  );

  const handleAppendMessage = useCallback(
    async (role: 'user' | 'model', content: string) => {
      if (!user || !activeSession || !activeBot) return;
      const newCount = messages.length + 1;
      const preview = content.replace(/\*/g, '').slice(0, 240);

      const created = await addMongoMessage(activeSession.id, role, content);
      setMessages((prev) => [...prev, created]);
      setSessions((prev) =>
        prev
          .map((s) =>
            s.id === activeSession.id
              ? {
                  ...s,
                  lastMessagePreview: preview,
                  messageCount: newCount,
                  updatedAtMs: Date.now(),
                }
              : s
          )
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    [activeSession, activeBot, messages.length, user]
  );

  const handleUpdateMessage = useCallback(
    async (messageId: string, content: string) => {
      if (!user || !activeSession) return;
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, content } : m)));
      await updateMongoMessage(activeSession.id, messageId, content);
    },
    [activeSession, user]
  );

  const handleDeleteMessage = useCallback(
    async (messageId: string) => {
      if (!user || !activeSession) return;
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      await deleteMongoMessage(activeSession.id, messageId);
    },
    [activeSession, user]
  );

  const handleUpdateMemory = useCallback(
    async (memoryNote: string) => {
      if (!user || !activeSession) return;
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSession.id ? { ...s, memoryNote } : s))
      );
      await updateMongoMemory(activeSession.id, memoryNote);
    },
    [activeSession, user]
  );

  const handleToggleFavorite = useCallback(
    async (botId: string) => {
      const nextFavs = favoriteIds.includes(botId)
        ? favoriteIds.filter((id) => id !== botId)
        : [botId, ...favoriteIds].slice(0, 100);
      setFavoriteIds(nextFavs);

      if (user) {
        await saveMongoProfile(persona, nextFavs);
      } else {
        saveGuestFavorites(nextFavs);
      }
    },
    [favoriteIds, user, persona]
  );

  const handleToggleLike = useCallback(
    (botId: string) => {
      const nextLikes = likedIds.includes(botId)
        ? likedIds.filter((id) => id !== botId)
        : [botId, ...likedIds].slice(0, 200);
      setLikedIds(nextLikes);
      saveLikedBotIds(nextLikes, user?.uid);
    },
    [likedIds, user?.uid]
  );

  const handleBlockCreator = useCallback(
    (creatorName: string) => {
      const normalized = creatorName.trim();
      if (!normalized) return;
      setBlockedCreators((prev) => {
        if (prev.some((c) => c.toLowerCase() === normalized.toLowerCase())) {
          return prev;
        }
        const next = [...prev, normalized];
        saveBlockedCreators(next, user?.uid);
        return next;
      });
      setView('home');
    },
    [user?.uid]
  );

  const handleUnblockAllCreators = useCallback(() => {
    setBlockedCreators([]);
    saveBlockedCreators([], user?.uid);
  }, [user?.uid]);

  const handleSavePersona = useCallback(
    async (nextPersona: UserPersona) => {
      setPersona(nextPersona);
      setSavedPersonas((prev) => {
        const exists = prev.some((p) => p.id && p.id === nextPersona.id);
        const updated = exists
          ? prev.map((p) => (p.id === nextPersona.id ? nextPersona : p))
          : [nextPersona, ...prev];
        saveSavedPersonas(updated, user?.uid);
        return updated;
      });
      if (user) {
        await saveMongoProfile(nextPersona, favoriteIds);
      } else {
        saveGuestPersona(nextPersona);
      }
    },
    [user, favoriteIds]
  );

  const handleSelectPersona = useCallback(
    async (selected: UserPersona) => {
      setPersona(selected);
      if (user) {
        await saveMongoProfile(selected, favoriteIds);
      } else {
        saveGuestPersona(selected);
      }
    },
    [user, favoriteIds]
  );

  const handleDeletePersona = useCallback(
    (id: string) => {
      setSavedPersonas((prev) => {
        const filtered = prev.filter((p) => p.id !== id);
        saveSavedPersonas(filtered, user?.uid);
        if (persona.id === id && filtered[0]) {
          handleSelectPersona(filtered[0]);
        }
        return filtered;
      });
    },
    [user?.uid, persona.id, handleSelectPersona]
  );

  const handleSaveLorebook = useCallback(
    (lorebook: Lorebook) => {
      setUserLorebooks((prev) => {
        const exists = prev.some((item) => item.id === lorebook.id);
        const next = exists
          ? prev.map((item) => (item.id === lorebook.id ? lorebook : item))
          : [lorebook, ...prev];
        saveUserLorebooks(next, user?.uid);
        return next;
      });
    },
    [user?.uid]
  );

  const handleDeleteLorebook = useCallback(
    (id: string) => {
      setUserLorebooks((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveUserLorebooks(next, user?.uid);
        return next;
      });
    },
    [user?.uid]
  );

  const handleSaveRulebook = useCallback(
    (rulebook: Rulebook) => {
      setUserRulebooks((prev) => {
        const exists = prev.some((item) => item.id === rulebook.id);
        const next = exists
          ? prev.map((item) => (item.id === rulebook.id ? rulebook : item))
          : [rulebook, ...prev];
        saveUserRulebooks(next, user?.uid);
        return next;
      });
    },
    [user?.uid]
  );

  const handleDeleteRulebook = useCallback(
    (id: string) => {
      setUserRulebooks((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveUserRulebooks(next, user?.uid);
        return next;
      });
    },
    [user?.uid]
  );

  const handleSaveGroupRoom = useCallback(
    (room: GroupChatRoom) => {
      setGroupRooms((prev) => {
        const exists = prev.some((r) => r.id === room.id);
        const next = (
          exists ? prev.map((r) => (r.id === room.id ? room : r)) : [room, ...prev]
        ).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        saveGroupRooms(next, user?.uid);
        return next;
      });
    },
    [user?.uid]
  );

  const handleDeleteGroupRoom = useCallback(
    (roomId: string) => {
      setGroupRooms((prev) => {
        const next = prev.filter((r) => r.id !== roomId);
        saveGroupRooms(next, user?.uid);
        return next;
      });
    },
    [user?.uid]
  );

  const handleSaveBot = useCallback(
    async (
      draft: Omit<
        CharacterBot,
        'id' | 'isBuiltIn' | 'chatCount' | 'creatorId' | 'creatorName'
      > & { id?: string }
    ) => {
      if (!user) {
        setSignInGateOpen(true);
        return;
      }

      if (draft.isMature && !showMature) {
        handleToggleMature(true);
      }

      const saved = await saveMongoBot(draft);
      setCustomBots((prev) => {
        const exists = prev.some((b) => b.id === saved.id);
        return exists ? prev.map((b) => (b.id === saved.id ? saved : b)) : [saved, ...prev];
      });
      setEditingBot(null);
      await handleStartChat(saved, !draft.id);
    },
    [user, handleStartChat, showMature, handleToggleMature]
  );

  const handleDeleteBot = useCallback(
    async (bot: CharacterBot) => {
      if (!user || bot.creatorId !== user.uid) return;
      setCustomBots((prev) => prev.filter((b) => b.id !== bot.id));
      await deleteMongoBot(bot.id);
    },
    [user]
  );

  const handleRechargePlan = useCallback(
    async (plan: RechargePlan, paymentNote?: string) => {
      if (!user) {
        setSignInGateOpen(true);
        return;
      }
      const { wallet: updatedWallet, transaction } = await rechargeMongoWallet(
        plan.id,
        paymentNote
      );
      setWallet(updatedWallet);
      setWalletTransactions((prev) => [transaction, ...prev].slice(0, 30));
    },
    [user]
  );

  const handleDeductModelTokens = useCallback(
    async (modelId: AIModelId, modelName: string, tokenCost: number) => {
      if (!user || tokenCost <= 0) {
        return { ok: true, fellBackToDefault: false };
      }
      const result = await deductMongoWalletTokens(modelId, modelName, tokenCost);
      setWallet(result.wallet);
      if (result.transaction) {
        setWalletTransactions((prev) => [result.transaction!, ...prev].slice(0, 30));
      }
      const spec = getAIModelSpec(modelId);
      const fellBackToDefault = result.wallet.tokenBalance < spec.tokenCost;
      if (fellBackToDefault) {
        setSelectedModelId(DEFAULT_AI_MODEL_ID);
      }
      return { ok: result.ok, fellBackToDefault };
    },
    [user]
  );

  const handleAuthAction = async () => {
    setAuthError(null);
    if (user) {
      clearMongoToken();
      setUser(null);
      setView('home');
    } else {
      setSignInGateOpen(true);
    }
  };

  const discoverMode =
    view === 'favorites'
      ? 'favorites'
      : view === 'recommendations'
        ? 'recommendations'
        : view === 'my-chatbots'
          ? 'my-chatbots'
          : 'all';

  return (
    <div className="min-h-screen bg-[#08070D] text-[#F4F3F8] flex flex-col">
      {/* Compact 3-zone Top Header */}
      <header className="sticky top-0 z-30 h-16 bg-[#08070D]/90 backdrop-blur-xl border-b border-white/[0.07] px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth >= 1024) {
                setIsDesktopSidebarOpen((v) => !v);
              } else {
                setIsMobileSidebarOpen((v) => !v);
              }
            }}
            aria-label="Toggle sidebar navigation"
            className="p-2 rounded-lg text-[#B4B0C8] hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => navigateToView('home')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] rounded"
          >
            Emberchat
          </button>
        </div>

        <nav
          aria-label="Quick views"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {(
            [
              ['home', 'Home'],
              ['chats', 'Chats'],
              ['lorebooks', 'Lorebooks'],
              ['groups', 'Groups'],
              ['plans', 'Plans'],
              ['leaderboard', 'Leaderboard'],
            ] as Array<[AppView, string]>
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => navigateToView(v)}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                view === v
                  ? 'text-white border-[#8B5CF6]'
                  : 'text-[#9E99B5] hover:text-white border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigateToView('plans')}
                title="View Token Balance & AI Plans"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#100E18] hover:bg-[#181424] border border-white/[0.09] text-xs font-medium text-[#D4C8FF] transition-colors shrink-0 tabular-nums whitespace-nowrap"
              >
                <Coins className="w-3.5 h-3.5 text-[#C4B5FD]" />
                <span>{wallet.tokenBalance.toLocaleString()} tok</span>
              </button>
              <button
                type="button"
                onClick={() => navigateToView('persona')}
                title={`Active persona: ${persona.name}`}
                className="w-9 h-9 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-white text-sm font-semibold flex items-center justify-center transition-colors shrink-0"
              >
                {(user.displayName?.[0] || user.email?.[0] || 'U').toUpperCase()}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleAuthAction}
              className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {authError && (
        <div className="bg-red-950/50 border-b border-red-500/30 px-6 py-2.5 text-xs text-red-200 flex items-center justify-between">
          <span>{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            className="text-white hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Unified Sign-In / Registration Modal (MongoDB Email+Username+Password) */}
      <AuthModal
        isOpen={signInGateOpen && !user}
        onClose={() => {
          setSignInGateOpen(false);
          setPendingBotAfterAuth(null);
          setPendingViewAfterAuth(null);
        }}
        onMongoAuthSuccess={(nextMongoUser) => {
          setAuthError(null);
          setUser(nextMongoUser);
          setSignInGateOpen(false);
        }}
      />

      <BotInfoModal
        bot={inspectedBot}
        isFavorite={inspectedBot ? favoriteIds.includes(inspectedBot.id) : false}
        isLiked={inspectedBot ? likedIds.includes(inspectedBot.id) : false}
        onClose={() => setInspectedBot(null)}
        onStartChat={(bot) => handleStartChat(bot)}
        onToggleFavorite={handleToggleFavorite}
        onToggleLike={handleToggleLike}
      />

      {/* Shell: Collapsible Sidebar + Main Content */}
      <div className="flex flex-1 min-h-0">
        <Sidebar
          activeView={view}
          isDesktopOpen={isDesktopSidebarOpen}
          isMobileOpen={isMobileSidebarOpen}
          user={user}
          tokenBalance={wallet.tokenBalance}
          onNavigate={navigateToView}
          onCreateAction={handleCreateAction}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onAuthAction={handleAuthAction}
        />

        <main className="flex-1 min-w-0">
          {(view === 'home' ||
            view === 'favorites' ||
            view === 'recommendations' ||
            view === 'my-chatbots') && (
            <DiscoverView
              mode={discoverMode}
              bots={allBots}
              favoriteIds={favoriteIds}
              likedIds={likedIds}
              blockedCreators={blockedCreators}
              currentUserId={user?.uid}
              showMature={showMature}
              onToggleMature={handleToggleMature}
              onStartChat={(bot) => handleStartChat(bot)}
              onInspectBot={(bot) => setInspectedBot(bot)}
              onToggleFavorite={handleToggleFavorite}
              onToggleLike={handleToggleLike}
              onUnblockAllCreators={handleUnblockAllCreators}
              onCreateBot={() => handleCreateAction('chatbot')}
              onEditBot={(bot) => {
                setEditingBot(bot);
                setView('create');
              }}
              onDeleteBot={handleDeleteBot}
            />
          )}

          {view === 'chats' && (
            <ChatStudioView
              userId={user?.uid}
              bots={allBots}
              sessions={sessions}
              activeSession={activeSession}
              activeBot={activeBot}
              messages={messages}
              persona={persona}
              savedPersonas={savedPersonas}
              lorebooks={allLorebooks}
              rulebooks={allRulebooks}
              isFavorite={activeBot ? favoriteIds.includes(activeBot.id) : false}
              isLiked={activeBot ? likedIds.includes(activeBot.id) : false}
              isLoadingMessages={isLoadingMessages}
              selectedModelId={selectedModelId}
              tokenBalance={wallet.tokenBalance}
              modelAvailability={modelAvailability}
              onSelectModel={setSelectedModelId}
              onDeductModelTokens={handleDeductModelTokens}
              onOpenPlans={() => setView('plans')}
              onSelectSession={openSession}
              onStartNewChat={(bot) => handleStartChat(bot, true)}
              onDeleteSession={handleDeleteSession}
              onAppendMessage={handleAppendMessage}
              onUpdateMessage={handleUpdateMessage}
              onDeleteMessage={handleDeleteMessage}
              onUpdateMemory={handleUpdateMemory}
              onToggleFavorite={handleToggleFavorite}
              onToggleLike={handleToggleLike}
              onSelectPersona={handleSelectPersona}
              onBlockCreator={handleBlockCreator}
              onBackToDiscover={() => setView('home')}
              onOpenPersonaSettings={() => setView('persona')}
            />
          )}

          {view === 'plans' && (
            <PlansWalletView
              isSignedIn={Boolean(user)}
              userId={user?.uid}
              userEmail={user?.email ?? ''}
              userName={user?.displayName ?? persona.name}
              wallet={wallet}
              transactions={walletTransactions}
              selectedModelId={selectedModelId}
              modelAvailability={modelAvailability}
              onSelectModel={setSelectedModelId}
              onRechargePlan={handleRechargePlan}
              onRequireSignIn={() => setSignInGateOpen(true)}
              onBackToChat={activeSession ? () => setView('chats') : undefined}
            />
          )}

          {(view === 'lorebooks' || view === 'my-lorebooks') && (
            <LorebooksView
              mode={view === 'my-lorebooks' ? 'mine' : 'all'}
              lorebooks={allLorebooks}
              openCreatorOnMount={triggerCreateLore}
              onConsumeCreatorTrigger={() => setTriggerCreateLore(false)}
              onSaveLorebook={handleSaveLorebook}
              onDeleteLorebook={handleDeleteLorebook}
            />
          )}

          {(view === 'rulebooks' || view === 'my-rulebooks') && (
            <RulebooksView
              mode={view === 'my-rulebooks' ? 'mine' : 'all'}
              rulebooks={allRulebooks}
              openCreatorOnMount={triggerCreateRule}
              onConsumeCreatorTrigger={() => setTriggerCreateRule(false)}
              onSaveRulebook={handleSaveRulebook}
              onDeleteRulebook={handleDeleteRulebook}
            />
          )}

          {view === 'groups' && (
            <GroupsView
              bots={allBots}
              rooms={groupRooms}
              persona={persona}
              showMature={showMature}
              openCreatorOnMount={triggerCreateGroup}
              onConsumeCreatorTrigger={() => setTriggerCreateGroup(false)}
              onSaveRoom={handleSaveGroupRoom}
              onDeleteRoom={handleDeleteGroupRoom}
            />
          )}

          {view === 'leaderboard' && (
            <LeaderboardView
              bots={allBots}
              likedIds={likedIds}
              showMature={showMature}
              onStartChat={(bot) => handleStartChat(bot)}
              onInspectBot={(bot) => setInspectedBot(bot)}
            />
          )}

          {view === 'create' && (
            <CreateBotView
              editingBot={editingBot}
              isSignedIn={Boolean(user)}
              onSave={handleSaveBot}
              onCancel={() => {
                setEditingBot(null);
                setView('home');
              }}
            />
          )}

          {view === 'persona' && (
            <PersonaView
              persona={persona}
              savedPersonas={savedPersonas}
              openNewOnMount={triggerCreatePersona}
              onConsumeNewTrigger={() => setTriggerCreatePersona(false)}
              onSelectPersona={handleSelectPersona}
              onSave={handleSavePersona}
              onDeletePersona={handleDeletePersona}
              onBack={() => setView('home')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
