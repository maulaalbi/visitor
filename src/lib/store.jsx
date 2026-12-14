import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react'
import { buildSeedExtras, mergeAudit } from './seedExtras'
import { ADMIN_MAIL, buildSeed, buildSeedAudit, buildSeedStaffLog, ROLE_LABEL, SEED_USERS } from './seed'
import { fmtDate, fmtTime, qrPayload, randomToken } from './utils'
import { bookingCode, buildSeedBookings, DEFAULT_ROOMS, setRooms, canCheckIn, canStaffEnterRoom, staffOpen, canVisitorEnter, visitorInside, findConflicts, isInside, normalizeBookings, roomNames, seedAssign, totalCapacity } from './rooms'

const KEY = 'ocv-state-v4'
const SESSION = 'ocv-session-v1'

const nowIso = () => new Date().toISOString()
const uid = (p) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

function initialState() {
  const visitors = buildSeed()
  const bookings = seedAssign(buildSeedBookings(), visitors)
  const extra = buildSeedExtras(bookings, visitors)
  return {
    visitors,
    users: SEED_USERS,
    staffLog: [...buildSeedStaffLog(), ...extra.staffLog],
    audit: mergeAudit(buildSeedAudit(visitors), extra.audit),
    emails: extra.emails,
    invitations: [],
    wa: [],
    notifications: [],
    nextVisitorNo: visitors.length + 1,
    bookings,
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
  // QR undangan memakai format QR visitor (OCV-) supaya satu QR dipakai dari undangan sampai check-in
  return { ...s, invitations: (s.invitations ?? []).map((i) => ({ ...i, qr: qrPayload(i.token) })), wa: s.wa ?? [] }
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

// Pesan WhatsApp (simulasi blast WA); disimpan seperti email supaya bisa dipratinjau
function waMsg(kind, to, toName, extra = {}) {
  return { id: uid('W'), at: nowIso(), kind, to, toName, ...extra }
}

// Buat undangan tamu (dari menu Tamu Undangan atau dari form booking): QR dikirim ke email dan, bila ada nomor, ke WhatsApp.
function addInvites(state, guests, actor, booking = null) {
  let no = state.invitations.reduce((m, i) => Math.max(m, Number(i.id.slice(4)) || 0), 0)
  const invitations = []
  const emails = []
  const wa = []
  const audit = []
  for (const g of guests) {
    const token = randomToken()
    const inv = {
      id: `INV-${String(++no).padStart(4, '0')}`, name: g.name, email: g.email, phone: g.phone ?? '', note: g.note ?? (booking ? booking.title : ''), token, qr: qrPayload(token), status: 'invited',
      bookingId: booking?.id ?? null, unit: booking?.unit ?? null, createdAt: nowIso(), createdBy: actor.name, visitorId: null, registeredAt: null, registeredBy: null,
    }
    invitations.push(inv)
    emails.push(email('guest-invite', inv.email, inv.name, booking ? `Undangan kegiatan ${booking.title} – QR Code` : 'Undangan kunjungan ke JIEP Ecogreen – QR Code', null, { invitationId: inv.id, bookingId: inv.bookingId }))
    if (inv.phone) wa.push(waMsg('guest-invite', inv.phone, inv.name, { invitationId: inv.id, bookingId: inv.bookingId }))
    audit.push(auditEntry(actor, booking ? 'Undang tamu dari booking' : 'Tambah tamu undangan', `${inv.id} · ${inv.name} (${inv.email}${inv.phone ? `, WA ${inv.phone}` : ''})${booking ? ` · ${booking.id}` : ''}`))
  }
  return {
    ...state,
    invitations: [...invitations.reverse(), ...state.invitations],
    emails: [...emails.reverse(), ...state.emails],
    wa: [...wa.reverse(), ...state.wa],
    audit: [...audit.reverse(), ...state.audit],
  }
}

// Beri tahu visitor dan karyawan yang dipilih sebagai peserta booking: email info kegiatan
// (visitor sekaligus QR visitor-nya) dan WhatsApp pengingat cek email bila nomornya ada.
function notifyParticipants(state, booking, visitorIds = [], staffIds = []) {
  const emails = []
  const wa = []
  for (const id of visitorIds) {
    const v = state.visitors.find((x) => x.id === id)
    if (!v) continue
    if (v.email) emails.push(email('meeting-invite', v.email, v.name, `Undangan kegiatan ${booking.title} – QR Code`, v, { bookingId: booking.id }))
    if (v.phone) wa.push(waMsg('meeting-invite', v.phone, v.name, { visitorId: v.id, bookingId: booking.id }))
  }
  for (const id of staffIds) {
    const u = state.users.find((x) => x.id === id)
    if (!u) continue
    if (u.email) emails.push(email('meeting-staff', u.email, u.name, `Jadwal kegiatan ${booking.title}`, null, { userId: u.id, bookingId: booking.id }))
    if (u.phone) wa.push(waMsg('meeting-staff', u.phone, u.name, { userId: u.id, bookingId: booking.id }))
  }
  if (!emails.length && !wa.length) return state
  return { ...state, emails: [...emails.reverse(), ...state.emails], wa: [...wa.reverse(), ...state.wa] }
}

// Admin Divisi hanya boleh membuat, mengubah, dan membatalkan booking divisinya; aksi ubah data lain ditolak.
const DIVISION_ALLOWED = new Set(['room-book', 'room-update', 'room-cancel', 'notif-read', 'login-log'])

// Data yang terlihat oleh Admin Divisi: visitor di booking divisinya, karyawan divisinya, dan catatannya. Jadwal ruang tetap utuh agar bentrok terdeteksi.
// Daftar lengkap (allVisitors, allUsers, allStaffLog) dipakai untuk memilih peserta booking dari divisi mana pun.
function scopeState(state, unit) {
  const own = state.bookings.filter((b) => b.unit === unit)
  const vIds = new Set(own.flatMap((b) => b.visitorIds ?? []))
  const visitors = state.visitors.filter((v) => vIds.has(v.id))
  const users = state.users.filter((u) => u.unit === unit)
  const uSet = new Set(users.map((u) => u.id))
  const vSet = new Set(visitors.map((v) => v.id))
  const bSet = new Set(own.map((b) => b.id))
  const names = new Set(users.map((u) => u.name))
  return {
    ...state,
    visitors,
    users,
    staffLog: state.staffLog.filter((e) => uSet.has(e.userId)),
    notifications: state.notifications.filter((n) => (n.visitorId && vSet.has(n.visitorId)) || (n.bookingId && bSet.has(n.bookingId))),
    // email yang menyangkut visitor atau booking divisi ini
    emails: state.emails.filter((m) => (m.visitorId && vSet.has(m.visitorId)) || (m.bookingId && bSet.has(m.bookingId))),
    // audit: dilakukan oleh orang divisi ini, atau menyebut visitor/booking divisi ini
    audit: state.audit.filter((a) => names.has(a.user) || (a.detail?.match(/(VIS|BK)-\d+/g) ?? []).some((id) => vSet.has(id) || bSet.has(id))),
    invitations: state.invitations.filter((i) => i.bookingId && bSet.has(i.bookingId)),
    wa: state.wa.filter((m) => m.bookingId && bSet.has(m.bookingId)),
    allVisitors: state.visitors,
    allUsers: state.users,
    allStaffLog: state.staffLog,
  }
}

function reducer(state, action) {
  // Resepsionis hanya boleh mengubah data visitor bertanda stranger dan hanya mematikan penanda stranger
  if (action.actor?.role === 'receptionist' && (action.type === 'visitor-update' || action.type === 'visitor-flag' || action.type === 'visitor-delete')) {
    const t = state.visitors.find((x) => x.id === action.id)
    if (action.type === 'visitor-delete' || t?.flag !== 'stranger') return state
    if (action.type === 'visitor-flag' && action.flag) return state
  }
  // Resepsionis tidak boleh membuat, mengubah, atau membatalkan booking ruang
  if (action.actor?.role === 'receptionist' && (action.type === 'room-book' || action.type === 'room-update' || action.type === 'room-cancel')) return state
  if (action.actor?.role === 'division_admin') {
    if (!DIVISION_ALLOWED.has(action.type)) return state
    if (action.type === 'room-update' || action.type === 'room-cancel') {
      if (state.bookings.find((b) => b.id === action.id)?.unit !== action.actor.unit) return state
      if (action.patch) action = { ...action, patch: { ...action.patch, unit: action.actor.unit } }
    }
  }
  switch (action.type) {
    case 'register': {
      // visitor yang didaftarkan resepsionis/admin langsung aktif, tanpa approval
      const data = { ...action.data }
      delete data.autoApprove
      const invId = data.invitationId ?? null
      delete data.invitationId
      const { actor } = action
      // tamu undangan memakai token dari undangan: QR di email undangan langsung jadi QR check-in
      const inv = invId ? state.invitations.find((i) => i.id === invId) : null
      const token = inv?.token ?? randomToken()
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
      // tamu undangan dari booking otomatis menjadi peserta booking tersebut
      const joinB = inv?.bookingId && state.bookings.find((b) => b.id === inv.bookingId && (b.status === 'booked' || b.status === 'in_use'))
      return {
        ...state,
        nextVisitorNo: state.nextVisitorNo + 1,
        visitors: [v, ...state.visitors],
        bookings: joinB ? state.bookings.map((b) => (b.id === joinB.id ? { ...b, visitorIds: [...(b.visitorIds ?? []), v.id] } : b)) : state.bookings,
        invitations: state.invitations.map((i) => (i.id === invId ? { ...i, status: 'registered', visitorId: v.id, registeredAt: nowIso(), registeredBy: actor.name } : i)),
        emails: inv ? state.emails : [mail, ...state.emails],
        audit: [auditEntry(actor, invId ? 'Registrasi visitor dari tamu undangan' : 'Registrasi visitor', `${v.id} · ${v.name} (${v.company})${invId ? ` · ${invId}` : ''}`), ...state.audit],
      }
    }
    case 'invite-create': {
      return addInvites(state, [{ ...action.data, note: action.data.note ?? '' }], action.actor)
    }
    case 'invite-resend': {
      const i = state.invitations.find((x) => x.id === action.id)
      if (!i || i.status !== 'invited') return state
      const mail = email('guest-invite', i.email, i.name, 'Undangan kunjungan ke JIEP Ecogreen – QR Code', null, { invitationId: i.id, bookingId: i.bookingId ?? null })
      const chat = i.phone ? [waMsg('guest-invite', i.phone, i.name, { invitationId: i.id, bookingId: i.bookingId ?? null })] : []
      return { ...state, emails: [mail, ...state.emails], wa: [...chat, ...state.wa], audit: [auditEntry(action.actor, 'Kirim ulang undangan', `${i.id} · ${i.name}`), ...state.audit] }
    }
    case 'invite-cancel': {
      const i = state.invitations.find((x) => x.id === action.id)
      if (!i || i.status !== 'invited') return state
      return { ...state, invitations: state.invitations.map((x) => (x.id === i.id ? { ...x, status: 'cancelled' } : x)), audit: [auditEntry(action.actor, 'Batalkan tamu undangan', `${i.id} · ${i.name}`), ...state.audit] }
    }
    case 'checkin': {
      const { id, method, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v || v.status !== 'approved' || v.flag) return state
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
      const nv = { ...v, flag: flag || null, flagReason: '', flagBy: flag ? actor.name : null, flagAt: flag ? nowIso() : null, verifyRequestAt: null }
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? nv : x)),
        notifications: flag ? [{ id: uid('N'), at: nowIso(), read: false, tone: flag === 'blacklist' ? 'bad' : 'warn', text: `${v.name} ditandai ${label}${flag === 'stranger' && reason ? ` · ${reason}` : ''}`, visitorId: v.id }, ...state.notifications] : state.notifications,
        audit: [auditEntry(actor, flag ? `Tandai visitor ${label}` : v.flag === 'stranger' ? 'Verifikasi stranger (penanda dihapus)' : 'Hapus tanda visitor', `${v.id} · ${v.name}${reason ? ` — ${reason}` : ''}`), ...state.audit],
      }
    }
    case 'blocked-attempt': {
      const { id, where, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v) return state
      // stranger: dicatat menunggu verifikasi resepsionis
      const stranger = v.flag === 'stranger'
      return {
        ...state,
        visitors: stranger ? state.visitors.map((x) => (x.id === id ? { ...x, verifyRequestAt: nowIso() } : x)) : state.visitors,
        notifications: [{ id: uid('N'), at: nowIso(), read: false, tone: stranger ? 'warn' : 'bad', text: stranger ? `Perlu verifikasi: ${v.name} (stranger) mencoba masuk di ${where}` : `Akses ditolak: ${v.name} (blacklist) mencoba masuk di ${where}`, visitorId: v.id }, ...state.notifications],
        audit: [auditEntry(actor, stranger ? `Stranger ditahan untuk verifikasi di ${where}` : `Akses ditolak (blacklist) di ${where}`, `${v.id} · ${v.name}`), ...state.audit],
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
      const { actor } = action
      const { guests = [], ...rest } = action.data
      const data = actor.role === 'division_admin' ? { ...rest, unit: actor.unit } : rest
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
      const booked = {
        ...state,
        bookings: [b, ...state.bookings],
        emails: [mail, ...state.emails],
        notifications: [{ id: uid('N'), at: nowIso(), read: false, tone: 'info', text: `Booking ruang baru: ${b.title} (${roomNames(b.roomIds)}) ${fmtTime(b.startAt)}`, bookingId: b.id }, ...state.notifications],
        audit: [auditEntry(actor, 'Booking ruang meeting', `${b.id} · ${b.title} — ${roomNames(b.roomIds)}, ${fmtDate(b.startAt)} ${fmtTime(b.startAt)}–${fmtTime(b.endAt)}`), ...state.audit],
      }
      const notified = notifyParticipants(booked, b, b.visitorIds, b.staffIds)
      return guests.length ? addInvites(notified, guests, actor, b) : notified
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
      const { id, actor } = action
      const { guests = [], ...patch } = action.patch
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
      if (!changed.length) return guests.length ? addInvites(state, guests, actor, b) : state
      // hanya peserta yang baru ditambahkan yang diberi tahu
      const added = (key) => (next[key] ?? []).filter((x) => !(b[key] ?? []).includes(x))
      const updated = notifyParticipants(
        {
          ...state,
          bookings: state.bookings.map((x) => (x.id === id ? next : x)),
          audit: [auditEntry(actor, 'Ubah booking ruang', `${b.id} · ${b.title} — ${changed.join(', ')}`), ...state.audit],
        },
        next,
        added('visitorIds'),
        added('staffIds'),
      )
      return guests.length ? addInvites(updated, guests, actor, next) : updated
    }
    case 'room-cancel': {
      const { id, actor } = action
      const b = state.bookings.find((x) => x.id === id)
      if (!b || b.status !== 'booked') return state
      return {
        ...state,
        bookings: state.bookings.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)),
        // undangan tamu yang belum datang ikut dibatalkan
        invitations: state.invitations.map((i) => (i.bookingId === id && i.status === 'invited' ? { ...i, status: 'cancelled' } : i)),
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
    case 'hydrate':
      return action.state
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

  // tab lain (mis. Gate dan Resepsionis dibuka bersamaan) mengubah data: muat ulang supaya QR yang baru didaftarkan langsung dikenali
  useEffect(() => {
    const onStorage = (e) => e.key === KEY && e.newValue && dispatch({ type: 'hydrate', state: load() })
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const login = useCallback((role, userId) => {
    const u = SEED_USERS.find((x) => (userId ? x.id === userId : x.role === role) && x.status === 'active')
    const s = { id: u.id, name: u.name, role: u.role, email: u.email, unit: u.unit ?? null }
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

  // Admin Divisi melihat data yang sudah dibatasi ke divisinya
  const unit = session?.role === 'division_admin' ? session.unit ?? state.users.find((u) => u.id === session.id)?.unit ?? null : null
  const view = useMemo(() => (session?.role === 'division_admin' ? scopeState(state, unit) : state), [state, session?.role, unit])
  const sess = useMemo(() => (session && unit ? { ...session, unit } : session), [session, unit])

  const api = useMemo(
    () => ({
      state: view,
      session: sess,
      login,
      logout,
      register: (data) => dispatch({ type: 'register', data, actor: sess }),
      flagVisitor: (id, flag, reason) => dispatch({ type: 'visitor-flag', id, flag, reason, actor: sess }),
      blockedAttempt: (id, where) => dispatch({ type: 'blocked-attempt', id, where, actor: sess }),
      invite: (data) => dispatch({ type: 'invite-create', data, actor: sess }),
      resendInvite: (id) => dispatch({ type: 'invite-resend', id, actor: sess }),
      cancelInvite: (id) => dispatch({ type: 'invite-cancel', id, actor: sess }),
      checkIn: (id, method) => dispatch({ type: 'checkin', id, method, actor: sess }),
      checkOut: (id, reason, method) => dispatch({ type: 'checkout', id, reason, method, actor: sess }),
      updateVisitor: (id, patch) => dispatch({ type: 'visitor-update', id, patch, actor: sess }),
      deleteVisitor: (id) => dispatch({ type: 'visitor-delete', id, actor: sess }),
      staffLobbyIn: (userId, method) => dispatch({ type: 'staff-lobby-in', userId, method, actor: sess }),
      staffLobbyOut: (userId, method) => dispatch({ type: 'staff-lobby-out', userId, method, actor: sess }),
      staffRoomIn: (userId, roomId, method) => dispatch({ type: 'staff-room-in', userId, roomId, method, actor: sess }),
      staffRoomOut: (userId, method) => dispatch({ type: 'staff-room-out', userId, method, actor: sess }),
      saveUser: (user) => dispatch({ type: 'user-save', user, actor: sess }),
      toggleUser: (id) => dispatch({ type: 'user-toggle', id, actor: sess }),
      bookRoom: (data) => dispatch({ type: 'room-book', data, actor: sess }),
      saveRoom: (room) => dispatch({ type: 'room-master-save', room, actor: sess }),
      toggleRoom: (id) => dispatch({ type: 'room-master-toggle', id, actor: sess }),
      deleteRoom: (id) => dispatch({ type: 'room-master-delete', id, actor: sess }),
      updateBooking: (id, patch) => dispatch({ type: 'room-update', id, patch, actor: sess }),
      cancelRoom: (id) => dispatch({ type: 'room-cancel', id, actor: sess }),
      roomCheckIn: (id, roomId, method) => dispatch({ type: 'room-checkin', id, roomId, method, actor: sess }),
      roomCheckOut: (id, roomId, reason, method) => dispatch({ type: 'room-checkout', id, roomId, reason, method, actor: sess }),
      roomVisitorIn: (id, roomId, visitorId, method) => dispatch({ type: 'room-visitor-in', id, roomId, visitorId, method, actor: sess }),
      roomVisitorOut: (id, visitorId, reason, method) => dispatch({ type: 'room-visitor-out', id, visitorId, reason, method, actor: sess }),
      logAudit: (name, detail) => dispatch({ type: 'audit-log', name, detail, actor: sess }),
      readNotifications: () => dispatch({ type: 'notif-read' }),
      resetDemo: () => dispatch({ type: 'reset' }),
    }),
    [view, sess, login, logout],
  )

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export const useStore = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore harus di dalam StoreProvider')
  return v
}
