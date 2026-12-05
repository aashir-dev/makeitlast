import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { currencySymbol } from '../lib/money'

const inputClass =
  'mt-1 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-300 dark:focus:ring-slate-300/20'

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div>
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      {children(id, hint || error ? hintId : undefined)}
      {(error || hint) && (
        <p id={hintId} className={`mt-1 text-sm ${error ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export function TextField(props: { label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; autoFocus?: boolean }) {
  return (
    <Field label={props.label} error={props.error}>
      {(id, describedBy) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={!!props.error}
          className={inputClass}
          value={props.value}
          placeholder={props.placeholder}
          autoFocus={props.autoFocus}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </Field>
  )
}

/** Amount typed as text ("1 800", "970,45"); parse with parseMoney. */
export function MoneyField(props: { label: string; value: string; onChange: (v: string) => void; currency: string; error?: string; hint?: string; autoFocus?: boolean }) {
  return (
    <Field label={props.label} hint={props.hint} error={props.error}>
      {(id, describedBy) => (
        <div className="relative">
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={!!props.error}
            inputMode="decimal"
            autoComplete="off"
            className={`${inputClass} pr-12 tabular-nums`}
            value={props.value}
            autoFocus={props.autoFocus}
            onChange={(e) => props.onChange(e.target.value)}
          />
          <span className="pointer-events-none absolute top-1/2 right-4 mt-0.5 -translate-y-1/2 text-slate-500">
            {currencySymbol(props.currency)}
          </span>
        </div>
      )}
    </Field>
  )
}

export function DateField(props: { label: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <Field label={props.label} error={props.error}>
      {(id, describedBy) => (
        <input
          id={id}
          type="date"
          aria-describedby={describedBy}
          aria-invalid={!!props.error}
          className={inputClass}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </Field>
  )
}

/** A large, easy-to-tap checkbox row. */
export function CheckField(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-100 px-4 py-3 dark:bg-slate-900">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-slate-900 dark:accent-white"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <span>{props.label}</span>
    </label>
  )
}

export function SelectField<T extends string>(props: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <Field label={props.label}>
      {(id) => (
        <select id={id} className={inputClass} value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
          {props.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}

export function NumberField(props: { label: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <Field label={props.label} error={props.error}>
      {(id, describedBy) => (
        <input
          id={id}
          inputMode="numeric"
          aria-describedby={describedBy}
          aria-invalid={!!props.error}
          className={inputClass}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </Field>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'quiet' }

export function Button({ variant = 'primary', className = '', ...rest }: ButtonProps) {
  const styles = {
    primary: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
    secondary: 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100',
    quiet: 'text-slate-600 dark:text-slate-400',
  }[variant]
  return (
    <button
      type="button"
      className={`rounded-2xl px-5 py-3 font-semibold transition active:scale-[0.98] disabled:opacity-50 ${styles} ${className}`}
      {...rest}
    />
  )
}
