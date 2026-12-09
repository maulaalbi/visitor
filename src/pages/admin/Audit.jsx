import { useMemo, useState } from 'react'
import { Lock, Search } from 'lucide-react'
import { Badge, Card, Input, PageHeader, Select } from '../../components/ui'
import Pager, { usePaged } from '../../components/Pager'
import { useStore } from '../../lib/store'
import { fmtDateTime } from '../../lib/utils'

const ROLE_TONE = { Admin: 'info', Resepsionis: 'muted', 'Gate Visitor': 'ok', 'Gate Ruang Meeting': 'ok', Karyawan: 'muted', Sistem: 'warn' }

export default function Audit() {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.audit.filter((a) => (!role || a.role === role) && (!t || [a.user, a.action, a.detail, a.ip].some((x) => x?.toLowerCase().includes(t))))
  }, [state.audit, q, role])
  const paged = usePaged(rows, 15, `${q}|${role}`)

  return (
    <>
      <PageHeader
        title="Audit Trail"
        subtitle="Jejak setiap tindakan: siapa, melakukan apa, kapan, dan dari perangkat mana."
        actions={<Badge tone="muted"><Lock className="size-3.5" aria-hidden /> Hanya baca · tidak dapat diubah</Badge>}
      />
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari pengguna, aksi, detail, atau IP…" className="pl-11" aria-label="Cari audit" />
          </div>
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter peran">
            <option value="">Semua peran</option>
            {Object.keys(ROLE_TONE).map((r) => <option key={r}>{r}</option>)}
          </Select>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                <th className="px-5 py-3">Waktu</th>
                <th className="px-3 py-3">Pengguna</th>
                <th className="px-3 py-3">Aksi</th>
                <th className="px-3 py-3">Detail</th>
                <th className="max-xl:hidden px-5 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9f1ec]">
              {paged.slice.map((a) => (
                <tr key={a.id} className="hover:bg-[#f4f9f6]">
                  <td className="px-5 py-2.5 whitespace-nowrap text-ink-2 tabular-nums">{fmtDateTime(a.at)}</td>
                  <td className="px-3 py-2.5">
                    <span className="block font-medium text-ink">{a.user}</span>
                    <Badge tone={ROLE_TONE[a.role] ?? 'muted'}>{a.role}</Badge>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-ink">{a.action}</td>
                  <td className="px-3 py-2.5 text-ink-2">{a.detail}</td>
                  <td className="max-xl:hidden px-5 py-2.5 font-mono text-xs text-ink-3">{a.ip}</td>
                </tr>
              ))}
              {paged.total === 0 && <tr><td colSpan={5} className="px-5 py-12 text-center text-ink-3">Tidak ada catatan yang cocok.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager {...paged} />
      </Card>
    </>
  )
}
