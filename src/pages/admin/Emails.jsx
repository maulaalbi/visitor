import { useState } from 'react'
import { Bell, Mail } from 'lucide-react'
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '../../components/ui'
import EmailPreview from '../../components/EmailPreview'
import { useStore } from '../../lib/store'
import { fmtDateTime, timeAgo } from '../../lib/utils'

const KIND = {
  'guest-invite': { label: 'Undangan → tamu', tone: 'info' },
  'admin-request': { label: 'Permintaan approval → admin', tone: 'warn' },
  'visitor-qr': { label: 'QR code → visitor', tone: 'ok' },
  'visitor-rejected': { label: 'Penolakan → visitor', tone: 'bad' },
  'admin-arrived': { label: 'Visitor tiba → admin', tone: 'info' },
  'room-booked': { label: 'Booking ruang → pemesan', tone: 'ok' },
}

export default function Emails() {
  const { state } = useStore()
  const [sel, setSel] = useState(null)
  const visitor = sel && state.visitors.find((v) => v.id === sel.visitorId)
  const booking = sel && state.bookings.find((b) => b.id === sel.bookingId)
  const invitation = sel && state.invitations.find((i) => i.id === sel.invitationId)

  return (
    <>
      <PageHeader title="Email & Notifikasi" subtitle="Semua email otomatis dan notifikasi yang dihasilkan sistem selama demo." />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Kotak keluar email" subtitle="Klik untuk melihat pratinjau." />
          {state.emails.length === 0 ? (
            <EmptyState icon={Mail} title="Belum ada email terkirim" text="Email dibuat otomatis saat visitor didaftarkan atau check-in. Coba alurnya sebagai Resepsionis dan Gate." />
          ) : (
            <ul className="divide-y divide-[#e9f1ec]">
              {state.emails.map((m) => (
                <li key={m.id}>
                  <button onClick={() => setSel(m)} className="flex w-full cursor-pointer items-start gap-3 px-5 py-3.5 text-left transition hover:bg-[#f4f9f6]">
                    <Mail className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{m.subject}</span>
                      <span className="block truncate text-xs text-ink-3">Kepada {m.toName} · {fmtDateTime(m.at)}</span>
                    </span>
                    <Badge tone={KIND[m.kind].tone}>{KIND[m.kind].label}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Notifikasi" subtitle="Tampil juga di ikon lonceng." />
          {state.notifications.length === 0 ? (
            <EmptyState icon={Bell} title="Belum ada notifikasi" />
          ) : (
            <ul className="divide-y divide-[#e9f1ec]">
              {state.notifications.slice(0, 15).map((n) => (
                <li key={n.id} className="px-5 py-3.5">
                  <p className="text-sm text-ink">{n.text}</p>
                  <p className="mt-0.5 text-xs text-ink-3">{timeAgo(n.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <EmailPreview mail={sel} visitor={visitor} booking={booking} invitation={invitation} onClose={() => setSel(null)} />
    </>
  )
}
