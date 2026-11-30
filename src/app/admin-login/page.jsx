'use client';

import { useState, useEffect } from 'react';
import { ShieldCheck, ArrowRight, RefreshCw, Lock, Mail } from 'lucide-react';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState('credentials'); // 'credentials' | 'otp'
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || 'Invalid credentials.');
      } else if (data.requiresOtp) {
        setStep('otp');
        setCooldown(60);
        setMessage('A 6-digit verification code has been sent to your admin email.');
      }
    } catch {
      setMessage('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || 'Verification failed.');
        setBusy(false);
      } else {
        window.location.href = '/admin';
      }
    } catch {
      setMessage('Network error during verification.');
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        setCooldown(60);
        setMessage('New 6-digit code dispatched.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#05070d] text-white flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#080c16]/90 p-7 sm:p-9 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="p-2 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/30">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-blue-300">
            DavinciWaleBhaiya // Admin Console
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-white mb-1.5">
          {step === 'credentials' ? 'Admin Sign In' : 'Verify Admin OTP'}
        </h1>
        <p className="text-xs text-white/50 mb-6 leading-relaxed">
          {step === 'credentials'
            ? 'Dedicated administrator access. Does not affect your storefront customer session.'
            : `Enter the 6-digit code sent to ${email}`}
        </p>

        {step === 'credentials' ? (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Admin email"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-10 pr-4 py-3 text-sm text-white placeholder-white/30 outline-none focus:border-blue-400/60"
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Admin password"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-10 pr-4 py-3 text-sm text-white placeholder-white/30 outline-none focus:border-blue-400/60"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 disabled:opacity-50 transition-all"
            >
              {busy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Authenticating…</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <input
              type="text"
              required
              maxLength={6}
              autoFocus
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
              className="w-full rounded-2xl border border-blue-400/40 bg-black/60 px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.45em] text-blue-300 placeholder-white/20 outline-none focus:border-blue-400"
            />

            <button
              type="submit"
              disabled={busy || otpCode.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 disabled:opacity-50 transition-all"
            >
              {busy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying…</span>
                </>
              ) : (
                <>
                  <span>Verify & Enter Admin</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="pt-3 flex items-center justify-between text-xs text-white/50">
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={handleResend}
                className="hover:text-white disabled:opacity-40 font-mono text-[11px]"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setOtpCode('');
                  setMessage('');
                }}
                className="hover:text-white text-[11px]"
              >
                Change Account
              </button>
            </div>
          </form>
        )}

        {message && (
          <p className="mt-4 text-xs text-center text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded-xl p-2.5">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
