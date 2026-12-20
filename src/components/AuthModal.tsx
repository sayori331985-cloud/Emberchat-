import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, User as UserIcon, X } from 'lucide-react';
import { AppUser } from '../types';
import { loginWithMongo, registerWithMongo } from '../lib/mongoClient';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMongoAuthSuccess: (user: AppUser) => void;
}

type AuthMode = 'login' | 'register';

export function AuthModal({
  isOpen,
  onClose,
  onMongoAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mongoWarning, setMongoWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch('/api/db/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((status: { configured?: boolean; connected?: boolean; error?: string } | null) => {
        if (cancelled || !status) return;
        if (!status.configured) {
          setMongoWarning(
            'MongoDB is not configured yet. Add MONGODB_URI in Settings > Secrets to enable sign-in and account storage.'
          );
        } else if (!status.connected) {
          setMongoWarning(
            status.error ||
              'MongoDB is currently unreachable. Check MONGODB_URI in Settings > Secrets.'
          );
        } else {
          setMongoWarning(null);
        }
      })
      .catch(() => {
        // ignore probe failures
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const busy = isSubmitting;

  const handleSwitchMode = (nextMode: AuthMode) => {
    if (busy) return;
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (mode === 'register') {
      const trimmedEmail = email.trim();
      const trimmedUsername = username.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(trimmedUsername)) {
        setError('Username must be 3–32 characters using letters, numbers, _, ., or -.');
        return;
      }
      if (password.length < 8 || password.length > 128) {
        setError('Password must be at least 8 characters long.');
        return;
      }

      setIsSubmitting(true);
      try {
        const user = await registerWithMongo({
          email: trimmedEmail,
          username: trimmedUsername,
          password,
        });
        setPassword('');
        onMongoAuthSuccess(user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not create account.');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      const trimmedId = identifier.trim();
      if (!trimmedId || !password) {
        setError('Enter your email or username and your password.');
        return;
      }

      setIsSubmitting(true);
      try {
        const user = await loginWithMongo({
          identifier: trimmedId,
          password,
        });
        setPassword('');
        onMongoAuthSuccess(user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid login credentials.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="max-w-md w-full bg-[#100E18] border border-white/[0.12] rounded-2xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-white">
              {mode === 'login' ? 'Sign in to Emberchat' : 'Create your account'}
            </h2>
            <p className="text-xs text-[#9E99B5]">
              {mode === 'login'
                ? 'Access your chats, custom characters, and token wallet.'
                : 'Save your email, username, bots, and token balance securely.'}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-[#9E99B5] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#08070D] border border-white/[0.07]">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSwitchMode('login')}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-[#1B162B] text-white border border-white/[0.08]'
                : 'text-[#8B87A3] hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSwitchMode('register')}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'register'
                ? 'bg-[#1B162B] text-white border border-white/[0.08]'
                : 'text-[#8B87A3] hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        {mongoWarning && (
          <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
            {mongoWarning}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {mode === 'register' ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#D4D2E0]">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#736F8C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={busy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#08070D] border border-white/[0.1] focus:border-[#8B5CF6] focus:outline-none text-sm text-white placeholder:text-[#5F5B75]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-username" className="block text-xs font-medium text-[#D4D2E0]">
                  Username
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#736F8C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    required
                    disabled={busy}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="creator_name"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#08070D] border border-white/[0.1] focus:border-[#8B5CF6] focus:outline-none text-sm text-white placeholder:text-[#5F5B75]"
                  />
                </div>
                <p className="text-[11px] text-[#736F8C]">
                  3–32 characters: letters, numbers, underscores, dots, or hyphens.
                </p>
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="auth-identifier" className="block text-xs font-medium text-[#D4D2E0]">
                Email or Username
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#736F8C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-identifier"
                  type="text"
                  autoComplete="username"
                  required
                  disabled={busy}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com or username"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#08070D] border border-white/[0.1] focus:border-[#8B5CF6] focus:outline-none text-sm text-white placeholder:text-[#5F5B75]"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#D4D2E0]">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#736F8C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                disabled={busy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#08070D] border border-white/[0.1] focus:border-[#8B5CF6] focus:outline-none text-sm text-white placeholder:text-[#5F5B75]"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#736F8C] hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/35 text-xs text-red-200 leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#9D74F7] disabled:opacity-55 text-sm font-semibold text-white transition-colors"
          >
            {isSubmitting
              ? mode === 'register'
                ? 'Creating account...'
                : 'Signing in...'
              : mode === 'register'
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
