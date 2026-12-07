import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'

/**
 * An amount that counts to its new value when it changes (e.g. "left today"
 * after logging spending). Counts in whole minor units, so it never shows
 * a float; jumps straight there when the device asks for less motion.
 * `start` counts up from that amount when it first appears (the balance after
 * adding money); `duration` is in seconds.
 */
export function CountingMoney({ value, format, start, duration = 0.3 }: { value: number; format: (minor: number) => string; start?: number; duration?: number }) {
  const [shown, setShown] = useState(start ?? value)
  const from = useRef(start ?? value)
  const still = useReducedMotion()

  useEffect(() => {
    if (still || from.current === value) {
      from.current = value
      setShown(value)
      return
    }
    const controls = animate(from.current, value, {
      duration,
      ease: 'easeOut',
      onUpdate: (v) => {
        from.current = Math.round(v)
        setShown(Math.round(v))
      },
    })
    return () => controls.stop()
  }, [value, still, duration])

  return <>{format(shown)}</>
}
