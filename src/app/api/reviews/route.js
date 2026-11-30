import { prisma } from '@/lib/prisma';

export const revalidate = 60;

export async function GET() {
  try {
    const [reviews, aggregate] = await Promise.all([
      prisma.productReview.findMany({
        where: { approved: true },
        orderBy: { createdAt: 'desc' },
        take: 12,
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

    const formatted = reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title || '',
      comment: r.comment,
      verifiedType: r.verifiedType,
      createdAt: r.createdAt,
      authorName: r.user?.name?.trim() || (r.user?.email ? r.user.email.split('@')[0] : 'Studio Member'),
      product: r.product
        ? {
            id: r.product.id,
            name: r.product.name,
            slug: r.product.slug,
            type: r.product.type,
          }
        : null,
    }));

    return Response.json(
      {
        reviews: formatted,
        stats: {
          averageRating: aggregate._avg?.rating ? Number(aggregate._avg.rating.toFixed(1)) : 0,
          totalCount: aggregate._count?.id || 0,
        },
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (error) {
    console.error('Public reviews API error:', error);
    return Response.json({ reviews: [], stats: { averageRating: 0, totalCount: 0 } });
  }
}
