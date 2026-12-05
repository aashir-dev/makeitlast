import { useEffect, useRef, type ReactNode } from 'react'

/**
 * A bottom sheet built on the native <dialog>: focus is trapped inside, Escape
 * closes it, and screen readers announce it as a dialog.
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

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // showModal focuses the first button (Close); start in the first field instead.
      dialog.querySelector<HTMLElement>('input, select, textarea')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="sheet-title"
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
    >
      {open && (
        <div className="max-h-[90dvh] overflow-y-auto rounded-t-[32px] border-t border-line bg-card p-6 pb-8 text-ink sm:rounded-[32px] sm:border">
          <div className="mb-5 flex items-center justify-between gap-4">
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
          {children}
        </div>
      )}
    </dialog>
  )
}
