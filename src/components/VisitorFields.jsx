import { Field, Input } from './ui'

export const BLANK_VISITOR = { name: '', company: '', phone: '', email: '', idNumber: '' }

export function validateVisitor(f) {
  const e = {}
  if (!f.name.trim()) e.name = 'Nama wajib diisi'
  if (!f.company.trim()) e.company = 'Perusahaan/instansi wajib diisi'
  if (!/^\d{9,15}$/.test(f.phone.replace(/\D/g, ''))) e.phone = 'Nomor telepon tidak valid'
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Email tidak valid'
  if (f.idNumber.replace(/\D/g, '').length < 8) e.idNumber = 'Isi nomor identitas (minimal 8 digit)'
  return e
}

// Lima field data visitor, dipakai di registrasi resepsionis dan form admin.
export default function VisitorFields({ form, set, errors = {} }) {
  return (
    <>
      <Field label="Nama lengkap" error={errors.name}><Input value={form.name} onChange={set('name')} placeholder="mis. Budi Santoso" autoComplete="off" /></Field>
      <Field label="Perusahaan / instansi" error={errors.company}><Input value={form.company} onChange={set('company')} placeholder="mis. PT Maju Bersama" /></Field>
      <Field label="No. telepon" error={errors.phone}><Input value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="08xxxxxxxxxx" /></Field>
      <Field label="Email" error={errors.email} hint="QR code dikirim ke email ini setelah didaftarkan."><Input type="email" value={form.email} onChange={set('email')} placeholder="nama@perusahaan.com" /></Field>
      <Field label="No. identitas (KTP)" error={errors.idNumber} className="sm:col-span-2"><Input value={form.idNumber} onChange={set('idNumber')} inputMode="numeric" placeholder="16 digit NIK" /></Field>
    </>
  )
}
