import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react'
import { ADMIN_MAIL, buildSeed, buildSeedAudit, buildSeedStaffLog, ROLE_LABEL, SEED_USERS } from './seed'
import { fmtDate, fmtTime, qrPayload, randomToken } from './utils'
import { bookingCode, buildSeedBookings, DEFAULT_ROOMS, setRooms, canCheckIn, canStaffEnterRoom, staffOpen, canVisitorEnter, visitorInside, findConflicts, isInside, normalizeBookings, roomNames, seedAssign, totalCapacity } from './rooms'

const KEY = 'ocv-state-v4'
const SESSION = 'ocv-session-v1'

const nowIso = () => new Date().toISOString()
const uid = (p) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

function initialState() {
  const visitors = buildSeed()
  return {
    visitors,
    users: SEED_USERS,
    staffLog: buildSeedStaffLog(),
    audit: buildSeedAudit(visitors),
    emails: [],
    invitations: [],
    notifications: [],
    nextVisitorNo: visitors.length + 1,
    bookings: seedAssign(buildSeedBookings(), visitors),
    rooms: DEFAULT_ROOMS.map((r) => ({ ...r, active: true })),
  }
}

// tanpa approval: visitor langsung aktif; yang sudah check-out kembali approved (tampil “Keluar”) dan bisa check-in lagi
const reopen = (v) => (v.status === 'checked_out' || v.status === 'pending' || v.status === 'rejected' ? { ...v, status: 'approved' } : v)

// data lama: lengkapi field karyawan dan tambahkan pengguna contoh yang belum ada
const mergeUsers = (saved = []) => [
  ...saved.map((u) => ({ ...SEED_USERS.find((s) => s.id === u.id), ...u })),
  ...SEED_USERS.filter((s) => !saved.some((u) => u.id === s.id)),
]

function load() {
  const s = load0()
  return { ...s, invitations: s.invitations ?? [] }
}

function load0() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      // data lama (sebelum modul ruang meeting) dilengkapi tanpa menghapus data visitor
      const rooms = saved.rooms ?? DEFAULT_ROOMS.map((r) => ({ ...r, active: true }))
      return saved.bookings ? { ...saved, visitors: (saved.visitors ?? []).map(reopen), users: mergeUsers(saved.users), staffLog: saved.staffLog ?? [], rooms, bookings: normalizeBookings(saved.bookings) } : { ...saved, visitors: (saved.visitors ?? []).map(reopen), users: mergeUsers(saved.users), staffLog: saved.staffLog ?? [], rooms, bookings: seedAssign(buildSeedBookings(), saved.visitors ?? []) }
    }
  } catch {
    /* abaikan, pakai data awal */
  }
  return initialState()
}

function loadSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION))
  } catch {
    return null
  }
}

function auditEntry(actor, action, detail) {
  return {
    id: uid('A'),
    at: nowIso(),
    user: actor?.name ?? 'Sistem',
    role: actor ? ROLE_LABEL[actor.role] : 'Sistem',
    action,
    detail,
    ip: actor?.role === 'gate' || actor?.role === 'room_gate' ? '10.10.2.10' : actor?.role === 'admin' ? '10.10.1.5' : '10.10.1.21',
  }
}

function email(kind, to, toName, subject, visitor, extra = {}) {
  return { id: uid('E'), at: nowIso(), kind, to, toName, subject, visitorId: visitor?.id ?? null, ...extra }
}

