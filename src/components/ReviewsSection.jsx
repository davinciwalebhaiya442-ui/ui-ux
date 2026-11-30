'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Star,
  ArrowUpRight,
  MessageSquarePlus,
  Send,
  RefreshCw,
  X,
  Lock,
  Check,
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

  // Compute live 5-star to 1-star breakdown percentages
  const breakdown = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      if (counts[r.rating] !== undefined) counts[r.rating] += 1;
    }
    const total = reviews.length || 1;
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: counts[star],
      pct: reviews.length > 0 ? Math.round((counts[star] / total) * 100) : 0,
    }));
  }, [reviews]);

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
        setFeedback({ type: 'success', text: 'Your verified review is now live.' });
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
      {/* Top Bar: Big Score + Monochrome Breakdown Bars + Write Review CTA */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 mb-10 border-b border-white/[0.08]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-7 sm:gap-10">
          {/* Score Block */}
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 block mb-3">
              07 / Community Reviews
            </span>
            <div className="flex items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-bold tracking-tight text-white font-sans">
                {stats.totalCount > 0 ? stats.averageRating.toFixed(1) : '5.0'}
              </span>
              <div className="space-y-1">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${
                        stats.totalCount === 0 || n <= Math.round(stats.averageRating)
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-white/15'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[11px] font-mono text-white/45">
                  {stats.totalCount > 0
                    ? `Based on ${stats.totalCount} verified ${stats.totalCount === 1 ? 'review' : 'reviews'}`
                    : 'Verified buyers & studio users'}
                </p>
              </div>
            </div>
          </div>

          {/* 5-Star Monochrome Breakdown Bars */}
          <div className="space-y-1.5 min-w-[200px] sm:border-l sm:border-white/[0.08] sm:pl-8">
            {breakdown.slice(0, 3).map((row) => (
              <div key={row.star} className="flex items-center gap-2.5 text-[11px] font-mono">
                <span className="text-white/50 w-6">{row.star}★</span>
                <div className="w-28 sm:w-36 h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-white rounded-full transition-all duration-500"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="text-white/40 w-8 text-right">{row.pct}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right CTA */}
        <button
          type="button"
          onClick={handleOpenComposer}
          className="self-start lg:self-end inline-flex items-center gap-2 rounded-lg bg-white text-black hover:bg-white/90 px-4 py-2.5 text-xs font-semibold transition-all"
        >
          {composerOpen ? <X className="w-3.5 h-3.5" /> : <MessageSquarePlus className="w-3.5 h-3.5" />}
          <span>{composerOpen ? 'Close' : 'Write a Review'}</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {!composerOpen && feedback.text && (
        <div
          className={`mb-8 rounded-lg border px-4 py-3 text-xs font-mono ${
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
        <div className="mb-10 rounded-xl border border-white/[0.12] bg-[#0b0c10] p-6 sm:p-7">
          {loadingLibrary ? (
            <div className="py-8 flex items-center justify-center gap-2.5 text-xs font-mono text-white/50">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Checking your verified purchases &amp; downloads...</span>
            </div>
          ) : eligibleProducts.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <div className="mx-auto w-9 h-9 rounded-lg border border-white/10 bg-white/[0.04] flex items-center justify-center text-white/50">
                <Lock className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">
                Download or Purchase an Asset First
              </h3>
              <p className="text-xs text-white/50 max-w-md mx-auto">
                Only users who have downloaded or purchased an asset can publish a verified review.
              </p>
              <a
                href="/#catalogue"
                onClick={() => setComposerOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white text-black px-4 py-2 text-xs font-semibold hover:bg-white/90 transition-all"
              >
                <span>Browse Catalogue</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Write a Verified Review
                  </h3>
                  <p className="text-xs text-white/45 mt-0.5">
                    Published under your verified studio profile.
                  </p>
                </div>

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
                            className={`w-5 h-5 ${
                              active ? 'fill-amber-400 text-amber-400' : 'text-white/20'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="font-mono text-[11px] text-white/70 min-w-[80px]">
                    {RATING_LABELS[hoverRating || rating]}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-white/45 mb-1.5">
                    Verified Asset
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#050608] px-3.5 py-2.5 text-xs text-white outline-none focus:border-white/35"
                  >
                    {eligibleProducts.map((p) => (
                      <option key={p.id} value={p.slug || p.id} className="bg-[#0b0c10] text-white">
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
                    placeholder="e.g. Zero lag at 60fps in Resolve"
                    className="w-full rounded-lg border border-white/10 bg-[#050608] px-3.5 py-2.5 text-xs text-white placeholder-white/30 outline-none focus:border-white/35"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-white/45 mb-1.5">
                  Review
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your honest feedback..."
                  className="w-full rounded-lg border border-white/10 bg-[#050608] px-4 py-3 text-xs text-white placeholder-white/30 outline-none focus:border-white/35 resize-none"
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
                  className="px-4 py-2 rounded-lg text-xs text-white/50 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-white text-black hover:bg-white/90 px-5 py-2.5 text-xs font-semibold transition-all disabled:opacity-50"
                >
                  {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{submitting ? 'Publishing…' : 'Publish Review'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Stark Matte Monochrome Masonry Grid */}
      {reviews.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#0b0c10] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-white">No verified reviews yet</p>
          <p className="text-xs text-white/45">
            Download or purchase any tool and click &ldquo;Write a Review&rdquo; above to post the first one.
          </p>
        </div>
      ) : (
        <div className="columns-1 md:columns-2 lg:columns-3 gap-4 space-y-4">
          {reviews.map((rev) => {
            const isBuyer = rev.verifiedType === 'VERIFIED_BUYER';
            return (
              <article
                key={rev.id}
                className="break-inside-avoid rounded-xl border border-white/[0.08] hover:border-white/20 bg-[#0b0c10] p-5 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Stars + Quiet Verified Indicator */}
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

                    <span className="inline-flex items-center gap-1 text-[10.5px] font-mono text-white/45">
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>{isBuyer ? 'Verified Buyer' : 'Verified User'}</span>
                    </span>
                  </div>

                  {rev.title && (
                    <h3 className="text-sm font-semibold text-white leading-snug">
                      {rev.title}
                    </h3>
                  )}

                  <p className="text-xs sm:text-[13px] text-white/75 leading-relaxed">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>

                {/* Clean Monochrome Footer */}
                <div className="pt-3.5 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-white/85 truncate">{rev.authorName}</span>

                  {rev.product?.slug ? (
                    <Link
                      href={`/product/${rev.product.slug}`}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-white/45 hover:text-white transition-colors truncate max-w-[155px]"
                      title={rev.product.name}
                    >
                      <span className="truncate">{rev.product.name}</span>
                      <ArrowUpRight className="w-3 h-3 shrink-0" />
                    </Link>
                  ) : (
                    <span className="text-[10.5px] font-mono text-white/35">
                      {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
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
