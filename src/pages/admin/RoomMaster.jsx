import { useState } from 'react'
import { DoorOpen, Pencil, Plus, Power, Save, Search, Trash2, Users } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, useToast } from '../../components/ui'
import { useStore } from '../../lib/store'
import { FACILITIES } from '../../lib/rooms'
import { cx } from '../../lib/utils'

const BLANK = { name: '', floor: '', capacity: '', facilities: [] }

function RoomForm({ room, rooms, onClose, onSave }) {
  const [f, setF] = useState(() => (room ? { ...room, capacity: String(room.capacity) } : BLANK))
  const [custom, setCustom] = useState('')
  const [err, setErr] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const toggle = (name) => setF((x) => ({ ...x, facilities: x.facilities.includes(name) ? x.facilities.filter((n) => n !== name) : [...x.facilities, name] }))
  // fasilitas tambahan yang pernah diketik ikut tampil sebagai pilihan
  const options = [...FACILITIES, ...f.facilities.filter((n) => !FACILITIES.includes(n))]

  function addCustom() {
    const n = custom.trim()
    if (n && !f.facilities.includes(n)) setF((x) => ({ ...x, facilities: [...x.facilities, n] }))
    setCustom('')
  }

  function submit() {
    const e = {}
    if (!f.name.trim()) e.name = 'Isi nama ruang.'
    else if (rooms.some((r) => r.id !== room?.id && r.name.toLowerCase() === f.name.trim().toLowerCase())) e.name = 'Nama ruang sudah dipakai.'
    if (!f.floor.trim()) e.floor = 'Isi lokasi / lantai.'
    const cap = Number(f.capacity)
    if (!Number.isInteger(cap) || cap < 1 || cap > 500) e.capacity = 'Kapasitas 1–500 orang.'
    setErr(e)
    if (Object.keys(e).length) return
    onSave({ ...(room ?? {}), name: f.name.trim(), floor: f.floor.trim(), capacity: cap, facilities: f.facilities })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={room ? `Ubah ${room.name}` : 'Tambah Ruang Meeting'}
      footer={<><Button variant="outline" onClick={onClose}>Batal</Button><Button icon={Save} onClick={submit}>Simpan</Button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama ruang" error={err.name} className="sm:col-span-2"><Input value={f.name} onChange={set('name')} placeholder="mis. Borobudur" autoFocus /></Field>
        <Field label="Lantai / lokasi" error={err.floor}><Input value={f.floor} onChange={set('floor')} placeholder="mis. Lt. 2" /></Field>
        <Field label="Kapasitas (orang)" error={err.capacity}><Input type="number" min="1" value={f.capacity} onChange={set('capacity')} /></Field>
      </div>
      <div className="mt-5">
        <p className="mb-2 text-[13px] font-semibold text-ink-2">Fasilitas <span className="font-normal text-ink-3">(klik untuk memilih)</span></p>
        <div className="flex flex-wrap gap-2">
          {options.map((n) => {
            const on = f.facilities.includes(n)
            return (
              <button key={n} type="button" aria-pressed={on} onClick={() => toggle(n)} className={cx('cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium transition', on ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-ink-2 hover:border-blue hover:text-blue')}>{n}</button>
            )
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <Input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustom())} placeholder="Fasilitas lain, lalu Enter" aria-label="Fasilitas lain" className="h-10" />
          <Button variant="outline" icon={Plus} onClick={addCustom} disabled={!custom.trim()}>Tambah</Button>
        </div>
      </div>
    </Modal>
  )
}

// Master data ruang meeting (admin): tambah, ubah, aktif/nonaktif, hapus.
export default function RoomMaster() {
  const { state, saveRoom, toggleRoom, deleteRoom } = useStore()
  const toast = useToast()
  const [edit, setEdit] = useState(null) // null | 'new' | room
  const [q, setQ] = useState('')
  const [flt, setFlt] = useState('all') // all | active | off

  const used = (id) => state.bookings.filter((b) => b.roomIds.includes(id)).length
  const active = state.rooms.filter((r) => r.active !== false)
  const t = q.trim().toLowerCase()
  const shown = state.rooms.filter((r) => (flt === 'all' || (flt === 'active') === (r.active !== false)) && (!t || [r.name, r.floor, String(r.capacity), ...r.facilities].some((x) => x?.toLowerCase().includes(t))))

  return (
    <>
      <PageHeader
        title="Master Ruang Meeting"
        subtitle="Daftar ruang yang bisa dibooking. Ruang yang dinonaktifkan tidak muncul di booking dan gate, tetapi riwayatnya tetap tersimpan."
        actions={<Button size="lg" icon={Plus} onClick={() => setEdit('new')}>Tambah Ruang</Button>}
      />
      <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-ink-3">
        <Badge tone="ok">{active.length} aktif</Badge>
        <Badge tone="muted">{state.rooms.length - active.length} nonaktif</Badge>
        <span>· total kapasitas aktif <b className="text-ink-2">{active.reduce((n, r) => n + r.capacity, 0)}</b> orang</span>
      </p>

      {state.rooms.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-4" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, lantai, kapasitas, atau fasilitas…" aria-label="Cari ruang" className="pl-11" />
          </div>
          <div className="flex gap-1.5">
            {[['all', 'Semua'], ['active', 'Aktif'], ['off', 'Nonaktif']].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={flt === k} onClick={() => setFlt(k)} className={cx('cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-semibold transition', flt === k ? 'border-blue bg-blue text-white' : 'border-line-2 bg-white text-ink-2 hover:border-blue hover:text-blue')}>{l}</button>
            ))}
          </div>
        </div>
      )}

      {state.rooms.length === 0 ? (
        <Card><EmptyState icon={DoorOpen} title="Belum ada ruang" text="Tambahkan ruang meeting pertama agar bisa dibooking." action={<Button icon={Plus} onClick={() => setEdit('new')}>Tambah Ruang</Button>} /></Card>
      ) : shown.length === 0 ? (
        <Card><EmptyState icon={Search} title="Ruang tidak ditemukan" text={q ? `Tidak ada ruang dengan kata kunci “${q}”.` : 'Tidak ada ruang pada filter ini.'} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => {
            const n = used(r.id)
            const on = r.active !== false
            return (
              <Card key={r.id} className={cx('flex flex-col p-5', !on && 'opacity-75')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold tracking-tight text-ink">{r.name}</h3>
                    <p className="text-sm text-ink-3">{r.floor}</p>
                  </div>
                  <Badge tone={on ? 'ok' : 'muted'}>{on ? 'Aktif' : 'Nonaktif'}</Badge>
                </div>
                <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-ink-2"><Users className="size-4 text-blue" aria-hidden /> Kapasitas {r.capacity} orang</p>
                <div className="mt-3 flex min-h-[28px] flex-wrap gap-1.5">
                  {r.facilities.length ? r.facilities.map((n) => <span key={n} className="rounded-md bg-tint px-2 py-0.5 text-xs font-semibold text-blue">{n}</span>) : <span className="text-xs text-ink-3">Belum ada fasilitas</span>}
                </div>
                <p className="mt-3 text-xs text-ink-3">{n ? `${n} booking tercatat` : 'Belum pernah dibooking'}</p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                  <Button size="sm" variant="outline" icon={Pencil} onClick={() => setEdit(r)}>Ubah</Button>
                  <Button size="sm" variant="outline" icon={Power} onClick={() => { toggleRoom(r.id); toast(`${r.name} ${on ? 'dinonaktifkan' : 'diaktifkan'}.`, 'info') }}>{on ? 'Nonaktifkan' : 'Aktifkan'}</Button>
                  <Button
                    size="sm"
                    variant="danger"
                    icon={Trash2}
                    disabled={n > 0}
                    title={n > 0 ? 'Ruang yang pernah dibooking tidak bisa dihapus. Nonaktifkan saja.' : 'Hapus ruang'}
                    onClick={() => { if (confirm(`Hapus ruang ${r.name}?`)) { deleteRoom(r.id); toast(`${r.name} dihapus.`, 'info') } }}
                  >
                    Hapus
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {edit && (
        <RoomForm
          room={edit === 'new' ? null : edit}
          rooms={state.rooms}
          onClose={() => setEdit(null)}
          onSave={(room) => { saveRoom(room); toast(edit === 'new' ? `${room.name} ditambahkan.` : `${room.name} diperbarui.`); setEdit(null) }}
        />
      )}
    </>
  )
}
