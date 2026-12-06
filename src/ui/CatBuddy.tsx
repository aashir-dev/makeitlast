import { motion } from 'motion/react'
import type { Mood } from '../lib/mood'

/** How far the cat sinks into its shadow hole for each mood. */
const SINK: Record<Mood, number> = { comfy: 0, careful: 22, worried: 46 }

const LABEL: Record<Mood, string> = {
  comfy: 'The cat buddy leans out of its shadow hole, relaxed.',
  careful: 'The cat buddy peeks out of its shadow hole, watching carefully.',
  worried: 'The cat buddy has sunk low into its shadow hole and looks worried.',
}

const INK = '#1b1530'
const SUN = '#ffe66d'
const BLUSH = '#ff9ec4'

/**
 * The money buddy: a black cat in a shadow hole. Comfy, it leans out with
 * paws on the rim; careful, it peeks; worried, it sinks low with big eyes.
 * `bump` changes whenever money is spent, which makes it hop a little.
 */
export function CatBuddy({ mood, bump = 0, className = '' }: { mood: Mood; bump?: number; className?: string }) {
  const spring = { type: 'spring', stiffness: 260, damping: 18 } as const
  return (
    <svg viewBox="0 30 350 170" role="img" aria-label={LABEL[mood]} className={className}>
      <defs>
        {/* Everything below the middle of the hole is hidden, so the cat sinks into it. */}
        <clipPath id="cat-hole">
          <rect x="0" y="0" width="350" height="172" />
        </clipPath>
      </defs>
      <ellipse cx="175" cy="172" rx="130" ry="26" fill={INK} />
      <g clipPath="url(#cat-hole)">
        <motion.g initial={false} animate={{ y: SINK[mood] }} transition={spring}>
          <motion.g key={bump} initial={{ y: bump ? -10 : 0 }} animate={{ y: 0 }} transition={spring}>
            <Cat mood={mood} />
          </motion.g>
        </motion.g>
      </g>
      {/* Paws on the rim: both when comfy, gripping close together when worried. */}
      {mood === 'comfy' && <path d="M100 172 C100 156 132 156 132 172 Z M218 172 C218 156 250 156 250 172 Z" fill={INK} />}
      {mood === 'worried' && <path d="M128 172 C128 158 154 158 154 172 Z M196 172 C196 158 222 158 222 172 Z" fill={INK} />}
    </svg>
  )
}

function Cat({ mood }: { mood: Mood }) {
  // Worried ears fold out to the sides.
  const ears =
    mood === 'worried'
      ? 'M124 100 L96 64 L152 80 Z M226 100 L254 64 L198 80 Z'
      : 'M128 92 L122 40 L160 74 Z M222 92 L228 40 L190 74 Z'
  const inner = mood === 'worried' ? 'M128 92 L108 72 L144 82 Z M222 92 L242 72 L206 82 Z' : 'M132 82 L128 56 L150 76 Z M218 82 L222 56 L200 76 Z'
  return (
    <>
      <path d="M110 200 L110 172 C110 110 125 70 175 70 C225 70 240 110 240 172 L240 200 Z" fill={INK} />
      <path d={ears} fill={INK} />
      <path d={inner} fill={BLUSH} />
      {mood === 'comfy' && (
        <>
          {/* Content, half-closed eyes and rosy cheeks. */}
          <g className="cat-blink">
            <ellipse cx="152" cy="114" rx="15" ry="9" fill={SUN} />
            <ellipse cx="198" cy="114" rx="15" ry="9" fill={SUN} />
          </g>
          <path d="M139 114 Q152 106 165 114 M185 114 Q198 106 211 114" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
          <ellipse cx="134" cy="132" rx="8" ry="4" fill={BLUSH} opacity="0.55" />
          <ellipse cx="216" cy="132" rx="8" ry="4" fill={BLUSH} opacity="0.55" />
          <path d="M166 136 Q175 144 184 136" stroke={BLUSH} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'careful' && (
        <>
          {/* Wide awake, glancing to the side. */}
          <g className="cat-blink">
            <circle cx="152" cy="112" r="13" fill={SUN} />
            <circle cx="198" cy="112" r="13" fill={SUN} />
            <ellipse cx="158" cy="112" rx="4" ry="8" fill={INK} />
            <ellipse cx="204" cy="112" rx="4" ry="8" fill={INK} />
          </g>
          <path d="M167 138 L183 138" stroke={BLUSH} strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
      {mood === 'worried' && (
        <>
          {/* Big eyes, tilted brows, a small wobbly mouth and a sweat drop. */}
          <circle cx="150" cy="114" r="17" fill={SUN} />
          <circle cx="200" cy="114" r="17" fill={SUN} />
          <circle cx="150" cy="118" r="5" fill={INK} />
          <circle cx="200" cy="118" r="5" fill={INK} />
          <path d="M134 92 L160 98 M216 92 L190 98" stroke={SUN} strokeWidth="4" strokeLinecap="round" opacity="0.8" />
          <path d="M164 142 Q169 137 175 142 Q181 147 186 142" stroke={BLUSH} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M232 84 C238 96 242 102 236 108 C230 112 224 106 226 100 C228 94 230 90 232 84 Z" fill="#9cc8ff" />
        </>
      )}
    </>
  )
}
