import { useState } from 'react'
import { Clock, FileSpreadsheet, FileText, LogIn, LogOut, MessageCircle, Pencil, Search, X } from 'lucide-react'
import { Avatar, Badge, Button, Modal, useToast } from './ui'
import BookingModal from './BookingModal'
import CheckoutReasonModal from './CheckoutReasonModal'
import QR from './QR'
import WaPreview from './WaPreview'
import { QRDownload } from './QRTools'
import { useStore } from '../lib/store'
import { exportAttendance } from '../lib/export'
import { attendanceOf, canCheckIn, effectiveStatus, entryOf, ROOM_STATUS, roomById, roomNames, totalCapacity } from '../lib/rooms'
import { fmtDateTime, fmtDay, fmtTime } from '../lib/utils'

// Detail satu booking beserta aksinya (check-in/out per ruang, assign visitor, batalkan).
// Dipakai di halaman Ruang Meeting maupun halaman detail tanggal dan ruang.
export default function BookingDetailModal({ bookingId, now, onClose }) {
  const { state, session, roomCheckIn, roomCheckOut, cancelRoom } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [q, setQ] = useState('')
  const [out, setOut] = useState(null) // { roomId }
  const [chat, setChat] = useState(null)
  const b = state.bookings.find((x) => x.id === bookingId)
  if (!b) return null
  const guests = state.invitations.filter((i) => i.bookingId === b.id)
  const method = session.role === 'admin' ? 'Manual (admin)' : 'Manual (resepsionis)'
  const st = effectiveStatus(b, now)
  // Admin Divisi: ubah dan batalkan hanya untuk booking divisinya; Resepsionis tidak bisa ubah booking. Check-in manual tetap oleh petugas
  const division = session.role === 'division_admin'
  const live = (!division || b.unit === session.unit) && (st === 'booked' || st === 'in_use')
  const canEdit = live && session.role !== 'receptionist'
  const att = attendanceOf(b, { visitors: state.allVisitors ?? state.visitors, users: state.allUsers ?? state.users, staffLog: state.allStaffLog ?? state.staffLog })
  const stateOf = (r) => (r.present ? (r.outAt ? 'Hadir' : 'Di dalam') : 'Tidak hadir')
  const t = q.trim().toLowerCase()
  const shown = t ? att.rows.filter((r) => [r.name, r.kind, r.sub, r.room, stateOf(r)].some((x) => x?.toLowerCase().includes(t))) : att.rows

  const doCheckIn = (roomId) => {
    const g = canCheckIn(b, Date.now(), roomId)
    if (!g.ok) return toast(g.reason, 'bad')
    roomCheckIn(b.id, roomId, method)
    toast(`${b.title} dicatat check-in di ${roomNames([roomId])} (manual).`)
  }
  const doCancel = () => {
    if (!confirm(`Batalkan booking “${b.title}”?`)) return
    cancelRoom(b.id)
    toast('Booking dibatalkan. Ruang kembali tersedia.', 'info')
    onClose()
  }

  return (
    <>
      <Modal
        open
        wide="xl"
        onClose={onClose}
        title="Detail Booking"
        footer={
          canEdit ? (
            <>
              <Button icon={Pencil} onClick={() => setEditing(true)}>Ubah booking</Button>
              {st === 'booked' && <Button variant="danger" icon={X} onClick={doCancel}>Batalkan</Button>}
            </>
          ) : undefined
        }
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
        <div className="flex flex-wrap items-start gap-5">
          <div className="min-w-0 flex-1 space-y-1">
            <Badge tone={ROOM_STATUS[st].tone}>{ROOM_STATUS[st].label}</Badge>
            <h3 className="pt-1 text-xl font-bold tracking-tight text-ink">{b.title}</h3>
            <p className="text-sm text-ink-3">{b.id} · dibuat {fmtDateTime(b.createdAt)} oleh {b.createdBy}</p>
          </div>
          <div className="text-center">
            <QR value={b.qr} size={112} />
            <p className="mt-1 font-mono text-[11px] font-semibold tracking-widest text-ink">{b.qr}</p>
            <QRDownload value={b.qr} title={b.title} sub={`${b.bookerName} · ${fmtTime(b.startAt)}–${fmtTime(b.endAt)}`} className="mt-2" />
          </div>
        </div>
        <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ['Waktu', `${fmtDay(b.startAt)}, ${fmtTime(b.startAt)}–${fmtTime(b.endAt)}`],
            ['Pemesan', `${b.bookerName} (${b.unit})`],
            ['Email', b.bookerEmail],
            ['Peserta', `${b.attendees} orang · kapasitas ${totalCapacity(b.roomIds)}`],
            ['Ruang', roomNames(b.roomIds)],
            ['Visitor / karyawan', `${(b.visitorIds ?? []).length} visitor, ${(b.staffIds ?? []).length} karyawan · kapasitas ${totalCapacity(b.roomIds)}`],
            ['Catatan', b.note || '-'],
          ].map(([k, v]) => (
            <div key={k}><dt className="text-xs font-semibold text-ink-3">{k}</dt><dd className="mt-0.5 break-words text-ink">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-ink-3">Check-in per ruang</p>
          <ul className="space-y-2">
            {b.roomIds.map((rid) => {
              const e = entryOf(b, rid)
              const g = canCheckIn(b, now, rid)
              return (
                <li key={rid} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">{roomById(rid).name}</span>
                    <span className="block text-xs text-ink-3">
                      {!e ? (g.ok ? 'Siap check-in' : g.early ? `Check-in dibuka ${fmtTime(b.startAt)}` : 'Belum check-in') : e.outAt ? `Masuk ${fmtTime(e.inAt)} · keluar ${fmtTime(e.outAt)}${e.reason ? ` (${e.reason})` : ''}` : `Di dalam sejak ${fmtTime(e.inAt)} via ${e.method}`}
                    </span>
                  </span>
                  {live && !division && !e && (
                    <Button size="sm" icon={g.ok ? LogIn : Clock} disabled={!g.ok} title={g.ok ? 'Catat check-in' : g.reason} onClick={() => doCheckIn(rid)}>
                      {g.ok ? 'Check-in' : `Buka ${fmtTime(b.startAt)}`}
                    </Button>
                  )}
                  {live && !division && e && !e.outAt && <Button size="sm" variant="outline" icon={LogOut} onClick={() => setOut({ roomId: rid })}>Check-out</Button>}
                </li>
              )
            })}
          </ul>
        </div>
        {guests.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold text-ink-3">Tamu undangan · {guests.filter((i) => i.status === 'registered').length} dari {guests.length} sudah terdaftar</p>
            <ul className="space-y-1.5">
              {guests.map((i) => {
                const m = (state.wa ?? []).find((w) => w.invitationId === i.id)
                return (
                  <li key={i.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{i.name}</span>
                      <span className="block truncate text-xs text-ink-3">{i.email}{i.phone ? ` · WA ${i.phone}` : ''}</span>
                    </span>
                    <Badge tone={i.status === 'registered' ? 'ok' : i.status === 'cancelled' ? 'muted' : 'info'}>{i.status === 'registered' ? 'Terdaftar' : i.status === 'cancelled' ? 'Dibatalkan' : 'Menunggu kedatangan'}</Badge>
                    {m && <button onClick={() => setChat(m)} className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#008069] hover:underline"><MessageCircle className="size-3.5" aria-hidden />Pesan WA</button>}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        </div>
        <div>
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-3">Kehadiran · hadir {att.present} dari {att.total}</p>
            <span className="flex items-center gap-3">
              {canEdit && <button onClick={() => setEditing(true)} className="cursor-pointer text-xs font-semibold text-blue hover:underline">Tambah / ubah peserta &amp; undang tamu</button>}
              <button onClick={() => { exportAttendance(b, att, 'excel'); toast('File Excel diunduh.') }} className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue hover:underline"><FileSpreadsheet className="size-3.5" aria-hidden />Excel</button>
              <button onClick={() => { exportAttendance(b, att, 'pdf'); toast('File PDF diunduh.') }} className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue hover:underline"><FileText className="size-3.5" aria-hidden />PDF</button>
            </span>
          </div>
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, jenis, ruang, atau status…" aria-label="Cari kehadiran" className="h-10 w-full rounded-lg border border-line-2 bg-white pr-3 pl-9 text-sm text-ink outline-none focus:border-blue" />
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-soft text-xs font-semibold text-ink-3">
                  <th className="px-3 py-2">Nama</th>
                  <th className="px-2 py-2">Ruang</th>
                  <th className="px-2 py-2">Masuk</th>
                  <th className="px-2 py-2">Keluar</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9f1ec]">
                {shown.map((r) => (
                  <tr key={r.key}>
                    <td className="px-3 py-2"><span className="block font-semibold text-ink">{r.name}</span><span className="block text-xs text-ink-3">{r.kind}{r.sub ? ` · ${r.sub}` : ''}</span></td>
                    <td className="px-2 py-2 text-ink-2">{r.room || '-'}</td>
                    <td className="px-2 py-2 text-ink-2 tabular-nums">{r.inAt ? fmtTime(r.inAt) : '-'}</td>
                    <td className="px-2 py-2 text-ink-2 tabular-nums">{r.inAt ? (r.outAt ? <>{fmtTime(r.outAt)}{r.reason ? <span className="block text-xs text-ink-3">{r.reason}</span> : null}</> : 'Di dalam') : '-'}</td>
                    <td className="px-3 py-2"><Badge tone={!r.present ? (st === 'done' || st === 'cancelled' ? 'bad' : 'muted') : r.outAt ? 'ok' : 'warn'}>{!r.present ? 'Tidak hadir' : r.outAt ? 'Hadir' : 'Di dalam'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && <p className="p-4 text-center text-sm text-ink-3">Tidak ada data dengan kata kunci “{q}”.</p>}
          </div>
        </div>
        </div>
        </div>
      </Modal>

      {editing && <BookingModal booking={b} onClose={() => setEditing(false)} />}
      <WaPreview msg={chat} invitation={chat && guests.find((i) => i.id === chat.invitationId)} booking={b} onClose={() => setChat(null)} />
      <CheckoutReasonModal
        visitor={out && { name: `${b.title} (${roomNames([out.roomId])})` }}
        onClose={() => setOut(null)}
        onConfirm={(reason) => {
          roomCheckOut(b.id, out.roomId, reason, method)
          toast(`${b.title} dicatat check-out dari ${roomNames([out.roomId])}.`, 'info')
          setOut(null)
        }}
      />
    </>
  )
}
