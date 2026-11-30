'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  Eye,
  EyeOff,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Mail,
  Lock,
  User,
} from 'lucide-react';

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
  const cardRef = useRef(null);
  const gleamRef = useRef(null);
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

  // Cinematic GSAP Entrance + Subtle Top Specular Gleam
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.cinema-card',
        { opacity: 0, y: 24, scale: 0.98 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.9,
          ease: 'power3.out',
        }
      );

      gsap.fromTo(
        '.cinema-stagger',
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.06,
          delay: 0.14,
          ease: 'power3.out',
        }
      );

      if (gleamRef.current) {
        gsap.fromTo(
          gleamRef.current,
          { xPercent: -100, opacity: 0 },
          {
            xPercent: 180,
            opacity: 0.9,
            duration: 3.6,
            repeat: -1,
            repeatDelay: 2.5,
            ease: 'sine.inOut',
          }
        );
      }
    }, rootRef);

    return () => ctx.revert();
  }, [mode, is2FAStep]);

  // Subtle 3D Perspective Tilt on Desktop
  useEffect(() => {
    const card = cardRef.current;
    if (!card || typeof window === 'undefined') return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const onMove = (e) => {
      const rect = card.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      gsap.to(card, {
        rotateY: nx * 4.5,
        rotateX: -ny * 4.5,
        transformPerspective: 1000,
        duration: 0.45,
        ease: 'power2.out',
      });
    };

    const onLeave = () => {
      gsap.to(card, {
        rotateY: 0,
        rotateX: 0,
        duration: 0.7,
        ease: 'power3.out',
      });
    };

    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerleave', onLeave);
    return () => {
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerleave', onLeave);
    };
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
    'w-full rounded-xl border border-white/[0.09] bg-black/40 pl-10 pr-4 py-3.5 text-sm text-white placeholder-white/30 outline-none transition-all duration-300 focus:border-sky-400/50 focus:bg-black/60 focus:shadow-[0_0_24px_rgba(56,189,248,0.12)] hover:border-white/20';

  const renderMessage = () => {
    if (!message) return null;
    const isSuccess = messageTone === 'success';
    const isInfo = messageTone === 'info';
    return (
      <div
        className={`mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
          isSuccess
            ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
            : isInfo
            ? 'border-sky-400/25 bg-sky-500/10 text-sky-200'
            : 'border-amber-400/25 bg-amber-500/10 text-amber-200'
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
    ? 'Sign in to unlock your tools, licenses & library.'
    : mode === 'signup'
    ? 'Join DavinciWaleBhaiya to access the studio.'
    : 'We will send a secure recovery link to your email.';

  return (
    <main
      ref={rootRef}
      className="relative min-h-screen w-full overflow-hidden bg-[#040508] text-white flex flex-col justify-between px-5 py-8 sm:py-10 selection:bg-white selection:text-black"
    >
      {/* Volumetric Cinema Light, Anamorphic Flare & Bokeh Dust */}
      <AuthWebGLCanvas />

      {/* Top Subtle Brand Mark */}
      <header className="cinema-stagger relative z-10 flex justify-center pt-1">
        <div className="inline-flex items-center gap-2.5">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.35em] text-white/65">
            DavinciWaleBhaiya
          </span>
        </div>
      </header>

      {/* Centerpiece: Sleek 3D-Tilt Obsidian Glass Monolith */}
      <section className="relative z-10 w-full max-w-[420px] mx-auto my-auto py-8">
        <div
          ref={cardRef}
          className="cinema-card relative overflow-hidden rounded-2xl border border-white/[0.11] bg-[#070a12]/72 p-7 sm:p-9 shadow-[0_30px_100px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
        >
          {/* Animated Specular Light Gleam along top border */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] overflow-hidden">
            <div
              ref={gleamRef}
              className="h-full w-1/2 bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
            />
          </div>

          {/* Subtle ambient top glow inside card */}
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-40 w-64 rounded-full bg-sky-500/10 blur-3xl" />

          {/* Segmented Mode Switcher */}
          {!is2FAStep && mode !== 'forgot' && (
            <div className="cinema-stagger mb-7 grid grid-cols-2 rounded-xl border border-white/[0.08] bg-black/40 p-1">
              <a
                href="/login"
                className={`rounded-lg py-2 text-center text-xs font-medium transition-all duration-300 ${
                  mode === 'login'
                    ? 'bg-white/[0.1] text-white shadow-sm border border-white/[0.08]'
                    : 'text-white/45 hover:text-white/80'
                }`}
              >
                Sign In
              </a>
              <a
                href="/signup"
                className={`rounded-lg py-2 text-center text-xs font-medium transition-all duration-300 ${
                  mode === 'signup'
                    ? 'bg-white/[0.1] text-white shadow-sm border border-white/[0.08]'
                    : 'text-white/45 hover:text-white/80'
                }`}
              >
                Create Account
              </a>
            </div>
          )}

          <div className="cinema-stagger mb-6">
            {is2FAStep && (
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.2em] text-sky-300 mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>2FA Security</span>
              </div>
            )}
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.025em] text-white">
              {title}
            </h1>
            <p className="mt-1.5 text-xs text-white/50 leading-relaxed">
              {subtitle}
            </p>
          </div>

          {is2FAStep ? (
            <div className="cinema-stagger">
              <form onSubmit={handleVerify2FA} className="space-y-4">
                <input
                  type="text"
                  required
                  maxLength={6}
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full rounded-xl border border-sky-400/30 bg-black/50 px-4 py-3.5 text-center font-mono text-2xl font-medium tracking-[0.45em] text-white placeholder-white/20 outline-none transition-all focus:border-sky-400/70"
                />

                <button
                  type="submit"
                  disabled={busy || otpCode.length !== 6}
                  className="group relative w-full overflow-hidden rounded-xl bg-white px-4 py-3.5 text-sm font-medium text-black transition-all duration-300 hover:bg-sky-50 hover:shadow-[0_0_28px_rgba(255,255,255,0.2)] disabled:opacity-45 flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifying…</span>
                    </>
                  ) : (
                    <>
                      <span>Verify & Enter</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </form>

              {renderMessage()}

              <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs text-white/45">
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
            <div className="cinema-stagger">
              <form onSubmit={submit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div className="relative group">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 transition-colors group-focus-within:text-sky-300" />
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

                <div className="relative group">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 transition-colors group-focus-within:text-sky-300" />
                  <input
                    required
                    type="email"
                    className={inputClass}
                    placeholder="Email address"
                    value={form.email}
                    onChange={(e) => set('email', e.target.value)}
                  />
                </div>

                {mode !== 'forgot' && (
                  <div className="relative group">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 transition-colors group-focus-within:text-sky-300" />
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
                  <div className="relative group">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 transition-colors group-focus-within:text-sky-300" />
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

                {mode === 'login' && (
                  <div className="flex justify-end pt-0.5">
                    <a
                      href="/forgot-password"
                      className="text-xs text-white/45 hover:text-sky-300 transition-colors"
                    >
                      Forgot password?
                    </a>
                  </div>
                )}

                <div className="pt-1">
                  <button
                    disabled={busy}
                    className="group relative w-full overflow-hidden rounded-xl bg-white px-4 py-3.5 text-sm font-medium text-black transition-all duration-300 hover:bg-sky-50 hover:shadow-[0_0_32px_rgba(56,189,248,0.22)] active:scale-[0.99] disabled:opacity-45 flex items-center justify-center gap-2"
                  >
                    <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-sky-400/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                    <span className="relative inline-flex items-center gap-2">
                      {busy ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Please wait…</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {mode === 'login'
                              ? 'Enter Studio'
                              : mode === 'signup'
                              ? 'Create Account'
                              : 'Send Reset Link'}
                          </span>
                          <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                        </>
                      )}
                    </span>
                  </button>
                </div>
              </form>

              {renderMessage()}

              {mode === 'forgot' && (
                <div className="mt-5 text-center text-xs text-white/45">
                  <a className="hover:text-white transition-colors" href="/login">
                    Back to sign in
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Quiet Legal Footer */}
      <footer className="cinema-stagger relative z-10 flex items-center justify-center gap-5 pb-1 text-[11px] text-white/30">
        <a href="/privacy" className="hover:text-white/70 transition-colors">
          Privacy
        </a>
        <span>&middot;</span>
        <a href="/terms" className="hover:text-white/70 transition-colors">
          Terms
        </a>
      </footer>
    </main>
  );
}
