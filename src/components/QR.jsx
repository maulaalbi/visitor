import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { cx } from '../lib/utils'

export default function QR({ value, size = 200, className }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let alive = true
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#14291f', light: '#ffffff' }, errorCorrectionLevel: 'M' })
      .then((u) => alive && setSrc(u))
      .catch(() => alive && setSrc(''))
    return () => {
      alive = false
    }
  }, [value, size])
  if (!src) return <div className={cx('animate-pulse rounded-lg bg-tint', className)} style={{ width: size, height: size }} />
  return <img src={src} alt={`QR code ${value}`} width={size} height={size} className={cx('rounded-lg', className)} style={{ width: size, height: size }} />
}
