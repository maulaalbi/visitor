import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function usePaged(rows, size = 10, resetKey) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  useEffect(() => setPage(1), [resetKey])
  const p = Math.min(page, pages)
  return { page: p, pages, setPage, slice: rows.slice((p - 1) * size, p * size), total: rows.length, size }
}

export default function Pager({ page, pages, setPage, total, size }) {
  if (total === 0) return null
  const from = (page - 1) * size + 1
  const to = Math.min(total, page * size)
  const btn = 'inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-line-2 text-ink-2 transition hover:border-blue hover:text-blue disabled:pointer-events-none disabled:opacity-40'
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm text-ink-3">
      <span>Menampilkan {from}–{to} dari {total}</span>
      <div className="flex items-center gap-2">
        <button className={btn} disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Halaman sebelumnya"><ChevronLeft className="size-4" /></button>
        <span className="min-w-16 text-center font-medium text-ink-2">{page} / {pages}</span>
        <button className={btn} disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Halaman berikutnya"><ChevronRight className="size-4" /></button>
      </div>
    </div>
  )
}
