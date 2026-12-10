import { useMemo, useState } from 'react'
import { FileSpreadsheet, FileText } from 'lucide-react'
import RoomVisits from '../../components/RoomVisits'
import GateVisit from '../../components/GateVisit'
import { Button, Card, CardHeader, Field, Input, PageHeader, Select, StatusBadge, useToast } from '../../components/ui'
import Pager, { usePaged } from '../../components/Pager'
import { useStore } from '../../lib/store'
import { exportExcel, exportPdf } from '../../lib/export'
import { STATUS, visitStatus, dayKey, fmtDate, fmtDuration, fmtTime, minutesBetween, visitAt } from '../../lib/utils'

const iso = (d) => dayKey(d.toISOString())

export default function Reports() {
  const { state, session } = useStore()
  const toast = useToast()
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 29 * 86400_000)))
  const [to, setTo] = useState(() => iso(new Date()))
  const [status, setStatus] = useState('')

  const rows = useMemo(
    () =>
      state.visitors
        .filter((v) => {
          const k = dayKey(visitAt(v))
          return k >= from && k <= to && (!status || visitStatus(v) === status)
        })
        .sort((a, b) => new Date(visitAt(b)) - new Date(visitAt(a))),
    [state.visitors, from, to, status],
  )
  const paged = usePaged(rows, 10, `${from}|${to}|${status}`)
  const sub = `${session?.role === 'division_admin' ? `Divisi ${session.unit} · ` : ''}${fmtDate(from)} s.d. ${fmtDate(to)}${status ? ` · ${STATUS[status].label}` : ''}`

  return (
    <>
      <PageHeader title="Laporan & Ekspor" subtitle="Susun laporan berdasarkan periode dan status, lalu unduh sebagai Excel atau PDF." />
      <Card className="mb-4">
        <CardHeader title="Filter laporan" />
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          <Field label="Dari tanggal"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Sampai tanggal"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title={`Pratinjau laporan · ${rows.length} data`}
          subtitle={sub}
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" icon={FileSpreadsheet} disabled={!rows.length} onClick={() => { exportExcel(rows, 'Laporan Visitor', state.bookings, { from, to }, sub); toast('File Excel diunduh.') }}>Excel</Button>
              <Button icon={FileText} disabled={!rows.length} onClick={() => { exportPdf(rows, 'Laporan Visitor', sub, state.bookings, { from, to }); toast('File PDF diunduh.') }}>PDF</Button>
            </div>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                {['ID', 'Nama', 'Perusahaan', 'Telepon', 'Tanggal', 'Gate lobby', 'Durasi', 'Ruang meeting', 'Status'].map((h) => <th key={h} className={`px-3 py-3 first:pl-5 last:pr-5 ${['ID', 'Telepon', 'Durasi'].includes(h) ? 'max-xl:hidden' : ''}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9f1ec]">
              {paged.slice.map((v) => (
                <tr key={v.id} className="hover:bg-[#f4f9f6]">
                  <td className="max-xl:hidden px-3 py-2.5 pl-5 font-mono text-xs text-ink-3">{v.id}</td>
                  <td className="px-3 py-2.5 font-semibold text-ink">{v.name}</td>
                  <td className="px-3 py-2.5 text-ink-2">{v.company}</td>
                  <td className="max-xl:hidden px-3 py-2.5 text-ink-2">{v.phone}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-ink-2">{fmtDate(visitAt(v))}</td>
                  <td className="px-3 py-2.5"><GateVisit v={v} /></td>
                  <td className="max-xl:hidden px-3 py-2.5 text-ink-2">{v.checkOutAt ? fmtDuration(minutesBetween(v.checkInAt, v.checkOutAt)) : '-'}</td>
                  <td className="px-3 py-2.5"><RoomVisits visitorId={v.id} from={from} to={to} /></td>
                  <td className="px-3 py-2.5 pr-5"><StatusBadge status={v.status} visitorId={v.id} /></td>
                </tr>
              ))}
              {paged.total === 0 && <tr><td colSpan={9} className="px-5 py-12 text-center text-ink-3">Tidak ada data pada filter ini.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager {...paged} />
      </Card>
    </>
  )
}
