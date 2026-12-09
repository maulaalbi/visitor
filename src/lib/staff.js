import { roomById } from './rooms'
import { dayKey, fmtTime } from './utils'

// Satu baris per karyawan per tanggal: catatan lobby dan ruang meeting pada tanggal itu.
export function staffDays(log, users, { from, to, q = '' } = {}) {
  const t = q.trim().toLowerCase()
  const map = new Map()
  for (const e of log) {
    const day = dayKey(e.inAt)
    if ((from && day < from) || (to && day > to)) continue
    const u = users.find((x) => x.id === e.userId)
    if (!u) continue
    if (t && ![u.name, u.employeeId, u.unit, u.position].some((x) => x?.toLowerCase().includes(t))) continue
    const key = `${u.id}|${day}`
    if (!map.has(key)) map.set(key, { key, user: u, day, lobby: [], rooms: [] })
    map.get(key)[e.kind === 'lobby' ? 'lobby' : 'rooms'].push(e)
  }
  const rows = [...map.values()]
  for (const r of rows) {
    r.lobby.sort((a, b) => new Date(a.inAt) - new Date(b.inAt))
    r.rooms.sort((a, b) => new Date(a.inAt) - new Date(b.inAt))
  }
  return rows.sort((a, b) => (a.day === b.day ? a.user.name.localeCompare(b.user.name, 'id') : b.day.localeCompare(a.day)))
}

export const span = (e) => `${fmtTime(e.inAt)}–${e.outAt ? fmtTime(e.outAt) : 'di dalam'}`
export const lobbyText = (r) => r.lobby.map(span).join('; ') || '-'
export const roomsText = (r) => r.rooms.map((e) => `${roomById(e.roomId)?.name ?? e.roomId} ${span(e)}`).join('; ') || '-'
export const methodsText = (r) => [...new Set(r.lobby.flatMap((e) => [e.method, e.outMethod]).concat(r.rooms.flatMap((e) => [e.method, e.outMethod])).filter(Boolean))].join(', ') || '-'

export const STAFF_HEAD = ['ID Karyawan', 'Nama', 'Divisi', 'Tanggal', 'Kantor (masuk–keluar)', 'Ruang meeting', 'Metode']
export const staffRow = (r, fmtDate) => [r.user.employeeId || r.user.id, r.user.name, r.user.unit || '-', fmtDate(`${r.day}T12:00`), lobbyText(r), roomsText(r), methodsText(r)]
