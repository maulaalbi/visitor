import { useEffect, useState } from 'react'
import { dayKey, fmtDuration, fmtTime, randomToken } from './utils'
import { SEED_USERS } from './seed'

export const DEFAULT_ROOMS = [
  { id: 'R1', name: 'Borobudur', floor: 'Lt. 2', capacity: 12, facilities: ['TV 65"', 'Video conference', 'Whiteboard'] },
  { id: 'R2', name: 'Prambanan', floor: 'Lt. 2', capacity: 10, facilities: ['TV 55"', 'Video conference'] },
  { id: 'R3', name: 'Bromo', floor: 'Lt. 3', capacity: 6, facilities: ['TV 43"', 'Whiteboard'] },
  { id: 'R4', name: 'Rinjani', floor: 'Lt. 3', capacity: 6, facilities: ['TV 43"', 'Whiteboard'] },
  { id: 'R5', name: 'Komodo', floor: 'Lt. 3', capacity: 4, facilities: ['Layar monitor'] },
  { id: 'R6', name: 'Auditorium Garuda', floor: 'Lt. 1', capacity: 40, facilities: ['Proyektor', 'Sound system', 'Panggung'] },
]

// Daftar ruang berasal dari Master Ruang (state). Registry ini disinkronkan oleh StoreProvider
// supaya helper di bawah dan semua komponen membaca daftar yang sama.
export const ROOMS = DEFAULT_ROOMS.map((r) => ({ ...r, active: true }))
export const setRooms = (list) => {
  ROOMS.length = 0
  ROOMS.push(...list)
}
export const activeRooms = () => ROOMS.filter((r) => r.active !== false)
export const FACILITIES = ['TV / Layar', 'Proyektor', 'Video conference', 'Whiteboard', 'Sound system', 'AC', 'Panggung', 'Colokan listrik']

export const roomById = (id) => ROOMS.find((r) => r.id === id)
export const roomNames = (ids) => ids.map((id) => roomById(id)?.name ?? id).join(', ')
export const totalCapacity = (ids) => ids.reduce((n, id) => n + (roomById(id)?.capacity ?? 0), 0)

export const ROOM_STATUS = {
  booked: { label: 'Terjadwal', tone: 'info' },
  in_use: { label: 'Sedang Dipakai', tone: 'ok' },
  done: { label: 'Selesai', tone: 'muted' },
  cancelled: { label: 'Dibatalkan', tone: 'bad' },
  no_show: { label: 'Tidak Hadir', tone: 'warn' },
}

const T = (iso) => new Date(iso).getTime()

// Terjadwal tetapi jamnya sudah lewat tanpa check-in = tidak hadir (diturunkan, bukan disimpan)
export const effectiveStatus = (b, now = Date.now()) => (b.status === 'booked' && now >= T(b.endAt) ? 'no_show' : b.status)

// Ruang kembali tersedia begitu check-out dilakukan lebih awal dari jam selesai
export const blockEnd = (b) => (b.checkOutAt && T(b.checkOutAt) < T(b.endAt) ? b.checkOutAt : b.endAt)

// Check-in dicatat per ruang: tiap pintu ruang punya gate sendiri.
export const entryOf = (b, roomId) => b.entries?.[roomId] ?? null
export const isInside = (b, roomId) => { const e = entryOf(b, roomId); return !!e && !e.outAt }

// Visitor dicatat per orang di pintu ruang: b.vEntries[visitorId] = { roomId, inAt, method, outAt, reason }
export const vEntryOf = (b, visitorId) => b.vEntries?.[visitorId] ?? null
export const visitorInside = (b, visitorId, roomId) => { const e = vEntryOf(b, visitorId); return !!e && !e.outAt && (!roomId || e.roomId === roomId) }
// ruang tempat visitor tercatat berada saat ini (check-in di pintu ruang), atau null bila hanya di lobby
export const visitorRoomNow = (bookings, visitorId) => {
  for (const b of bookings) { const e = b.vEntries?.[visitorId]; if (e && !e.outAt) return e.roomId }
  return null
}
// semua catatan masuk-keluar ruang milik visitor (yang lama di b.vLog, yang sekarang di b.vEntries), urut waktu masuk
export const visitorRoomLog = (bookings, visitorId) =>
  bookings
    .flatMap((b) => [...(b.vLog ?? []).filter((e) => e.visitorId === visitorId), ...(b.vEntries?.[visitorId] ? [b.vEntries[visitorId]] : [])].map((e) => ({ ...e, bookingId: b.id, title: b.title })))
    .sort((a, c) => new Date(a.inAt) - new Date(c.inAt))
