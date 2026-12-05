interface ProgressRingProps {
  value: number // 0 - 100
  size?: number
  strokeWidth?: number
  label?: string
  sublabel?: string
  className?: string
}

export function ProgressRing({
  value,
  size = 76,
  strokeWidth = 6,
  label,
  sublabel,
  className = '',
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, value))
  const r = (size - strokeWidth) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (clamped / 100) * circ

  return (
    <div
      className={`relative inline-flex items-center justify-center flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-apple-fill"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="text-accent-blue transition-[stroke-dashoffset] duration-500 ease-apple"
        />
      </svg>
      {(label || sublabel) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
          {label && <span className="text-[16px] font-bold text-text-primary">{label}</span>}
          {sublabel && <span className="text-[10px] text-text-secondary mt-0.5">{sublabel}</span>}
        </div>
      )}
    </div>
  )
}
