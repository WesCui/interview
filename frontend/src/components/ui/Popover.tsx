import React, { useEffect, useRef } from 'react'

interface PopoverProps {
  open: boolean
  onClose: () => void
  anchorRef?: React.RefObject<HTMLElement | null>
  align?: 'left' | 'right'
  className?: string
  children: React.ReactNode
}

export function Popover({
  open,
  onClose,
  anchorRef,
  align = 'right',
  className = '',
  children,
}: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (ref.current?.contains(target)) return
      if (anchorRef?.current?.contains(target)) return
      onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open, onClose, anchorRef])

  if (!open) return null

  return (
    <div
      ref={ref}
      className={`absolute top-full mt-2 z-50 apple-glass border border-black/10 dark:border-white/10 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.14)] apple-popover-enter ${
        align === 'right' ? 'right-0' : 'left-0'
      } ${className}`}
    >
      {children}
    </div>
  )
}
