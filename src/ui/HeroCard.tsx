import type { ReactNode } from 'react'

/**
 * The green hero card at the top of Bills, Insights and My money: a small pill
 * label, one big number and a line under it. Today's hero has its own layout.
 */
export function HeroCard({ label, amount, children, extra }: { label: string; amount: ReactNode; children?: ReactNode; extra?: ReactNode }) {
  return (
    <section className="hero flex flex-col items-center gap-2 px-5 py-5 text-center">
      <h3 className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-[0.08em] uppercase shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]">{label}</h3>
      <p className="text-[44px] leading-tight font-semibold tracking-[-0.03em] tabular-nums">{amount}</p>
      {children && <p className="text-sm text-white/85">{children}</p>}
      {extra}
    </section>
  )
}
