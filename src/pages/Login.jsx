import { useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, DoorOpen, MonitorSmartphone, ShieldCheck, UserRoundCheck } from 'lucide-react'
import Logo from '../components/Logo'
import { useState } from 'react'
import { useStore } from '../lib/store'
import { SEED_USERS } from '../lib/seed'

const ROLES = [
  {
    role: 'receptionist',
    to: '/reception',
    title: 'Resepsionis',
    icon: UserRoundCheck,
    desc: 'Mendaftarkan visitor, mengambil foto, dan membuat QR code. Visitor langsung aktif tanpa approval.',
    tag: 'Meja depan',
  },
  {
    role: 'gate',
    to: '/gate',
    title: 'Gate Visitor',
    icon: MonitorSmartphone,
    desc: 'Layar kiosk untuk check-in mandiri lewat scan QR code atau pengenalan wajah, serta check-out.',
    tag: 'Kiosk lobby',
  },
  {
    role: 'room_gate',
    to: '/room-gate',
    title: 'Gate Ruang Meeting',
    icon: DoorOpen,
    desc: 'Layar di depan tiap ruang meeting. Pilih ruangnya, lalu check-in baru terbuka saat jam booking tiba.',
    tag: 'Depan ruangan',
  },
  {
    role: 'admin',
    to: '/admin',
    title: 'Super Admin',
    icon: ShieldCheck,
    desc: 'Memantau semua divisi: dashboard, master data, analitik, laporan, pengguna, dan audit trail.',
    tag: 'Kantor',
  },
]

const DIV_ADMINS = SEED_USERS.filter((u) => u.role === 'division_admin' && u.status === 'active')

export default function Login() {
  const { login } = useStore()
  const nav = useNavigate()
  const [divId, setDivId] = useState(DIV_ADMINS[0]?.id ?? '')
  return (
    <div className="hero-bg min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-[1180px] flex-col px-5 py-8 sm:px-8">
        <header className="flex items-center justify-between">
          <Logo />
          <span className="hidden rounded-full border border-line bg-white/80 px-3 py-1 text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase sm:inline">Demo · Proof of Concept</span>
        </header>

        <main className="flex flex-1 flex-col justify-center py-12">
          <p className="fade-up text-xs font-semibold tracking-[0.22em] text-magenta uppercase">Visitor Management System</p>
          <h1 className="fade-up mt-4 max-w-[820px] text-[42px] leading-[1.06] font-extrabold tracking-tight text-ink sm:text-[64px]">
            Setiap tamu tercatat, <span className="text-brand-gradient">aman, dan tanpa antre.</span>
          </h1>
          <p className="fade-up mt-5 max-w-[640px] text-lg leading-7 text-ink-2">
            Registrasi, check-in dengan QR code dan wajah, hingga laporan dan audit trail dalam satu platform. Pilih peran untuk mencoba alurnya.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROLES.map(({ role, to, title, icon: Icon, desc, tag }, i) => (
              <button
                key={role}
                onClick={() => {
                  login(role)
                  nav(to)
                }}
                style={{ animationDelay: `${i * 70}ms` }}
                className="group fade-up flex cursor-pointer flex-col rounded-xl border border-line bg-white p-6 text-left shadow-card transition duration-200 hover:-translate-y-1 hover:border-blue hover:shadow-pop"
              >
                <span className="flex items-center justify-between">
                  <span className="inline-flex size-12 items-center justify-center rounded-lg bg-[#e6f4ea] text-blue transition group-hover:bg-blue group-hover:text-white">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <span className="text-[11px] font-semibold tracking-[0.18em] text-ink-3 uppercase">{tag}</span>
                </span>
                <span className="mt-5 text-xl font-bold tracking-tight text-ink">{title}</span>
                <span className="mt-2 flex-1 text-[15px] leading-6 text-ink-3">{desc}</span>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue">
                  Masuk sebagai {title}
                  <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden />
                </span>
              </button>
            ))}
            <div style={{ animationDelay: '350ms' }} className="group fade-up flex flex-col rounded-xl border border-line bg-white p-6 text-left shadow-card transition duration-200 hover:-translate-y-1 hover:border-blue hover:shadow-pop">
              <span className="flex items-center justify-between">
                <span className="inline-flex size-12 items-center justify-center rounded-lg bg-[#e6f4ea] text-blue transition group-hover:bg-blue group-hover:text-white"><Building2 className="size-6" aria-hidden /></span>
                <span className="text-[11px] font-semibold tracking-[0.18em] text-ink-3 uppercase">Per divisi</span>
              </span>
              <span className="mt-5 text-xl font-bold tracking-tight text-ink">Admin Divisi</span>
              <span className="mt-2 flex-1 text-[15px] leading-6 text-ink-3">Melihat data divisinya sendiri dan membuat booking ruang meeting. Tidak bisa mengubah data lain.</span>
              <select value={divId} onChange={(e) => setDivId(e.target.value)} aria-label="Pilih divisi" className="mt-4 h-11 w-full cursor-pointer rounded-lg border border-line-2 bg-white px-3 text-sm text-ink outline-none focus:border-blue">
                {DIV_ADMINS.map((u) => <option key={u.id} value={u.id}>{u.unit} · {u.name}</option>)}
              </select>
              <button onClick={() => { login('division_admin', divId); nav('/divisi') }} className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-blue">
                Masuk sebagai Admin Divisi
                <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden />
              </button>
            </div>
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-[13px] text-ink-3">
          <span>© JIEP Ecogreen Industrial Estate · JIEP Visitor</span>
          <span>Data demo disimpan di browser ini saja.</span>
        </footer>
      </div>
    </div>
  )
}
