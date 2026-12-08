import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileSpreadsheet, LogIn, LogOut, Pencil, Search, Trash2, UserPlus } from 'lucide-react'
import { Button, Card, Input, Modal, PageHeader, Select, useToast } from '../../components/ui'
import VisitorTable from '../../components/VisitorTable'
import VisitorDetail from '../../components/VisitorDetail'
import VisitorEditModal from '../../components/VisitorEditModal'
import CheckoutReasonModal from '../../components/CheckoutReasonModal'
import Pager, { usePaged } from '../../components/Pager'
import { useStore } from '../../lib/store'
import { exportExcel } from '../../lib/export'
import { STATUS } from '../../lib/utils'

const iconBtn = 'inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-ink-3 transition hover:bg-tint hover:text-blue'

export default function Visitors() {
  const { state, register, updateVisitor, deleteVisitor, checkIn, checkOut } = useStore()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [sel, setSel] = useState(null)
  const [edit, setEdit] = useState(null) // visitor yang diubah, atau 'new' untuk menambah
  const [del, setDel] = useState(null)
  const [out, setOut] = useState(null)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.visitors.filter(
      (v) =>
        (!status || v.status === status) &&
        (!t || [v.name, v.company, v.id, v.phone, v.email].some((x) => x?.toLowerCase().includes(t))),
    )
  }, [state.visitors, q, status])
  const paged = usePaged(rows, 10, `${q}|${status}`)
  const selected = state.visitors.find((v) => v.id === sel)

  const forceOut = (v) => setOut(v)

  return (
    <>
      <PageHeader
        title="Database Visitor"
        subtitle={`${state.visitors.length} visitor tercatat · tambah, ubah, atau hapus langsung dari sini`}
        actions={
          <>
            <Button variant="outline" icon={FileSpreadsheet} onClick={() => { exportExcel(rows, 'Database Visitor'); toast('File Excel diunduh.') }}>Ekspor hasil filter</Button>
            <Button icon={UserPlus} onClick={() => setEdit('new')}>Tambah visitor</Button>
          </>
        }
      />
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_240px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, perusahaan, ID, telepon, email…" className="pl-11" aria-label="Cari visitor" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
            <option value="">Semua status</option>
            {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </Select>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <VisitorTable
          showTimes
          rows={paged.slice}
          onSelect={(v) => setSel(v.id)}
          renderAction={(v) => (
            <>
              {v.status === 'approved' && (
                <button className={iconBtn} onClick={() => { checkIn(v.id, 'Manual (admin)'); toast(`${v.name} dicatat check-in (manual).`) }} aria-label={`Check-in ${v.name}`} title="Check-in manual"><LogIn className="size-4" /></button>
              )}
              {v.status === 'checked_in' && (
                <button className={iconBtn} onClick={() => forceOut(v)} aria-label={`Check-out ${v.name}`} title="Check-out manual"><LogOut className="size-4" /></button>
              )}
              <button className={iconBtn} onClick={() => setEdit(v)} aria-label={`Ubah ${v.name}`} title="Ubah data"><Pencil className="size-4" /></button>
              <button className={`${iconBtn} hover:!bg-[#fdecec] hover:!text-bad`} onClick={() => setDel(v)} aria-label={`Hapus ${v.name}`} title="Hapus"><Trash2 className="size-4" /></button>
            </>
          )}
          empty={{ title: 'Tidak ada visitor yang cocok', text: 'Ubah kata kunci atau filter.' }}
        />
        <Pager {...paged} />
      </Card>
      <p className="mt-3 text-xs text-ink-3">Visitor baru didaftarkan oleh Resepsionis. <Link to="/admin/approvals" className="font-semibold text-blue hover:underline">Lihat antrean approval</Link></p>

      {selected && (
        <VisitorDetail visitorId={selected.id} onClose={() => setSel(null)}>
          {selected.status === 'checked_in' && <Button variant="outline" icon={LogOut} onClick={() => { forceOut(selected); setSel(null) }}>Check-out manual</Button>}
          <Button variant="outline" icon={Pencil} onClick={() => { setEdit(selected); setSel(null) }}>Ubah data</Button>
          <Button variant="danger" icon={Trash2} onClick={() => { setDel(selected); setSel(null) }}>Hapus</Button>
        </VisitorDetail>
      )}

      {edit && (
        <VisitorEditModal
          visitor={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSave={(data) => {
            if (edit === 'new') {
              register(data)
              toast(data.autoApprove ? `${data.name} ditambahkan dan disetujui. QR code dikirim ke email.` : `${data.name} ditambahkan ke antrean approval.`)
            } else {
              updateVisitor(edit.id, data)
              toast(`Data ${data.name} diperbarui.`)
            }
            setEdit(null)
          }}
        />
      )}

      <CheckoutReasonModal visitor={out} onClose={() => setOut(null)} onConfirm={(reason) => { checkOut(out.id, reason); toast(`${out.name} dicatat check-out.`, 'info'); setOut(null) }} />

      <Modal
        open={!!del}
        onClose={() => setDel(null)}
        title={`Hapus ${del?.name}?`}
        footer={
          <>
            <Button variant="outline" onClick={() => setDel(null)}>Batal</Button>
            <Button variant="danger" icon={Trash2} onClick={() => { deleteVisitor(del.id); toast(`${del.name} dihapus dari database.`, 'info'); setDel(null) }}>Ya, hapus</Button>
          </>
        }
      >
        {del && (
          <p className="text-sm leading-6 text-ink-2">
            Data <b>{del.name}</b> ({del.company} · {del.id}) beserta email terkaitnya akan dihapus dari database. Tindakan ini tercatat di audit trail dan tidak dapat dibatalkan.
            {del.status === 'checked_in' && <span className="mt-2 block font-medium text-bad">Visitor ini masih tercatat berada di dalam gedung.</span>}
          </p>
        )}
      </Modal>
    </>
  )
}
