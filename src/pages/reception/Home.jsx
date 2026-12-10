import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Clock, DoorOpen, Search, UserPlus, UsersRound } from 'lucide-react'
import { Button, Card, CardHeader, Input, PageHeader, StatCard } from '../../components/ui'
import VisitorTable from '../../components/VisitorTable'
import VisitorDetail from '../../components/VisitorDetail'
import FlagAlerts from '../../components/FlagAlerts'
import { useStore } from '../../lib/store'
import { dayKey, fmtDay, visitAt } from '../../lib/utils'

export default function ReceptionHome() {
  const { state } = useStore()
  const [sel, setSel] = useState(null)
  const todayKey = dayKey(new Date().toISOString())
  const [date, setDate] = useState(todayKey)
  const [q, setQ] = useState('')
  const isNow = date === todayKey
  const byTime = (a, b) => new Date(visitAt(b)) - new Date(visitAt(a))
  const day = state.visitors.filter((v) => dayKey(visitAt(v)) === date)
  const t = q.trim().toLowerCase()
  const list = day
    .filter((v) => !t || [v.name, v.company, v.id, v.phone, v.email].some((x) => x?.toLowerCase().includes(t)))
    .sort(byTime)
  const today = day
  const count = (s) => list.filter((v) => v.status === s).length
  const selected = state.visitors.find((v) => v.id === sel)

  return (
    <>
      <PageHeader
        title={isNow ? 'Visitor Hari Ini' : 'Riwayat Visitor'}
        subtitle={fmtDay(`${date}T12:00`)}
        actions={<Link to="/reception/register"><Button icon={UserPlus}>Registrasi Visitor</Button></Link>}
      />
      <FlagAlerts />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={isNow ? 'Visitor hari ini' : 'Visitor tanggal ini'} value={today.length} icon={CalendarCheck} accent="blue" />
        <StatCard label="Belum check-in" value={count('approved')} icon={DoorOpen} accent="violet" />
        <StatCard label="Sedang di gedung" value={count('checked_in')} icon={UsersRound} accent="ok" />
      </div>

      <Card className="mt-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 sm:max-w-[460px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={isNow ? 'Cari visitor hari ini…' : 'Cari visitor pada tanggal ini…'} aria-label="Cari visitor" className="pl-11" />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-ink-2">
            Tanggal
            <Input type="date" value={date} max={todayKey} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Pilih tanggal" className="h-10 w-[160px]" />
          </label>
          {!isNow && <Button variant="ghost" size="sm" onClick={() => setDate(todayKey)}>Kembali ke hari ini</Button>}
        </div>
      </Card>

      <Card className="mt-4 overflow-hidden">
        <CardHeader title={isNow ? 'Daftar kunjungan' : 'Riwayat kunjungan'} subtitle={`${list.length} visitor${isNow ? '' : ` pada ${fmtDay(`${date}T12:00`)}`}. Check-in dan check-out dilakukan di gate.`} />
        <VisitorTable
          showTimes
          hideRegistered
          roomFrom={date}
          roomTo={date}
          rows={list}
          onSelect={(v) => setSel(v.id)}
          empty={t ? { title: 'Tidak ditemukan', text: `Tidak ada visitor yang cocok dengan “${q}”.` } : isNow ? { title: 'Belum ada visitor hari ini', text: 'Daftarkan visitor baru untuk memulai.' } : { title: 'Tidak ada kunjungan', text: 'Tidak ada visitor tercatat pada tanggal ini.' }}
        />
      </Card>

      {selected && (
        <VisitorDetail visitorId={selected.id} roomDate={date} onClose={() => setSel(null)} />
      )}
    </>
  )
}
