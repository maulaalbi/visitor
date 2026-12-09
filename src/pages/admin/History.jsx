import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import RoomVisits from '../../components/RoomVisits'
import GateVisit from '../../components/GateVisit'
import { Avatar, Badge, Card, Input, PageHeader, Select, StatusBadge } from '../../components/ui'
import VisitorDetail from '../../components/VisitorDetail'
import Pager, { usePaged } from '../../components/Pager'
import { useStore } from '../../lib/store'
import { dayKey, fmtDate, fmtDuration, fmtTime, minutesBetween } from '../../lib/utils'

const RANGES = { 7: '7 hari terakhir', 14: '14 hari terakhir', 30: '30 hari terakhir' }

export default function HistoryPage() {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const [days, setDays] = useState('30')
  const [sel, setSel] = useState(null)

  const rows = useMemo(() => {
    const since = Date.now() - Number(days) * 86400_000
    const t = q.trim().toLowerCase()
    return state.visitors
      .filter((v) => v.checkInAt && new Date(v.checkInAt) >= since)
      .filter((v) => !t || [v.name, v.company, v.id].some((x) => x.toLowerCase().includes(t)))
      .sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt))
  }, [state.visitors, q, days])
  const sinceKey = dayKey(new Date(Date.now() - Number(days) * 86400_000).toISOString())
  const paged = usePaged(rows, 12, `${q}|${days}`)

  return (
    <>
      <PageHeader title="Riwayat Kunjungan" subtitle="Catatan lengkap kunjungan: masuk, keluar, durasi, dan metode check-in." />
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari visitor, perusahaan, atau ID…" className="pl-11" aria-label="Cari riwayat" />
          </div>
          <Select value={days} onChange={(e) => setDays(e.target.value)} aria-label="Rentang waktu">
            {Object.entries(RANGES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                <th className="px-5 py-3">Visitor</th>
                <th className="px-3 py-3">Tanggal</th>
                <th className="px-3 py-3">Gate lobby</th>
                <th className="max-xl:hidden px-3 py-3">Durasi</th>
                <th className="px-3 py-3">Ruang meeting</th>
                <th className="max-xl:hidden px-3 py-3">Metode</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9f1ec]">
              {paged.slice.map((v) => (
                <tr key={v.id} onClick={() => setSel(v.id)} className="cursor-pointer transition-colors hover:bg-[#f4f9f6]">
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-3">
                      <Avatar name={v.name} photo={v.photo} size={36} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-ink">{v.name}</span>
                        <span className="block truncate text-xs text-ink-3">{v.company} · {v.id}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-ink-2">{fmtDate(v.checkInAt)}</td>
                  <td className="px-3 py-3"><GateVisit v={v} /></td>
                  <td className="max-xl:hidden px-3 py-3 text-ink-2">{v.checkOutAt ? fmtDuration(minutesBetween(v.checkInAt, v.checkOutAt)) : '-'}</td>
                  <td className="px-3 py-3"><RoomVisits visitorId={v.id} from={sinceKey} /></td>
                  <td className="max-xl:hidden px-3 py-3"><Badge tone={v.checkInMethod === 'QR Code' ? 'info' : 'muted'}>{v.checkInMethod}</Badge></td>
                  <td className="px-5 py-3"><StatusBadge status={v.status} visitorId={v.id} /></td>
                </tr>
              ))}
              {paged.total === 0 && (
                <tr><td colSpan={7} className="px-5 py-12 text-center text-ink-3">Tidak ada riwayat pada rentang ini.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager {...paged} />
      </Card>
      {sel && <VisitorDetail visitorId={sel} onClose={() => setSel(null)} />}
    </>
  )
}
