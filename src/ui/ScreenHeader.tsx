import type { ReactNode } from 'react'
import { BackIcon } from './icons'

/** A screen's title row: optional round Back button, big title, optional action on the right. */
export function ScreenHeader({ title, onBack, action, children }: { title: string; onBack?: () => void; action?: ReactNode; children?: ReactNode }) {
  return (
    <header>
      <div className="flex min-h-11 items-center gap-3">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back" className="grid size-11 shrink-0 place-items-center rounded-full bg-raised text-ink active:scale-95">
            <BackIcon />
          </button>
        )}
        <h2 className="min-w-0 flex-1 text-[28px] leading-tight font-extrabold tracking-tight">{title}</h2>
        {action}
      </div>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </header>
  )
}
