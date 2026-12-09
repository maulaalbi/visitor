import { useRef } from 'react'
import { Download, ImageUp } from 'lucide-react'
import { Button, useToast } from './ui'
import { downloadQR } from '../lib/qrImage'
import { scanImageFile } from '../lib/qrScan'

export function QRDownload({ value, title, sub, className }) {
  const toast = useToast()
  return (
    <Button size="sm" variant="outline" icon={Download} className={className} onClick={() => downloadQR({ value, title, sub }).then(() => toast('QR code diunduh.'))}>
      Unduh QR
    </Button>
  )
}

// Pilih gambar QR (hasil unduhan atau tangkapan layar), dibaca dengan jsQR.
export function QRFileButton({ onCode, size = 'md', variant = 'outline' }) {
  const ref = useRef(null)
  const toast = useToast()
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const code = await scanImageFile(f)
          if (code) onCode(code)
          else toast('QR tidak terbaca dari gambar ini.', 'bad')
        }}
      />
      <Button type="button" size={size} variant={variant} icon={ImageUp} onClick={() => ref.current?.click()}>Dari gambar</Button>
    </>
  )
}
