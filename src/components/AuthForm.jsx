'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { Eye, EyeOff, RefreshCw, ArrowRight, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';

const AuthWebGLCanvas = dynamic(() => import('@/components/AuthWebGLCanvas'), {
  ssr: false,
});

export default function AuthForm({ mode }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState('error');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // 2FA Specific States
  const [is2FAStep, setIs2FAStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const rootRef = useRef(null);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  // Check if directed to login due to missing 2FA
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('needs2fa') === '1') {
        fetch('/api/auth/me')
          .then((res) => res.json())
          .then((data) => {
            if (data.user?.role === 'admin') {
              setIs2FAStep(true);
              setOtpEmail(data.user.email || '');
              triggerSendOtp();
            }
          })
          .catch(() => {});
      }
    }
  }, []);

  // Cooldown countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Serene Cinematic GSAP Fade-In
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.cinema-reveal',
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          stagger: 0.08,
          ease: 'power3.out',
        }
      );
    }, rootRef);

    return () => ctx.revert();
  }, [mode, is2FAStep]);

  const triggerSendOtp = async () => {
    try {
      const res = await fetch('/api/auth/admin-2fa/send', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setResendCooldown(60);
        setMessageTone('info');
        setMessage('A 6-digit verification code has been sent to your email.');
      } else {
        setMessageTone('error');
        setMessage(data.error || 'Failed to dispatch code');
      }
    } catch {
      setMessageTone('error');
      setMessage('Network error while dispatching code');
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/admin-2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');

      window.location.href = '/admin';
    } catch (err) {
      setMessageTone('error');
      setMessage(err.message || 'Verification failed');
      setBusy(false);
    }
  };

  const handleCancel2FA = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut().catch(() => {});
    setIs2FAStep(false);
    setOtpCode('');
    setMessage('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');

    if (mode === 'signup' && form.password !== form.confirm) {
      setMessageTone('error');
      return setMessage('Passwords do not match.');
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      let result;

      if (mode === 'login') {
        result = await supabase.auth.signInWithPassword({
          email: form.email,
          password: form.password,
        });
      } else if (mode === 'signup') {
        const response = await fetch('/api/auth/me', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: form.name, email: form.email, password: form.password }),
        });
        const data = await response.json();
        if (!response.ok) {
          result = { error: { message: data.error } };
        } else {
          setMessageTone('success');
          setMessage(data.needsEmailConfirmation ? 'Check your email to confirm your account.' : 'Account created.');
          window.location.href = data.needsEmailConfirmation ? '/login' : '/';
          return;
        }
      } else {
        result = await supabase.auth.resetPasswordForEmail(form.email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
      }

      if (result?.error) {
        setMessageTone('error');
        setMessage(result.error.message);
      } else if (mode === 'login') {
        const next = new URLSearchParams(window.location.search).get('next');
        const profileResponse = await fetch('/api/auth/me');
        const profileData = await profileResponse.json();

        if (profileData.user?.role === 'admin') {
          setIs2FAStep(true);
          setOtpEmail(profileData.user.email || form.email);
          triggerSendOtp();
          setBusy(false);
          return;
        }

        const target = next?.startsWith('/') ? next : '/';
        window.location.href = target;
      } else {
        setMessageTone('success');
        setMessage('Check your email for the recovery link.');
      }
    } catch {
      setMessageTone('error');
      setMessage('Authentication failed. Please check your credentials.');
    } finally {
      if (!is2FAStep) setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-3.5 text-sm text-white placeholder-white/30 outline-none backdrop-blur-md transition-all duration-300 focus:border-white/35 focus:bg-white/[0.07] focus:shadow-[0_0_24px_rgba(255,255,255,0.06)] hover:border-white/15';

  const renderMessage = () => {
    if (!message) return null;
    const isSuccess = messageTone === 'success';
    const isInfo = messageTone === 'info';
    return (
      <div
        className={`mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed backdrop-blur-md ${
          isSuccess
            ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
            : isInfo
            ? 'border-white/15 bg-white/[0.05] text-white/80'
            : 'border-amber-400/25 bg-amber-500/10 text-amber-200'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
        ) : (
          <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${isInfo ? 'text-white/70' : 'text-amber-400'}`} />
        )}
        <span>{message}</span>
      </div>
    );
  };

  const title = is2FAStep
    ? 'Verify identity.'
    : mode === 'login'
    ? 'Enter the studio.'
    : mode === 'signup'
    ? 'Create account.'
    : 'Reset access.';

  const subtitle = is2FAStep
    ? `Enter the 6-digit code sent to ${otpEmail}`
    : mode === 'login'
    ? 'Sign in to access your tools and library.'
    : mode === 'signup'
    ? 'Join to unlock studio downloads and reviews.'
    : 'We will send a secure recovery link to your email.';

  return (
    <main
      ref={rootRef}
      className="relative min-h-screen w-full overflow-hidden bg-[#040508] text-white flex flex-col justify-between px-6 py-10 selection:bg-white selection:text-black"
    >
      {/* Minimal Atmospheric Cinema Light & 35mm Grain */}
      <AuthWebGLCanvas />

      {/* Quiet Top Brand Wordmark */}
      <header className="cinema-reveal relative z-10 flex justify-center pt-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.38em] text-white/55">
          DavinciWaleBhaiya
        </span>
      </header>

      {/* Centered Minimalist Form */}
      <section className="relative z-10 w-full max-w-[370px] mx-auto my-auto py-10">
        <div className="cinema-reveal text-center mb-8">
          {is2FAStep && (
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-white/15 bg-white/[0.04] mb-4">
              <ShieldCheck className="w-4 h-4 text-white/80" />
            </div>
          )}
          <h1 className="text-3xl sm:text-[34px] font-semibold tracking-[-0.03em] text-white">
            {title}
          </h1>
          <p className="mt-2 text-xs text-white/45 leading-relaxed">
            {subtitle}
          </p>
        </div>

        {is2FAStep ? (
          <div className="cinema-reveal">
            <form onSubmit={handleVerify2FA} className="space-y-3.5">
              <input
                type="text"
                required
                maxLength={6}
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3.5 text-center font-mono text-2xl font-medium tracking-[0.45em] text-white placeholder-white/20 outline-none backdrop-blur-md transition-all focus:border-white/40"
              />

              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="w-full rounded-xl bg-white px-4 py-3.5 text-sm font-medium text-black transition-all duration-300 hover:bg-white/90 hover:shadow-[0_0_28px_rgba(255,255,255,0.16)] disabled:opacity-45 flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying…</span>
                  </>
                ) : (
                  <span>Verify & Continue</span>
                )}
              </button>
            </form>

            {renderMessage()}

            <div className="mt-6 flex items-center justify-between text-xs text-white/40">
              <button
                type="button"
                disabled={resendCooldown > 0}
                onClick={triggerSendOtp}
                className="hover:text-white disabled:opacity-40 transition-colors"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
              </button>
              <button
                type="button"
                onClick={handleCancel2FA}
                className="hover:text-white transition-colors"
              >
                Switch account
              </button>
            </div>
          </div>
        ) : (
          <div className="cinema-reveal">
            <form onSubmit={submit} className="space-y-3">
              {mode === 'signup' && (
                <input
                  required
                  type="text"
                  className={inputClass}
                  placeholder="Full name"
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                />
              )}

              <input
                required
                type="email"
                className={inputClass}
                placeholder="Email address"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />

              {mode !== 'forgot' && (
                <div className="relative">
                  <input
                    required
                    minLength={8}
                    type={showPassword ? 'text' : 'password'}
                    className={`${inputClass} pr-11`}
                    placeholder="Password"
                    value={form.password}
                    onChange={(e) => set('password', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/75 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {mode === 'signup' && (
                <div className="relative">
                  <input
                    required
                    minLength={8}
                    type={showConfirm ? 'text' : 'password'}
                    className={`${inputClass} pr-11`}
                    placeholder="Confirm password"
                    value={form.confirm}
                    onChange={(e) => set('confirm', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/75 transition-colors"
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}

              <div className="pt-1.5">
                <button
                  disabled={busy}
                  className="group w-full rounded-xl bg-white px-4 py-3.5 text-sm font-medium text-black transition-all duration-300 hover:bg-white/90 hover:shadow-[0_0_30px_rgba(255,255,255,0.18)] active:scale-[0.99] disabled:opacity-45 flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Please wait…</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === 'login'
                          ? 'Continue'
                          : mode === 'signup'
                          ? 'Create account'
                          : 'Send reset link'}
                      </span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {renderMessage()}

            {/* Quiet Minimal Footer Links */}
            <div className="mt-6 flex items-center justify-center gap-4 text-xs text-white/40">
              {mode === 'login' && (
                <>
                  <a className="hover:text-white transition-colors" href="/signup">
                    Create account
                  </a>
                  <span className="text-white/20">&middot;</span>
                  <a className="hover:text-white transition-colors" href="/forgot-password">
                    Forgot password
                  </a>
                </>
              )}
              {mode === 'signup' && (
                <a className="hover:text-white transition-colors" href="/login">
                  Already have an account? <span className="text-white/75">Sign in</span>
                </a>
              )}
              {mode === 'forgot' && (
                <a className="hover:text-white transition-colors" href="/login">
                  Back to sign in
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Quiet Legal Footer */}
      <footer className="cinema-reveal relative z-10 flex items-center justify-center gap-5 pb-2 text-[11px] text-white/25">
        <a href="/privacy" className="hover:text-white/60 transition-colors">
          Privacy
        </a>
        <span>&middot;</span>
        <a href="/terms" className="hover:text-white/60 transition-colors">
          Terms
        </a>
      </footer>
    </main>
  );
}
