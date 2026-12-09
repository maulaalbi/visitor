import { ArrowLeft, DoorOpen, KeyRound, LogIn, LogOut, Sparkles, Users } from 'lucide-react'
import PinPad from './PinPad'
import { Badge, Button, Card } from './ui'
import { bookingInRoomAt, effectiveStatus, entryOf, isInside, activeRooms, visitorsInside } from '../lib/rooms'
import { ADMIN_PIN } from '../lib/seed'
import { fmtTime } from '../lib/utils'

const BackButton = ({ onClick, children = 'Kembali' }) => (
  <button onClick={onClick} className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ink-3 transition hover:text-blue">
    <ArrowLeft className="size-4" /> {children}
  </button>
)

function ModeCard({ icon: Icon, title, text, onClick, tone }) {
  return (
    <button onClick={onClick} className="group flex cursor-pointer flex-col items-start rounded-2xl border border-line bg-white p-6 text-left shadow-card transition duration-200 hover:-translate-y-1 hover:border-blue hover:shadow-pop sm:p-7">
      <span className={`inline-flex size-14 items-center justify-center rounded-xl text-white ${tone}`}><Icon className="size-7" aria-hidden /></span>
      <span className="mt-5 text-2xl font-bold tracking-tight text-ink">{title}</span>
      <span className="mt-2 text-[15px] leading-6 text-ink-3">{text}</span>
    </button>
  )
}

const stateOf = (cur, roomId) => {
  const inside = !!cur && isInside(cur, roomId)
  return { inside, tone: inside ? 'warn' : cur ? 'info' : 'ok', label: inside ? 'Sudah di dalam' : cur ? 'Menunggu masuk' : 'Kosong' }
}

// Setup: staf memilih ruang tempat perangkat gate dipasang
export function RoomPicker({ bookings, now, onPick }) {
  return (
    <div className="fade-up">
      <p className="text-xs font-semibold tracking-[0.26em] text-magenta uppercase">Setup Gate Ruang Meeting</p>
      <h1 className="mt-3 text-[36px] leading-[1.06] font-extrabold tracking-tight text-ink sm:text-[52px]">
        Pilih <span className="text-brand-gradient">ruang meeting.</span>
      </h1>
      <p className="mt-3 max-w-[660px] text-lg text-ink-2">
        Tiap ruang punya gate sendiri. Pilih ruang tempat perangkat ini dipasang, maka check-in dan check-out di sini hanya tercatat untuk ruang tersebut.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {activeRooms().map((r) => {
          const st = stateOf(bookingInRoomAt(bookings, r.id, now), r.id)
          return (
            <button key={r.id} onClick={() => onPick(r.id)} className="flex cursor-pointer flex-col items-start rounded-2xl border border-line bg-white p-5 text-left shadow-card transition duration-200 hover:-translate-y-1 hover:border-blue hover:shadow-pop">
              <span className="inline-flex size-12 items-center justify-center rounded-xl bg-blue text-white"><DoorOpen className="size-6" aria-hidden /></span>
              <span className="mt-4 text-xl font-bold tracking-tight text-ink">{r.name}</span>
              <span className="text-sm text-ink-3">{r.floor} · kapasitas {r.capacity} orang</span>
              <span className="mt-3"><Badge tone={st.tone}>{st.label}</Badge></span>
            </button>
          )
        })}
      </div>
      <p className="mt-6 text-sm text-ink-3">Setup dilakukan admin atau staf sekali saja. Memilih ulang ruang nanti membutuhkan PIN admin.</p>
    </div>
  )
}

// Layar PIN untuk memindahkan gate ke ruang lain
export function UnlockRoom({ room, pin, setPin, locked, secsLeft, pinErr, onBack }) {
  return (
    <div className="pop-in mx-auto w-full max-w-[460px] text-center">
      <div className="mb-4 text-left"><BackButton onClick={onBack} /></div>
      <span className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-magenta text-white"><KeyRound className="size-8" aria-hidden /></span>
      <h3 className="mt-5 text-2xl font-bold tracking-tight text-ink">Ganti ruang gate</h3>
      <p className="mt-2 text-ink-2">Gate ini terpasang di ruang {room?.name}. Masukkan PIN admin untuk memindahkannya ke ruang lain.</p>
      <div className="mt-7"><PinPad value={pin} onChange={setPin} disabled={locked} /></div>
      <div className="mt-6 min-h-12" aria-live="polite">
        {locked ? <p className="font-semibold text-bad">Terkunci. Coba lagi dalam {secsLeft} detik.</p> : pinErr ? <p className="font-semibold text-bad">{pinErr}</p> : null}
      </div>
      <p className="mt-2 rounded-lg border border-dashed border-line-2 bg-white/70 px-3 py-2 text-xs text-ink-3">
        <Sparkles className="mr-1 inline size-3.5 text-magenta" aria-hidden /> Demo: PIN admin <b className="font-mono text-ink-2">{ADMIN_PIN}</b>.
      </p>
    </div>
  )
}

