import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarCheck, CalendarPlus, ChevronLeft, ChevronRight, Clock, DoorOpen, Search } from 'lucide-react'
import { Badge, Button, Card, CardHeader, Input, PageHeader, StatCard } from '../../components/ui'
import BookingDetailModal from '../../components/BookingDetailModal'
import BookingModal from '../../components/BookingModal'
import RoomTimeline from '../../components/RoomTimeline'
import { useStore } from '../../lib/store'
import { effectiveStatus, entryOf, matchBooking, matchRoom, ROOM_STATUS, ROOMS, roomNames, roomsBase, shiftDay, useNow } from '../../lib/rooms'
import { dayKey, fmtDay, fmtTime } from '../../lib/utils'

// Halaman detail satu tanggal: semua ruang yang dibooking beserta jadwal jam tiap ruang
export default function RoomDayPage() {
  const { date } = useParams()
  const { state, session } = useStore()
  const nav = useNavigate()
  const now = useNow()
  const [sel, setSel] = useState(null)
  const [adding, setAdding] = useState(false)
  const canBook = session.role !== 'receptionist'
  const [tab, setTab] = useState('hours')
  const [q, setQ] = useState('')
  const base = roomsBase(session.role)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return <Navigate to={`${base}/rooms`} replace />

  const todayKey = dayKey(new Date(now).toISOString())
  const day = state.bookings.filter((b) => b.status !== 'cancelled' && dayKey(b.startAt) === date)
  const rooms = ROOMS.filter((r) => r.active !== false || day.some((b) => b.roomIds.includes(r.id)))
    .map((room) => ({ room, slots: day.filter((b) => b.roomIds.includes(room.id)).sort((a, b) => new Date(a.startAt) - new Date(b.startAt)) }))
  const booked = rooms.filter((r) => r.slots.length)
  // pencarian: nama ruang, atau kegiatan/pemesan/visitor pada booking di ruang itu
  const shown = q.trim()
    ? booked.map((r) => (matchRoom(r.room, q) ? r : { ...r, slots: r.slots.filter((b) => matchBooking(b, q, state.visitors)) })).filter((r) => r.slots.length)
    : booked
  const free = rooms.filter((r) => !r.slots.length)
  const go = (d) => nav(`${base}/rooms/day/${d}`)

  return (
    <>
      <Link to={`${base}/rooms`} state={{ tab: 'calendar', month: date.slice(0, 7) }} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-ink-3 transition hover:text-blue">
        <ArrowLeft className="size-4" aria-hidden /> Kembali ke kalender booking
      </Link>
      <PageHeader
        title={fmtDay(`${date}T12:00`)}
        subtitle="Semua ruang yang dibooking pada tanggal ini beserta jadwal jamnya."
        actions={
          <>
            <div className="inline-flex h-10 items-center overflow-hidden rounded-full border border-line-2 bg-white shadow-card" role="group" aria-label="Pilih tanggal">
              <button onClick={() => go(shiftDay(date, -1))} aria-label="Hari sebelumnya" className="inline-flex h-full w-10 cursor-pointer items-center justify-center text-ink-3 transition hover:bg-tint hover:text-blue">
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && go(e.target.value)}
                aria-label="Pilih tanggal"
                className="h-full w-[148px] cursor-pointer border-x border-line bg-transparent px-3 text-center text-sm font-semibold text-ink outline-none focus-visible:bg-tint"
              />
              <button onClick={() => go(shiftDay(date, 1))} aria-label="Hari berikutnya" className="inline-flex h-full w-10 cursor-pointer items-center justify-center text-ink-3 transition hover:bg-tint hover:text-blue">
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
            <Button variant="outline" disabled={date === todayKey} onClick={() => go(todayKey)} className="h-10">Hari ini</Button>
            {canBook && <Button icon={CalendarPlus} onClick={() => setAdding(true)} className="h-10">Booking Ruang</Button>}
          </>
        }
      />

      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Ruang dibooking" value={`${booked.length}/${rooms.length}`} icon={DoorOpen} accent="magenta" />
        <StatCard label="Total booking" value={day.length} icon={CalendarCheck} />
        <StatCard label="Ruang kosong seharian" value={free.length} icon={DoorOpen} accent="ok" />
      </div>

      <div role="tablist" aria-label="Tampilan tanggal" className="mt-5 mb-4 flex w-[360px] max-w-full gap-1 rounded-full border border-line bg-white p-1.5 shadow-card">
        {[['hours', 'Jadwal', Clock], ['rooms', `Ruang (${booked.length})`, DoorOpen]].map(([k, label, Icon]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold transition ${tab === k ? 'bg-blue text-white shadow-[0_8px_18px_rgba(0,135,63,0.25)]' : 'text-ink-3 hover:bg-tint hover:text-blue'}`}
          >
            <Icon className="size-4 shrink-0" aria-hidden /> <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'hours' && <RoomTimeline date={date} bookings={state.bookings} now={now} onSelect={setSel} />}

      {tab === 'rooms' && booked.length > 0 && (
        <div className="relative mb-4 max-w-[460px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari ruang, kegiatan, pemesan, atau visitor…" aria-label="Cari ruang" className="h-11 pl-11" />
        </div>
      )}

      {tab === 'rooms' && (booked.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-3">Belum ada ruang yang dibooking pada tanggal ini.</Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {shown.map(({ room, slots }) => (
            <Card key={room.id} className="overflow-hidden">
              <CardHeader title={room.name} subtitle={`${room.floor} · kapasitas ${room.capacity} orang`} action={<Badge tone="info">{slots.length} booking</Badge>} />
              <ul className="divide-y divide-[#e9f1ec]">
                {slots.map((b) => {
                  const en = entryOf(b, room.id)
                  const st = en ? (en.outAt ? 'done' : 'in_use') : effectiveStatus(b, now)
                  return (
                    <li key={b.id}>
                      <button onClick={() => setSel(b.id)} className="flex w-full cursor-pointer items-start gap-3 px-5 py-3.5 text-left transition hover:bg-[#f4f9f6]">
                        <span className="w-[106px] shrink-0 font-bold text-blue tabular-nums">{fmtTime(b.startAt)}–{fmtTime(b.endAt)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink">{b.title}</span>
                          <span className="block text-sm text-ink-3">{b.bookerName} · {b.unit} · {b.attendees} peserta</span>
                          {b.roomIds.length > 1 && <span className="block text-xs text-ink-3">Bersama {roomNames(b.roomIds.filter((x) => x !== room.id))}</span>}
                        </span>
                        <Badge tone={ROOM_STATUS[st].tone}>{ROOM_STATUS[st].label}</Badge>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ))}
        </div>
      ))}
      {tab === 'rooms' && q.trim() && booked.length > 0 && shown.length === 0 && <Card className="p-8 text-center text-sm text-ink-3">Tidak ada ruang atau booking yang cocok dengan “{q}”.</Card>}
      {tab === 'rooms' && !q.trim() && free.length > 0 && booked.length > 0 && <p className="mt-4 text-sm text-ink-3"><b className="text-ink-2">Kosong seharian:</b> {free.map((r) => r.room.name).join(', ')}</p>}

      {sel && <BookingDetailModal bookingId={sel} now={now} onClose={() => setSel(null)} />}
      {adding && <BookingModal date={date >= todayKey ? date : todayKey} onClose={() => setAdding(false)} />}
    </>
  )
}
