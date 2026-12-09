import { useState } from 'react'
import { Button, Modal } from './ui'
import PhotoCapture from './PhotoCapture'
import VisitorFields, { BLANK_VISITOR, validateVisitor } from './VisitorFields'

// Form Admin untuk menambah (visitor kosong) atau mengubah visitor.
// Status dan waktu absen tidak bisa diubah dari sini supaya catatan check-in tetap utuh.
export default function VisitorEditModal({ visitor, onClose, onSave, prefill, title }) {
  const adding = !visitor
  const [form, setForm] = useState(
    visitor ? { name: visitor.name, company: visitor.company, phone: visitor.phone, email: visitor.email, idNumber: visitor.idNumber } : { ...BLANK_VISITOR, ...prefill },
  )
  const [photo, setPhoto] = useState(visitor?.photo ?? null)
  const [err, setErr] = useState({})
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function save() {
    const e = validateVisitor(form)
    setErr(e)
    if (Object.keys(e).length) return
    onSave({ ...form, name: form.name.trim(), company: form.company.trim(), photo })
  }

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={title ?? (adding ? 'Tambah visitor' : 'Ubah data visitor')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button onClick={save}>{adding ? 'Tambah visitor' : 'Simpan perubahan'}</Button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1fr_260px]">
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <VisitorFields form={form} set={set} errors={err} />
          </div>
          {adding ? null : (
            <p className="mt-4 text-xs text-ink-3">{visitor.id} · perubahan dicatat di audit trail.</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2">Foto wajah</p>
          <PhotoCapture photo={photo} onChange={setPhoto} name={form.name} />
        </div>
      </div>
    </Modal>
  )
}
