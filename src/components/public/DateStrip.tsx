import { useRef, useEffect } from 'react'

type Props = {
  minDate: string
  maxDate: string
  value: string
  onChange: (date: string) => void
  accentColor: string
}

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function stepDate(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function buildRange(min: string, max: string): string[] {
  const dates: string[] = []
  let cur = min
  while (cur <= max) {
    dates.push(cur)
    cur = stepDate(cur, 1)
  }
  return dates
}

export function DateStrip({ minDate, maxDate, value, onChange, accentColor }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const dates = buildRange(minDate, maxDate)

  useEffect(() => {
    if (!scrollRef.current || dates.length === 0) return
    const targetDate = value && dates.includes(value) ? value : dates[0]
    const idx = dates.indexOf(targetDate)
    const el = scrollRef.current.children[idx] as HTMLElement | undefined
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [value])

  const monthLabel = (() => {
    const ref = value || minDate
    if (!ref) return ''
    const d = new Date(ref + 'T12:00:00')
    return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
  })()

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-gray-400 capitalize px-0.5">{monthLabel}</p>
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto snap-x snap-mandatory -mx-4 px-4"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {dates.map((date) => {
          const d = new Date(date + 'T12:00:00')
          const isSelected = date === value
          const isToday = date === new Date().toISOString().slice(0, 10)
          return (
            <button
              key={date}
              onClick={() => onChange(date)}
              className={`shrink-0 snap-start w-[3.25rem] h-[4.25rem] flex flex-col items-center justify-center rounded-2xl transition-all active:scale-95 ${
                isSelected ? 'shadow-md' : 'bg-white border border-gray-100 shadow-sm'
              }`}
              style={isSelected ? { backgroundColor: accentColor } : {}}
            >
              <span className={`text-[10px] font-semibold uppercase tracking-wide ${isSelected ? 'text-white/75' : 'text-gray-400'}`}>
                {DAYS[d.getDay()]}
              </span>
              <span className={`text-xl font-bold leading-snug ${isSelected ? 'text-white' : isToday ? '' : 'text-gray-800'}`}
                style={!isSelected && isToday ? { color: accentColor } : {}}>
                {d.getDate()}
              </span>
              {isToday && !isSelected && (
                <span className="w-1 h-1 rounded-full mt-0.5" style={{ backgroundColor: accentColor }} />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
