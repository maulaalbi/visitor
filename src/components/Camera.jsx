import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { CameraOff } from 'lucide-react'
import { cx } from '../lib/utils'

// Membuka kamera perangkat. Pencocokan wajah di demo ini disimulasikan;
// komponen ini hanya menampilkan stream dan bisa mengambil foto (capture).
export default function Camera({ ref, className, onState, children, facing = 'user' }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [state, setState] = useState('loading') // loading | live | error
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState('error')
        setMessage('Browser ini tidak mendukung akses kamera (butuh HTTPS atau localhost).')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setState('live')
      } catch (e) {
        if (cancelled) return
        setState('error')
        setMessage(e?.name === 'NotAllowedError' ? 'Izin kamera ditolak. Aktifkan izin kamera di browser.' : 'Kamera tidak ditemukan atau sedang dipakai aplikasi lain.')
      }
    }
    start()
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [facing])

  useEffect(() => {
    onState?.(state)
  }, [state, onState])

  useImperativeHandle(ref, () => ({
    // satu frame mentah (tidak dicerminkan) untuk dibaca pemindai QR
    frame() {
      const v = videoRef.current
      if (!v || !v.videoWidth) return null
      const w = Math.min(640, v.videoWidth)
      const h = Math.round((v.videoHeight / v.videoWidth) * w)
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(v, 0, 0, w, h)
      return ctx.getImageData(0, 0, w, h)
    },
    capture() {
      const v = videoRef.current
      if (!v || !v.videoWidth) return null
      const w = 480
      const h = Math.round((v.videoHeight / v.videoWidth) * w)
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d')
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(v, 0, 0, w, h)
      return c.toDataURL('image/jpeg', 0.7)
    },
  }))

  return (
    <div className={cx('relative overflow-hidden rounded-xl bg-[#0a1d14]', className)}>
      <video ref={videoRef} playsInline muted className={cx('h-full w-full -scale-x-100 object-cover', state !== 'live' && 'invisible')} />
      {state === 'loading' && <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">Membuka kamera…</div>}
      {state === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
          <CameraOff className="size-9 text-pink" aria-hidden />
          <p className="max-w-xs text-sm">{message}</p>
        </div>
      )}
      {children}
    </div>
  )
}
