import type { ReactNode } from 'react'

/** A screen's main actions, fixed at the bottom in thumb reach. */
export function BottomBar({ label = 'Actions', children }: { label?: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-page from-60% to-transparent px-4 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-md items-center gap-2">{children}</div>
    </nav>
  )
}
