import { CalendarClock, MapPin } from 'lucide-react'
import { LogoMark } from './Logo'
import { Modal } from './ui'
import QR from './QR'
import { fmtDateTime } from '../lib/utils'

const COPY = {
  'admin-request': (v) => ({
    heading: 'Ada visitor menunggu persetujuan',
    body: `${v.name} dari ${v.company} telah didaftarkan oleh ${v.createdBy} dan menunggu persetujuan. Mohon tinjau dan setujui atau tolak permintaan ini.`,
    cta: 'Tinjau Permintaan',
    qr: false,
  }),
  'visitor-qr': (v) => ({
    heading: 'Kunjungan Anda telah disetujui',
    body: `Halo ${v.name}, kunjungan Anda ke One Code telah disetujui. Tunjukkan QR code berikut di gate lobby saat tiba.`,
    cta: null,
    qr: true,
  }),
  'visitor-rejected': (v, e) => ({
    heading: 'Kunjungan belum dapat disetujui',
    body: `Halo ${v.name}, mohon maaf permintaan kunjungan Anda belum dapat disetujui${e.reason ? `: ${e.reason}` : ''}. Silakan hubungi resepsionis One Code untuk mendaftar ulang.`,
    cta: null,
    qr: false,
  }),
  'admin-arrived': (v) => ({
    heading: `${v.name} sudah tiba di lobby`,
    body: `${v.name} (${v.company}) telah check-in via ${v.checkInMethod} pada ${fmtDateTime(v.checkInAt)}.`,
    cta: null,
    qr: false,
  }),
}

export default function EmailPreview({ mail, visitor, onClose }) {
  if (!mail || !visitor) return null
  const c = COPY[mail.kind](visitor, mail)
  return (
    <Modal open onClose={onClose} title="Pratinjau Email" wide>
      <div className="mb-4 space-y-1 rounded-lg bg-soft p-3 text-[13px]">
        <p><span className="inline-block w-14 font-semibold text-ink-2">Kepada</span> {mail.toName} &lt;{mail.to}&gt;</p>
        <p><span className="inline-block w-14 font-semibold text-ink-2">Subjek</span> {mail.subject}</p>
        <p><span className="inline-block w-14 font-semibold text-ink-2">Waktu</span> {fmtDateTime(mail.at)}</p>
      </div>
      <div className="mx-auto max-w-[520px] overflow-hidden rounded-xl border border-line">
        <div className="bg-brand-gradient flex items-center gap-3 px-6 py-4 text-white">
          <LogoMark size={30} />
          <span className="font-bold">One Code Visitor</span>
        </div>
        <div className="space-y-4 bg-white p-6">
          <h3 className="text-xl font-bold tracking-tight text-ink">{c.heading}</h3>
          <p className="text-[15px] leading-6 text-ink-2">{c.body}</p>
          <div className="space-y-2 rounded-lg bg-tint p-4 text-sm">
            <p className="flex items-center gap-2"><CalendarClock className="size-4 text-blue" aria-hidden /> Terdaftar {fmtDateTime(visitor.registeredAt)}</p>
            <p className="flex items-center gap-2"><MapPin className="size-4 text-blue" aria-hidden /> Lobby One Code · {visitor.company}</p>
          </div>
          {c.qr && (
            <div className="flex flex-col items-center gap-2 py-2">
              <QR value={visitor.qr} size={180} />
              <p className="font-mono text-sm font-semibold tracking-widest text-ink">{visitor.qr}</p>
            </div>
          )}
          {c.cta && <span className="inline-flex h-11 items-center rounded-full bg-blue px-6 text-sm font-semibold text-white">{c.cta}</span>}
        </div>
        <p className="bg-soft px-6 py-3 text-center text-xs text-ink-3">Email otomatis dari One Code Visitor. Mohon tidak membalas email ini.</p>
      </div>
      <p className="mt-3 text-center text-xs text-ink-3">Pratinjau demo: pada produksi email dikirim lewat server SMTP.</p>
    </Modal>
  )
}
