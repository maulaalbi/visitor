import { fmtTime } from '../lib/utils'

// Catatan masuk-keluar gate lobby dalam satu kolom, bentuknya sama dengan kolom Ruang meeting.
export default function GateVisit({ v, empty = '-' }) {
  if (!v.checkInAt) return <span className="text-ink-3">{empty}</span>
  return (
    <span className="block whitespace-nowrap text-ink-2 tabular-nums">
      <span className="font-medium text-ink">Lobby</span> {fmtTime(v.checkInAt)}–{v.checkOutAt ? fmtTime(v.checkOutAt) : <span className="text-[#8a5a00]">di dalam</span>}
      {v.checkInMethod && <span className="block text-xs text-ink-3">{v.checkInMethod}</span>}
    </span>
  )
}
