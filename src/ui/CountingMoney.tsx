import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'

/**
 * An amount that counts to its new value when it changes (e.g. "left today"
 * after logging spending). Counts in whole minor units, so it never shows
 * a float; jumps straight there when the device asks for less motion.
 */
export function CountingMoney({ value, format }: { value: number; format: (minor: number) => string }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  const still = useReducedMotion()

  useEffect(() => {
    if (still || from.current === value) {
      from.current = value
      setShown(value)
      return
    }
    const controls = animate(from.current, value, {
      duration: 0.3,
      ease: 'easeOut',
      onUpdate: (v) => {
        from.current = Math.round(v)
        setShown(Math.round(v))
      },
    })
    return () => controls.stop()
  }, [value, still])

  return <>{format(shown)}</>
}
