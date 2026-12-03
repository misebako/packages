'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import type { StoreLinkComponent } from '../primitives/link.js'

/*
 * The buyer's own area (overview, orders, settings and the rest), shared by Misebako and Noren.
 * One navigation landmark: a grouped sidebar from 62em up, a horizontally scrolling tab strip below.
 * The layout is pure CSS, so it reads the same before hydration and without JavaScript.
 */

export interface AccountNavItem {
  href: string
  label: string
  icon?: ReactNode
  /** `page` on the destination itself, `location` on a page below it. */
  current?: 'page' | 'location'
  /** Short count or marker after the label, such as orders awaiting payment. */
  badge?: ReactNode
}

export interface AccountNavGroup {
  key: string
  /** Section heading in the sidebar. Leave out for the leading group. */
  label?: string
  items: readonly AccountNavItem[]
}

export interface AccountShellProps {
  LinkComponent?: StoreLinkComponent
  /** Accessible name of the navigation, such as "Account". */
  navLabel: string
  /** Who is signed in; shown above the sidebar on wide screens only. */
  identity?: ReactNode
  groups: readonly AccountNavGroup[]
  children: ReactNode
}

/** Which item a path belongs to: the longest matching `href` wins, so `/a/b` beats `/a` on `/a/b/c`. */
export function accountNavCurrent(pathname: string, items: readonly { href: string; match?: readonly string[] }[]): { href: string; current: 'page' | 'location' } | null {
  let best: { href: string; current: 'page' | 'location'; length: number } | null = null
  for (const item of items) {
    for (const prefix of [item.href, ...(item.match ?? [])]) {
      const exact = pathname === prefix
      if (!exact && !pathname.startsWith(`${prefix}/`)) continue
      if (!best || prefix.length > best.length) best = { href: item.href, current: exact && prefix === item.href ? 'page' : 'location', length: prefix.length }
    }
  }
  return best && { href: best.href, current: best.current }
}

export function AccountShell({ LinkComponent, navLabel, identity, groups, children }: AccountShellProps) {
  const Link = (LinkComponent ?? 'a') as 'a'
  const nav = useRef<HTMLElement>(null)
  const visible = groups.filter(group => group.items.length > 0)
  const currentHref = visible.flatMap(group => group.items).find(item => item.current)?.href

  // On the phone strip, bring the current tab into view; the sidebar never scrolls sideways.
  useEffect(() => {
    const list = nav.current?.querySelector<HTMLElement>('.account-nav-groups')
    const active = nav.current?.querySelector<HTMLElement>('.account-nav-link[aria-current]')
    if (!list || !active || list.scrollWidth <= list.clientWidth) return
    list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2
  }, [currentHref])

  return (
    <div className="account-shell">
      <aside className="account-shell-aside">
        {identity && <div className="account-shell-identity">{identity}</div>}
        <nav ref={nav} aria-label={navLabel}>
          <div className="account-nav-groups">
            {visible.map(group => (
              <div key={group.key} className="account-nav-group" role={group.label ? 'group' : undefined} aria-label={group.label}>
                {group.label && <div className="account-nav-heading" aria-hidden="true">{group.label}</div>}
                {group.items.map(item => (
                  <Link key={item.href} href={item.href} className="account-nav-link" aria-current={item.current}>
                    {item.icon && <span className="account-nav-icon" aria-hidden="true">{item.icon}</span>}
                    <span className="account-nav-label">{item.label}</span>
                    {item.badge !== undefined && item.badge !== null && item.badge !== false && <span className="account-nav-badge">{item.badge}</span>}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </nav>
      </aside>
      <div className="account-shell-content">{children}</div>
    </div>
  )
}
