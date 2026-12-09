import { useMemo } from 'react'
import { LogIn } from 'lucide-react'
import { Avatar, Badge, Card, CardHeader, EmptyState } from './ui'
import { useStore } from '../lib/store'
import { fmtTime, isToday } from '../lib/utils'

// Log check-in & check-out hari ini (sumber yang sama dengan panel di layar Gate)
export default function GateLog({ onSelect }) {
  const { state } = useStore()
  const events = useMemo(
    () =>
      state.visitors
        .flatMap((v) => [
          v.checkInAt && isToday(v.checkInAt) ? { type: 'in', at: v.checkInAt, v } : null,
          v.checkOutAt && isToday(v.checkOutAt) ? { type: 'out', at: v.checkOutAt, v } : null,
        ])
        .filter(Boolean)
        .sort((a, b) => new Date(b.at) - new Date(a.at)),
    [state.visitors],
  )
  const ins = events.filter((e) => e.type === 'in').length
  const outs = events.length - ins

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Log check-in & check-out hari ini"
        subtitle="Data langsung dari gate"
        action={
          <div className="flex gap-2">
            <Badge tone="ok">{ins} masuk</Badge>
            <Badge tone="muted">{outs} keluar</Badge>
          </div>
        }
      />
      {events.length === 0 ? (
        <EmptyState icon={LogIn} title="Belum ada aktivitas gate hari ini" text="Check-in dan check-out dari layar Gate akan muncul di sini." />
      ) : (
        <ul className="max-h-[360px] divide-y divide-[#e9f1ec] overflow-y-auto">
          {events.map((e) => {
            const isIn = e.type === 'in'
            return (
              <li key={`${e.type}-${e.v.id}`}>
                <button onClick={() => onSelect?.(e.v.id)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left transition hover:bg-[#f4f9f6]">
                  <Avatar name={e.v.name} photo={e.v.photo} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{e.v.name}</span>
                    <span className="block truncate text-xs text-ink-3">{e.v.company}{isIn ? ` · via ${e.v.checkInMethod}` : ''}</span>
                  </span>
                  <Badge tone={isIn ? 'ok' : 'muted'}>{isIn ? 'Check-in' : 'Check-out'}</Badge>
                  <span className="w-12 text-right text-sm text-ink-2 tabular-nums">{fmtTime(e.at)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
