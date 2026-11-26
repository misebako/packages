import { z } from 'zod'
import { richTextSchema } from '../core/rich-text.js'
import { resellerPublicInfoSchema, resellerQuoteFieldSchema } from './common.js'

export const resellerCatalogCategorySchema = z.object({
  slug: z.string(),
  name: z.string(),
})
export type ResellerCatalogCategory = z.infer<typeof resellerCatalogCategorySchema>

export const resellerProductImageSchema = z.object({
  id: z.string(),
  width: z.int().positive(),
  height: z.int().positive(),
  url: z.string(),
  thumbnail: z.string(),
})
export type ResellerProductImage = z.infer<typeof resellerProductImageSchema>

export const resellerCatalogItemSchema = z.object({
  skuId: z.string(),
  productId: z.string().nullable(),
  productName: z.string().nullable().default(null),
  skuTitle: z.string().nullable().default(null),
  optionKey: z.string().nullable().default(null),
  variantRank: z.int().default(0),
  featured: z.boolean().default(false),
  featuredRank: z.int().nullable().default(null),
  categorySlug: z.string().nullable(),
  categoryName: z.string().nullable(),
  title: z.string(),
  description: z.string(),
  details: richTextSchema.nullable().optional(),
  mediaUrls: z.array(z.string()),
  images: z.array(resellerProductImageSchema).default([]),
  purchaseMode: z.enum(['REDEEM_CODE', 'PLUGIN']).default('REDEEM_CODE'),
  pricingMode: z.enum(['FIXED', 'INPUT']).default('FIXED'),
  retailUnitMinor: z.string().regex(/^\d+$/).nullable(),
  compareAtUnitMinor: z.string().regex(/^\d+$/).nullable().default(null),
  priceUntil: z.iso.datetime().nullable().default(null),
  merchantFixedPrice: z.boolean().default(false),
  priceUnavailable: z.boolean().default(false),
  fulfillmentMode: z.enum(['REDEEM_CODE', 'DIRECT', 'MANUAL']),
  inStock: z.boolean(),
  availableCount: z.int().nullable(),
  allowBackorder: z.boolean(),
  quoteForm: z.array(resellerQuoteFieldSchema).nullable(),
})
export type ResellerCatalogItem = z.infer<typeof resellerCatalogItemSchema>

export const resellerCatalogResponseSchema = z.object({
  store: resellerPublicInfoSchema,
  categories: z.array(resellerCatalogCategorySchema),
  items: z.array(resellerCatalogItemSchema),
})
export type ResellerCatalogResponse = z.infer<typeof resellerCatalogResponseSchema>
