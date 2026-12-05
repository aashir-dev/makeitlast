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
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-slate-950/50 sm:m-auto sm:max-w-md"
    >
      {open && (
        <div className="max-h-[90dvh] overflow-y-auto rounded-t-3xl bg-white p-6 pb-8 text-slate-900 sm:rounded-3xl dark:bg-slate-900 dark:text-slate-100">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id="sheet-title" className="text-xl font-semibold">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="-mr-2 rounded-full px-3 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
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
