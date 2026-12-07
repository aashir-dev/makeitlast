import { useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { Slider } from 'radix-ui'
import { ArrowRightIcon } from './icons'

/** How far (out of 100) the knob must go before letting go counts as a yes. */
const CONFIRM_AT = 95

/**
 * "Slide to add": drag the green knob all the way to confirm. Let go early and it
 * springs back, so money is never added by a stray tap. Built on the Radix
 * slider (what shadcn/ui's Slider uses), so it also works with a keyboard
 * (End, or arrow keys to the end) and with screen readers.
 */
export function SlideToConfirm({ label, disabled, onConfirm }: { label: string; disabled?: boolean; onConfirm: () => void }) {
  const [value, setValue] = useState(0)
  const dragging = useRef(false)
  const still = useReducedMotion()

  // Turned off part-way (e.g. the amount was cleared): put the knob back at the start.
  const [wasDisabled, setWasDisabled] = useState(disabled)
  if (disabled !== wasDisabled) {
    setWasDisabled(disabled)
    if (disabled && value < CONFIRM_AT) setValue(0)
  }

  const springBack = (from: number) => {
    if (still) return setValue(0)
    animate(from, 0, { type: 'spring', stiffness: 420, damping: 32, onUpdate: (v) => setValue(Math.max(0, v)) })
  }

  return (
    <Slider.Root
      value={[value]}
      max={100}
      step={1}
      disabled={disabled}
      onPointerDown={() => (dragging.current = true)}
      onValueChange={([v]) => setValue(v)}
      onValueCommit={([v]) => {
        if (v >= CONFIRM_AT) {
          setValue(100)
          onConfirm()
        } else if (dragging.current) {
          springBack(v)
        }
        dragging.current = false
      }}
      className="relative flex h-[62px] w-full touch-none items-center rounded-full bg-field px-1.5 shadow-[inset_0_2px_6px_rgb(0_0_0/0.4)] select-none data-disabled:opacity-60"
    >
      <Slider.Track className="relative h-full grow">
        <Slider.Range className="absolute h-full rounded-full bg-linear-to-r from-sun/10 to-sun/40" />
        <span
          aria-hidden="true"
          style={{ opacity: Math.max(0, 1 - value / 55) }}
          className="pointer-events-none absolute inset-0 grid place-items-center pl-10 text-base font-medium text-muted"
        >
          {label}
        </span>
      </Slider.Track>
      <Slider.Thumb
        aria-label={label}
        className="pillow-go grid size-[50px] cursor-grab place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-sun/40 active:cursor-grabbing"
      >
        <ArrowRightIcon className="size-[22px]" />
      </Slider.Thumb>
    </Slider.Root>
  )
}