// Layar awal gate: khusus satu ruang
export function RoomHome({ room, bookings, visitors, staff = [], now, onIn, onOut, onChangeRoom }) {
  const cur = bookingInRoomAt(bookings, room.id, now)
  const st = stateOf(cur, room.id)
  const people = cur ? visitorsInside(cur, room.id).map((id) => visitors.find((v) => v.id === id)).filter(Boolean) : []
  const today = bookings
    .filter((b) => b.status !== 'cancelled' && b.roomIds.includes(room.id) && new Date(b.startAt).toDateString() === new Date(now).toDateString())
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt))
  const LABEL = { done: 'Selesai', in_use: 'Di dalam', booked: 'Terjadwal', no_show: 'Tidak hadir' }
  const TONE = { done: 'muted', in_use: 'warn', booked: 'info', no_show: 'warn' }

  return (
    <div className="fade-up">
      <div className="mb-6 flex flex-wrap items-center justify-end gap-3">
        <Button variant="outline" size="sm" icon={KeyRound} onClick={onChangeRoom}>Ganti ruang</Button>
      </div>
      <p className="text-xs font-semibold tracking-[0.26em] text-magenta uppercase">Gate Ruang Meeting · {room.floor}</p>
      <h1 className="mt-3 text-[40px] leading-[1.06] font-extrabold tracking-tight text-ink sm:text-[56px]">
        Ruang <span className="text-brand-gradient">{room.name}.</span>
      </h1>
      <p className="mt-3 max-w-[660px] text-lg text-ink-2">
        Check-in di sini hanya untuk ruang {room.name}, dan baru bisa <b className="text-ink">mulai jam booking</b>. Tidak ada yang bisa masuk lebih awal.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <ModeCard icon={LogIn} title={`Check-in ${room.name}`} text="Sudah waktunya meeting? Verifikasi dengan QR booking, wajah, atau bantuan admin." tone="bg-blue" onClick={onIn} />
        <ModeCard icon={LogOut} title={`Check-out ${room.name}`} text="Meeting selesai? Catat agar ruang bisa dipakai tim lain." tone="bg-magenta" onClick={onOut} />
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card className="p-5" aria-label="Kondisi ruang">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight text-ink">Kondisi ruang</h2>
            <Badge tone={st.tone}>{st.label}</Badge>
          </div>
          {cur ? (
            <>
              <p className="mt-3 font-semibold text-ink">{cur.title}</p>
              <p className="text-sm text-ink-3">{fmtTime(cur.startAt)}–{fmtTime(cur.endAt)} · {cur.bookerName}</p>
              {st.inside || people.length || staff.length ? (
                <div className="mt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
                    <Users className="size-3.5" aria-hidden /> Di dalam ruangan{st.inside ? ` · pemesan masuk ${fmtTime(entryOf(cur, room.id).inAt)}` : ''}
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {st.inside && <li className="text-ink">{cur.bookerName} <span className="text-ink-3">· pemesan</span></li>}
                    {staff.map((u) => <li key={u.id} className="text-ink">{u.name} <span className="text-ink-3">· karyawan, {u.unit || 'JIEP'}</span></li>)}
                    {people.map((v) => <li key={v.id} className="text-ink">{v.name} <span className="text-ink-3">· visitor, {v.company}</span></li>)}
                    {cur.attendees > 0 && <li className="text-xs text-ink-3">+ {cur.attendees} peserta internal</li>}
                  </ul>
                </div>
              ) : (
                <p className="mt-3 text-sm text-ink-3">Jam booking sudah tiba. Menunggu check-in di gate ini.</p>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-3">Tidak ada yang memakai ruang ini sekarang.</p>
          )}
        </Card>

        <Card className="overflow-hidden" aria-label="Jadwal ruang hari ini">
          <div className="border-b border-line px-5 py-4"><h2 className="text-lg font-bold tracking-tight text-ink">Jadwal {room.name} hari ini</h2></div>
          {today.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-3">Tidak ada booking hari ini.</p>
          ) : (
            <ul className="max-h-[260px] divide-y divide-[#e9f1ec] overflow-y-auto">
              {today.map((b) => {
                const e = entryOf(b, room.id)
                const s = e ? (e.outAt ? 'done' : 'in_use') : effectiveStatus(b, now)
                return (
                  <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="w-24 shrink-0 text-sm font-semibold text-ink-2 tabular-nums">{fmtTime(b.startAt)}–{fmtTime(b.endAt)}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{b.title}</span><span className="block truncate text-xs text-ink-3">{b.bookerName}</span></span>
                    <Badge tone={TONE[s] ?? 'muted'}>{LABEL[s] ?? 'Selesai'}</Badge>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
