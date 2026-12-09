import { ChevronRight, SearchX } from 'lucide-react'
import { Badge, Card } from './ui'
import { activeRooms, bookingInRoomAt, entryOf, isInside, visitorsInside, matchBooking, matchRoom, nextBookingForRoom } from '../lib/rooms'
import { fmtTime } from '../lib/utils'

// Ringkasan tiap ruang saat ini. Siapa saja yang di dalam ditampilkan di detail ruang (klik kartu).
export default function RoomOccupancy({ bookings, visitors, now, q = '', onRoom, compact = false }) {
  const shown = activeRooms().filter((r) => {
    if (!q.trim()) return true
    const cur = bookingInRoomAt(bookings, r.id, now)
    return matchRoom(r, q) || (cur && matchBooking(cur, q, visitors))
  })
  if (!shown.length && compact) return <p className="px-5 py-8 text-center text-sm text-ink-3">Tidak ada ruang atau orang di dalam ruang yang cocok dengan “{q}”.</p>
  if (!shown.length)
    return (
      <Card className="flex flex-col items-center px-6 py-10 text-center">
        <SearchX className="size-8 text-blue" aria-hidden />
        <p className="mt-3 font-semibold text-ink">Tidak ditemukan</p>
        <p className="mt-1 text-sm text-ink-3">Tidak ada ruang atau orang di dalam ruang yang cocok dengan “{q}”.</p>
      </Card>
    )
  return (
    <div className={compact ? 'divide-y divide-[#e9f1ec]' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'}>
      {shown.map((r) => {
        const cur = bookingInRoomAt(bookings, r.id, now)
        const inside = !!cur && (isInside(cur, r.id) || visitorsInside(cur, r.id).length > 0)
        const next = !cur && nextBookingForRoom(bookings, r.id, now)
        const nVisitors = cur ? visitorsInside(cur, r.id).length : 0
        if (compact)
          return (
            <button key={r.id} onClick={() => onRoom?.(r.id)} className="block w-full cursor-pointer px-5 py-3 text-left transition hover:bg-[#f4f9f6]" aria-label={`Detail ruang ${r.name}`}>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 truncate font-semibold text-ink">{r.name} <span className="text-xs font-normal text-ink-3">· {r.floor} · {r.capacity} orang</span></p>
                <Badge tone={inside ? 'warn' : cur ? 'info' : 'ok'}>{inside ? 'Di dalam' : cur ? 'Menunggu' : 'Kosong'}</Badge>
              </div>
              <p className="mt-1 truncate text-sm text-ink-3">
                {cur ? `${cur.title} · ${fmtTime(cur.startAt)}–${fmtTime(cur.endAt)}${inside ? ` · ${nVisitors} visitor` : ''}` : next ? `Berikutnya ${fmtTime(next.startAt)} · ${next.title}` : 'Tidak ada booking lagi hari ini.'}
              </p>
            </button>
          )
        return (
          <button key={r.id} onClick={() => onRoom?.(r.id)} className="group block w-full cursor-pointer text-left" aria-label={`Detail ruang ${r.name}`}>
            <Card hover className="h-full p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{r.name}</p>
                  <p className="text-xs text-ink-3">{r.floor} · kapasitas {r.capacity}</p>
                </div>
                <Badge tone={inside ? 'warn' : cur ? 'info' : 'ok'}>{inside ? 'Sudah di dalam' : cur ? 'Menunggu masuk' : 'Kosong'}</Badge>
              </div>
              {cur ? (
                <div className="mt-3 rounded-lg bg-soft p-3">
                  <span className="block truncate text-sm font-semibold text-ink">{cur.title}</span>
                  <span className="block text-xs text-ink-3">
                    {inside ? `Masuk ${fmtTime((entryOf(cur, r.id) ?? { inAt: cur.startAt }).inAt)}` : `Mulai ${fmtTime(cur.startAt)}`} · sampai {fmtTime(cur.endAt)} · {cur.bookerName}
                  </span>
                  {inside && (
                    <span className="mt-1.5 block text-xs font-medium text-ink-2">
                      {nVisitors} visitor di dalam
                      {cur.roomIds.length > 1 ? ` · booking ${cur.roomIds.length} ruang` : ''}
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-3 rounded-lg bg-soft p-3 text-xs text-ink-3">{next ? `Berikutnya ${fmtTime(next.startAt)} · ${next.title}` : 'Tidak ada booking lagi hari ini.'}</p>
              )}
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue">
                Lihat detail ruang <ChevronRight className="size-3.5 transition group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Card>
          </button>
        )
      })}
    </div>
  )
}
