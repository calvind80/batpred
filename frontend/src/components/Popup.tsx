import type { ReactNode } from 'react'
import './Popup.css'

// Returns false when the trigger has scrolled out of view, so the popup is not left floating.
function positionPopup(popup: HTMLElement, trigger: HTMLElement) {
  const viewport = window.visualViewport
  const left = (viewport?.offsetLeft ?? 0) + 8
  const top = (viewport?.offsetTop ?? 0) + 8
  const width = (viewport?.width ?? window.innerWidth) - 16
  const bottom = top + (viewport?.height ?? window.innerHeight) - 16
  const anchor = trigger.getBoundingClientRect()
  if (anchor.bottom < top - 8 || anchor.top > bottom + 8 || anchor.right < left - 8 || anchor.left > left + width + 8) return false
  popup.style.maxWidth = `min(var(--popup-width, 320px), ${width}px)`
  const box = popup.getBoundingClientRect()
  const above = anchor.top - box.height - 8
  const below = anchor.bottom + 8
  const openBelow = above < top || (popup.dataset.placement === 'below' && below + box.height <= bottom)
  popup.style.left = `${Math.max(left, Math.min(anchor.left + (anchor.width - box.width) / 2, left + width - box.width))}px`
  popup.style.top = `${Math.max(top, Math.min(openBelow ? below : above, bottom - box.height))}px`
  return true
}

// The parent is the existing hover/focus target. The browser's top layer escapes scrolling cards.
function bindPopup(popup: HTMLSpanElement | null) {
  if (!popup?.parentElement) return
  const trigger = popup.parentElement
  const update = () => {
    if (!positionPopup(popup, trigger)) close()
  }
  const close = () => {
    popup.hidePopover?.()
    popup.hidden = true
    window.removeEventListener('scroll', update, true)
    window.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('scroll', update)
    document.removeEventListener('keydown', escape)
  }
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close()
  }
  const open = () => {
    if (!popup.hidden) return
    popup.hidden = false
    popup.showPopover?.()
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    window.visualViewport?.addEventListener('scroll', update)
    document.addEventListener('keydown', escape)
  }
  // Only a real mouse or trackpad opens on hover: opening on a touch tap makes iOS hold back the tap's click.
  const hover = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') open()
  }
  const leave = () => {
    if (!trigger.matches(':hover, :focus-within')) close()
  }
  trigger.addEventListener('pointerenter', hover)
  trigger.addEventListener('mouseleave', leave)
  trigger.addEventListener('focusin', open)
  trigger.addEventListener('focusout', leave)
  return () => {
    close()
    trigger.removeEventListener('pointerenter', hover)
    trigger.removeEventListener('mouseleave', leave)
    trigger.removeEventListener('focusin', open)
    trigger.removeEventListener('focusout', leave)
  }
}

export default function Popup({ children, placement = 'below', className = '', id }: {
  children: ReactNode
  id?: string
  placement?: 'above' | 'below'
  className?: string
}) {
  return <span ref={bindPopup} id={id} hidden popover="manual" role="tooltip" className={`popup ${className}`} data-placement={placement}>{children}</span>
}
