import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CalendarCheck, CalendarDays, CalendarPlus, DoorOpen, Search } from 'lucide-react'
import { Badge, Button, Card, CardHeader, EmptyState, Input, PageHeader } from '../../components/ui'
import BookingCalendar from '../../components/BookingCalendar'
import BookingDetailModal from '../../components/BookingDetailModal'
import BookingModal from '../../components/BookingModal'
import RoomOccupancy from '../../components/RoomOccupancy'
import { useStore } from '../../lib/store'
import { activeRooms, bookingInRoomAt, canCheckIn, effectiveStatus, entryOf, isInside, matchBooking, ROOM_STATUS, roomNames, roomsBase, useNow } from '../../lib/rooms'
import { cx, dayKey, fmtDate, fmtTime } from '../../lib/utils'

// Menu Ruang Meeting (Resepsionis dan Admin): dua tampilan saja, Hari ini dan Kalender.
export default function RoomsPage() {
  const { state, session } = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const base = roomsBase(session.role)
  const now = useNow()
  const todayKey = dayKey(new Date(now).toISOString())
  const [tab, setTab] = useState(loc.state?.tab ?? 'today')
  const [month, setMonth] = useState(loc.state?.month ?? todayKey.slice(0, 7))
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  // Resepsionis hanya melihat jadwal dan mencatat check-in manual, tidak membuat booking
  const canBook = session.role !== 'receptionist'
  // Admin Divisi: tampilkan semua booking atau hanya booking divisinya
  const division = session.role === 'division_admin'
  const [scope, setScope] = useState('all') // all | mine
  const [sel, setSel] = useState(null)

  const rooms = activeRooms()
  const freeNow = rooms.filter((r) => !bookingInRoomAt(state.bookings, r.id, now)).length
  const rows = useMemo(() => {
    const list = q.trim() ? state.bookings.filter((b) => matchBooking(b, q, state.visitors)) : state.bookings.filter((b) => b.status !== 'cancelled' && dayKey(b.startAt) === todayKey)
    const scoped = division && scope === 'mine' ? list.filter((b) => b.unit === session.unit) : list
    return [...scoped].sort((a, b) => (q.trim() ? new Date(b.startAt) - new Date(a.startAt) : new Date(a.startAt) - new Date(b.startAt)))
  }, [state.bookings, state.visitors, todayKey, q, division, scope, session.unit])

  // keterangan singkat tindakan berikutnya untuk tiap booking
  const hint = (b) => {
    const st = effectiveStatus(b, now)
    if (st !== 'booked' && st !== 'in_use') return null
    const inside = b.roomIds.filter((r) => isInside(b, r))
    if (inside.length) return { ok: true, text: `Sedang di dalam: ${roomNames(inside)}` }
    const g = canCheckIn(b, now, b.roomIds.find((r) => !entryOf(b, r)))
    if (g.ok) return { ok: true, text: 'Sudah bisa check-in di pintu ruang' }
    return g.early ? { text: `Check-in dibuka pukul ${fmtTime(b.startAt)}` } : null
  }

  const TABS = [['today', 'Hari ini', DoorOpen], ['calendar', 'Kalender', CalendarDays]]

  return (
    <>
      <PageHeader title="Ruang Meeting" subtitle={canBook ? 'Booking ruang, ubah bila perlu, lalu check-in di pintu ruang.' : 'Jadwal dan status ruang meeting. Booking dibuat oleh Admin atau Admin Divisi.'} actions={canBook && <Button size="lg" icon={CalendarPlus} onClick={() => setAdding(true)}>Booking Ruang</Button>} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Tampilan ruang meeting" className="flex w-[300px] max-w-full gap-1 rounded-full border border-line bg-white p-1.5 shadow-card">
          {TABS.map(([k, label, Icon]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold transition ${tab === k ? 'bg-blue text-white shadow-[0_8px_18px_rgba(0,135,63,0.25)]' : 'text-ink-3 hover:bg-tint hover:text-blue'}`}
            >
              <Icon className="size-4 shrink-0" aria-hidden /> {label}
            </button>
          ))}
        </div>
        {tab === 'today' && (
          <>
            <div className="relative min-w-[220px] flex-1 sm:max-w-[420px]">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari ruang, kegiatan, pemesan, atau visitor…" aria-label="Cari ruang meeting" className="h-11 pl-11" />
            </div>
            {q.trim() ? <Button variant="ghost" size="sm" onClick={() => setQ('')}>Hapus pencarian</Button> : <p className="text-sm text-ink-3"><b className="text-ink-2">{freeNow} dari {rooms.length}</b> ruang kosong sekarang</p>}
          </>
        )}
      </div>

      {tab === 'today' && (
        <div className="grid gap-4 md:h-[calc(100dvh-290px)] md:min-h-[420px] md:grid-cols-2">
          <Card className="flex min-h-0 max-h-[460px] flex-col overflow-hidden md:max-h-none">
            <CardHeader title={q.trim() ? 'Hasil pencarian booking' : 'Booking hari ini'} subtitle={q.trim() ? `${rows.length} booking cocok dengan “${q}” (semua tanggal)` : `${rows.length} booking${division && scope === 'mine' ? ` divisi ${session.unit}` : ''}`}
              action={division && (
                <div role="group" aria-label="Filter booking" className="flex gap-1 rounded-full border border-line bg-white p-1">
                  {[['all', 'Semua'], ['mine', `Divisi ${session.unit}`]].map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={scope === k} onClick={() => setScope(k)} className={cx('cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition', scope === k ? 'bg-blue text-white' : 'text-ink-2 hover:text-blue')}>{l}</button>
                  ))}
                </div>
              )}
            />
            {rows.length === 0 ? (
              <EmptyState icon={CalendarCheck} title={q.trim() ? 'Tidak ditemukan' : division && scope === 'mine' ? `Belum ada booking divisi ${session.unit} hari ini` : 'Belum ada booking hari ini'} text={q.trim() ? `Tidak ada booking yang cocok dengan “${q}”.` : canBook ? 'Klik Booking Ruang untuk membuat booking pertama.' : 'Booking dibuat oleh Admin atau Admin Divisi.'} />
            ) : (
              <ul className="min-h-0 flex-1 divide-y divide-[#e9f1ec] overflow-y-auto">
                {rows.map((b) => {
                  const st = effectiveStatus(b, now)
                  const h = hint(b)
                  return (
                    <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                      <div className="w-[104px] shrink-0">
                        <p className="font-semibold text-ink tabular-nums">{fmtTime(b.startAt)}–{fmtTime(b.endAt)}</p>
                        {q.trim() && <p className="text-xs text-ink-3">{fmtDate(b.startAt)}</p>}
                      </div>
                      <button onClick={() => setSel(b.id)} className="min-w-[180px] flex-1 cursor-pointer text-left">
                        <span className="block truncate font-semibold text-ink hover:text-blue">{b.title}</span>
                        <span className="block truncate text-sm text-ink-3">{roomNames(b.roomIds)} · {b.bookerName}</span>
                        {h && <span className={`block text-xs font-medium ${h.ok ? 'text-ok' : 'text-[#8a5a00]'}`}>{h.text}</span>}
                      </button>
                      <Badge tone={ROOM_STATUS[st].tone}>{ROOM_STATUS[st].label}</Badge>
                      <Button size="sm" variant="outline" onClick={() => setSel(b.id)}>Kelola</Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card className="flex min-h-0 max-h-[460px] flex-col overflow-hidden md:max-h-none" aria-label="Status ruangan">
            <CardHeader title="Status ruangan" subtitle={`${rooms.length} ruang · klik untuk melihat detail dan siapa yang di dalam`} />
            <div className="min-h-0 flex-1 overflow-y-auto">
              <RoomOccupancy compact bookings={state.bookings} visitors={state.visitors} now={now} q={q} onRoom={(id) => nav(`${base}/rooms/room/${id}`)} />
            </div>
          </Card>
        </div>
      )}

      {tab === 'calendar' && (
        <>
          <p className="mb-3 text-sm text-ink-3">Klik tanggal untuk melihat ruang yang dibooking beserta jam-jamnya.</p>
          <BookingCalendar month={month} onMonth={setMonth} bookings={state.bookings} selected={null} onPick={(k) => nav(`${base}/rooms/day/${k}`)} now={now} />
        </>
      )}

      {adding && <BookingModal date={todayKey} onClose={() => setAdding(false)} />}
      {sel && <BookingDetailModal bookingId={sel} now={now} onClose={() => setSel(null)} />}
    </>
  )
}
