import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Mail, UserPlus } from 'lucide-react'
import { QRDownload } from '../../components/QRTools'
import QR from '../../components/QR'
import EmailPreview from '../../components/EmailPreview'
import PhotoCapture from '../../components/PhotoCapture'
import VisitorFields, { BLANK_VISITOR, validateVisitor } from '../../components/VisitorFields'
import { Button, Card, CardHeader, PageHeader, useToast } from '../../components/ui'
import { useStore } from '../../lib/store'
import { fmtDateTime, blacklistMatch } from '../../lib/utils'

export default function Register() {
  const { register, state } = useStore()
  const toast = useToast()
  const [form, setForm] = useState(BLANK_VISITOR)
  const [photo, setPhoto] = useState(null)
  const [errors, setErrors] = useState({})
  const [doneId, setDoneId] = useState(null)
  const [mail, setMail] = useState(null)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function submit(ev) {
    ev.preventDefault()
    const e = validateVisitor(form)
    setErrors(e)
    if (Object.keys(e).length) {
      toast('Lengkapi data yang ditandai merah.', 'bad')
      return
    }
    if (blacklistMatch(state.visitors, form)) {
      setErrors({ idNumber: 'Data ini ada di daftar blacklist. Registrasi tidak dapat dilanjutkan.' })
      toast('Registrasi ditolak: data ada di daftar blacklist.', 'bad')
      return
    }
    const id = `VIS-${String(state.nextVisitorNo).padStart(4, '0')}`
    register({ ...form, photo })
    setDoneId(id)
    toast('Visitor terdaftar. QR code dikirim ke email visitor.')
  }

  if (doneId) {
    const v = state.visitors.find((x) => x.id === doneId)
    const m = state.emails.find((e) => e.visitorId === doneId && e.kind === 'visitor-qr')
    return (
      <>
        <PageHeader title="Registrasi Berhasil" subtitle="Visitor langsung aktif. QR code dikirim ke email visitor dan bisa dipakai check-in di gate." />
        <Card className="pop-in mx-auto max-w-[640px] p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-full bg-[#e8f7ef] text-ok"><CheckCircle2 className="size-8" aria-hidden /></span>
            <h2 className="mt-4 text-xl font-bold text-ink">{v.name}</h2>
            <p className="text-sm text-ink-3">{v.company} · {v.id}</p>
            <p className="mt-3 text-sm text-ink-2">Didaftarkan {fmtDateTime(v.registeredAt)}</p>
            <div className="mt-6 rounded-xl border border-dashed border-line-2 p-4 opacity-90">
              <QR value={v.qr} size={170} />
              <p className="mt-2 font-mono text-sm tracking-widest text-ink">{v.qr}</p>
              <QRDownload value={v.qr} title={v.name} sub={v.company} className="mt-3" />
              <p className="mt-2 text-xs text-ink-3">Status: terdaftar, siap check-in di gate</p>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {m && <Button variant="outline" icon={Mail} onClick={() => setMail(m)}>Lihat email ke visitor</Button>}
              <Button icon={UserPlus} onClick={() => { setForm(BLANK_VISITOR); setPhoto(null); setDoneId(null); setErrors({}) }}>Daftarkan visitor lain</Button>
              <Link to="/reception"><Button variant="ghost">Kembali ke daftar</Button></Link>
            </div>
          </div>
        </Card>
        <EmailPreview mail={mail} visitor={v} onClose={() => setMail(null)} />
      </>
    )
  }

  return (
    <>
      <PageHeader title="Registrasi Visitor" subtitle="Isi data tamu, ambil foto wajah, lalu simpan. Visitor langsung aktif dan QR code dikirim ke email." />
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="Data visitor" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <VisitorFields form={form} set={set} errors={errors} />
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Foto wajah" subtitle="Dipakai untuk verifikasi di gate." />
            <div className="p-5"><PhotoCapture photo={photo} onChange={setPhoto} name={form.name} /></div>
          </Card>
          <Button type="submit" size="lg" icon={UserPlus} className="w-full">Daftarkan & kirim ke admin</Button>
        </div>
      </form>
    </>
  )
}
