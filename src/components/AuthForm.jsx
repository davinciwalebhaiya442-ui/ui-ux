'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  ArrowUpRight,
  ArrowLeft,
  RefreshCw,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';

const AuthWebGLCanvas = dynamic(() => import('@/components/AuthWebGLCanvas'), {
  ssr: false,
});

const LUT_PRESETS = [
  { id: 'aces', label: 'ACEScct', dot: 'bg-sky-400', accentText: 'text-sky-300', bar: 'bg-sky-400', hoverBtn: 'hover:bg-sky-300' },
  { id: 'kodak', label: 'KODAK 2383', dot: 'bg-amber-400', accentText: 'text-amber-300', bar: 'bg-amber-400', hoverBtn: 'hover:bg-amber-300' },
  { id: 'teal', label: 'TEAL & AMBER', dot: 'bg-cyan-400', accentText: 'text-cyan-300', bar: 'bg-cyan-400', hoverBtn: 'hover:bg-cyan-300' },
];

function LiveTimecode() {
  const [tc, setTc] = useState('01:00:00:00');

  useEffect(() => {
    let frame = 0;
    const start = Date.now();
    const id = setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      frame = (frame + 1) % 24;
      const hrs = String(1 + Math.floor(elapsed / 3600)).padStart(2, '0');
      const mins = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
      const secs = String(elapsed % 60).padStart(2, '0');
      const frms = String(frame).padStart(2, '0');
      setTc(`${hrs}:${mins}:${secs}:${frms}`);
    }, 42);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.22em] text-white/55 tabular-nums">
      REC <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 align-middle mx-1 animate-pulse" /> {tc}
    </span>
  );
}

