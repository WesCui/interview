import { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'

export type ButtonVariant = 'filled' | 'tinted' | 'plain' | 'destructive'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  pill?: boolean
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  filled:
    'bg-accent-blue text-white hover:brightness-110 active:scale-[0.98] shadow-sm shadow-accent-blue/15',
  tinted:
    'bg-accent-blue/12 text-accent-blue hover:bg-accent-blue/20 active:scale-[0.98]',
  plain:
    'bg-transparent text-text-secondary hover:bg-bg-tertiary/70 hover:text-text-primary active:scale-[0.98]',
  destructive:
    'bg-accent-red/12 text-accent-red hover:bg-accent-red/20 active:scale-[0.98]',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-[13px] gap-1.5',
  lg: 'h-11 px-5 text-[15px] gap-2',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'filled',
    size = 'md',
    loading = false,
    pill = false,
    disabled,
    className = '',
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap transition-all duration-150 ease-apple focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/40 disabled:opacity-45 disabled:pointer-events-none select-none ${
        pill ? 'rounded-full' : 'rounded-[10px]'
      } ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" aria-hidden />}
      {children}
    </button>
  )
})
