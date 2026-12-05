export type StatusTone = 'ok' | 'warn' | 'error' | 'idle'

interface StatusDotProps {
  tone: StatusTone
  label?: string
  pulse?: boolean
  className?: string
}

const DOT_COLORS: Record<StatusTone, string> = {
  ok: 'bg-accent-green',
  warn: 'bg-accent-amber',
  error: 'bg-accent-red',
  idle: 'bg-text-muted/40',
}

export function StatusDot({ tone, label, pulse = false, className = '' }: StatusDotProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span
        className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${DOT_COLORS[tone]} ${
          pulse ? 'animate-pulse' : ''
        }`}
        aria-hidden
      />
      {label && (
        <span className="text-[12px] font-medium text-text-secondary truncate">{label}</span>
      )}
    </span>
  )
}
