import { useState, useRef, useEffect } from 'react'
import { clsx } from 'clsx'
import { ChevronDown } from 'lucide-react'
import { InfoTooltip } from './InfoTooltip'
import { COUNTRY_CODES } from '@/data/countryCodes'
import type { CountryCode } from '@/data/countryCodes'

interface Props {
  label?: string
  error?: string
  tooltip?: string
  value?: string
  onChange?: (value: string) => void
  onBlur?: () => void
  name?: string
}

const DEFAULT_COUNTRY = COUNTRY_CODES[0] // Argentina

function parsePhone(value: string): { country: CountryCode; local: string } {
  if (!value?.startsWith('+')) return { country: DEFAULT_COUNTRY, local: value ?? '' }
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.dial.length - a.dial.length)
  for (const c of sorted) {
    if (value.startsWith(c.dial)) {
      return { country: c, local: value.slice(c.dial.length) }
    }
  }
  return { country: DEFAULT_COUNTRY, local: value }
}

export function PhoneCountryInput({ label, error, tooltip, value, onChange, onBlur, name }: Props) {
  const parsed = parsePhone(value ?? '')
  const [selected, setSelected] = useState<CountryCode>(parsed.country)
  const [localNum, setLocalNum] = useState(parsed.local)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const dropRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const p = parsePhone(value ?? '')
    setSelected(p.country)
    setLocalNum(p.local)
  }, [value])

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) {
        setOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  function emit(dial: string, num: string) {
    onChange?.(num ? `${dial}${num}` : '')
  }

  const filtered = COUNTRY_CODES.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.dial.includes(search),
  )

  return (
    <div className="space-y-1">
      {label && (
        <label className="flex items-center text-sm font-medium text-gray-700">
          <span>{label}</span>
          {tooltip && <InfoTooltip text={tooltip} />}
        </label>
      )}
      <div className="flex" ref={dropRef}>
        {/* Selector de país */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => { setOpen((o) => !o); setSearch('') }}
            className={clsx(
              'flex items-center gap-1 h-full px-2.5 py-2 rounded-l-lg border border-r-0 bg-gray-50 text-sm transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500',
              error ? 'border-red-400' : 'border-gray-300',
            )}
          >
            <span className="text-base leading-none">{selected.flag}</span>
            <span className="text-gray-600 text-xs font-medium tabular-nums">{selected.dial}</span>
            <ChevronDown className={clsx('w-3 h-3 text-gray-400 transition-transform', open && 'rotate-180')} />
          </button>

          {open && (
            <div className="absolute top-full left-0 z-50 mt-1 w-64 bg-white rounded-lg border border-gray-200 shadow-xl overflow-hidden">
              <div className="p-2 border-b border-gray-100">
                <input
                  autoFocus
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar país o código..."
                  className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <ul className="max-h-52 overflow-y-auto">
                {filtered.map((c) => (
                  <li key={c.code}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(c)
                        setOpen(false)
                        setSearch('')
                        emit(c.dial, localNum)
                      }}
                      className={clsx(
                        'w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-blue-50 transition-colors text-left',
                        selected.code === c.code && 'bg-blue-50 font-medium',
                      )}
                    >
                      <span className="text-base leading-none">{c.flag}</span>
                      <span className="flex-1 truncate text-gray-700">{c.name}</span>
                      <span className="text-gray-400 text-xs tabular-nums">{c.dial}</span>
                    </button>
                  </li>
                ))}
                {filtered.length === 0 && (
                  <li className="px-3 py-4 text-sm text-gray-400 text-center">Sin resultados</li>
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Número local */}
        <input
          name={name}
          type="tel"
          value={localNum}
          onChange={(e) => {
            const num = e.target.value.replace(/[^\d\s\-().]/g, '')
            setLocalNum(num)
            emit(selected.dial, num)
          }}
          onBlur={onBlur}
          placeholder="9 11 1234-5678"
          className={clsx(
            'flex-1 min-w-0 rounded-r-lg border px-3 py-2 text-sm placeholder-gray-400 shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500',
            error
              ? 'border-red-400 focus:border-red-400 focus:ring-red-400'
              : 'border-gray-300 focus:border-blue-500',
          )}
        />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
