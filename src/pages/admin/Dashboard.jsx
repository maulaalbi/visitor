import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, Check, ClipboardCheck, DoorOpen, LogOut, UsersRound, X } from 'lucide-react'
import { Avatar, Button, Card, CardHeader, EmptyState, PageHeader, StatCard, useToast } from '../../components/ui'
import { BarSimple, ChartCard, LineSimple } from '../../components/charts'
import RejectModal from '../../components/RejectModal'
import VisitorDetail from '../../components/VisitorDetail'
import GateLog from '../../components/GateLog'
import CheckoutReasonModal from '../../components/CheckoutReasonModal'
import { useStore } from '../../lib/store'
import { isVisit, visitsByDay, visitsByHour } from '../../lib/analytics'
import { dayKey, fmtDay, fmtTime, isToday, timeAgo } from '../../lib/utils'

export default function Dashboard() {
  const { state, approve, reject, checkOut } = useStore()
  const toast = useToast()
  const [rej, setRej] = useState(null)
  const [sel, setSel] = useState(null)
  const [out, setOut] = useState(null)

  const inside = state.visitors.filter((v) => v.status === 'checked_in')
  const pending = state.visitors.filter((v) => v.status === 'pending')
  const todayIn = state.visitors.filter((v) => isVisit(v) && isToday(v.checkInAt)).length
  const month = state.visitors.filter((v) => isVisit(v) && dayKey(v.checkInAt).slice(0, 7) === dayKey(new Date().toISOString()).slice(0, 7)).length
  const byDay = useMemo(() => visitsByDay(state.visitors, 14), [state.visitors])
  const byHour = useMemo(() => visitsByHour(state.visitors), [state.visitors])

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`Pemantauan langsung · ${fmtDay(new Date().toISOString())}`} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Sedang di gedung" value={inside.length} icon={UsersRound} accent="ok" hint="Visitor yang sudah check-in, belum check-out" />
        <StatCard label="Check-in hari ini" value={todayIn} icon={DoorOpen} accent="blue" hint="QR code + pengenalan wajah" />
        <StatCard label="Menunggu approval" value={pending.length} icon={ClipboardCheck} accent="magenta" hint={pending.length ? 'Perlu tindakan' : 'Tidak ada antrean'} />
        <StatCard label="Kunjungan bulan ini" value={month} icon={Activity} accent="violet" hint="Total check-in bulan berjalan" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <ChartCard title="Kunjungan 14 hari terakhir" subtitle="Jumlah visitor yang check-in per hari" data={byDay} labelHeader="Tanggal">
          <LineSimple data={byDay} />
        </ChartCard>
        <ChartCard title="Jam tersibuk" subtitle="Check-in per jam (30 hari terakhir)" data={byHour} labelHeader="Jam">
          <BarSimple data={byHour} highlightMax />
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Perlu persetujuan"
            subtitle={`${pending.length} permintaan menunggu`}
            action={<Link to="/admin/approvals" className="inline-flex items-center gap-1 text-sm font-semibold text-blue hover:underline">Semua <ArrowRight className="size-4" /></Link>}
          />
          {pending.length === 0 ? (
            <EmptyState icon={Check} title="Semua sudah ditangani" text="Permintaan baru dari resepsionis akan muncul di sini." />
          ) : (
            <ul className="divide-y divide-[#eef2fb]">
              {pending.slice(0, 4).map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <button onClick={() => setSel(v.id)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
                    <Avatar name={v.name} photo={v.photo} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">{v.name}</span>
                      <span className="block truncate text-xs text-ink-3">{v.company} · didaftarkan {timeAgo(v.registeredAt)}</span>
                    </span>
                  </button>
                  <div className="flex gap-2">
                    <Button size="sm" variant="success" icon={Check} onClick={() => { approve(v.id); toast(`${v.name} disetujui. QR code dikirim ke email visitor.`) }}>Setujui</Button>
                    <Button size="sm" variant="danger" icon={X} onClick={() => setRej(v)} aria-label={`Tolak ${v.name}`}>Tolak</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Sedang di dalam gedung" subtitle={`${inside.length} visitor aktif`} />
          {inside.length === 0 ? (
            <EmptyState icon={UsersRound} title="Gedung kosong dari visitor" text="Visitor yang check-in di gate akan tampil di sini secara langsung." />
          ) : (
            <ul className="divide-y divide-[#eef2fb]">
              {inside.map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-5 py-3.5">
                  <button onClick={() => setSel(v.id)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
                    <Avatar name={v.name} photo={v.photo} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">{v.name}</span>
                      <span className="block truncate text-xs text-ink-3">{v.company} · masuk {fmtTime(v.checkInAt)} · {v.checkInMethod}</span>
                    </span>
                  </button>
                  <Button size="sm" variant="outline" icon={LogOut} onClick={() => setOut(v)}>Check-out</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6"><GateLog onSelect={setSel} /></div>

      <Card className="mt-6">
        <CardHeader title="Aktivitas terbaru" subtitle="Diambil langsung dari audit trail" action={<Link to="/admin/audit" className="inline-flex items-center gap-1 text-sm font-semibold text-blue hover:underline">Audit trail <ArrowRight className="size-4" /></Link>} />
        <ul className="divide-y divide-[#eef2fb]">
          {state.audit.slice(0, 7).map((a) => (
            <li key={a.id} className="flex items-start gap-3 px-5 py-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-gradient" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink"><b className="font-semibold">{a.action}</b> <span className="text-ink-3">· {a.detail}</span></p>
                <p className="text-xs text-ink-3">{a.user} ({a.role})</p>
              </div>
              <span className="shrink-0 text-xs text-ink-3">{timeAgo(a.at)}</span>
            </li>
          ))}
        </ul>
      </Card>

      <RejectModal visitor={rej} onClose={() => setRej(null)} onConfirm={(reason) => { reject(rej.id, reason); toast(`${rej.name} ditolak. Email dikirim ke visitor.`, 'info'); setRej(null) }} />
      <CheckoutReasonModal visitor={out} onClose={() => setOut(null)} onConfirm={(reason) => { checkOut(out.id, reason); toast(`${out.name} dicatat check-out.`, 'info'); setOut(null) }} />
      {sel && <VisitorDetail visitorId={sel} onClose={() => setSel(null)} />}
    </>
  )
}
