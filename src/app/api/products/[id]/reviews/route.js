import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { ensureProfile } from '@/lib/account';

export const dynamic = 'force-dynamic';

function formatReview(r) {
  const displayName = r.user?.name?.trim() || (r.user?.email ? r.user.email.split('@')[0] : 'Studio Member');
  return {
    id: r.id,
    productId: r.productId,
    rating: r.rating,
    title: r.title || '',
    comment: r.comment,
    verifiedType: r.verifiedType,
    createdAt: r.createdAt,
    authorName: displayName,
  };
}

export async function GET(request, { params }) {
  try {
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: params.id }, { slug: params.id }],
      },
      select: { id: true, slug: true, type: true },
    });

    if (!product) {
      return Response.json({ error: 'PRODUCT_NOT_FOUND' }, { status: 404 });
    }

    const authUser = await getAuthenticatedUser().catch(() => null);

    const [reviews, access, existingUserReview] = await Promise.all([
      prisma.productReview.findMany({
        where: { productId: product.id, approved: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: { select: { name: true, email: true } },
        },
      }),
      authUser
        ? prisma.productAccess.findUnique({
            where: {
              userId_productId: {
                userId: authUser.id,
                productId: product.id,
              },
            },
            select: { accessType: true },
          })
        : Promise.resolve(null),
      authUser
        ? prisma.productReview.findUnique({
            where: {
              userId_productId: {
                userId: authUser.id,
                productId: product.id,
              },
            },
            include: {
              user: { select: { name: true, email: true } },
            },
          })
        : Promise.resolve(null),
    ]);

    const totalCount = reviews.length;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const averageRating = totalCount > 0 ? Number((sum / totalCount).toFixed(1)) : 0;

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      if (breakdown[r.rating] !== undefined) breakdown[r.rating] += 1;
    }

    return Response.json({
      reviews: reviews.map(formatReview),
      stats: { averageRating, totalCount, breakdown },
      canReview: Boolean(access),
      accessType: access?.accessType || null,
      isAuthenticated: Boolean(authUser),
      userReview: existingUserReview ? formatReview(existingUserReview) : null,
    });
  } catch (error) {
    console.error('Get product reviews error:', error);
    return Response.json({ error: 'Unable to load reviews' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const authUser = await getAuthenticatedUser().catch(() => null);
    if (!authUser) {
      return Response.json({ error: 'Please sign in to leave a review.' }, { status: 401 });
    }

    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: params.id }, { slug: params.id }],
        published: true,
      },
      select: { id: true, slug: true, type: true },
    });

    if (!product) {
      return Response.json({ error: 'Product unavailable.' }, { status: 404 });
    }

    // Option A: Verify user actually purchased or downloaded this product
    const access = await prisma.productAccess.findUnique({
      where: {
        userId_productId: {
          userId: authUser.id,
          productId: product.id,
        },
      },
      select: { accessType: true },
    });

    if (!access) {
      return Response.json(
        {
          error:
            product.type === 'PAID'
              ? 'Only verified buyers who purchased this asset can post a review.'
              : 'Please download this asset first to leave a verified review.',
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const rating = Math.round(Number(body.rating));
    const title = String(body.title || '').trim().slice(0, 80);
    const comment = String(body.comment || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return Response.json({ error: 'Please select a star rating between 1 and 5.' }, { status: 400 });
    }

    if (comment.length < 5 || comment.length > 1000) {
      return Response.json(
        { error: 'Review comment must be between 5 and 1000 characters.' },
        { status: 400 }
      );
    }

    await ensureProfile(authUser);

    const verifiedType = access.accessType === 'PURCHASE' ? 'VERIFIED_BUYER' : 'VERIFIED_USER';

    const saved = await prisma.productReview.upsert({
      where: {
        userId_productId: {
          userId: authUser.id,
          productId: product.id,
        },
      },
      update: {
        rating,
        title: title || null,
        comment,
        verifiedType,
        approved: true,
      },
      create: {
        userId: authUser.id,
        productId: product.id,
        rating,
        title: title || null,
        comment,
        verifiedType,
        approved: true,
      },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    try {
      revalidatePath('/');
      if (product.slug) revalidatePath(`/product/${product.slug}`);
    } catch {}

    return Response.json({ review: formatReview(saved) }, { status: 201 });
  } catch (error) {
    console.error('Submit review error:', error);
    return Response.json({ error: 'Unable to submit review.' }, { status: 500 });
  }
}
