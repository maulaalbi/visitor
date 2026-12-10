import { ChevronRight } from 'lucide-react'
import { Avatar, EmptyState, FlagBadge, StatusBadge } from './ui'
import RoomVisits from './RoomVisits'
import GateVisit from './GateVisit'
import { fmtDate, fmtTime } from '../lib/utils'
import { Users } from 'lucide-react'

export default function VisitorTable({ rows, onSelect, renderAction, empty, showTimes, hideRegistered, roomFrom, roomTo }) {
  if (!rows.length)
    return <EmptyState icon={Users} title={empty?.title ?? 'Tidak ada data'} text={empty?.text} />
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left text-sm `}>
        <thead>
          <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
            <th className="px-5 py-3">Visitor</th>
            <th className="max-xl:hidden px-3 py-3">Kontak</th>
            {!hideRegistered && <th className="max-xl:hidden px-3 py-3">Terdaftar</th>}
            {showTimes && <th className="px-3 py-3">Gate lobby</th>}
            {showTimes && <th className="px-3 py-3">Ruang meeting</th>}
            <th className="px-3 py-3">Status</th>
            <th className="px-5 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e9f1ec]">
          {rows.map((v) => (
            <tr key={v.id} className="group transition-colors hover:bg-[#f4f9f6]">
              <td className="px-5 py-3">
                <button onClick={() => onSelect?.(v)} className="flex cursor-pointer items-center gap-3 text-left">
                  <Avatar name={v.name} photo={v.photo} size={38} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2"><span className="truncate font-semibold text-ink group-hover:text-blue">{v.name}</span><FlagBadge flag={v.flag} /></span>
                    <span className="block truncate text-xs text-ink-3">{v.company} · {v.id}</span>
                  </span>
                </button>
              </td>
              <td className="max-xl:hidden px-3 py-3">
                <span className="block text-ink-2">{v.phone}</span>
                <span className="block max-w-[200px] truncate text-xs text-ink-3">{v.email}</span>
              </td>
              {!hideRegistered && (
                <td className="max-xl:hidden px-3 py-3 whitespace-nowrap">
                  <span className="block text-ink-2">{fmtDate(v.registeredAt)}</span>
                  <span className="block text-xs text-ink-3">{fmtTime(v.registeredAt)} WIB</span>
                </td>
              )}
              {showTimes && <td className="px-3 py-3"><GateVisit v={v} /></td>}
              {showTimes && <td className="px-3 py-3"><RoomVisits visitorId={v.id} from={roomFrom} to={roomTo} /></td>}
              <td className="px-3 py-3"><StatusBadge status={v.status} visitorId={v.id} /></td>
              <td className="px-5 py-3 text-right">
                <div className="flex items-center justify-end gap-2">
                  {renderAction?.(v)}
                  <button onClick={() => onSelect?.(v)} className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-ink-3 transition hover:bg-tint hover:text-blue" aria-label={`Detail ${v.name}`}>
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
