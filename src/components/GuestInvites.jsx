import { MailPlus, Plus, Trash2 } from 'lucide-react'
import { Input } from './ui'
import { blacklistMatch, cx } from '../lib/utils'

export const BLANK_GUEST = { name: '', email: '', phone: '' }

// Cek baris tamu undangan; baris yang kosong semua diabaikan. Mengembalikan { guests, errors } dengan errors per indeks baris.
export function checkGuests(rows, visitors) {
  const guests = []
  const errors = {}
  rows.forEach((g, i) => {
    const f = { name: g.name.trim(), email: g.email.trim(), phone: g.phone.replace(/\D/g, '') }
    if (!f.name && !f.email && !f.phone) return
    const e = {}
    if (!f.name) e.name = 'Isi nama.'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Email tidak valid.'
    if (!/^\d{9,15}$/.test(f.phone)) e.phone = 'No. WhatsApp 9–15 digit.'
    if (!e.email && blacklistMatch(visitors, { email: f.email })) e.email = 'Email ini ada di daftar blacklist.'
    if (Object.keys(e).length) errors[i] = e
    else guests.push(f)
  })
  return { guests, errors }
}

// Tamu yang belum terdaftar diundang langsung dari booking: QR dikirim ke email, WhatsApp berisi pengingat untuk cek email,
// lalu tamu menunjukkan QR itu ke resepsionis untuk melengkapi data.
export default function GuestInvites({ value, onChange, errors = {}, existing = [], title }) {
  const set = (i, k) => (e) => onChange(value.map((g, j) => (j === i ? { ...g, [k]: e.target.value } : g)))
  // baris baru ditaruh paling atas, dekat tombol tambah
  const add = (
    <button type="button" onClick={() => onChange([{ ...BLANK_GUEST }, ...value])} className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-line-2 px-3 py-1.5 text-sm font-semibold text-blue transition hover:border-blue">
      <Plus className="size-4" aria-hidden /> Tambah tamu
    </button>
  )
  return (
    <div>
      <div className="mb-2 flex flex-col items-start gap-2">
        {add}
        {title}
      </div>
      <div className="space-y-2">
        {value.map((g, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-line p-2.5 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <div>
              <Input value={g.name} onChange={set(i, 'name')} placeholder="Nama tamu" aria-label={`Nama tamu ${i + 1}`} className="h-10" />
              {errors[i]?.name && <p className="mt-1 text-xs font-medium text-bad">{errors[i].name}</p>}
            </div>
            <div>
              <Input type="email" value={g.email} onChange={set(i, 'email')} placeholder="Email" aria-label={`Email tamu ${i + 1}`} className="h-10" />
              {errors[i]?.email && <p className="mt-1 text-xs font-medium text-bad">{errors[i].email}</p>}
            </div>
            <div>
              <Input type="tel" inputMode="tel" value={g.phone} onChange={set(i, 'phone')} placeholder="No. WhatsApp, mis. 0812…" aria-label={`No. WhatsApp tamu ${i + 1}`} className="h-10" />
              {errors[i]?.phone && <p className="mt-1 text-xs font-medium text-bad">{errors[i].phone}</p>}
            </div>
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Hapus tamu ${i + 1}`} className="inline-flex size-10 cursor-pointer items-center justify-center self-start rounded-lg text-ink-3 transition hover:bg-[#fdecec] hover:text-bad">
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      {existing.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {existing.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-2 rounded-lg bg-soft px-3 py-2 text-sm">
              <span className="font-semibold text-ink">{i.name}</span>
              <span className="text-xs text-ink-3">{i.email}{i.phone ? ` · ${i.phone}` : ''}</span>
              <span className={cx('ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold', i.status === 'registered' ? 'bg-[#e8f7ef] text-ok' : i.status === 'cancelled' ? 'bg-soft text-ink-3' : 'bg-[#e8f1fb] text-[#1d5fa8]')}>
                {i.status === 'registered' ? 'Terdaftar' : i.status === 'cancelled' ? 'Dibatalkan' : 'Diundang'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-3">
        <MailPlus className="mt-px size-3.5 shrink-0" aria-hidden />
        QR undangan dikirim ke email tamu, dan WhatsApp mengingatkan tamu untuk cek email. Saat tiba, tamu menunjukkan QR ke resepsionis untuk melengkapi data, lalu otomatis menjadi peserta booking ini.
      </p>
    </div>
  )
}
