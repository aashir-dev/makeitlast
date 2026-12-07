import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from 'motion/react'

/**
 * A bottom sheet built on the native <dialog>: focus is trapped inside, Escape
 * closes it, and screen readers announce it as a dialog. It springs up from the
 * bottom, and can be dragged down by its top bar to close.
 *
 * On phones: it opens at the top of the form without popping up the keyboard,
 * the page behind it doesn't scroll, and it sits above the on-screen keyboard
 * with the field being typed in kept in view.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const keyboard = useKeyboardInset(open)
  const y = useMotionValue(0)
  const drag = useDragControls()
  const still = useReducedMotion()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      if (still) y.set(0)
      else {
        y.set(window.innerHeight)
        animate(y, 0, { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 })
      }
      panel.current?.scrollTo(0, 0)
      // On a computer, start in the first field. On a phone, wait for a tap: focusing
      // here would open the keyboard and scroll the half-open sheet to the wrong place.
      const field = dialog.querySelector<HTMLElement>('input, select, textarea')
      if (field && window.matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true })
      else dialog.focus({ preventScroll: true })
    }
    if (!open && dialog.open) dialog.close()
  }, [open, still, y])

  // Keep the page behind the sheet still, so it can't scroll away under the keyboard.
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    const before = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = before
    }
  }, [open])

  // When the keyboard opens, bring the field being typed in back into view inside the sheet.
  const onFocus = (e: FocusEvent) => {
    const field = e.target as HTMLElement
    if (!field.matches('input, select, textarea')) return
    window.setTimeout(() => field.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }), 300)
  }

  const onDragEnd = (_: unknown, info: { offset: { y: number }; velocity: { y: number } }) => {
    if (info.offset.y > 110 || info.velocity.y > 600) {
      void animate(y, window.innerHeight, { duration: 0.2, ease: 'easeIn' }).then(onClose)
    } else {
      animate(y, 0, { type: 'spring', stiffness: 500, damping: 40 })
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="sheet-title"
      tabIndex={-1}
      style={{ marginBottom: keyboard.inset }}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 outline-none backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
    >
      {open && (
        <motion.div
          ref={panel}
          onFocus={onFocus}
          style={{ y, maxHeight: keyboard.height ? keyboard.height * 0.92 : undefined }}
          drag="y"
          dragListener={false}
          dragControls={drag}
          dragConstraints={{ top: 0 }}
          dragElastic={{ top: 0, bottom: 1 }}
          dragMomentum={false}
          onDragEnd={onDragEnd}
          className="max-h-[90dvh] overflow-y-auto rounded-t-[32px] border-t border-line bg-card px-6 pt-2.5 pb-8 text-ink sm:rounded-[32px] sm:border"
        >
          {/* The top bar is the drag handle, so dragging never fights with scrolling the form. */}
          <div onPointerDown={(e) => drag.start(e)} className="-mx-6 mb-5 cursor-grab touch-none px-6 active:cursor-grabbing">
            <div aria-hidden="true" className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-line-strong" />
            <div className="flex items-center justify-between gap-4">
              <h2 id="sheet-title" className="text-xl font-bold">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="-mr-2 rounded-full bg-raised px-4 py-2 text-sm font-semibold text-muted"
              >
                Close
              </button>
            </div>
          </div>
          {children}
        </motion.div>
      )}
    </dialog>
  )
}

/**
 * How much of the screen the on-screen keyboard covers, from the visual viewport
 * (iPhone Safari keeps the page size and overlays the keyboard). Zero on computers.
 */
function useKeyboardInset(active: boolean): { inset: number; height: number | null } {
  const [state, setState] = useState<{ inset: number; height: number | null }>({ inset: 0, height: null })
  useEffect(() => {
    const vv = window.visualViewport
    if (!active || !vv) return
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
      setState(inset > 0 ? { inset, height: vv.height } : { inset: 0, height: null })
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      setState({ inset: 0, height: null })
    }
  }, [active])
  return state
}
