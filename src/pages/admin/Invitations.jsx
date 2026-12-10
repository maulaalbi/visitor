import { useMemo, useRef, useState } from 'react'
import { BadgeCheck, Camera as CameraIcon, CircleX, Mail, MailPlus, QrCode, ScanLine, Search, Send, UserCheck, UserPlus } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, StatCard, useToast } from '../../components/ui'
import Pager, { usePaged } from '../../components/Pager'
import QR from '../../components/QR'
import { QRDownload, QRFileButton } from '../../components/QRTools'
import Camera from '../../components/Camera'
import { useQrScan } from '../../lib/qrScan'
import EmailPreview from '../../components/EmailPreview'
import VisitorEditModal from '../../components/VisitorEditModal'
import { useStore } from '../../lib/store'
import { blacklistMatch, cx, fmtDateTime } from '../../lib/utils'

const ST = {
  invited: { label: 'Diundang', tone: 'info' },
  registered: { label: 'Terdaftar', tone: 'ok' },
  cancelled: { label: 'Dibatalkan', tone: 'muted' },
}
const norm = (s) => (s ?? '').trim().toLowerCase()
const findByCode = (list, code) => {
  const c = (code ?? '').trim().toUpperCase().replace(/^INV-?/, '')
  return c ? list.find((i) => i.token.toUpperCase() === c) ?? null : null
}

