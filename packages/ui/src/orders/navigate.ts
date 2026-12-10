import type { MouseEvent } from 'react'

/** A plain click runs `onSelect` (client navigation); a click meant for a new tab or window keeps the link's default. */
export function navigate(onSelect: () => void) {
  return (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onSelect()
  }
}
