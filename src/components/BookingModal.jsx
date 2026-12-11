import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarPlus, Check, ChevronDown, Lock, Save, Users } from 'lucide-react'
import { Button, Field, Input, Modal, Textarea, useToast } from './ui'
import VisitorPicker from './VisitorPicker'
import StaffPicker from './StaffPicker'
import GuestInvites, { checkGuests } from './GuestInvites'
import { useStore } from '../lib/store'
import { activeRooms, findConflicts, totalCapacity } from '../lib/rooms'
import { cx, dayKey, fmtTime } from '../lib/utils'

const pad = (n) => String(n).padStart(2, '0')
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

function blank(date, me) {
  const d = new Date()
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0)
  const e = new Date(d.getTime() + 60 * 60_000)
  const sameDay = dayKey(d.toISOString()) === dayKey(e.toISOString())
  const div = me?.role === 'division_admin'
  return { title: '', bookerName: div ? me.name : '', bookerEmail: div ? me.email ?? '' : '', unit: div ? me.unit ?? '' : '', attendees: '', note: '', date: date ?? dayKey(d.toISOString()), start: hhmm(d), end: sameDay ? hhmm(e) : '23:59' }
}

function fromBooking(b) {
  return { title: b.title, bookerName: b.bookerName, bookerEmail: b.bookerEmail, unit: b.unit === '-' ? '' : b.unit, attendees: String(b.attendees), note: b.note ?? '', date: dayKey(b.startAt), start: hhmm(new Date(b.startAt)), end: hhmm(new Date(b.endAt)) }
}

const Section = ({ n, title, hint, children }) => (
  <section className="mt-6 first:mt-0">
    <h3 className="mb-3 flex items-center gap-2.5 text-[15px] font-bold text-ink">
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-blue text-xs font-bold text-white">{n}</span>
      {title}
      {hint && <span className="text-xs font-normal text-ink-3">{hint}</span>}
    </h3>
    {children}
  </section>
)

