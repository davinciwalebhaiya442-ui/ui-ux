'use client';

import { useState, useEffect } from 'react';
import { ArrowUpRight, X, User } from 'lucide-react';

export default function Navbar({ onOpenSearch }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('Featured');

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Prevent background scroll when full-screen mobile drawer is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const navLinks = [
    { name: 'Featured', href: '/#featured' },
    { name: 'Catalogue', href: '/#catalogue' },
    { name: 'Tools', href: '/#tools' },
    { name: 'Content', href: '/#content' },
    { name: 'Studio', href: '/studio' },
    { name: 'Free Assets', href: '/#free-assets', isFree: true },
  ];

  const mobileLinks = [
    { name: 'Featured', href: '/#featured', num: '01' },
    { name: 'Catalogue', href: '/#catalogue', num: '02' },
    { name: 'Free Assets', href: '/#free-assets', num: '03', highlight: true },
    { name: 'Tools', href: '/#tools', num: '04' },
    { name: 'Content', href: '/#content', num: '05' },
    { name: 'Studio', href: '/studio', num: '06' },
    { name: 'Reviews', href: '/#reviews', num: '07' },
  ];

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-[1000] px-4 sm:px-6 pt-3.5 sm:pt-4 transition-all duration-300">
        {/* Design 03 (Desktop) + Design 01 (Mobile) Glass Capsule */}
        <div
          className={`max-w-5xl mx-auto rounded-full transition-all duration-500 border ${
            scrolled
              ? 'bg-[#090d16]/90 backdrop-blur-2xl border-white/[0.14] shadow-[0_12px_40px_rgba(0,0,0,0.75)] py-2 px-4'
              : 'bg-[#090d16]/75 backdrop-blur-2xl border-white/[0.1] shadow-[0_8px_32px_rgba(0,0,0,0.55)] py-2 lg:py-2.5 px-4'
          } flex items-center justify-between gap-2`}
        >
          {/* Brand */}
          <a href="/" className="flex items-center space-x-2.5 pl-1 group shrink-0">
            <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_12px_#3b82f6] group-hover:scale-125 transition-transform" />
            <span className="font-semibold text-[13.5px] sm:text-sm tracking-tight text-white flex items-center">
              DavinciWaleBhaiya
            </span>
          </a>

          {/* Desktop Navigation Capsule Links with Active Pill */}
          <nav className="hidden lg:flex items-center gap-0.5">
            {navLinks.map((link) => {
              const isActive = activeNav === link.name;
              return (
                <a
                  key={link.name}
                  href={link.href}
                  onClick={() => setActiveNav(link.name)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-200 flex items-center gap-1.5 ${
                    link.isFree
                      ? isActive
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10'
                      : isActive
                      ? 'bg-white/[0.11] text-white shadow-sm'
                      : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{link.name}</span>
                  {link.isFree && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Account / Library Button */}
            <a
              href="/account"
              className="inline-flex items-center justify-center gap-1.5 w-8 h-8 lg:w-auto lg:h-auto lg:px-3 lg:py-1.5 text-xs font-medium text-white/85 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] rounded-full transition-all shrink-0"
              title="My Library & Account"
              aria-label="My Account"
            >
              <User className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden lg:inline">Account</span>
            </a>

            {/* Desktop Work With Us CTA Button */}
            <a
              href="/#studio"
              className="hidden lg:inline-flex items-center space-x-1 text-xs font-semibold text-black bg-white hover:bg-white/90 px-3.5 py-1.5 rounded-full transition-all shadow-[0_0_20px_rgba(255,255,255,0.15)] hover:shadow-[0_0_25px_rgba(255,255,255,0.28)] shrink-0"
            >
              <span>Work With Us</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>

            {/* Mobile Minimal 2-Line Menu Pill Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-8 h-8 rounded-full bg-white text-black flex flex-col items-center justify-center gap-[3.5px] shadow-sm active:scale-95 transition-transform"
              aria-label="Open Menu"
            >
              <span className="w-3.5 h-[1.5px] bg-black rounded-full" />
              <span className="w-2.5 h-[1.5px] bg-black rounded-full self-start ml-[9px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Design 01: Full-Screen Luxury Editorial Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-[1100] bg-[#04060c]/98 backdrop-blur-2xl flex flex-col justify-between px-6 pt-6 pb-8 overflow-y-auto animate-in fade-in duration-200">
          {/* Top Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_10px_#3b82f6]" />
              <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-white/45">
                Navigation
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="w-9 h-9 rounded-full border border-white/15 bg-white/[0.06] text-white flex items-center justify-center hover:bg-white/15 transition-colors"
              aria-label="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Numbered Editorial Links */}
          <nav className="my-auto py-8 divide-y divide-white/[0.08] border-t border-b border-white/[0.08]">
            {mobileLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`py-4 flex items-center justify-between group transition-colors ${
                  link.highlight
                    ? 'text-emerald-400'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <span className="text-2xl font-semibold tracking-tight flex items-center gap-2.5">
                  <span>{link.name}</span>
                  {link.highlight && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </span>
                <span className="font-mono text-xs text-white/35 group-hover:text-white/70 transition-colors">
                  {link.num}
                </span>
              </a>
            ))}
          </nav>

          {/* Bottom Action Pair */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <a
              href="/account"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] py-3.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-blue-400" />
              <span>My Account</span>
            </a>
            <a
              href="/#studio"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-3.5 text-xs font-semibold text-black hover:bg-white/90 transition-colors"
            >
              <span>Work With Us</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}
    </>
  );
}
