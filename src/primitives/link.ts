import { createElement, type ComponentType, type ReactNode } from 'react'

export interface StoreLinkProps {
  href: string
  children?: ReactNode
  [key: string]: unknown
}

export type StoreLinkComponent = ComponentType<StoreLinkProps>

/** Fallback anchor link component when a framework-specific link is not provided. */
export function DefaultStoreLink({ href, children, ...rest }: StoreLinkProps) {
  const { scroll: _scroll, prefetch: _prefetch, ...anchorProps } = rest
  return createElement('a', { href, ...anchorProps }, children)
}
