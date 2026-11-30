'use client';

import Link from 'next/link';
import { Star, BadgeCheck, ArrowUpRight, MessageSquareQuote } from 'lucide-react';

export default function ReviewsSection({ initialReviews = [], initialStats = { averageRating: 0, totalCount: 0 } }) {
  const reviews = Array.isArray(initialReviews) ? initialReviews : [];
  const stats = initialStats || { averageRating: 0, totalCount: 0 };

  return (
    <section
      id="reviews"
      className="relative py-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.08]"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
        <div className="space-y-4">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 block">
            07 / Community Reviews
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white font-sans leading-tight">
            Verified From <br />
            <span className="text-white/40 font-normal">Real Grading Suites.</span>
          </h2>
        </div>

        {/* Aggregate Trust Pill */}
        <div className="inline-flex items-center gap-3 self-start md:self-auto rounded-2xl border border-white/[0.1] bg-white/[0.03] px-5 py-3 backdrop-blur-md">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`w-4 h-4 ${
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
                  ({stats.totalCount} verified {stats.totalCount === 1 ? 'review' : 'reviews'})
                </span>
              </>
            ) : (
              <span className="text-white/55">Verified Buyers &amp; Users Only</span>
            )}
          </div>
        </div>
      </div>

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
            Only verified buyers and studio members who have downloaded an asset can leave a review. Download or purchase any tool to share your feedback.
          </p>
          <div className="pt-2">
            <a
              href="/#catalogue"
              className="inline-flex items-center gap-1.5 rounded-full bg-white text-black px-5 py-2.5 text-xs font-semibold hover:bg-white/90 transition-all"
            >
              <span>Explore Tools</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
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
                  {/* Stars & Verified Badge */}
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

                {/* Author & Product Footer */}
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
