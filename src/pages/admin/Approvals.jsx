import { useMemo, useState } from 'react'
import { Building2, CalendarClock, Check, ChevronDown, ClipboardCheck, Info, Phone, QrCode, Search, SearchX, UserPlus, X } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, Input, PageHeader, useToast } from '../../components/ui'
import RejectModal from '../../components/RejectModal'
import VisitorDetail from '../../components/VisitorDetail'
import { useStore } from '../../lib/store'
import { fmtDateTime, timeAgo } from '../../lib/utils'

const STEPS = [
  { icon: UserPlus, title: 'Didaftarkan', text: 'Resepsionis mengisi data tamu. Status visitor menjadi Menunggu Approval dan belum punya akses masuk.' },
  { icon: ClipboardCheck, title: 'Diperiksa di sini', text: 'Admin memeriksa data visitor, lalu memutuskan: Setujui atau Tolak.' },
  { icon: QrCode, title: 'Hasil keputusan', text: 'Disetujui: QR code dikirim ke email visitor dan ia bisa check-in di Gate. Ditolak: visitor menerima email berisi alasan.' },
]

function HelpPanel() {
  const [open, setOpen] = useState(true)
  return (
    <Card className="mb-6 overflow-hidden border-[#cfdcf5] bg-[#f5f8ff]">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-3 px-5 py-4 text-left"
      >
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-blue"><Info className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Apa fungsi menu Approval?</span>
          <span className="block text-[13px] text-ink-3">Tahap persetujuan sebelum tamu diizinkan masuk gedung.</span>
        </span>
        <ChevronDown className={`size-5 shrink-0 text-ink-3 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-[#dbe5f8] px-5 py-4">
          <p className="text-[15px] leading-6 text-ink-2">
            <b className="text-ink">Approval</b> adalah pemeriksaan oleh admin terhadap setiap visitor yang didaftarkan resepsionis. Visitor baru dapat check-in di Gate
            (QR code atau wajah) <b className="text-ink">hanya setelah disetujui</b>. Dengan begitu tidak ada tamu yang masuk tanpa sepengetahuan pihak berwenang.
          </p>
          <ol className="mt-4 grid gap-3 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="rounded-lg border border-line bg-white p-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-7 items-center justify-center rounded-full bg-blue text-xs font-bold text-white">{i + 1}</span>
                  <Icon className="size-4 text-blue" aria-hidden />
                  <span className="text-sm font-semibold text-ink">{title}</span>
                </div>
                <p className="mt-2 text-[13px] leading-5 text-ink-3">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  )
}

export default function Approvals() {
  const { state, approve, reject } = useStore()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [rej, setRej] = useState(null)
  const [sel, setSel] = useState(null)

  const pending = useMemo(
    () => state.visitors.filter((v) => v.status === 'pending').sort((a, b) => new Date(a.registeredAt) - new Date(b.registeredAt)),
    [state.visitors],
  )
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? pending.filter((v) => [v.name, v.company, v.id, v.phone, v.email].some((x) => x?.toLowerCase().includes(t))) : pending
  }, [pending, q])

  return (
    <>
      <PageHeader
        title="Approval Visitor"
        subtitle="Periksa dan putuskan permintaan kunjungan yang didaftarkan resepsionis, sebelum visitor boleh check-in."
        actions={<Badge tone={pending.length ? 'warn' : 'ok'}>{pending.length ? `${pending.length} menunggu keputusan` : 'Tidak ada antrean'}</Badge>}
      />

      <HelpPanel />

      {pending.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 sm:max-w-[480px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama, perusahaan, ID, telepon, atau email…"
              aria-label="Cari permintaan approval"
              className="pl-11"
            />
          </div>
          <p className="text-sm text-ink-3" aria-live="polite">
            Menampilkan <b className="text-ink-2">{rows.length}</b> dari {pending.length} permintaan
          </p>
        </div>
      )}

      {pending.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardCheck}
            title="Semua permintaan sudah ditangani"
            text="Visitor baru yang didaftarkan resepsionis akan muncul di sini untuk Anda periksa. Coba daftarkan visitor lewat peran Resepsionis untuk melihat alurnya."
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={SearchX}
            title="Tidak ditemukan"
            text={`Tidak ada permintaan approval yang cocok dengan “${q}”.`}
            action={<Button variant="outline" onClick={() => setQ('')}>Hapus pencarian</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((v) => (
            <Card key={v.id} hover className="fade-up p-5">
              <div className="flex items-start gap-4">
                <Avatar name={v.name} photo={v.photo} size={56} />
                <div className="min-w-0 flex-1">
                  <button onClick={() => setSel(v.id)} className="cursor-pointer text-left">
                    <h3 className="truncate text-lg font-bold tracking-tight text-ink hover:text-blue">{v.name}</h3>
                  </button>
                  <p className="truncate text-sm text-ink-3">{v.company} · {v.id}</p>
                </div>
                <span className="shrink-0 text-xs text-ink-3">{timeAgo(v.registeredAt)}</span>
              </div>
              <div className="mt-4 space-y-2 rounded-lg bg-soft p-3.5 text-sm">
                <p className="flex items-center gap-2 text-ink-2"><Building2 className="size-4 shrink-0 text-blue" aria-hidden /> {v.company}</p>
                <p className="flex items-center gap-2 text-ink-2"><CalendarClock className="size-4 shrink-0 text-blue" aria-hidden /> Didaftarkan {fmtDateTime(v.registeredAt)} oleh {v.createdBy}</p>
                <p className="flex items-center gap-2 text-ink-2"><Phone className="size-4 shrink-0 text-blue" aria-hidden /> <span className="min-w-0 break-words">{v.phone} · {v.email}</span></p>
              </div>
              <div className="mt-4 flex gap-2">
                <Button variant="success" icon={Check} className="flex-1" title="Setujui dan kirim QR code ke email visitor" onClick={() => { approve(v.id); toast(`${v.name} disetujui. QR code dikirim ke ${v.email}.`) }}>Setujui</Button>
                <Button variant="danger" icon={X} className="flex-1" title="Tolak dan kirim email penolakan beserta alasan" onClick={() => setRej(v)}>Tolak</Button>
              </div>
              <p className="mt-3 text-xs text-ink-3">Setujui = QR code dikirim ke email visitor. Tolak = visitor menerima email berisi alasan.</p>
            </Card>
          ))}
        </div>
      )}

      <RejectModal visitor={rej} onClose={() => setRej(null)} onConfirm={(reason) => { reject(rej.id, reason); toast(`${rej.name} ditolak. Email dikirim ke visitor.`, 'info'); setRej(null) }} />
      {sel && <VisitorDetail visitorId={sel} onClose={() => setSel(null)} />}
    </>
  )
}
