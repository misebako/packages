import { z } from 'zod'
import { richTextSchema } from '../core/rich-text.js'

export const resellerHelpCategorySchema = z.object({
  slug: z.string(),
  name: z.string(),
  articleCount: z.int().min(0).default(0),
})
export type ResellerHelpCategory = z.infer<typeof resellerHelpCategorySchema>

export const resellerHelpArticleCategoryRefSchema = z.object({
  slug: z.string(),
  name: z.string(),
})
export type ResellerHelpArticleCategoryRef = z.infer<typeof resellerHelpArticleCategoryRefSchema>

export const resellerHelpArticleSummarySchema = z.object({
  slug: z.string(),
  category: resellerHelpArticleCategoryRefSchema.nullable(),
  featuredRank: z.int().nullable(),
  updatedAt: z.iso.datetime(),
  locale: z.string(),
  title: z.string(),
  summary: z.string(),
})
export type ResellerHelpArticleSummary = z.infer<typeof resellerHelpArticleSummarySchema>

export const resellerHelpArticleDetailSchema = resellerHelpArticleSummarySchema.extend({
  body: richTextSchema,
})
export type ResellerHelpArticleDetail = z.infer<typeof resellerHelpArticleDetailSchema>

export const resellerHelpListResponseSchema = z.object({
  categories: z.array(resellerHelpCategorySchema),
  articles: z.array(resellerHelpArticleSummarySchema),
})
export type ResellerHelpListResponse = z.infer<typeof resellerHelpListResponseSchema>

export const resellerHelpDetailResponseSchema = z.object({
  article: resellerHelpArticleDetailSchema,
  related: z.array(resellerHelpArticleSummarySchema),
})
export type ResellerHelpDetailResponse = z.infer<typeof resellerHelpDetailResponseSchema>
