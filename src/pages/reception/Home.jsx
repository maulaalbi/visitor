import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Clock, DoorOpen, LogIn, LogOut, UserPlus, UsersRound } from 'lucide-react'
import { Button, Card, CardHeader, PageHeader, StatCard, useToast } from '../../components/ui'
import VisitorTable from '../../components/VisitorTable'
import VisitorDetail from '../../components/VisitorDetail'
import GateLog from '../../components/GateLog'
import CheckoutReasonModal from '../../components/CheckoutReasonModal'
import { useStore } from '../../lib/store'
import { fmtDay, isToday, visitAt } from '../../lib/utils'

const MANUAL = 'Manual (resepsionis)'

export default function ReceptionHome() {
  const { state, checkIn, checkOut } = useStore()
  const toast = useToast()
  const [sel, setSel] = useState(null)
  const [out, setOut] = useState(null)
  const byTime = (a, b) => new Date(visitAt(b)) - new Date(visitAt(a))
  const today = state.visitors.filter((v) => isToday(visitAt(v)))
  // visitor yang masih aktif tetap tampil walau didaftarkan di hari lain (mis. lupa check-out kemarin)
  const list = state.visitors
    .filter((v) => isToday(visitAt(v)) || v.status === 'pending' || v.status === 'approved' || v.status === 'checked_in')
    .sort(byTime)
  const count = (s) => list.filter((v) => v.status === s).length
  const selected = state.visitors.find((v) => v.id === sel)

  const doCheckIn = (v) => {
    checkIn(v.id, MANUAL)
    toast(`${v.name} dicatat check-in (manual).`)
  }

  return (
    <>
      <PageHeader
        title="Visitor Hari Ini"
        subtitle={fmtDay(new Date().toISOString())}
        actions={<Link to="/reception/register"><Button icon={UserPlus}>Registrasi Visitor</Button></Link>}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Visitor hari ini" value={today.length} icon={CalendarCheck} accent="blue" />
        <StatCard label="Menunggu approval" value={count('pending')} icon={Clock} accent="warn" />
        <StatCard label="Siap check-in" value={count('approved')} icon={DoorOpen} accent="violet" />
        <StatCard label="Sedang di gedung" value={count('checked_in')} icon={UsersRound} accent="ok" />
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Daftar kunjungan" subtitle="Check-in manual untuk visitor yang tidak bisa memakai gate, dan check-out manual bila visitor lupa." />
        <VisitorTable
          showTimes
          rows={list}
          onSelect={(v) => setSel(v.id)}
          renderAction={(v) =>
            v.status === 'approved' ? (
              <Button size="sm" icon={LogIn} onClick={() => doCheckIn(v)}>Check-in</Button>
            ) : v.status === 'checked_in' ? (
              <Button size="sm" variant="outline" icon={LogOut} onClick={() => setOut(v)}>Check-out</Button>
            ) : null
          }
          empty={{ title: 'Belum ada visitor hari ini', text: 'Daftarkan visitor baru untuk memulai.' }}
        />
      </Card>
      <div className="mt-6"><GateLog onSelect={setSel} /></div>

      {selected && (
        <VisitorDetail visitorId={selected.id} onClose={() => setSel(null)}>
          {selected.status === 'approved' && <Button icon={LogIn} onClick={() => { doCheckIn(selected); setSel(null) }}>Check-in manual</Button>}
          {selected.status === 'checked_in' && <Button variant="outline" icon={LogOut} onClick={() => { setOut(selected); setSel(null) }}>Check-out manual</Button>}
        </VisitorDetail>
      )}

      <CheckoutReasonModal
        visitor={out}
        onClose={() => setOut(null)}
        onConfirm={(reason) => {
          checkOut(out.id, reason)
          toast(`${out.name} dicatat check-out.`, 'info')
          setOut(null)
        }}
      />
    </>
  )
}