export const visitorsInside = (b, roomId) => (b.visitorIds ?? []).filter((id) => visitorInside(b, id, roomId))

// Visitor boleh masuk ruang bila: terdaftar di booking, jam booking sudah tiba, dan sudah check-in di gate utama.
export function canVisitorEnter(b, v, now = Date.now(), roomId) {
  if (v?.flag === 'stranger') return { ok: false, blocked: true, reason: `${v.name} ditandai STRANGER dan harus diverifikasi resepsionis sebelum masuk. Silakan menuju meja resepsionis.` }
  if (v?.flag === 'blacklist') return { ok: false, blocked: true, reason: `${v.name} terdaftar dalam daftar BLACKLIST sehingga tidak diizinkan masuk. Silakan hubungi petugas keamanan.` }
  if (b.status !== 'booked' && b.status !== 'in_use') return { ok: false, reason: 'Booking ini sudah selesai atau dibatalkan.' }
  if (roomId && !b.roomIds.includes(roomId)) return { ok: false, wrongRoom: true, reason: `Booking ini untuk ${roomNames(b.roomIds)}, bukan ruang ini.` }
  if (!v || !(b.visitorIds ?? []).includes(v.id)) return { ok: false, reason: 'Visitor ini tidak terdaftar di booking ruang ini.' }
  if (visitorInside(b, v.id)) return { ok: false, reason: 'Visitor sudah berada di dalam ruang.' }
  if (now < T(b.startAt)) {
    const mins = Math.ceil((T(b.startAt) - now) / 60000)
    return { ok: false, early: true, reason: `Belum waktunya. Check-in dibuka pukul ${fmtTime(b.startAt)} (${fmtDuration(mins)} lagi).` }
  }
  if (now >= T(b.endAt)) return { ok: false, reason: 'Waktu booking sudah berakhir.' }
  if (v.status !== 'checked_in') return { ok: false, gate: true, reason: `${v.name} belum check-in di gate utama. Check-in di gate utama dulu.` }
  return { ok: true }
}

// Aturan inti: ruang baru boleh di-check-in setelah jam mulai booking, tidak boleh lebih awal.
export function canCheckIn(b, now = Date.now(), roomId) {
  if (b.status !== 'booked' && b.status !== 'in_use') return { ok: false, reason: 'Booking ini sudah selesai atau dibatalkan.' }
  if (roomId && !b.roomIds.includes(roomId)) return { ok: false, wrongRoom: true, reason: `Booking ini untuk ${roomNames(b.roomIds)}, bukan ruang ini.` }
  if (roomId && entryOf(b, roomId)) return { ok: false, reason: isInside(b, roomId) ? 'Sudah check-in di ruang ini.' : 'Sudah check-out dari ruang ini.' }
  if (now < T(b.startAt)) {
    const mins = Math.ceil((T(b.startAt) - now) / 60000)
    return { ok: false, early: true, reason: `Belum waktunya. Check-in dibuka pukul ${fmtTime(b.startAt)} (${fmtDuration(mins)} lagi).` }
  }
  if (now >= T(b.endAt)) return { ok: false, reason: 'Waktu booking sudah berakhir.' }
  return { ok: true }
}

// Booking lain yang bentrok pada ruang & jam yang sama (booking dibatalkan tidak dihitung)
export function findConflicts(bookings, roomIds, startAt, endAt, ignoreId) {
  const out = []
  for (const b of bookings) {
    if (b.id === ignoreId || b.status === 'cancelled') continue
    if (!(T(b.startAt) < T(endAt) && T(blockEnd(b)) > T(startAt))) continue
    for (const id of b.roomIds) if (roomIds.includes(id)) out.push({ roomId: id, booking: b })
  }
  return out
}

