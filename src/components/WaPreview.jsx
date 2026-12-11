import { ArrowLeft, MoreVertical, Phone, Video } from 'lucide-react'
import { Modal } from './ui'
import { roomNames } from '../lib/rooms'
import { fmtDay, fmtTime } from '../lib/utils'

const CHECK = 'Silakan cek kotak masuk email Anda (periksa juga folder Spam/Promosi bila belum ada).'
const bookingLines = (b) => ['', `📅 ${fmtDay(b.startAt)}, ${fmtTime(b.startAt)}–${fmtTime(b.endAt)} WIB`, `📍 ${roomNames(b.roomIds)}`, `👤 Pengundang: ${b.bookerName}${b.unit && b.unit !== '-' ? ` (${b.unit})` : ''}`]

// Isi pesan WhatsApp; *tebal* mengikuti format WhatsApp. QR hanya dikirim lewat email, WA mengingatkan penerima untuk cek email.
// kind: guest-invite (tamu undangan), meeting-invite (visitor peserta booking), meeting-staff (karyawan peserta booking)
export function waText(kind, who, booking) {
  const lines = [`Halo *${who.name}*,`, '']
  if (kind === 'meeting-invite') {
    lines.push(`Anda terdaftar sebagai peserta kegiatan *${booking.title}* di JIEP Ecogreen Industrial Estate.`, ...bookingLines(booking))
    lines.push('', `📧 Detail kegiatan dan QR code visitor Anda sudah kami kirim ke email *${who.email}*. ${CHECK}`, '', 'Saat tiba, scan QR code tersebut di *gate lobby* untuk check-in, lalu di *gate ruang meeting* mulai jam kegiatan.')
  } else if (kind === 'meeting-staff') {
    lines.push(`Anda dijadwalkan mengikuti kegiatan *${booking.title}*.`, ...bookingLines(booking))
    lines.push('', `📧 Detail kegiatan juga sudah kami kirim ke email *${who.email}*. ${CHECK}`, '', 'Pastikan sudah check-in di *gate lobby*, lalu tap kartu karyawan (atau QR karyawan) di *gate ruang meeting* mulai jam kegiatan.')
  } else {
    if (booking) lines.push(`Anda diundang mengikuti kegiatan *${booking.title}* di JIEP Ecogreen Industrial Estate.`, ...bookingLines(booking))
    else {
      lines.push('Anda diundang berkunjung ke JIEP Ecogreen Industrial Estate.')
      if (who.note) lines.push('', `📝 Keperluan: ${who.note}`)
    }
    lines.push('', `📧 QR code undangan sudah kami kirim ke email *${who.email}*. ${CHECK}`, '', 'Saat tiba, tunjukkan QR code dari email tersebut ke *resepsionis* untuk melengkapi data diri. Setelah itu QR yang sama dipakai untuk check-in dan check-out di gate.')
  }
  lines.push('', 'Terima kasih.')
  return lines
}

// *teks* -> tebal
const rich = (line) => line.split(/(\*[^*]+\*)/).map((t, i) => (t.startsWith('*') && t.endsWith('*') && t.length > 2 ? <b key={i}>{t.slice(1, -1)}</b> : t))

// Pratinjau pesan WhatsApp seperti tampilan ruang chat di ponsel penerima.
// invitation untuk tamu undangan; person (visitor atau karyawan) untuk peserta booking.
export default function WaPreview({ msg, invitation, person, booking, onClose }) {
  const who = invitation ?? person
  if (!msg || !who || (msg.kind !== 'guest-invite' && !booking)) return null
  const time = fmtTime(msg.at)
  return (
    <Modal open onClose={onClose} title="Pratinjau WhatsApp">
      <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-[28px] border-[6px] border-[#1f2c34] bg-[#1f2c34] shadow-pop">
        <div className="flex items-center gap-2.5 bg-[#008069] px-3 py-2.5 text-white">
          <ArrowLeft className="size-5 shrink-0" aria-hidden />
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-extrabold text-[#008069]">JV</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[15px] font-semibold">JIEP Visitor</span>
            <span className="block text-[11px] text-white/80">Akun bisnis</span>
          </span>
          <Video className="size-5 shrink-0" aria-hidden />
          <Phone className="size-[18px] shrink-0" aria-hidden />
          <MoreVertical className="size-5 shrink-0" aria-hidden />
        </div>
        <div className="space-y-2 bg-[#efeae2] px-3 py-3" style={{ backgroundImage: 'radial-gradient(#d9d2c5 1px, transparent 1px)', backgroundSize: '14px 14px' }}>
          <p className="mx-auto w-fit rounded-md bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#54656f] shadow-sm">{fmtDay(msg.at)}</p>
          <p className="mx-auto w-fit max-w-[90%] rounded-md bg-[#fff5c4] px-2.5 py-1 text-center text-[11px] text-[#54656f] shadow-sm">Pesan ini dari akun bisnis resmi JIEP Visitor.</p>
          <div className="relative max-w-[88%] rounded-lg rounded-tl-none bg-white p-1.5 shadow-sm">
            <div className="px-1.5 pt-1 pb-0.5 text-[13.5px] leading-[19px] text-[#111b21]">
              {waText(msg.kind, who, booking).map((l, i) => (l ? <p key={i} className="break-words">{rich(l)}</p> : <div key={i} className="h-[19px]" />))}
            </div>
            <p className="flex items-center justify-end gap-1 px-1.5 text-[11px] text-[#667781]">{time}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-[#f0f2f5] px-2.5 py-2">
          <span className="h-9 flex-1 rounded-full bg-white px-4 text-sm leading-9 text-[#8696a0]">Ketik pesan</span>
          <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#008069] text-white">
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z" /></svg>
          </span>
        </div>
      </div>
    </Modal>
  )
}
