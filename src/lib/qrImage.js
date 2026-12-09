import QRCode from 'qrcode'

// Unduh QR sebagai PNG: QR besar, nama di atas, kode di bawah.
export async function downloadQR({ value, title = '', sub = '' }) {
  const size = 720
  const pad = 48
  const head = title ? 70 : 0
  const foot = 90
  const qr = await QRCode.toCanvas(document.createElement('canvas'), value, { margin: 1, width: size, color: { dark: '#14291f', light: '#ffffff' }, errorCorrectionLevel: 'M' })
  const c = document.createElement('canvas')
  c.width = size + pad * 2
  c.height = size + pad * 2 + head + foot
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#14291f'
  if (title) {
    ctx.font = '700 34px sans-serif'
    ctx.fillText(title.length > 34 ? `${title.slice(0, 33)}…` : title, c.width / 2, pad + 30)
  }
  ctx.drawImage(qr, pad, pad + head, size, size)
  ctx.font = '700 36px monospace'
  ctx.fillText(value, c.width / 2, pad + head + size + 50)
  if (sub) {
    ctx.font = '24px sans-serif'
    ctx.fillStyle = '#60708f'
    ctx.fillText(sub, c.width / 2, pad + head + size + 84)
  }
  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = `QR-${value}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
}
