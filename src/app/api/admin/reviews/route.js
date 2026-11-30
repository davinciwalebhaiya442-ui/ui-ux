import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const reviews = await prisma.productReview.findMany({
      orderBy: { createdAt: 'desc' },
      take: 250,
      include: {
        user: { select: { name: true, email: true, userId: true } },
        product: { select: { id: true, name: true, slug: true, type: true } },
      },
    });

    return Response.json({ reviews });
  } catch (error) {
    console.error('Admin reviews GET error:', error);
    return Response.json({ error: 'Unable to load reviews' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) return Response.json({ error: 'Review ID required' }, { status: 400 });

    const updated = await prisma.productReview.update({
      where: { id },
      data: { approved: Boolean(body.approved) },
      include: { product: { select: { slug: true } } },
    });

    try {
      revalidatePath('/');
      if (updated.product?.slug) revalidatePath(`/product/${updated.product.slug}`);
    } catch {}

    return Response.json({ review: updated });
  } catch (error) {
    console.error('Admin reviews PATCH error:', error);
    return Response.json({ error: 'Unable to update review' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id')?.trim();
    if (!id) return Response.json({ error: 'Review ID required' }, { status: 400 });

    const deleted = await prisma.productReview.delete({
      where: { id },
      include: { product: { select: { slug: true } } },
    });

    try {
      revalidatePath('/');
      if (deleted.product?.slug) revalidatePath(`/product/${deleted.product.slug}`);
    } catch {}

    return Response.json({ success: true });
  } catch (error) {
    console.error('Admin reviews DELETE error:', error);
    return Response.json({ error: 'Unable to delete review' }, { status: 500 });
  }
}
