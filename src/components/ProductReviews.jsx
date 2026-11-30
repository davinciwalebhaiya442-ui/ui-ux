'use client';

import { useState, useEffect, useCallback } from 'react';
import { Star, BadgeCheck, MessageSquarePlus, Send, RefreshCw, Lock } from 'lucide-react';

function StarRow({ rating, size = 'w-3.5 h-3.5' }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${size} ${
            n <= Math.round(rating)
              ? 'fill-amber-400 text-amber-400'
              : 'fill-transparent text-white/20'
          }`}
        />
      ))}
    </div>
  );
}

export default function ProductReviews({ productId, productType = 'free', compact = false, refreshKey = 0 }) {
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({ averageRating: 0, totalCount: 0 });
  const [canReview, setCanReview] = useState(false);
  const [userReview, setUserReview] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadReviews = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}/reviews`);
      if (!res.ok) return;
      const data = await res.json();
      setReviews(data.reviews || []);
      setStats(data.stats || { averageRating: 0, totalCount: 0 });
      setCanReview(Boolean(data.canReview));
      if (data.userReview) {
        setUserReview(data.userReview);
        setRating(data.userReview.rating);
        setTitle(data.userReview.title || '');
        setComment(data.userReview.comment || '');
      }
    } catch {} finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews, refreshKey]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    if (comment.trim().length < 5) {
      return setFeedback({ type: 'error', text: 'Please write at least 5 characters.' });
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, title, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Unable to submit review.' });
      } else {
        setFeedback({ type: 'success', text: userReview ? 'Review updated!' : 'Thank you! Your verified review is live.' });
        setShowForm(false);
        await loadReviews();
        try {
          window.dispatchEvent(new CustomEvent('dwb_review_published'));
        } catch {}
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while submitting review.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={compact ? 'pt-6 border-t border-white/[0.08] space-y-5' : 'space-y-6'}>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-white/50">
              Verified Reviews
            </h3>
            {stats.totalCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-mono text-amber-300">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span>{stats.averageRating.toFixed(1)}</span>
                <span className="text-white/40">&bull;</span>
                <span className="text-white/75">{stats.totalCount}</span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-white/40 mt-1">
            100% authentic feedback from verified {productType === 'paid' ? 'buyers' : 'studio users'}.
          </p>
        </div>

        {canReview ? (
          <button
            type="button"
            onClick={() => {
              setShowForm((prev) => !prev);
              setFeedback({ type: '', text: '' });
            }}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3.5 py-2 text-xs font-medium text-white transition-all"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-sky-400" />
            <span>{userReview ? 'Edit Your Review' : 'Write a Review'}</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-[11px] font-mono text-white/40">
            <Lock className="w-3 h-3 text-white/30" />
            <span>
              {productType === 'paid'
                ? 'Purchase to unlock review'
                : 'Download once to unlock review'}
            </span>
          </div>
        )}
      </div>

      {/* Review Submission Form (Only for Verified Buyers/Downloaders) */}
      {showForm && canReview && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-white/[0.1] bg-[#0b101b] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-white/60">
              Your Rating
            </span>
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
          </div>

          <input
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Headline (optional, e.g. 'Works at 60fps in Resolve')"
            className="w-full rounded-lg border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-white/30 outline-none focus:border-blue-400/50"
          />

          <textarea
            required
            rows={3}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your honest experience with this asset..."
            className="w-full rounded-lg border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-white/30 outline-none focus:border-blue-400/50 resize-none"
          />

          {feedback.text && (
            <p
              className={`text-xs ${
                feedback.type === 'success' ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3.5 py-2 rounded-lg text-xs text-white/50 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-black hover:bg-white/90 px-4 py-2 text-xs font-semibold transition-all disabled:opacity-50"
            >
              {submitting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{submitting ? 'Publishing…' : 'Publish Review'}</span>
            </button>
          </div>
        </form>
      )}

      {!showForm && feedback.text && (
        <p className={`text-xs ${feedback.type === 'success' ? 'text-emerald-400' : 'text-amber-300'}`}>
          {feedback.text}
        </p>
      )}

      {/* Reviews List */}
      {loading ? (
        <div className="py-6 text-center text-xs font-mono text-white/35">
          Loading verified reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 text-center text-xs text-white/45">
          No verified reviews yet. Be the first after downloading!
        </div>
      ) : (
        <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          {reviews.map((rev) => {
            const isBuyer = rev.verifiedType === 'VERIFIED_BUYER';
            return (
              <article
                key={rev.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-white">
                        {rev.authorName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-mono uppercase tracking-wider border ${
                          isBuyer
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                            : 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                        }`}
                      >
                        <BadgeCheck className="w-2.5 h-2.5" />
                        <span>{isBuyer ? 'Verified Buyer' : 'Verified User'}</span>
                      </span>
                    </div>
                    <div className="mt-1">
                      <StarRow rating={rev.rating} size="w-3 h-3" />
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-white/35 shrink-0">
                    {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                {rev.title && (
                  <p className="text-xs font-semibold text-white/95">{rev.title}</p>
                )}
                <p className="text-xs text-white/70 leading-relaxed">{rev.comment}</p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
