import { z } from 'zod'

function socialUrl(destination: RegExp): RegExp {
  return new RegExp(String.raw`^https://${destination.source}/?(?:\?[^\s#]*)?$`, destination.flags)
}

export const socialPlatforms = {
  telegram: { label: 'Telegram', example: 'https://t.me/community', url: socialUrl(/t\.me\/(?:[A-Za-z0-9_]+|\+[A-Za-z0-9_-]+|joinchat\/[A-Za-z0-9_-]+)/) },
  discord: { label: 'Discord', example: 'https://discord.gg/community', url: socialUrl(/(?:discord\.gg\/|discord\.com\/invite\/)[A-Za-z0-9-]+/) },
  x: { label: 'X', example: 'https://x.com/store', url: socialUrl(/(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}/) },
  github: { label: 'GitHub', example: 'https://github.com/store', url: socialUrl(/github\.com\/[A-Za-z0-9-]+(?:\/[A-Za-z0-9_.-]+)?/) },
  youtube: { label: 'YouTube', example: 'https://www.youtube.com/@store', url: socialUrl(/(?:www\.)?youtube\.com\/(?:@[\p{L}\p{N}._-]+|channel\/[A-Za-z0-9_-]+)/u) },
} as const

export type SocialPlatform = keyof typeof socialPlatforms
export const socialPlatformIds = Object.keys(socialPlatforms) as SocialPlatform[]
const fields = Object.fromEntries(socialPlatformIds.map(id => [id, z.string().trim().max(512).regex(socialPlatforms[id].url).optional()])) as
  Record<SocialPlatform, z.ZodOptional<z.ZodString>>

export const socialLinksSchema = z.strictObject(fields)
export type SocialLinks = z.infer<typeof socialLinksSchema>

export function parseSocialLinks(raw: unknown): SocialLinks {
  const parsed = socialLinksSchema.safeParse(raw ?? {})
  return parsed.success ? parsed.data : {}
}

export function mailtoHref(email: string): string {
  return `mailto:${encodeURIComponent(email).replace('%40', '@')}`
}

export interface ActiveSocialLink {
  id: SocialPlatform
  label: string
  href: string
}

/** Return configured social links in canonical platform order. */
export function activeSocialLinks(socialLinks?: SocialLinks | null): ActiveSocialLink[] {
  if (!socialLinks) return []
  return socialPlatformIds.flatMap(id => {
    const href = socialLinks[id]
    return href ? [{ id, label: socialPlatforms[id].label, href }] : []
  })
}
