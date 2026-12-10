import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock, CreditCard, DoorOpen, KeyRound, LogIn, LogOut, QrCode, ScanFace, Search, ShieldAlert, Sparkles } from 'lucide-react'
import Logo from '../../components/Logo'
import { RoomHome, RoomPicker, UnlockRoom } from '../../components/RoomGateScreens'
import Camera from '../../components/Camera'
import { QRFileButton } from '../../components/QRTools'
import { useQrScan } from '../../lib/qrScan'
import PinPad from '../../components/PinPad'
import { REASONS } from '../../components/CheckoutReasonModal'
import { Button, Card, Input, Select, Textarea } from '../../components/ui'
import { useStore } from '../../lib/store'
import { ADMIN_PIN } from '../../lib/seed'
import { canCheckIn, canStaffEnterRoom, canVisitorEnter, staffInRoom, staffOpen, userByCard, userByToken, entryOf, isInside, vEntryOf, visitorInside, activeRooms, roomById, roomNames, useNow } from '../../lib/rooms'
import { fmtTime } from '../../lib/utils'

const MAX_FAILS = 3
const LOCK_SECONDS = 30
const MANUAL = 'Manual (PIN admin)'
const ROOM_KEY = 'ocv-gate-room'

const loadRoom = () => {
  try {
    const id = localStorage.getItem(ROOM_KEY)
    return activeRooms().some((r) => r.id === id) ? id : null
  } catch {
    return null
  }
}

