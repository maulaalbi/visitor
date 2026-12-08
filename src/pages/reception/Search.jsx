import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Card, Input, PageHeader } from '../../components/ui'
import VisitorTable from '../../components/VisitorTable'
import VisitorDetail from '../../components/VisitorDetail'
import ManualActions from '../../components/ManualActions'
import { useStore } from '../../lib/store'

export default function SearchPage() {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    return state.visitors
      .filter((v) => [v.name, v.company, v.id, v.phone, v.email].some((x) => x?.toLowerCase().includes(t)))
      .slice(0, 50)
  }, [q, state.visitors])

  return (
    <>
      <PageHeader title="Cari Visitor" subtitle="Cari berdasarkan nama, perusahaan, ID, telepon, atau email. Check-in dan check-out manual juga bisa dilakukan dari hasil pencarian." />
      <div className="relative mb-6 max-w-[560px]">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
        <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ketik minimal satu huruf…" className="h-12 pl-11" aria-label="Cari visitor" />
      </div>
      <Card className="overflow-hidden">
        <VisitorTable
          showTimes
          rows={rows}
          onSelect={(v) => setSel(v.id)}
          renderAction={(v) => <ManualActions visitor={v} />}
          empty={{ title: q ? 'Tidak ditemukan' : 'Mulai mengetik untuk mencari', text: q ? `Tidak ada visitor yang cocok dengan "${q}".` : 'Hasil pencarian muncul di sini.' }}
        />
      </Card>
      {sel && <VisitorDetail visitorId={sel} onClose={() => setSel(null)} />}
    </>
  )
}
