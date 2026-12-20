import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Coins,
  Compass,
  Folder,
  Heart,
  Home,
  LogIn,
  LogOut,
  MessageSquare,
  PlusSquare,
  ScrollText,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AppUser, AppView } from '../types';

export type CreateTarget = 'chatbot' | 'lorebook' | 'rulebook' | 'group' | 'persona';

interface SidebarProps {
  activeView: AppView;
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  user: AppUser | null;
  tokenBalance: number;
  onNavigate: (view: AppView) => void;
  onCreateAction: (target: CreateTarget) => void;
  onCloseMobile: () => void;
  onAuthAction: () => void;
}

export function Sidebar({
  activeView,
  isDesktopOpen,
  isMobileOpen,
  user,
  tokenBalance,
  onNavigate,
  onCreateAction,
  onCloseMobile,
  onAuthAction,
}: SidebarProps) {
  const [createExpanded, setCreateExpanded] = useState(false);
  const [creationsExpanded, setCreationsExpanded] = useState(true);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const handleCreate = (target: CreateTarget) => {
    onCreateAction(target);
    onCloseMobile();
  };

  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#171324] text-white'
        : 'text-[#A8A3BE] hover:text-white hover:bg-white/[0.04]'
    }`;

  const subItemClass = (isActive: boolean) =>
    `w-full flex items-center gap-2.5 pl-10 pr-3 py-2 rounded-lg text-sm transition-colors ${
      isActive
        ? 'bg-[#171324] text-white font-medium'
        : 'text-[#9E99B5] hover:text-white hover:bg-white/[0.04]'
    }`;

  const sidebarBody = (
    <div className="flex flex-col h-full bg-[#0C0A13] border-r border-white/[0.07] select-none">
      {/* Mobile Header inside Drawer */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-white/8 lg:hidden shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-white">
          Emberchat
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="p-2 rounded-lg text-[#A5A1B8] hover:text-white hover:bg-white/5"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        aria-label="Sidebar navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        <button
          type="button"
          onClick={() => handleNav('home')}
          className={navItemClass(activeView === 'home')}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav('chats')}
          className={navItemClass(activeView === 'chats')}
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span>Chats</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav('lorebooks')}
          className={navItemClass(activeView === 'lorebooks')}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left">Lorebooks</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav('rulebooks')}
          className={navItemClass(activeView === 'rulebooks')}
        >
          <ScrollText className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left">Rulebooks</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav('plans')}
          className={navItemClass(activeView === 'plans')}
        >
          <Coins className="w-4 h-4 shrink-0 text-[#C4B5FD]" />
          <span className="flex-1 text-left">Plans &amp; Tokens</span>
          <span className="text-[11px] font-mono tabular-nums text-[#C4B5FD]">
            {tokenBalance.toLocaleString()}
          </span>
        </button>

        <div className="pt-2 mt-2 border-t border-white/8 space-y-1">
          <button
            type="button"
            onClick={() => setCreateExpanded((v) => !v)}
            aria-expanded={createExpanded}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-[#B4B0C8] hover:text-white hover:bg-white/5 transition-colors"
          >
            <span className="flex items-center gap-3">
              <PlusSquare className="w-4 h-4 shrink-0" />
              <span>Create</span>
            </span>
            {createExpanded ? (
              <ChevronDown className="w-4 h-4 text-[#736F8C]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[#736F8C]" />
            )}
          </button>

          {createExpanded && (
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleCreate('chatbot')}
                className={subItemClass(activeView === 'create')}
              >
                <span>Chatbot</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreate('lorebook')}
                className={subItemClass(false)}
              >
                <span>Lorebook</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreate('rulebook')}
                className={subItemClass(false)}
              >
                <span>Rulebook</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreate('group')}
                className={subItemClass(false)}
              >
                <span>Group Chat</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreate('persona')}
                className={subItemClass(false)}
              >
                <span>Persona</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCreationsExpanded((v) => !v)}
            aria-expanded={creationsExpanded}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-[#B4B0C8] hover:text-white hover:bg-white/5 transition-colors"
          >
            <span className="flex items-center gap-3">
              <Folder className="w-4 h-4 shrink-0" />
              <span>My Creations</span>
            </span>
            {creationsExpanded ? (
              <ChevronDown className="w-4 h-4 text-[#736F8C]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[#736F8C]" />
            )}
          </button>

          {creationsExpanded && (
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleNav('my-chatbots')}
                className={subItemClass(activeView === 'my-chatbots')}
              >
                <span>Chatbots</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('my-lorebooks')}
                className={subItemClass(activeView === 'my-lorebooks')}
              >
                <span>Lorebooks</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('my-rulebooks')}
                className={subItemClass(activeView === 'my-rulebooks')}
              >
                <span>Rulebooks</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('groups')}
                className={subItemClass(activeView === 'groups')}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Groups</span>
              </button>
            </div>
          )}
        </div>

        <div className="pt-2 mt-2 border-t border-white/8 space-y-1">
          <button
            type="button"
            onClick={() => handleNav('favorites')}
            className={navItemClass(activeView === 'favorites')}
          >
            <Heart className="w-4 h-4 shrink-0" />
            <span>Favorites</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('recommendations')}
            className={navItemClass(activeView === 'recommendations')}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Recommendations</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('persona')}
            className={navItemClass(activeView === 'persona')}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>My Personas</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('leaderboard')}
            className={navItemClass(activeView === 'leaderboard')}
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>Leaderboard</span>
          </button>
        </div>
      </nav>

      {/* Bottom Auth Footer */}
      <div className="p-3 border-t border-white/8 shrink-0">
        {user ? (
          <div className="space-y-2">
            <div className="px-2 py-1 flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full bg-[#8B5CF6] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {(user.displayName?.[0] || user.email?.[0] || 'U').toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">
                  {user.displayName || 'Signed In'}
                </p>
                <p className="text-[11px] text-[#736F8C] truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onAuthAction();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#14121D] hover:bg-[#1B1826] border border-white/10 text-sm font-medium text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onAuthAction();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#9D74F7] text-sm font-medium text-white transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      {isDesktopOpen && (
        <aside className="hidden lg:block w-[235px] shrink-0 sticky top-16 h-[calc(100vh-64px)]">
          {sidebarBody}
        </aside>
      )}

      {/* Mobile slide-over drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[265px] max-w-[82vw] h-full">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}

export { Compass };
