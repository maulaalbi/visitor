export const cx = (...a) => a.filter(Boolean).join(' ')

const LOCALE = 'id-ID'

export const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: 'short', year: 'numeric' }) : '-'

export const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':') : '-'

export const fmtDateTime = (iso) => (iso ? `${fmtDate(iso)}, ${fmtTime(iso)}` : '-')

export const fmtDay = (iso) =>
  new Date(iso).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const dayKey = (iso) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// waktu acuan sebuah kunjungan: saat masuk gedung, atau saat registrasi bila belum masuk
export const visitAt = (v) => v.checkInAt ?? v.registeredAt

export const isToday = (iso) => dayKey(iso) === dayKey(new Date().toISOString())

export const minutesBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000))

export const fmtDuration = (min) => {
  if (min == null) return '-'
  if (min < 60) return `${min} mnt`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} j ${m} mnt` : `${h} j`
}

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('')

export const timeAgo = (iso) => {
  const s = Math.round((Date.now() - new Date(iso)) / 1000)
  if (s < 45) return 'baru saja'
  if (s < 3600) return `${Math.round(s / 60)} mnt lalu`
  if (s < 86400) return `${Math.round(s / 3600)} jam lalu`
  return `${Math.round(s / 86400)} hari lalu`
}

// Visitor yang didaftarkan resepsionis langsung aktif (tanpa approval). Status tersimpan: approved | checked_in.
// Status tampilan: Terdaftar (belum pernah masuk), Di Lobby, Keluar (sudah check-out gate).
export const STATUS = {
  registered: { label: 'Terdaftar', tone: 'info' },
  checked_in: { label: 'Di Lobby', tone: 'ok' },
  out: { label: 'Keluar', tone: 'muted' },
}
// Penanda visitor: stranger tetap boleh masuk tetapi memicu alert; blacklist ditolak di semua gate dan tidak bisa didaftarkan ulang.
export const FLAG = {
  stranger: { label: 'Stranger', tone: 'warn' },
  blacklist: { label: 'Blacklist', tone: 'bad' },
}
export const blacklistMatch = (visitors, f) => {
  const d = (s) => (s ?? '').replace(/\D/g, '')
  const em = (f.email ?? '').trim().toLowerCase()
  return visitors.find((v) => v.flag === 'blacklist' && ((d(f.idNumber) && d(v.idNumber) === d(f.idNumber)) || (em && v.email?.toLowerCase() === em))) ?? null
}
export const visitStatus = (v) => (v.status === 'checked_in' ? 'checked_in' : v.checkOutAt ? 'out' : 'registered')

export const randomToken = (len = 8) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let t = ''
  for (let i = 0; i < len; i++) t += chars[Math.floor(Math.random() * chars.length)]
  return t
}

export const qrPayload = (token) => `OCV-${token}`

// Nomor WhatsApp: simpan angka saja, tampilkan dengan kode negara (08xx -> +62 8xx)
export const waDigits = (p) => (p ?? '').replace(/\D/g, '').replace(/^0/, '62')
export const fmtWa = (p) => {
  const d = waDigits(p)
  return d ? `+${d.slice(0, 2)} ${d.slice(2, 5)}-${d.slice(5, 9)}-${d.slice(9)}`.replace(/-$/, '') : '-'
}
