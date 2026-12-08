import { useState } from 'react'
import { Button, Field, Modal, Select, Textarea } from './ui'

const REASONS = ['Data visitor tidak lengkap', 'Kunjungan tidak sesuai ketentuan', 'Kuota kunjungan hari itu penuh', 'Lainnya']

export default function RejectModal({ visitor, onClose, onConfirm }) {
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  if (!visitor) return null
  const final = reason === 'Lainnya' ? note.trim() || 'Tidak disebutkan' : reason
  return (
    <Modal
      open
      onClose={onClose}
      title={`Tolak ${visitor.name}?`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button variant="danger" onClick={() => onConfirm(final)}>Tolak kunjungan</Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-ink-3">Visitor akan menerima email penolakan beserta alasan di bawah.</p>
      <div className="space-y-4">
        <Field label="Alasan">
          <Select value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</Select>
        </Field>
        {reason === 'Lainnya' && (
          <Field label="Catatan"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tulis alasan penolakan…" /></Field>
        )}
      </div>
    </Modal>
  )
}
