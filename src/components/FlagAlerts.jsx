import { ShieldAlert } from 'lucide-react'
import { useStore } from '../lib/store'
import { fmtTime } from '../lib/utils'

// Peringatan untuk petugas: visitor bertanda stranger yang sedang berada di lobby.
export default function FlagAlerts() {
  const { state } = useStore()
  const list = state.visitors.filter((v) => v.flag === 'stranger' && v.status === 'checked_in')
  if (!list.length) return null
  return (
    <div role="alert" className="mb-6 rounded-xl border border-[#f3d27a] bg-[#fff6d7] p-4 text-[#8a5a00]">
      <p className="flex items-center gap-2 font-bold"><ShieldAlert className="size-5" aria-hidden /> {list.length} visitor stranger berada di lobby</p>
      <ul className="mt-2 space-y-1 text-sm">
        {list.map((v) => (
          <li key={v.id}><b>{v.name}</b> · {v.company} · masuk {v.checkInAt ? fmtTime(v.checkInAt) : '-'}</li>
        ))}
      </ul>
    </div>
  )
}