// ---- Karyawan (kartu RFID): catatan di state.staffLog ----
// { id, userId, kind: 'lobby' | 'room', roomId, bookingId, inAt, outAt, method, outMethod }
export const staffOpen = (log, userId, kind) => log.find((e) => e.userId === userId && e.kind === kind && !e.outAt) ?? null
export const staffInRoom = (log, roomId) => log.filter((e) => e.kind === 'room' && e.roomId === roomId && !e.outAt)
export const userByCard = (users, code) => {
  const c = (code ?? '').trim().toUpperCase()
  return c ? users.find((u) => (u.rfid ?? '').toUpperCase() === c) ?? null : null
}
// QR karyawan berawalan EMP- (QR visitor OCV-, QR booking RM-)
export const staffQr = (u) => `EMP-${u.token}`
export const userByToken = (users, code) => {
  const c = (code ?? '').trim().toUpperCase().replace(/^EMP-?/, '')
  return c ? users.find((u) => (u.token ?? '').toUpperCase() === c) ?? null : null
}
// posisi karyawan saat ini: { kind: 'room', roomId } | { kind: 'lobby' } | null (di luar)
export const staffWhere = (log, userId) => {
  const r = staffOpen(log, userId, 'room')
  if (r) return { kind: 'room', roomId: r.roomId }
  return staffOpen(log, userId, 'lobby') ? { kind: 'lobby' } : null
}
// booking yang sedang berjalan di ruang itu (jam mulai sudah tiba, belum berakhir)
export const roomBookingNow = (bookings, roomId, now = Date.now()) =>
  bookings.find((b) => (b.status === 'booked' || b.status === 'in_use') && b.roomIds.includes(roomId) && T(b.startAt) <= now && now < T(b.endAt)) ?? null

// Karyawan boleh masuk ruang bila: aktif, sudah check-in di lobby, belum di ruang lain, dan ada booking yang sedang berjalan.
export function canStaffEnterRoom({ user, log, bookings, roomId, now = Date.now() }) {
  if (!user || user.status !== 'active') return { ok: false, reason: 'Kartu ini milik karyawan yang tidak aktif.' }
  if (!staffOpen(log, user.id, 'lobby')) return { ok: false, gate: true, reason: `${user.name} belum check-in di kantor. Check-in di gate utama dulu.` }
  const cur = staffOpen(log, user.id, 'room')
  if (cur) return { ok: false, reason: cur.roomId === roomId ? 'Sudah berada di ruang ini.' : `Masih tercatat di ruang ${roomNames([cur.roomId])}. Tap keluar di ruang itu dulu.` }
  // hanya karyawan yang di-assign ke booking yang sedang berjalan di ruang ini
  const live = bookings.filter((x) => (x.status === 'booked' || x.status === 'in_use') && x.roomIds.includes(roomId) && T(x.startAt) <= now && now < T(x.endAt))
  const b = live.find((x) => (x.staffIds ?? []).includes(user.id))
  if (live.length && !b) return { ok: false, reason: `${user.name} tidak terdaftar di booking “${live[0].title}”. Minta pemesan atau admin menambahkannya.` }
  if (!b) {
    const next = nextBookingForRoom(bookings, roomId, now)
    return { ok: false, early: !!next, reason: next ? `Belum ada kegiatan berjalan. Booking berikutnya dibuka pukul ${fmtTime(next.startAt)}.` : 'Tidak ada booking yang sedang berjalan di ruang ini.' }
  }
  return { ok: true, booking: b }
}

// Booking yang menempati ruang pada saat tertentu: sudah di dalam, atau jamnya sudah tiba tapi belum masuk
export const bookingInRoomAt = (bookings, roomId, now = Date.now()) =>
  bookings.find(
    (b) =>
      b.roomIds.includes(roomId) &&
      (isInside(b, roomId) || ((b.status === 'booked' || b.status === 'in_use') && !entryOf(b, roomId) && T(b.startAt) <= now && now < T(b.endAt))),
  )

