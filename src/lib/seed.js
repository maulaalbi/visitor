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
// Divisi untuk penandaan visitor, booking, dan lingkup data Admin Divisi
export const DIVISIONS = ['Engineering', 'HR', 'Sales', 'Finance', 'Product', 'Manajemen', 'Operasional', 'Keamanan', 'IT']

export const ADMIN_PIN = '123456'

// Penerima notifikasi & email approval (tanpa host, semua ke tim admin)
export const ADMIN_MAIL = { name: 'Tim Admin JIEP', email: 'admin.visitor@jiep.example' }

// Pengguna internal JIEP: akun aplikasi (Admin, Resepsionis, Gate) dan karyawan biasa (peran 'employee', tanpa login).
// employeeId, phone, unit, position, rfid opsional; nomor kartu RFID unik per orang.
export const SEED_USERS = [
  { id: 'U01', name: 'Rina Kusuma', email: 'rina.kusuma@jiep.example', role: 'admin', status: 'active', lastLogin: null, token: 'K7M2Q9XA', employeeId: 'JIEP-0001', phone: '081211110001', unit: 'Administrasi', position: 'Kepala Administrasi', rfid: '0004521001' },
  { id: 'U02', name: 'Dewi Lestari', email: 'dewi.lestari@jiep.example', role: 'receptionist', status: 'active', lastLogin: null, token: 'P4R8T3WD', employeeId: 'JIEP-0002', phone: '081211110002', unit: 'Front Office', position: 'Resepsionis', rfid: '0004521002' },
  { id: 'U03', name: 'Gate Utama (Lobby)', email: 'gate.lobby@jiep.example', role: 'gate', status: 'active', lastLogin: null, token: 'GATE0301' },
  { id: 'U06', name: 'Gate Ruang Meeting', email: 'gate.room@jiep.example', role: 'room_gate', status: 'active', lastLogin: null, token: 'GATE0602' },
  { id: 'U04', name: 'Yoga Permana', email: 'yoga.permana@jiep.example', role: 'receptionist', status: 'active', lastLogin: null, token: 'H5N6B2ZC' },
  { id: 'U05', name: 'Tari Widyastuti', email: 'tari.widyastuti@jiep.example', role: 'admin', status: 'inactive', lastLogin: null, token: 'T9V3L7QE' },
  { id: 'U07', name: 'Bagas Prasetyo', email: 'bagas.prasetyo@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'B2G4S8KM', employeeId: 'JIEP-0101', phone: '081211110101', unit: 'Operasional', position: 'Supervisor Operasional', rfid: '0004521101' },
  { id: 'U08', name: 'Maya Anggraini', email: 'maya.anggraini@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'M6A9C3RT', employeeId: 'JIEP-0102', phone: '081211110102', unit: 'Finance', position: 'Staf Keuangan', rfid: '0004521102' },
  { id: 'U09', name: 'Fajar Nugroho', email: 'fajar.nugroho@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'F8J5D2WX', employeeId: 'JIEP-0103', phone: '081211110103', unit: 'Engineering', position: 'Engineer', rfid: '0004521103' },
  { id: 'U10', name: 'Lina Marlina', email: 'lina.marlina@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'L3N7P4HV', employeeId: 'JIEP-0104', phone: '081211110104', unit: 'Sales', position: 'Marketing Executive', rfid: '0004521104' },
  { id: 'U11', name: 'Ahmad Zaki', email: 'ahmad.zaki@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'Z4K9Y6QB', employeeId: 'JIEP-0105', phone: '081211110105', unit: 'Keamanan', position: 'Kepala Keamanan', rfid: '0004521105' },
  { id: 'U12', name: 'Sari Puspita', email: 'sari.puspita@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'S7E2U5GN', employeeId: 'JIEP-0106', phone: '081211110106', unit: 'HR', position: 'Staf SDM', rfid: '' },
  { id: 'U13', name: 'Rizky Ramadhan', email: 'rizky.ramadhan@jiep.example', role: 'employee', status: 'inactive', lastLogin: null, token: 'R5C8X3JA', employeeId: 'JIEP-0107', phone: '081211110107', unit: 'IT', position: 'Staf IT', rfid: '0004521107' },
  { id: 'U18', name: 'Teguh Santoso', email: 'teguh.santoso@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'E8T2G5NA', employeeId: 'JIEP-0108', phone: '081211110108', unit: 'Engineering', position: 'Network Engineer', rfid: '0004521108' },
  { id: 'U19', name: 'Nadia Rahman', email: 'nadia.rahman@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'E9N3R6HB', employeeId: 'JIEP-0109', phone: '081211110109', unit: 'HR', position: 'Rekruter', rfid: '0004521109' },
  { id: 'U20', name: 'Rudi Hartono', email: 'rudi.hartono@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'E4R7H2SC', employeeId: 'JIEP-0110', phone: '081211110110', unit: 'Sales', position: 'Account Executive', rfid: '0004521110' },
  { id: 'U21', name: 'Wati Kurniasih', email: 'wati.kurniasih@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'E5W8K3FD', employeeId: 'JIEP-0111', phone: '081211110111', unit: 'Finance', position: 'Akuntan', rfid: '0004521111' },
  { id: 'U22', name: 'Gilang Saputra', email: 'gilang.saputra@jiep.example', role: 'employee', status: 'active', lastLogin: null, token: 'E6G9S4PE', employeeId: 'JIEP-0112', phone: '081211110112', unit: 'Product', position: 'Product Manager', rfid: '0004521112' },
  { id: 'U14', name: 'Bima Prakoso', email: 'bima.prakoso@jiep.example', role: 'division_admin', status: 'active', lastLogin: null, token: 'D1E4N7AB', employeeId: 'JIEP-0201', phone: '081211110201', unit: 'Engineering', position: 'Admin Divisi Engineering' },
  { id: 'U15', name: 'Dian Pertiwi', email: 'dian.pertiwi@jiep.example', role: 'division_admin', status: 'active', lastLogin: null, token: 'D2H8R5CD', employeeId: 'JIEP-0202', phone: '081211110202', unit: 'HR', position: 'Admin Divisi HR' },
  { id: 'U16', name: 'Sari Anggraini', email: 'sari.anggraini@jiep.example', role: 'division_admin', status: 'active', lastLogin: null, token: 'D3S6L2EF', employeeId: 'JIEP-0203', phone: '081211110203', unit: 'Sales', position: 'Admin Divisi Sales' },
  { id: 'U17', name: 'Hendra Wijaya', email: 'hendra.wijaya@jiep.example', role: 'division_admin', status: 'active', lastLogin: null, token: 'D4F9M3GH', employeeId: 'JIEP-0204', phone: '081211110204', unit: 'Finance', position: 'Admin Divisi Finance' },
]

export const ROLE_LABEL = {
  admin: 'Super Admin',
  division_admin: 'Admin Divisi',
  receptionist: 'Resepsionis',
  gate: 'Gate Visitor',
  room_gate: 'Gate Ruang Meeting',
  employee: 'Karyawan',
}

// peran yang punya akses ke aplikasi; Karyawan hanya data dan kartu RFID (tanpa login)
export const canLogin = (role) => role !== 'employee'

// Catatan karyawan contoh hari ini (relatif terhadap waktu muat)
export function buildSeedStaffLog() {
  const t = (m) => new Date(Date.now() + m * 60_000).toISOString()
  return [
    { id: 'SL1', userId: 'U07', kind: 'lobby', roomId: null, bookingId: null, inAt: t(-240), outAt: null, method: 'Kartu RFID', outMethod: null },
    { id: 'SL2', userId: 'U08', kind: 'lobby', roomId: null, bookingId: null, inAt: t(-230), outAt: t(-35), method: 'Kartu RFID', outMethod: 'Kartu RFID' },
    { id: 'SL3', userId: 'U09', kind: 'lobby', roomId: null, bookingId: null, inAt: t(-200), outAt: null, method: 'Kartu RFID', outMethod: null },
  ]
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
    const waiting = status === 'approved'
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
      approvedBy: null,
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
      const st = 'checked_out'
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
  // contoh penanda untuk demo: stranger (tetap bisa masuk dengan alert) dan blacklist (ditolak di gate)
  visitors.push({ ...t(0, 'approved'), flag: 'stranger', flagReason: '', flagBy: 'Rina Kusuma', flagAt: now.toISOString() })
  visitors.push({ ...t(0, 'approved'), flag: 'blacklist', flagReason: '', flagBy: 'Rina Kusuma', flagAt: now.toISOString() })

  // visitor yang sudah check-out kembali berstatus Disetujui (waktu kunjungan terakhir tetap tersimpan)
  return visitors.map((v) => (v.status === 'checked_out' ? { ...v, status: 'approved' } : v)).sort((a, b) => new Date(b.checkInAt ?? b.registeredAt) - new Date(a.checkInAt ?? a.registeredAt))
}

export function buildSeedAudit(visitors) {
  const rows = []
  const push = (at, user, role, action, detail, ip) =>
    rows.push({ id: `A${rows.length + 1}`, at, user, role, action, detail, ip })
  const recent = visitors.slice(0, 40)
  recent.forEach((v) => {
    push(v.registeredAt, v.createdBy, 'Resepsionis', 'Registrasi visitor', `${v.name} (${v.company})`, '10.10.1.21')
    if (v.checkInAt) push(v.checkInAt, 'Gate Utama (Lobby)', 'Gate Visitor', `Check-in via ${v.checkInMethod}`, `${v.id} · ${v.name}`, '10.10.2.10')
    if (v.checkOutAt) push(v.checkOutAt, 'Gate Utama (Lobby)', 'Gate Visitor', 'Check-out', `${v.id} · ${v.name}`, '10.10.2.10')
  })
  return rows.sort((a, b) => new Date(b.at) - new Date(a.at)).map((r, i) => ({ ...r, id: `A${String(rows.length - i).padStart(5, '0')}` }))
}
