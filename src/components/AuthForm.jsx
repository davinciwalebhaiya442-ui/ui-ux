'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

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

  // Editorial Masked Reveal Animation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.ed-line',
        { yPercent: 110, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.95,
          stagger: 0.08,
          ease: 'power3.out',
        }
      );

      gsap.fromTo(
        '.ed-fade',
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          stagger: 0.06,
          delay: 0.16,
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
        setMessage('A 6-digit verification code has been dispatched to your email.');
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
        setMessage('Recovery link sent. Please check your inbox.');
      }
    } catch {
      setMessageTone('error');
      setMessage('Authentication failed. Please check your credentials.');
    } finally {
      if (!is2FAStep) setBusy(false);
    }
  };

  const renderMessage = () => {
    if (!message) return null;
    const toneClass =
      messageTone === 'success'
        ? 'border-[#9ec7a7]/60 text-[#c9e7cf]'
        : messageTone === 'info'
        ? 'border-[#d4c5b2]/50 text-[#e8dfd3]'
        : 'border-[#d99b78]/60 text-[#efc3aa]';

    return (
      <p className={`mt-5 border-l pl-3 py-0.5 text-xs leading-relaxed ${toneClass}`}>
        {message}
      </p>
    );
  };

  const renderTitle = () => {
    if (is2FAStep) {
      return (
        <>
          Verify <span className="font-serif italic font-normal text-[#D8CEC0]">identity.</span>
        </>
      );
    }
    if (mode === 'login') {
      return (
        <>
          Enter <span className="font-serif italic font-normal text-[#D8CEC0]">the studio.</span>
        </>
      );
    }
    if (mode === 'signup') {
      return (
        <>
          Create <span className="font-serif italic font-normal text-[#D8CEC0]">an account.</span>
        </>
      );
    }
    return (
      <>
        Reset <span className="font-serif italic font-normal text-[#D8CEC0]">your key.</span>
      </>
    );
  };

  const subtitle = is2FAStep
    ? `Enter the 6-digit security code dispatched to ${otpEmail}.`
    : mode === 'login'
    ? 'Sign in to access your color tools, licenses, and library.'
    : mode === 'signup'
    ? 'Create a member profile to enter the studio.'
    : 'Enter your email to receive a password recovery link.';

  return (
    <main
      ref={rootRef}
      className="relative min-h-screen w-full overflow-hidden bg-[#060607] text-[#ECEBE8] flex flex-col justify-between px-6 sm:px-12 py-8 sm:py-10 selection:bg-[#ECEBE8] selection:text-[#060607]"
    >
      {/* 35mm Warm Tungsten & Silver-Halide WebGL Atmosphere */}
      <AuthWebGLCanvas />

      {/* Quiet Editorial Top Bar */}
      <header className="ed-fade relative z-10 flex items-center justify-between">
        <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#ECEBE8]/75">
          DavinciWaleBhaiya
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#8C8984]">
          Suite 01 — Private Access
        </span>
      </header>

      {/* Bare Architectural Centerpiece (Zero SaaS Card, Zero Icons) */}
      <section className="relative z-10 w-full max-w-[400px] mx-auto my-auto py-12">
        <div className="mb-10">
          <h1 className="text-[36px] sm:text-[42px] font-medium tracking-[-0.03em] leading-[1.08] text-[#ECEBE8]">
            <span className="block overflow-hidden pb-1">
              <span className="ed-line block">{renderTitle()}</span>
            </span>
          </h1>
          <p className="ed-fade mt-3 text-[13px] text-[#8C8984] leading-relaxed">
            {subtitle}
          </p>
        </div>

        {is2FAStep ? (
          <div className="ed-fade">
            <form onSubmit={handleVerify2FA} className="space-y-7">
              <div className="relative group">
                <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C8984] mb-1">
                  Verification Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full bg-transparent border-b border-white/15 py-2.5 font-mono text-2xl tracking-[0.45em] text-[#ECEBE8] placeholder-white/15 outline-none transition-colors duration-300 focus:border-[#D8CEC0]"
                />
              </div>

              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="group w-full rounded-full bg-[#ECEBE8] text-[#09090B] px-6 py-3.5 text-xs font-medium tracking-wide transition-all duration-300 hover:bg-white disabled:opacity-40 flex items-center justify-between"
              >
                <span>{busy ? 'Verifying…' : 'Verify & enter'}</span>
                <span className="transition-transform duration-300 group-hover:translate-x-1">&rarr;</span>
              </button>
            </form>

            {renderMessage()}

            <div className="mt-8 flex items-center justify-between text-xs text-[#8C8984]">
              <button
                type="button"
                disabled={resendCooldown > 0}
                onClick={triggerSendOtp}
                className="hover:text-[#ECEBE8] disabled:opacity-40 transition-colors"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
              </button>
              <button
                type="button"
                onClick={handleCancel2FA}
                className="hover:text-[#ECEBE8] transition-colors"
              >
                Switch account
              </button>
            </div>
          </div>
        ) : (
          <div className="ed-fade">
            <form onSubmit={submit} className="space-y-6">
              {mode === 'signup' && (
                <div className="relative group">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C8984] mb-1">
                    Name
                  </label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                    placeholder="Your full name"
                    className="w-full bg-transparent border-b border-white/15 py-2.5 text-sm text-[#ECEBE8] placeholder-white/20 outline-none transition-colors duration-300 focus:border-[#D8CEC0]"
                  />
                </div>
              )}

              <div className="relative group">
                <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C8984] mb-1">
                  Email
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                  placeholder="you@studio.com"
                  className="w-full bg-transparent border-b border-white/15 py-2.5 text-sm text-[#ECEBE8] placeholder-white/20 outline-none transition-colors duration-300 focus:border-[#D8CEC0]"
                />
              </div>

              {mode !== 'forgot' && (
                <div className="relative group">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C8984]">
                      Password
                    </label>
                    {mode === 'login' && (
                      <a
                        href="/forgot-password"
                        className="text-[11px] text-[#8C8984] hover:text-[#ECEBE8] transition-colors"
                      >
                        Forgot?
                      </a>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      required
                      minLength={8}
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => set('password', e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full bg-transparent border-b border-white/15 py-2.5 pr-12 text-sm text-[#ECEBE8] placeholder-white/20 outline-none transition-colors duration-300 focus:border-[#D8CEC0]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-0 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-wider text-[#8C8984] hover:text-[#ECEBE8] transition-colors"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'signup' && (
                <div className="relative group">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C8984] mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      required
                      minLength={8}
                      type={showConfirm ? 'text' : 'password'}
                      value={form.confirm}
                      onChange={(e) => set('confirm', e.target.value)}
                      placeholder="Repeat password"
                      className="w-full bg-transparent border-b border-white/15 py-2.5 pr-12 text-sm text-[#ECEBE8] placeholder-white/20 outline-none transition-colors duration-300 focus:border-[#D8CEC0]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      className="absolute right-0 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-wider text-[#8C8984] hover:text-[#ECEBE8] transition-colors"
                    >
                      {showConfirm ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-3">
                <button
                  disabled={busy}
                  className="group w-full rounded-full bg-[#ECEBE8] text-[#09090B] px-6 py-3.5 text-xs font-medium tracking-wide transition-all duration-300 hover:bg-white disabled:opacity-45 flex items-center justify-between"
                >
                  <span>
                    {busy
                      ? 'Please wait…'
                      : mode === 'login'
                      ? 'Sign in'
                      : mode === 'signup'
                      ? 'Create account'
                      : 'Send recovery link'}
                  </span>
                  <span className="transition-transform duration-300 group-hover:translate-x-1">
                    &rarr;
                  </span>
                </button>
              </div>
            </form>

            {renderMessage()}

            {/* Editorial Text Links */}
            <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#8C8984]">
              {mode === 'login' && (
                <>
                  <span>New to the studio?</span>
                  <a className="text-[#ECEBE8] hover:underline underline-offset-4 transition-colors" href="/signup">
                    Create an account
                  </a>
                </>
              )}
              {mode === 'signup' && (
                <>
                  <span>Already a member?</span>
                  <a className="text-[#ECEBE8] hover:underline underline-offset-4 transition-colors" href="/login">
                    Sign in
                  </a>
                </>
              )}
              {mode === 'forgot' && (
                <a className="text-[#ECEBE8] hover:underline underline-offset-4 transition-colors" href="/login">
                  &larr; Back to sign in
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Quiet Editorial Bottom Bar */}
      <footer className="ed-fade relative z-10 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-[#8C8984]/70">
        <span>&copy; {new Date().getFullYear()} DWB Studio</span>
        <div className="flex items-center gap-5">
          <a href="/privacy" className="hover:text-[#ECEBE8] transition-colors">
            Privacy
          </a>
          <a href="/terms" className="hover:text-[#ECEBE8] transition-colors">
            Terms
          </a>
        </div>
      </footer>
    </main>
  );
}
