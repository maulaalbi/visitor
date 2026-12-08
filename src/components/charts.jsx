import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Table2, BarChart3 } from 'lucide-react'
import { Card, CardHeader } from './ui'

// Warna data-viz: satu hue (biru brand) untuk satu seri, abu untuk chrome.
const C = { series: '#2e55a3', hi: '#3d83f6', grid: '#e1e8f6', axis: '#c3cbdb', ink: '#60708f' }

function Tip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 shadow-pop">
      <p className="text-xs text-ink-3">{label}</p>
      <p className="text-sm font-semibold text-ink">
        {p.value} <span className="font-normal text-ink-3">{unit}</span>
      </p>
    </div>
  )
}

const axisProps = { tick: { fill: C.ink, fontSize: 12 }, tickLine: false, axisLine: { stroke: C.axis } }

export function BarSimple({ data, unit = 'visitor', height = 260, highlightMax }) {
  const max = Math.max(...data.map((d) => d.value))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
        <YAxis {...axisProps} axisLine={false} allowDecimals={false} />
        <Tooltip content={<Tip unit={unit} />} cursor={{ fill: 'rgba(46,85,163,0.06)' }} />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={28}>
          {data.map((d, i) => (
            <Cell key={i} fill={highlightMax && d.value === max ? C.hi : C.series} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function LineSimple({ data, unit = 'visitor', height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
        <YAxis {...axisProps} axisLine={false} allowDecimals={false} />
        <Tooltip content={<Tip unit={unit} />} cursor={{ stroke: C.axis }} />
        <Line type="monotone" dataKey="value" stroke={C.series} strokeWidth={2} dot={false} activeDot={{ r: 5, fill: C.series, stroke: '#fff', strokeWidth: 2 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function HBarSimple({ data, unit = 'visitor', height }) {
  const h = height ?? Math.max(160, data.length * 40 + 24)
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={C.grid} horizontal={false} />
        <XAxis type="number" {...axisProps} allowDecimals={false} axisLine={false} />
        <YAxis type="category" dataKey="label" width={150} {...axisProps} axisLine={{ stroke: C.axis }} />
        <Tooltip content={<Tip unit={unit} />} cursor={{ fill: 'rgba(46,85,163,0.06)' }} />
        <Bar dataKey="value" fill={C.series} radius={[0, 4, 4, 0]} maxBarSize={20} />
      </BarChart>
    </ResponsiveContainer>
  )
}

// Kartu grafik dengan tombol "Tabel" supaya data bisa dibaca tanpa bergantung pada warna/visual.
export function ChartCard({ title, subtitle, data, unit = 'visitor', labelHeader = 'Kategori', children, className }) {
  const [table, setTable] = useState(false)
  const Icon = table ? BarChart3 : Table2
  return (
    <Card className={className}>
      <CardHeader
        title={title}
        subtitle={subtitle}
        action={
          <button onClick={() => setTable((t) => !t)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line-2 px-3 py-1.5 text-xs font-semibold text-ink-2 transition hover:border-blue hover:text-blue">
            <Icon className="size-3.5" aria-hidden /> {table ? 'Grafik' : 'Tabel'}
          </button>
        }
      />
      <div className="p-4 sm:p-5">
        {table ? (
          <div className="max-h-[260px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="py-2 font-semibold">{labelHeader}</th>
                  <th className="py-2 text-right font-semibold">{unit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2fb]">
                {data.map((d) => (
                  <tr key={d.label}>
                    <td className="py-2 text-ink-2">{d.label}</td>
                    <td className="py-2 text-right font-semibold text-ink tabular-nums">{d.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  )
}
