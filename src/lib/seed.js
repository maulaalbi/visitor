import { qrPayload } from './utils'

// RNG deterministik supaya data contoh konsisten setiap reset
function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// PIN admin untuk check-in/check-out manual di Gate (khusus demo; di produksi disimpan ter-hash di server)
export const ADMIN_PIN = '123456'

// Penerima notifikasi & email approval (tanpa host, semua ke tim admin)
export const ADMIN_MAIL = { name: 'Tim Admin One Code', email: 'admin.visitor@onecode.id' }

export const SEED_USERS = [
  { id: 'U01', name: 'Rina Kusuma', email: 'rina.kusuma@onecode.id', role: 'admin', status: 'active', lastLogin: null },
  { id: 'U02', name: 'Dewi Lestari', email: 'dewi.lestari@onecode.id', role: 'receptionist', status: 'active', lastLogin: null },
  { id: 'U03', name: 'Gate Utama (Lobby)', email: 'gate.lobby@onecode.id', role: 'gate', status: 'active', lastLogin: null },
  { id: 'U04', name: 'Yoga Permana', email: 'yoga.permana@onecode.id', role: 'receptionist', status: 'active', lastLogin: null },
  { id: 'U05', name: 'Tari Widyastuti', email: 'tari.widyastuti@onecode.id', role: 'admin', status: 'inactive', lastLogin: null },
]

export const ROLE_LABEL = {
  admin: 'Admin',
  receptionist: 'Resepsionis',
  gate: 'Gate Visitor',
}

const FIRST = ['Budi', 'Siti', 'Agus', 'Rina', 'Hendra', 'Putri', 'Joko', 'Ayu', 'Dimas', 'Nur', 'Eko', 'Wati', 'Teguh', 'Indah', 'Reza', 'Mega', 'Arief', 'Citra', 'Gilang', 'Fitri', 'Yusuf', 'Nadia', 'Rudi', 'Lestari', 'Bayu', 'Kartika', 'Hadi', 'Vina', 'Imam', 'Sinta']
const LAST = ['Santoso', 'Wijaya', 'Pangestu', 'Kurniawan', 'Hartono', 'Setiawan', 'Rahman', 'Utami', 'Firmansyah', 'Maulana', 'Saputra', 'Nasution', 'Halim', 'Siregar', 'Lubis', 'Gunawan', 'Permata', 'Handoko', 'Purnama', 'Simanjuntak']
const COMPANIES = ['PT Maju Bersama', 'CV Karya Mandiri', 'PT Nusantara Digital', 'PT Sinar Jaya Logistik', 'PT Bumi Teknologi', 'Bank Mandala', 'PT Cipta Solusi', 'PT Mitra Sejahtera', 'Konsultan Prima Audit', 'PT Global Infra Network', 'CV Berkah Abadi', 'PT Telekom Cakra']

// jam kunjungan: puncak sekitar pukul 10 dan 13
const HOUR_WEIGHTS = { 8: 0.06, 9: 0.13, 10: 0.2, 11: 0.12, 12: 0.04, 13: 0.17, 14: 0.14, 15: 0.1, 16: 0.04 }

