'use client';

import { useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { X, Mail, Lock, User, Eye, EyeOff, RefreshCw, AlertCircle } from 'lucide-react';

export default function LoginModal({
  open,
  onClose,
  onSuccess,
  subtitle = 'Sign in or create an account to continue.',
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const set = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup' && form.password !== form.confirm) {
      return setError('Passwords do not match.');
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();

      if (mode === 'login') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: form.email.trim(),
          password: form.password,
        });
        if (signInErr) {
          setError(signInErr.message);
          setBusy(false);
          return;
        }
      } else {
        const res = await fetch('/api/auth/me', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Unable to create account.');
          setBusy(false);
          return;
        }
      }

      setBusy(false);
      onClose?.();
      onSuccess?.();
    } catch {
      setError('Authentication failed. Please try again.');
      setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-white/[0.08] bg-[#111114] pl-10 pr-4 py-3 text-sm text-white placeholder-white/30 outline-none transition-all focus:border-[#0a7cff]/60 focus:bg-[#0d0e12]';

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[390px] rounded-2xl border border-white/[0.1] bg-[#161619] p-7 shadow-[0_25px_90px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/[0.06] transition-colors"
          aria-label="Close login popup"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Split-Ring Emblem */}
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-xl border border-white/[0.1] bg-[#1d1d22] flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-5 h-5">
              <path d="M16 4 A12 12 0 0 1 28 16" fill="none" stroke="#93c5fd" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M28 16 A12 12 0 0 1 16 28" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M16 28 A12 12 0 0 1 4 16" fill="none" stroke="#60a5fa" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M4 16 A12 12 0 0 1 16 4" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        <div className="text-center mb-5">
          <h2 className="text-xl font-semibold text-white">
            {mode === 'login' ? 'Sign in to continue' : 'Create Account'}
          </h2>
          <p className="mt-1 text-xs text-white/50">{subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                required
                type="text"
                className={inputClass}
                placeholder="Full name"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
              />
            </div>
          )}

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              required
              type="email"
              className={inputClass}
              placeholder="email address"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
            />
          </div>

          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              required
              minLength={8}
              type={showPassword ? 'text' : 'password'}
              className={`${inputClass} pr-10`}
              placeholder="Password"
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/75"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {mode === 'signup' && (
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                required
                minLength={8}
                type={showPassword ? 'text' : 'password'}
                className={inputClass}
                placeholder="Confirm password"
                value={form.confirm}
                onChange={(e) => set('confirm', e.target.value)}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#0a7cff] hover:bg-[#1e88ff] px-4 py-3 text-sm font-medium text-white shadow-[0_8px_24px_rgba(10,124,255,0.28)] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {busy ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Please wait…</span>
              </>
            ) : (
              <span>{mode === 'login' ? 'Login & Continue' : 'Create Account & Continue'}</span>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-white/[0.06] text-center text-xs text-white/45">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account yet?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                className="text-white font-medium hover:text-sky-300"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="text-white font-medium hover:text-sky-300"
              >
                Login
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