export const nextBookingForRoom = (bookings, roomId, now = Date.now()) =>
  bookings
    .filter((b) => (b.status === 'booked' || b.status === 'in_use') && b.roomIds.includes(roomId) && !entryOf(b, roomId) && T(b.startAt) > now && dayKey(b.startAt) === dayKey(new Date(now).toISOString()))
    .sort((a, b) => T(a.startAt) - T(b.startAt))[0]

export const bookingCode = (token) => `RM-${token}`

// segarkan tampilan secara berkala supaya status "sudah bisa check-in" ikut berubah
export function useNow(ms = 15000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(i)
  }, [ms])
  return now
}

export function buildSeedBookings() {
  const base = Math.floor(Date.now() / 300000) * 300000
  const at = (m) => new Date(base + m * 60_000).toISOString()
  let n = 0
  const make = (o) => {
    n++
    const token = randomToken()
    return {
      id: `BK-${String(n).padStart(4, '0')}`,
      title: o.title,
      bookerName: o.booker,
      bookerEmail: `${o.booker.split(' ')[0].toLowerCase()}@jiep.example`,
      unit: o.unit,
      attendees: o.attendees,
      roomIds: o.rooms,
      startAt: at(o.s),
      endAt: at(o.e),
      note: '',
      status: o.status ?? 'booked',
      token,
      qr: bookingCode(token),
      createdBy: o.createdBy ?? 'Dewi Lestari',
      createdAt: at(o.s - 600),
      checkInAt: o.in != null ? at(o.in) : null,
      checkInMethod: o.in != null ? (o.method ?? 'QR Code') : null,
      checkOutAt: o.status === 'done' && o.out != null ? at(o.out) : null,
      checkOutReason: null,
      entries: Object.fromEntries(
        (o.in != null ? (o.inRooms ?? o.rooms) : []).map((id) => [id, { inAt: at(o.in), method: o.method ?? 'QR Code', outAt: o.out != null ? at(o.out) : null, reason: null }]),
      ),
    }
  }
  const list = [
    // kondisi live untuk demo
    make({ title: 'Weekly Sync Engineering', booker: 'Bima Prakoso', unit: 'Engineering', attendees: 16, rooms: ['R1', 'R2'], inRooms: ['R1'], s: -50, e: 40, status: 'in_use', in: -48 }),
    make({ title: 'Interview Kandidat Backend', booker: 'Dian Pertiwi', unit: 'HR', attendees: 3, rooms: ['R5'], s: -10, e: 50 }),
    make({ title: 'Presentasi Klien – PT Maju Bersama', booker: 'Sari Anggraini', unit: 'Sales', attendees: 6, rooms: ['R3'], s: 15, e: 75 }),
    make({ title: 'Review Anggaran Q4', booker: 'Hendra Wijaya', unit: 'Finance', attendees: 8, rooms: ['R2'], s: 60, e: 120 }),
    make({ title: 'Town Hall Akhir Tahun', booker: 'Rina Kusuma', unit: 'Manajemen', attendees: 35, rooms: ['R6'], s: 150, e: 240, createdBy: 'Rina Kusuma' }),
    make({ title: 'Daily Standup Product', booker: 'Gilang Saputra', unit: 'Product', attendees: 5, rooms: ['R4'], s: -240, e: -210, status: 'done', in: -238, out: -212 }),
    // besok
    make({ title: 'Workshop UX Research', booker: 'Citra Permata', unit: 'Product', attendees: 18, rooms: ['R1', 'R2'], s: 1440, e: 1560 }),
  ]
  // riwayat beberapa hari terakhir
  // [judul, pemesan, divisi, peserta, ruang, berapa hari lalu, jam, durasi menit]; booking Admin Divisi dibuat oleh admin divisinya
  const past = [
    ['Kick-off Proyek Digital', 'Arief Halim', 'Manajemen', 9, ['R1'], 1, 9, 120],
    ['Demo Produk – PT Sinar Logistik', 'Sari Anggraini', 'Sales', 6, ['R3'], 1, 10, 90],
    ['Sprint Review', 'Bima Prakoso', 'Engineering', 14, ['R1', 'R2'], 2, 14, 90],
    ['Training Onboarding', 'Dian Pertiwi', 'HR', 20, ['R6'], 3, 10, 180],
    ['Negosiasi Vendor', 'Hendra Wijaya', 'Finance', 5, ['R3'], 4, 11, 60],
    ['Brainstorming Fitur Baru', 'Gilang Saputra', 'Product', 7, ['R4'], 5, 13, 90],
    ['Design Review Infrastruktur', 'Bima Prakoso', 'Engineering', 8, ['R1'], 6, 10, 90],
    ['Audit Internal Q4', 'Hendra Wijaya', 'Finance', 6, ['R2'], 6, 13, 120],
    ['Interview Kandidat Finance Analyst', 'Dian Pertiwi', 'HR', 3, ['R5'], 7, 9, 60],
    ['Follow-up Klien Kawasan', 'Sari Anggraini', 'Sales', 5, ['R3'], 8, 14, 60],
    ['Retrospektif Sprint', 'Bima Prakoso', 'Engineering', 10, ['R4'], 9, 15, 60],
    ['Rapat Pajak Tahunan', 'Hendra Wijaya', 'Finance', 7, ['R5'], 11, 10, 90],
    ['Sosialisasi Kebijakan Cuti', 'Dian Pertiwi', 'HR', 25, ['R6'], 12, 13, 90],
    ['Review Pipeline Penjualan', 'Sari Anggraini', 'Sales', 8, ['R4'], 13, 9, 60],
  ]
  const divAdmins = new Set(['Bima Prakoso', 'Dian Pertiwi', 'Sari Anggraini', 'Hendra Wijaya'])
  for (const [title, booker, unit, attendees, rooms, daysAgo, hour, dur] of past) {
    const d = new Date(base)
    d.setDate(d.getDate() - daysAgo)
    d.setHours(hour, 0, 0, 0)
    const s = Math.round((d.getTime() - base) / 60000)
    list.push(make({ title, booker, unit, attendees, rooms, s, e: s + dur, status: 'done', in: s + 1, out: s + dur - 3, method: daysAgo % 2 ? 'QR Code' : 'Face Recognition', createdBy: divAdmins.has(booker) ? booker : undefined }))
  }
  return list.sort((a, b) => T(b.startAt) - T(a.startAt))
}

