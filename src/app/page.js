import { prisma } from '@/lib/prisma';
import { toFrontendProduct } from '@/lib/product';
import HomeClient from '@/components/HomeClient';
import { DEFAULT_HERO_SETTINGS } from '@/lib/hero';
import { DEFAULT_COMPARISON_SETTINGS } from '@/lib/comparison';

// Cache homepage at Edge CDN with 60s revalidation (drastically saves CPU)
export const revalidate = 60;

async function getInitialProducts() {
  try {
    const products = await prisma.product.findMany({
      include: {
        category: { select: { id: true, name: true, slug: true } },
        _count: { select: { downloads: true } },
        reviews: { where: { approved: true }, select: { rating: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return products.map(toFrontendProduct);
  } catch (error) {
    console.error('Failed to get initial products:', error);
    return [];
  }
}

async function getInitialHero() {
  try {
    const hero = await prisma.heroSetting.findUnique({
      where: { id: 'default' },
    });
    if (!hero) return DEFAULT_HERO_SETTINGS;
    return {
      heading: hero.heading || 'DAVINCI WALE BHAIYA',
      description: hero.description || '',
      badge: hero.badge || '',
      heroImage: hero.heroImage || '/hero/2.jpg',
      fontFamily: hero.fontFamily || 'sans',
      customFontUrl: hero.customFontUrl || '',
      textColor: hero.textColor || '#ffffff',
      primaryButtonText: hero.primaryButtonText || '',
      primaryButtonLink: hero.primaryButtonLink || '',
    };
  } catch (error) {
    console.error('Failed to get initial hero:', error);
    return DEFAULT_HERO_SETTINGS;
  }
}

async function getInitialComparison() {
  try {
    const comparison = await prisma.comparisonSetting.findUnique({
      where: { id: 'default' },
    });
    if (!comparison) return DEFAULT_COMPARISON_SETTINGS;
    return {
      id: comparison.id || 'default',
      badge: comparison.badge || DEFAULT_COMPARISON_SETTINGS.badge,
      title: comparison.title || DEFAULT_COMPARISON_SETTINGS.title,
      subtitle: comparison.subtitle || DEFAULT_COMPARISON_SETTINGS.subtitle,
      beforeImage: comparison.beforeImage || '',
      afterImage: comparison.afterImage || '',
      beforeLabel: comparison.beforeLabel || DEFAULT_COMPARISON_SETTINGS.beforeLabel,
      afterLabel: comparison.afterLabel || DEFAULT_COMPARISON_SETTINGS.afterLabel,
      cardBadge: comparison.cardBadge || DEFAULT_COMPARISON_SETTINGS.cardBadge,
      cardTag: comparison.cardTag || DEFAULT_COMPARISON_SETTINGS.cardTag,
      description: comparison.description || DEFAULT_COMPARISON_SETTINGS.description,
      features: Array.isArray(comparison.features)
        ? comparison.features
        : DEFAULT_COMPARISON_SETTINGS.features,
    };
  } catch (error) {
    console.error('Failed to get initial comparison:', error);
    return DEFAULT_COMPARISON_SETTINGS;
  }
}

async function getInitialReviews() {
  try {
    const [reviews, aggregate] = await Promise.all([
      prisma.productReview.findMany({
        where: { approved: true },
        orderBy: { createdAt: 'desc' },
        take: 18,
        include: {
          user: { select: { name: true, email: true } },
          product: { select: { id: true, name: true, slug: true, type: true } },
        },
      }),
      prisma.productReview.aggregate({
        where: { approved: true },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    return {
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title || '',
        comment: r.comment,
        verifiedType: r.verifiedType,
        createdAt: r.createdAt.toISOString(),
        authorName: r.user?.name?.trim() || (r.user?.email ? r.user.email.split('@')[0] : 'Studio Member'),
        product: r.product
          ? {
              id: r.product.id,
              name: r.product.name,
              slug: r.product.slug,
              type: r.product.type,
            }
          : null,
      })),
      stats: {
        averageRating: aggregate._avg?.rating ? Number(aggregate._avg.rating.toFixed(1)) : 0,
        totalCount: aggregate._count?.id || 0,
      },
    };
  } catch (error) {
    console.error('Failed to get initial reviews:', error);
    return { reviews: [], stats: { averageRating: 0, totalCount: 0 } };
  }
}

export default async function Home() {
  const [initialProducts, initialHero, initialComparison, initialReviewData] = await Promise.all([
    getInitialProducts(),
    getInitialHero(),
    getInitialComparison(),
    getInitialReviews(),
  ]);
  return (
    <HomeClient
      initialProducts={initialProducts}
      initialHero={initialHero}
      initialComparison={initialComparison}
      initialReviews={initialReviewData.reviews}
      initialReviewStats={initialReviewData.stats}
    />
  );
}
