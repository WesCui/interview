import React from 'react'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: React.ReactNode
  badge?: string | number
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  ariaLabel?: string
  size?: 'sm' | 'md'
  className?: string
  role?: 'tablist' | 'radiogroup'
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
  className = '',
  role = 'tablist',
}: SegmentedControlProps<T>) {
  const itemRole = role === 'tablist' ? 'tab' : 'radio'

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      className={`inline-flex items-center rounded-[10px] bg-apple-fill p-0.5 select-none ${className}`}
    >
      {options.map((opt) => {
        const selected = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role={itemRole}
            aria-selected={role === 'tablist' ? selected : undefined}
            aria-checked={role === 'radiogroup' ? selected : undefined}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] font-medium transition-all duration-150 ease-apple whitespace-nowrap ${
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-[13px]'
            } ${
              selected
                ? 'bg-bg-secondary text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.badge !== undefined && (
              <span className="ml-0.5 text-[10px] px-1.5 py-0.2 rounded-full bg-apple-fill text-text-secondary">
                {opt.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
