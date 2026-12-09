import { useStore } from '../lib/store'
import { visitorRoomLog, roomById } from '../lib/rooms'
import { dayKey, fmtTime } from '../lib/utils'

// Catatan masuk-keluar ruang meeting milik satu visitor (terpisah dari check-in/out gate lobby).
export const inRange = (e, from, to) => {
  const k = dayKey(e.inAt)
  return (!from || k >= from) && (!to || k <= to)
}

// from/to (yyyy-mm-dd, opsional): hanya catatan yang masuk ruang pada rentang tanggal filter itu
export default function RoomVisits({ visitorId, from, to, empty = '-' }) {
  const { state } = useStore()
  const log = visitorRoomLog(state.bookings, visitorId).filter((e) => inRange(e, from, to))
  if (!log.length) return <span className="text-ink-3">{empty}</span>
  return (
    <ul className="space-y-0.5">
      {log.map((e, i) => (
        <li key={i} className="whitespace-nowrap text-ink-2 tabular-nums">
          <span className="font-medium text-ink">{roomById(e.roomId)?.name ?? e.roomId}</span> {fmtTime(e.inAt)}–{e.outAt ? fmtTime(e.outAt) : <span className="text-[#8a5a00]">di dalam</span>}
        </li>
      ))}
    </ul>
  )
}
