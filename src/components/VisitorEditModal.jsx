import { useState } from 'react'
import { Button, Modal } from './ui'
import PhotoCapture from './PhotoCapture'
import VisitorFields, { BLANK_VISITOR, validateVisitor } from './VisitorFields'

// Form Admin untuk menambah (visitor kosong) atau mengubah visitor.
// Status dan waktu absen tidak bisa diubah dari sini supaya catatan check-in tetap utuh.
export default function VisitorEditModal({ visitor, onClose, onSave }) {
  const adding = !visitor
  const [form, setForm] = useState(
    visitor ? { name: visitor.name, company: visitor.company, phone: visitor.phone, email: visitor.email, idNumber: visitor.idNumber } : BLANK_VISITOR,
  )
  const [photo, setPhoto] = useState(visitor?.photo ?? null)
  const [autoApprove, setAutoApprove] = useState(true)
  const [err, setErr] = useState({})
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function save() {
    const e = validateVisitor(form)
    setErr(e)
    if (Object.keys(e).length) return
    onSave({ ...form, name: form.name.trim(), company: form.company.trim(), photo, ...(adding ? { autoApprove } : {}) })
  }

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={adding ? 'Tambah visitor' : 'Ubah data visitor'}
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
          {adding ? (
            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-soft p-3.5">
              <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.target.checked)} className="mt-0.5 size-4 accent-[#2e55a3]" />
              <span className="text-sm">
                <b className="text-ink">Langsung setujui</b>
                <span className="block text-ink-3">QR code dikirim ke email visitor. Matikan untuk memasukkannya ke antrean approval.</span>
              </span>
            </label>
          ) : (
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
