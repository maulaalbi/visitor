import { useEffect, useRef } from 'react'
import jsQR from 'jsqr'

// Baca QR dari kamera: ambil frame dari <Camera ref> beberapa kali per detik, kode yang sama tidak dikirim ulang dalam 3 detik.
export function useQrScan(camRef, enabled, onCode) {
  const cb = useRef(onCode)
  cb.current = onCode
  useEffect(() => {
    if (!enabled) return
    let last = { code: '', at: 0 }
    const id = setInterval(() => {
      const img = camRef.current?.frame?.()
      if (!img) return
      const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
      if (!r?.data) return
      const now = Date.now()
      if (r.data === last.code && now - last.at < 3000) return
      last = { code: r.data, at: now }
      cb.current(r.data.trim())
    }, 250)
    return () => clearInterval(id)
  }, [camRef, enabled])
}

// Baca QR dari file gambar (mis. QR yang diunduh). Mengembalikan teks QR atau null.
export function scanImageFile(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const max = 1200
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      const d = ctx.getImageData(0, 0, c.width, c.height)
      const r = jsQR(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' })
      URL.revokeObjectURL(url)
      resolve(r?.data?.trim() ?? null)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}
