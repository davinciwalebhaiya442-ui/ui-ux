import { z } from 'zod';

const urlOrText = z.string().trim().optional().or(z.literal(''));

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  slug: z.string().trim().min(1, 'Slug is required').regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must use lowercase letters, numbers and hyphens'),
  description: z.string().trim().min(1, 'Description is required'),
  shortDescription: z.string().trim().optional().nullable(),
  categoryId: z.string().min(1, 'Category is required'),
  type: z.preprocess(
    (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
    z.enum(['FREE', 'PAID'])
  ),
  price: z.coerce.number().int().min(0),
  priceUSD: z.coerce.number().int().min(0).optional().default(0),
  currency: z.string().trim().min(3).max(3).default('INR'),
  software: z.array(z.string()).default([]),
  os: z.string().trim().optional().nullable(),
  version: z.string().trim().optional().nullable(),
  fileSize: z.string().trim().optional().nullable(),
  previewImages: z.array(urlOrText).default([]),
  thumbnailKey: urlOrText,
  demoVideo: urlOrText,
  beforeImage: urlOrText,
  afterImage: urlOrText,
  installationGuide: z.array(z.string()).default([]),
  included: z.array(z.string()).default([]),
  downloadFileKey: urlOrText,
  downloadFileName: urlOrText,
  downloadFileSize: z.coerce.number().int().min(0).optional().nullable(),
  downloadMirrors: z.array(z.string().trim()).default([]),
  featured: z.boolean().default(false),
  featuredOrder: z.coerce.number().int().min(0).default(0),
  published: z.boolean().default(false),
});

export function toFrontendProduct(product) {
  const downloadCount = Number(
    product._count?.downloads ?? product.downloadCount ?? product.downloadsCount ?? 0
  );

  return {
    ...product,
    dbId: product.id,
    downloadCount,
    featuredOrder: Number(product.featuredOrder || 0),
    downloadFileKey: product.downloadFileKey || null,
    downloadFileName: product.downloadFileName || null,
    downloadFileSize: product.downloadFileSize || null,
    downloadMirrors: Array.isArray(product.downloadMirrors)
      ? product.downloadMirrors.map((u) => String(u || '').trim()).filter(Boolean)
      : [],
    thumbnailKey: product.thumbnailKey || null,
    beforeImage: product.beforeImage || null,
    afterImage: product.afterImage || null,
    demoVideo: product.demoVideo || null,
    previewImages: Array.isArray(product.previewImages) ? product.previewImages : (typeof product.previewImages === "string" ? (()=>{try{return JSON.parse(product.previewImages)}catch{return []}})() : []),
    id: product.slug,
    tagline: product.shortDescription || product.description,
    category: product.category?.name || '',
    type: product.type.toLowerCase(),
    priceUSD: product.priceUSD || (product.currency === 'USD' ? product.price : Math.round(product.price / 83)),
    compatibility: product.software || [],
    os: product.os || product.software?.join(' / ') || '',
    installation: product.installationGuide || [],
    reviewCount: Array.isArray(product.reviews) ? product.reviews.length : 0,
    averageRating:
      Array.isArray(product.reviews) && product.reviews.length > 0
        ? Number((product.reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / product.reviews.length).toFixed(1))
        : 0,
  };
}

export function parseBody(body, partial = false) {
  return (partial ? productSchema.partial() : productSchema).parse(body);
}
