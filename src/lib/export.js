import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { visitorRoomLog, roomById } from './rooms'
import { lobbyText as staffLobbyText, roomsText as staffRoomsText, methodsText as staffMethodsText } from './staff'
import { FLAG, STATUS, visitStatus, dayKey, fmtDate, fmtDuration, fmtTime, minutesBetween, visitAt } from './utils'

const HEAD = ['ID', 'Nama', 'Perusahaan', 'Telepon', 'Email', 'Tanggal', 'Check-in', 'Check-out', 'Durasi', 'Metode', 'Status']

const roomsText = (bookings, v, range = {}) =>
  visitorRoomLog(bookings, v.id).filter((e) => { const k = dayKey(e.inAt); return (!range.from || k >= range.from) && (!range.to || k <= range.to) }).map((e) => `${roomById(e.roomId)?.name ?? e.roomId} ${fmtTime(e.inAt)}-${e.outAt ? fmtTime(e.outAt) : 'di dalam'}`).join('; ') || '-'

// bookings opsional: bila diberikan, ditambah kolom catatan masuk-keluar ruang meeting
const headOf = (bookings) => (bookings ? [...HEAD.slice(0, 9), 'Ruang meeting', ...HEAD.slice(9)] : HEAD)
const rowOf = (bookings, range) => (v) => {
  const r = baseRow(v)
  return bookings ? [...r.slice(0, 9), roomsText(bookings, v, range), ...r.slice(9)] : r
}
const baseRow = (v) => [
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
  STATUS[visitStatus(v)].label,
]

const stamp = () => new Date().toISOString().slice(0, 10)
const BRAND = 'JIEP Ecogreen Industrial Estate'
const GREEN = [0, 135, 63]
const ORANGE = [245, 131, 25]

// logo dimuat dari /public lalu diubah ke data URL agar bisa disematkan di PDF
async function loadLogo() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}logo-jiep.png`)
    const blob = await res.blob()
    const url = await new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result)
      r.onerror = reject
      r.readAsDataURL(blob)
    })
    const dim = await new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
      img.onerror = () => resolve({ w: 436, h: 297 })
      img.src = url
    })
    return { url, ...dim }
  } catch {
    return null
  }
}

const printedAt = () => new Date().toLocaleString('id-ID')

// Excel bermerek JIEP: logo, judul, kepala tabel hijau, garis oranye, baris selang-seling (memakai exceljs, dimuat saat dibutuhkan)
export function exportExcel(rows, title = 'Laporan Visitor', bookings, range, subtitle = '') {
  const widths = bookings ? [10, 22, 24, 16, 28, 13, 10, 10, 10, 30, 16, 20] : [10, 22, 24, 16, 28, 13, 10, 10, 10, 16, 20]
  return writeExcel({ title, subtitle, head: headOf(bookings), body: rows.map(rowOf(bookings, range)), widths })
}

// Master Visitor: hanya data profil (tanpa catatan kunjungan)
export function exportProfiles(rows, title = 'Master Visitor') {
  return writeExcel({
    title,
    head: ['ID', 'Nama', 'Perusahaan', 'Telepon', 'Email', 'No. Identitas', 'Terdaftar', 'Penanda'],
    body: rows.map((v) => [v.id, v.name, v.company, v.phone, v.email, v.idNumber, fmtDate(v.registeredAt), FLAG[v.flag]?.label ?? '-']),
    widths: [10, 24, 26, 16, 30, 20, 14, 12],
  })
}

async function writeExcel({ title, subtitle = '', head, body, widths }) {
  const [{ default: ExcelJS }, logo] = await Promise.all([import('exceljs/dist/exceljs.min.js'), loadLogo()])
  const n = head.length
  const hex = (c) => c.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()
  const fill = (rgb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${rgb}` } })
  const line = { style: 'thin', color: { argb: 'FFE2ECE6' } }

  const wb = new ExcelJS.Workbook()
  wb.creator = BRAND
  const ws = wb.addWorksheet('Visitor', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  ws.columns = widths.map((width) => ({ width }))

  // blok judul: logo di kiri, teks di kanan logo
  ws.getRow(1).height = 26
  ws.getRow(2).height = 20
  ws.getRow(3).height = 20
  ws.getRow(4).height = 4
  const textCol = 3
  ws.mergeCells(1, textCol, 1, n)
  ws.mergeCells(2, textCol, 2, n)
  ws.mergeCells(3, textCol, 3, n)
  Object.assign(ws.getCell(1, textCol), { value: `Visitor — ${title}`, font: { name: 'Calibri', size: 16, bold: true, color: { argb: `FF${hex(GREEN)}` } }, alignment: { vertical: 'middle' } })
  Object.assign(ws.getCell(2, textCol), { value: BRAND, font: { name: 'Calibri', size: 11, bold: true, color: { argb: `FF${hex(ORANGE)}` } }, alignment: { vertical: 'middle' } })
  Object.assign(ws.getCell(3, textCol), { value: `${subtitle ? `${subtitle} · ` : ''}Dibuat ${printedAt()} · ${body.length} data`, font: { name: 'Calibri', size: 9, color: { argb: 'FF60708F' } }, alignment: { vertical: 'middle' } })
  if (logo) {
    const id = wb.addImage({ base64: logo.url, extension: 'png' })
    const h = 62
    ws.addImage(id, { tl: { col: 0.1, row: 0.1 }, ext: { width: (logo.w / logo.h) * h, height: h } })
  }
  for (let c = 1; c <= n; c++) ws.getCell(4, c).fill = fill(hex(ORANGE))

  // kepala tabel
  const hr = ws.getRow(5)
  hr.height = 24
  head.forEach((h, i) => {
    const c = hr.getCell(i + 1)
    c.value = h
    c.fill = fill(hex(GREEN))
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
    c.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
    c.border = { bottom: { style: 'medium', color: { argb: `FF${hex(ORANGE)}` } } }
  })

  body.forEach((r, i) => {
    const row = ws.addRow(r)
    row.height = 18
    row.eachCell({ includeEmpty: true }, (c) => {
      c.font = { name: 'Calibri', size: 10, color: { argb: 'FF344258' } }
      c.alignment = { vertical: 'middle' }
      c.border = { top: line, bottom: line, left: line, right: line }
      if (i % 2) c.fill = fill('F1F8F3')
    })
  })
  ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: n } }

  const foot = ws.getRow(ws.rowCount + 2)
  foot.getCell(1).value = `${BRAND} · JIEP Visitor`
  foot.getCell(1).font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF78869F' } }

  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${title.replace(/\s+/g, '-')}-${stamp()}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportPdf(rows, title = 'Laporan Visitor', subtitle = '', bookings, range) {
  return writePdf({ title, subtitle, head: headOf(bookings), body: rows.map(rowOf(bookings, range)) })
}

