import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Clock, Info, X, XCircle } from 'lucide-react'
import { cx, initials, FLAG, STATUS, visitStatus } from '../lib/utils'
import { useStore } from '../lib/store'
import { roomById, visitorRoomNow } from '../lib/rooms'

/* ---------- Tombol ---------- */
const BTN = {
  primary:
    'bg-blue text-white shadow-[0_14px_30px_rgba(0,135,63,0.2)] hover:-translate-y-0.5 hover:shadow-glow',
  dark: 'bg-[#123524] text-white hover:bg-[#1d4a33]',
  outline: 'border border-line-2 bg-white text-ink-2 hover:border-blue hover:text-blue hover:bg-[#f1f8f3]',
  ghost: 'text-ink-2 hover:bg-tint hover:text-blue',
  danger: 'bg-white border border-[#f3c4c4] text-bad hover:bg-[#fff5f5]',
  success: 'bg-ok text-white hover:brightness-110',
}
const SIZE = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
}

export function Button({ variant = 'primary', size = 'md', icon: Icon, className, children, ...rest }) {
  return (
    <button
      className={cx(
        'inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition duration-200 ease-out disabled:pointer-events-none disabled:opacity-45',
        BTN[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      {children}
    </button>
  )
}

/* ---------- Kartu ---------- */
export function Card({ className, children, hover, ...rest }) {
  return (
    <div
      className={cx(
        'rounded-xl border border-line bg-white shadow-card',
        hover && 'transition duration-200 hover:-translate-y-0.5 hover:border-line-2 hover:shadow-pop',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

/* ---------- Badge status ---------- */
const TONE = {
  ok: 'bg-[#e8f7ef] text-ok',
  warn: 'bg-[#fff6d7] text-[#8a5a00]',
  bad: 'bg-[#fdecec] text-bad',
  info: 'bg-[#e6f4ea] text-blue',
  muted: 'bg-[#eef2ef] text-ink-3',
}
const TONE_ICON = { ok: CheckCircle2, warn: Clock, bad: XCircle, info: Info, muted: CheckCircle2 }

export function Badge({ tone = 'muted', children }) {
  const I = TONE_ICON[tone]
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap', TONE[tone])}>
      <I className="size-3.5" aria-hidden />
      {children}
    </span>
  )
}

// visitorId opsional: visitor yang sudah check-in di pintu ruang meeting tampil “Di Ruang …” (bukan hanya di gedung)
export function StatusBadge({ status, visitorId }) {
  const { state } = useStore()
  const v = visitorId ? state.visitors.find((x) => x.id === visitorId) : null
  const s = STATUS[v ? visitStatus(v) : status === 'approved' ? 'registered' : status]
  const rid = status === 'checked_in' && visitorId ? visitorRoomNow(state.bookings, visitorId) : null
  if (rid) return <Badge tone="warn">Di Ruang {roomById(rid)?.name ?? ''}</Badge>
  return <Badge tone={s.tone}>{s.label}</Badge>
}

export function FlagBadge({ flag }) {
  const f = FLAG[flag]
  return f ? <Badge tone={f.tone}>{f.label}</Badge> : null
}

export function Switch({ checked, onChange, label, tone = 'blue', disabled }) {
  const on = { blue: 'bg-blue', warn: 'bg-[#e0a400]', bad: 'bg-bad' }[tone]
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx('relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50', checked ? on : 'bg-line-2')}
    >
      <span className={cx('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  )
}

/* ---------- Form ---------- */
export function Field({ label, hint, error, children, className }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-3">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-bad">{error}</span>}
    </label>
  )
}

const inputCls =
  'h-11 w-full rounded-lg border border-line-2 bg-white px-3.5 text-[15px] text-ink outline-none transition placeholder:text-[#9aaba1] focus:border-blue focus:ring-4 focus:ring-blue/10'

export const Input = (props) => <input {...props} className={cx(inputCls, props.className)} />
export const Select = ({ children, ...props }) => (
  <select {...props} className={cx(inputCls, 'cursor-pointer', props.className)}>
    {children}
  </select>
)
export const Textarea = (props) => (
  <textarea {...props} className={cx(inputCls, 'h-auto min-h-24 py-3', props.className)} />
)

/* ---------- Avatar ---------- */
const AV = ['#00873f', '#c25e00', '#f58319', '#00a74f', '#0a8f4f', '#b7791f']
export function Avatar({ name, photo, size = 36, className }) {
  const color = AV[(name?.charCodeAt(0) ?? 0) % AV.length]
  if (photo)
    return <img src={photo} alt={name} width={size} height={size} className={cx('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: color }}
      aria-hidden
    >
      {initials(name)}
    </span>
  )
}

/* ---------- Header halaman & stat ---------- */
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-ink-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, icon: Icon, hint, accent = 'blue' }) {
  const colors = { blue: 'bg-[#e6f4ea] text-blue', magenta: 'bg-[#fff3e6] text-magenta', violet: 'bg-[#fff1e0] text-violet', ok: 'bg-[#e8f7ef] text-ok', warn: 'bg-[#fff6d7] text-[#8a5a00]' }
  return (
    <Card hover className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-3">{label}</p>
          <p className="mt-2 text-[34px] leading-none font-bold tracking-tight text-ink">{value}</p>
        </div>
        {Icon && (
          <span className={cx('inline-flex size-10 shrink-0 items-center justify-center rounded-lg', colors[accent])}>
            <Icon className="size-5" aria-hidden />
          </span>
        )}
      </div>
      {hint && <p className="mt-3 text-xs text-ink-3">{hint}</p>}
    </Card>
  )
}

export function EmptyState({ icon: Icon = Info, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-tint text-blue">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-3">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, footer, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-[#0b2016]/55 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('pop-in relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-pop sm:rounded-xl', wide === 'xl' ? 'max-w-[1120px]' : wide ? 'max-w-[760px]' : 'max-w-[520px]')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button onClick={onClose} className="cursor-pointer rounded-full p-1.5 text-ink-3 transition hover:bg-tint hover:text-ink" aria-label="Tutup">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-soft px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/* ---------- Toast ---------- */
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((text, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2)
    setItems((l) => [...l, { id, text, tone }])
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 4200)
  }, [])
  const ICON = { ok: CheckCircle2, bad: AlertCircle, info: Info }
  const COL = { ok: 'text-ok', bad: 'text-bad', info: 'text-blue' }
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed right-4 bottom-4 left-4 z-[60] flex flex-col items-end gap-2 sm:left-auto" aria-live="polite">
        {items.map((t) => {
          const I = ICON[t.tone] ?? Info
          return (
            <div key={t.id} className="pop-in pointer-events-auto flex max-w-sm items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-pop">
              <I className={cx('mt-0.5 size-5 shrink-0', COL[t.tone])} aria-hidden />
              <p className="text-sm text-ink">{t.text}</p>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}