function reducer(state, action) {
  switch (action.type) {
    case 'register': {
      // visitor yang didaftarkan resepsionis/admin langsung aktif, tanpa approval
      const data = { ...action.data }
      delete data.autoApprove
      const invId = data.invitationId ?? null
      delete data.invitationId
      const { actor } = action
      const token = randomToken()
      const v = {
        id: `VIS-${String(state.nextVisitorNo).padStart(4, '0')}`,
        ...data,
        registeredAt: nowIso(),
        status: 'approved',
        token,
        qr: qrPayload(token),
        createdBy: actor.name,
        invitationId: invId,
        approvedBy: null,
        checkInAt: null,
        checkOutAt: null,
        checkInMethod: null,
        rejectReason: null,
      }
      const mail = email('visitor-qr', v.email, v.name, 'Pendaftaran kunjungan Anda – QR Code check-in', v)
      return {
        ...state,
        nextVisitorNo: state.nextVisitorNo + 1,
        visitors: [v, ...state.visitors],
        invitations: state.invitations.map((i) => (i.id === invId ? { ...i, status: 'registered', visitorId: v.id, registeredAt: nowIso(), registeredBy: actor.name } : i)),
        emails: [mail, ...state.emails],
        audit: [auditEntry(actor, invId ? 'Registrasi visitor dari tamu undangan' : 'Registrasi visitor', `${v.id} · ${v.name} (${v.company})${invId ? ` · ${invId}` : ''}`), ...state.audit],
      }
    }
    case 'invite-create': {
      const { name, email: to, note } = action.data
      const { actor } = action
      const token = randomToken()
      const inv = { id: `INV-${String(state.invitations.length + 1).padStart(4, '0')}`, name, email: to, note: note ?? '', token, qr: `INV-${token}`, status: 'invited', createdAt: nowIso(), createdBy: actor.name, visitorId: null, registeredAt: null, registeredBy: null }
      const mail = email('guest-invite', to, name, 'Undangan kunjungan ke JIEP Ecogreen – QR Code', null, { invitationId: inv.id })
      return { ...state, invitations: [inv, ...state.invitations], emails: [mail, ...state.emails], audit: [auditEntry(actor, 'Tambah tamu undangan', `${inv.id} · ${name} (${to})`), ...state.audit] }
    }
    case 'invite-resend': {
      const i = state.invitations.find((x) => x.id === action.id)
      if (!i || i.status !== 'invited') return state
      const mail = email('guest-invite', i.email, i.name, 'Undangan kunjungan ke JIEP Ecogreen – QR Code', null, { invitationId: i.id })
      return { ...state, emails: [mail, ...state.emails], audit: [auditEntry(action.actor, 'Kirim ulang undangan', `${i.id} · ${i.name}`), ...state.audit] }
    }
    case 'invite-cancel': {
      const i = state.invitations.find((x) => x.id === action.id)
      if (!i || i.status !== 'invited') return state
      return { ...state, invitations: state.invitations.map((x) => (x.id === i.id ? { ...x, status: 'cancelled' } : x)), audit: [auditEntry(action.actor, 'Batalkan tamu undangan', `${i.id} · ${i.name}`), ...state.audit] }
    }
    case 'checkin': {
      const { id, method, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v || v.status !== 'approved' || v.flag === 'blacklist') return state
      const nv = { ...v, status: 'checked_in', checkInAt: nowIso(), checkInMethod: method, checkOutAt: null, checkOutReason: null }
      const mail = email('admin-arrived', ADMIN_MAIL.email, ADMIN_MAIL.name, `${v.name} sudah tiba di lobby`, nv)
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? nv : x)),
        emails: [mail, ...state.emails],
        notifications: [
          { id: uid('N'), at: nowIso(), read: false, tone: v.flag === 'stranger' ? 'warn' : 'ok', text: v.flag === 'stranger' ? `PERHATIAN: visitor stranger ${v.name} (${v.company}) check-in via ${method}` : `${v.name} (${v.company}) telah check-in via ${method}`, visitorId: v.id },
          ...state.notifications,
        ],
        audit: [auditEntry(actor, `Check-in via ${method}`, `${v.id} · ${v.name}`), ...state.audit],
      }
    }
    case 'visitor-flag': {
      const { id, flag, reason, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v) return state
      const label = flag === 'blacklist' ? 'Blacklist' : 'Stranger'
      const nv = { ...v, flag: flag || null, flagReason: '', flagBy: flag ? actor.name : null, flagAt: flag ? nowIso() : null }
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? nv : x)),
        notifications: flag ? [{ id: uid('N'), at: nowIso(), read: false, tone: flag === 'blacklist' ? 'bad' : 'warn', text: `${v.name} ditandai ${label}${flag === 'stranger' && reason ? ` · ${reason}` : ''}`, visitorId: v.id }, ...state.notifications] : state.notifications,
        audit: [auditEntry(actor, flag ? `Tandai visitor ${label}` : 'Hapus tanda visitor', `${v.id} · ${v.name}${reason ? ` — ${reason}` : ''}`), ...state.audit],
      }
    }
    case 'blocked-attempt': {
      const { id, where, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v) return state
      return {
        ...state,
        notifications: [{ id: uid('N'), at: nowIso(), read: false, tone: 'bad', text: `Akses ditolak: ${v.name} (blacklist) mencoba masuk di ${where}`, visitorId: v.id }, ...state.notifications],
        audit: [auditEntry(actor, `Akses ditolak (blacklist) di ${where}`, `${v.id} · ${v.name}`), ...state.audit],
      }
    }
    case 'checkout': {
      const { id, reason, method, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v || v.status !== 'checked_in') return state
      // keluar dari gate utama berarti juga keluar dari ruang meeting yang masih dicatat di dalam
      const left = []
      const bookings = state.bookings.map((b) => {
        if (!visitorInside(b, id)) return b
        left.push(b)
        return { ...b, vEntries: { ...b.vEntries, [id]: { ...b.vEntries[id], outAt: nowIso(), reason: 'Check-out gate utama' } } }
      })
      return {
        ...state,
        bookings,
        visitors: state.visitors.map((x) => (x.id === id ? { ...x, status: 'approved', checkOutAt: nowIso(), checkOutReason: reason ?? null } : x)),
        audit: [
          ...left.map((b) => auditEntry(actor, `Keluar otomatis dari ruang ${roomNames([b.vEntries[id].roomId])}`, `${v.id} · ${v.name} (check-out gate utama)`)),
          auditEntry(actor, reason ? 'Check-out manual' : method ? `Check-out via ${method}` : 'Check-out', reason ? `${v.id} · ${v.name} — ${reason}` : `${v.id} · ${v.name}`),
          ...state.audit,
        ],
      }
    }
    case 'visitor-update': {
      const { id, patch, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v) return state
      const LABEL = { name: 'nama', company: 'perusahaan', phone: 'telepon', email: 'email', idNumber: 'no. identitas', photo: 'foto' }
      const changed = Object.keys(patch).filter((k) => patch[k] !== v[k]).map((k) => LABEL[k] ?? k)
      if (!changed.length) return state
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        audit: [auditEntry(actor, 'Ubah data visitor', `${v.id} · ${v.name} — ${changed.join(', ')}`), ...state.audit],
      }
    }
    case 'visitor-delete': {
      const { id, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v) return state
      return {
        ...state,
        visitors: state.visitors.filter((x) => x.id !== id),
        bookings: state.bookings.map((b) => ((b.visitorIds ?? []).includes(id) ? { ...b, visitorIds: b.visitorIds.filter((x) => x !== id) } : b)),
        emails: state.emails.filter((e) => e.visitorId !== id),
        audit: [auditEntry(actor, 'Hapus visitor', `${v.id} · ${v.name} (${v.company})`), ...state.audit],
      }
    }
    case 'user-save': {
      const { actor } = action
      const rfid = (action.user.rfid ?? '').trim().toUpperCase()
      // satu kartu RFID hanya untuk satu orang
      if (rfid && state.users.some((u) => u.id !== action.user.id && (u.rfid ?? '').toUpperCase() === rfid)) return state
      const user = { ...action.user, rfid, token: action.user.token ?? randomToken() }
      const exists = state.users.some((u) => u.id === user.id)
      return {
        ...state,
        users: exists ? state.users.map((u) => (u.id === user.id ? { ...u, ...user } : u)) : [{ ...user, id: uid('U'), lastLogin: null }, ...state.users],
        audit: [auditEntry(actor, exists ? 'Ubah user' : 'Tambah user', `${user.name} (${ROLE_LABEL[user.role]})`), ...state.audit],
      }
    }
    case 'user-toggle': {
      const { id, actor } = action
      const u = state.users.find((x) => x.id === id)
      if (!u) return state
      const status = u.status === 'active' ? 'inactive' : 'active'
      return {
        ...state,
        users: state.users.map((x) => (x.id === id ? { ...x, status } : x)),
        audit: [auditEntry(actor, status === 'active' ? 'Aktifkan user' : 'Nonaktifkan user', u.name), ...state.audit],
      }
    }
    case 'room-book': {
      const { data, actor } = action
      const token = randomToken()
      const no = state.bookings.reduce((m, b) => Math.max(m, Number(b.id.slice(3))), 0) + 1
      const b = {
        id: `BK-${String(no).padStart(4, '0')}`,
        visitorIds: [],
        staffIds: [],
        ...data,
        status: 'booked',
        token,
        qr: bookingCode(token),
        createdBy: actor.name,
        createdAt: nowIso(),
        checkInAt: null,
        checkInMethod: null,
        checkOutAt: null,
        checkOutReason: null,
        entries: {},
      }
      const mail = email('room-booked', b.bookerEmail, b.bookerName, `Booking ruang meeting dikonfirmasi: ${b.title}`, null, { bookingId: b.id })
      return {
        ...state,
        bookings: [b, ...state.bookings],
        emails: [mail, ...state.emails],
        notifications: [{ id: uid('N'), at: nowIso(), read: false, tone: 'info', text: `Booking ruang baru: ${b.title} (${roomNames(b.roomIds)}) ${fmtTime(b.startAt)}`, bookingId: b.id }, ...state.notifications],
        audit: [auditEntry(actor, 'Booking ruang meeting', `${b.id} · ${b.title} — ${roomNames(b.roomIds)}, ${fmtDate(b.startAt)} ${fmtTime(b.startAt)}–${fmtTime(b.endAt)}`), ...state.audit],
      }
    }
    case 'room-master-save': {
      const { room, actor } = action
      const exists = state.rooms.some((r) => r.id === room.id)
      const id = exists ? room.id : `R${state.rooms.reduce((m, r) => Math.max(m, Number(r.id.slice(1)) || 0), 0) + 1}`
      const next = { active: true, ...room, id }
      return {
        ...state,
        rooms: exists ? state.rooms.map((r) => (r.id === id ? { ...r, ...next } : r)) : [...state.rooms, next],
        audit: [auditEntry(actor, exists ? 'Ubah master ruang' : 'Tambah master ruang', `${next.name} · ${next.floor} · kapasitas ${next.capacity}`), ...state.audit],
      }
    }
    case 'room-master-toggle': {
      const { id, actor } = action
      const r = state.rooms.find((x) => x.id === id)
      if (!r) return state
      const active = r.active === false
      return {
        ...state,
        rooms: state.rooms.map((x) => (x.id === id ? { ...x, active } : x)),
        audit: [auditEntry(actor, active ? 'Aktifkan ruang' : 'Nonaktifkan ruang', r.name), ...state.audit],
      }
    }
    case 'room-master-delete': {
      const { id, actor } = action
      const r = state.rooms.find((x) => x.id === id)
      // ruang yang pernah dipakai booking tidak boleh dihapus (cukup dinonaktifkan) agar riwayat tetap utuh
      if (!r || state.bookings.some((b) => b.roomIds.includes(id))) return state
      return { ...state, rooms: state.rooms.filter((x) => x.id !== id), audit: [auditEntry(actor, 'Hapus master ruang', r.name), ...state.audit] }
    }
    case 'room-update': {
      const { id, patch, actor } = action
      const b = state.bookings.find((x) => x.id === id)
      if (!b || (b.status !== 'booked' && b.status !== 'in_use')) return state
      const p = { ...patch }
      // sudah ada yang check-in: ruang dan jam mulai terkunci agar catatan masuk-keluar tetap benar
      if (Object.keys(b.entries ?? {}).length) {
        delete p.roomIds
        delete p.startAt
      }
      const next = { ...b, ...p }
      if (new Date(next.endAt) <= new Date(next.startAt)) return state
      if (findConflicts(state.bookings, next.roomIds, next.startAt, next.endAt, id).length) return state
      if ((next.visitorIds ?? []).length + (next.staffIds ?? []).length > totalCapacity(next.roomIds)) return state
      const LABEL = { title: 'kegiatan', bookerName: 'pemesan', bookerEmail: 'email', unit: 'divisi', attendees: 'peserta', note: 'catatan', roomIds: 'ruang', startAt: 'jam mulai', endAt: 'jam selesai', visitorIds: 'visitor', staffIds: 'karyawan' }
      const changed = Object.keys(p).filter((k) => JSON.stringify(p[k]) !== JSON.stringify(b[k])).map((k) => LABEL[k] ?? k)
      if (!changed.length) return state
      return {
        ...state,
        bookings: state.bookings.map((x) => (x.id === id ? next : x)),
        audit: [auditEntry(actor, 'Ubah booking ruang', `${b.id} · ${b.title} — ${changed.join(', ')}`), ...state.audit],
      }
    }
    case 'room-cancel': {
      const { id, actor } = action
      const b = state.bookings.find((x) => x.id === id)
      if (!b || b.status !== 'booked') return state
      return {
        ...state,
        bookings: state.bookings.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)),
        audit: [auditEntry(actor, 'Batalkan booking ruang', `${b.id} · ${b.title}`), ...state.audit],
      }
    }
    case 'room-checkin': {
      const { id, roomId, method, actor } = action
      const b = state.bookings.find((x) => x.id === id)
      // aturan jam & ruang ditegakkan juga di sini, bukan hanya di tombol/gate
      if (!b || !canCheckIn(b, Date.now(), roomId).ok) return state
      const rn = roomNames([roomId])
      const nb = { ...b, status: 'in_use', checkInAt: b.checkInAt ?? nowIso(), checkInMethod: b.checkInMethod ?? method, entries: { ...b.entries, [roomId]: { inAt: nowIso(), method, outAt: null, reason: null } } }
      return {
        ...state,
        bookings: state.bookings.map((x) => (x.id === id ? nb : x)),
        notifications: [{ id: uid('N'), at: nowIso(), read: false, tone: 'ok', text: `${b.title} check-in di ${rn} via ${method}`, bookingId: b.id }, ...state.notifications],
        audit: [auditEntry(actor, `Check-in ruang ${rn} via ${method}`, `${b.id} · ${b.title}`), ...state.audit],
      }
    }
    case 'room-checkout': {
      const { id, roomId, reason, method, actor } = action
      const b = state.bookings.find((x) => x.id === id)
      if (!b || !isInside(b, roomId)) return state
      const rn = roomNames([roomId])
      const entries = { ...b.entries, [roomId]: { ...b.entries[roomId], outAt: nowIso(), reason: reason ?? null } }
      const allOut = b.roomIds.every((r) => entries[r]?.outAt)
      // visitor yang masih di ruang itu ikut dicatat keluar
      const vEntries = Object.fromEntries(Object.entries(b.vEntries ?? {}).map(([k, e]) => [k, e.roomId === roomId && !e.outAt ? { ...e, outAt: nowIso(), reason: 'Ruang di-check-out' } : e]))
      const nb = { ...b, entries, vEntries, ...(allOut ? { status: 'done', checkOutAt: nowIso(), checkOutReason: reason ?? null } : {}) }
      return {
        ...state,
        bookings: state.bookings.map((x) => (x.id === id ? nb : x)),
        audit: [
          auditEntry(actor, reason ? `Check-out ruang ${rn} manual` : `Check-out ruang ${rn} via ${method}`, `${b.id} · ${b.title}${reason ? ` (${reason})` : ''}`),
          ...state.audit,
        ],
      }
    }
    case 'room-visitor-in': {
      const { id, roomId, visitorId, method, actor } = action
      const b = state.bookings.find((x) => x.id === id)
      const v = state.visitors.find((x) => x.id === visitorId)
      if (!b || !canVisitorEnter(b, v, Date.now(), roomId).ok) return state
      const rn = roomNames([roomId])
      // masuk ulang: catatan sebelumnya diarsipkan agar tidak tertimpa
      const prev = b.vEntries?.[visitorId]
      const vLog = prev ? [...(b.vLog ?? []), { ...prev, visitorId }] : b.vLog ?? []
      const nb = { ...b, status: 'in_use', vLog, vEntries: { ...b.vEntries, [visitorId]: { roomId, inAt: nowIso(), method, outAt: null, reason: null } } }
      return {
        ...state,
        bookings: state.bookings.map((x) => (x.id === id ? nb : x)),
        notifications: [{ id: uid('N'), at: nowIso(), read: false, tone: v.flag === 'stranger' ? 'warn' : 'ok', text: `${v.flag === 'stranger' ? 'PERHATIAN: visitor stranger ' : ''}${v.name} masuk ruang ${rn} (${b.title}) via ${method}`, bookingId: b.id }, ...state.notifications],
        audit: [auditEntry(actor, `Visitor check-in ruang ${rn} via ${method}`, `${b.id} · ${v.id} · ${v.name}`), ...state.audit],
      }
    }
    case 'room-visitor-out': {
      const { id, visitorId, reason, method, actor } = action
      const b = state.bookings.find((x) => x.id === id)
      const v = state.visitors.find((x) => x.id === visitorId)
      if (!b || !v || !visitorInside(b, visitorId)) return state
      const rn = roomNames([b.vEntries[visitorId].roomId])
      const nb = { ...b, vEntries: { ...b.vEntries, [visitorId]: { ...b.vEntries[visitorId], outAt: nowIso(), reason: reason ?? null } } }
      return {
        ...state,
        bookings: state.bookings.map((x) => (x.id === id ? nb : x)),
        audit: [auditEntry(actor, reason ? `Visitor check-out ruang ${rn} manual` : `Visitor check-out ruang ${rn} via ${method}`, `${b.id} · ${v.id} · ${v.name}${reason ? ` (${reason})` : ''}`), ...state.audit],
      }
    }
    case 'staff-lobby-in': {
      const { userId, method, actor } = action
      const u = state.users.find((x) => x.id === userId)
      if (!u || u.status !== 'active' || staffOpen(state.staffLog, userId, 'lobby')) return state
      return {
        ...state,
        staffLog: [{ id: uid('SL'), userId, kind: 'lobby', roomId: null, bookingId: null, inAt: nowIso(), outAt: null, method, outMethod: null }, ...state.staffLog],
        audit: [auditEntry(actor, `Karyawan check-in kantor via ${method}`, `${u.employeeId || u.id} · ${u.name}`), ...state.audit],
      }
    }
    case 'staff-lobby-out': {
      const { userId, method, actor } = action
      const u = state.users.find((x) => x.id === userId)
      if (!u || !staffOpen(state.staffLog, userId, 'lobby')) return state
      // keluar lobby berarti juga keluar dari ruang yang masih tercatat
      return {
        ...state,
        staffLog: state.staffLog.map((e) => (e.userId === userId && !e.outAt ? { ...e, outAt: nowIso(), outMethod: e.kind === 'room' && e.outMethod === null ? 'Check-out lobby' : method } : e)),
        audit: [auditEntry(actor, `Karyawan check-out kantor via ${method}`, `${u.employeeId || u.id} · ${u.name}`), ...state.audit],
      }
    }
    case 'staff-room-in': {
      const { userId, roomId, method, actor } = action
      const u = state.users.find((x) => x.id === userId)
      const g = canStaffEnterRoom({ user: u, log: state.staffLog, bookings: state.bookings, roomId })
      if (!g.ok) return state
      const rn = roomNames([roomId])
      return {
        ...state,
        staffLog: [{ id: uid('SL'), userId, kind: 'room', roomId, bookingId: g.booking.id, inAt: nowIso(), outAt: null, method, outMethod: null }, ...state.staffLog],
        audit: [auditEntry(actor, `Karyawan check-in ruang ${rn} via ${method}`, `${u.employeeId || u.id} · ${u.name} (${g.booking.title})`), ...state.audit],
      }
    }
    case 'staff-room-out': {
      const { userId, method, actor } = action
      const u = state.users.find((x) => x.id === userId)
      const cur = staffOpen(state.staffLog, userId, 'room')
      if (!u || !cur) return state
      return {
        ...state,
        staffLog: state.staffLog.map((e) => (e.id === cur.id ? { ...e, outAt: nowIso(), outMethod: method } : e)),
        audit: [auditEntry(actor, `Karyawan check-out ruang ${roomNames([cur.roomId])} via ${method}`, `${u.employeeId || u.id} · ${u.name}`), ...state.audit],
      }
    }
    case 'audit-log':
      return { ...state, audit: [auditEntry(action.actor, action.name, action.detail), ...state.audit] }
    case 'login-log':
      return { ...state, audit: [auditEntry(action.actor, 'Login', `Masuk sebagai ${ROLE_LABEL[action.actor.role]}`), ...state.audit] }
    case 'notif-read':
      return { ...state, notifications: state.notifications.map((n) => ({ ...n, read: true })) }
    case 'reset':
      return initialState()
    default:
      return state
  }
}

