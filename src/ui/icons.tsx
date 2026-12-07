/** Simple line icons, drawn in the current text color. */

import type { ReactNode } from 'react'
import type { ExpenseCategory } from '../lib/model'

type IconProps = { className?: string }

function Svg({ className = 'size-5', children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  )
}

export const TodayIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8" strokeOpacity={0.35} />
    <path d="M12 4a8 8 0 1 1-8 8" />
  </Svg>
)
export const BillsIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="5" width="16" height="16" rx="3" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </Svg>
)
export const MoneyIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="6" width="18" height="13" rx="3" />
    <path d="M16 12.5h2M3 10h18" />
  </Svg>
)
export const InsightsIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 20v-8M10 20V6M15 20v-9M20 20V9" />
  </Svg>
)
export const SettingsIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Svg>
)
export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2.5M9 2h6" />
  </Svg>
)
export const BackIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
)
export const ArrowDownIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </Svg>
)
export const ArrowUpIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Svg>
)
export const ArrowRightIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
)
export const CoinsIcon = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="9" cy="7" rx="6" ry="3" />
    <path d="M3 7v4c0 1.7 2.7 3 6 3M3 11v4c0 1.7 2.7 3 6 3" />
    <ellipse cx="15" cy="13" rx="6" ry="3" />
    <path d="M9 13v4c0 1.7 2.7 3 6 3s6-1.3 6-3v-4" />
  </Svg>
)
export const SaveIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </Svg>
)
export const RestartIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4" />
  </Svg>
)
export const PlusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)
export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
)
export const BellIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />
  </Svg>
)
export const CalendarDownIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="5" width="16" height="16" rx="3" />
    <path d="M4 10h16M9 3v4M15 3v4M12 13v5M9.5 15.5L12 18l2.5-2.5" />
  </Svg>
)

const FoodIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 11h16M5 11a7 7 0 0 0 14 0M9 4v3M12 3v4M15 4v3" />
  </Svg>
)
const GroceriesIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8zM9 8V6a3 3 0 0 1 6 0v2" />
  </Svg>
)
const TransportIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="6" y="3" width="12" height="14" rx="3" />
    <path d="M6 11h12M9 20l-1 1.5M15 20l1 1.5" />
  </Svg>
)
const MedicineIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M12 8v8M8 12h8" />
  </Svg>
)
const ReceiptIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6" />
  </Svg>
)
const DotsIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="6" cy="12" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="18" cy="12" r="1" />
  </Svg>
)

export function CategoryIcon({ category, className }: { category: ExpenseCategory; className?: string }) {
  const Icon = {
    food: FoodIcon,
    groceries: GroceriesIcon,
    transport: TransportIcon,
    medicine: MedicineIcon,
    bills: ReceiptIcon,
    other: DotsIcon,
  }[category]
  return <Icon className={className} />
}

const HomeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 11l9-7 9 7M5 10v10h14V10" />
  </Svg>
)
const PhoneIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="7" y="2" width="10" height="20" rx="2.5" />
    <path d="M11 18h2" />
  </Svg>
)
export const ShieldIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
  </Svg>
)
const BoltIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
  </Svg>
)

/** An icon guessed from a bill's name (Dorm → house, Metro → tram, …). */
export function BillIcon({ name, className }: { name: string; className?: string }) {
  const n = name.toLowerCase()
  const Icon = /dorm|rent|hostel|room|flat|apartment|общежит|аренд/.test(n)
    ? HomeIcon
    : /metro|bus|tram|train|transport|travel|taxi|проезд|метро/.test(n)
      ? TransportIcon
      : /mobile|phone|sim|связь|телефон/.test(n)
        ? PhoneIcon
        : /vpn|internet|wifi|wi-fi|интернет/.test(n)
          ? ShieldIcon
          : /medical|insurance|doctor|health|страх/.test(n)
            ? MedicineIcon
            : /electric|water|gas|utilit/.test(n)
              ? BoltIcon
              : ReceiptIcon
  return <Icon className={className} />
}
