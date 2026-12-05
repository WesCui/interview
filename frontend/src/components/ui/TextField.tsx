import { forwardRef } from 'react'

export const TextField = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function TextField({ className = '', ...rest }, ref) {
  return (
    <input
      ref={ref}
      className={`w-full rounded-[10px] bg-apple-fill px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted/80 border border-transparent focus:border-accent-blue focus:bg-bg-secondary focus:outline-none focus:ring-2 focus:ring-accent-blue/20 transition-all duration-150 ${className}`}
      {...rest}
    />
  )
})

export const TextArea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ className = '', ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={`w-full rounded-[12px] bg-apple-fill px-3.5 py-2.5 text-[13px] text-text-primary placeholder:text-text-muted/80 border border-transparent focus:border-accent-blue focus:bg-bg-secondary focus:outline-none focus:ring-2 focus:ring-accent-blue/20 transition-all duration-150 resize-none ${className}`}
      {...rest}
    />
  )
})
