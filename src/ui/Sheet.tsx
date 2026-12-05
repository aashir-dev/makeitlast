import { useEffect, useRef, type ReactNode } from 'react'
import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from 'motion/react'

/**
 * A bottom sheet built on the native <dialog>: focus is trapped inside, Escape
 * closes it, and screen readers announce it as a dialog. It springs up from the
 * bottom, and can be dragged down by its top bar to close.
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
      // showModal focuses the first button (Close); start in the first field instead.
      dialog.querySelector<HTMLElement>('input, select, textarea')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open, still, y])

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
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
    >
      {open && (
        <motion.div
          style={{ y }}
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
