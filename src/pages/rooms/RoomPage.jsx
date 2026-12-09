import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, Users } from 'lucide-react'
import { Avatar, Badge, Button, Card, CardHeader, Input } from '../../components/ui'
import BookingDetailModal from '../../components/BookingDetailModal'
import { useStore } from '../../lib/store'
import { bookingInRoomAt, effectiveStatus, entryOf, isInside, ROOM_STATUS, visitorsInside, vEntryOf, staffInRoom, roomById, roomsBase, shiftDay, useNow } from '../../lib/rooms'
import { dayKey, fmtDay, fmtTime } from '../../lib/utils'

// Halaman detail satu ruang: siapa yang sudah di dalam + jadwal ruang per tanggal
export default function RoomPage() {
  const { roomId } = useParams()
  const { state, session } = useStore()
  const now = useNow()
  const todayKey = dayKey(new Date(now).toISOString())
  const [date, setDate] = useState(todayKey)
  const [sel, setSel] = useState(null)
  const base = roomsBase(session.role)
  const room = roomById(roomId)
  if (!room) return <Navigate to={`${base}/rooms`} replace />

  const cur = bookingInRoomAt(state.bookings, roomId, now)
  const bookerIn = !!cur && isInside(cur, roomId)
  const e = bookerIn ? entryOf(cur, roomId) : null
  const people = cur ? visitorsInside(cur, roomId).map((id) => state.visitors.find((v) => v.id === id)).filter(Boolean) : []
  const staffIn = staffInRoom(state.staffLog, roomId).map((e) => ({ e, u: state.users.find((x) => x.id === e.userId) })).filter((x) => x.u)
  const inside = bookerIn || people.length > 0 || staffIn.length > 0
  const waiting = cur ? (cur.visitorIds ?? []).map((id) => state.visitors.find((v) => v.id === id)).filter((v) => v && !people.includes(v)) : []
  const slots = state.bookings
    .filter((b) => b.status !== 'cancelled' && b.roomIds.includes(roomId) && dayKey(b.startAt) === date)
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt))

  return (
    <>
      <Link to={`${base}/rooms`} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-ink-3 transition hover:text-blue">
        <ArrowLeft className="size-4" aria-hidden /> Kembali ke Ruang Meeting
      </Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">Ruang {room.name}</h1>
          <p className="mt-1 text-[15px] text-ink-3">{room.floor} · kapasitas {room.capacity} orang{room.active === false ? ' · nonaktif' : ''}</p>
          {room.facilities.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">{room.facilities.map((f) => <span key={f} className="rounded-md bg-tint px-2 py-0.5 text-xs font-semibold text-blue">{f}</span>)}</div>
          )}
        </div>
        <Badge tone={inside ? 'warn' : cur ? 'info' : 'ok'}>{inside ? 'Sudah di dalam' : cur ? 'Menunggu masuk' : 'Kosong'}</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Yang sudah di dalam" subtitle={inside ? `${(bookerIn ? 1 : 0) + people.length + staffIn.length} orang tercatat masuk` : undefined} />
          {cur && (bookerIn || people.length > 0) ? (
            <div className="p-5">
              <button onClick={() => setSel(cur.id)} className="block w-full cursor-pointer text-left">
                <span className="block text-lg font-semibold text-ink hover:text-blue">{cur.title}</span>
                <span className="block text-sm text-ink-3">
                  {fmtTime(cur.startAt)}–{fmtTime(cur.endAt)}{e ? ` · pemesan masuk ${fmtTime(e.inAt)} via ${e.method}` : ''}
                  {cur.roomIds.length > 1 ? ` · booking ${cur.roomIds.length} ruang` : ''}
                </span>
              </button>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {bookerIn && <li className="flex items-center gap-3 rounded-xl bg-soft p-3">
                  <Avatar name={cur.bookerName} size={44} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{cur.bookerName}</span><span className="block truncate text-xs text-ink-3">Pemesan · {cur.unit}</span></span>
                </li>}
                {people.map((v) => (
                  <li key={v.id} className="flex items-center gap-3 rounded-xl bg-soft p-3">
                    <Avatar name={v.name} photo={v.photo} size={44} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{v.name}</span><span className="block truncate text-xs text-ink-3">Visitor · {v.company} · masuk {fmtTime(vEntryOf(cur, v.id).inAt)}</span></span>
                  </li>
                ))}
              </ul>
              {waiting.length > 0 && <p className="mt-3 text-xs text-ink-3"><b className="text-ink-2">Belum masuk:</b> {waiting.map((v) => v.name).join(', ')}</p>}
              {cur.attendees > 0 && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-ink-3"><Users className="size-3.5" aria-hidden /> + {cur.attendees} peserta internal (tidak dicatat per nama)</p>}
            </div>
          ) : staffIn.length === 0 && (
            <p className="p-8 text-center text-sm text-ink-3">{cur ? `Jam booking “${cur.title}” sudah tiba, menunggu check-in di gate ruang.` : 'Tidak ada orang di ruangan ini sekarang.'}</p>
          )}
          {staffIn.length > 0 && (
            <div className="border-t border-line p-5 first:border-t-0">
              <p className="mb-3 text-xs font-semibold tracking-wide text-ink-3 uppercase">Karyawan ({staffIn.length})</p>
              <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {staffIn.map(({ e, u }) => (
                  <li key={e.id} className="flex items-center gap-3 rounded-xl bg-soft p-3">
                    <Avatar name={u.name} size={44} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{u.name}</span><span className="block truncate text-xs text-ink-3">Karyawan · {u.unit || 'JIEP'} · masuk {fmtTime(e.inAt)}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Jadwal ruang"
            subtitle={fmtDay(`${date}T12:00`)}
            action={
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" icon={ChevronLeft} aria-label="Hari sebelumnya" onClick={() => setDate(shiftDay(date, -1))} />
                <Input type="date" value={date} onChange={(ev) => ev.target.value && setDate(ev.target.value)} aria-label="Pilih tanggal" className="h-8 w-[140px] px-2.5 text-[13px]" />
                <Button variant="outline" size="sm" icon={ChevronRight} aria-label="Hari berikutnya" onClick={() => setDate(shiftDay(date, 1))} />
              </div>
            }
          />
          {slots.length === 0 ? (
            <p className="flex items-center justify-center gap-2 p-8 text-sm text-ink-3"><Clock className="size-4" aria-hidden /> Tidak ada booking, tersedia seharian.</p>
          ) : (
            <ul className="divide-y divide-[#e9f1ec]">
              {slots.map((b) => {
                const en = entryOf(b, roomId)
                const st = en ? (en.outAt ? 'done' : 'in_use') : effectiveStatus(b, now)
                return (
                  <li key={b.id}>
                    <button onClick={() => setSel(b.id)} className="flex w-full cursor-pointer items-start gap-3 px-5 py-3.5 text-left transition hover:bg-[#f4f9f6]">
                      <span className="w-[106px] shrink-0 font-bold text-blue tabular-nums">{fmtTime(b.startAt)}–{fmtTime(b.endAt)}</span>
                      <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{b.title}</span><span className="block text-sm text-ink-3">{b.bookerName} · {b.attendees} peserta</span></span>
                      <Badge tone={ROOM_STATUS[st].tone}>{ROOM_STATUS[st].label}</Badge>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      {sel && <BookingDetailModal bookingId={sel} now={now} onClose={() => setSel(null)} />}
    </>
  )
}
