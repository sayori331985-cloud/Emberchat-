import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Send, Sparkles, Trash2, Users, X } from 'lucide-react';
import { CharacterBot, ChatMessage, GroupChatRoom, UserPersona } from '../types';
import { CharacterPortrait } from './CharacterPortrait';

interface GroupsViewProps {
  bots: CharacterBot[];
  rooms: GroupChatRoom[];
  persona: UserPersona;
  showMature: boolean;
  openCreatorOnMount?: boolean;
  onConsumeCreatorTrigger?: () => void;
  onSaveRoom: (room: GroupChatRoom) => void;
  onDeleteRoom: (roomId: string) => void;
}

export function GroupsView({
  bots,
  rooms,
  persona,
  showMature,
  openCreatorOnMount,
  onConsumeCreatorTrigger,
  onSaveRoom,
  onDeleteRoom,
}: GroupsViewProps) {
  const [activeRoomId, setActiveRoomId] = useState<string | null>(rooms[0]?.id ?? null);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [scenario, setScenario] = useState('');
  const [selectedBotIds, setSelectedBotIds] = useState<string[]>([]);
  const [botSearch, setBotSearch] = useState('');
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingSpeaker, setStreamingSpeaker] = useState<CharacterBot | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);

  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeRoomId && rooms[0]) {
      setActiveRoomId(rooms[0].id);
    }
  }, [rooms, activeRoomId]);

  useEffect(() => {
    if (openCreatorOnMount) {
      setIsCreating(true);
      onConsumeCreatorTrigger?.();
    }
  }, [openCreatorOnMount, onConsumeCreatorTrigger]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [rooms, activeRoomId, streamingText]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const roomBots = useMemo(() => {
    if (!activeRoom) return [];
    return activeRoom.botIds
      .map((id) => bots.find((b) => b.id === id))
      .filter((b): b is CharacterBot => Boolean(b));
  }, [activeRoom, bots]);

  const availableBots = useMemo(() => {
    const q = botSearch.trim().toLowerCase();
    return bots.filter((b) => {
      if (!showMature && b.isMature) return false;
      if (!q) return true;
      return b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q);
    });
  }, [bots, showMature, botSearch]);

  const togglePickBot = (botId: string) => {
    setSelectedBotIds((prev) => {
      if (prev.includes(botId)) return prev.filter((id) => id !== botId);
      if (prev.length >= 4) return prev;
      return [...prev, botId];
    });
  };

  const handleCreateRoom = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || selectedBotIds.length < 2) return;
    const picked = selectedBotIds
      .map((id) => bots.find((b) => b.id === id))
      .filter((b): b is CharacterBot => Boolean(b));

    const openingText =
      picked[0]?.greeting ||
      `*Looks around the room as everyone settles in.*`;

    const newRoom: GroupChatRoom = {
      id: `grp_${Date.now().toString(36)}`,
      title: title.trim().slice(0, 80),
      scenario:
        scenario.trim().slice(0, 800) ||
        `${picked.map((b) => b.name).join(', ')} meet in the same scene with ${persona.name || 'you'}.`,
      botIds: selectedBotIds,
      messages: [
        {
          id: `msg_${Date.now()}`,
          role: 'model',
          speakerBotId: picked[0]?.id,
          speakerName: picked[0]?.name || 'Host',
          content: openingText,
          createdAtMs: Date.now(),
        },
      ],
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };

    onSaveRoom(newRoom);
    setActiveRoomId(newRoom.id);
    setIsCreating(false);
    setTitle('');
    setScenario('');
    setSelectedBotIds([]);
  };

  const triggerBotTurn = async (speaker: CharacterBot, roomSnapshot: GroupChatRoom) => {
    if (isStreaming) return;
    setIsStreaming(true);
    setStreamingSpeaker(speaker);
    setStreamingText('');
    setStreamError(null);

    const others = roomSnapshot.botIds
      .filter((id) => id !== speaker.id)
      .map((id) => bots.find((b) => b.id === id))
      .filter((b): b is CharacterBot => Boolean(b));

    try {
      const response = await fetch('/api/chat/group-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeSpeaker: {
            name: speaker.name,
            tagline: speaker.tagline,
            systemPrompt: speaker.systemPrompt,
          },
          otherBots: others.map((b) => ({ name: b.name, tagline: b.tagline })),
          scenario: roomSnapshot.scenario,
          messages: roomSnapshot.messages.map((m) => ({
            role: m.role,
            content: m.content,
            speakerName: m.speakerName,
          })),
          persona,
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || 'Group response failed.');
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
              error?: string;
            };
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.text) {
              accumulated += parsed.text;
              setStreamingText(accumulated);
            }
          } catch (e) {
            if (e instanceof Error && !e.message.includes('JSON')) throw e;
          }
        }
      }

      if (accumulated.trim()) {
        const botMsg: ChatMessage = {
          id: `gmsg_${Date.now().toString(36)}`,
          role: 'model',
          speakerBotId: speaker.id,
          speakerName: speaker.name,
          content: accumulated.trim(),
          createdAtMs: Date.now(),
        };
        onSaveRoom({
          ...roomSnapshot,
          messages: [...roomSnapshot.messages, botMsg],
          updatedAtMs: Date.now(),
        });
      }
    } catch (err) {
      setStreamError(err instanceof Error ? err.message : 'Unable to reach AI.');
    } finally {
      setIsStreaming(false);
      setStreamingSpeaker(null);
      setStreamingText('');
    }
  };

  const handleSendUserMessage = async () => {
    const text = input.trim();
    if (!text || !activeRoom || isStreaming) return;
    setInput('');

    const userMsg: ChatMessage = {
      id: `gmsg_${Date.now().toString(36)}`,
      role: 'user',
      speakerName: persona.name || 'You',
      content: text,
      createdAtMs: Date.now(),
    };

    const updatedRoom: GroupChatRoom = {
      ...activeRoom,
      messages: [...activeRoom.messages, userMsg],
      updatedAtMs: Date.now(),
    };
    onSaveRoom(updatedRoom);

    if (roomBots.length > 0) {
      const lastBotMsg = [...activeRoom.messages].reverse().find((m) => m.role === 'model');
      const nextIndex = lastBotMsg?.speakerBotId
        ? (roomBots.findIndex((b) => b.id === lastBotMsg.speakerBotId) + 1) % roomBots.length
        : 0;
      await triggerBotTurn(roomBots[nextIndex] || roomBots[0], updatedRoom);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] overflow-hidden bg-[#0B0A10]">
      {/* Group List Rail */}
      <aside className="w-full lg:w-[270px] shrink-0 bg-[#100E17] border-b lg:border-b-0 lg:border-r border-white/8 flex flex-col max-h-56 lg:max-h-none">
        <div className="p-4 border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#A78BFA]" />
            <span className="font-display text-sm font-semibold text-white">Group Chats</span>
          </div>
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-xs font-medium text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {rooms.length === 0 ? (
            <p className="text-xs text-[#736F8C] p-3">
              No group rooms yet. Pick 2–4 characters to start a group scene.
            </p>
          ) : (
            rooms.map((room) => {
              const selected = room.id === activeRoom?.id && !isCreating;
              return (
                <div
                  key={room.id}
                  onClick={() => {
                    setIsCreating(false);
                    setActiveRoomId(room.id);
                  }}
                  className={`group flex items-center justify-between gap-2 p-2.5 rounded-lg cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#1B1826] border border-[#8B5CF6]/35'
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">{room.title}</p>
                    <p className="text-[11px] text-[#8B87A3] truncate">
                      {room.botIds.length} characters · {room.messages.length} msgs
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteRoom(room.id);
                      if (activeRoomId === room.id) setActiveRoomId(null);
                    }}
                    aria-label={`Delete ${room.title}`}
                    className="opacity-0 group-hover:opacity-100 p-1 text-[#736F8C] hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Group Stage */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {isCreating ? (
          <div className="flex-1 overflow-y-auto p-5 sm:p-8">
            <form
              onSubmit={handleCreateRoom}
              className="max-w-2xl mx-auto bg-[#14121D] border border-white/10 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-white">
                  Create Group Chat
                </h2>
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="p-1.5 text-[#A5A1B8] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="grp-title" className="block text-xs font-medium text-[#D4D2E0]">
                  Room Title *
                </label>
                <input
                  id="grp-title"
                  required
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Midnight Velvet Lounge"
                  className="w-full px-3.5 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="grp-scen" className="block text-xs font-medium text-[#D4D2E0]">
                  Shared Scenario
                </label>
                <textarea
                  id="grp-scen"
                  rows={2}
                  maxLength={800}
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  placeholder="Describe where the characters are meeting and why..."
                  className="w-full px-3.5 py-2 bg-[#0B0A10] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-y"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#D4D2E0]">
                    Select 2–4 Characters ({selectedBotIds.length}/4) *
                  </span>
                  <input
                    type="search"
                    value={botSearch}
                    onChange={(e) => setBotSearch(e.target.value)}
                    placeholder="Filter characters..."
                    className="px-2.5 py-1 bg-[#0B0A10] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {availableBots.map((bot) => {
                    const picked = selectedBotIds.includes(bot.id);
                    return (
                      <button
                        key={bot.id}
                        type="button"
                        onClick={() => togglePickBot(bot.id)}
                        className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors ${
                          picked
                            ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                            : 'bg-[#0B0A10] border-white/8 text-[#D4D2E0] hover:border-white/20'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0">
                          <CharacterPortrait
                            name={bot.name}
                            avatarUrl={bot.avatarUrl}
                            themePalette={bot.themePalette}
                            motif={bot.motif}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{bot.name}</p>
                          <p className="text-[11px] text-[#8B87A3] truncate">
                            {bot.category} · {bot.pov}
                          </p>
                        </div>
                        {picked && <Check className="w-4 h-4 text-[#C4B5FD] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 rounded-lg bg-[#1B1826] border border-white/10 text-xs font-medium text-[#D4D2E0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedBotIds.length < 2 || !title.trim()}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] disabled:opacity-45 text-xs font-medium text-white"
                >
                  Start Group Chat
                </button>
              </div>
            </form>
          </div>
        ) : !activeRoom ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Multi-Character Group Chats
            </h2>
            <p className="text-sm text-[#A5A1B8] max-w-md">
              Bring 2 to 4 AI characters into one shared scene and direct who speaks next.
            </p>
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="px-5 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-sm font-medium text-white"
            >
              Create Group Chat
            </button>
          </div>
        ) : (
          <>
            <div className="px-4 sm:px-6 py-3 border-b border-white/8 bg-[#100E17] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-white truncate">
                  {activeRoom.title}
                </h2>
                <p className="text-xs text-[#8B87A3] truncate">{activeRoom.scenario}</p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-[#8B87A3] mr-1">Cue reply:</span>
                {roomBots.map((bot) => (
                  <button
                    key={bot.id}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => triggerBotTurn(bot, activeRoom)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#14121D] hover:bg-[#1B1826] border border-white/10 text-xs text-[#E6E4F0] disabled:opacity-45"
                  >
                    <Sparkles className="w-3 h-3 text-[#A78BFA]" />
                    <span>{bot.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
              <div className="max-w-2xl mx-auto space-y-4">
                {activeRoom.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const speakerBot = msg.speakerBotId
                    ? bots.find((b) => b.id === msg.speakerBotId)
                    : undefined;

                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && speakerBot && (
                        <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-1 border border-white/10">
                          <CharacterPortrait
                            name={speakerBot.name}
                            avatarUrl={speakerBot.avatarUrl}
                            themePalette={speakerBot.themePalette}
                            motif={speakerBot.motif}
                          />
                        </div>
                      )}
                      <div
                        className={`max-w-[82%] space-y-1 ${
                          isUser ? 'items-end flex flex-col' : ''
                        }`}
                      >
                        <span className="text-xs text-[#8B87A3]">
                          {isUser
                            ? persona.name || 'You'
                            : msg.speakerName || speakerBot?.name || 'Character'}
                        </span>
                        <div
                          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                            isUser
                              ? 'bg-[#261D3D] border border-[#8B5CF6]/30 text-[#F4F3F8]'
                              : 'bg-[#14121D] border border-white/8 text-[#F4F3F8]'
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {isStreaming && streamingSpeaker && (
                  <div className="flex gap-3 justify-start">
                    <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-1 border border-white/10">
                      <CharacterPortrait
                        name={streamingSpeaker.name}
                        avatarUrl={streamingSpeaker.avatarUrl}
                        themePalette={streamingSpeaker.themePalette}
                        motif={streamingSpeaker.motif}
                      />
                    </div>
                    <div className="max-w-[82%] space-y-1">
                      <span className="text-xs text-[#8B87A3]">{streamingSpeaker.name}</span>
                      <div className="rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap bg-[#14121D] border border-white/8 text-[#F4F3F8]">
                        {streamingText || 'Typing...'}
                      </div>
                    </div>
                  </div>
                )}

                {streamError && (
                  <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg p-3">
                    {streamError}
                  </p>
                )}

                <div ref={feedEndRef} />
              </div>
            </div>

            <div className="border-t border-white/8 bg-[#100E17] px-4 sm:px-6 py-3">
              <div className="max-w-2xl mx-auto flex items-end gap-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendUserMessage();
                    }
                  }}
                  rows={1}
                  placeholder="Speak to the group..."
                  className="flex-1 bg-[#14121D] border border-white/10 focus:border-[#8B5CF6] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-[#736F8C] focus:outline-none resize-none"
                />
                <button
                  type="button"
                  disabled={!input.trim() || isStreaming}
                  onClick={handleSendUserMessage}
                  aria-label="Send message to group"
                  className="w-10 h-10 rounded-xl bg-[#8B5CF6] hover:bg-[#9D74F7] disabled:opacity-40 text-white flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
