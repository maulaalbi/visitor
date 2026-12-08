import { cx } from '../lib/utils'

export function LogoMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="ocv-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ed1294" />
          <stop offset=".5" stopColor="#6a3fa0" />
          <stop offset="1" stopColor="#2e55a3" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#ocv-g)" />
      <circle cx="32" cy="24" r="9" fill="#fff" />
      <path d="M14 51c2-10 9-15 18-15s16 5 18 15z" fill="#fff" />
    </svg>
  )
}

export default function Logo({ light, className, size = 36 }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} />
      <span className={cx('text-lg leading-none font-extrabold tracking-tight', light ? 'text-white' : 'text-ink')}>
        One Code <span className={light ? 'text-pink' : 'text-brand-gradient'}>Visitor</span>
      </span>
    </span>
  )
}
