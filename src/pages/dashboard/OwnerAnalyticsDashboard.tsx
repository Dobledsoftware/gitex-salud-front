import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/hooks/useAuth'
import { useUiStore } from '@/store/uiStore'
import { analyticsService } from '@/services/analytics.service'
import { DateRangePicker, buildRange } from '@/components/ui/DateRangePicker'
import { useT } from '@/i18n/LangContext'
import type { DateRange, InstitucionAnalytics, SerieItem } from '@/types/analytics.types'

function fmtMoney(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
}

function fmtPct(n: number) { return `${n.toFixed(1)}%` }

function fmtDay(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

// ── Mini bar chart ───────────────────────────────────────────────────────────

function TimelineChart({ data, color = 'bg-blue-400', label }: {
  data: SerieItem[]; color?: string; label: string
}) {
  if (!data.length) return null
  const max = Math.max(...data.map(d => d.valor), 1)
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div>
      <div className="flex items-end gap-px overflow-x-auto pb-1" style={{ minHeight: '80px' }}>
        {data.map(d => {
          const h = Math.max((d.valor / max) * 72, d.valor > 0 ? 4 : 0)
          const isToday = d.fecha === today
          return (
            <div key={d.fecha} className="flex flex-col items-center shrink-0" style={{ minWidth: data.length > 30 ? '8px' : '14px' }}>
              <span className="text-[9px] text-gray-400 mb-0.5 leading-none">{d.valor > 0 ? Math.round(d.valor) : ''}</span>
              <div
                title={`${fmtDay(d.fecha)}: ${Math.round(d.valor)}`}
                className={`w-full rounded-t ${isToday ? 'bg-blue-600' : color} transition-all`}
                style={{ height: `${h}px` }}
              />
            </div>
          )
        })}
      </div>
      {data.length <= 35 && (
        <div className="flex gap-px overflow-x-auto">
          {data.map(d => (
            <div key={d.fecha} className="shrink-0 text-[8px] text-gray-400 text-center" style={{ minWidth: data.length > 30 ? '8px' : '14px' }}>
              {new Date(d.fecha + 'T12:00:00').getDate()}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Horizontal status bars ───────────────────────────────────────────────────

function StatusBars({ data }: { data: InstitucionAnalytics }) {
  const t = useT()
  const estados = [
    { key: 'turnos_confirmados',  label: t('analytics.estados.CONFIRMADO'),  color: 'bg-green-400', count: data.turnos_confirmados },
    { key: 'turnos_completados',  label: t('analytics.estados.COMPLETADO'),  color: 'bg-blue-400',  count: data.turnos_completados },
    { key: 'turnos_pendientes',   label: t('analytics.estados.PENDIENTE'),   color: 'bg-amber-400', count: data.turnos_pendientes },
    { key: 'turnos_cancelados',   label: t('analytics.estados.CANCELADO'),   color: 'bg-red-400',   count: data.turnos_cancelados },
    { key: 'turnos_ausentes',     label: t('analytics.estados.AUSENTE'),     color: 'bg-gray-300',  count: data.turnos_ausentes },
  ].filter(e => e.count > 0)

  const total = data.turnos_total || 1

  return (
    <div className="space-y-2.5">
      {estados.map(e => (
        <div key={e.key}>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-gray-600">{e.label}</span>
            <span className="font-medium text-gray-800">{e.count} ({((e.count / total) * 100).toFixed(0)}%)</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${e.color}`} style={{ width: `${(e.count / total) * 100}%` }} />
          </div>
        </div>
      ))}
      {estados.length === 0 && <p className="text-sm text-gray-400 text-center py-4">—</p>}
    </div>
  )
}

// ── Busiest days from timeline ───────────────────────────────────────────────

function BusiestDays({ data }: { data: SerieItem[] }) {
  const t = useT()
  if (!data.length) return <p className="text-sm text-gray-400">{t('analytics.institucion.sinDatos')}</p>

  const byDow: Record<number, number> = {}
  for (const d of data) {
    const dow = new Date(d.fecha + 'T12:00:00').getDay()
    byDow[dow] = (byDow[dow] ?? 0) + d.valor
  }
  const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
  const sorted = Object.entries(byDow)
    .map(([dow, count]) => ({ dow: parseInt(dow), count, label: days[parseInt(dow)] }))
    .sort((a, b) => b.count - a.count)
  const maxCount = Math.max(...sorted.map(d => d.count), 1)

  return (
    <div className="space-y-2">
      {sorted.map(d => (
        <div key={d.dow} className="flex items-center gap-2">
          <span className="text-xs text-gray-500 w-8 shrink-0">{d.label}</span>
          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${(d.count / maxCount) * 100}%` }} />
          </div>
          <span className="text-xs font-medium text-gray-700 w-8 text-right shrink-0">{Math.round(d.count)}</span>
        </div>
      ))}
    </div>
  )
}

// ── Widget wrapper ───────────────────────────────────────────────────────────

function Widget({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 p-5 ${className}`}>
      <h3 className="text-sm font-semibold text-gray-700 mb-4">{title}</h3>
      {children}
    </div>
  )
}

// ── Main dashboard ───────────────────────────────────────────────────────────

export default function OwnerAnalyticsDashboard() {
  const t = useT()
  const { isSuperAdmin, institucionId: authInstId } = useAuth() as any
  const { activeInstitucionId } = useUiStore()
  const institucionId: number | null = isSuperAdmin ? activeInstitucionId : authInstId

  const [range, setRange] = useState<DateRange>(() => buildRange('mes'))

  const { data: rawData, isLoading, isError } = useQuery({
    queryKey: ['analytics-inst', institucionId, range.desde, range.hasta],
    queryFn: () => analyticsService.getInstitucion(institucionId!, range.desde, range.hasta)
      .then(r => r.data.data),
    enabled: !!institucionId,
    staleTime: 60_000,
  })
  const data = rawData ?? null

  if (!institucionId) {
    return <p className="text-center py-16 text-sm text-gray-400">{t('analytics.institucion.noInstitucion')}</p>
  }

  const Skeleton = ({ h = 'h-8' }: { h?: string }) => (
    <div className={`${h} bg-gray-100 rounded animate-pulse`} />
  )

  return (
    <div className="space-y-5">
      {/* Date range picker */}
      <DateRangePicker value={range} onChange={setRange} />

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t('analytics.institucion.turnosTotal'), value: data?.turnos_total, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-100' },
          { label: t('analytics.institucion.cancelados'), value: data ? String(data.turnos_cancelados + data.turnos_ausentes) : null, color: 'text-red-600', bg: 'bg-red-50 border-red-100' },
          { label: t('analytics.institucion.tasaCancelacion'), value: data ? fmtPct(data.tasa_cancelacion) : null, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-100' },
          { label: t('analytics.institucion.personasNuevas'), value: data?.personas_nuevas, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100' },
        ].map(card => (
          <div key={card.label} className={`rounded-xl border p-4 ${card.bg}`}>
            {isLoading
              ? <Skeleton />
              : <p className={`text-2xl font-bold ${card.color}`}>{card.value ?? '—'}</p>
            }
            <p className={`text-xs font-medium mt-1 ${card.color} opacity-80`}>{card.label}</p>
          </div>
        ))}
      </div>

      {/* Estado + Caja */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Widget title={t('analytics.institucion.distribucionEstado')}>
          {isLoading ? <Skeleton h="h-24" /> : isError || !data ? (
            <p className="text-sm text-gray-400">{t('analytics.institucion.sinDatos')}</p>
          ) : <StatusBars data={data} />}
        </Widget>

        <Widget title={t('analytics.institucion.cajaTitle')}>
          {isLoading ? <Skeleton h="h-24" /> : !data || data.ingreso_caja === 0 && data.egreso_caja === 0 ? (
            <p className="text-sm text-gray-400">{t('analytics.institucion.sinDatos')}</p>
          ) : (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">{t('analytics.institucion.ingresoCaja')}</span>
                <span className="font-semibold text-green-600">{fmtMoney(data.ingreso_caja)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">{t('analytics.institucion.egresoCaja')}</span>
                <span className="font-semibold text-red-500">{fmtMoney(data.egreso_caja)}</span>
              </div>
              <div className="flex justify-between items-center border-t pt-2">
                <span className="text-sm font-semibold text-gray-700">{t('analytics.institucion.balanceCaja')}</span>
                <span className={`text-lg font-bold ${data.balance_caja >= 0 ? 'text-blue-700' : 'text-orange-600'}`}>
                  {fmtMoney(data.balance_caja)}
                </span>
              </div>
              {data.ingresos_caja_por_dia.length > 0 && (
                <TimelineChart data={data.ingresos_caja_por_dia} color="bg-green-400" label={t('analytics.institucion.ingresoCaja')} />
              )}
            </div>
          )}
        </Widget>
      </div>

      {/* Timeline de turnos */}
      <Widget title={t('analytics.institucion.timelineTitle')}>
        {isLoading ? <Skeleton h="h-20" /> : !data || !data.turnos_por_dia.length ? (
          <p className="text-sm text-gray-400">{t('analytics.institucion.sinDatos')}</p>
        ) : (
          <TimelineChart data={data.turnos_por_dia} color="bg-blue-300" label={t('analytics.institucion.turnosTotal')} />
        )}
      </Widget>

      {/* Días más activos */}
      <Widget title={t('analytics.institucion.diasActividad')}>
        {isLoading ? <Skeleton h="h-24" /> : (
          <BusiestDays data={data?.turnos_por_dia ?? []} />
        )}
      </Widget>

      {/* Logins / sesiones */}
      <Widget title={t('analytics.institucion.loginsTitle')}>
        {isLoading ? <Skeleton h="h-24" /> : !data ? null : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-blue-50 border border-blue-100 p-3 text-center">
                <p className="text-2xl font-bold text-blue-700">{data.logins_exitosos}</p>
                <p className="text-xs text-blue-500 mt-0.5">{t('analytics.institucion.loginsExitosos')}</p>
              </div>
              <div className={`rounded-lg border p-3 text-center ${data.logins_fallidos > 0 ? 'bg-red-50 border-red-100' : 'bg-gray-50 border-gray-100'}`}>
                <p className={`text-2xl font-bold ${data.logins_fallidos > 0 ? 'text-red-600' : 'text-gray-400'}`}>{data.logins_fallidos}</p>
                <p className={`text-xs mt-0.5 ${data.logins_fallidos > 0 ? 'text-red-500' : 'text-gray-400'}`}>{t('analytics.institucion.loginsFallidos')}</p>
              </div>
              <div className="rounded-lg bg-emerald-50 border border-emerald-100 p-3 text-center">
                <p className="text-2xl font-bold text-emerald-700">{data.usuarios_activos}</p>
                <p className="text-xs text-emerald-500 mt-0.5">{t('analytics.institucion.usuariosActivos')}</p>
              </div>
            </div>
            {data.logins_por_dia.length > 0 && (
              <div>
                <p className="text-xs text-gray-400 mb-2">{t('analytics.institucion.loginsPorDia')}</p>
                <TimelineChart data={data.logins_por_dia} color="bg-blue-300" label={t('analytics.institucion.loginsExitosos')} />
              </div>
            )}
          </div>
        )}
      </Widget>
    </div>
  )
}
