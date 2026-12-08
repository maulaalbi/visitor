import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { STATUS, fmtDate, fmtDuration, fmtTime, minutesBetween, visitAt } from './utils'

const HEAD = ['ID', 'Nama', 'Perusahaan', 'Telepon', 'Email', 'Tanggal', 'Check-in', 'Check-out', 'Durasi', 'Metode', 'Status']

const rowOf = (v) => [
  v.id,
  v.name,
  v.company,
  v.phone,
  v.email,
  fmtDate(visitAt(v)),
  v.checkInAt ? fmtTime(v.checkInAt) : '-',
  v.checkOutAt ? fmtTime(v.checkOutAt) : '-',
  v.checkInAt && v.checkOutAt ? fmtDuration(minutesBetween(v.checkInAt, v.checkOutAt)) : '-',
  v.checkInMethod ?? '-',
  STATUS[v.status].label,
]

const stamp = () => new Date().toISOString().slice(0, 10)

export function exportExcel(rows, title = 'Laporan Visitor') {
  const ws = XLSX.utils.aoa_to_sheet([HEAD, ...rows.map(rowOf)])
  ws['!cols'] = [10, 22, 24, 16, 28, 13, 10, 10, 10, 16, 20].map((wch) => ({ wch }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Visitor')
  XLSX.writeFile(wb, `${title.replace(/\s+/g, '-')}-${stamp()}.xlsx`)
}

export function exportPdf(rows, title = 'Laporan Visitor', subtitle = '') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  doc.setFontSize(16)
  doc.setTextColor(21, 35, 73)
  doc.text(`One Code Visitor — ${title}`, 40, 42)
  doc.setFontSize(9)
  doc.setTextColor(96, 112, 143)
  doc.text(`${subtitle ? `${subtitle} · ` : ''}Dibuat ${new Date().toLocaleString('id-ID')} · ${rows.length} data`, 40, 58)
  autoTable(doc, {
    head: [HEAD],
    body: rows.map(rowOf),
    startY: 72,
    styles: { fontSize: 7.5, cellPadding: 4, textColor: [52, 66, 88] },
    headStyles: { fillColor: [46, 85, 163], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  })
  doc.save(`${title.replace(/\s+/g, '-')}-${stamp()}.pdf`)
}
