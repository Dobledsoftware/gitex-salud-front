import { useState } from 'react'
import type { DateRange, PresetPeriodo } from '@/types/analytics.types'
import { useT } from '@/i18n/LangContext'

function isoDate(d: Date) { return d.toISOString().slice(0, 10) }

export function buildRange(preset: PresetPeriodo, customDesde?: string, customHasta?: string): DateRange {
  const today = new Date()
  const todayStr = isoDate(today)

  switch (preset) {
    case 'semana': {
      const dow = today.getDay()
      const diff = dow === 0 ? -6 : 1 - dow
      const mon = new Date(today); mon.setDate(today.getDate() + diff)
      return { preset, desde: isoDate(mon), hasta: todayStr }
    }
    case 'mes':
      return { preset, desde: `${todayStr.slice(0, 7)}-01`, hasta: todayStr }
    case 'mes_anterior': {
      const d = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      const last = new Date(today.getFullYear(), today.getMonth(), 0)
      return { preset, desde: isoDate(d), hasta: isoDate(last) }
    }
    case 'ultimos30': {
      const d = new Date(today); d.setDate(today.getDate() - 29)
      return { preset, desde: isoDate(d), hasta: todayStr }
    }
    case 'anio':
      return { preset, desde: `${today.getFullYear()}-01-01`, hasta: todayStr }
    case 'custom':
      return { preset, desde: customDesde ?? todayStr, hasta: customHasta ?? todayStr }
    default:
      return { preset: 'mes', desde: `${todayStr.slice(0, 7)}-01`, hasta: todayStr }
  }
}

interface Props {
  value: DateRange
  onChange: (range: DateRange) => void
}

const PRESETS: { key: PresetPeriodo; labelKey: string }[] = [
  { key: 'semana',      labelKey: 'analytics.preset.semana' },
  { key: 'mes',         labelKey: 'analytics.preset.mes' },
  { key: 'mes_anterior',labelKey: 'analytics.preset.mesAnterior' },
  { key: 'ultimos30',   labelKey: 'analytics.preset.ultimos30' },
  { key: 'anio',        labelKey: 'analytics.preset.anio' },
  { key: 'custom',      labelKey: 'analytics.preset.custom' },
]

export function DateRangePicker({ value, onChange }: Props) {
  const t = useT()
  const [customDesde, setCustomDesde] = useState(value.desde)
  const [customHasta, setCustomHasta] = useState(value.hasta)

  function selectPreset(preset: PresetPeriodo) {
    if (preset === 'custom') {
      onChange(buildRange('custom', customDesde, customHasta))
    } else {
      onChange(buildRange(preset))
    }
  }

  function applyCustom() {
    onChange(buildRange('custom', customDesde, customHasta))
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Preset buttons */}
      <div className="flex flex-wrap gap-1">
        {PRESETS.map(p => (
          <button
            key={p.key}
            onClick={() => selectPreset(p.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              value.preset === p.key
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {t(p.labelKey as any)}
          </button>
        ))}
      </div>

      {/* Custom inputs — solo visibles si preset=custom */}
      {value.preset === 'custom' && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={customDesde}
            onChange={e => setCustomDesde(e.target.value)}
            className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <span className="text-gray-400 text-xs">—</span>
          <input
            type="date"
            value={customHasta}
            onChange={e => setCustomHasta(e.target.value)}
            className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <button
            onClick={applyCustom}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            {t('analytics.preset.aplicar')}
          </button>
        </div>
      )}

      {/* Fechas activas */}
      {value.preset !== 'custom' && (
        <span className="text-xs text-gray-400">
          {new Date(value.desde + 'T12:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
          {' — '}
          {new Date(value.hasta + 'T12:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' })}
        </span>
      )}
    </div>
  )
}
