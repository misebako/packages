import { z } from 'zod'

export const resellerRevalidateBodySchema = z.strictObject({
  resellerId: z.uuid(),
  revision: z.int(),
  timestamp: z.int(),
})
export type ResellerRevalidateBody = z.infer<typeof resellerRevalidateBodySchema>
