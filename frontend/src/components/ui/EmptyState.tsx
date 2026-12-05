import React from 'react'

interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center px-6 py-12 max-w-md mx-auto ${className}`}
    >
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-apple-fill flex items-center justify-center text-text-secondary mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-[17px] font-semibold text-text-primary tracking-tight">{title}</h3>
      {description && (
        <p className="text-[13px] text-text-secondary leading-relaxed mt-1.5">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
