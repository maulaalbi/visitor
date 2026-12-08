import { dayKey, minutesBetween } from './utils'

export const isVisit = (v) => v.status === 'checked_in' || v.status === 'checked_out'

const SHORT = (d) => d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })

export function visitsByDay(visitors, days = 14) {
  const out = []
  const map = new Map()
  visitors.filter(isVisit).forEach((v) => {
    const k = dayKey(v.checkInAt)
    map.set(k, (map.get(k) ?? 0) + 1)
  })
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    out.push({ label: SHORT(d), value: map.get(dayKey(d.toISOString())) ?? 0 })
  }
  return out
}

export function visitsByHour(visitors) {
  const hours = Array.from({ length: 10 }, (_, i) => 7 + i) // 07–16
  const map = new Map()
  visitors.filter(isVisit).forEach((v) => {
    const h = new Date(v.checkInAt).getHours()
    map.set(h, (map.get(h) ?? 0) + 1)
  })
  return hours.map((h) => ({ label: `${String(h).padStart(2, '0')}:00`, value: map.get(h) ?? 0 }))
}

export function topBy(visitors, key, n = 6) {
  const map = new Map()
  visitors.filter((v) => v.status !== 'rejected').forEach((v) => map.set(v[key], (map.get(v[key]) ?? 0) + 1))
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, n)
}

export function durationBuckets(visitors) {
  const buckets = [
    { label: '< 30 menit', max: 30, value: 0 },
    { label: '30–60 menit', max: 60, value: 0 },
    { label: '1–2 jam', max: 120, value: 0 },
    { label: '2–3 jam', max: 180, value: 0 },
    { label: '> 3 jam', max: Infinity, value: 0 },
  ]
  visitors
    .filter((v) => v.status === 'checked_out')
    .forEach((v) => {
      const m = minutesBetween(v.checkInAt, v.checkOutAt)
      buckets.find((b) => m < b.max).value++
    })
  return buckets.map(({ label, value }) => ({ label, value }))
}

export function methodSplit(visitors) {
  const v = visitors.filter(isVisit)
  const qr = v.filter((x) => x.checkInMethod === 'QR Code').length
  const face = v.filter((x) => x.checkInMethod === 'Face Recognition').length
  const manual = v.filter((x) => x.checkInMethod?.startsWith('Manual')).length
  return { qr, face, manual, total: qr + face + manual }
}

export function overallAvgDuration(visitors) {
  const done = visitors.filter((v) => v.status === 'checked_out')
  if (!done.length) return 0
  return Math.round(done.reduce((s, v) => s + minutesBetween(v.checkInAt, v.checkOutAt), 0) / done.length)
}