const Ctx = createContext(null)

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  // daftar ruang dibaca helper di lib/rooms; sinkronkan sebelum anak-anak dirender
  useMemo(() => setRooms(state.rooms), [state.rooms])
  const [session, setSessionState] = useReducer((_, s) => s, undefined, loadSession)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* penyimpanan penuh (mis. banyak foto) - demo tetap jalan */
    }
  }, [state])

  const login = useCallback((role) => {
    const u = SEED_USERS.find((x) => x.role === role && x.status === 'active')
    const s = { id: u.id, name: u.name, role: u.role, email: u.email }
    try {
      sessionStorage.setItem(SESSION, JSON.stringify(s))
    } catch {
      /* abaikan */
    }
    setSessionState(s)
    dispatch({ type: 'login-log', actor: s })
    return s
  }, [])

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(SESSION)
    } catch {
      /* abaikan */
    }
    setSessionState(null)
  }, [])

  const api = useMemo(
    () => ({
      state,
      session,
      login,
      logout,
      register: (data) => dispatch({ type: 'register', data, actor: session }),
      flagVisitor: (id, flag, reason) => dispatch({ type: 'visitor-flag', id, flag, reason, actor: session }),
      blockedAttempt: (id, where) => dispatch({ type: 'blocked-attempt', id, where, actor: session }),
      invite: (data) => dispatch({ type: 'invite-create', data, actor: session }),
      resendInvite: (id) => dispatch({ type: 'invite-resend', id, actor: session }),
      cancelInvite: (id) => dispatch({ type: 'invite-cancel', id, actor: session }),
      checkIn: (id, method) => dispatch({ type: 'checkin', id, method, actor: session }),
      checkOut: (id, reason, method) => dispatch({ type: 'checkout', id, reason, method, actor: session }),
      updateVisitor: (id, patch) => dispatch({ type: 'visitor-update', id, patch, actor: session }),
      deleteVisitor: (id) => dispatch({ type: 'visitor-delete', id, actor: session }),
      staffLobbyIn: (userId, method) => dispatch({ type: 'staff-lobby-in', userId, method, actor: session }),
      staffLobbyOut: (userId, method) => dispatch({ type: 'staff-lobby-out', userId, method, actor: session }),
      staffRoomIn: (userId, roomId, method) => dispatch({ type: 'staff-room-in', userId, roomId, method, actor: session }),
      staffRoomOut: (userId, method) => dispatch({ type: 'staff-room-out', userId, method, actor: session }),
      saveUser: (user) => dispatch({ type: 'user-save', user, actor: session }),
      toggleUser: (id) => dispatch({ type: 'user-toggle', id, actor: session }),
      bookRoom: (data) => dispatch({ type: 'room-book', data, actor: session }),
      saveRoom: (room) => dispatch({ type: 'room-master-save', room, actor: session }),
      toggleRoom: (id) => dispatch({ type: 'room-master-toggle', id, actor: session }),
      deleteRoom: (id) => dispatch({ type: 'room-master-delete', id, actor: session }),
      updateBooking: (id, patch) => dispatch({ type: 'room-update', id, patch, actor: session }),
      cancelRoom: (id) => dispatch({ type: 'room-cancel', id, actor: session }),
      roomCheckIn: (id, roomId, method) => dispatch({ type: 'room-checkin', id, roomId, method, actor: session }),
      roomCheckOut: (id, roomId, reason, method) => dispatch({ type: 'room-checkout', id, roomId, reason, method, actor: session }),
      roomVisitorIn: (id, roomId, visitorId, method) => dispatch({ type: 'room-visitor-in', id, roomId, visitorId, method, actor: session }),
      roomVisitorOut: (id, visitorId, reason, method) => dispatch({ type: 'room-visitor-out', id, visitorId, reason, method, actor: session }),
      logAudit: (name, detail) => dispatch({ type: 'audit-log', name, detail, actor: session }),
      readNotifications: () => dispatch({ type: 'notif-read' }),
      resetDemo: () => dispatch({ type: 'reset' }),
    }),
    [state, session, login, logout],
  )

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export const useStore = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore harus di dalam StoreProvider')
  return v
}
