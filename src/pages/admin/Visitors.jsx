import { useMemo, useState } from 'react'
import { Eye, FileSpreadsheet, Pencil, Search, Trash2, UserPlus, Users } from 'lucide-react'
import { Avatar, Button, Card, EmptyState, FlagBadge, Input, Modal, PageHeader, useToast } from '../../components/ui'
import VisitorEditModal from '../../components/VisitorEditModal'
import VisitorDetail from '../../components/VisitorDetail'
import Pager, { usePaged } from '../../components/Pager'
import { useStore } from '../../lib/store'
import { exportProfiles } from '../../lib/export'
import { cx, fmtDate } from '../../lib/utils'

const iconBtn = 'inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-ink-3 transition hover:bg-tint hover:text-blue'

// Master data profil visitor (Admin dan Resepsionis): hanya tambah, ubah, dan hapus profil.
// Check-in dan check-out tidak dilakukan dari sini.
export default function Visitors() {
  const { state, register, updateVisitor, deleteVisitor, flagVisitor } = useStore()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null) // visitor yang diubah, atau 'new' untuk menambah
  const [del, setDel] = useState(null)
  const [view, setView] = useState(null)
  const [flt, setFlt] = useState('all') // all | stranger | blacklist
  const { session } = useStore()
  const canEdit = session.role === 'admin'

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    const base = flt === 'all' ? state.visitors : state.visitors.filter((v) => v.flag === flt)
    const list = t ? base.filter((v) => [v.name, v.company, v.id, v.phone, v.email, v.idNumber].some((x) => x?.toLowerCase().includes(t))) : base
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'))
  }, [state.visitors, q, flt])
  const paged = usePaged(rows, 10, `${q}|${flt}`)

  return (
    <>
      <PageHeader
        title="Master Visitor"
        subtitle={`${state.visitors.length} profil visitor${canEdit ? ' · tambah, ubah, atau hapus data profil' : ' · hanya untuk dilihat'}`}
        actions={
          <>
            <Button variant="outline" icon={FileSpreadsheet} onClick={() => { exportProfiles(rows, 'Master Visitor'); toast('File Excel diunduh.') }}>Ekspor</Button>
            {canEdit && <Button icon={UserPlus} onClick={() => setEdit('new')}>Tambah visitor</Button>}
          </>
        }
      />
      <Card className="mb-4 p-4">
        <div className="relative max-w-[520px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, perusahaan, ID, telepon, email…" className="pl-11" aria-label="Cari visitor" />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[['all', 'Semua'], ['stranger', 'Stranger'], ['blacklist', 'Blacklist']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={flt === k} onClick={() => setFlt(k)} className={cx('cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-semibold transition', flt === k ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-ink-2 hover:border-blue hover:text-blue')}>{l} ({k === 'all' ? state.visitors.length : state.visitors.filter((v) => v.flag === k).length})</button>
          ))}
        </div>
      </Card>
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Users} title="Tidak ada visitor yang cocok" text="Ubah kata kunci pencarian atau tambah visitor baru." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                  <th className="px-5 py-3">Visitor</th>
                  <th className="px-3 py-3">Kontak</th>
                  <th className="max-xl:hidden px-3 py-3">No. identitas</th>
                  <th className="px-3 py-3">Terdaftar</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9f1ec]">
                {paged.slice.map((v) => (
                  <tr key={v.id} className="group transition-colors hover:bg-[#f4f9f6]">
                    <td className="px-5 py-3">
                      <button onClick={() => (canEdit ? setEdit(v) : setView(v.id))} className="flex cursor-pointer items-center gap-3 text-left">
                        <Avatar name={v.name} photo={v.photo} size={38} />
                        <span className="min-w-0">
                          <span className="flex items-center gap-2"><span className="truncate font-semibold text-ink group-hover:text-blue">{v.name}</span><FlagBadge flag={v.flag} /></span>
                          <span className="block truncate text-xs text-ink-3">{v.company} · {v.id}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-3"><span className="block text-ink-2">{v.phone}</span><span className="block max-w-[220px] truncate text-xs text-ink-3">{v.email}</span></td>
                    <td className="max-xl:hidden px-3 py-3 text-ink-2 tabular-nums">{v.idNumber}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-ink-2">{fmtDate(v.registeredAt)}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        {canEdit ? (
                          <>
                            <button className={iconBtn} onClick={() => setEdit(v)} aria-label={`Ubah ${v.name}`} title="Ubah profil"><Pencil className="size-4" /></button>
                            <button className={`${iconBtn} hover:!bg-[#fdecec] hover:!text-bad`} onClick={() => setDel(v)} aria-label={`Hapus ${v.name}`} title="Hapus"><Trash2 className="size-4" /></button>
                          </>
                        ) : (
                          <button className={iconBtn} onClick={() => setView(v.id)} aria-label={`Lihat ${v.name}`} title="Lihat detail"><Eye className="size-4" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...paged} />
      </Card>

      {view && <VisitorDetail visitorId={view} onClose={() => setView(null)} />}

      {edit && (
        <VisitorEditModal
          visitor={edit === 'new' ? null : edit}
          canFlag={canEdit}
          onClose={() => setEdit(null)}
          onSave={(data, fl) => {
            if (edit === 'new') {
              register(data)
              toast(`${data.name} ditambahkan ke master visitor.`)
            } else {
              updateVisitor(edit.id, data)
              if (fl && (edit.flag ?? '') !== fl.flag) flagVisitor(edit.id, fl.flag, '')
              toast(fl && (edit.flag ?? '') !== fl.flag ? `Profil ${data.name} diperbarui. ${fl.flag ? `Ditandai ${fl.flag === 'blacklist' ? 'Blacklist' : 'Stranger'}.` : 'Penanda dihapus.'}` : `Profil ${data.name} diperbarui.`)
            }
            setEdit(null)
          }}
        />
      )}

      <Modal
        open={!!del}
        onClose={() => setDel(null)}
        title={`Hapus ${del?.name}?`}
        footer={
          <>
            <Button variant="outline" onClick={() => setDel(null)}>Batal</Button>
            {del?.status !== 'checked_in' && <Button variant="danger" icon={Trash2} onClick={() => { deleteVisitor(del.id); toast(`${del.name} dihapus dari master visitor.`, 'info'); setDel(null) }}>Ya, hapus</Button>}
          </>
        }
      >
        {del && (
          del.status === 'checked_in' ? (
            <p className="text-sm leading-6 text-bad">{del.name} masih tercatat berada di dalam gedung. Check-out dulu di gate sebelum profilnya dihapus.</p>
          ) : (
            <p className="text-sm leading-6 text-ink-2">
              Profil <b>{del.name}</b> ({del.company} · {del.id}) beserta riwayat kunjungan dan email terkaitnya akan dihapus. Visitor ini juga dilepas dari booking ruang meeting. Tindakan ini tercatat di audit trail dan tidak dapat dibatalkan.
            </p>
          )
        )}
      </Modal>
    </>
  )
}