// Admin menginput nama dan email tamu, QR dikirim ke email tamu. Di lobby, petugas mencocokkan QR dan email tamu
// dengan data undangan, baru kemudian meregistrasikan tamu sebagai visitor.
export default function Invitations() {
  const { state, session, invite, resendInvite, cancelInvite, register } = useStore()
  const toast = useToast()
  const isAdmin = session.role === 'admin'
  const [q, setQ] = useState('')
  const [flt, setFlt] = useState('all')
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState('')
  const [verify, setVerify] = useState(null) // id undangan
  const [mail, setMail] = useState(null)
  const [cam, setCam] = useState(false)
  const camRef = useRef(null)
  const [qrOf, setQrOf] = useState(null)

  const list = state.invitations
  const t = q.trim().toLowerCase()
  const rows = useMemo(
    () => list.filter((i) => (flt === 'all' || i.status === flt) && (!t || [i.name, i.email, i.id, i.note].some((x) => x?.toLowerCase().includes(t)))),
    [list, flt, t],
  )
  const paged = usePaged(rows, 8, `${q}|${flt}`)
  const count = (s) => list.filter((i) => i.status === s).length

  const doScan = (raw) => {
    const i = findByCode(list, raw)
    if (!i) return toast('QR undangan tidak dikenali.', 'bad')
    if (i.status === 'registered') return toast(`${i.name} sudah diregistrasikan sebagai visitor.`, 'bad')
    if (i.status === 'cancelled') return toast('Undangan ini sudah dibatalkan.', 'bad')
    setVerify(i.id)
    setCode('')
    setCam(false)
  }
  const scan = (e) => {
    e.preventDefault()
    doScan(code)
  }
  useQrScan(camRef, cam && !verify, doScan)

  const inv = state.invitations.find((i) => i.id === verify)
  const mailInv = mail && state.invitations.find((i) => i.id === mail.invitationId)

  return (
    <>
      <PageHeader
        title="Tamu Undangan"
        subtitle="Input nama dan email tamu, QR dikirim ke email tamu. Saat tiba, cocokkan QR dan email tamu, lalu registrasikan sebagai visitor."
        actions={isAdmin && <Button size="lg" icon={MailPlus} onClick={() => setAdding(true)}>Undang Tamu</Button>}
      />
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Menunggu kedatangan" value={count('invited')} icon={Mail} accent="blue" />
        <StatCard label="Sudah diregistrasikan" value={count('registered')} icon={UserCheck} accent="ok" />
        <StatCard label="Dibatalkan" value={count('cancelled')} icon={CircleX} accent="violet" />
      </div>

      <Card className="mt-6 p-4">
        <form onSubmit={scan} className="flex flex-wrap items-end gap-3">
          <Field label="Verifikasi tamu: scan atau ketik QR undangan" className="min-w-[260px] flex-1 sm:max-w-[460px]">
            <div className="relative">
              <ScanLine className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="INV-XXXXXXXX" className="pl-11 font-mono tracking-wider uppercase" autoComplete="off" />
            </div>
          </Field>
          <Button type="submit" icon={BadgeCheck} disabled={!code.trim()}>Verifikasi</Button>
          <Button type="button" variant="outline" icon={CameraIcon} onClick={() => setCam(true)}>Scan kamera</Button>
          <QRFileButton onCode={doScan} />
        </form>
      </Card>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-0 flex-1 sm:max-w-[380px]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau email tamu…" aria-label="Cari tamu undangan" className="pl-11" />
          </div>
          <div className="flex gap-1.5">
            {[['all', 'Semua'], ['invited', 'Diundang'], ['registered', 'Terdaftar'], ['cancelled', 'Dibatalkan']].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={flt === k} onClick={() => setFlt(k)} className={cx('cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-semibold transition', flt === k ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-ink-2 hover:border-blue hover:text-blue')}>{l}</button>
            ))}
          </div>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={MailPlus} title={list.length ? 'Tidak ditemukan' : 'Belum ada tamu undangan'} text={list.length ? 'Ubah kata kunci atau filter.' : isAdmin ? 'Klik Undang Tamu untuk mengirim QR undangan ke email tamu.' : 'Admin menambahkan tamu undangan terlebih dahulu.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-soft text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                  <th className="px-5 py-3">Tamu</th>
                  <th className="px-3 py-3">Diundang</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9f1ec]">
                {paged.slice.map((i) => (
                  <tr key={i.id} className="hover:bg-[#f4f9f6]">
                    <td className="px-5 py-3"><span className="block font-semibold text-ink">{i.name}</span><span className="block text-xs text-ink-3">{i.email} · {i.id}</span></td>
                    <td className="px-3 py-3 text-ink-2"><span className="block">{fmtDateTime(i.createdAt)}</span><span className="block text-xs text-ink-3">oleh {i.createdBy}</span></td>
                    <td className="px-3 py-3">
                      <Badge tone={ST[i.status].tone}>{ST[i.status].label}</Badge>
                      {i.status === 'registered' && <span className="mt-0.5 block text-xs text-ink-3">{i.visitorId} · {fmtDateTime(i.registeredAt)}</span>}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {i.status === 'invited' && (
                          <>
                            <Button size="sm" icon={BadgeCheck} onClick={() => setVerify(i.id)}>Verifikasi</Button>
                            <Button size="sm" variant="outline" icon={QrCode} onClick={() => setQrOf(i.id)} aria-label={`QR ${i.name}`}>QR</Button>
                            {isAdmin && (
                              <>
                                <Button size="sm" variant="outline" icon={Send} onClick={() => { resendInvite(i.id); toast(`Undangan dikirim ulang ke ${i.email}.`) }}>Kirim ulang</Button>
                                <Button size="sm" variant="danger" icon={CircleX} onClick={() => { if (confirm(`Batalkan undangan untuk ${i.name}?`)) { cancelInvite(i.id); toast('Undangan dibatalkan.', 'info') } }}>Batalkan</Button>
                              </>
                            )}
                          </>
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

      <Modal open={cam && !verify} onClose={() => setCam(false)} title="Scan QR Undangan">
        {cam && !verify && (
          <>
            <Camera ref={camRef} facing="environment" className="aspect-[4/3] w-full">
              <div className="pointer-events-none absolute inset-0"><div className="absolute inset-[16%] rounded-2xl border-[3px] border-white/85" /><div className="scan-line" /></div>
            </Camera>
            <p className="mt-3 text-center text-sm text-ink-3">Arahkan QR undangan tamu ke kamera. Terbaca otomatis.</p>
          </>
        )}
      </Modal>

      {adding && (
        <InviteForm
          onClose={() => setAdding(false)}
          onSave={(d) => {
            if (blacklistMatch(state.visitors, { email: d.email })) return toast('Email ini ada di daftar blacklist. Undangan tidak dibuat.', 'bad')
            invite(d)
            toast(`Undangan dibuat. QR dikirim ke ${d.email}.`)
            setAdding(false)
          }}
        />
      )}

      {inv && (
        <VerifyModal
          inv={inv}
          onClose={() => setVerify(null)}
          onRegister={(data) => {
            register({ ...data, invitationId: inv.id })
            toast(`${data.name} diregistrasikan sebagai visitor. QR check-in dikirim ke email.`)
            setVerify(null)
          }}
        />
      )}

      <Modal open={!!qrOf} onClose={() => setQrOf(null)} title="QR Code Undangan">
        {qrOf && (() => {
          const i = list.find((x) => x.id === qrOf)
          return i ? (
            <div className="text-center">
              <QR value={i.qr} size={200} />
              <p className="mt-3 font-mono text-sm font-semibold tracking-widest text-ink">{i.qr}</p>
              <p className="mt-2 font-semibold text-ink">{i.name}</p>
              <p className="text-sm text-ink-3">{i.email}</p>
              <QRDownload value={i.qr} title={i.name} sub={i.email} className="mt-3" />
              <button onClick={() => { const m = state.emails.find((e) => e.invitationId === i.id); setQrOf(null); m && setMail(m) }} className="mt-3 cursor-pointer text-sm font-semibold text-blue hover:underline">Lihat email yang dikirim</button>
            </div>
          ) : null
        })()}
      </Modal>
      <EmailPreview mail={mail} invitation={mailInv} onClose={() => setMail(null)} />
    </>
  )
}

function InviteForm({ onClose, onSave }) {
  const [f, setF] = useState({ name: '', email: '', note: '' })
  const [err, setErr] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  function submit() {
    const e = {}
    if (!f.name.trim()) e.name = 'Isi nama tamu.'
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Email tidak valid.'
    setErr(e)
    if (Object.keys(e).length) return
    onSave({ name: f.name.trim(), email: f.email.trim(), note: f.note.trim() })
  }
  return (
    <Modal open onClose={onClose} title="Undang Tamu" footer={<><Button variant="outline" onClick={onClose}>Batal</Button><Button icon={Send} onClick={submit}>Kirim undangan</Button></>}>
      <div className="grid gap-4">
        <Field label="Nama tamu" error={err.name}><Input value={f.name} onChange={set('name')} placeholder="mis. Budi Santoso" autoFocus /></Field>
        <Field label="Email tamu" error={err.email} hint="QR undangan dikirim ke email ini."><Input type="email" value={f.email} onChange={set('email')} placeholder="nama@perusahaan.com" /></Field>
        <Field label="Keperluan (opsional)"><Input value={f.note} onChange={set('note')} placeholder="mis. Meeting dengan Divisi Engineering" /></Field>
      </div>
    </Modal>
  )
}

// Petugas mencocokkan data di layar dengan tamu: QR sudah terbaca, lalu email tamu harus sama dengan email yang diinput admin.
function VerifyModal({ inv, onClose, onRegister }) {
  const [mail, setMail] = useState('')
  const [reg, setReg] = useState(false)
  const typed = mail.trim()
  const ok = !!typed && norm(typed) === norm(inv.email)
  const bad = !!typed && !ok && typed.length >= inv.email.length

  if (reg) {
    return <VisitorEditModal prefill={{ name: inv.name, email: inv.email }} title="Registrasi Visitor dari Tamu Undangan" onClose={() => setReg(false)} onSave={onRegister} />
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Verifikasi Tamu Undangan"
      footer={<><Button variant="outline" onClick={onClose}>Tutup</Button><Button icon={UserPlus} disabled={!ok} onClick={() => setReg(true)}>Registrasikan visitor</Button></>}
    >
      <div className="flex items-center gap-3 rounded-lg bg-[#e8f7ef] p-3 text-sm font-semibold text-ok">
        <BadgeCheck className="size-5 shrink-0" aria-hidden /> QR cocok dengan undangan {inv.id}
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {[['Nama pada undangan', inv.name], ['Email pada undangan', inv.email], ['Diundang', fmtDateTime(inv.createdAt)], ['Keperluan', inv.note || '-']].map(([k, v]) => (
          <div key={k}><dt className="text-xs font-semibold text-ink-3">{k}</dt><dd className="mt-0.5 break-words text-ink">{v}</dd></div>
        ))}
      </dl>
      <div className="mt-5">
        <Field label="Email tamu (sebutkan oleh tamu / tunjukkan emailnya)" error={bad ? 'Email tidak sama dengan data undangan.' : undefined} hint={ok ? undefined : 'Ketik email yang disebutkan tamu untuk mencocokkan dengan undangan.'}>
          <Input type="email" value={mail} onChange={(e) => setMail(e.target.value)} placeholder="email tamu" autoFocus />
        </Field>
        {ok && <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-ok"><BadgeCheck className="size-4" aria-hidden /> Email cocok. Tamu bisa diregistrasikan.</p>}
      </div>
    </Modal>
  )
}
