import { useState } from 'react'
import { Pencil, Power, UserPlus } from 'lucide-react'
import { Avatar, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, useToast } from '../../components/ui'
import { useStore } from '../../lib/store'
import { ROLE_LABEL } from '../../lib/seed'

const blank = { name: '', email: '', role: 'receptionist', status: 'active' }

export default function UsersPage() {
  const { state, saveUser, toggleUser, session } = useStore()
  const toast = useToast()
  const [edit, setEdit] = useState(null)
  const [err, setErr] = useState({})

  function save() {
    const e = {}
    if (!edit.name.trim()) e.name = 'Nama wajib diisi'
    if (!/^\S+@\S+\.\S+$/.test(edit.email)) e.email = 'Email tidak valid'
    setErr(e)
    if (Object.keys(e).length) return
    saveUser(edit)
    toast(edit.id ? 'Data user diperbarui.' : 'User baru ditambahkan.')
    setEdit(null)
  }

  return (
    <>
      <PageHeader
        title="Manajemen User"
        subtitle="Kelola akun dan hak akses: Admin, Resepsionis, dan perangkat Gate."
        actions={<Button icon={UserPlus} onClick={() => { setErr({}); setEdit({ ...blank }) }}>Tambah user</Button>}
      />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                <th className="px-5 py-3">User</th>
                <th className="px-3 py-3">Peran</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2fb]">
              {state.users.map((u) => (
                <tr key={u.id} className="hover:bg-[#f7f9fd]">
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-3">
                      <Avatar name={u.name} size={38} />
                      <span><span className="block font-semibold text-ink">{u.name}{u.id === session.id && <span className="ml-2 text-xs font-medium text-blue">(Anda)</span>}</span><span className="block text-xs text-ink-3">{u.email}</span></span>
                    </span>
                  </td>
                  <td className="px-3 py-3"><Badge tone={u.role === 'admin' ? 'info' : 'muted'}>{ROLE_LABEL[u.role]}</Badge></td>
                  <td className="px-3 py-3"><Badge tone={u.status === 'active' ? 'ok' : 'bad'}>{u.status === 'active' ? 'Aktif' : 'Nonaktif'}</Badge></td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" icon={Pencil} onClick={() => { setErr({}); setEdit({ ...u }) }}>Ubah</Button>
                      <Button size="sm" variant={u.status === 'active' ? 'danger' : 'outline'} icon={Power} disabled={u.id === session.id} onClick={() => { toggleUser(u.id); toast(u.status === 'active' ? `${u.name} dinonaktifkan.` : `${u.name} diaktifkan.`, 'info') }}>
                        {u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Ubah user' : 'Tambah user'}
        footer={<><Button variant="outline" onClick={() => setEdit(null)}>Batal</Button><Button onClick={save}>Simpan</Button></>}
      >
        {edit && (
          <div className="space-y-4">
            <Field label="Nama" error={err.name}><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Email" error={err.email}><Input type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label="Peran" hint="Menentukan menu dan halaman yang dapat diakses.">
              <Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                {Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </Select>
            </Field>
          </div>
        )}
      </Modal>
    </>
  )
}
