import { Fragment, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, Bell, Building2, DoorOpen, FileText, History, IdCard, LayoutDashboard, LogOut, Mail, MailPlus, Menu, RotateCcw, ScrollText, Search, UserPlus, Users, UsersRound, X,
} from 'lucide-react'
import Logo from '../components/Logo'
import { Avatar } from '../components/ui'
import { useStore } from '../lib/store'
import { ROLE_LABEL } from '../lib/seed'
import { cx, timeAgo } from '../lib/utils'

const NAV = {
  division_admin: [
    { to: '/divisi', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/divisi/rooms', label: 'Ruang Meeting', icon: DoorOpen },
    { to: '/divisi/invitations', label: 'Tamu Undangan', icon: MailPlus },
    { to: '/divisi/history', label: 'Riwayat', icon: History },
    { to: '/divisi/visitors', label: 'Master Visitor', icon: Users },
    { to: '/divisi/staff-log', label: 'Log Karyawan', icon: IdCard },
    { to: '/divisi/analytics', label: 'Analitik', icon: BarChart3 },
    { to: '/divisi/reports', label: 'Laporan & Ekspor', icon: FileText },
    { to: '/divisi/emails', label: 'Email & Notifikasi', icon: Mail },
    { to: '/divisi/audit', label: 'Audit Trail', icon: ScrollText },
    { to: '/divisi/users', label: 'Pengguna & Karyawan', icon: UsersRound },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/invitations', label: 'Tamu Undangan', icon: MailPlus },
    { to: '/admin/rooms', label: 'Ruang Meeting', icon: DoorOpen },
    { to: '/admin/history', label: 'Riwayat', icon: History },
    { to: '/admin/staff-log', label: 'Log Karyawan', icon: IdCard },
    { to: '/admin/analytics', label: 'Analitik', icon: BarChart3 },
    { to: '/admin/reports', label: 'Laporan & Ekspor', icon: FileText },
    { to: '/admin/emails', label: 'Email & Notifikasi', icon: Mail },
    { to: '/admin/audit', label: 'Audit Trail', icon: ScrollText },
    { to: '/admin/visitors', label: 'Master Visitor', icon: Users, section: 'Master Data' },
    { to: '/admin/room-master', label: 'Master Ruang', icon: Building2, section: 'Master Data' },
    { to: '/admin/users', label: 'Pengguna & Karyawan', icon: UsersRound, section: 'Master Data' },
  ],
  receptionist: [
    { to: '/reception', label: 'Visitor Hari Ini', icon: LayoutDashboard, end: true },
    { to: '/reception/register', label: 'Registrasi Visitor', icon: UserPlus },
    { to: '/reception/invitations', label: 'Tamu Undangan', icon: MailPlus },
    { to: '/reception/visitors', label: 'Master Visitor', icon: Users },
    { to: '/reception/staff-log', label: 'Log Karyawan', icon: IdCard },
    { to: '/reception/rooms', label: 'Ruang Meeting', icon: DoorOpen },
  ],
}

function NotificationBell() {
  const { state, readNotifications } = useStore()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const unread = state.notifications.filter((n) => !n.read).length
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          setOpen((o) => !o)
          if (!open) readNotifications()
        }}
        className="relative inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-ink-2 transition hover:bg-tint hover:text-blue"
        aria-label={`Notifikasi, ${unread} belum dibaca`}
      >
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 inline-flex size-4 items-center justify-center rounded-full bg-magenta text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="pop-in absolute right-0 z-50 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-xl border border-line bg-white shadow-pop">
          <p className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">Notifikasi</p>
          <div className="max-h-80 divide-y divide-[#e9f1ec] overflow-y-auto">
            {state.notifications.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-3">Belum ada notifikasi. Daftarkan atau check-in visitor untuk melihatnya di sini.</p>}
            {state.notifications.slice(0, 12).map((n) => (
              <div key={n.id} className="px-4 py-3">
                <p className="text-sm text-ink">{n.text}</p>
                <p className="mt-0.5 text-xs text-ink-3">{timeAgo(n.at)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AppShell() {
  const { session, state, logout, resetDemo } = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  const items = NAV[session.role] ?? []

  useEffect(() => setOpen(false), [loc.pathname])

  const links = (
    <nav className="flex flex-col gap-1" aria-label="Menu utama">
      {items.map(({ to, label, icon: Icon, end, badge, section }, i) => (
        <Fragment key={to}>
        {section && section !== items[i - 1]?.section && (
          <p className="mt-4 mb-1 px-3 text-[11px] font-semibold tracking-[0.18em] text-white/45 uppercase">{section}</p>
        )}
        <NavLink
          to={to}
          end={end}
          className={({ isActive }) =>
            cx(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors',
              isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white',
            )
          }
        >
          <Icon className="size-[18px] shrink-0" aria-hidden />
          <span className="flex-1">{label}</span>
        </NavLink>
        </Fragment>
      ))}
    </nav>
  )

  const side = (
    <div className="dark-hex-bg flex h-full flex-col gap-4 p-5">
      <Logo light />
      <p className="text-[11px] font-semibold tracking-[0.18em] text-white/55 uppercase">{ROLE_LABEL[session.role]}{session.unit ? ` · ${session.unit}` : ''}</p>
      <div className="side-scroll -mx-2 min-h-0 flex-1 overflow-y-auto px-2">{links}</div>
      <div className="shrink-0 space-y-2">
        {session.role !== 'division_admin' && <button
          onClick={() => {
            if (confirm('Reset semua data demo ke kondisi awal?')) resetDemo()
          }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-white/15 px-3 py-2.5 text-sm text-white/65 transition hover:bg-white/5 hover:text-white"
        >
          <RotateCcw className="size-4" aria-hidden /> Reset data demo
        </button>}
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh bg-soft lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="no-print sticky top-0 hidden h-dvh lg:block">{side}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-[#0b2016]/55" onClick={() => setOpen(false)} />
          <div className="relative h-full w-[280px] shadow-pop">{side}</div>
        </div>
      )}

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex h-[58px] items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-ink-2 hover:bg-tint lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Buka menu">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <div className="lg:hidden"><Logo size={28} /></div>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <div className="flex items-center gap-2.5 pl-1">
              <Avatar name={session.name} size={34} />
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-semibold text-ink">{session.name}</p>
                <p className="text-xs text-ink-3">{ROLE_LABEL[session.role]}</p>
              </div>
            </div>
            <button
              onClick={() => {
                logout()
                nav('/')
              }}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-ink-3 transition hover:bg-tint hover:text-bad"
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
