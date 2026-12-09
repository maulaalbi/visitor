import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Card } from './ui'
import { roomById } from '../lib/rooms'
import { cx, dayKey, fmtTime } from '../lib/utils'

const DOW = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

// Kalender satu bulan penuh. month = 'YYYY-MM'. Klik tanggal untuk melihat daftar hari itu, klik booking untuk detail.
export default function BookingCalendar({ month, onMonth, bookings, selected, onPick, now }) {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const days = new Date(y, m, 0).getDate()
  const offset = (first.getDay() + 6) % 7 // pekan dimulai Senin
  const cells = Math.ceil((offset + days) / 7) * 7
  const todayKey = dayKey(new Date(now).toISOString())
  const shiftMonth = (d) => {
    const x = new Date(y, m - 1 + d, 1)
    onMonth(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`)
  }

  const byDay = {}
  for (const b of bookings) {
    if (b.status === 'cancelled') continue
    ;(byDay[dayKey(b.startAt)] ??= []).push(b)
  }
  // per tanggal: ruang apa saja yang dibooking (satu chip per ruang)
  const roomsOf = (key) => [...new Set((byDay[key] ?? []).flatMap((b) => b.roomIds))].map((id) => roomById(id)).filter(Boolean)

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-lg font-bold tracking-tight text-ink capitalize">{first.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" icon={ChevronLeft} aria-label="Bulan sebelumnya" onClick={() => shiftMonth(-1)} />
          <Button variant="outline" size="sm" icon={ChevronRight} aria-label="Bulan berikutnya" onClick={() => shiftMonth(1)} />
          <Button variant="ghost" size="sm" disabled={month === todayKey.slice(0, 7)} onClick={() => onMonth(todayKey.slice(0, 7))}>Bulan ini</Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-7 border-b border-line bg-soft text-center text-xs font-semibold text-ink-3">
            {DOW.map((d) => <span key={d} className="py-2">{d}</span>)}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: cells }).map((_, i) => {
              const d = new Date(y, m - 1, 1 - offset + i)
              const key = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString())
              const inMonth = d.getMonth() === m - 1
              const list = roomsOf(key)
              const isToday = key === todayKey
              return (
                <div
                  key={i}
                  onClick={() => onPick(key)}
                  className={cx(
                    'min-h-[112px] cursor-pointer border-r border-b border-[#e9f1ec] p-1.5 transition hover:bg-[#f4f9f6] [&:nth-child(7n)]:border-r-0',
                    !inMonth && 'bg-soft/60',
                    selected === key && 'bg-[#f1f8f3] ring-2 ring-blue/40 ring-inset',
                  )}
                >
                  <span className={cx('mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums', isToday ? 'bg-blue text-white' : inMonth ? 'text-ink-2' : 'text-ink-4')}>{d.getDate()}</span>
                  {list.length > 0 && (
                    <p className="px-1 text-[11px] leading-4 font-semibold text-blue">
                      {list.length} ruang
                      <span className="block font-normal text-ink-3">dibooking</span>
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </Card>
  )
}