// Log karyawan (kantor dan ruang meeting), template yang sama
export function exportStaff(rows, kind, subtitle = '') {
  const head = ['ID Karyawan', 'Nama', 'Divisi', 'Tanggal', 'Kantor (masuk–keluar)', 'Ruang meeting', 'Metode']
  const body = rows.map((r) => [r.user.employeeId || r.user.id, r.user.name, r.user.unit || '-', fmtDate(`${r.day}T12:00`), staffLobbyText(r), staffRoomsText(r), staffMethodsText(r)])
  const title = 'Log Karyawan'
  if (kind === 'pdf') return writePdf({ title, subtitle, head, body })
  return writeExcel({ title, subtitle, head, body, widths: [14, 24, 22, 14, 26, 40, 22] })
}

// Daftar kehadiran satu booking (hasil attendanceOf), template yang sama
export function exportAttendance(b, att, kind) {
  const head = ['Nama', 'Jenis', 'Instansi / divisi', 'Ruang', 'Masuk', 'Keluar', 'Metode', 'Status']
  const body = att.rows.map((r) => [r.name, r.kind, r.sub || '-', r.room || '-', r.inAt ? fmtTime(r.inAt) : '-', r.inAt ? (r.outAt ? fmtTime(r.outAt) : 'Di dalam') : '-', r.method || '-', r.present ? 'Hadir' : 'Tidak hadir'])
  const title = `Kehadiran — ${b.title}`
  const subtitle = `${fmtDate(b.startAt)}, ${fmtTime(b.startAt)}–${fmtTime(b.endAt)} · Hadir ${att.present} dari ${att.total}`
  if (kind === 'pdf') return writePdf({ title, subtitle, head, body })
  return writeExcel({ title, subtitle, head, body, widths: [26, 12, 26, 20, 10, 12, 22, 14] })
}

async function writePdf({ title, subtitle = '', head, body }) {
  const logo = await loadLogo()
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 40
  const logoH = 44
  const logoW = logo ? (logo.w / logo.h) * logoH : 0

  const header = () => {
    if (logo) doc.addImage(logo.url, 'PNG', M, 22, logoW, logoH)
    const tx = M + (logo ? logoW + 16 : 0)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.setTextColor(...GREEN)
    doc.text(`Visitor — ${title}`, tx, 42)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(96, 112, 143)
    doc.text(`${subtitle ? `${subtitle} · ` : ''}${body.length} data`, tx, 58)
    doc.text(`Dibuat ${printedAt()}`, W - M, 42, { align: 'right' })
    doc.setDrawColor(...ORANGE)
    doc.setLineWidth(2.2)
    doc.line(M, 76, W - M, 76)
    doc.setDrawColor(...GREEN)
    doc.setLineWidth(2.2)
    doc.line(M, 76, M + 90, 76)
  }
  const footer = (page) => {
    doc.setDrawColor(222, 232, 226)
    doc.setLineWidth(0.6)
    doc.line(M, H - 34, W - M, H - 34)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(120, 134, 160)
    doc.text(`${BRAND} · JIEP Visitor`, M, H - 20)
    doc.text(`Halaman ${page}`, W - M, H - 20, { align: 'right' })
  }

  autoTable(doc, {
    head: [head],
    body,
    startY: 92,
    styles: { fontSize: 7.5, cellPadding: 4, textColor: [52, 66, 88], lineColor: [226, 236, 230], lineWidth: 0.3 },
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [241, 248, 243] },
    margin: { top: 92, left: M, right: M, bottom: 44 },
    didDrawPage: () => {
      header()
      footer(doc.internal.getNumberOfPages())
    },
  })
  // ganti nomor halaman menjadi "x dari total"
  const total = doc.internal.getNumberOfPages()
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    doc.setFillColor(255, 255, 255)
    doc.rect(W - M - 90, H - 30, 90, 14, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(120, 134, 160)
    doc.text(`Halaman ${i} dari ${total}`, W - M, H - 20, { align: 'right' })
  }
  doc.save(`${title.replace(/\s+/g, '-')}-${stamp()}.pdf`)
}