function Clock24() {
  const t = useNow(1000)
  const d = new Date(t)
  return (
    <div className="text-right leading-tight">
      <p className="text-2xl font-bold tracking-tight text-ink tabular-nums">{d.toLocaleTimeString('id-ID', { hour12: false }).replace(/\./g, ':')}</p>
      <p className="text-xs text-ink-3">{d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    </div>
  )
}

const BackButton = ({ onClick, children = 'Kembali' }) => (
  <button onClick={onClick} className="mb-5 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ink-3 transition hover:text-blue">
    <ArrowLeft className="size-4" /> {children}
  </button>
)

// Gate ruang meeting: check-in hanya setelah jam mulai booking, check-out hanya untuk ruang yang sedang dipakai.
export default function RoomKiosk() {
  const { state, session, logout, roomCheckIn, roomCheckOut, roomVisitorIn, roomVisitorOut, staffRoomIn, staffRoomOut, logAudit } = useStore()
  const { blockedAttempt } = useStore()
  const nav = useNavigate()
  const now = useNow(5000)
  // gate dipasang di depan SATU ruang: ruang dipilih saat setup dan diingat di perangkat ini
  const [roomId, setRoomId] = useState(loadRoom)
  const [mode, setMode] = useState(() => (loadRoom() ? 'home' : 'pick')) // pick | unlock | home | method | result
  const [intent, setIntent] = useState('in')
  const [tab, setTab] = useState('qr')
  const [result, setResult] = useState(null)
  const [code, setCode] = useState('')
  const [demoId, setDemoId] = useState('')
  const [card, setCard] = useState('')
  const [staffId, setStaffId] = useState('')
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState(0)

  // PIN admin untuk jalur manual
  const [authed, setAuthed] = useState(false)
  const [pin, setPin] = useState('')
  const [pinErr, setPinErr] = useState('')
  const [fails, setFails] = useState(0)
  const [lockUntil, setLockUntil] = useState(0)
  const [tick, setTick] = useState(0)
  const [manualQ, setManualQ] = useState('')
  const [reasonFor, setReasonFor] = useState(null)
  const [reasonSel, setReasonSel] = useState(REASONS[0])
  const [reasonNote, setReasonNote] = useState('')

  const room = roomById(roomId)
  const out = intent === 'out'
  const locked = lockUntil > 0
  const secsLeft = Math.max(0, Math.ceil((lockUntil - tick) / 1000))

  // daftar orang di pintu ruang: pemesan (QR booking) dan tiap visitor (QR visitor).
  // Check-in: pemesan, serta visitor dan karyawan yang sudah check-in di lobby (yang belum waktunya tetap tampil agar aturan jam bisa didemokan). Check-out: yang sedang di dalam.
  const demoList = useMemo(() => {
    const items = []
    for (const b of state.bookings) {
      if (!b.roomIds.includes(roomId)) continue
      const live = (b.status === 'booked' || b.status === 'in_use') && new Date(b.endAt).getTime() > now
      if (out ? isInside(b, roomId) : live && !entryOf(b, roomId)) items.push({ key: b.id, b })
      for (const vid of b.visitorIds ?? []) {
        const v = state.visitors.find((x) => x.id === vid)
        if (!v) continue
        if (out ? visitorInside(b, vid, roomId) : live && v.status === 'checked_in' && !visitorInside(b, vid)) items.push({ key: `${b.id}:${vid}`, b, v })
      }
    }
    // karyawan yang di-assign ke booking ruang ini (check-in), atau yang tercatat di dalam (check-out)
    for (const b of state.bookings) {
      if (!b.roomIds.includes(roomId)) continue
      const live = (b.status === 'booked' || b.status === 'in_use') && new Date(b.endAt).getTime() > now
      for (const uid of b.staffIds ?? []) {
        const u = state.users.find((x) => x.id === uid)
        if (!u || u.status !== 'active') continue
        const inRoom = staffInRoom(state.staffLog, roomId).some((e) => e.userId === uid)
        if (out ? inRoom : live && staffOpen(state.staffLog, uid, 'lobby') && !staffOpen(state.staffLog, uid, 'room')) items.push({ key: `${b.id}:s:${uid}`, b, s: u })
      }
    }
    return items.sort((a, c) => new Date(a.b.startAt) - new Date(c.b.startAt))
  }, [state.bookings, state.visitors, state.users, state.staffLog, out, now, roomId])
  const demoItem = demoList.find((i) => i.key === demoId) ?? demoList[0]
  const manualList = useMemo(() => {
    const t = manualQ.trim().toLowerCase()
    return t ? demoList.filter((i) => [i.b.title, i.b.bookerName, i.b.id, i.v?.name ?? '', i.s?.name ?? ''].some((x) => x.toLowerCase().includes(t))) : demoList
  }, [demoList, manualQ])
  // karyawan di pintu ruang: masuk bila aturan terpenuhi, keluar bila tercatat di ruang ini
  const staffInside = staffInRoom(state.staffLog, roomId).map((e) => ({ e, u: state.users.find((x) => x.id === e.userId) })).filter((x) => x.u)
  const staffList = useMemo(
    () =>
      out
        ? staffInRoom(state.staffLog, roomId).map((e) => state.users.find((x) => x.id === e.userId)).filter(Boolean)
        : state.users.filter((u) => u.status === 'active' && u.rfid && staffOpen(state.staffLog, u.id, 'lobby') && !staffOpen(state.staffLog, u.id, 'room')),
    [state.users, state.staffLog, out, roomId],
  )
  const staffPick = staffList.find((u) => u.id === staffId) ?? staffList[0]
  const who = (i) => (i.s ? `${i.s.name} · karyawan` : i.v ? `${i.v.name} · visitor` : `${i.b.bookerName} · pemesan`)

  useEffect(() => {
    if (mode !== 'result') return
    const t = setTimeout(() => reset(), 8000)
    return () => clearTimeout(t)
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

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

  useEffect(() => {
    const needsPin = mode === 'unlock' || (mode === 'method' && tab === 'manual')
    if (!needsPin || authed || pin.length !== 6 || locked) return
    if (pin === ADMIN_PIN) {
      setFails(0)
      setPinErr('')
      setPin('')
      if (mode === 'unlock') {
        logAudit('Gate ruang dibuka untuk ganti ruang', `Dari ruang ${room?.name}`)
        try { localStorage.removeItem(ROOM_KEY) } catch { /* abaikan */ }
        setRoomId(null)
        setMode('pick')
        return
      }
      logAudit(`Akses manual Gate ruang ${room?.name} disahkan PIN admin`, `Mode ${out ? 'check-out' : 'check-in'} ruang manual`)
      setAuthed(true)
      return
    }
    const n = fails + 1
    setFails(n)
    setPin('')
    logAudit('PIN admin salah di Gate ruang', `Percobaan ke-${n}`)
    if (n >= MAX_FAILS) {
      logAudit('Keypad PIN Gate ruang terkunci', `${LOCK_SECONDS} detik setelah ${MAX_FAILS} percobaan salah`)
      setTick(Date.now())
      setLockUntil(Date.now() + LOCK_SECONDS * 1000)
      setPinErr('Terlalu banyak percobaan salah.')
    } else setPinErr(`PIN salah. Sisa percobaan: ${MAX_FAILS - n}.`)
  }, [pin]) // eslint-disable-line react-hooks/exhaustive-deps

  function lock() {
    setAuthed(false)
    setPin('')
    setPinErr('')
    setManualQ('')
    setReasonFor(null)
  }

  function chooseRoom(id) {
    try { localStorage.setItem(ROOM_KEY, id) } catch { /* abaikan */ }
    logAudit('Setup Gate ruang meeting', `Perangkat gate dipasang di ruang ${roomById(id).name}`)
    setRoomId(id)
    setMode('home')
  }

  function reset() {
    setMode(roomId ? 'home' : 'pick')
    setIntent('in')
    setTab('qr')
    setResult(null)
    setCode('')
    setScanning(false)
    setProgress(0)
    lock()
  }

  function openIntent(i) {
    setIntent(i)
    setTab('qr')
    lock()
    setMode('method')
  }

  function selectTab(t) {
    setTab(t)
    lock()
  }

  function fail(title, text, early) {
    setResult({ ok: false, early, title, text })
    setMode('result')
  }

  function doCheckIn(item, method) {
    if (item.s) return staffEnter(item.s, method)
    const { b, v } = item
    if (v) {
      const g = canVisitorEnter(b, v, Date.now(), roomId)
      if (!g.ok) {
        if (g.blocked) blockedAttempt(v.id, `Gate Ruang ${room.name}`)
        return fail(g.blocked ? 'Akses ditolak' : g.early ? 'Belum waktunya masuk' : g.gate ? 'Check-in gate utama dulu' : g.wrongRoom ? 'Bukan ruang ini' : 'Tidak bisa check-in', g.reason, g.early)
      }
      roomVisitorIn(b.id, roomId, v.id, method)
      setResult({ ok: true, alert: v.flag === 'stranger' ? { reason: v.flagReason } : null, booking: b, name: v.name, title: `Selamat datang, ${v.name.split(' ')[0]}`, text: `Check-in visitor berhasil. Silakan masuk ke ruang ${room.name}.` })
      return setMode('result')
    }
    const g = canCheckIn(b, Date.now(), roomId)
    if (!g.ok) return fail(g.early ? 'Belum waktunya masuk' : g.wrongRoom ? 'Bukan ruang ini' : 'Tidak bisa check-in', g.reason, g.early)
    roomCheckIn(b.id, roomId, method)
    setResult({ ok: true, booking: b, name: b.bookerName, title: 'Check-in berhasil', text: `Silakan masuk ke ruang ${room.name}. Ruang dapat dipakai sampai pukul ${fmtTime(b.endAt)}.` })
    setMode('result')
  }

  function doCheckOut(item, method, reason) {
    if (item.s) return staffLeave(item.s, method)
    const { b, v } = item
    if (!b.roomIds.includes(roomId)) return fail('Bukan ruang ini', `Booking ini untuk ${roomNames(b.roomIds)}, bukan ruang ${room.name}.`)
    if (v) {
      if (!visitorInside(b, v.id, roomId)) return fail('Tidak bisa check-out', `${v.name} belum check-in atau sudah check-out dari ruang ${room.name}.`)
      roomVisitorOut(b.id, v.id, reason, method)
      setResult({ ok: true, booking: b, name: v.name, title: 'Check-out berhasil', text: `${v.name} tercatat keluar dari ruang ${room.name}. Terima kasih.` })
      return setMode('result')
    }
    if (!isInside(b, roomId)) return fail('Tidak bisa check-out', `${b.title} belum check-in atau sudah check-out dari ruang ${room.name}.`)
    roomCheckOut(b.id, roomId, reason, method)
    setResult({ ok: true, booking: b, name: b.bookerName, title: 'Check-out berhasil', text: `Ruang ${room.name} kini tersedia untuk pengguna berikutnya. Visitor yang masih di dalam ikut dicatat keluar. Terima kasih.` })
    setMode('result')
  }

  // karyawan masuk/keluar ruang: dipakai oleh kartu RFID, QR, wajah, dan manual
  function staffEnter(u, method) {
    const first = u.name.split(' ')[0]
    const g = canStaffEnterRoom({ user: u, log: state.staffLog, bookings: state.bookings, roomId })
    if (!g.ok) return fail(g.early ? 'Belum waktunya masuk' : g.gate ? 'Check-in gate utama dulu' : 'Tidak bisa check-in', g.reason, g.early)
    staffRoomIn(u.id, roomId, method)
    setResult({ ok: true, booking: g.booking, name: u.name, title: `Selamat datang, ${first}`, text: `Check-in karyawan berhasil. Silakan masuk ke ruang ${room.name}.` })
    setCard('')
    setMode('result')
  }

  function staffLeave(u, method) {
    const first = u.name.split(' ')[0]
    const e = staffInRoom(state.staffLog, roomId).find((x) => x.userId === u.id)
    if (!e) return fail('Tidak bisa check-out', `${u.name} tidak tercatat berada di ruang ${room.name}.`)
    staffRoomOut(u.id, method)
    setResult({ ok: true, booking: state.bookings.find((x) => x.id === e.bookingId), name: u.name, title: `Sampai jumpa, ${first}`, text: `Check-out karyawan dari ruang ${room.name} berhasil.` })
    setCard('')
    setMode('result')
  }

  function tapCard(raw) {
    const u = userByCard(state.users, raw)
    if (!u) return fail('Kartu tidak dikenali', 'Nomor kartu tidak terdaftar. Silakan hubungi admin.')
    return out ? staffLeave(u, 'Kartu RFID') : staffEnter(u, 'Kartu RFID')
  }

  const finish = (item, method) => (out ? doCheckOut(item, method) : doCheckIn(item, method))

  // QR pemesan berawalan RM-, QR visitor berawalan OCV-
  function submitCode(raw) {
    const t = raw.trim().toUpperCase()
    if (!t) return
    if (t.startsWith('EMP')) {
      const u = userByToken(state.users, t)
      if (!u) return fail('QR karyawan tidak dikenali', 'Kode tidak ditemukan. Silakan hubungi admin.')
      return out ? staffLeave(u, 'QR Code') : staffEnter(u, 'QR Code')
    }
    if (t.startsWith('OCV')) {
      const tok = t.replace(/^OCV-?/, '')
      const v = state.visitors.find((x) => x.token === tok)
      if (!v) return fail('QR visitor tidak dikenali', 'Kode tidak ditemukan. Silakan hubungi resepsionis.')
      const live = (x) => x.status === 'booked' || x.status === 'in_use'
      const mine = state.bookings.filter((x) => (x.visitorIds ?? []).includes(v.id))
      const b = mine.find((x) => x.roomIds.includes(roomId) && (out ? visitorInside(x, v.id, roomId) : live(x) && new Date(x.endAt).getTime() > now)) ?? mine.find(live)
      if (!b) return fail('Tidak ada booking', `${v.name} tidak terdaftar di booking ruang manapun.`)
      return finish({ key: `${b.id}:${v.id}`, b, v }, 'QR Code')
    }
    const c = t.replace(/^RM-?/, '')
    const b = state.bookings.find((x) => x.token === c)
    if (!b) return fail('QR tidak dikenali', 'Kode tidak ditemukan. Silakan hubungi resepsionis.')
    finish({ key: b.id, b }, 'QR Code')
  }

  const camRef = useRef(null)
  useQrScan(camRef, mode === 'method' && tab === 'qr' && !scanning, (c) => submitCode(c))

  function simulateFace() {
    if (!demoItem || scanning) return
    setScanning(true)
    setProgress(0)
    let p = 0
    const i = setInterval(() => {
      p += 7 + Math.random() * 9
      if (p >= 100) {
        clearInterval(i)
        setProgress(100)
        setScanning(false)
        setTimeout(() => finish(demoItem, 'Face Recognition'), 350)
      } else setProgress(Math.round(p))
    }, 140)
  }

  function confirmReason() {
    const item = reasonFor
    const r = reasonSel === 'Lainnya' ? reasonNote.trim() || 'Tidak disebutkan' : reasonSel
    setReasonFor(null)
    setReasonSel(REASONS[0])
    setReasonNote('')
    doCheckOut(item, MANUAL, `${r} (PIN admin)`)
  }

  // label jam: bila belum waktunya tampilkan kapan dibuka
  const gateOf = (i) => (i.s ? (out ? { ok: true } : canStaffEnterRoom({ user: i.s, log: state.staffLog, bookings: state.bookings, roomId, now })) : i.v ? canVisitorEnter(i.b, i.v, now, roomId) : canCheckIn(i.b, now, roomId))
  const timeNote = (i) => {
    const g = gateOf(i)
    return g.ok ? 'Bisa check-in sekarang' : g.early ? `Dibuka ${fmtTime(i.b.startAt)}` : g.gate ? 'Belum check-in di gate utama' : 'Waktu habis'
  }

  const renderDemo = ({ label, busyLabel, onRun, busy }) => (
    <div className="rounded-xl border border-dashed border-line-2 bg-white/70 p-4">
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-magenta uppercase"><Sparkles className="size-3.5" aria-hidden /> Panel demo</p>
      {demoList.length ? (
        <>
          <p className="mb-3 text-xs text-ink-3">Pilih orang yang disimulasikan di depan kamera (hanya untuk demo):</p>
          <Select value={demoItem?.key ?? ''} onChange={(e) => setDemoId(e.target.value)} disabled={busy}>
            {demoList.map((i) => <option key={i.key} value={i.key}>{fmtTime(i.b.startAt)} · {who(i)} — {i.b.title}</option>)}
          </Select>
          {!out && demoItem && <p className={`mt-2 text-xs font-medium ${gateOf(demoItem).ok ? 'text-ok' : 'text-[#8a5a00]'}`}>{timeNote(demoItem)}</p>}
          <Button size="lg" className="mt-3 w-full" disabled={!demoItem || busy} onClick={onRun}>{busy ? busyLabel : label}</Button>
        </>
      ) : (
        <p className="text-sm text-ink-3">{out ? `Tidak ada yang sedang berada di ${room?.name}.` : `Tidak ada booking untuk ${room?.name} yang bisa di-check-in. Buat atau ubah booking (jam mulai “sekarang”) lewat menu Ruang Meeting di Resepsionis atau Admin.`}</p>
      )}
    </div>
  )

  const tabCls = (active) =>
    `inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold transition sm:px-5 sm:py-3 sm:text-base ${active ? 'bg-blue text-white shadow-[0_8px_18px_rgba(0,135,63,0.25)]' : 'text-ink-3 hover:bg-tint hover:text-blue'}`

  const BookingRow = ({ item, onClick }) => (
    <button onClick={onClick} className="flex cursor-pointer items-center gap-4 rounded-xl border border-line bg-white p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:border-blue hover:shadow-pop">
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-tint text-blue"><DoorOpen className="size-6" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{who(item)}</span>
        <span className="block truncate text-sm text-ink-3">{item.b.title} · {fmtTime(item.b.startAt)}–{fmtTime(item.b.endAt)}</span>
        {!out && <span className={`block text-xs font-medium ${gateOf(item).ok ? 'text-ok' : 'text-[#8a5a00]'}`}>{timeNote(item)}</span>}
      </span>
      {out ? <LogOut className="size-5 text-magenta" aria-hidden /> : gateOf(item).ok ? <LogIn className="size-5 text-blue" aria-hidden /> : <Clock className="size-5 text-[#8a5a00]" aria-hidden />}
    </button>
  )

  return (
    <div className="hero-bg flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Logo />
        <div className="flex items-center gap-4 sm:gap-6">
          <Clock24 />
          <button
            onClick={() => { logout(); nav('/') }}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-line-2 bg-white text-ink-3 transition hover:border-bad hover:text-bad"
            aria-label="Keluar dari mode gate"
            title={`Keluar (${session?.name})`}
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col justify-center px-5 pb-10 sm:px-8">
        {mode === 'pick' && <RoomPicker bookings={state.bookings} now={now} onPick={chooseRoom} />}

        {mode === 'unlock' && (
          <UnlockRoom room={room} pin={pin} setPin={setPin} locked={locked} secsLeft={secsLeft} pinErr={pinErr} onBack={() => { lock(); setMode('home') }} />
        )}

        {mode === 'home' && room && (
          <RoomHome
            room={room}
            bookings={state.bookings}
            visitors={state.visitors}
            staff={staffInside.map((x) => x.u)}
            now={now}
            onIn={() => openIntent('in')}
            onOut={() => openIntent('out')}
            onChangeRoom={() => { lock(); setMode('unlock') }}
           
          />
        )}

        {mode === 'method' && (
          <div className="pop-in">
            <BackButton onClick={reset} />
            <div className="flex items-center gap-3">
              <span className={`inline-flex size-12 items-center justify-center rounded-xl text-white ${out ? 'bg-magenta' : 'bg-blue'}`}>
                {out ? <LogOut className="size-6" aria-hidden /> : <LogIn className="size-6" aria-hidden />}
              </span>
              <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{out ? 'Check-out' : 'Check-in'} · {room?.name}</h2>
            </div>
            <p className="mt-3 max-w-[640px] text-ink-2">
              {out ? `Verifikasi tiap orang yang keluar. Check-out pemesan mengakhiri pemakaian ruang ${room?.name}.` : `Hanya untuk booking ruang ${room?.name}. Pemesan scan QR booking, tiap visitor scan QR visitornya sendiri. Visitor harus sudah check-in di gate utama dan jam booking sudah tiba.`}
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
                  <p className="mt-3 text-center text-sm text-ink-3">{tab === 'qr' ? 'Posisikan QR booking (pemesan) atau QR visitor di dalam bingkai.' : 'Posisikan wajah di dalam oval, lepas masker/kacamata hitam.'}</p>
                </div>

                <div className="space-y-4">
                  {tab === 'qr' ? (
                    <>
                      <p className="text-[15px] text-ink-2">Tidak bisa scan? Ketik kode di bawah QR: RM-… pemesan, OCV-… visitor, EMP-… karyawan.</p>
                      <form onSubmit={(e) => { e.preventDefault(); submitCode(code) }} className="flex gap-2">
                        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="RM-…, OCV-…, atau EMP-…" aria-label="Kode QR" className="h-12 min-w-0 flex-1 font-mono tracking-widest" />
                        <Button type="submit" size="lg" disabled={!code.trim()}>Cek kode</Button>
                      </form>
                      <QRFileButton onCode={submitCode} />
                      {renderDemo({ label: 'Simulasikan scan QR', onRun: () => demoItem && finish(demoItem, 'QR Code') })}
                    </>
                  ) : (
                    <>
                      <p className="text-[15px] text-ink-2">Kamera terbuka untuk verifikasi wajah pemesan atau visitor. Pencocokan wajah pada demo ini disimulasikan.</p>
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
                  <p className="mt-2 max-w-[380px] text-ink-2">
                    Untuk karyawan JIEP. {out ? `Tap untuk keluar dari ruang ${room?.name}.` : `Tap untuk masuk ke ruang ${room?.name}. Harus sudah check-in di gate utama (kantor) dan ada kegiatan yang sedang berjalan.`}
                  </p>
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
                    <p className="text-sm text-ink-3">{out ? `Tidak ada karyawan yang tercatat di ${room?.name}.` : 'Tidak ada karyawan yang siap masuk. Karyawan harus punya kartu dan sudah check-in di Gate Visitor (tab Tap Kartu) lebih dulu.'}</p>
                  )}
                </div>
              </div>
            )}

            {tab === 'manual' && !authed && (
              <div className="mx-auto mt-8 w-full max-w-[460px] text-center">
                <span className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-magenta text-white"><KeyRound className="size-8" aria-hidden /></span>
                <h3 className="mt-5 text-2xl font-bold tracking-tight text-ink">PIN Admin</h3>
                <p className="mt-2 text-ink-2">Jalur bantuan bila QR atau kamera bermasalah. Jam booking tetap berlaku untuk check-in manual.</p>
                <div className="mt-7"><PinPad value={pin} onChange={setPin} disabled={locked} /></div>
                <div className="mt-6 min-h-12" aria-live="polite">
                  {locked ? <p className="font-semibold text-bad">Terkunci. Coba lagi dalam {secsLeft} detik.</p> : pinErr ? <p className="font-semibold text-bad">{pinErr}</p> : null}
                </div>
                <p className="mt-2 rounded-lg border border-dashed border-line-2 bg-white/70 px-3 py-2 text-xs text-ink-3">
                  <Sparkles className="mr-1 inline size-3.5 text-magenta" aria-hidden /> Demo: PIN admin <b className="font-mono text-ink-2">{ADMIN_PIN}</b>. Setiap percobaan tercatat di audit trail.
                </p>
              </div>
            )}

            {tab === 'manual' && authed && reasonFor && (
              <Card className="mx-auto mt-6 w-full max-w-[560px] p-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff3e6] px-3 py-1 text-xs font-semibold text-magenta"><KeyRound className="size-3.5" aria-hidden /> Disahkan PIN admin</span>
                <p className="mt-4 truncate text-xl font-bold tracking-tight text-ink">{who(reasonFor)}</p>
                <p className="truncate text-sm text-ink-3">Ruang {room.name} · masuk {fmtTime((reasonFor.s ? staffInRoom(state.staffLog, roomId).find((x) => x.userId === reasonFor.s.id) : reasonFor.v ? vEntryOf(reasonFor.b, reasonFor.v.id) : entryOf(reasonFor.b, roomId))?.inAt)}</p>
                <label className="mt-5 block">
                  <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">Alasan check-out manual</span>
                  <Select value={reasonSel} onChange={(e) => setReasonSel(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</Select>
                </label>
                {reasonSel === 'Lainnya' && <Textarea value={reasonNote} onChange={(e) => setReasonNote(e.target.value)} placeholder="Tulis alasan…" aria-label="Catatan alasan" className="mt-3" />}
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Button size="lg" variant="outline" onClick={() => setReasonFor(null)}>Batal</Button>
                  <Button size="lg" icon={LogOut} onClick={confirmReason}>Catat check-out</Button>
                </div>
              </Card>
            )}

            {tab === 'manual' && authed && !reasonFor && (
              <div className="mt-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff3e6] px-3 py-1 text-xs font-semibold text-magenta"><KeyRound className="size-3.5" aria-hidden /> Disahkan PIN admin</span>
                <p className="mt-3 text-ink-2">{out ? 'Pilih orang yang akan dicatat check-out.' : 'Pilih orang yang akan dicatat check-in. Yang belum waktunya atau belum check-in di gate utama akan ditolak.'}</p>
                <div className="relative mt-4 max-w-[560px]">
                  <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
                  <Input autoFocus value={manualQ} onChange={(e) => setManualQ(e.target.value)} placeholder="Cari nama, kegiatan, atau ID booking…" aria-label="Cari booking" className="h-12 pl-12" />
                </div>
                <p className="mt-3 text-sm text-ink-3">{manualList.length} dari {demoList.length} orang</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {demoList.length === 0 && <p className="rounded-xl border border-line bg-white p-6 text-ink-3">{out ? `Tidak ada yang sedang berada di ${room?.name}.` : `Tidak ada yang menunggu check-in di ${room?.name}.`}</p>}
                  {demoList.length > 0 && manualList.length === 0 && <p className="rounded-xl border border-line bg-white p-6 text-ink-3">Tidak ditemukan booking dengan kata kunci “{manualQ}”.</p>}
                  {manualList.map((i) => <BookingRow key={i.key} item={i} onClick={() => (out ? setReasonFor(i) : doCheckIn(i, MANUAL))} />)}
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'result' && result && (
          <div className="pop-in mx-auto flex max-w-[640px] flex-col items-center text-center">
            {result.ok ? (
              <>
                <span className="inline-flex size-24 items-center justify-center rounded-full bg-[#e8f7ef] text-ok"><DoorOpen className="size-12" aria-hidden /></span>
                <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#e8f7ef] px-4 py-1.5 text-sm font-semibold text-ok"><CheckCircle2 className="size-4" aria-hidden /> Berhasil</span>
              </>
            ) : (
              <span className={`inline-flex size-20 items-center justify-center rounded-full ${result.early ? 'bg-[#fff6d7] text-[#8a5a00]' : 'bg-[#fdecec] text-bad'}`}>
                {result.early ? <Clock className="size-10" /> : <ShieldAlert className="size-10" />}
              </span>
            )}
            <h2 className="mt-5 text-[40px] leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">{result.title}</h2>
            <p className="mt-3 text-lg text-ink-2">{result.text}</p>
            {result.alert && (
              <div role="alert" className="mt-5 flex w-full items-start gap-3 rounded-xl border border-[#f3d27a] bg-[#fff6d7] p-4 text-left text-[#8a5a00]">
                <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
                <span><b className="block">PERHATIAN PETUGAS: visitor ditandai STRANGER</b>Periksa identitas dan dampingi visitor selama berada di area.</span>
              </div>
            )}
            {result.ok && result.booking && (
              <p className="mt-4 rounded-lg border border-line bg-white px-4 py-2 text-sm text-ink-2 shadow-card">
                {result.name} · {result.booking.title} · Ruang {room?.name} · {fmtTime(result.booking.startAt)}–{fmtTime(result.booking.endAt)}
              </p>
            )}
            <Button size="lg" className="mt-8" onClick={reset}>Selesai</Button>
            <p className="mt-3 text-xs text-ink-3">Kembali otomatis dalam beberapa detik…</p>
          </div>
        )}
      </main>
    </div>
  )
}
