import React from 'react'

export function Kbd({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-flex items-center px-1.5 py-0.5 rounded-[5px] bg-apple-fill text-[10px] font-mono font-medium text-text-secondary border border-black/[0.06] dark:border-white/[0.08] ${className}`}
    >
      {children}
    </kbd>
  )
}
