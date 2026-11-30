'use client';

import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Layers,
  Zap,
  Shield,
} from 'lucide-react';

export default function AuthForm({ mode }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState('error'); // 'error' | 'success' | 'info'
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // 2FA Specific States
  const [is2FAStep, setIs2FAStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Animation & Spotlight Refs
  const containerRef = useRef(null);
  const cardRef = useRef(null);
  const spotlightRef = useRef(null);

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

  // GSAP Entrance & Continuous Studio Ambient Animations
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.auth-card-shell',
        { opacity: 0, y: 26, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.75, ease: 'power3.out' }
      );

      gsap.fromTo(
        '.auth-stagger',
        { opacity: 0, y: 16 },
        {
          opacity: 1,
          y: 0,
          duration: 0.55,
          stagger: 0.06,
          delay: 0.12,
          ease: 'power2.out',
        }
      );

      // Subtle floating node pulse on left studio visual
      gsap.to('.studio-float-orb', {
        y: -10,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        stagger: 0.4,
      });

      // Live RGB waveform bar animation
      gsap.to('.wave-bar', {
        scaleY: () => 0.35 + Math.random() * 0.65,
        duration: 0.7,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        stagger: { each: 0.08, from: 'random' },
      });
    }, containerRef);

    return () => ctx.revert();
  }, [mode, is2FAStep]);

  // Smooth Cursor Spotlight Tracking (0 React re-renders)
  useEffect(() => {
    const el = containerRef.current;
    const spot = spotlightRef.current;
    if (!el || !spot) return;

    let rafId = null;
    const onMove = (e) => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        spot.style.background = `radial-gradient(620px circle at ${x}px ${y}px, rgba(59, 130, 246, 0.14), rgba(14, 165, 233, 0.05) 40%, transparent 70%)`;
      });
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      el.removeEventListener('pointermove', onMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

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
          setMessage(data.needsEmailConfirmation ? 'Check your email to confirm your account.' : 'Account created! Redirecting...');
          window.location.href = data.needsEmailConfirmation ? '/login' : '/account';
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

        const target = next?.startsWith('/') ? next : '/account';
        window.location.href = target;
      } else {
        setMessageTone('success');
        setMessage('Password reset link sent! Please check your email.');
      }
    } catch {
      setMessageTone('error');
      setMessage('Authentication failed. Please check your credentials or network.');
    } finally {
      if (!is2FAStep) setBusy(false);
    }
  };

  const inputBase =
    'w-full rounded-xl border border-white/[0.1] bg-white/[0.03] pl-11 pr-4 py-3.5 text-sm text-white placeholder-white/30 outline-none transition-all duration-300 focus:border-blue-400/70 focus:bg-white/[0.06] focus:shadow-[0_0_24px_rgba(59,130,246,0.18)] hover:border-white/20';

  const renderMessage = () => {
    if (!message) return null;
    const isSuccess = messageTone === 'success';
    const isInfo = messageTone === 'info';
    return (
      <div
        className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed ${
          isSuccess
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            : isInfo
            ? 'border-blue-500/30 bg-blue-500/10 text-blue-300'
            : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
        ) : (
          <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${isInfo ? 'text-blue-400' : 'text-amber-400'}`} />
        )}
        <span>{message}</span>
      </div>
    );
  };

  return (
    <main
      ref={containerRef}
      className="relative min-h-screen w-full overflow-hidden bg-[#03050a] text-white flex items-center justify-center px-4 py-12 sm:px-6 lg:px-8 selection:bg-blue-500/30"
    >
      {/* Interactive Cursor Spotlight */}
      <div
        ref={spotlightRef}
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background:
            'radial-gradient(620px circle at 50% 45%, rgba(59, 130, 246, 0.12), rgba(14, 165, 233, 0.04) 40%, transparent 70%)',
        }}
      />

      {/* Ambient Animated Aurora Orbs */}
      <div className="pointer-events-none absolute -top-36 -left-36 h-[460px] w-[460px] rounded-full bg-blue-600/15 blur-[130px] animate-pulse" />
      <div
        className="pointer-events-none absolute -bottom-40 -right-36 h-[480px] w-[480px] rounded-full bg-cyan-500/12 blur-[140px] animate-pulse"
        style={{ animationDelay: '1.5s' }}
      />

      {/* Subtle Perspective Studio Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 75% 65% at 50% 50%, black 35%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 50%, black 35%, transparent 100%)',
        }}
      />

      {/* Top Navigation Pill */}
      <a
        href="/"
        className="fixed top-5 left-5 sm:top-7 sm:left-8 z-30 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#080c16]/80 px-4 py-2 text-xs font-medium text-white/75 backdrop-blur-xl transition-all hover:border-blue-400/40 hover:text-white hover:shadow-[0_0_20px_rgba(59,130,246,0.2)] group"
      >
        <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
        <span>Back to Studio</span>
      </a>

      {/* 2FA Verification View */}
      {is2FAStep ? (
        <div
          ref={cardRef}
          className="auth-card-shell relative z-10 w-full max-w-md rounded-3xl border border-white/[0.12] bg-[#080c16]/85 p-7 sm:p-9 shadow-[0_25px_90px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
        >
          <div className="absolute inset-x-10 top-0 h-[1px] bg-gradient-to-r from-transparent via-blue-400/60 to-transparent" />

          <div className="auth-stagger flex items-center gap-2.5 mb-4">
            <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/30 shadow-[0_0_20px_rgba(59,130,246,0.25)]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-blue-300">
              Two-Factor Security
            </span>
          </div>

          <h1 className="auth-stagger text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">
            Verify Admin Access
          </h1>
          <p className="auth-stagger text-xs text-white/60 mb-6 leading-relaxed">
            A 6-digit one-time security code was sent to <strong className="text-white">{otpEmail}</strong>. Enter it below to unlock the studio console:
          </p>

          <form onSubmit={handleVerify2FA} className="auth-stagger space-y-4">
            <input
              type="text"
              required
              maxLength={6}
              autoFocus
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
              className="w-full rounded-2xl border border-blue-400/40 bg-black/60 px-4 py-4 text-center font-mono text-2xl font-bold tracking-[0.45em] text-blue-300 placeholder-white/20 outline-none focus:border-blue-400 focus:shadow-[0_0_28px_rgba(59,130,246,0.3)] transition-all"
            />

            <button
              type="submit"
              disabled={busy || otpCode.length !== 6}
              className="group relative w-full overflow-hidden inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 px-4 py-3.5 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(37,99,235,0.35)] disabled:opacity-50 transition-all"
            >
              {busy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying code…</span>
                </>
              ) : (
                <>
                  <span>Verify & Enter Console</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          {renderMessage()}

          <div className="auth-stagger mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={resendCooldown > 0}
              onClick={triggerSendOtp}
              className="text-white/60 hover:text-white disabled:opacity-40 flex items-center gap-1.5 transition-colors font-mono text-[11px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resendCooldown > 0 ? 'animate-spin' : ''}`} />
              <span>{resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}</span>
            </button>

            <button
              type="button"
              onClick={handleCancel2FA}
              className="text-white/45 hover:text-white text-[11px] transition-colors"
            >
              Switch Account
            </button>
          </div>
        </div>
      ) : (
        /* Luxury Split Studio Auth Shell */
        <div
          ref={cardRef}
          className="auth-card-shell relative z-10 w-full max-w-5xl rounded-[28px] border border-white/[0.1] bg-[#070b14]/80 shadow-[0_30px_110px_rgba(0,0,0,0.9)] backdrop-blur-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
        >
          {/* Top Edge Specular Highlight */}
          <div className="pointer-events-none absolute inset-x-16 top-0 h-[1px] bg-gradient-to-r from-transparent via-blue-400/50 to-transparent z-20" />

          {/* LEFT PANEL: Animated Colorist Studio Showcase */}
          <div className="hidden lg:flex lg:col-span-6 relative flex-col justify-between p-10 bg-gradient-to-br from-[#0b1326] via-[#070c18] to-[#04070f] border-r border-white/[0.07] overflow-hidden">
            {/* Inner Glows */}
            <div className="studio-float-orb pointer-events-none -top-12 -right-12 absolute h-56 w-56 rounded-full bg-blue-500/20 blur-[70px]" />
            <div className="studio-float-orb pointer-events-none bottom-10 -left-10 absolute h-48 w-48 rounded-full bg-cyan-400/15 blur-[70px]" />

            {/* Brand Header */}
            <div className="auth-stagger relative z-10">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-blue-400 shadow-[0_0_10px_#60a5fa]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-blue-200">
                  DavinciWaleBhaiya Studio
                </span>
              </div>

              <h2 className="mt-7 text-3xl xl:text-4xl font-bold tracking-tight leading-[1.15] text-white">
                Precision tools for{' '}
                <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-sky-400 bg-clip-text text-transparent">
                  working colorists & editors.
                </span>
              </h2>
              <p className="mt-3 text-sm text-white/55 leading-relaxed max-w-md">
                Access your perpetual licenses, instant cloud zip packages, and verified community creator reviews in one unified workspace.
              </p>
            </div>

            {/* Animated DaVinci Resolve Node & RGB Waveform Preview */}
            <div className="auth-stagger relative z-10 my-8 rounded-2xl border border-white/[0.09] bg-[#04070e]/90 p-5 shadow-inner">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 font-mono text-[10px] text-white/40 uppercase tracking-widest">
                    Resolve.ColorEngine // Live
                  </span>
                </div>
                <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                  ACEScct
                </span>
              </div>

              {/* Animated Node Pipeline */}
              <div className="flex items-center justify-between gap-2 py-2">
                <div className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-center">
                  <div className="text-[9px] font-mono text-white/40 uppercase">Node 01</div>
                  <div className="text-[11px] font-semibold text-blue-300 mt-0.5">CST In</div>
                </div>
                <div className="h-[1px] w-6 bg-gradient-to-r from-blue-500/60 to-cyan-400/60 shrink-0" />
                <div className="flex-1 rounded-xl border border-blue-400/35 bg-blue-500/10 px-3 py-2.5 text-center shadow-[0_0_20px_rgba(59,130,246,0.18)]">
                  <div className="text-[9px] font-mono text-blue-300/70 uppercase">Node 02</div>
                  <div className="text-[11px] font-semibold text-white mt-0.5">Halation</div>
                </div>
                <div className="h-[1px] w-6 bg-gradient-to-r from-cyan-400/60 to-emerald-400/60 shrink-0" />
                <div className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-center">
                  <div className="text-[9px] font-mono text-white/40 uppercase">Node 03</div>
                  <div className="text-[11px] font-semibold text-emerald-300 mt-0.5">Rec.709</div>
                </div>
              </div>

              {/* Animated RGB Scope Bars */}
              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-end justify-between gap-1 h-11 px-1">
                {Array.from({ length: 24 }).map((_, i) => {
                  const color =
                    i % 3 === 0
                      ? 'bg-blue-400/75'
                      : i % 3 === 1
                      ? 'bg-cyan-300/70'
                      : 'bg-indigo-400/70';
                  return (
                    <div
                      key={i}
                      className={`wave-bar w-full rounded-t-sm origin-bottom ${color}`}
                      style={{ height: `${35 + ((i * 19) % 65)}%` }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Trust Highlights */}
            <div className="auth-stagger relative z-10 grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <Zap className="w-4 h-4 text-blue-400 mb-1.5" />
                <div className="text-[11px] font-semibold text-white">Instant Access</div>
                <div className="text-[10px] text-white/45 mt-0.5">Direct R2 cloud links</div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <Layers className="w-4 h-4 text-cyan-400 mb-1.5" />
                <div className="text-[11px] font-semibold text-white">My Library</div>
                <div className="text-[10px] text-white/45 mt-0.5">Re-download anytime</div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <Shield className="w-4 h-4 text-emerald-400 mb-1.5" />
                <div className="text-[11px] font-semibold text-white">Verified</div>
                <div className="text-[10px] text-white/45 mt-0.5">Encrypted sessions</div>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: Interactive Form */}
          <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-[#060911]/90">
            {/* Mobile Brand Badge */}
            <div className="auth-stagger flex items-center justify-between mb-6 lg:hidden">
              <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-blue-300">
                <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_8px_#3b82f6]" />
                DavinciWaleBhaiya
              </span>
            </div>

            {/* Mode Switcher Pill (Login / Signup) */}
            {mode !== 'forgot' && (
              <div className="auth-stagger mb-7 inline-grid grid-cols-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1">
                <a
                  href="/login"
                  className={`rounded-xl py-2.5 text-center text-xs font-semibold transition-all duration-300 ${
                    mode === 'login'
                      ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-[0_4px_18px_rgba(37,99,235,0.4)]'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  Sign In
                </a>
                <a
                  href="/signup"
                  className={`rounded-xl py-2.5 text-center text-xs font-semibold transition-all duration-300 ${
                    mode === 'signup'
                      ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-[0_4px_18px_rgba(37,99,235,0.4)]'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  Create Account
                </a>
              </div>
            )}

            <div className="auth-stagger mb-7">
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-blue-300/75 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-blue-400" />
                <span>
                  {mode === 'login'
                    ? 'Member Portal'
                    : mode === 'signup'
                    ? 'Join The Studio'
                    : 'Account Recovery'}
                </span>
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">
                {mode === 'login'
                  ? 'Welcome back'
                  : mode === 'signup'
                  ? 'Create your account'
                  : 'Reset password'}
              </h1>
              <p className="mt-1.5 text-xs text-white/50">
                {mode === 'login'
                  ? 'Sign in to access your purchased tools, downloads, and verified reviews.'
                  : mode === 'signup'
                  ? 'Unlock your personal library and verified creator community access.'
                  : 'Enter your registered email and we will send you a secure recovery link.'}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === 'signup' && (
                <div className="auth-stagger relative group">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 transition-colors group-focus-within:text-blue-400" />
                  <input
                    required
                    className={inputBase}
                    placeholder="Full name"
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                  />
                </div>
              )}

              <div className="auth-stagger relative group">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 transition-colors group-focus-within:text-blue-400" />
                <input
                  required
                  type="email"
                  className={inputBase}
                  placeholder="Email address"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                />
              </div>

              {mode !== 'forgot' && (
                <div className="auth-stagger relative group">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 transition-colors group-focus-within:text-blue-400" />
                  <input
                    required
                    minLength={8}
                    type={showPassword ? 'text' : 'password'}
                    className={`${inputBase} pr-11`}
                    placeholder="Password (min. 8 characters)"
                    value={form.password}
                    onChange={(e) => set('password', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/35 hover:text-white/80 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {mode === 'signup' && (
                <div className="auth-stagger relative group">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 transition-colors group-focus-within:text-blue-400" />
                  <input
                    required
                    minLength={8}
                    type={showConfirm ? 'text' : 'password'}
                    className={`${inputBase} pr-11`}
                    placeholder="Confirm password"
                    value={form.confirm}
                    onChange={(e) => set('confirm', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/35 hover:text-white/80 transition-colors"
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {mode === 'login' && (
                <div className="auth-stagger flex justify-end">
                  <a
                    href="/forgot-password"
                    className="text-xs text-white/45 hover:text-blue-300 transition-colors"
                  >
                    Forgot password?
                  </a>
                </div>
              )}

              <div className="auth-stagger pt-1">
                <button
                  disabled={busy}
                  className="group relative w-full overflow-hidden rounded-xl bg-white px-5 py-3.5 text-sm font-semibold text-black shadow-[0_10px_30px_rgba(255,255,255,0.12)] transition-all duration-300 hover:bg-blue-50 hover:shadow-[0_12px_35px_rgba(59,130,246,0.28)] active:scale-[0.99] disabled:opacity-50"
                >
                  {/* Hover Shimmer Sweep */}
                  <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-blue-400/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                  <span className="relative inline-flex items-center justify-center gap-2">
                    {busy ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Authenticating…</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {mode === 'login'
                            ? 'Sign In to Studio'
                            : mode === 'signup'
                            ? 'Create Account'
                            : 'Send Reset Link'}
                        </span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </span>
                </button>
              </div>
            </form>

            {renderMessage()}

            {mode === 'forgot' && (
              <div className="auth-stagger mt-6 text-center text-xs text-white/50">
                <a className="inline-flex items-center gap-1.5 hover:text-white transition-colors" href="/login">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
