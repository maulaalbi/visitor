import { useState } from 'react'
import { Building2, CheckCircle2, Clock, Fingerprint, Mail, Phone, XCircle } from 'lucide-react'
import { Avatar, FlagBadge, Modal, StatusBadge } from './ui'
import QR from './QR'
import { QRDownload } from './QRTools'
import EmailPreview from './EmailPreview'
import { useStore } from '../lib/store'
import { roomById, visitorRoomLog } from '../lib/rooms'
import { dayKey, fmtDateTime, fmtDuration, fmtTime, minutesBetween } from '../lib/utils'

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs text-ink-3">{label}</p>
        <p className="text-sm font-medium break-words text-ink">{children}</p>
      </div>
    </div>
  )
}

function Step({ done, bad, title, at, extra }) {
  const Icon = bad ? XCircle : done ? CheckCircle2 : Clock
  return (
    <li className="flex gap-3">
      <Icon className={`mt-0.5 size-5 shrink-0 ${bad ? 'text-bad' : done ? 'text-ok' : 'text-ink-4'}`} aria-hidden />
      <div>
        <p className={`text-sm font-semibold ${done || bad ? 'text-ink' : 'text-ink-3'}`}>{title}</p>
        <p className="text-xs text-ink-3">{done || bad ? `${fmtDateTime(at)}${extra ? ` · ${extra}` : ''}` : 'Belum'}</p>
      </div>
    </li>
  )
}

// roomDate (opsional): tampilkan hanya catatan ruang meeting pada tanggal itu
export default function VisitorDetail({ visitorId, roomDate, onClose, children }) {
  const { state } = useStore()
  const [mail, setMail] = useState(null)
  const v = state.visitors.find((x) => x.id === visitorId)
  if (!v) return null
  const mails = state.emails.filter((e) => e.visitorId === v.id)
  const roomLog = visitorRoomLog(state.bookings, v.id).filter((e) => !roomDate || dayKey(e.inAt) === roomDate)
  const showQR = v.status === 'approved' || v.status === 'checked_in'

  return (
    <>
      <Modal open onClose={onClose} title="Detail Visitor" wide footer={children}>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={v.name} photo={v.photo} size={72} />
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-bold tracking-tight text-ink">{v.name}</h3>
            <p className="text-sm text-ink-3">{v.company} · {v.id}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2"><StatusBadge status={v.status} visitorId={v.id} /><FlagBadge flag={v.flag} /></div>
          </div>
          {showQR && (
            <div className="text-center">
              <QR value={v.qr} size={104} />
              <p className="mt-1 font-mono text-[11px] tracking-wider text-ink-3">{v.qr}</p>
              <QRDownload value={v.qr} title={v.name} sub={v.company} className="mt-2" />
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-x-8 sm:grid-cols-2">
          <Row icon={Building2} label="Perusahaan / instansi">{v.company}</Row>
          <Row icon={Clock} label="Waktu registrasi">{fmtDateTime(v.registeredAt)}</Row>
          <Row icon={Phone} label="Telepon">{v.phone}</Row>
          <Row icon={Mail} label="Email">{v.email}</Row>
          <Row icon={Fingerprint} label="No. identitas (KTP)">{v.idNumber}</Row>
        </div>

        {v.flag && (
          <p role="alert" className={`mt-5 rounded-lg p-3 text-sm ${v.flag === 'blacklist' ? 'bg-[#fdecec] text-bad' : 'bg-[#fff6d7] text-[#8a5a00]'}`}>
            <b>{v.flag === 'blacklist' ? 'Blacklist' : 'Stranger'}</b>{v.flagBy ? ` · oleh ${v.flagBy}` : ''}
          </p>
        )}

        <h4 className="mt-6 mb-3 text-sm font-semibold text-ink">Linimasa</h4>
        <ol className="space-y-4 border-l-0">
          <Step done title={`Registrasi oleh ${v.createdBy}`} at={v.registeredAt} />
          <Step done={!!v.checkInAt} title={`Check-in gate lobby${v.checkInMethod ? ` via ${v.checkInMethod}` : ''}`} at={v.checkInAt} />
          {roomLog.flatMap((e, i) => [
            <Step key={`in${i}`} done title={`Check-in ruang ${roomById(e.roomId)?.name ?? ''} via ${e.method}`} at={e.inAt} extra={e.title} />,
            e.outAt ? <Step key={`out${i}`} done title={`Check-out ruang ${roomById(e.roomId)?.name ?? ''}`} at={e.outAt} extra={`durasi ${fmtDuration(minutesBetween(e.inAt, e.outAt))}${e.reason ? ` · ${e.reason}` : ''}`} /> : null,
          ])}
          <Step done={!!v.checkOutAt} title="Check-out gate lobby" at={v.checkOutAt} extra={v.checkOutAt ? `durasi ${fmtDuration(minutesBetween(v.checkInAt, v.checkOutAt))}${v.checkOutReason ? ` · manual: ${v.checkOutReason}` : ''}` : undefined} />
        </ol>

        {mails.length > 0 && (
          <>
            <h4 className="mt-6 mb-2 text-sm font-semibold text-ink">Email terkait</h4>
            <div className="space-y-2">
              {mails.map((m) => (
                <button key={m.id} onClick={() => setMail(m)} className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-left text-sm transition hover:border-blue hover:bg-[#f1f8f3]">
                  <Mail className="size-4 shrink-0 text-blue" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-ink">{m.subject}</span>
                  <span className="text-xs text-ink-3">Lihat</span>
                </button>
              ))}
            </div>
          </>
        )}
      </Modal>
      <EmailPreview mail={mail} visitor={v} onClose={() => setMail(null)} />
    </>
  )
}
