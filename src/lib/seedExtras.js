import { ROLE_LABEL, SEED_USERS } from './seed'
import { roomNames } from './rooms'
import { dayKey } from './utils'

const T = (iso) => new Date(iso).getTime()
const iso = (ms) => new Date(ms).toISOString()

// Data contoh turunan dari booking: log karyawan (lobby + ruang), email, dan audit per divisi.
// Ikut terbawa setiap kali data demo dibuat ulang (termasuk saat pertama dibuka di Vercel).
export function buildSeedExtras(bookings, visitors) {
  const staffLog = []
  const emails = []
  const audit = []
  const seenLobby = new Set()
  const roleOf = (name) => {
    const u = SEED_USERS.find((x) => x.name === name)
    return u ? ROLE_LABEL[u.role] : 'Resepsionis'
  }

  for (const b of bookings) {
    // email konfirmasi booking ke pemesan
    emails.push({ id: `EMB${b.id.slice(3)}`, at: b.createdAt, kind: 'room-booked', to: b.bookerEmail, toName: b.bookerName, subject: `Booking ruang meeting dikonfirmasi: ${b.title}`, visitorId: null, bookingId: b.id })
    audit.push({ at: b.createdAt, user: b.createdBy, role: roleOf(b.createdBy), action: 'Booking ruang meeting', detail: `${b.id} · ${b.title} (${roomNames(b.roomIds)})`, ip: '10.10.1.30' })
    if (b.checkInAt) audit.push({ at: b.checkInAt, user: 'Gate Ruang Meeting', role: 'Gate Ruang Meeting', action: `Check-in ruang via ${b.checkInMethod}`, detail: `${b.id} · ${b.bookerName}`, ip: '10.10.2.10' })

    if (b.status !== 'done') continue
    // karyawan yang ikut booking yang sudah selesai: masuk kantor pagi, masuk-keluar ruang sesuai jadwal
    ;(b.staffIds ?? []).forEach((uid, i) => {
      const day = dayKey(b.startAt)
      const key = `${uid}|${day}`
      if (!seenLobby.has(key)) {
        seenLobby.add(key)
        const d = new Date(`${day}T07:50:00`)
        // hari ini: yang jam pulangnya belum lewat masih tercatat di kantor
        const out = new Date(`${day}T17:05:00`).getTime() + i * 4 * 60_000
        staffLog.push({ id: `SLL${staffLog.length + 1}`, userId: uid, kind: 'lobby', roomId: null, bookingId: null, inAt: iso(d.getTime() + i * 7 * 60_000), outAt: out <= Date.now() ? iso(out) : null, method: 'Kartu RFID', outMethod: out <= Date.now() ? 'Kartu RFID' : null })
      }
      staffLog.push({ id: `SLR${staffLog.length + 1}`, userId: uid, kind: 'room', roomId: b.roomIds[0], bookingId: b.id, inAt: iso(T(b.startAt) + (2 + i) * 60_000), outAt: iso(T(b.endAt) - 2 * 60_000), method: i % 2 ? 'QR Code' : 'Kartu RFID', outMethod: 'Kartu RFID' })
    })
    // visitor peserta: email QR dan catatan masuk ruang
    for (const vid of b.visitorIds ?? []) {
      const v = visitors.find((x) => x.id === vid)
      if (!v) continue
      emails.push({ id: `EMV${vid.slice(4)}${b.id.slice(3)}`, at: v.registeredAt, kind: 'visitor-qr', to: v.email, toName: v.name, subject: 'Pendaftaran kunjungan Anda – QR Code check-in', visitorId: v.id })
      const e = b.vEntries?.[vid]
      if (e) audit.push({ at: e.inAt, user: 'Gate Ruang Meeting', role: 'Gate Ruang Meeting', action: `Visitor check-in ruang ${roomNames([e.roomId])} via ${e.method}`, detail: `${b.id} · ${v.id} · ${v.name}`, ip: '10.10.2.10' })
    }
  }
  emails.sort((a, b) => T(b.at) - T(a.at))
  return { staffLog, emails, audit }
}

// Gabungkan audit contoh lalu urutkan terbaru di atas dengan ID berurutan
export const mergeAudit = (...lists) => {
  const rows = lists.flat().sort((a, b) => T(b.at) - T(a.at))
  return rows.map((r, i) => ({ ...r, id: `A${String(rows.length - i).padStart(5, '0')}` }))
}
