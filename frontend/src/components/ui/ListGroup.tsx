import React from 'react'
import { ChevronRight } from 'lucide-react'

interface ListGroupProps {
  title?: string
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export function ListGroup({ title, footer, children, className = '' }: ListGroupProps) {
  return (
    <section className={className}>
      {title && (
        <h3 className="px-3 pb-1.5 text-[12px] font-medium text-text-secondary tracking-tight">
          {title}
        </h3>
      )}
      <div className="apple-card overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.08]">
        {children}
      </div>
      {footer && (
        <p className="px-3 pt-1.5 text-[11px] leading-relaxed text-text-muted">
          {footer}
        </p>
      )}
    </section>
  )
}

interface ListRowProps {
  title: React.ReactNode
  subtitle?: React.ReactNode
  leading?: React.ReactNode
  trailing?: React.ReactNode
  onClick?: () => void
  chevron?: boolean
  disabled?: boolean
  className?: string
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onClick,
  chevron = false,
  disabled = false,
  className = '',
}: ListRowProps) {
  const interactive = Boolean(onClick) && !disabled
  const Tag = interactive ? 'button' : 'div'

  return (
    <Tag
      {...(interactive ? { type: 'button' as const, onClick } : {})}
      className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 ${
        interactive ? 'hover:bg-apple-fill/50 active:bg-apple-fill cursor-pointer' : ''
      } ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {leading && <div className="flex-shrink-0">{leading}</div>}
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-medium text-text-primary leading-snug truncate">
            {title}
          </div>
          {subtitle && (
            <div className="text-[12px] text-text-secondary leading-snug mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {trailing}
        {chevron && <ChevronRight className="w-4 h-4 text-text-muted/70" aria-hidden />}
      </div>
    </Tag>
  )
}
