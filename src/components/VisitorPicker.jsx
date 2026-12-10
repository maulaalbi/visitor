import { useMemo, useState } from 'react'
import { Check, Search, Users } from 'lucide-react'
import { Avatar, Input, FlagBadge } from './ui'
import { useStore } from '../lib/store'
import { cx } from '../lib/utils'

// Pilih visitor yang ikut di sebuah booking. Cukup sekali untuk semua ruang di booking itu, maksimal sebanyak kapasitas total.
export default function VisitorPicker({ value, onChange, cap }) {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const full = value.length >= cap

  // hanya visitor yang boleh masuk gedung, ditambah yang sudah terpilih
  const pool = useMemo(() => (state.allVisitors ?? state.visitors).filter((v) => (v.flag !== 'blacklist' || value.includes(v.id)) && (v.status === 'approved' || v.status === 'checked_in' || value.includes(v.id))), [state.allVisitors, state.visitors, value])
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? pool.filter((v) => [v.name, v.company, v.id].some((x) => x.toLowerCase().includes(t))) : pool
  }, [pool, q])
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : full ? value : [...value, id])

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className={cx('inline-flex items-center gap-1.5 text-sm font-semibold', full ? 'text-[#8a5a00]' : 'text-ink-2')} aria-live="polite">
          <Users className="size-4" aria-hidden /> {value.length} dipilih · maksimal {cap}{full ? ' (penuh)' : ''}
        </p>
        {value.length > 0 && <button type="button" onClick={() => onChange([])} className="cursor-pointer text-xs font-semibold text-blue hover:underline">Kosongkan</button>}
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau perusahaan visitor…" aria-label="Cari visitor" className="h-10 pl-9" />
      </div>
      <ul className="mt-2 max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
        {pool.length === 0 && <li className="rounded-lg bg-soft p-3 text-sm text-ink-3">Belum ada visitor terdaftar. Daftarkan visitor dulu di menu Registrasi Visitor.</li>}
        {pool.length > 0 && rows.length === 0 && <li className="rounded-lg bg-soft p-3 text-sm text-ink-3">Tidak ada visitor dengan kata kunci “{q}”.</li>}
        {rows.map((v) => {
          const on = value.includes(v.id)
          return (
            <li key={v.id}>
              <button
                type="button"
                disabled={!on && full}
                aria-pressed={on}
                onClick={() => toggle(v.id)}
                className={cx('flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50', on ? 'border-blue bg-[#f1f8f3]' : 'border-line-2 bg-white hover:border-blue')}
              >
                <span className={cx('inline-flex size-5 shrink-0 items-center justify-center rounded-md border', on ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-transparent')}><Check className="size-3.5" aria-hidden /></span>
                <Avatar name={v.name} photo={v.photo} size={32} />
                <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-sm font-semibold text-ink">{v.name}</span><FlagBadge flag={v.flag} /></span><span className="block truncate text-xs text-ink-3">{v.company}</span></span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
