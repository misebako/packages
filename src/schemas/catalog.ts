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
  productName: z.string().nullable(),
  skuTitle: z.string().nullable(),
  optionKey: z.string().nullable(),
  variantRank: z.int(),
  featured: z.boolean(),
  featuredRank: z.int().nullable(),
  categorySlug: z.string().nullable(),
  categoryName: z.string().nullable(),
  title: z.string(),
  description: z.string(),
  details: richTextSchema.nullable().optional(),
  images: z.array(resellerProductImageSchema),
  purchaseMode: z.enum(['REDEEM_CODE', 'PLUGIN']),
  pricingMode: z.enum(['FIXED', 'INPUT']),
  retailUnitMinor: z.string().regex(/^\d+$/).nullable(),
  compareAtUnitMinor: z.string().regex(/^\d+$/).nullable(),
  priceUntil: z.iso.datetime().nullable(),
  merchantFixedPrice: z.boolean(),
  priceUnavailable: z.boolean(),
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
