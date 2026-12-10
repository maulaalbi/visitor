import { useState } from 'react'
import { Ban, ShieldAlert } from 'lucide-react'
import { Button, Modal, Switch } from './ui'
import { useStore } from '../lib/store'
import { blacklistMatch, cx } from '../lib/utils'
import PhotoCapture from './PhotoCapture'
import VisitorFields, { BLANK_VISITOR, validateVisitor } from './VisitorFields'

// Form Admin untuk menambah (visitor kosong) atau mengubah visitor.
// Status dan waktu absen tidak bisa diubah dari sini supaya catatan check-in tetap utuh.
export default function VisitorEditModal({ visitor, onClose, onSave, prefill, title, canFlag = false }) {
  const adding = !visitor
  const { state } = useStore()
  const [form, setForm] = useState(
    visitor ? { name: visitor.name, company: visitor.company, phone: visitor.phone, email: visitor.email, idNumber: visitor.idNumber } : { ...BLANK_VISITOR, ...prefill },
  )
  const [photo, setPhoto] = useState(visitor?.photo ?? null)
  const [err, setErr] = useState({})
  const showFlag = canFlag && !adding
  const [flag, setFlag] = useState(visitor?.flag ?? '')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function save() {
    const e = validateVisitor(form)
    if (adding && !Object.keys(e).length && blacklistMatch(state.visitors, form)) e.idNumber = 'Data ini ada di daftar blacklist. Registrasi tidak dapat dilanjutkan.'
    setErr(e)
    if (Object.keys(e).length) return
    onSave({ ...form, name: form.name.trim(), company: form.company.trim(), photo }, showFlag ? { flag } : null)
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
          {showFlag && (
            <div className="mt-5">
              <p className="mb-2 text-[13px] font-semibold text-ink-2">Penanda visitor</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { k: 'stranger', tone: 'warn', icon: ShieldAlert, label: 'Stranger', text: 'Tetap bisa masuk, tetapi memunculkan alert ke petugas.', box: 'border-[#e0a400] bg-[#fff6d7]' },
                  { k: 'blacklist', tone: 'bad', icon: Ban, label: 'Blacklist', text: 'Ditolak di semua gate dan tidak bisa didaftarkan ulang.', box: 'border-bad bg-[#fdecec]' },
                ].map(({ k, tone, icon: Icon, label, text, box }) => (
                  <div key={k} className={cx('rounded-xl border p-3 transition', flag === k ? box : 'border-line-2 bg-white')}>
                    <div className="flex items-center gap-2">
                      <Icon className="size-5 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 text-sm font-semibold text-ink">{label}</span>
                      <Switch checked={flag === k} onChange={(on) => setFlag(on ? k : '')} label={label} tone={tone} />
                    </div>
                    <p className="mt-1.5 text-xs text-ink-3">{text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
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
