import { useState } from 'react'
import { Bell, Mail, MessageCircle } from 'lucide-react'
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '../../components/ui'
import EmailPreview from '../../components/EmailPreview'
import WaPreview from '../../components/WaPreview'
import { useStore } from '../../lib/store'
import { cx, fmtDateTime, fmtWa, timeAgo } from '../../lib/utils'

const KIND = {
  'guest-invite': { label: 'Undangan → tamu', tone: 'info' },
  'admin-request': { label: 'Permintaan approval → admin', tone: 'warn' },
  'visitor-qr': { label: 'QR code → visitor', tone: 'ok' },
  'visitor-rejected': { label: 'Penolakan → visitor', tone: 'bad' },
  'admin-arrived': { label: 'Visitor tiba → admin', tone: 'info' },
  'room-booked': { label: 'Booking ruang → pemesan', tone: 'ok' },
  'meeting-invite': { label: 'Undangan meeting → visitor', tone: 'info' },
  'meeting-staff': { label: 'Jadwal meeting → karyawan', tone: 'info' },
}

const WA_KIND = {
  'guest-invite': { label: 'Undangan → tamu', tone: 'info' },
  'meeting-invite': { label: 'Undangan meeting → visitor', tone: 'info' },
  'meeting-staff': { label: 'Jadwal meeting → karyawan', tone: 'info' },
}

export default function Emails() {
  const { state } = useStore()
  const [sel, setSel] = useState(null)
  const [tab, setTab] = useState('email')
  const [chat, setChat] = useState(null)
  const wa = state.wa ?? []
  const visitor = sel && state.visitors.find((v) => v.id === sel.visitorId)
  const booking = sel && state.bookings.find((b) => b.id === sel.bookingId)
  const invitation = sel && state.invitations.find((i) => i.id === sel.invitationId)
  const allVisitors = state.allVisitors ?? state.visitors
  const allUsers = state.allUsers ?? state.users
  const user = sel?.userId && allUsers.find((u) => u.id === sel.userId)
  const chatPerson = chat && (chat.visitorId ? allVisitors.find((v) => v.id === chat.visitorId) : chat.userId ? allUsers.find((u) => u.id === chat.userId) : null)

  return (
    <>
      <PageHeader title="Email & Notifikasi" subtitle="Semua email, pesan WhatsApp, dan notifikasi otomatis yang dihasilkan sistem selama demo." />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Kotak keluar" subtitle="Klik untuk melihat pratinjau." />
          <div className="flex gap-1.5 border-b border-line px-5 pb-3">
            {[['email', 'Email', Mail, state.emails.length], ['wa', 'WhatsApp', MessageCircle, wa.length]].map(([k, l, Icon, n]) => (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cx('inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition', tab === k ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-ink-2 hover:border-blue hover:text-blue')}>
                <Icon className="size-4" aria-hidden /> {l} <span className={cx('text-xs', tab === k ? 'text-white/80' : 'text-ink-3')}>{n}</span>
              </button>
            ))}
          </div>
          {tab === 'wa' ? (
            wa.length === 0 ? (
              <EmptyState icon={MessageCircle} title="Belum ada pesan WhatsApp" text="Pesan WhatsApp dikirim saat tamu diundang dengan nomor WhatsApp, misalnya dari form booking ruang." />
            ) : (
              <ul className="divide-y divide-[#e9f1ec]">
                {wa.map((m) => {
                  const inv = state.invitations.find((i) => i.id === m.invitationId)
                  const b = m.bookingId && state.bookings.find((x) => x.id === m.bookingId)
                  return (
                    <li key={m.id}>
                      <button onClick={() => setChat(m)} className="flex w-full cursor-pointer items-start gap-3 px-5 py-3.5 text-left transition hover:bg-[#f4f9f6]">
                        <MessageCircle className="mt-0.5 size-4 shrink-0 text-[#008069]" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink">{m.kind === 'meeting-staff' ? 'Jadwal' : 'Undangan'}{b ? ` kegiatan ${b.title}` : ' kunjungan'} – cek email</span>
                          <span className="block truncate text-xs text-ink-3">Kepada {m.toName} · {fmtWa(m.to)} · {fmtDateTime(m.at)}</span>
                        </span>
                        {inv?.status === 'registered' ? <Badge tone="ok">Tamu terdaftar</Badge> : <Badge tone={WA_KIND[m.kind]?.tone ?? 'info'}>{WA_KIND[m.kind]?.label ?? 'WhatsApp'}</Badge>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )
          ) : state.emails.length === 0 ? (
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
      <EmailPreview mail={sel} visitor={visitor ?? (sel?.visitorId && allVisitors.find((v) => v.id === sel.visitorId))} user={user} booking={booking} invitation={invitation} onClose={() => setSel(null)} />
      <WaPreview msg={chat} invitation={chat?.invitationId && state.invitations.find((i) => i.id === chat.invitationId)} person={chatPerson} booking={chat?.bookingId && state.bookings.find((b) => b.id === chat.bookingId)} onClose={() => setChat(null)} />
    </>
  )
}
