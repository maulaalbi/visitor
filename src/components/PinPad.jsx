import { useEffect } from 'react'
import { Delete } from 'lucide-react'

// Keypad PIN gaya kiosk (tema terang). Mendukung klik layar dan keyboard fisik.
export default function PinPad({ value, onChange, length = 6, disabled }) {
  useEffect(() => {
    if (disabled) return
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) onChange((v) => (v.length < length ? v + e.key : v))
      else if (e.key === 'Backspace') onChange((v) => v.slice(0, -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [disabled, length, onChange])

  const press = (d) => onChange((v) => (v.length < length ? v + d : v))
  const key =
    'inline-flex h-16 cursor-pointer items-center justify-center rounded-2xl border border-line-2 bg-white text-2xl font-semibold text-ink shadow-card transition hover:border-blue hover:bg-[#f1f8f3] active:scale-95 disabled:pointer-events-none disabled:opacity-40'

  return (
    <div className="mx-auto w-full max-w-[320px]">
      <div className="mb-6 flex justify-center gap-3" aria-label={`${value.length} dari ${length} digit PIN`} role="img">
        {Array.from({ length }).map((_, i) => (
          <span key={i} className={`size-4 rounded-full border-2 transition ${i < value.length ? 'border-blue bg-blue' : 'border-ink-4'}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className={key} disabled={disabled} onClick={() => press(d)}>{d}</button>
        ))}
        <span />
        <button type="button" className={key} disabled={disabled} onClick={() => press('0')}>0</button>
        <button type="button" className={key} disabled={disabled} onClick={() => onChange((v) => v.slice(0, -1))} aria-label="Hapus digit terakhir"><Delete className="size-6" /></button>
      </div>
    </div>
  )
}
