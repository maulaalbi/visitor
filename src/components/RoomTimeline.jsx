import { Card } from './ui'
import { bookingInRoomAt, blockEnd, effectiveStatus, ROOMS } from '../lib/rooms'
import { cx, dayKey, fmtTime } from '../lib/utils'

const FROM = 7
const TO = 20
const SPAN = (TO - FROM) * 60
const HOURS = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i)

const TONE = {
  in_use: 'border-ok bg-[#e8f7ef] text-ok',
  booked: 'border-blue bg-[#e6f4ea] text-blue',
  done: 'border-line-2 bg-[#eef2ef] text-ink-3',
  no_show: 'border-[#e6c36a] bg-[#fff6d7] text-[#8a5a00]',
}

// Jadwal harian: satu baris per ruang, blok = booking. Booking multi-ruang muncul di tiap ruang yang dipakai.
export default function RoomTimeline({ date, bookings, now, onSelect }) {
  const dayStart = new Date(`${date}T00:00`).getTime()
  const today = dayKey(new Date(now).toISOString()) === date
  const pct = (ms) => Math.min(100, Math.max(0, (((ms - dayStart) / 60000 - FROM * 60) / SPAN) * 100))
  const day = bookings.filter((b) => b.status !== 'cancelled' && dayKey(b.startAt) === date)

  return (
    <Card className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-[168px_1fr] border-b border-line bg-soft text-[11px] font-semibold text-ink-3">
          <span className="px-4 py-2.5">Ruang</span>
          <div className="relative h-9">
            {HOURS.map((h) => (
              <span key={h} className="absolute top-2.5 -translate-x-1/2 tabular-nums" style={{ left: `${((h - FROM) / (TO - FROM)) * 100}%` }}>{String(h).padStart(2, '0')}:00</span>
            ))}
          </div>
        </div>
        {ROOMS.filter((r) => r.active !== false || day.some((b) => b.roomIds.includes(r.id))).map((r) => {
          const using = today && bookingInRoomAt(bookings, r.id, now)
          return (
            <div key={r.id} className="grid grid-cols-[168px_1fr] border-b border-[#e9f1ec] last:border-0">
              <div className="flex items-center gap-2.5 px-4 py-3">
                <span className={cx('size-2.5 shrink-0 rounded-full', using ? 'bg-magenta' : today ? 'bg-ok' : 'bg-ink-4')} aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{r.name}</span>
                  <span className="block text-[11px] text-ink-3">{r.floor} · {r.capacity} org{today ? (using ? ' · terpakai' : ' · kosong') : ''}</span>
                </span>
              </div>
              <div className="relative h-16">
                {HOURS.slice(0, -1).map((h) => <span key={h} className="absolute inset-y-0 border-l border-[#e9f1ec]" style={{ left: `${((h - FROM) / (TO - FROM)) * 100}%` }} aria-hidden />)}
                {day.filter((b) => b.roomIds.includes(r.id)).map((b) => {
                  const st = effectiveStatus(b, now)
                  const l = pct(new Date(b.startAt).getTime())
                  const w = Math.max(1.5, pct(new Date(blockEnd(b)).getTime()) - l)
                  return (
                    <button
                      key={b.id}
                      onClick={() => onSelect?.(b.id)}
                      title={`${b.title} · ${fmtTime(b.startAt)}–${fmtTime(b.endAt)}`}
                      className={cx('absolute inset-y-2 cursor-pointer overflow-hidden rounded-lg border px-2 text-left transition hover:brightness-95', TONE[st])}
                      style={{ left: `${l}%`, width: `${w}%` }}
                    >
                      <span className="block truncate text-xs font-semibold">{b.title}</span>
                      <span className="block truncate text-[11px] opacity-80 tabular-nums">{fmtTime(b.startAt)}–{fmtTime(b.endAt)}</span>
                    </button>
                  )
                })}
                {today && now >= dayStart + FROM * 3_600_000 && now <= dayStart + TO * 3_600_000 && (
                  <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-magenta" style={{ left: `${pct(now)}%` }} aria-hidden />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