export default function AuthForm({ mode }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState('error');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [lutMode, setLutMode] = useState('aces');

  // 2FA Specific States
  const [is2FAStep, setIs2FAStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const rootRef = useRef(null);
  const magneticBtnRef = useRef(null);
  const cursorRef = useRef(null);

  const activeLut = LUT_PRESETS.find((l) => l.id === lutMode) || LUT_PRESETS[0];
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

  // GSAP Shutter Intro + Masked Kinetic Typography Reveal
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.aww-shutter',
        { scaleY: 1 },
        {
          scaleY: 0,
          duration: 0.75,
          ease: 'expo.inOut',
          transformOrigin: 'top center',
        }
      );

      gsap.fromTo(
        '.aww-line-reveal',
        { yPercent: 120, skewY: 3 },
        {
          yPercent: 0,
          skewY: 0,
          duration: 0.95,
          delay: 0.18,
          stagger: 0.1,
          ease: 'power4.out',
        }
      );

      gsap.fromTo(
        '.aww-rule',
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.0,
          delay: 0.35,
          ease: 'expo.out',
          transformOrigin: 'left center',
        }
      );

      gsap.fromTo(
        '.aww-fade',
        { opacity: 0, y: 16 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.05,
          delay: 0.25,
          ease: 'power3.out',
        }
      );
    }, rootRef);

    return () => ctx.revert();
  }, [mode, is2FAStep]);

  // Custom Studio Reticle Cursor (Desktop)
  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor || typeof window === 'undefined') return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.22, ease: 'power3.out' });
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.22, ease: 'power3.out' });

    const onMove = (e) => {
      xTo(e.clientX);
      yTo(e.clientY);
    };

    const onOver = (e) => {
      const target = e.target?.closest('a, button, input');
      if (target) {
        gsap.to(cursor, { scale: 1.65, borderColor: 'rgba(255,255,255,0.75)', duration: 0.25 });
      } else {
        gsap.to(cursor, { scale: 1, borderColor: 'rgba(255,255,255,0.28)', duration: 0.25 });
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerover', onOver, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerover', onOver);
    };
  }, []);

  // Magnetic Button Physics
  useEffect(() => {
    const btn = magneticBtnRef.current;
    if (!btn) return;

    const onMove = (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      gsap.to(btn, {
        x: dx * 0.14,
        y: dy * 0.2,
        duration: 0.35,
        ease: 'power2.out',
      });
    };

    const onLeave = () => {
      gsap.to(btn, {
        x: 0,
        y: 0,
        duration: 0.55,
        ease: 'elastic.out(1, 0.45)',
      });
    };

    btn.addEventListener('pointermove', onMove);
    btn.addEventListener('pointerleave', onLeave);
    return () => {
      btn.removeEventListener('pointermove', onMove);
      btn.removeEventListener('pointerleave', onLeave);
    };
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
          setMessage(data.needsEmailConfirmation ? 'Check your email to confirm your account.' : 'Account created! Entering studio...');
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
        setMessage('Recovery link sent. Check your inbox.');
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
    const isSuccess = messageTone === 'success';
    const isInfo = messageTone === 'info';
    return (
      <div
        className={`mt-5 flex items-start gap-2.5 border-l-2 pl-3 py-1 text-xs leading-relaxed ${
          isSuccess
            ? 'border-emerald-400 text-emerald-300'
            : isInfo
            ? 'border-sky-400 text-sky-300'
            : 'border-amber-400 text-amber-300'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
        ) : (
          <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${isInfo ? 'text-sky-400' : 'text-amber-400'}`} />
        )}
        <span>{message}</span>
      </div>
    );
  };

  const headlineTop = is2FAStep
    ? 'VERIFY'
    : mode === 'login'
    ? 'ENTER'
    : mode === 'signup'
    ? 'CREATE'
    : 'RECOVER';

  const headlineBottom = is2FAStep
    ? 'IDENTITY.'
    : mode === 'login'
    ? 'THE STUDIO.'
    : mode === 'signup'
    ? 'ACCESS.'
    : 'KEY.';

  return (
    <main
      ref={rootRef}
      className="relative min-h-screen w-full overflow-hidden bg-[#03050a] text-white flex flex-col justify-between selection:bg-white selection:text-black"
    >
      {/* Cinema Shutter Curtain Reveal */}
      <div className="aww-shutter pointer-events-none fixed inset-0 z-50 bg-[#020307]" />

      {/* Custom Desktop Studio Reticle Cursor */}
      <div
        ref={cursorRef}
        className="pointer-events-none fixed top-0 left-0 z-40 hidden lg:flex -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full border border-white/30 items-center justify-center transition-opacity"
        aria-hidden="true"
      >
        <span className="h-1 w-1 rounded-full bg-white/75" />
      </div>

      {/* Interactive 3D Sculptural Prism + Liquid Shader Backdrop */}
      <AuthWebGLCanvas lutMode={lutMode} />

      {/* Architectural Viewfinder Frame Lines */}
      <div className="pointer-events-none fixed inset-4 sm:inset-7 z-10 border border-white/[0.08]">
        <span className="absolute -top-[5px] -left-[5px] text-[10px] font-mono text-white/35 leading-none">+</span>
        <span className="absolute -top-[5px] -right-[5px] text-[10px] font-mono text-white/35 leading-none">+</span>
        <span className="absolute -bottom-[5px] -left-[5px] text-[10px] font-mono text-white/35 leading-none">+</span>
        <span className="absolute -bottom-[5px] -right-[5px] text-[10px] font-mono text-white/35 leading-none">+</span>
      </div>

      {/* Top Editorial Header + Live LUT Switcher */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-4 px-8 sm:px-14 pt-8 sm:pt-12">
        <div className="aww-fade flex items-center gap-3">
          <span className={`w-2 h-2 rounded-full ${activeLut.dot} shadow-[0_0_12px_currentColor]`} />
          <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-white/95 font-medium">
            DavinciWaleBhaiya<sup className="text-[8px] ml-0.5 text-white/50">®</sup>
          </span>
        </div>

        {/* Interactive Live Color Grade (LUT) Switcher */}
        <div className="aww-fade hidden md:flex items-center gap-1 rounded-full border border-white/10 bg-black/40 p-1 backdrop-blur-md">
          <span className="px-2.5 font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">
            GRADE
          </span>
          {LUT_PRESETS.map((preset) => {
            const active = lutMode === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setLutMode(preset.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[9.5px] uppercase tracking-[0.18em] transition-all ${
                  active
                    ? 'bg-white text-black font-bold shadow-sm'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${preset.dot}`} />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        <LiveTimecode />
      </header>

      {/* Main Asymmetric Editorial Composition */}
      <section className="relative z-20 w-full max-w-[1380px] mx-auto px-8 sm:px-14 py-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-end">
        {/* LEFT: Massive Kinetic Display Typography */}
        <div className="lg:col-span-7 space-y-6">
          <div className={`aww-fade flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] ${activeLut.accentText}`}>
            <span>00 // POST-PRODUCTION VAULT</span>
            <span className="h-[1px] w-8 bg-white/25" />
            <span className="text-white/45">{activeLut.label}</span>
          </div>

          <h1 className="font-sans font-bold uppercase tracking-[-0.045em] leading-[0.88] text-[clamp(3.1rem,7.2vw,6.8rem)] text-white drop-shadow-[0_10px_35px_rgba(0,0,0,0.85)]">
            <span className="block overflow-hidden pb-1">
              <span className="aww-line-reveal block">{headlineTop}</span>
            </span>
            <span className="block overflow-hidden pb-2">
              <span className="aww-line-reveal block text-white/95">
                {headlineBottom}
              </span>
            </span>
          </h1>

          <div className="aww-rule h-[1px] w-full max-w-xl bg-gradient-to-r from-white/50 via-white/15 to-transparent" />

          <p className="aww-fade max-w-md text-xs sm:text-sm text-white/60 font-light leading-relaxed tracking-wide">
            Color science tools, Fusion compositions, and perpetual studio licenses built for working colorists and editors.
          </p>
        </div>

        {/* RIGHT: Razor-Sharp Minimalist Architectural Form */}
        <div className="lg:col-span-5 w-full max-w-md lg:ml-auto backdrop-blur-md bg-black/25 p-6 sm:p-8 border border-white/[0.08]">
          {is2FAStep ? (
            <div className="aww-fade space-y-6">
              <div className={`flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.26em] ${activeLut.accentText}`}>
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Two-Factor Clearance</span>
              </div>

              <p className="text-xs text-white/65 leading-relaxed">
                Enter the 6-digit security key dispatched to <span className="text-white font-medium">{otpEmail}</span>.
              </p>

              <form onSubmit={handleVerify2FA} className="space-y-6">
                <div className="relative group">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.24em] text-white/45 mb-2">
                    {'01 // SECURITY CODE'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full bg-transparent border-b border-white/25 py-3 font-mono text-3xl font-bold tracking-[0.5em] text-white placeholder-white/15 outline-none transition-colors focus:border-white"
                  />
                </div>

                <button
                  ref={magneticBtnRef}
                  type="submit"
                  disabled={busy || otpCode.length !== 6}
                  className={`group relative w-full rounded-full bg-white text-black px-6 py-4 text-xs font-mono font-bold uppercase tracking-[0.22em] transition-colors ${activeLut.hoverBtn} disabled:opacity-40 flex items-center justify-between`}
                >
                  <span>{busy ? 'VERIFYING...' : 'UNLOCK CONSOLE'}</span>
                  {busy ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  )}
                </button>
              </form>

              {renderMessage()}

              <div className="pt-4 border-t border-white/10 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em]">
                <button
                  type="button"
                  disabled={resendCooldown > 0}
                  onClick={triggerSendOtp}
                  className="text-white/55 hover:text-white disabled:opacity-35 transition-colors"
                >
                  {resendCooldown > 0 ? `RESEND IN ${resendCooldown}S` : 'RESEND CODE'}
                </button>
                <button
                  type="button"
                  onClick={handleCancel2FA}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  SWITCH ACCOUNT
                </button>
              </div>
            </div>
          ) : (
            <div className="aww-fade">
              {/* Architectural Mode Switcher */}
              {mode !== 'forgot' && (
                <div className="flex items-center gap-6 mb-8 border-b border-white/15 pb-3 font-mono text-[11px] uppercase tracking-[0.22em]">
                  <a
                    href="/login"
                    className={`relative pb-3 -mb-[13px] transition-colors ${
                      mode === 'login'
                        ? 'text-white border-b border-white'
                        : 'text-white/45 hover:text-white/85'
                    }`}
                  >
                    01 / Sign In
                  </a>
                  <a
                    href="/signup"
                    className={`relative pb-3 -mb-[13px] transition-colors ${
                      mode === 'signup'
                        ? 'text-white border-b border-white'
                        : 'text-white/45 hover:text-white/85'
                    }`}
                  >
                    02 / Create Account
                  </a>
                </div>
              )}

              <form onSubmit={submit} className="space-y-6">
                {mode === 'signup' && (
                  <div className="relative group">
                    <label className={`block font-mono text-[10px] uppercase tracking-[0.24em] text-white/45 group-focus-within:${activeLut.accentText} transition-colors`}>
                      {'01 // FULL NAME'}
                    </label>
                    <input
                      required
                      type="text"
                      value={form.name}
                      onChange={(e) => set('name', e.target.value)}
                      placeholder="Your name"
                      className="w-full bg-transparent border-b border-white/25 py-3 text-sm sm:text-base text-white placeholder-white/25 outline-none transition-colors focus:border-white"
                    />
                    <span className={`pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-0 ${activeLut.bar} transition-all duration-500 group-focus-within:w-full`} />
                  </div>
                )}

                <div className="relative group">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.24em] text-white/45 group-focus-within:text-white transition-colors">
                    {mode === 'signup' ? '02 // EMAIL ADDRESS' : '01 // EMAIL ADDRESS'}
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => set('email', e.target.value)}
                    placeholder="name@studio.com"
                    className="w-full bg-transparent border-b border-white/25 py-3 text-sm sm:text-base text-white placeholder-white/25 outline-none transition-colors focus:border-white"
                  />
                  <span className={`pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-0 ${activeLut.bar} transition-all duration-500 group-focus-within:w-full`} />
                </div>

                {mode !== 'forgot' && (
                  <div className="relative group">
                    <div className="flex items-center justify-between">
                      <label className="block font-mono text-[10px] uppercase tracking-[0.24em] text-white/45 group-focus-within:text-white transition-colors">
                        {mode === 'signup' ? '03 // PASSWORD' : '02 // PASSWORD'}
                      </label>
                      {mode === 'login' && (
                        <a
                          href="/forgot-password"
                          className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/45 hover:text-white transition-colors"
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
                        placeholder="••••••••"
                        className="w-full bg-transparent border-b border-white/25 py-3 pr-9 text-sm sm:text-base text-white placeholder-white/25 outline-none transition-colors focus:border-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-white/40 hover:text-white transition-colors"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <span className={`pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-0 ${activeLut.bar} transition-all duration-500 group-focus-within:w-full`} />
                  </div>
                )}

                {mode === 'signup' && (
                  <div className="relative group">
                    <label className="block font-mono text-[10px] uppercase tracking-[0.24em] text-white/45 group-focus-within:text-white transition-colors">
                      {'04 // CONFIRM PASSWORD'}
                    </label>
                    <div className="relative">
                      <input
                        required
                        minLength={8}
                        type={showConfirm ? 'text' : 'password'}
                        value={form.confirm}
                        onChange={(e) => set('confirm', e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-transparent border-b border-white/25 py-3 pr-9 text-sm sm:text-base text-white placeholder-white/25 outline-none transition-colors focus:border-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((prev) => !prev)}
                        className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-white/40 hover:text-white transition-colors"
                        aria-label={showConfirm ? 'Hide password' : 'Show password'}
                      >
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <span className={`pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-0 ${activeLut.bar} transition-all duration-500 group-focus-within:w-full`} />
                  </div>
                )}

                <div className="pt-4">
                  <button
                    ref={magneticBtnRef}
                    disabled={busy}
                    className={`group relative w-full rounded-full bg-white text-black px-7 py-4 text-xs font-mono font-bold uppercase tracking-[0.24em] transition-colors duration-300 ${activeLut.hoverBtn} disabled:opacity-45 flex items-center justify-between shadow-[0_14px_45px_rgba(0,0,0,0.65)]`}
                  >
                    <span>
                      {busy
                        ? 'AUTHENTICATING...'
                        : mode === 'login'
                        ? 'ENTER STUDIO'
                        : mode === 'signup'
                        ? 'CREATE ACCOUNT'
                        : 'SEND RECOVERY LINK'}
                    </span>
                    {busy ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    )}
                  </button>
                </div>
              </form>

              {renderMessage()}

              {mode === 'forgot' && (
                <div className="mt-6">
                  <a
                    href="/login"
                    className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-white/50 hover:text-white transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Studio Registration Footer */}
      <footer className="relative z-20 flex flex-wrap items-center justify-between gap-4 px-8 sm:px-14 pb-8 sm:pb-12 font-mono text-[10px] uppercase tracking-[0.24em] text-white/40">
        <span>MEMBERS ONLY // ENCRYPTED SESSION</span>
        <div className="flex items-center gap-5">
          <a href="/privacy" className="hover:text-white/85 transition-colors">
            Privacy
          </a>
          <a href="/terms" className="hover:text-white/85 transition-colors">
            Terms
          </a>
        </div>
      </footer>
    </main>
  );
}
