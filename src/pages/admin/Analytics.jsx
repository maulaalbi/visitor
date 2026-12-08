import { useMemo } from 'react'
import { Clock, QrCode, ScanFace, Trophy, UserSearch } from 'lucide-react'
import { Card, CardHeader, PageHeader, StatCard } from '../../components/ui'
import { BarSimple, ChartCard, HBarSimple, LineSimple } from '../../components/charts'
import { useStore } from '../../lib/store'
import { durationBuckets, isVisit, methodSplit, overallAvgDuration, topBy, visitsByDay, visitsByHour } from '../../lib/analytics'
import { fmtDuration } from '../../lib/utils'

export default function Analytics() {
  const { state } = useStore()
  const v = state.visitors
  const d = useMemo(
    () => ({
      day: visitsByDay(v, 30),
      hour: visitsByHour(v),
      companies: topBy(v, 'company', 8),
      dur: durationBuckets(v),
      method: methodSplit(v),
      avg: overallAvgDuration(v),
    }),
    [v],
  )
  const total = v.filter(isVisit).length
  const peak = [...d.hour].sort((a, b) => b.value - a.value)[0]
  const pct = (n) => (d.method.total ? Math.round((n / d.method.total) * 100) : 0)

  return (
    <>
      <PageHeader title="Analitik Visitor" subtitle="Pola kunjungan 30 hari terakhir untuk perencanaan resepsionis, keamanan, dan ruang tamu." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total kunjungan" value={total} icon={Trophy} accent="blue" hint="Check-in tercatat" />
        <StatCard label="Rata-rata durasi" value={fmtDuration(d.avg)} icon={Clock} accent="violet" hint="Dari check-in sampai check-out" />
        <StatCard label="Jam tersibuk" value={peak?.label ?? '-'} icon={Clock} accent="magenta" hint={`${peak?.value ?? 0} check-in pada jam ini`} />
        <StatCard label="Check-in via QR" value={`${pct(d.method.qr)}%`} icon={QrCode} accent="ok" hint={`${pct(d.method.face)}% wajah · ${pct(d.method.manual)}% manual`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <ChartCard title="Tren harian" subtitle="Visitor per hari, 30 hari terakhir" data={d.day} labelHeader="Tanggal">
          <LineSimple data={d.day} />
        </ChartCard>
        <ChartCard title="Distribusi per jam" subtitle="Kapan visitor paling sering datang" data={d.hour} labelHeader="Jam">
          <BarSimple data={d.hour} highlightMax />
        </ChartCard>
        <ChartCard title="Perusahaan paling sering berkunjung" data={d.companies} labelHeader="Perusahaan">
          <HBarSimple data={d.companies} />
        </ChartCard>
        <ChartCard title="Distribusi durasi kunjungan" subtitle="Berapa lama visitor berada di gedung" data={d.dur} labelHeader="Durasi">
          <BarSimple data={d.dur} />
        </ChartCard>
      </div>

      <Card className="mt-6">
        <CardHeader title="Metode check-in" subtitle="Perbandingan QR code, pengenalan wajah, dan check-in manual" />
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          {[
            { label: 'QR Code', n: d.method.qr, icon: QrCode, color: 'bg-blue' },
            { label: 'Face Recognition', n: d.method.face, icon: ScanFace, color: 'bg-violet' },
            { label: 'Manual', n: d.method.manual, icon: UserSearch, color: 'bg-ok' },
          ].map(({ label, n, icon: Icon, color }) => (
            <div key={label} className="rounded-lg border border-line p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-ink"><Icon className="size-4 text-blue" aria-hidden /> {label}</span>
                <span className="text-sm text-ink-3">{n} check-in · <b className="text-ink">{pct(n)}%</b></span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-tint"><div className={`h-full rounded-full ${color}`} style={{ width: `${pct(n)}%` }} /></div>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}
