import { ChevronRight } from 'lucide-react'
import { Avatar, EmptyState, StatusBadge } from './ui'
import { fmtDate, fmtTime } from '../lib/utils'
import { Users } from 'lucide-react'

export default function VisitorTable({ rows, onSelect, renderAction, empty, showTimes }) {
  if (!rows.length)
    return <EmptyState icon={Users} title={empty?.title ?? 'Tidak ada data'} text={empty?.text} />
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left text-sm ${showTimes ? 'min-w-[920px]' : 'min-w-[760px]'}`}>
        <thead>
          <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
            <th className="px-5 py-3">Visitor</th>
            <th className="px-3 py-3">Kontak</th>
            <th className="px-3 py-3">Terdaftar</th>
            {showTimes && <th className="px-3 py-3">Check-in</th>}
            {showTimes && <th className="px-3 py-3">Check-out</th>}
            <th className="px-3 py-3">Status</th>
            <th className="px-5 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef2fb]">
          {rows.map((v) => (
            <tr key={v.id} className="group transition-colors hover:bg-[#f7f9fd]">
              <td className="px-5 py-3">
                <button onClick={() => onSelect?.(v)} className="flex cursor-pointer items-center gap-3 text-left">
                  <Avatar name={v.name} photo={v.photo} size={38} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink group-hover:text-blue">{v.name}</span>
                    <span className="block truncate text-xs text-ink-3">{v.company} · {v.id}</span>
                  </span>
                </button>
              </td>
              <td className="px-3 py-3">
                <span className="block text-ink-2">{v.phone}</span>
                <span className="block max-w-[200px] truncate text-xs text-ink-3">{v.email}</span>
              </td>
              <td className="px-3 py-3 whitespace-nowrap">
                <span className="block text-ink-2">{fmtDate(v.registeredAt)}</span>
                <span className="block text-xs text-ink-3">{fmtTime(v.registeredAt)} WIB</span>
              </td>
              {showTimes && (
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className="block text-ink-2 tabular-nums">{v.checkInAt ? fmtTime(v.checkInAt) : '-'}</span>
                  {v.checkInMethod && <span className="block text-xs text-ink-3">{v.checkInMethod}</span>}
                </td>
              )}
              {showTimes && <td className="px-3 py-3 whitespace-nowrap text-ink-2 tabular-nums">{v.checkOutAt ? fmtTime(v.checkOutAt) : '-'}</td>}
              <td className="px-3 py-3"><StatusBadge status={v.status} /></td>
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
