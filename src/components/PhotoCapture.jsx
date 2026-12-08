import { useRef, useState } from 'react'
import { Camera as CameraIcon, RefreshCw, ScanFace, Trash2 } from 'lucide-react'
import Camera from './Camera'
import { Avatar, Button, useToast } from './ui'

// Ambil / ulangi / hapus foto wajah lewat kamera. `photo` berupa data URL atau null.
export default function PhotoCapture({ photo, onChange, name }) {
  const camRef = useRef(null)
  const toast = useToast()
  const [camOn, setCamOn] = useState(false)

  function capture() {
    const img = camRef.current?.capture()
    if (img) {
      onChange(img)
      setCamOn(false)
    } else toast('Kamera belum siap. Tunggu gambar muncul lalu coba lagi.', 'bad')
  }

  if (camOn)
    return (
      <>
        <Camera ref={camRef} className="aspect-[4/3] w-full">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[72%] w-[52%] rounded-[50%] border-2 border-dashed border-white/80" />
          </div>
        </Camera>
        <div className="mt-3 flex gap-2">
          <Button type="button" icon={CameraIcon} onClick={capture} className="flex-1">Ambil foto</Button>
          <Button type="button" variant="outline" onClick={() => setCamOn(false)}>Batal</Button>
        </div>
      </>
    )

  if (photo)
    return (
      <div className="text-center">
        <img src={photo} alt="Foto visitor" className="mx-auto aspect-[4/3] w-full rounded-xl object-cover" />
        <div className="mt-3 flex justify-center gap-2">
          <Button type="button" variant="outline" icon={RefreshCw} onClick={() => setCamOn(true)}>Ulangi foto</Button>
          <Button type="button" variant="danger" icon={Trash2} onClick={() => onChange(null)}>Hapus</Button>
        </div>
      </div>
    )

  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line-2 bg-soft px-4 py-8 text-center">
      <Avatar name={name || 'Visitor'} size={64} />
      <p className="mt-3 text-sm text-ink-3">Belum ada foto. Tanpa foto, inisial nama dipakai sebagai avatar.</p>
      <Button type="button" variant="outline" icon={ScanFace} className="mt-4" onClick={() => setCamOn(true)}>Buka kamera</Button>
    </div>
  )
}