// Contoh awal: beberapa visitor yang sudah disetujui di-assign ke booking hari ini
export function seedAssign(bookings, visitors) {
  const pool = visitors.filter((v) => v.status === 'approved' || v.status === 'checked_in').map((v) => v.id)
  const give = { 'Presentasi Klien – PT Maju Bersama': pool.slice(0, 2), 'Weekly Sync Engineering': pool.slice(2, 3) }
  const staff = { 'Weekly Sync Engineering': ['U09', 'U07'], 'Presentasi Klien – PT Maju Bersama': ['U10'], 'Interview Kandidat Backend': ['U08'] }
  // booking yang sudah selesai: visitor yang berkunjung di hari yang sama (atau terdekat) dan karyawan divisinya ikut tercatat hadir
  const used = new Set(Object.values(give).flat())
  const past = visitors.filter((v) => v.checkInAt && v.checkOutAt)
  const closest = (b) => [...past].filter((v) => !used.has(v.id)).sort((x, y) => Math.abs(T(x.checkInAt) - T(b.startAt)) - Math.abs(T(y.checkInAt) - T(b.startAt)))
  return bookings.map((b) => {
    if (b.status !== 'done' || staff[b.title] || give[b.title]) return { ...b, visitorIds: give[b.title] ?? [], staffIds: staff[b.title] ?? [] }
    const vs = closest(b).slice(0, 1 + (b.attendees % 3))
    vs.forEach((v) => used.add(v.id))
    const staffIds = SEED_USERS.filter((u) => u.role === 'employee' && u.status === 'active' && u.unit === b.unit).slice(0, 2).map((u) => u.id)
    const vEntries = Object.fromEntries(vs.map((v, i) => [v.id, { roomId: b.roomIds[0], inAt: new Date(T(b.startAt) + (3 + i) * 60_000).toISOString(), method: i % 2 ? 'Face Recognition' : 'QR Code', outAt: new Date(T(b.endAt) - 5 * 60_000).toISOString(), reason: null }]))
    return { ...b, visitorIds: vs.map((v) => v.id), staffIds, vEntries }
  })
}

