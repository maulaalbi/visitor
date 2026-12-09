import { useMemo, useState } from 'react'
import { FileSpreadsheet, FileText, Search, UsersRound } from 'lucide-react'
import { Button, Card, EmptyState, Field, Input, PageHeader, StatCard, useToast } from '../../components/ui'
import Pager, { usePaged } from '../../components/Pager'
import { useStore } from '../../lib/store'
import { exportStaff } from '../../lib/export'
import { lobbyText, methodsText, roomsText, staffDays } from '../../lib/staff'
import { staffOpen } from '../../lib/rooms'
import { dayKey, fmtDate } from '../../lib/utils'

// Log check-in dan check-out karyawan (kartu RFID) di kantor (gate utama) dan ruang meeting, sesuai filter tanggal.
export default function StaffLog() {
  const { state } = useStore()
  const toast = useToast()
  const todayKey = dayKey(new Date().toISOString())
  const [from, setFrom] = useState(todayKey)
  const [to, setTo] = useState(todayKey)
  const [q, setQ] = useState('')

  const rows = useMemo(() => staffDays(state.staffLog, state.users, { from, to, q }), [state.staffLog, state.users, from, to, q])
  const paged = usePaged(rows, 10, `${from}|${to}|${q}`)
  const people = new Set(rows.map((r) => r.user.id)).size
  const inLobby = state.users.filter((u) => staffOpen(state.staffLog, u.id, 'lobby')).length
  const inRoom = state.users.filter((u) => staffOpen(state.staffLog, u.id, 'room')).length
  const sub = `${fmtDate(`${from}T12:00`)} s.d. ${fmtDate(`${to}T12:00`)}`

  return (
    <>
      <PageHeader
        title="Log Karyawan"
        subtitle="Check-in dan check-out karyawan di gate kantor dan ruang meeting (kartu RFID, QR, atau wajah)."
        actions={
          <>
            <Button variant="outline" icon={FileSpreadsheet} disabled={!rows.length} onClick={() => { exportStaff(rows, 'excel', sub); toast('File Excel diunduh.') }}>Excel</Button>
            <Button icon={FileText} disabled={!rows.length} onClick={() => { exportStaff(rows, 'pdf', sub); toast('File PDF diunduh.') }}>PDF</Button>
          </>
        }
      />
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Karyawan tercatat" value={people} icon={UsersRound} accent="blue" />
        <StatCard label="Sedang di kantor" value={inLobby} icon={UsersRound} accent="ok" />
        <StatCard label="Sedang di ruang meeting" value={inRoom} icon={UsersRound} accent="magenta" />
      </div>

      <Card className="mt-6 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_170px_170px]">
          <Field label="Cari karyawan">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama, ID karyawan, atau divisi…" className="pl-11" />
            </div>
          </Field>
          <Field label="Dari tanggal"><Input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
          <Field label="Sampai tanggal"><Input type="date" value={to} min={from} max={todayKey} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
        </div>
      </Card>

      <Card className="mt-4 overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={UsersRound} title="Belum ada catatan" text="Tidak ada karyawan yang tap kartu pada rentang tanggal ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                  <th className="px-5 py-3">Karyawan</th>
                  <th className="px-3 py-3">Tanggal</th>
                  <th className="px-3 py-3">Kantor</th>
                  <th className="px-3 py-3">Ruang meeting</th>
                  <th className="px-5 py-3">Metode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9f1ec]">
                {paged.slice.map((r) => (
                  <tr key={r.key} className="align-top hover:bg-[#f4f9f6]">
                    <td className="px-5 py-3"><span className="block font-semibold text-ink">{r.user.name}</span><span className="block text-xs text-ink-3">{r.user.employeeId || r.user.id} · {r.user.unit || 'JIEP'}</span></td>
                    <td className="px-3 py-3 whitespace-nowrap text-ink-2">{fmtDate(`${r.day}T12:00`)}</td>
                    <td className="px-3 py-3 text-ink-2 tabular-nums"><span className="font-medium text-ink">{r.lobby.length ? 'Kantor ' : ''}</span>{lobbyText(r)}</td>
                    <td className="px-3 py-3 text-ink-2 tabular-nums">{roomsText(r)}</td>
                    <td className="px-5 py-3 text-ink-3">{methodsText(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...paged} />
      </Card>
    </>
  )
}
