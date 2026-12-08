import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react'
import { ADMIN_MAIL, buildSeed, buildSeedAudit, ROLE_LABEL, SEED_USERS } from './seed'
import { qrPayload, randomToken } from './utils'

const KEY = 'ocv-state-v4'
const SESSION = 'ocv-session-v1'

const nowIso = () => new Date().toISOString()
const uid = (p) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

function initialState() {
  const visitors = buildSeed()
  return {
    visitors,
    users: SEED_USERS,
    audit: buildSeedAudit(visitors),
    emails: [],
    notifications: [],
    nextVisitorNo: visitors.length + 1,
  }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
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
    ip: actor?.role === 'gate' ? '10.10.2.10' : actor?.role === 'admin' ? '10.10.1.5' : '10.10.1.21',
  }
}

function email(kind, to, toName, subject, visitor, extra = {}) {
  return { id: uid('E'), at: nowIso(), kind, to, toName, subject, visitorId: visitor?.id ?? null, ...extra }
}

function reducer(state, action) {
  switch (action.type) {
    case 'register': {
      const { autoApprove, ...data } = action.data
      const { actor } = action
      const token = randomToken()
      const v = {
        id: `VIS-${String(state.nextVisitorNo).padStart(4, '0')}`,
        ...data,
        registeredAt: nowIso(),
        status: autoApprove ? 'approved' : 'pending',
        token,
        qr: qrPayload(token),
        createdBy: actor.name,
        approvedBy: autoApprove ? actor.name : null,
        checkInAt: null,
        checkOutAt: null,
        checkInMethod: null,
        rejectReason: null,
      }
      const mail = autoApprove
        ? email('visitor-qr', v.email, v.name, 'Kunjungan Anda disetujui – QR Code check-in', v)
        : email('admin-request', ADMIN_MAIL.email, ADMIN_MAIL.name, `Permintaan persetujuan visitor: ${v.name}`, v)
      return {
        ...state,
        nextVisitorNo: state.nextVisitorNo + 1,
        visitors: [v, ...state.visitors],
        emails: [mail, ...state.emails],
        notifications: autoApprove
          ? state.notifications
          : [{ id: uid('N'), at: nowIso(), read: false, tone: 'info', text: `Visitor baru menunggu approval: ${v.name} (${v.company})`, visitorId: v.id }, ...state.notifications],
        audit: [
          auditEntry(actor, autoApprove ? 'Tambah visitor (langsung disetujui)' : 'Registrasi visitor', `${v.id} · ${v.name} (${v.company})`),
          ...state.audit,
        ],
      }
    }
    case 'approve': {
      const { id, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v) return state
      const nv = { ...v, status: 'approved', approvedBy: actor.name }
      const mail = email('visitor-qr', v.email, v.name, 'Kunjungan Anda disetujui – QR Code check-in', nv)
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? nv : x)),
        emails: [mail, ...state.emails],
        audit: [auditEntry(actor, 'Setujui visitor', `${v.id} · ${v.name}`), ...state.audit],
      }
    }
    case 'reject': {
      const { id, reason, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v) return state
      const nv = { ...v, status: 'rejected', approvedBy: actor.name, rejectReason: reason }
      const mail = email('visitor-rejected', v.email, v.name, 'Kunjungan Anda belum dapat disetujui', nv, { reason })
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? nv : x)),
        emails: [mail, ...state.emails],
        audit: [auditEntry(actor, 'Tolak visitor', `${v.id} · ${v.name} — ${reason}`), ...state.audit],
      }
    }
    case 'checkin': {
      const { id, method, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v || v.status !== 'approved') return state
      const nv = { ...v, status: 'checked_in', checkInAt: nowIso(), checkInMethod: method }
      const mail = email('admin-arrived', ADMIN_MAIL.email, ADMIN_MAIL.name, `${v.name} sudah tiba di lobby`, nv)
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? nv : x)),
        emails: [mail, ...state.emails],
        notifications: [
          { id: uid('N'), at: nowIso(), read: false, tone: 'ok', text: `${v.name} (${v.company}) telah check-in via ${method}`, visitorId: v.id },
          ...state.notifications,
        ],
        audit: [auditEntry(actor, `Check-in via ${method}`, `${v.id} · ${v.name}`), ...state.audit],
      }
    }
    case 'checkout': {
      const { id, reason, method, actor } = action
      const v = state.visitors.find((x) => x.id === id)
      if (!v || v.status !== 'checked_in') return state
      return {
        ...state,
        visitors: state.visitors.map((x) => (x.id === id ? { ...x, status: 'checked_out', checkOutAt: nowIso(), checkOutReason: reason ?? null } : x)),
        audit: [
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
        emails: state.emails.filter((e) => e.visitorId !== id),
        audit: [auditEntry(actor, 'Hapus visitor', `${v.id} · ${v.name} (${v.company})`), ...state.audit],
      }
    }
    case 'user-save': {
      const { user, actor } = action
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
      approve: (id) => dispatch({ type: 'approve', id, actor: session }),
      reject: (id, reason) => dispatch({ type: 'reject', id, reason, actor: session }),
      checkIn: (id, method) => dispatch({ type: 'checkin', id, method, actor: session }),
      checkOut: (id, reason, method) => dispatch({ type: 'checkout', id, reason, method, actor: session }),
      updateVisitor: (id, patch) => dispatch({ type: 'visitor-update', id, patch, actor: session }),
      deleteVisitor: (id) => dispatch({ type: 'visitor-delete', id, actor: session }),
      saveUser: (user) => dispatch({ type: 'user-save', user, actor: session }),
      toggleUser: (id) => dispatch({ type: 'user-toggle', id, actor: session }),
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
