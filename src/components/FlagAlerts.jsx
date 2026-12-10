import { BadgeCheck, ShieldAlert } from 'lucide-react'
import { Button, useToast } from './ui'
import { useStore } from '../lib/store'
import { fmtTime, isToday } from '../lib/utils'

// Visitor stranger yang ditahan di gate hari ini dan menunggu verifikasi resepsionis.
export default function FlagAlerts() {
  const { state, session, flagVisitor } = useStore()
  const toast = useToast()
  const canVerify = session.role === 'receptionist' || session.role === 'admin'
  const list = state.visitors.filter((v) => v.flag === 'stranger' && v.verifyRequestAt && isToday(v.verifyRequestAt))
  if (!list.length) return null
  return (
    <div role="alert" className="mb-6 rounded-xl border border-[#f3d27a] bg-[#fff6d7] p-4 text-[#8a5a00]">
      <p className="flex items-center gap-2 font-bold"><ShieldAlert className="size-5" aria-hidden /> {list.length} visitor stranger menunggu verifikasi</p>
      <ul className="mt-2 space-y-2 text-sm">
        {list.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 flex-1"><b>{v.name}</b> · {v.company} · ditahan di gate {fmtTime(v.verifyRequestAt)}</span>
            {canVerify && (
              <Button size="sm" variant="outline" icon={BadgeCheck} onClick={() => {
                if (!confirm(`Identitas ${v.name} sudah diverifikasi? Penanda stranger akan dimatikan dan visitor bisa masuk gate.`)) return
                flagVisitor(v.id, '', '')
                toast(`${v.name} terverifikasi. Penanda stranger dimatikan.`)
              }}>Sudah diverifikasi</Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
