import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { Button, Field, Modal, Select, Textarea } from './ui'

export const REASONS = ['Visitor lupa check-out', 'Gate bermasalah / tidak tersedia', 'Visitor tidak bisa check-out sendiri', 'Lainnya']

// Check-out manual oleh petugas (resepsionis/admin): wajib menyebut alasan agar tercatat di audit trail.
export default function CheckoutReasonModal({ visitor, onClose, onConfirm }) {
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  if (!visitor) return null
  const final = reason === 'Lainnya' ? note.trim() || 'Tidak disebutkan' : reason
  return (
    <Modal
      open
      onClose={onClose}
      title={`Check-out ${visitor.name}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button icon={LogOut} onClick={() => onConfirm(final)}>Catat check-out</Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-ink-3">Waktu check-out dicatat sekarang. Alasan dan nama petugas masuk ke audit trail.</p>
      <div className="space-y-4">
        <Field label="Alasan check-out manual">
          <Select value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</Select>
        </Field>
        {reason === 'Lainnya' && (
          <Field label="Catatan"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tulis alasan…" /></Field>
        )}
      </div>
    </Modal>
  )
}
