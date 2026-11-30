'use client';

import { useEffect, useState, useMemo } from 'react';
import { AdminLayout } from '../AdminShell';
import {
  Star,
  BadgeCheck,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Search,
} from 'lucide-react';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL'); // ALL | APPROVED | HIDDEN
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/reviews');
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
      }
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const toggleApproval = async (review) => {
    setBusyId(review.id);
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: review.id, approved: !review.approved }),
      });
      if (res.ok) {
        setReviews((prev) =>
          prev.map((r) => (r.id === review.id ? { ...r, approved: !r.approved } : r))
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const deleteReview = async (id) => {
    if (!window.confirm('Permanently delete this review?')) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setReviews((prev) => prev.filter((r) => r.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return reviews.filter((r) => {
      if (filter === 'APPROVED' && !r.approved) return false;
      if (filter === 'HIDDEN' && r.approved) return false;
      if (!q) return true;
      return (
        r.comment?.toLowerCase().includes(q) ||
        r.title?.toLowerCase().includes(q) ||
        r.user?.name?.toLowerCase().includes(q) ||
        r.user?.email?.toLowerCase().includes(q) ||
        r.product?.name?.toLowerCase().includes(q)
      );
    });
  }, [reviews, filter, search]);

  return (
    <AdminLayout title="Verified Reviews Moderation">
      {/* Header */}
      <div className="mb-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-blue-400 font-semibold">
              Business / Trust
            </p>
          </div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Verified Product Reviews
          </h2>
          <p className="mt-1 text-xs text-white/50">
            Moderate authentic reviews submitted by verified buyers and studio downloaders.
          </p>
        </div>

        <button
          onClick={loadReviews}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-white/75 text-xs font-medium transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-400' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Controls */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            placeholder="Search by product, user, or review text..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#080c16] border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-white/30 outline-none focus:border-blue-500/50"
          />
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#080c16] p-1 text-xs">
          {['ALL', 'APPROVED', 'HIDDEN'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg font-mono text-[11px] transition-all ${
                filter === tab
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#080c16] py-14 text-center text-xs font-mono text-white/40">
            {loading ? 'Loading verified reviews...' : 'No reviews found matching your filter.'}
          </div>
        ) : (
          filtered.map((r) => {
            const isBuyer = r.verifiedType === 'VERIFIED_BUYER';
            return (
              <div
                key={r.id}
                className={`rounded-2xl border p-5 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  r.approved
                    ? 'border-white/[0.08] bg-[#080c16]'
                    : 'border-amber-500/20 bg-amber-950/10 opacity-75'
                }`}
              >
                <div className="space-y-2 max-w-3xl">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-white/15'
                          }`}
                        />
                      ))}
                    </div>

                    <span className="text-xs font-semibold text-white">
                      {r.user?.name || r.user?.email || r.userId}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono uppercase border ${
                        isBuyer
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                          : 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                      }`}
                    >
                      <BadgeCheck className="w-3 h-3" />
                      <span>{isBuyer ? 'Verified Buyer' : 'Verified User'}</span>
                    </span>

                    <span className="text-[11px] font-mono text-blue-300 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded">
                      {r.product?.name || 'Product'}
                    </span>

                    {!r.approved && (
                      <span className="text-[10px] font-mono uppercase text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded">
                        Hidden
                      </span>
                    )}
                  </div>

                  {r.title && <p className="text-sm font-semibold text-white">{r.title}</p>}
                  <p className="text-xs text-white/75 leading-relaxed">{r.comment}</p>
                  <p className="text-[10px] font-mono text-white/35">
                    {new Date(r.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} &bull; {r.user?.email}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => toggleApproval(r)}
                    disabled={busyId === r.id}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium border transition-all disabled:opacity-50 ${
                      r.approved
                        ? 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-white/80'
                        : 'border-emerald-500/30 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                    }`}
                  >
                    {r.approved ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{r.approved ? 'Hide' : 'Approve'}</span>
                  </button>

                  <button
                    onClick={() => deleteReview(r.id)}
                    disabled={busyId === r.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 hover:bg-red-500/20 px-3 py-2 text-xs font-medium text-red-300 transition-all disabled:opacity-50"
                    title="Delete Review"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </AdminLayout>
  );
}
