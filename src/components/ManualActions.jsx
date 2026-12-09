import { useState } from 'react'
import { LogIn, LogOut } from 'lucide-react'
import { Button, useToast } from './ui'
import CheckoutReasonModal from './CheckoutReasonModal'
import { useStore } from '../lib/store'

// Jalur bantuan petugas bila QR / pengenalan wajah di gate bermasalah.
// Terdaftar -> Check-in manual; Di dalam gedung -> Check-out manual (wajib alasan).
export default function ManualActions({ visitor: v, method = 'Manual (resepsionis)' }) {
  const { checkIn, checkOut } = useStore()
  const toast = useToast()
  const [asking, setAsking] = useState(false)

  if (v.status === 'approved')
    return (
      <Button size="sm" icon={LogIn} onClick={() => { checkIn(v.id, method); toast(`${v.name} dicatat check-in (manual).`) }}>
        Check-in
      </Button>
    )

  if (v.status === 'checked_in')
    return (
      <>
        <Button size="sm" variant="outline" icon={LogOut} onClick={() => setAsking(true)}>Check-out</Button>
        {asking && (
          <CheckoutReasonModal
            visitor={v}
            onClose={() => setAsking(false)}
            onConfirm={(reason) => {
              checkOut(v.id, reason)
              toast(`${v.name} dicatat check-out.`, 'info')
              setAsking(false)
            }}
          />
        )}
      </>
    )

  return null
}
