'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Star,
  BadgeCheck,
  ArrowUpRight,
  MessageSquareQuote,
  MessageSquarePlus,
  Send,
  RefreshCw,
  X,
  Lock,
} from 'lucide-react';

const RATING_LABELS = {
  1: 'Needs Work',
  2: 'Okay',
  3: 'Good',
  4: 'Great',
  5: 'Studio Grade',
};

export default function ReviewsSection({ initialReviews = [], initialStats = { averageRating: 0, totalCount: 0 } }) {
  const [reviews, setReviews] = useState(() => (Array.isArray(initialReviews) ? initialReviews : []));
  const [stats, setStats] = useState(() => initialStats || { averageRating: 0, totalCount: 0 });

  // Direct Review Composer State
  const [composerOpen, setComposerOpen] = useState(false);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [eligibleProducts, setEligibleProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const refreshPublicReviews = useCallback(async () => {
    try {
      const res = await fetch('/api/reviews', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (data.stats) setStats(data.stats);
    } catch {}
  }, []);

  useEffect(() => {
    const handler = () => refreshPublicReviews();
    window.addEventListener('dwb_review_published', handler);
    return () => window.removeEventListener('dwb_review_published', handler);
  }, [refreshPublicReviews]);

  const handleOpenComposer = async () => {
    if (composerOpen) {
      setComposerOpen(false);
      return;
    }
    setComposerOpen(true);
    setFeedback({ type: '', text: '' });
    setLoadingLibrary(true);
    try {
      const res = await fetch('/api/account/library?limit=50');
      if (res.ok) {
        const data = await res.json();
        const items = data.products || [];
        setEligibleProducts(items);
        if (items.length > 0 && !selectedProductId) {
          setSelectedProductId(items[0].slug || items[0].id);
        }
      }
    } catch {} finally {
      setLoadingLibrary(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    if (!selectedProductId) {
      return setFeedback({ type: 'error', text: 'Please select a product to review.' });
    }
    if (comment.trim().length < 5) {
      return setFeedback({ type: 'error', text: 'Please write at least 5 characters.' });
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(selectedProductId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, title, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Unable to submit review.' });
      } else {
        setTitle('');
        setComment('');
        setRating(5);
        setComposerOpen(false);
        setFeedback({ type: 'success', text: 'Thank you! Your verified review is now live.' });
        await refreshPublicReviews();
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while publishing review.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="relative py-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.08]"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
        <div className="space-y-4">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 block">
            07 / Community Reviews
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white font-sans leading-tight">
            Verified From <br />
            <span className="text-white/40 font-normal">Real Grading Suites.</span>
          </h2>
        </div>

        {/* Right Controls: Aggregate Trust Pill + Write a Review Button */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-3 rounded-2xl border border-white/[0.1] bg-white/[0.03] px-4 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`w-3.5 h-3.5 ${
                    stats.totalCount > 0 && n <= Math.round(stats.averageRating)
                      ? 'fill-amber-400 text-amber-400'
                      : stats.totalCount === 0
                      ? 'fill-amber-400/30 text-amber-400/50'
                      : 'text-white/20'
                  }`}
                />
              ))}
            </div>
            <div className="h-4 w-[1px] bg-white/10" />
            <div className="font-mono text-xs">
              {stats.totalCount > 0 ? (
                <>
                  <span className="text-white font-bold">{stats.averageRating.toFixed(1)}</span>
                  <span className="text-white/45 ml-1.5">
                    ({stats.totalCount} verified)
                  </span>
                </>
              ) : (
                <span className="text-white/55">Verified Only</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenComposer}
            className="inline-flex items-center gap-2 rounded-2xl bg-white text-black hover:bg-blue-50 px-5 py-2.5 text-xs font-semibold shadow-[0_0_24px_rgba(255,255,255,0.14)] transition-all"
          >
            {composerOpen ? <X className="w-4 h-4" /> : <MessageSquarePlus className="w-4 h-4 text-blue-600" />}
            <span>{composerOpen ? 'Close' : 'Write a Review'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {!composerOpen && feedback.text && (
        <div
          className={`mb-8 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Inline Verified Review Composer */}
      {composerOpen && (
        <div className="mb-12 rounded-2xl border border-blue-500/25 bg-gradient-to-b from-[#0d1527] via-[#090f1d] to-[#070b14] p-6 sm:p-8 shadow-2xl">
          {loadingLibrary ? (
            <div className="py-8 flex items-center justify-center gap-2.5 text-xs font-mono text-white/50">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
              <span>Checking your verified purchases &amp; downloads...</span>
            </div>
          ) : eligibleProducts.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <div className="mx-auto w-10 h-10 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-center text-white/50">
                <Lock className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">
                Download or Purchase an Asset First
              </h3>
              <p className="text-xs text-white/55 max-w-md mx-auto">
                To keep reviews 100% real and spam-free, only users who have downloaded or purchased an asset can publish a review.
              </p>
              <a
                href="/#catalogue"
                onClick={() => setComposerOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-black px-4 py-2 text-xs font-semibold hover:bg-white/90 transition-all"
              >
                <span>Browse Catalogue</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Share Your Experience
                  </h3>
                  <p className="text-xs text-white/45 mt-0.5">
                    Your review will carry a Verified badge automatically.
                  </p>
                </div>

                {/* Star Picker */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => {
                      const active = n <= (hoverRating || rating);
                      return (
                        <button
                          key={n}
                          type="button"
                          onMouseEnter={() => setHoverRating(n)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(n)}
                          className="p-0.5 transition-transform hover:scale-110"
                          aria-label={`Rate ${n} stars`}
                        >
                          <Star
                            className={`w-6 h-6 ${
                              active ? 'fill-amber-400 text-amber-400' : 'text-white/20'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="font-mono text-[11px] text-amber-300 min-w-[80px]">
                    {RATING_LABELS[hoverRating || rating]}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-white/45 mb-1.5">
                    Select Verified Asset
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-xs text-white outline-none focus:border-blue-400/50"
                  >
                    {eligibleProducts.map((p) => (
                      <option key={p.id} value={p.slug || p.id} className="bg-[#080c16] text-white">
                        {p.name} ({p.accessType === 'PURCHASE' ? 'Purchased' : 'Downloaded'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-white/45 mb-1.5">
                    Headline (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Smooth 60fps playback in DaVinci Resolve"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-xs text-white placeholder-white/30 outline-none focus:border-blue-400/50"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-white/45 mb-1.5">
                  Your Review
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How does this tool perform on your timeline?"
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-xs text-white placeholder-white/30 outline-none focus:border-blue-400/50 resize-none"
                />
              </div>

              {feedback.text && (
                <p className={`text-xs ${feedback.type === 'success' ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {feedback.text}
                </p>
              )}

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-white/50 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(37,99,235,0.35)] transition-all disabled:opacity-50"
                >
                  {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{submitting ? 'Publishing…' : 'Publish Verified Review'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Reviews Grid */}
      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#0d1424]/70 via-[#090e1a]/70 to-[#060a12]/70 p-8 sm:p-12 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-center text-blue-400">
            <MessageSquareQuote className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-semibold text-white">
            100% Authentic Verified Reviews
          </h3>
          <p className="text-xs sm:text-sm text-white/55 max-w-md mx-auto leading-relaxed">
            Only verified buyers and studio members who have downloaded an asset can leave a review. Click &ldquo;Write a Review&rdquo; above after downloading any tool.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reviews.map((rev) => {
            const isBuyer = rev.verifiedType === 'VERIFIED_BUYER';
            return (
              <article
                key={rev.id}
                className="group relative border border-white/[0.1] hover:border-blue-400/35 transition-all duration-300 bg-gradient-to-b from-[#0d1424]/90 via-[#090e1a]/90 to-[#060a12]/90 rounded-2xl p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-white/15'
                          }`}
                        />
                      ))}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider border ${
                        isBuyer
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                          : 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                      }`}
                    >
                      <BadgeCheck className="w-3 h-3" />
                      <span>{isBuyer ? 'Verified Buyer' : 'Verified User'}</span>
                    </span>
                  </div>

                  {rev.title && (
                    <h3 className="text-sm font-semibold text-white leading-snug">
                      {rev.title}
                    </h3>
                  )}

                  <p className="text-xs sm:text-[13px] text-white/70 leading-relaxed line-clamp-4">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>

                <div className="pt-5 mt-5 border-t border-white/[0.07] flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-white">{rev.authorName}</p>
                    <p className="text-[10px] font-mono text-white/40 mt-0.5">
                      {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>

                  {rev.product?.slug && (
                    <Link
                      href={`/product/${rev.product.slug}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.1] px-2.5 py-1.5 text-[10.5px] font-mono text-blue-300 transition-colors max-w-[140px] truncate"
                      title={rev.product.name}
                    >
                      <span className="truncate">{rev.product.name}</span>
                      <ArrowUpRight className="w-3 h-3 shrink-0" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
