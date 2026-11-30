'use client';

import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

const CIRCUIT_PATHS = [
  // Top-left corner node -> center card left
  'M 166 148 L 370 148 L 430 208 L 430 345 L 505 420',
  // Top-right corner node -> center card right
  'M 1274 148 L 1070 148 L 1010 208 L 1010 345 L 935 420',
  // Bottom-left corner node -> center card left
  'M 166 752 L 370 752 L 430 692 L 430 555 L 505 480',
  // Bottom-right corner node -> center card right
  'M 1274 752 L 1070 752 L 1010 692 L 1010 555 L 935 480',
];

const CORNER_NODES = [
  { id: 'tl', x: 44, y: 124, pinX: 156, pinY: 144, edgeX1: 0, edgeX2: 44 },
  { id: 'tr', x: 1296, y: 124, pinX: 1276, pinY: 144, edgeX1: 1396, edgeX2: 1440 },
  { id: 'bl', x: 44, y: 728, pinX: 156, pinY: 748, edgeX1: 0, edgeX2: 44 },
  { id: 'br', x: 1296, y: 728, pinX: 1276, pinY: 748, edgeX1: 1396, edgeX2: 1440 },
];

function CircuitBackdrop({ activePulse }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Subtle radial ambient glow behind center card */}
      <div
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[520px] w-[520px] rounded-full blur-[140px] transition-opacity duration-700 ${
          activePulse ? 'bg-[#0a7cff]/15 opacity-100' : 'bg-[#0a7cff]/10 opacity-70'
        }`}
      />

      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full hidden md:block"
      >
        <defs>
          <linearGradient id="pulseLight" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(56,189,248,0)" />
            <stop offset="50%" stopColor="rgba(125,211,252,0.95)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </linearGradient>
          <filter id="pinGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 4 Main Angled Circuit Traces + Animated Travelling Pulses */}
        {CIRCUIT_PATHS.map((d, idx) => (
          <g key={idx}>
            <path
              d={d}
              stroke="rgba(255,255,255,0.075)"
              strokeWidth="1.25"
              fill="none"
            />
            <path
              d={d}
              stroke="url(#pulseLight)"
              strokeWidth={activePulse ? '2.2' : '1.6'}
              strokeLinecap="round"
              strokeDasharray="90 950"
              fill="none"
              className={`circuit-pulse circuit-pulse-${idx}`}
            />
          </g>
        ))}

        {/* 4 Corner Hardware Chip Modules */}
        {CORNER_NODES.map((node, nIdx) => (
          <g key={node.id}>
            {/* Edge off-screen PCB traces */}
            <line
              x1={node.edgeX1}
              y1={node.y + 12}
              x2={node.edgeX2}
              y2={node.y + 12}
              stroke="rgba(255,255,255,0.07)"
              strokeWidth="1"
            />
            <line
              x1={node.edgeX1}
              y1={node.y + 24}
              x2={node.edgeX2}
              y2={node.y + 24}
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
            />
            <line
              x1={node.edgeX1}
              y1={node.y + 36}
              x2={node.edgeX2}
              y2={node.y + 36}
              stroke="rgba(255,255,255,0.07)"
              strokeWidth="1"
            />

            {/* Chip housing */}
            <rect
              x={node.x}
              y={node.y}
              width="100"
              height="48"
              rx="8"
              fill="#151518"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="1"
            />

            {/* Internal micro dot-matrix LEDs */}
            {[0, 1, 2, 3, 4, 5].map((col) =>
              [0, 1, 2].map((row) => {
                const isLit = (col + row + nIdx) % 4 === 0;
                return (
                  <rect
                    key={`${col}-${row}`}
                    x={node.x + 16 + col * 12}
                    y={node.y + 14 + row * 8}
                    width="2"
                    height="2"
                    rx="0.5"
                    fill={isLit ? 'rgba(125,211,252,0.55)' : 'rgba(255,255,255,0.12)'}
                    className={isLit ? 'chip-led' : undefined}
                  />
                );
              })
            )}

            {/* Glowing connector pin */}
            <rect
              x={node.pinX - 2}
              y={node.pinY - 2}
              width="12"
              height="12"
              rx="3"
              fill="#1b1b20"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1"
            />
            <rect
              x={node.pinX + 1.5}
              y={node.pinY + 1.5}
              width="5"
              height="5"
              rx="1"
              fill="#e2f2ff"
              filter="url(#pinGlow)"
              className="pin-pulse"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function AuthForm({ mode }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState('error');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [activePulse, setActivePulse] = useState(false);

  // 2FA Specific States
  const [is2FAStep, setIs2FAStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const rootRef = useRef(null);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  // Check if directed to login due to missing 2FA or non-admin customer session
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin_required') === '1') {
        setMessageTone('info');
        setMessage('You are currently signed in as a customer. Sign in with your Admin account to open /admin.');
      }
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

  // GSAP Circuit Pulse & Entrance Animations
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.auth-center-card',
        { opacity: 0, y: 20, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' }
      );

      // Animate signal pulses flowing from 4 corner nodes into the center card
      [0, 1, 2, 3].forEach((idx) => {
        gsap.fromTo(
          `.circuit-pulse-${idx}`,
          { strokeDashoffset: 90 },
          {
            strokeDashoffset: -950,
            duration: 2.8,
            repeat: -1,
            delay: idx * 0.65,
            ease: 'power1.inOut',
          }
        );
      });

      // Subtle LED & pin breathing
      gsap.to('.pin-pulse', {
        opacity: 0.45,
        duration: 1.4,
        repeat: -1,
        yoyo: true,
        stagger: 0.3,
        ease: 'sine.inOut',
      });

      gsap.to('.chip-led', {
        opacity: 0.2,
        duration: 1.1,
        repeat: -1,
        yoyo: true,
        stagger: { each: 0.15, from: 'random' },
        ease: 'sine.inOut',
      });

      // Split-ring logo slow rotation
      gsap.to('.split-ring-logo', {
        rotation: 360,
        duration: 14,
        repeat: -1,
        ease: 'none',
        transformOrigin: '50% 50%',
      });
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
    setActivePulse(true);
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
        setMessage('Recovery link sent. Check your inbox.');
      }
    } catch {
      setMessageTone('error');
      setMessage('Authentication failed. Please check your credentials.');
    } finally {
      if (!is2FAStep) setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-white/[0.07] bg-[#111114] pl-10 pr-4 py-3 text-sm text-white placeholder-white/30 outline-none transition-all duration-200 focus:border-[#0a7cff]/60 focus:bg-[#0d0e12] focus:shadow-[0_0_16px_rgba(10,124,255,0.14)]';

  const renderMessage = () => {
    if (!message) return null;
    const isSuccess = messageTone === 'success';
    const isInfo = messageTone === 'info';
    return (
      <div
        className={`mt-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs leading-relaxed ${
          isSuccess
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            : isInfo
            ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
            : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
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
    ? 'Verify Identity'
    : mode === 'login'
    ? 'Welcome Back'
    : mode === 'signup'
    ? 'Create Account'
    : 'Reset Password';

  return (
    <main
      ref={rootRef}
      className="relative min-h-screen w-full overflow-hidden bg-[#101012] text-white flex items-center justify-center px-4 py-10 selection:bg-[#0a7cff] selection:text-white"
    >
      {/* Animated 4-Corner Circuit Nodes & Signal Traces */}
      <CircuitBackdrop activePulse={activePulse || busy} />

      {/* Center Dark Obsidian Card */}
      <div
        onFocusCapture={() => setActivePulse(true)}
        onBlurCapture={() => setActivePulse(false)}
        className="auth-center-card relative z-10 w-full max-w-[390px] rounded-2xl border border-white/[0.08] bg-[#161619]/95 p-7 sm:p-8 shadow-[0_25px_90px_rgba(0,0,0,0.85)] backdrop-blur-xl"
      >
        {/* Top Center Split-Ring Emblem + Flanking Dot Matrix */}
        <div className="flex items-center justify-center gap-3 mb-5">
          {/* Left fading dot matrix */}
          <div className="grid grid-cols-5 gap-1 opacity-60">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((i) => (
              <span
                key={i}
                className={`h-[2px] w-[2px] rounded-full ${
                  i % 4 === 0 ? 'bg-sky-300/70' : i % 2 === 0 ? 'bg-white/25' : 'bg-white/10'
                }`}
              />
            ))}
          </div>

          {/* Rounded Square Emblem */}
          <div className="h-11 w-11 rounded-xl border border-white/[0.1] bg-[#1d1d22] flex items-center justify-center shadow-inner">
            {is2FAStep ? (
              <ShieldCheck className="w-5 h-5 text-sky-300" />
            ) : (
              <svg viewBox="0 0 32 32" className="w-6 h-6 split-ring-logo">
                <path
                  d="M16 4 A12 12 0 0 1 28 16"
                  fill="none"
                  stroke="#93c5fd"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M28 16 A12 12 0 0 1 16 28"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M16 28 A12 12 0 0 1 4 16"
                  fill="none"
                  stroke="#60a5fa"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M4 16 A12 12 0 0 1 16 4"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>

          {/* Right fading dot matrix */}
          <div className="grid grid-cols-5 gap-1 opacity-60">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((i) => (
              <span
                key={i}
                className={`h-[2px] w-[2px] rounded-full ${
                  i % 4 === 1 ? 'bg-sky-300/70' : i % 2 === 0 ? 'bg-white/25' : 'bg-white/10'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Heading & Subtext */}
        <div className="text-center mb-6">
          <h1 className="text-xl sm:text-[22px] font-semibold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-xs text-white/45">
            {is2FAStep ? (
              <>
                Code sent to <span className="text-white/80">{otpEmail}</span>
              </>
            ) : mode === 'login' ? (
              <>
                Don&apos;t have an account yet?{' '}
                <a href="/signup" className="text-white font-medium hover:text-sky-300 transition-colors">
                  Sign up
                </a>
              </>
            ) : mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <a href="/login" className="text-white font-medium hover:text-sky-300 transition-colors">
                  Login
                </a>
              </>
            ) : (
              <>
                Remembered your password?{' '}
                <a href="/login" className="text-white font-medium hover:text-sky-300 transition-colors">
                  Back to login
                </a>
              </>
            )}
          </p>
        </div>

        {/* 2FA Form or Auth Form */}
        {is2FAStep ? (
          <div>
            <form onSubmit={handleVerify2FA} className="space-y-3.5">
              <input
                type="text"
                required
                maxLength={6}
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full rounded-lg border border-white/[0.08] bg-[#111114] px-4 py-3 text-center font-mono text-2xl font-semibold tracking-[0.45em] text-white placeholder-white/20 outline-none focus:border-[#0a7cff]/60"
              />
              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="w-full rounded-lg bg-[#0a7cff] hover:bg-[#1e88ff] px-4 py-3 text-sm font-medium text-white shadow-[0_8px_24px_rgba(10,124,255,0.28)] transition-all disabled:opacity-45 flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying…</span>
                  </>
                ) : (
                  <span>Verify & Enter</span>
                )}
              </button>
            </form>

            {renderMessage()}

            <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-white/45">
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
          <div>
            <form onSubmit={submit} className="space-y-3">
              {mode === 'signup' && (
                <div className="relative group">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 group-focus-within:text-white/70 transition-colors" />
                  <input
                    required
                    type="text"
                    className={inputClass}
                    placeholder="full name"
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                  />
                </div>
              )}

              <div className="relative group">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 group-focus-within:text-white/70 transition-colors" />
                <input
                  required
                  type="email"
                  className={inputClass}
                  placeholder="email address"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                />
              </div>

              {mode !== 'forgot' && (
                <div className="relative group">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 group-focus-within:text-white/70 transition-colors" />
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
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/75 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {mode === 'signup' && (
                <div className="relative group">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 group-focus-within:text-white/70 transition-colors" />
                  <input
                    required
                    minLength={8}
                    type={showConfirm ? 'text' : 'password'}
                    className={`${inputClass} pr-10`}
                    placeholder="Confirm password"
                    value={form.confirm}
                    onChange={(e) => set('confirm', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/75 transition-colors"
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}

              <div className="pt-1.5">
                <button
                  disabled={busy}
                  className="w-full rounded-lg bg-[#0a7cff] hover:bg-[#1e88ff] active:scale-[0.99] px-4 py-3 text-sm font-medium text-white shadow-[0_8px_24px_rgba(10,124,255,0.28)] hover:shadow-[0_10px_28px_rgba(10,124,255,0.4)] transition-all duration-200 disabled:opacity-45 flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Please wait…</span>
                    </>
                  ) : (
                    <span>
                      {mode === 'login'
                        ? 'Login'
                        : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                    </span>
                  )}
                </button>
              </div>
            </form>

            {renderMessage()}

            {mode === 'login' && (
              <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
                <a href="/forgot-password" className="hover:text-white transition-colors">
                  Forgot password?
                </a>
                <span className="font-mono text-[10px] tracking-wider text-white/30">
                  DWB STUDIO
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