// Bagian yang bisa dilipat; ringkasan jumlah tetap terlihat saat tertutup.
const Fold = ({ n, title, hint, count, open, onToggle, error, children }) => (
  <section className="mt-5 rounded-xl border border-line first:mt-0">
    <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-3 text-left">
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-blue text-xs font-bold text-white">{n}</span>
      <span className="min-w-0 flex-1 text-[15px] font-bold text-ink">{title} {hint && <span className="text-xs font-normal text-ink-3">{hint}</span>}</span>
      <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold', error ? 'bg-[#fdecec] text-bad' : count ? 'bg-[#f1f8f3] text-blue' : 'bg-soft text-ink-3')}>{count} dipilih</span>
      <ChevronDown className={cx('size-5 shrink-0 text-ink-3 transition', open && 'rotate-180')} aria-hidden />
    </button>
    {open && <div className="border-t border-line p-4">{children}</div>}
  </section>
)

// Satu form untuk membuat dan mengubah booking: kegiatan, waktu & ruang, dan visitor yang ikut.
export default function BookingModal({ date, booking, onClose }) {
  const { state, session, bookRoom, updateBooking } = useStore()
  const lockUnit = session.role === 'division_admin'
  const toast = useToast()
  const edit = !!booking
  // setelah ada yang check-in, tanggal, jam mulai, dan ruang dikunci agar catatan masuk-keluar tetap benar
  const started = edit && Object.keys(booking.entries ?? {}).length > 0
  const [f, setF] = useState(() => (edit ? fromBooking(booking) : blank(date, session)))
  const [picked, setPicked] = useState(() => (edit ? booking.roomIds : []))
  const [visitorIds, setVisitorIds] = useState(() => (edit ? booking.visitorIds ?? [] : []))
  const [staffIds, setStaffIds] = useState(() => (edit ? booking.staffIds ?? [] : []))
  // tamu baru yang diundang dari booking ini (belum terdaftar sebagai visitor)
  const [guestRows, setGuestRows] = useState([])
  const [openG, setOpenG] = useState(false)
  const invited = edit ? state.invitations.filter((i) => i.bookingId === booking.id) : []
  const pendingInv = invited.filter((i) => i.status === 'invited').length
  const [errors, setErrors] = useState({})
  const [step, setStep] = useState(0)
  const [openV, setOpenV] = useState(false)
  const [openS, setOpenS] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  const startAt = new Date(`${f.date}T${f.start}`)
  const endAt = new Date(`${f.date}T${f.end}`)
  const slotOk = !isNaN(startAt) && !isNaN(endAt) && endAt > startAt

  // ruang yang bentrok pada jam terpilih tidak bisa dipilih
  const busy = useMemo(() => {
    const map = {}
    if (!slotOk) return map
    for (const c of findConflicts(state.bookings, activeRooms().map((r) => r.id), startAt.toISOString(), endAt.toISOString(), booking?.id)) map[c.roomId] ??= c.booking
    return map
  }, [state.bookings, f.date, f.start, f.end]) // eslint-disable-line react-hooks/exhaustive-deps

  const rooms = picked.filter((id) => !busy[id])
  const cap = totalCapacity(rooms)
  const need = Number(f.attendees) || 0
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const startNow = () => {
    const n = new Date()
    n.setSeconds(0, 0)
    const e = new Date(n.getTime() + 60 * 60_000)
    setF((x) => ({ ...x, date: dayKey(n.toISOString()), start: hhmm(n), end: dayKey(e.toISOString()) === dayKey(n.toISOString()) ? hhmm(e) : '23:59' }))
  }

  const STEP_KEYS = [['title', 'bookerName', 'bookerEmail', 'attendees'], ['end', 'rooms'], ['visitors', 'guests']]
  const guestCheck = checkGuests(guestRows, state.allVisitors ?? state.visitors)
  const guests = guestCheck.guests
  const people = visitorIds.length + staffIds.length + guests.length + pendingInv
  const check = () => {
    const e = {}
    if (!f.title.trim()) e.title = 'Isi nama kegiatan.'
    if (!f.bookerName.trim()) e.bookerName = 'Isi nama pemesan.'
    if (!/^\S+@\S+\.\S+$/.test(f.bookerEmail)) e.bookerEmail = 'Email tidak valid.'
    if (!(need > 0)) e.attendees = 'Isi jumlah peserta.'
    if (!slotOk) e.end = 'Jam selesai harus setelah jam mulai.'
    else if (endAt.getTime() <= Date.now()) e.end = 'Jam selesai sudah lewat.'
    if (!rooms.length) e.rooms = 'Pilih minimal satu ruang yang tersedia.'
    else if (cap < need) e.rooms = `Kapasitas ${cap} orang belum cukup untuk ${need} peserta. Tambah ruang lain.`
    if (Object.keys(guestCheck.errors).length) e.guests = 'Lengkapi data tamu undangan yang ditandai merah.'
    if (people > cap) e.visitors = `Visitor, karyawan, dan tamu undangan (${people}) melebihi kapasitas ${cap}. Kurangi yang ikut atau tambah ruang.`
    return e
  }

  const next = () => {
    const e = check()
    const mine = Object.fromEntries(Object.entries(e).filter(([k]) => STEP_KEYS[step].includes(k)))
    setErrors(mine)
    if (Object.keys(mine).length) return
    setStep((x) => Math.min(x + 1, 2))
  }

  function submit() {
    const e = check()
    setErrors(e)
    if (Object.keys(e).length) {
      if (!edit) setStep(Math.max(0, STEP_KEYS.findIndex((ks) => ks.some((k) => e[k]))))
      return
    }
    const data = {
      title: f.title.trim(), bookerName: f.bookerName.trim(), bookerEmail: f.bookerEmail.trim(), unit: f.unit.trim() || '-',
      attendees: need, roomIds: rooms, startAt: startAt.toISOString(), endAt: endAt.toISOString(), note: f.note.trim(), visitorIds, staffIds, guests,
    }
    if (edit) {
      updateBooking(booking.id, data)
      // peserta yang baru ditambahkan ikut diberi tahu lewat email dan WhatsApp
      const fresh = visitorIds.filter((x) => !(booking.visitorIds ?? []).includes(x)).length + staffIds.filter((x) => !(booking.staffIds ?? []).includes(x)).length + guests.length
      toast(fresh ? `Booking diperbarui. ${fresh} peserta baru diberi tahu lewat email dan WhatsApp.` : 'Booking diperbarui.')
    } else {
      bookRoom(data)
      const total = visitorIds.length + staffIds.length + guests.length
      toast(`Booking dibuat. QR dikirim ke ${f.bookerEmail}${total ? `, ${total} peserta diberi tahu lewat email dan WhatsApp` : ''}.`)
    }
    onClose()
  }

  const stepTitles = ['Kegiatan', 'Waktu dan ruang', 'Peserta']
  const pickers = (
    <>
      {/* undang tamu di paling atas supaya tombol Tambah tamu tidak perlu di-scroll */}
      <div className="mb-5 border-b border-line pb-5">
        <GuestInvites
          title={<p className="text-sm font-bold text-ink">Undang tamu baru <span className="text-xs font-normal text-ink-3">(opsional · tamu yang belum terdaftar)</span></p>}
          value={guestRows}
          onChange={setGuestRows}
          errors={errors.guests ? guestCheck.errors : {}}
        />
        {errors.guests && <p className="mt-2 text-xs font-medium text-bad">{errors.guests}</p>}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-bold text-ink">Visitor yang ikut <span className="text-xs font-normal text-ink-3">(opsional)</span></p>
          <VisitorPicker value={visitorIds} onChange={setVisitorIds} cap={Math.max(cap - staffIds.length - guests.length, visitorIds.length) || 1} />
          {!rooms.length && <p className="mt-2 text-xs text-ink-3">Pilih ruang dulu agar batas jumlah yang ikut diketahui.</p>}
        </div>
        <div>
          <p className="mb-2 text-sm font-bold text-ink">Karyawan yang ikut <span className="text-xs font-normal text-ink-3">(opsional)</span></p>
          <StaffPicker value={staffIds} onChange={setStaffIds} cap={Math.max(cap - visitorIds.length - guests.length, staffIds.length) || 1} />
            <p className="mt-2 text-xs text-ink-3">Hanya karyawan yang dipilih di sini yang bisa tap kartu masuk ke ruang ini.</p>
        </div>
      </div>
      {errors.visitors && <p className="mt-3 text-xs font-medium text-bad">{errors.visitors}</p>}
    </>
  )

  if (!edit) {
    return (
      <Modal
        open
        wide={step === 2 ? 'xl' : true}
        onClose={onClose}
        title="Booking Ruang Meeting"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>Batal</Button>
            {step > 0 && <Button variant="outline" icon={ArrowLeft} onClick={() => setStep(step - 1)}>Kembali</Button>}
            {step < 2 ? <Button onClick={next}>Lanjut <ArrowRight className="size-4" aria-hidden /></Button> : <Button icon={CalendarPlus} onClick={submit}>Buat booking</Button>}
          </>
        }
      >
        <ol className="mb-6 flex items-center justify-center gap-2 text-sm">
          {stepTitles.map((t, i) => (
            <li key={t} className="flex items-center gap-2">
              {i > 0 && <span className={cx('h-px w-6 sm:w-10', i <= step ? 'bg-blue' : 'bg-line-2')} aria-hidden />}
              <button type="button" onClick={() => (i <= step ? setStep(i) : next())} aria-current={i === step ? 'step' : undefined} className="flex cursor-pointer items-center gap-1.5">
                <span className={cx('inline-flex size-5 items-center justify-center rounded-full text-[11px] font-bold', i <= step ? 'bg-blue text-white' : 'bg-soft text-ink-3')}>{i < step ? <Check className="size-3" aria-hidden /> : i + 1}</span>
                <span className={cx('font-semibold', i === step ? 'text-ink' : 'text-ink-3', i !== step && 'hidden sm:inline')}>{t}</span>
              </button>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <div className="mx-auto max-w-[640px]">
      <div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama kegiatan" error={errors.title} className="sm:col-span-2"><Input value={f.title} onChange={set('title')} placeholder="mis. Weekly Sync Engineering" /></Field>
          <Field label="Nama pemesan" error={errors.bookerName}><Input value={f.bookerName} onChange={set('bookerName')} placeholder="Nama karyawan" /></Field>
          <Field label="Email pemesan" error={errors.bookerEmail}><Input type="email" value={f.bookerEmail} onChange={set('bookerEmail')} placeholder="nama@perusahaan.com" /></Field>
          <Field label="Divisi (opsional)" hint={lockUnit ? 'Booking dibuat atas nama divisi Anda.' : undefined}><Input value={f.unit} onChange={set('unit')} placeholder="mis. Engineering" disabled={lockUnit} /></Field>
          <Field label="Jumlah peserta" error={errors.attendees}><Input type="number" min="1" value={f.attendees} onChange={set('attendees')} /></Field>
        </div>
      </div>

          </div>
        )}
        {step === 1 && (
          <div className="mx-auto max-w-[720px]">
      <div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Tanggal"><Input type="date" value={f.date} min={dayKey(new Date().toISOString())} onChange={set('date')} disabled={started} /></Field>
          <Field label="Jam mulai"><Input type="time" value={f.start} onChange={set('start')} disabled={started} /></Field>
          <Field label="Jam selesai" error={errors.end}><Input type="time" value={f.end} onChange={set('end')} /></Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!started && <Button variant="outline" size="sm" onClick={startNow}>Mulai sekarang</Button>}
          <span className="text-xs font-semibold text-ink-3">Durasi:</span>
          {[[30, '30 mnt'], [60, '1 jam'], [120, '2 jam'], [180, '3 jam']].map(([m, l]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                const e = new Date(new Date(`${f.date}T${f.start}`).getTime() + m * 60_000)
                setF((x) => ({ ...x, end: dayKey(e.toISOString()) === f.date ? hhmm(e) : '23:59' }))
              }}
              className="cursor-pointer rounded-full border border-line-2 bg-white px-3 py-1 text-xs font-semibold text-ink-2 transition hover:border-blue hover:text-blue"
            >
              {l}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink-2">Ruang <span className="font-normal text-ink-3">(boleh lebih dari satu)</span></p>
            <p className={cx('inline-flex items-center gap-1.5 text-xs font-semibold', need && cap < need ? 'text-bad' : 'text-ink-3')}>
              <Users className="size-3.5" aria-hidden /> Kapasitas {cap} orang{need ? ` · butuh ${need}` : ''}
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {activeRooms().map((r) => {
              const b = busy[r.id]
              const on = rooms.includes(r.id)
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={!!b || started}
                  onClick={() => toggle(r.id)}
                  aria-pressed={on}
                  className={cx(
                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed',
                    b ? 'border-line bg-soft opacity-70' : on ? 'border-blue bg-[#f1f8f3] ring-2 ring-blue/15' : 'border-line-2 bg-white hover:border-blue',
                  )}
                >
                  <span className={cx('mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border', on ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-transparent')}>
                    {b ? <Lock className="size-3 text-ink-4" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{r.name} <span className="font-normal text-ink-3">· {r.floor} · {r.capacity} orang</span></span>
                    {b && <span className="mt-0.5 block text-xs font-medium text-bad">Terpakai: {b.title} ({fmtTime(b.startAt)}–{fmtTime(b.endAt)})</span>}
                  </span>
                </button>
              )
            })}
          </div>
          {errors.rooms && <p className="mt-2 text-xs font-medium text-bad">{errors.rooms}</p>}
        </div>
      </div>

          </div>
        )}
        {step === 2 && (
          <div className="mx-auto max-w-[980px]">
            {pickers}
      <Field label="Catatan (opsional)" className="mt-5"><Textarea value={f.note} onChange={set('note')} className="min-h-16" placeholder="mis. butuh konsumsi atau susunan kursi" /></Field>
      <p className="mt-3 text-xs text-ink-3">Ruang hanya bisa di-check-in <b className="text-ink-2">mulai jam mulai</b>, tidak boleh lebih awal.</p>
            <p className="mt-4 rounded-lg bg-soft px-3 py-2 text-xs text-ink-2">
              <b className="text-ink">{f.title || '-'}</b> · {slotOk ? `${f.date}, ${f.start}–${f.end}` : '-'} · {rooms.length ? rooms.map((id) => activeRooms().find((r) => r.id === id)?.name).join(', ') : '-'} · {need || '-'} peserta (kapasitas {cap})
            </p>
          </div>
        )}
      </Modal>
    )
  }

  return (
    <Modal
      open
      wide="xl"
      onClose={onClose}
      title={edit ? 'Ubah Booking' : 'Booking Ruang Meeting'}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button icon={edit ? Save : CalendarPlus} onClick={submit}>{edit ? 'Simpan perubahan' : 'Buat booking'}</Button>
        </>
      }
    >
      {started && (
        <p className="mb-5 flex items-start gap-2 rounded-lg bg-[#fff6d7] p-3 text-sm text-[#8a5a00]">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden /> Sudah ada yang check-in, jadi tanggal, jam mulai, dan ruang dikunci. Anda masih bisa memperpanjang jam selesai dan mengatur visitor.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
      <div>
      <Section n="1" title="Kegiatan">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama kegiatan" error={errors.title} className="sm:col-span-2"><Input value={f.title} onChange={set('title')} placeholder="mis. Weekly Sync Engineering" /></Field>
          <Field label="Nama pemesan" error={errors.bookerName}><Input value={f.bookerName} onChange={set('bookerName')} placeholder="Nama karyawan" /></Field>
          <Field label="Email pemesan" error={errors.bookerEmail}><Input type="email" value={f.bookerEmail} onChange={set('bookerEmail')} placeholder="nama@perusahaan.com" /></Field>
          <Field label="Divisi (opsional)" hint={lockUnit ? 'Booking dibuat atas nama divisi Anda.' : undefined}><Input value={f.unit} onChange={set('unit')} placeholder="mis. Engineering" disabled={lockUnit} /></Field>
          <Field label="Jumlah peserta" error={errors.attendees}><Input type="number" min="1" value={f.attendees} onChange={set('attendees')} /></Field>
        </div>
      </Section>

      <Section n="2" title="Waktu dan ruang">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Tanggal"><Input type="date" value={f.date} min={dayKey(new Date().toISOString())} onChange={set('date')} disabled={started} /></Field>
          <Field label="Jam mulai"><Input type="time" value={f.start} onChange={set('start')} disabled={started} /></Field>
          <Field label="Jam selesai" error={errors.end}><Input type="time" value={f.end} onChange={set('end')} /></Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!started && <Button variant="outline" size="sm" onClick={startNow}>Mulai sekarang</Button>}
          <span className="text-xs font-semibold text-ink-3">Durasi:</span>
          {[[30, '30 mnt'], [60, '1 jam'], [120, '2 jam'], [180, '3 jam']].map(([m, l]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                const e = new Date(new Date(`${f.date}T${f.start}`).getTime() + m * 60_000)
                setF((x) => ({ ...x, end: dayKey(e.toISOString()) === f.date ? hhmm(e) : '23:59' }))
              }}
              className="cursor-pointer rounded-full border border-line-2 bg-white px-3 py-1 text-xs font-semibold text-ink-2 transition hover:border-blue hover:text-blue"
            >
              {l}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink-2">Ruang <span className="font-normal text-ink-3">(boleh lebih dari satu)</span></p>
            <p className={cx('inline-flex items-center gap-1.5 text-xs font-semibold', need && cap < need ? 'text-bad' : 'text-ink-3')}>
              <Users className="size-3.5" aria-hidden /> Kapasitas {cap} orang{need ? ` · butuh ${need}` : ''}
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {activeRooms().map((r) => {
              const b = busy[r.id]
              const on = rooms.includes(r.id)
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={!!b || started}
                  onClick={() => toggle(r.id)}
                  aria-pressed={on}
                  className={cx(
                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed',
                    b ? 'border-line bg-soft opacity-70' : on ? 'border-blue bg-[#f1f8f3] ring-2 ring-blue/15' : 'border-line-2 bg-white hover:border-blue',
                  )}
                >
                  <span className={cx('mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border', on ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-transparent')}>
                    {b ? <Lock className="size-3 text-ink-4" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{r.name} <span className="font-normal text-ink-3">· {r.floor} · {r.capacity} orang</span></span>
                    {b && <span className="mt-0.5 block text-xs font-medium text-bad">Terpakai: {b.title} ({fmtTime(b.startAt)}–{fmtTime(b.endAt)})</span>}
                  </span>
                </button>
              )
            })}
          </div>
          {errors.rooms && <p className="mt-2 text-xs font-medium text-bad">{errors.rooms}</p>}
        </div>
      </Section>

      </div>
      <div>
      <Fold n="3" title="Visitor yang ikut" hint="(opsional)" count={visitorIds.length} open={openV || !!errors.visitors} onToggle={() => setOpenV((o) => !o)} error={!!errors.visitors}>
        <VisitorPicker value={visitorIds} onChange={setVisitorIds} cap={Math.max(cap - staffIds.length, visitorIds.length) || 1} />
        {!rooms.length && <p className="mt-2 text-xs text-ink-3">Pilih ruang dulu agar batas jumlah yang ikut diketahui.</p>}
      </Fold>
      <Fold n="4" title="Karyawan yang ikut" hint="(opsional)" count={staffIds.length} open={openS || !!errors.visitors} onToggle={() => setOpenS((o) => !o)} error={!!errors.visitors}>
        <StaffPicker value={staffIds} onChange={setStaffIds} cap={Math.max(cap - visitorIds.length, staffIds.length) || 1} />
        <p className="mt-2 text-xs text-ink-3">Hanya karyawan yang dipilih di sini yang bisa tap kartu masuk ke ruang ini.</p>
      </Fold>
      <Fold n="5" title="Tamu undangan" hint="(tamu yang belum terdaftar)" count={invited.length + guests.length} open={openG || !!errors.guests} onToggle={() => setOpenG((o) => !o)} error={!!errors.guests}>
        <GuestInvites value={guestRows} onChange={setGuestRows} errors={errors.guests ? guestCheck.errors : {}} existing={invited} />
        {errors.guests && <p className="mt-2 text-xs font-medium text-bad">{errors.guests}</p>}
      </Fold>
      {errors.visitors && <p className="mt-2 text-xs font-medium text-bad">{errors.visitors}</p>}
      <p className="mt-2 text-xs text-ink-3">Visitor, karyawan, dan tamu undangan bersama tidak boleh melebihi kapasitas ruang. Bisa diisi atau diubah nanti.</p>

      <Field label="Catatan (opsional)" className="mt-5"><Textarea value={f.note} onChange={set('note')} className="min-h-16" placeholder="mis. butuh konsumsi atau susunan kursi" /></Field>
      <p className="mt-3 text-xs text-ink-3">Ruang hanya bisa di-check-in <b className="text-ink-2">mulai jam mulai</b>, tidak boleh lebih awal.</p>
      </div>
      </div>
    </Modal>
  )
}