// Pencarian ruang meeting: nama/lantai/fasilitas ruang, kegiatan, pemesan, ID booking, atau nama visitor yang di-assign
const has = (t, ...xs) => xs.some((x) => x?.toLowerCase().includes(t))
export const matchRoom = (r, q) => has(q.trim().toLowerCase(), r.name, r.floor, ...r.facilities)
export function matchBooking(b, q, visitors) {
  const t = q.trim().toLowerCase()
  if (!t) return true
  const people = (b.visitorIds ?? []).map((id) => visitors.find((v) => v.id === id)).filter(Boolean)
  return has(t, b.title, b.bookerName, b.unit, b.id, roomNames(b.roomIds), ...people.flatMap((v) => [v.name, v.company]))
}

// Data lama (check-in tingkat booking) dikonversi ke catatan per ruang
export const normalizeBookings = (list) =>
  list.map((b) =>
    b.entries
      ? b
      : {
          ...b,
          entries: Object.fromEntries((b.checkInAt ? b.roomIds : []).map((id) => [id, { inAt: b.checkInAt, method: b.checkInMethod, outAt: b.checkOutAt, reason: b.checkOutReason ?? null }])),
        },
  )

// Awalan rute menu Ruang Meeting sesuai peran (admin dan resepsionis memakai halaman yang sama)
export const roomsBase = (role) => (role === 'admin' ? '/admin' : role === 'division_admin' ? '/divisi' : '/reception')

export const shiftDay = (key, d) => {
  const x = new Date(`${key}T12:00`)
  x.setDate(x.getDate() + d)
  return dayKey(x.toISOString())
}

// Daftar kehadiran satu booking: pemesan, visitor, dan karyawan. Satu baris per masuk-keluar; yang tidak pernah masuk satu baris "Tidak hadir".
export function attendanceOf(b, { visitors, users, staffLog }) {
  const rows = []
  const add = (kind, key, name, sub, e) => rows.push({ key: `${kind}-${key}-${rows.length}`, pid: `${kind}-${key}`, kind, name, sub, room: e ? roomById(e.roomId)?.name ?? '' : '', inAt: e?.inAt ?? null, outAt: e?.outAt ?? null, method: e?.method ?? '', outMethod: e?.outMethod ?? '', reason: e?.reason ?? '', present: !!e })
  const bookerEntries = b.roomIds.filter((r) => b.entries?.[r]).map((r) => ({ ...b.entries[r], roomId: r })).sort((x, y) => new Date(x.inAt) - new Date(y.inAt))
  if (bookerEntries.length) bookerEntries.forEach((e) => add('Pemesan', 'b', b.bookerName, b.unit, e))
  else add('Pemesan', 'b', b.bookerName, b.unit, null)
  for (const id of b.visitorIds ?? []) {
    const v = visitors.find((x) => x.id === id)
    if (!v) continue
    const es = [...(b.vLog ?? []).filter((e) => e.visitorId === id), ...(b.vEntries?.[id] ? [b.vEntries[id]] : [])].sort((x, y) => new Date(x.inAt) - new Date(y.inAt))
    if (es.length) es.forEach((e) => add('Visitor', id, v.name, v.company, e))
    else add('Visitor', id, v.name, v.company, null)
  }
  const staffIds = [...new Set([...(b.staffIds ?? []), ...staffLog.filter((e) => e.kind === 'room' && e.bookingId === b.id).map((e) => e.userId)])]
  for (const id of staffIds) {
    const u = users.find((x) => x.id === id)
    if (!u) continue
    const es = staffLog.filter((e) => e.kind === 'room' && e.bookingId === b.id && e.userId === id).sort((x, y) => new Date(x.inAt) - new Date(y.inAt))
    if (es.length) es.forEach((e) => add('Karyawan', id, u.name, u.unit || 'JIEP', e))
    else add('Karyawan', id, u.name, u.unit || 'JIEP', null)
  }
  const people = new Set(rows.map((r) => r.pid))
  const here = new Set(rows.filter((r) => r.present).map((r) => r.pid))
  return { rows, total: people.size, present: here.size }
}
