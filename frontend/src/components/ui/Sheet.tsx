import React, { useEffect } from 'react'
import { X } from 'lucide-react'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  subtitle?: React.ReactNode
  side?: 'right' | 'center'
  widthClass?: string
  children: React.ReactNode
  footer?: React.ReactNode
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  side = 'center',
  widthClass,
  children,
  footer,
}: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      {side === 'right' ? (
        <div
          role="dialog"
          aria-modal="true"
          className={`fixed right-0 top-0 bottom-0 z-50 flex flex-col bg-bg-primary border-l border-black/10 dark:border-white/10 shadow-2xl apple-sheet-enter ${
            widthClass ?? 'w-full sm:w-[580px] lg:w-[660px]'
          }`}
        >
          {(title || subtitle) && (
            <div className="flex items-start justify-between gap-3 px-5 py-4 bg-bg-secondary/80 backdrop-blur-md apple-separator-b flex-shrink-0">
              <div className="min-w-0">
                {title && (
                  <h2 className="text-[17px] font-semibold text-text-primary tracking-tight">
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-[12px] text-text-secondary mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="w-7 h-7 rounded-full bg-apple-fill hover:bg-apple-fill-hover flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto min-h-0">{children}</div>
          {footer && (
            <div className="px-5 py-3 bg-bg-secondary/80 apple-separator-t flex-shrink-0">
              {footer}
            </div>
          )}
        </div>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          className={`relative z-50 flex flex-col max-h-[88vh] bg-bg-primary border border-black/10 dark:border-white/10 rounded-[20px] shadow-2xl overflow-hidden apple-sheet-enter mx-4 ${
            widthClass ?? 'w-full max-w-[540px]'
          }`}
        >
          {(title || subtitle) && (
            <div className="flex items-start justify-between gap-3 px-6 py-4 bg-bg-secondary/70 apple-separator-b flex-shrink-0">
              <div className="min-w-0">
                {title && (
                  <h2 className="text-[17px] font-semibold text-text-primary tracking-tight">
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-[12px] text-text-secondary mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="w-7 h-7 rounded-full bg-apple-fill hover:bg-apple-fill-hover flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto min-h-0">{children}</div>
          {footer && (
            <div className="px-6 py-3.5 bg-bg-secondary/70 apple-separator-t flex-shrink-0">
              {footer}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
