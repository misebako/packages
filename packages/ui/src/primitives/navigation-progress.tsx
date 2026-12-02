'use client'

import { useEffect, useState } from 'react'

const startEvent = 'misebako:navigation-start'

export function startNavigationProgress(href: string) {
  const url = new URL(href, window.location.href)
  if (url.origin !== window.location.origin) return
  const query = url.searchParams.toString()
  window.dispatchEvent(new CustomEvent(startEvent, { detail: query ? `${url.pathname}?${query}` : url.pathname }))
}

export interface NavigationProgressProps {
  label: string
  routeKey: string
}

export function NavigationProgress({ label, routeKey }: NavigationProgressProps) {
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const listeners = new AbortController()
    const { signal } = listeners
    let revealTimer: number | undefined
    let safetyTimer: number | undefined
    function finish() {
      window.clearTimeout(revealTimer)
      window.clearTimeout(safetyTimer)
      revealTimer = undefined
      // The Next.js router calls history.pushState from useInsertionEffect, and the Navigation API dispatches
      // `navigate` synchronously inside it. Defer the update until React has finished committing.
      queueMicrotask(() => { if (!signal.aborted) setPending(false) })
    }
    function begin() {
      revealTimer ??= window.setTimeout(() => setPending(true), 120)
      window.clearTimeout(safetyTimer)
      safetyTimer = window.setTimeout(finish, 30_000)
    }

    finish()
    window.addEventListener(startEvent, event => {
      if ((event as CustomEvent<string>).detail === routeKey) finish()
      else begin()
    }, { signal })
    window.navigation?.addEventListener('navigate', event => {
      // Client routers write history when a navigation commits, even when it lands on the URL it started from.
      if (event.destination.sameDocument) {
        if (event.navigationType !== 'traverse') finish()
        return
      }
      if (event.downloadRequest !== null || event.defaultPrevented) return
      const url = new URL(event.destination.url)
      if (url.origin !== window.location.origin || url.protocol !== window.location.protocol) return
      begin()
      event.signal.addEventListener('abort', finish, { once: true, signal })
    }, { signal })
    window.navigation?.addEventListener('navigateerror', finish, { signal })
    window.addEventListener('pageshow', finish, { signal })
    return () => {
      listeners.abort()
      window.clearTimeout(revealTimer)
      window.clearTimeout(safetyTimer)
    }
  }, [routeKey])

  return <div className="navigation-progress" role="progressbar" aria-label={label}
    aria-hidden={!pending} data-pending={pending || undefined} />
}