const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)]
function weighted(rnd, items, weights) {
  let r = rnd() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

const TOKEN_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const tokenFrom = (rnd) => Array.from({ length: 8 }, () => TOKEN_CHARS[Math.floor(rnd() * TOKEN_CHARS.length)]).join('')

export function buildSeed() {
  const rnd = mulberry32(20260707)
  const now = new Date()
  const visitors = []
  let n = 0
  let maleCount = 0
  let femaleCount = 0
  const PHOTOS_PER_GENDER = 34 // public/photos/men-0..33.jpg dan women-0..33.jpg

  const make = (date, hour, minute, status, forceDur) => {
    n++
    // FIRST selang-seling laki-laki/perempuan: indeks genap = laki-laki
    const fi = Math.floor(rnd() * FIRST.length)
    const male = fi % 2 === 0
    const name = `${FIRST[fi]} ${pick(rnd, LAST)}`
    const photo = `/photos/${male ? 'men' : 'women'}-${(male ? maleCount++ : femaleCount++) % PHOTOS_PER_GENDER}.jpg`
    // waktu masuk ke gedung (absen); registrasi terjadi beberapa menit sebelumnya
    const arrive = new Date(date)
    arrive.setHours(hour, minute, 0, 0)
    const waiting = status === 'pending' || status === 'approved'
    const registeredAt = waiting
      ? new Date(now.getTime() - (5 + Math.floor(rnd() * 100)) * 60_000)
      : new Date(arrive.getTime() - (5 + Math.floor(rnd() * 55)) * 60_000)
    const dur = forceDur ?? Math.round(15 + rnd() * rnd() * 220)
    const token = tokenFrom(rnd)
    const v = {
      id: `VIS-${String(n).padStart(4, '0')}`,
      name,
      company: pick(rnd, COMPANIES),
      phone: `08${Math.floor(1000000000 + rnd() * 8999999999)}`.slice(0, 12),
      email: `${name.split(' ')[0].toLowerCase()}.${name.split(' ')[1].toLowerCase()}@example.com`,
      idNumber: `3174${Math.floor(100000000000 + rnd() * 899999999999)}`,
      registeredAt: registeredAt.toISOString(),
      status,
      photo,
      token,
      qr: qrPayload(token),
      createdBy: 'Dewi Lestari',
      approvedBy: status === 'pending' ? null : 'Rina Kusuma',
      checkInAt: null,
      checkOutAt: null,
      checkInMethod: null,
      rejectReason: null,
    }
    if (status === 'checked_in' || status === 'checked_out') {
      v.checkInAt = arrive.toISOString()
      v.checkInMethod = rnd() < 0.62 ? 'QR Code' : 'Face Recognition'
    }
    if (status === 'checked_out') v.checkOutAt = new Date(arrive.getTime() + dur * 60_000).toISOString()
    if (status === 'rejected') v.rejectReason = pick(rnd, ['Data visitor tidak lengkap', 'Kunjungan tidak sesuai ketentuan', 'Kuota kunjungan hari itu penuh'])
    return v
  }

  // 29 hari terakhir
  for (let back = 29; back >= 1; back--) {
    const d = new Date(now)
    d.setDate(d.getDate() - back)
    const dow = d.getDay()
    const weekend = dow === 0 || dow === 6
    const count = weekend ? (rnd() < 0.3 ? 1 : 0) : 3 + Math.floor(rnd() * 5)
    for (let i = 0; i < count; i++) {
      const hour = Number(weighted(rnd, Object.keys(HOUR_WEIGHTS), Object.values(HOUR_WEIGHTS)))
      const minute = Math.floor(rnd() * 12) * 5
      const st = rnd() < 0.05 ? 'rejected' : 'checked_out'
      visitors.push(make(d, hour, minute, st))
    }
  }

  // hari ini: kondisi live untuk demo
  const mins = (m) => {
    const d = new Date(now.getTime() + m * 60_000)
    return [d, d.getHours(), d.getMinutes()]
  }
  const t = (m, st, dur) => {
    const [d, h, mi] = mins(m)
    return make(d, h, mi, st, dur)
  }
  visitors.push(t(-210, 'checked_out', 35))
  visitors.push(t(-95, 'checked_in'))
  visitors.push(t(-40, 'checked_in'))
  visitors.push(t(0, 'approved'))
  visitors.push(t(0, 'approved'))
  visitors.push(t(0, 'pending'))
  visitors.push(t(0, 'pending'))

  return visitors.sort((a, b) => new Date(b.checkInAt ?? b.registeredAt) - new Date(a.checkInAt ?? a.registeredAt))
}

export function buildSeedAudit(visitors) {
  const rows = []
  const push = (at, user, role, action, detail, ip) =>
    rows.push({ id: `A${rows.length + 1}`, at, user, role, action, detail, ip })
  const recent = visitors.slice(0, 40)
  recent.forEach((v) => {
    push(v.registeredAt, v.createdBy, 'Resepsionis', 'Registrasi visitor', `${v.name} (${v.company})`, '10.10.1.21')
    if (v.approvedBy && v.status !== 'pending') {
      const at = new Date(new Date(v.registeredAt).getTime() + 12 * 60_000).toISOString()
      push(at, v.approvedBy, 'Admin', v.status === 'rejected' ? 'Tolak visitor' : 'Setujui visitor', `${v.id} · ${v.name}`, '10.10.1.5')
    }
    if (v.checkInAt) push(v.checkInAt, 'Gate Utama (Lobby)', 'Gate Visitor', `Check-in via ${v.checkInMethod}`, `${v.id} · ${v.name}`, '10.10.2.10')
    if (v.checkOutAt) push(v.checkOutAt, 'Gate Utama (Lobby)', 'Gate Visitor', 'Check-out', `${v.id} · ${v.name}`, '10.10.2.10')
  })
  return rows.sort((a, b) => new Date(b.at) - new Date(a.at)).map((r, i) => ({ ...r, id: `A${String(rows.length - i).padStart(5, '0')}` }))
}
