import { cx } from '../lib/utils'

// Lambang JIEP (gedung oranye) di atas chip putih agar terbaca di latar apa pun
export function LogoMark({ size = 36 }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-lg bg-white" style={{ width: size, height: size }}>
      <img src="/logo-mark.png" alt="" width={size * 0.8} height={size * 0.8} style={{ width: size * 0.8, height: size * 0.8 }} />
    </span>
  )
}

// Logo JIEP Ecogreen Industrial Estate + nama aplikasi. `light` = dipakai di latar gelap (logo diberi chip putih).
export default function Logo({ light, className, size = 36 }) {
  const h = Math.round(size * 1.35)
  return (
    <span className={cx('inline-flex items-center gap-3', className)}>
      <span className={cx('inline-flex items-center', light && 'rounded-lg bg-white px-2 py-1.5')}>
        <img src="/logo-jiep.png" alt="JIEP Ecogreen Industrial Estate" style={{ height: h, width: 'auto' }} />
      </span>
      <span className={cx('h-7 w-px', light ? 'bg-white/30' : 'bg-line-2')} aria-hidden />
      <span className={cx('text-lg leading-none font-extrabold tracking-tight', light ? 'text-white' : 'text-ink')}>
        Visitor
      </span>
    </span>
  )
}
