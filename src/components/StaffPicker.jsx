import { useMemo, useState } from 'react'
import { Check, Search, Users } from 'lucide-react'
import { Avatar, Input } from './ui'
import { useStore } from '../lib/store'
import { cx } from '../lib/utils'

// Pilih karyawan yang ikut di sebuah booking. Satu kali untuk semua ruang di booking itu; bersama visitor tidak boleh melebihi kapasitas.
export default function StaffPicker({ value, onChange, cap }) {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const full = value.length >= cap

  // karyawan aktif, ditambah yang sudah terpilih
  const pool = useMemo(() => (state.allUsers ?? state.users).filter((u) => u.status === 'active' || value.includes(u.id)), [state.allUsers, state.users, value])
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? pool.filter((u) => [u.name, u.unit, u.position, u.employeeId].some((x) => x?.toLowerCase().includes(t))) : pool
  }, [pool, q])
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : full ? value : [...value, id])

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className={cx('inline-flex items-center gap-1.5 text-sm font-semibold', full ? 'text-[#8a5a00]' : 'text-ink-2')} aria-live="polite">
          <Users className="size-4" aria-hidden /> {value.length} dipilih{full ? ' (kapasitas penuh)' : ''}
        </p>
        {value.length > 0 && <button type="button" onClick={() => onChange([])} className="cursor-pointer text-xs font-semibold text-blue hover:underline">Kosongkan</button>}
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau divisi karyawan…" aria-label="Cari karyawan" className="h-10 pl-9" />
      </div>
      <ul className="mt-2 max-h-[200px] space-y-1.5 overflow-y-auto pr-1">
        {rows.length === 0 && <li className="rounded-lg bg-soft p-3 text-sm text-ink-3">Tidak ada karyawan{q ? ` dengan kata kunci “${q}”` : ''}.</li>}
        {rows.map((u) => {
          const on = value.includes(u.id)
          return (
            <li key={u.id}>
              <button
                type="button"
                disabled={!on && full}
                aria-pressed={on}
                onClick={() => toggle(u.id)}
                className={cx('flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50', on ? 'border-blue bg-[#f1f8f3]' : 'border-line-2 bg-white hover:border-blue')}
              >
                <span className={cx('inline-flex size-5 shrink-0 items-center justify-center rounded-md border', on ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-transparent')}><Check className="size-3.5" aria-hidden /></span>
                <Avatar name={u.name} size={32} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink">{u.name}</span><span className="block truncate text-xs text-ink-3">{u.unit || 'JIEP'}{u.position ? ` · ${u.position}` : ''}</span></span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
