import { CalendarClock, MapPin } from 'lucide-react'
import { LogoMark } from './Logo'
import { Modal } from './ui'
import QR from './QR'
import { roomNames } from '../lib/rooms'
import { fmtDateTime, fmtTime } from '../lib/utils'

const COPY = {
  'guest-invite': (i) => ({
    heading: 'Undangan kunjungan ke JIEP Ecogreen',
    body: `Halo ${i.name}, Anda diundang berkunjung ke JIEP Ecogreen Industrial Estate. Simpan QR code ini. Saat tiba, tunjukkan ke resepsionis untuk melengkapi data diri Anda. Setelah itu, QR code yang sama dipakai untuk check-in dan check-out di gate.`,
    cta: null,
    qr: true,
  }),
  'admin-request': (v) => ({
    heading: 'Ada visitor menunggu persetujuan',
    body: `${v.name} dari ${v.company} telah didaftarkan oleh ${v.createdBy} dan menunggu persetujuan. Mohon tinjau dan setujui atau tolak permintaan ini.`,
    cta: 'Tinjau Permintaan',
    qr: false,
  }),
  'visitor-qr': (v) => ({
    heading: 'Pendaftaran kunjungan Anda berhasil',
    body: `Halo ${v.name}, Anda telah didaftarkan untuk berkunjung ke JIEP Ecogreen. Tunjukkan QR code berikut di gate lobby saat tiba.`,
    cta: null,
    qr: true,
  }),
  'visitor-rejected': (v, e) => ({
    heading: 'Kunjungan belum dapat disetujui',
    body: `Halo ${v.name}, mohon maaf permintaan kunjungan Anda belum dapat disetujui${e.reason ? `: ${e.reason}` : ''}. Silakan hubungi resepsionis JIEP untuk mendaftar ulang.`,
    cta: null,
    qr: false,
  }),
  'admin-arrived': (v) => ({
    heading: `${v.name} sudah tiba di lobby`,
    body: `${v.name} (${v.company}) telah check-in via ${v.checkInMethod} pada ${fmtDateTime(v.checkInAt)}. QR code visitor yang dipakai untuk check-in dan check-out:`,
    cta: null,
    qr: true,
  }),
}

const ROOM_COPY = (b) => ({
  heading: 'Booking ruang meeting dikonfirmasi',
  body: `Halo ${b.bookerName}, booking "${b.title}" telah dikonfirmasi. Tunjukkan QR code ini di gate ruang meeting. Check-in baru dibuka mulai pukul ${fmtTime(b.startAt)}, tidak bisa lebih awal.`,
  cta: null,
  qr: true,
})

// Undangan untuk peserta booking yang sudah terdaftar: visitor mendapat QR visitor-nya, karyawan cukup info kegiatan.
const MEET_COPY = (kind, p, b) =>
  kind === 'meeting-invite'
    ? {
        heading: `Undangan kegiatan ${b.title}`,
        body: `Halo ${p.name}, Anda terdaftar sebagai peserta kegiatan "${b.title}" yang diadakan ${b.bookerName}. Saat tiba, scan QR code berikut di gate lobby untuk check-in, lalu di gate ruang meeting mulai pukul ${fmtTime(b.startAt)}.`,
        cta: null,
        qr: true,
      }
    : {
        heading: `Jadwal kegiatan ${b.title}`,
        body: `Halo ${p.name}, Anda dijadwalkan mengikuti kegiatan "${b.title}" yang diadakan ${b.bookerName}. Check-in di gate lobby, lalu tap kartu karyawan atau scan QR karyawan di gate ruang meeting mulai pukul ${fmtTime(b.startAt)}.`,
        cta: null,
        qr: false,
      }

export default function EmailPreview({ mail, visitor, user, booking, invitation, onClose }) {
  if (!mail || !(visitor || booking || invitation)) return null
  const isRoom = mail.kind === 'room-booked'
  const isInv = mail.kind === 'guest-invite'
  const isMeet = mail.kind === 'meeting-invite' || mail.kind === 'meeting-staff'
  if (isRoom && !booking) return null
  if (isInv && !invitation) return null
  if (isMeet && (!booking || !(mail.kind === 'meeting-invite' ? visitor : user))) return null
  const c = isRoom ? ROOM_COPY(booking) : isMeet ? MEET_COPY(mail.kind, visitor ?? user, booking) : COPY[mail.kind](isInv ? invitation : visitor, mail)
  const qr = isRoom ? booking.qr : isInv ? invitation.qr : visitor?.qr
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
          <span className="font-bold">JIEP Visitor</span>
        </div>
        <div className="space-y-4 bg-white p-6">
          <h3 className="text-xl font-bold tracking-tight text-ink">{c.heading}</h3>
          <p className="text-[15px] leading-6 text-ink-2">{c.body}</p>
          <div className="space-y-2 rounded-lg bg-tint p-4 text-sm">
            {isRoom || isMeet ? (
              <>
                <p className="flex items-center gap-2"><CalendarClock className="size-4 text-blue" aria-hidden /> {fmtDateTime(booking.startAt)} – {fmtTime(booking.endAt)}</p>
                <p className="flex items-center gap-2"><MapPin className="size-4 text-blue" aria-hidden /> {roomNames(booking.roomIds)}</p>
              </>
            ) : isInv && booking ? (
              <>
                <p className="flex items-center gap-2"><CalendarClock className="size-4 text-blue" aria-hidden /> {booking.title} · {fmtDateTime(booking.startAt)} – {fmtTime(booking.endAt)}</p>
                <p className="flex items-center gap-2"><MapPin className="size-4 text-blue" aria-hidden /> {roomNames(booking.roomIds)} · lapor ke resepsionis lobby</p>
              </>
            ) : isInv ? (
              <>
                <p className="flex items-center gap-2"><CalendarClock className="size-4 text-blue" aria-hidden /> Diundang {fmtDateTime(invitation.createdAt)}</p>
                <p className="flex items-center gap-2"><MapPin className="size-4 text-blue" aria-hidden /> Lobby JIEP Ecogreen · {invitation.email}</p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2"><CalendarClock className="size-4 text-blue" aria-hidden /> Terdaftar {fmtDateTime(visitor.registeredAt)}</p>
                <p className="flex items-center gap-2"><MapPin className="size-4 text-blue" aria-hidden /> Lobby JIEP Ecogreen · {visitor.company}</p>
              </>
            )}
          </div>
          {c.qr && (
            <div className="flex flex-col items-center gap-2 py-2">
              <QR value={qr} size={180} />
              <p className="font-mono text-sm font-semibold tracking-widest text-ink">{qr}</p>
            </div>
          )}
          {c.cta && <span className="inline-flex h-11 items-center rounded-full bg-blue px-6 text-sm font-semibold text-white">{c.cta}</span>}
        </div>
        <p className="bg-soft px-6 py-3 text-center text-xs text-ink-3">Email otomatis dari JIEP Visitor. Mohon tidak membalas email ini.</p>
      </div>
      <p className="mt-3 text-center text-xs text-ink-3">Pratinjau demo: pada produksi email dikirim lewat server SMTP.</p>
    </Modal>
  )
}
