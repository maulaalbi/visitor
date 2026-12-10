import { useMemo, useState } from 'react'
import { CreditCard, Pencil, Power, QrCode, Search, UserPlus } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, useToast } from '../../components/ui'
import Pager, { usePaged } from '../../components/Pager'
import { useStore } from '../../lib/store'
import { canLogin, ROLE_LABEL } from '../../lib/seed'
import { roomById, staffQr, staffWhere } from '../../lib/rooms'
import QR from '../../components/QR'
import { QRDownload } from '../../components/QRTools'

const blank = (role) => ({ name: '', email: '', role, status: 'active', employeeId: '', phone: '', unit: '', position: '', rfid: '' })
const TABS = [['all', 'Semua'], ['employee', 'Karyawan'], ['app', 'Akses sistem']]

// Pengguna internal JIEP dalam satu daftar: akun aplikasi (Admin, Resepsionis, Gate) dan karyawan biasa tanpa login.
export default function UsersPage() {
  const { state, saveUser, toggleUser, session } = useStore()
  const toast = useToast()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const [err, setErr] = useState({})
  const [qrFor, setQrFor] = useState(null)
  const readOnly = session.role === 'division_admin'

  const inTab = (u, k) => k === 'all' || (k === 'app' ? canLogin(u.role) : !canLogin(u.role))
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.users
      .filter((u) => inTab(u, tab))
      .filter((u) => !t || [u.name, u.email, u.employeeId, u.unit, u.position, u.rfid, ROLE_LABEL[u.role]].some((x) => x?.toLowerCase().includes(t)))
  }, [state.users, tab, q])
  const paged = usePaged(rows, 10, `${tab}|${q}`)

  const open = (u) => {
    setErr({})
    setEdit(u)
  }

  function save() {
    const e = {}
    const rfid = edit.rfid.trim().toUpperCase()
    const eid = edit.employeeId.trim().toUpperCase()
    if (!edit.name.trim()) e.name = 'Nama wajib diisi'
    if (edit.role === 'division_admin' && !edit.unit.trim()) e.unit = 'Isi divisi untuk Admin Divisi.'
    if (!/^\S+@\S+\.\S+$/.test(edit.email)) e.email = 'Email tidak valid'
    if (edit.phone && !/^\d{9,15}$/.test(edit.phone.replace(/\D/g, ''))) e.phone = 'Nomor telepon tidak valid'
    if (rfid && !/^[A-Z0-9]{4,20}$/.test(rfid)) e.rfid = 'Nomor kartu 4–20 karakter huruf/angka'
    else if (rfid) {
      const dup = state.users.find((u) => u.id !== edit.id && (u.rfid ?? '').toUpperCase() === rfid)
      if (dup) e.rfid = `Kartu ini sudah dipakai ${dup.name}`
    }
    if (eid && state.users.some((u) => u.id !== edit.id && (u.employeeId ?? '').toUpperCase() === eid)) e.employeeId = 'ID karyawan sudah dipakai'
    setErr(e)
    if (Object.keys(e).length) return
    saveUser({ ...edit, name: edit.name.trim(), employeeId: eid, rfid, unit: edit.unit.trim(), position: edit.position.trim() })
    toast(edit.id ? 'Data diperbarui.' : 'Karyawan ditambahkan.')
    setEdit(null)
  }

  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e.target.value }))

  return (
    <>
      <PageHeader
        title="Pengguna & Karyawan"
        subtitle={readOnly ? `Karyawan divisi ${session.unit}. Hanya untuk dilihat.` : "Semua karyawan JIEP dalam satu daftar. Setiap karyawan bisa check-in dan check-out dengan kartu RFID. Sebagian punya akses sistem tambahan (Admin, Resepsionis, Gate)."}
        actions={readOnly ? undefined : <Button icon={UserPlus} onClick={() => open(blank('employee'))}>Tambah karyawan</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Jenis pengguna" className="flex gap-1 rounded-full border border-line bg-white p-1.5 shadow-card">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${tab === k ? 'bg-blue text-white shadow-[0_8px_18px_rgba(0,135,63,0.25)]' : 'text-ink-3 hover:bg-tint hover:text-blue'}`}
            >
              {label} <span className={`text-xs ${tab === k ? 'text-white/80' : 'text-ink-4'}`}>{state.users.filter((u) => inTab(u, k)).length}</span>
            </button>
          ))}
        </div>
        <div className="relative min-w-[220px] flex-1 sm:max-w-[420px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, ID karyawan, divisi, atau kartu…" aria-label="Cari pengguna" className="h-11 pl-11" />
        </div>
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={UserPlus} title="Tidak ada data" text={q ? `Tidak ada yang cocok dengan “${q}”.` : 'Belum ada karyawan pada tab ini.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                  <th className="px-5 py-3">Nama</th>
                  <th className="max-xl:hidden px-3 py-3">ID karyawan</th>
                  <th className="px-3 py-3">Divisi / jabatan</th>
                  <th className="px-3 py-3">Hak akses</th>
                  <th className="px-3 py-3">Kartu RFID</th>
                  <th className="px-3 py-3">Posisi</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9f1ec]">
                {paged.slice.map((u) => (
                  <tr key={u.id} className="hover:bg-[#f4f9f6]">
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-3">
                        <Avatar name={u.name} size={38} />
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink">{u.name}{u.id === session.id && <span className="ml-2 text-xs font-medium text-blue">(Anda)</span>}</span>
                          <span className="block truncate text-xs text-ink-3">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="max-xl:hidden px-3 py-3 text-ink-2 tabular-nums">{u.employeeId || '-'}</td>
                    <td className="px-3 py-3"><span className="block text-ink-2">{u.unit || '-'}</span><span className="block text-xs text-ink-3">{u.position || ''}</span></td>
                    <td className="px-3 py-3">
                      <Badge tone={u.role === 'admin' ? 'info' : canLogin(u.role) ? 'muted' : 'ok'}>{ROLE_LABEL[u.role]}</Badge>
                      {!canLogin(u.role) && <span className="mt-0.5 block text-xs text-ink-3">Check-in/out saja</span>}
                    </td>
                    <td className="px-3 py-3">
                      {u.rfid ? <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-2"><CreditCard className="size-3.5 text-blue" aria-hidden /> {u.rfid}</span> : <span className="text-ink-3">Belum ada</span>}
                    </td>
                    <td className="px-3 py-3">
                      {(() => {
                        const w = staffWhere(state.staffLog, u.id)
                        return w ? <Badge tone={w.kind === 'room' ? 'warn' : 'ok'}>{w.kind === 'room' ? `Di Ruang ${roomById(w.roomId)?.name ?? ''}` : 'Di Kantor'}</Badge> : <span className="text-ink-3">Di luar</span>
                      })()}
                    </td>
                    <td className="px-3 py-3"><Badge tone={u.status === 'active' ? 'ok' : 'bad'}>{u.status === 'active' ? 'Aktif' : 'Nonaktif'}</Badge></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        {u.token && <Button size="sm" variant="outline" icon={QrCode} onClick={() => setQrFor(u)} aria-label={`QR ${u.name}`}>QR</Button>}
                        {!readOnly && <Button size="sm" variant="outline" icon={Pencil} onClick={() => open({ ...u })}>Ubah</Button>}
                        {!readOnly && <Button
                          size="sm"
                          variant={u.status === 'active' ? 'danger' : 'outline'}
                          icon={Power}
                          disabled={u.id === session.id}
                          onClick={() => {
                            toggleUser(u.id)
                            toast(u.status === 'active' ? `${u.name} dinonaktifkan.` : `${u.name} diaktifkan.`, 'info')
                          }}
                        >
                          {u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>}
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

      <Modal open={!!qrFor} onClose={() => setQrFor(null)} title="QR Code Karyawan">
        {qrFor && (
          <div className="text-center">
            <QR value={staffQr(qrFor)} size={200} />
            <p className="mt-3 font-mono text-sm font-semibold tracking-widest text-ink">{staffQr(qrFor)}</p>
            <p className="mt-2 font-semibold text-ink">{qrFor.name}</p>
            <p className="text-sm text-ink-3">{qrFor.employeeId || qrFor.id} · {qrFor.unit || 'JIEP'}</p>
            <QRDownload value={staffQr(qrFor)} title={qrFor.name} sub={`${qrFor.employeeId || qrFor.id} · ${qrFor.unit || 'JIEP'}`} className="mt-3" />
            <p className="mt-3 text-xs text-ink-3">Discan di Gate Visitor (lobby) dan Gate Ruang Meeting. Kartu RFID dan wajah juga bisa dipakai.</p>
          </div>
        )}
      </Modal>

      <Modal
        open={!!edit}
        wide
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Ubah data karyawan' : 'Tambah karyawan'}
        footer={<><Button variant="outline" onClick={() => setEdit(null)}>Batal</Button><Button onClick={save}>Simpan</Button></>}
      >
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama lengkap" error={err.name}><Input value={edit.name} onChange={set('name')} /></Field>
            <Field label="ID karyawan" error={err.employeeId} hint="Opsional, mis. JIEP-0108."><Input value={edit.employeeId} onChange={set('employeeId')} /></Field>
            <Field label="Email" error={err.email}><Input type="email" value={edit.email} onChange={set('email')} /></Field>
            <Field label="Telepon" error={err.phone}><Input value={edit.phone} onChange={set('phone')} inputMode="tel" placeholder="08xxxxxxxxxx" /></Field>
            <Field label="Divisi" error={err.unit}><Input value={edit.unit} onChange={set('unit')} placeholder="mis. Keuangan" /></Field>
            <Field label="Jabatan"><Input value={edit.position} onChange={set('position')} placeholder="mis. Staf Keuangan" /></Field>
            <Field label="Hak akses" hint={canLogin(edit.role) ? 'Akses sistem tambahan: menentukan menu dan halaman yang dapat dibuka.' : 'Karyawan biasa: check-in dan check-out dengan kartu RFID.'}>
              <Select value={edit.role} onChange={set('role')}>
                {Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Nomor kartu RFID" error={err.rfid} hint="Satu kartu hanya untuk satu orang. Kosongkan bila belum punya kartu.">
              <Input value={edit.rfid} onChange={set('rfid')} className="font-mono" placeholder="mis. 0004521108" autoComplete="off" />
            </Field>
          </div>
        )}
      </Modal>
    </>
  )
}
