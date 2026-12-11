import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, CreditCard, KeyRound, LogIn, LogOut, QrCode, ScanFace, Search, ShieldAlert, Sparkles, UserRoundX } from 'lucide-react'
import Logo from '../../components/Logo'
import Camera from '../../components/Camera'
import { QRFileButton } from '../../components/QRTools'
import { useQrScan } from '../../lib/qrScan'
import PinPad from '../../components/PinPad'
import { REASONS } from '../../components/CheckoutReasonModal'
import { Avatar, Badge, Button, Card, Input, Select, Textarea } from '../../components/ui'
import { useStore } from '../../lib/store'
import { ADMIN_PIN } from '../../lib/seed'
import { staffOpen, userByCard, userByToken } from '../../lib/rooms'
import { fmtTime, isToday } from '../../lib/utils'

const MAX_FAILS = 3
const LOCK_SECONDS = 30
const MANUAL = 'Manual (PIN admin)'

function Clock() {
  const [t, setT] = useState(() => new Date())
  useEffect(() => {
    const i = setInterval(() => setT(new Date()), 1000)
    return () => clearInterval(i)
  }, [])
  return (
    <div className="text-right leading-tight">
      <p className="text-2xl font-bold tracking-tight text-ink tabular-nums">{t.toLocaleTimeString('id-ID', { hour12: false }).replace(/\./g, ':')}</p>
      <p className="text-xs text-ink-3">{t.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    </div>
  )
}

function ModeCard({ icon: Icon, title, text, onClick, tone }) {
  return (
    <button
      onClick={onClick}
      className="group flex cursor-pointer flex-col items-start rounded-2xl border border-line bg-white p-6 text-left shadow-card transition duration-200 hover:-translate-y-1 hover:border-blue hover:shadow-pop sm:p-7"
    >
      <span className={`inline-flex size-14 items-center justify-center rounded-xl text-white ${tone}`}><Icon className="size-7" aria-hidden /></span>
      <span className="mt-5 text-2xl font-bold tracking-tight text-ink">{title}</span>
      <span className="mt-2 text-[15px] leading-6 text-ink-3">{text}</span>
    </button>
  )
}

const BackButton = ({ onClick }) => (
  <button onClick={onClick} className="mb-5 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ink-3 transition hover:text-blue">
    <ArrowLeft className="size-4" /> Kembali
  </button>
)

export default function Kiosk() {
  const { state, session, logout, checkIn, checkOut, staffLobbyIn, staffLobbyOut, logAudit } = useStore()
  const { blockedAttempt } = useStore()
  const nav = useNavigate()
  // mode: home (dua kartu) | method (tiga tab) | result
  const [mode, setMode] = useState('home')
  const [intent, setIntent] = useState('in') // in = kartu Check-in, out = kartu Check-out
  const [tab, setTab] = useState('qr') // qr | face | manual
  const [authed, setAuthed] = useState(false) // PIN admin sudah benar (hanya berlaku untuk tab manual)
  const [result, setResult] = useState(null)
  const [code, setCode] = useState('')
  const [demoId, setDemoId] = useState('')
  const [card, setCard] = useState('')
  const [staffId, setStaffId] = useState('')
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState(0)

  // PIN admin untuk jalur manual
  const [pin, setPin] = useState('')
  const [pinErr, setPinErr] = useState('')
  const [fails, setFails] = useState(0)
  const [lockUntil, setLockUntil] = useState(0)
  const [tick, setTick] = useState(0)
  const [manualQ, setManualQ] = useState('')
  const [demoQ, setDemoQ] = useState('')
  const [reasonFor, setReasonFor] = useState(null)
  const [reasonSel, setReasonSel] = useState(REASONS[0])
  const [reasonNote, setReasonNote] = useState('')

  const out = intent === 'out'
  const locked = lockUntil > 0
  const secsLeft = Math.max(0, Math.ceil((lockUntil - tick) / 1000))

  const approved = useMemo(() => state.visitors.filter((v) => v.status === 'approved'), [state.visitors])
  const inside = useMemo(() => state.visitors.filter((v) => v.status === 'checked_in'), [state.visitors])
  const todayEvents = useMemo(
    () =>
      state.visitors
        .flatMap((v) => [
          v.checkInAt && isToday(v.checkInAt) ? { type: 'in', at: v.checkInAt, v } : null,
          v.checkOutAt && isToday(v.checkOutAt) ? { type: 'out', at: v.checkOutAt, v } : null,
        ])
        .concat(
          state.staffLog.flatMap((e) => {
            if (e.kind !== 'lobby') return []
            const u = state.users.find((x) => x.id === e.userId)
            if (!u) return []
            const v = { id: `${u.id}-${e.id}`, name: u.name, photo: null, company: `Karyawan · ${u.unit || 'JIEP'}`, checkInMethod: e.method }
            return [isToday(e.inAt) ? { type: 'in', at: e.inAt, v } : null, e.outAt && isToday(e.outAt) ? { type: 'out', at: e.outAt, v } : null]
          }),
        )
        .filter(Boolean)
        .sort((a, b) => new Date(b.at) - new Date(a.at)),
    [state.visitors, state.staffLog, state.users],
  )

  // karyawan: check-in untuk yang aktif, punya kartu, dan belum di lobby; check-out untuk yang sedang di lobby
  const staffList = useMemo(
    () => state.users.filter((u) => u.status === 'active' && u.rfid && (out ? staffOpen(state.staffLog, u.id, 'lobby') : !staffOpen(state.staffLog, u.id, 'lobby'))),
    [state.users, state.staffLog, out],
  )
  const staffPick = staffList.find((u) => u.id === staffId) ?? staffList[0]
  const demoList = out ? inside : approved
  // karyawan untuk demo QR dan wajah (tidak perlu punya kartu)
  const staffAny = useMemo(
    () => state.users.filter((u) => u.status === 'active' && (out ? staffOpen(state.staffLog, u.id, 'lobby') : !staffOpen(state.staffLog, u.id, 'lobby'))),
    [state.users, state.staffLog, out],
  )
  // panel demo: pencarian menyaring daftar visitor dan karyawan
  const dq = demoQ.trim().toLowerCase()
  const demoVisitors = dq ? demoList.filter((v) => [v.name, v.company, v.id].some((x) => x?.toLowerCase().includes(dq))) : demoList
  const demoStaffs = dq ? staffAny.filter((u) => [u.name, u.unit, u.position, u.employeeId].some((x) => x?.toLowerCase().includes(dq))) : staffAny
  const pickedStaff = demoStaffs.find((u) => u.id === demoId)
  const demoVisitor = pickedStaff ? null : demoVisitors.find((v) => v.id === demoId) ?? demoVisitors[0] ?? null
  const demoStaff = pickedStaff ?? (!demoVisitor ? demoStaffs[0] ?? null : null)
  const runDemo = (method) => (demoStaff ? staffAction(demoStaff, method) : demoVisitor && finish(demoVisitor, method))
  const manualList = useMemo(() => {
    const t = manualQ.trim().toLowerCase()
    return t ? demoList.filter((v) => [v.name, v.company, v.id].some((x) => x.toLowerCase().includes(t))) : demoList
  }, [demoList, manualQ])

  // kembali ke layar awal otomatis setelah hasil tampil
  useEffect(() => {
    if (mode !== 'result') return
    const t = setTimeout(() => reset(true), 7000)
    return () => clearTimeout(t)
  }, [mode])

  // hitung mundur saat keypad terkunci
  useEffect(() => {
    if (!lockUntil) return
    const i = setInterval(() => {
      const n = Date.now()
      setTick(n)
      if (n >= lockUntil) {
        setLockUntil(0)
        setFails(0)
        setPinErr('')
      }
    }, 500)
    return () => clearInterval(i)
  }, [lockUntil])

  // validasi PIN begitu 6 digit terisi
  useEffect(() => {
    if (mode !== 'method' || tab !== 'manual' || authed || pin.length !== 6 || locked) return
    if (pin === ADMIN_PIN) {
      logAudit('Akses manual Gate disahkan PIN admin', `Mode ${out ? 'check-out' : 'check-in'} manual`)
      setFails(0)
      setPinErr('')
      setPin('')
      setAuthed(true)
      return
    }
    const n = fails + 1
    setFails(n)
    setPin('')
    logAudit('PIN admin salah di Gate', `Percobaan ke-${n}`)
    if (n >= MAX_FAILS) {
      logAudit('Keypad PIN Gate terkunci', `${LOCK_SECONDS} detik setelah ${MAX_FAILS} percobaan salah`)
      const until = Date.now() + LOCK_SECONDS * 1000
      setTick(Date.now())
      setLockUntil(until)
      setPinErr('Terlalu banyak percobaan salah.')
    } else setPinErr(`PIN salah. Sisa percobaan: ${MAX_FAILS - n}.`)
  }, [pin]) // eslint-disable-line react-hooks/exhaustive-deps

  function reset(full) {
    setMode('home')
    if (full) setIntent('in')
    setTab('qr')
    setAuthed(false)
    setResult(null)
    setCode('')
    setScanning(false)
    setProgress(0)
    setPin('')
    setPinErr('')
    setManualQ('')
    setReasonFor(null)
  }

  // klik kartu Check-in / Check-out di layar awal
  function openIntent(i) {
    setIntent(i)
    setTab('qr')
    setAuthed(false)
    setPin('')
    setPinErr('')
    setManualQ('')
    setMode('method')
  }

  // pindah tab; meninggalkan tab manual selalu mengunci kembali (PIN diminta lagi)
  function selectTab(t) {
    setTab(t)
    setAuthed(false)
    setPin('')
    setPinErr('')
    setManualQ('')
    setReasonFor(null)
  }

  function confirmReason() {
    const v = reasonFor
    const r = reasonSel === 'Lainnya' ? reasonNote.trim() || 'Tidak disebutkan' : reasonSel
    setReasonFor(null)
    setReasonSel(REASONS[0])
    setReasonNote('')
    finishCheckOut(v, MANUAL, `${r} (PIN admin)`)
  }

  // karyawan check-in/out lobby: dipakai oleh kartu RFID, QR, dan wajah
  function staffAction(u, method) {
    if (u.status !== 'active') return fail('Akun tidak aktif', `${u.name} berstatus nonaktif. Silakan hubungi admin.`)
    const open = staffOpen(state.staffLog, u.id, 'lobby')
    const who = { name: u.name, photo: null, company: `Karyawan · ${u.unit || 'JIEP'}`, id: u.employeeId || u.id }
    const first = u.name.split(' ')[0]
    if (out) {
      if (!open) return fail('Tidak bisa check-out', `${u.name} belum check-in di kantor.`)
      staffLobbyOut(u.id, method)
      setResult({ ok: true, visitor: who, title: `Sampai jumpa, ${first}!`, text: `Check-out karyawan berhasil via ${method}. Hati-hati di jalan.` })
    } else {
      if (open) return fail('Sudah check-in', `${u.name} sudah tercatat berada di kantor.`)
      staffLobbyIn(u.id, method)
      setResult({ ok: true, visitor: who, title: `Selamat datang, ${first}!`, text: `Check-in karyawan berhasil via ${method}. Selamat bekerja.` })
    }
    setCard('')
    setMode('result')
  }

  // tap kartu RFID karyawan
  function tapCard(raw) {
    const u = userByCard(state.users, raw)
    if (!u) return fail('Kartu tidak dikenali', 'Nomor kartu tidak terdaftar. Silakan hubungi admin.')
    staffAction(u, 'Kartu RFID')
  }

  function finishCheckIn(v, method) {
    if (v.flag === 'blacklist') {
      blockedAttempt(v.id, 'Gate Visitor (lobby)')
      return fail('Akses ditolak', `${v.name} terdaftar dalam daftar BLACKLIST sehingga tidak diizinkan masuk. Silakan hubungi petugas keamanan.`)
    }
    if (v.flag === 'stranger') {
      blockedAttempt(v.id, 'Gate Visitor (lobby)')
      return fail('Verifikasi diperlukan', `${v.name} ditandai STRANGER dan belum bisa masuk. Silakan menuju meja resepsionis untuk verifikasi identitas.`)
    }
    checkIn(v.id, method)
    setResult({ ok: true, visitor: v, title: `Selamat datang, ${v.name.split(' ')[0]}!`, text: `Check-in berhasil via ${method}. Silakan menuju resepsionis atau area lobby. Selamat berkunjung.` })
    setMode('result')
  }

  function finishCheckOut(v, method, reason) {
    checkOut(v.id, reason, method)
    setResult({ ok: true, visitor: v, title: `Terima kasih, ${v.name.split(' ')[0]}!`, text: `Check-out berhasil via ${method}. Hati-hati di jalan dan sampai jumpa kembali.` })
    setMode('result')
  }

  const finish = (v, method) => (out ? finishCheckOut(v, method) : finishCheckIn(v, method))

  function fail(title, text) {
    setResult({ ok: false, title, text })
    setMode('result')
  }

  function submitCode(raw) {
    if (raw.trim().toUpperCase().startsWith('EMP')) {
      const u = userByToken(state.users, raw)
      if (!u) return fail('QR karyawan tidak dikenali', 'Kode tidak ditemukan. Silakan hubungi admin.')
      return staffAction(u, 'QR Code')
    }
    // QR undangan lama berawalan INV-, tokennya sama dengan QR visitor
    const c = raw.trim().toUpperCase().replace(/^(OCV|INV)-?/, '')
    if (!c) return
    const v = state.visitors.find((x) => x.token === c)
    if (!v) {
      const inv = state.invitations.find((x) => x.token === c && x.status === 'invited')
      if (inv) return fail('Lengkapi data di resepsionis', `QR undangan ${inv.name} belum aktif. Silakan menuju meja resepsionis untuk melengkapi data, lalu scan QR yang sama di sini.`)
      return fail('QR code tidak dikenali', 'Kode tidak ditemukan. Silakan hubungi resepsionis.')
    }
    if (out) {
      if (v.status !== 'checked_in') return fail('Tidak bisa check-out', `${v.name} belum check-in atau sudah check-out. Silakan hubungi resepsionis.`)
      return finishCheckOut(v, 'QR Code')
    }
    if (v.status === 'checked_in') return fail('Sudah check-in', `${v.name} sudah berada di dalam gedung.`)
    finishCheckIn(v, 'QR Code')
  }

  const camRef = useRef(null)
  useQrScan(camRef, mode === 'method' && tab === 'qr' && !scanning, (c) => submitCode(c))

  function simulateFace() {
    if ((!demoVisitor && !demoStaff) || scanning) return
    setScanning(true)
    setProgress(0)
    let p = 0
    const i = setInterval(() => {
      p += 7 + Math.random() * 9
      if (p >= 100) {
        clearInterval(i)
        setProgress(100)
        setTimeout(() => runDemo('Face Recognition'), 350)
      } else setProgress(Math.round(p))
    }, 140)
  }

  // Panel demo: pilih visitor + satu tombol aksi. Bentuknya sama di tab Scan QR dan Face Recognition.
  const renderDemo = ({ label, busyLabel, onRun, busy }) => (
    <div className="rounded-xl border border-dashed border-line-2 bg-white/70 p-4">
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-magenta uppercase"><Sparkles className="size-3.5" aria-hidden /> Panel demo</p>
      {demoList.length || staffAny.length ? (
        <>
          <p className="mb-2 text-xs text-ink-3">Pilih orang yang disimulasikan berada di depan kamera (hanya untuk demo):</p>
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input value={demoQ} onChange={(e) => setDemoQ(e.target.value)} placeholder="Cari nama atau perusahaan…" aria-label="Cari di panel demo" className="h-10 pl-9" />
          </div>
          {demoVisitors.length + demoStaffs.length === 0 ? (
            <p className="rounded-lg bg-soft p-3 text-sm text-ink-3">Tidak ada yang cocok dengan “{demoQ}”.</p>
          ) : (
          <Select value={demoStaff?.id ?? demoVisitor?.id ?? ''} onChange={(e) => setDemoId(e.target.value)} disabled={busy}>
            {demoVisitors.length > 0 && (
              <optgroup label={`Visitor (${demoVisitors.length})`}>
                {demoVisitors.map((v) => <option key={v.id} value={v.id}>{v.name} — {v.company}</option>)}
              </optgroup>
            )}
            {demoStaffs.length > 0 && (
              <optgroup label={`Karyawan (${demoStaffs.length})`}>
                {demoStaffs.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.unit || 'JIEP'}</option>)}
              </optgroup>
            )}
          </Select>
          )}
          <Button size="lg" className="mt-3 w-full" disabled={(!demoVisitor && !demoStaff) || busy} onClick={onRun}>{busy ? busyLabel : label}</Button>
        </>
      ) : out ? (
        <p className="text-sm text-ink-3">Tidak ada visitor di dalam gedung untuk di-check-out.</p>
      ) : (
        <p className="text-sm text-ink-3">Belum ada visitor terdaftar yang siap check-in. Daftarkan visitor lewat menu Registrasi Visitor.</p>
      )}
    </div>
  )

  const tabCls = (active) =>
    `inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold transition sm:px-5 sm:py-3 sm:text-base ${active ? 'bg-blue text-white shadow-[0_8px_18px_rgba(0,135,63,0.25)]' : 'text-ink-3 hover:bg-tint hover:text-blue'}`

  const KeyBadge = () => (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff3e6] px-3 py-1 text-xs font-semibold text-magenta"><KeyRound className="size-3.5" aria-hidden /> Disahkan PIN admin</span>
  )

  return (
    <div className="hero-bg flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Logo />
        <div className="flex items-center gap-4 sm:gap-6">
          <Clock />
          <button
            onClick={() => {
              logout()
              nav('/')
            }}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-line-2 bg-white text-ink-3 transition hover:border-bad hover:text-bad"
            aria-label="Keluar dari mode gate"
            title={`Keluar (${session?.name})`}
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col justify-center px-5 pb-10 sm:px-8">
        {mode === 'home' && (
          <div className="fade-up">
            <p className="text-xs font-semibold tracking-[0.26em] text-magenta uppercase">Gate Utama · Lobby</p>
            <h1 className="mt-3 text-[40px] leading-[1.06] font-extrabold tracking-tight text-ink sm:text-[60px]">
              Selamat datang di <span className="text-brand-gradient">JIEP Ecogreen.</span>
            </h1>
            <p className="mt-3 max-w-[620px] text-lg text-ink-2">Pilih keperluan Anda. Pastikan Anda sudah didaftarkan oleh resepsionis.</p>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <ModeCard icon={LogIn} title="Check-in" text="Baru tiba? Catat kedatangan Anda dengan QR code, wajah, atau bantuan admin." tone="bg-blue" onClick={() => openIntent('in')} />
              <ModeCard icon={LogOut} title="Check-out" text="Selesai berkunjung? Catat kepulangan Anda sebelum meninggalkan gedung." tone="bg-magenta" onClick={() => openIntent('out')} />
            </div>

            <Card className="mt-8 overflow-hidden" aria-label="Log gate hari ini">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="text-lg font-bold tracking-tight text-ink">Aktivitas gate hari ini</h2>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="ok">{todayEvents.filter((e) => e.type === 'in').length} masuk</Badge>
                  <Badge tone="muted">{todayEvents.filter((e) => e.type === 'out').length} keluar</Badge>
                  <Badge tone="info">{inside.length} di dalam gedung</Badge>
                </div>
              </div>
              {todayEvents.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-ink-3">Belum ada check-in atau check-out hari ini.</p>
              ) : (
                <ul className="max-h-[260px] divide-y divide-[#e9f1ec] overflow-y-auto">
                  {todayEvents.map((e) => (
                    <li key={`${e.type}-${e.v.id}`} className="flex items-center gap-3 px-5 py-3">
                      <Avatar name={e.v.name} photo={e.v.photo} size={38} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{e.v.name}</span>
                        <span className="block truncate text-xs text-ink-3">{e.v.company}{e.type === 'in' ? ` · via ${e.v.checkInMethod}` : ''}</span>
                      </span>
                      <Badge tone={e.type === 'in' ? 'ok' : 'muted'}>{e.type === 'in' ? 'Check-in' : 'Check-out'}</Badge>
                      <span className="w-12 text-right text-sm text-ink-2 tabular-nums">{fmtTime(e.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}

        {mode === 'method' && (
          <div className="pop-in">
            <BackButton onClick={() => reset()} />
            <div className="flex items-center gap-3">
              <span className={`inline-flex size-12 items-center justify-center rounded-xl text-white ${out ? 'bg-magenta' : 'bg-blue'}`}>
                {out ? <LogOut className="size-6" aria-hidden /> : <LogIn className="size-6" aria-hidden />}
              </span>
              <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{out ? 'Check-out' : 'Check-in'}</h2>
            </div>
            <p className="mt-3 max-w-[640px] text-ink-2">
              {out ? 'Verifikasi dengan QR code atau wajah Anda sendiri untuk mencatat kepulangan.' : 'Pilih cara verifikasi. Pastikan Anda sudah didaftarkan oleh resepsionis.'}
            </p>

            <div className="mt-6 flex max-w-[820px] gap-1 rounded-full border border-line bg-white p-1.5 shadow-card" role="tablist" aria-label="Metode verifikasi">
              {[['qr', 'Scan QR', QrCode], ['face', 'Face Recognition', ScanFace], ['card', 'Tap Kartu', CreditCard], ['manual', 'Manual', KeyRound]].map(([m, label, Icon]) => (
                <button key={m} role="tab" aria-selected={tab === m} disabled={scanning} onClick={() => selectTab(m)} className={`${tabCls(tab === m)} disabled:opacity-50`}>
                  <Icon className="size-4 shrink-0 sm:size-5" aria-hidden /> <span className="truncate">{label}</span>
                </button>
              ))}
            </div>

            {(tab === 'qr' || tab === 'face') && (
              <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                <div>
                  <Camera ref={camRef} className="aspect-[4/3] w-full shadow-pop">
                    <div className="pointer-events-none absolute inset-0">
                      {tab === 'qr' ? (
                        <div className="absolute inset-[16%] rounded-2xl border-[3px] border-white/85" />
                      ) : (
                        <div className="absolute top-1/2 left-1/2 h-[78%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-[3px] border-white/85" />
                      )}
                      <div className="scan-line" />
                    </div>
                    {scanning && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 text-white">
                        <p className="mb-2 text-sm font-semibold">Mencocokkan wajah… {progress}%</p>
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/25"><div className="bg-brand-gradient h-full transition-all" style={{ width: `${progress}%` }} /></div>
                      </div>
                    )}
                  </Camera>
                  <p className="mt-3 text-center text-sm text-ink-3">
                    {tab === 'qr' ? 'Posisikan QR code di dalam bingkai.' : 'Posisikan wajah di dalam oval, lepas masker/kacamata hitam.'}
                  </p>
                </div>

                <div className="space-y-4">
                  {tab === 'qr' ? (
                    <>
                      <p className="text-[15px] text-ink-2">Arahkan QR ke kamera, atau ketik kode di bawah QR pada email Anda.</p>
                      <form onSubmit={(e) => { e.preventDefault(); submitCode(code) }} className="flex gap-2">
                        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="OCV-XXXXXXXX" aria-label="Kode QR" className="h-12 min-w-0 flex-1 font-mono tracking-widest" />
                        <Button type="submit" size="lg" disabled={!code.trim()}>Cek kode</Button>
                      </form>
                      <QRFileButton onCode={submitCode} />
                      {renderDemo({ label: 'Simulasikan scan QR', onRun: () => runDemo('QR Code') })}
                    </>
                  ) : (
                    <>
                      <p className="text-[15px] text-ink-2">Kamera terbuka untuk verifikasi wajah. Pencocokan wajah pada demo ini disimulasikan.</p>
                      {renderDemo({ label: 'Simulasikan pindai wajah', busyLabel: 'Memindai…', onRun: simulateFace, busy: scanning })}
                    </>
                  )}
                  <p className="text-sm text-ink-3">
                    QR atau kamera bermasalah?{' '}
                    <button onClick={() => selectTab('manual')} className="cursor-pointer font-semibold text-blue underline-offset-2 hover:underline">Gunakan tab Manual (PIN admin)</button>
                  </p>
                </div>
              </div>
            )}

            {tab === 'card' && (
              <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                <Card className="flex aspect-[4/3] w-full flex-col items-center justify-center p-8 text-center">
                  <span className="inline-flex size-24 items-center justify-center rounded-3xl bg-tint text-blue"><CreditCard className="size-12" aria-hidden /></span>
                  <h3 className="mt-5 text-2xl font-bold tracking-tight text-ink">Tempelkan kartu karyawan</h3>
                  <p className="mt-2 max-w-[360px] text-ink-2">Untuk karyawan JIEP. Tempelkan kartu RFID pada pembaca untuk {out ? 'check-out' : 'check-in'}. Visitor memakai tab lain.</p>
                  <form onSubmit={(e) => { e.preventDefault(); tapCard(card) }} className="mt-5 flex w-full max-w-[380px] gap-2">
                    <Input autoFocus value={card} onChange={(e) => setCard(e.target.value)} placeholder="Nomor kartu" aria-label="Nomor kartu RFID" className="h-12 min-w-0 flex-1 font-mono tracking-widest" />
                    <Button type="submit" size="lg" disabled={!card.trim()}>Tap</Button>
                  </form>
                  <p className="mt-2 text-xs text-ink-3">Pembaca RFID mengetik nomor kartu lalu Enter secara otomatis.</p>
                </Card>
                <div className="rounded-xl border border-dashed border-line-2 bg-white/70 p-4">
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-magenta uppercase"><Sparkles className="size-3.5" aria-hidden /> Panel demo</p>
                  {staffList.length ? (
                    <>
                      <p className="mb-3 text-xs text-ink-3">Pilih karyawan yang menempelkan kartu (hanya untuk demo):</p>
                      <Select value={staffPick?.id ?? ''} onChange={(e) => setStaffId(e.target.value)}>
                        {staffList.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.unit || 'JIEP'}</option>)}
                      </Select>
                      <Button size="lg" className="mt-3 w-full" disabled={!staffPick} onClick={() => staffPick && tapCard(staffPick.rfid)}>Simulasikan tap kartu</Button>
                    </>
                  ) : (
                    <p className="text-sm text-ink-3">{out ? 'Tidak ada karyawan yang sedang di kantor.' : 'Tidak ada karyawan aktif dengan kartu yang belum check-in. Atur nomor kartu di menu Pengguna & Karyawan.'}</p>
                  )}
                </div>
              </div>
            )}

            {tab === 'manual' && !authed && (
              <div className="mx-auto mt-8 w-full max-w-[460px] text-center">
                <span className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-magenta text-white"><KeyRound className="size-8" aria-hidden /></span>
                <h3 className="mt-5 text-2xl font-bold tracking-tight text-ink">PIN Admin</h3>
                <p className="mt-2 text-ink-2">Jalur bantuan bila QR atau kamera bermasalah. Masukkan PIN admin untuk {out ? 'check-out' : 'check-in'} manual.</p>
                <div className="mt-7">
                  <PinPad value={pin} onChange={setPin} disabled={locked} />
                </div>
                <div className="mt-6 min-h-12" aria-live="polite">
                  {locked ? (
                    <p className="font-semibold text-bad">Terkunci. Coba lagi dalam {secsLeft} detik.</p>
                  ) : pinErr ? (
                    <p className="font-semibold text-bad">{pinErr}</p>
                  ) : null}
                </div>
                <p className="mt-2 rounded-lg border border-dashed border-line-2 bg-white/70 px-3 py-2 text-xs text-ink-3">
                  <Sparkles className="mr-1 inline size-3.5 text-magenta" aria-hidden /> Demo: PIN admin <b className="font-mono text-ink-2">{ADMIN_PIN}</b>. Setiap percobaan tercatat di audit trail.
                </p>
              </div>
            )}

            {tab === 'manual' && authed && reasonFor && (
              <Card className="mx-auto mt-6 w-full max-w-[560px] p-6">
                <KeyBadge />
                <div className="mt-4 flex items-center gap-4">
                  <Avatar name={reasonFor.name} photo={reasonFor.photo} size={56} />
                  <div className="min-w-0">
                    <p className="truncate text-xl font-bold tracking-tight text-ink">{reasonFor.name}</p>
                    <p className="truncate text-sm text-ink-3">{reasonFor.company} · masuk {fmtTime(reasonFor.checkInAt)}</p>
                  </div>
                </div>
                <label className="mt-5 block">
                  <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">Alasan check-out manual</span>
                  <Select value={reasonSel} onChange={(e) => setReasonSel(e.target.value)}>
                    {REASONS.map((r) => <option key={r}>{r}</option>)}
                  </Select>
                </label>
                {reasonSel === 'Lainnya' && (
                  <Textarea value={reasonNote} onChange={(e) => setReasonNote(e.target.value)} placeholder="Tulis alasan…" aria-label="Catatan alasan" className="mt-3" />
                )}
                <p className="mt-4 text-xs text-ink-3">Waktu check-out dicatat sekarang. Alasan dan akses PIN admin masuk ke audit trail.</p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Button size="lg" variant="outline" onClick={() => setReasonFor(null)}>Batal</Button>
                  <Button size="lg" icon={LogOut} onClick={confirmReason}>Catat check-out</Button>
                </div>
              </Card>
            )}

            {tab === 'manual' && authed && !reasonFor && (
              <div className="mt-6">
                <KeyBadge />
                <p className="mt-3 text-ink-2">
                  {out ? 'Pilih visitor yang akan dicatat check-out.' : 'Pilih visitor (yang sudah terdaftar) yang akan dicatat check-in.'}
                </p>
                <div className="relative mt-4 max-w-[560px]">
                  <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
                  <Input
                    autoFocus
                    value={manualQ}
                    onChange={(e) => setManualQ(e.target.value)}
                    placeholder="Cari nama, perusahaan, atau ID visitor…"
                    aria-label="Cari visitor"
                    className="h-12 pl-12"
                  />
                </div>
                <p className="mt-3 text-sm text-ink-3">{manualList.length} dari {demoList.length} visitor</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {demoList.length === 0 && <p className="rounded-xl border border-line bg-white p-6 text-ink-3">{out ? 'Tidak ada visitor di dalam gedung saat ini.' : 'Belum ada visitor yang disetujui.'}</p>}
                  {demoList.length > 0 && manualList.length === 0 && <p className="rounded-xl border border-line bg-white p-6 text-ink-3">Tidak ditemukan visitor dengan kata kunci “{manualQ}”.</p>}
                  {manualList.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => (out ? setReasonFor(v) : finishCheckIn(v, MANUAL))}
                      className="flex cursor-pointer items-center gap-4 rounded-xl border border-line bg-white p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:border-blue hover:shadow-pop"
                    >
                      <Avatar name={v.name} photo={v.photo} size={52} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{v.name}</span>
                        <span className="block truncate text-sm text-ink-3">{v.company} · {out ? `masuk ${fmtTime(v.checkInAt)}` : v.id}</span>
                      </span>
                      {out ? <LogOut className="size-5 text-magenta" aria-hidden /> : <LogIn className="size-5 text-blue" aria-hidden />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'result' && result && (
          <div className="pop-in mx-auto flex max-w-[640px] flex-col items-center text-center">
            {result.ok ? (
              <>
                {result.visitor && <Avatar name={result.visitor.name} photo={result.visitor.photo} size={112} className="pulse-ring ring-4 ring-ok" />}
                <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#e8f7ef] px-4 py-1.5 text-sm font-semibold text-ok"><CheckCircle2 className="size-4" aria-hidden /> Berhasil</span>
              </>
            ) : (
              <span className="inline-flex size-20 items-center justify-center rounded-full bg-[#fdecec] text-bad">{result.title.includes('QR') ? <UserRoundX className="size-10" /> : <ShieldAlert className="size-10" />}</span>
            )}
            <h2 className="mt-5 text-[40px] leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">{result.title}</h2>
            <p className="mt-3 text-lg text-ink-2">{result.text}</p>
            {result.ok && result.visitor && (
              <p className="mt-4 rounded-lg border border-line bg-white px-4 py-2 text-sm text-ink-2 shadow-card">
                {result.visitor.company} · {result.visitor.id}
              </p>
            )}
            <Button size="lg" className="mt-8" onClick={() => reset(true)}>Selesai</Button>
            <p className="mt-3 text-xs text-ink-3">Kembali otomatis dalam beberapa detik…</p>
          </div>
        )}
      </main>
    </div>
  )
}
