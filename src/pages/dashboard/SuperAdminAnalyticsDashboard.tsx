import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { analyticsService } from '@/services/analytics.service'
import { DateRangePicker, buildRange } from '@/components/ui/DateRangePicker'
import { useT } from '@/i18n/LangContext'
import type { DateRange, SerieItem } from '@/types/analytics.types'

function fmtMoney(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
}

function Widget({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 p-5 ${className}`}>
      <h3 className="text-sm font-semibold text-gray-700 mb-4">{title}</h3>
      {children}
    </div>
  )
}

function TimelineChart({ data, color = 'bg-blue-400' }: { data: SerieItem[]; color?: string }) {
  if (!data.length) return null
  const max = Math.max(...data.map(d => d.valor), 1)
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="flex items-end gap-px overflow-x-auto" style={{ minHeight: '72px' }}>
      {data.map(d => {
        const h = Math.max((d.valor / max) * 64, d.valor > 0 ? 4 : 0)
        const isToday = d.fecha === today
        return (
          <div
            key={d.fecha}
            title={`${d.fecha}: ${fmtMoney(d.valor)}`}
            className={`shrink-0 rounded-t ${isToday ? 'bg-blue-600' : color} cursor-default`}
            style={{ width: data.length > 60 ? '6px' : '10px', height: `${h}px` }}
          />
        )
      })}
    </div>
  )
}

function PlanBar({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? (count / total) * 100 : 0
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-600">{label}</span>
        <span className="font-medium text-gray-800">{count}</span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }} />
      </div>
    </div>
  )
}

export default function SuperAdminAnalyticsDashboard() {
  const t = useT()
  const [range, setRange] = useState<DateRange>(() => buildRange('mes'))

  const { data: rawData, isLoading } = useQuery({
    queryKey: ['analytics-plataforma', range.desde, range.hasta],
    queryFn: () => analyticsService.getPlataforma(range.desde, range.hasta).then(r => r.data.data),
    staleTime: 60_000,
  })
  const data = rawData ?? null

  const Skeleton = ({ h = 'h-8' }: { h?: string }) => (
    <div className={`${h} bg-gray-100 rounded animate-pulse`} />
  )

  const totalInst = data?.instituciones_activas ?? 0
  const distPlan = data?.distribucion_plan ?? {}

  return (
    <div className="space-y-5">
      {/* Date range picker */}
      <DateRangePicker value={range} onChange={setRange} />

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t('analytics.plataforma.institucionesActivas'), value: data?.instituciones_activas, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-100' },
          { label: t('analytics.plataforma.ingresosPlataforma'), value: data ? fmtMoney(data.ingresos_plataforma) : null, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100' },
          { label: t('analytics.plataforma.balancePlataforma'), value: data ? fmtMoney(data.balance_plataforma) : null, color: (data?.balance_plataforma ?? 0) >= 0 ? 'text-blue-700' : 'text-red-600', bg: 'bg-gray-50 border-gray-100' },
          { label: t('analytics.plataforma.vencidos'), value: data ? `${data.periodos_vencidos} · ${fmtMoney(data.monto_vencido)}` : null, color: data?.periodos_vencidos ? 'text-red-600' : 'text-gray-400', bg: data?.periodos_vencidos ? 'bg-red-50 border-red-100' : 'bg-gray-50 border-gray-100' },
        ].map(card => (
          <div key={card.label} className={`rounded-xl border p-4 ${card.bg}`}>
            {isLoading
              ? <Skeleton />
              : <p className={`text-xl font-bold ${card.color}`}>{card.value ?? '—'}</p>
            }
            <p className={`text-xs font-medium mt-1 ${card.color} opacity-80`}>{card.label}</p>
          </div>
        ))}
      </div>

      {/* Distribución plan + Facturación */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Widget title={t('analytics.plataforma.distribucionPlan')}>
          {isLoading ? <Skeleton h="h-20" /> : (
            <div className="space-y-3">
              <PlanBar label="Gratuito"    count={distPlan['GRATUITO'] ?? 0}    total={totalInst} color="bg-gray-300" />
              <PlanBar label="Mensual"     count={distPlan['MENSUAL'] ?? 0}     total={totalInst} color="bg-blue-400" />
              <PlanBar label="Porcentaje"  count={distPlan['PORCENTAJE'] ?? 0}  total={totalInst} color="bg-purple-400" />
            </div>
          )}
        </Widget>

        <Widget title={t('analytics.plataforma.pendientesCobro')}>
          {isLoading ? <Skeleton h="h-20" /> : !data ? null : (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-2xl font-bold text-amber-600">{data.periodos_pendientes}</p>
                  <p className="text-xs text-gray-400">{t('analytics.plataforma.pendientesCobro')}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-amber-600">{fmtMoney(data.monto_pendiente)}</p>
                  <p className="text-xs text-gray-400">monto total</p>
                </div>
              </div>
              <div className="flex justify-between items-center border-t pt-3">
                <div>
                  <p className="text-2xl font-bold text-red-600">{data.periodos_vencidos}</p>
                  <p className="text-xs text-gray-400">{t('analytics.plataforma.vencidos')}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-red-600">{fmtMoney(data.monto_vencido)}</p>
                  <p className="text-xs text-gray-400">monto total</p>
                </div>
              </div>
            </div>
          )}
        </Widget>
      </div>

      {/* Timeline ingresos */}
      <Widget title={t('analytics.plataforma.timelineTitle')}>
        {isLoading ? <Skeleton h="h-20" /> : !data || !data.ingresos_por_dia.length ? (
          <p className="text-sm text-gray-400">{t('analytics.plataforma.sinDatos')}</p>
        ) : (
          <TimelineChart data={data.ingresos_por_dia} color="bg-emerald-400" />
        )}
      </Widget>

      {/* Monitoreo de sesiones */}
      <Widget title={t('analytics.plataforma.loginsTitle')}>
        {isLoading ? <Skeleton h="h-32" /> : !data ? null : (
          <div className="space-y-4">
            {/* KPIs de sesión */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: t('analytics.plataforma.loginsTotales'),    value: data.logins_totales,        color: 'text-blue-700',   bg: 'bg-blue-50 border-blue-100' },
                { label: t('analytics.plataforma.loginsFallidos'),   value: data.logins_fallidos_totales, color: data.logins_fallidos_totales > 0 ? 'text-red-600' : 'text-gray-400', bg: data.logins_fallidos_totales > 0 ? 'bg-red-50 border-red-100' : 'bg-gray-50 border-gray-100' },
                { label: t('analytics.plataforma.tasaFallo'),        value: `${data.tasa_fallo_logins}%`, color: data.tasa_fallo_logins > 20 ? 'text-red-600' : 'text-gray-600', bg: 'bg-gray-50 border-gray-100' },
                { label: t('analytics.plataforma.loginsUltimaHora'), value: data.logins_ultima_hora,    color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-100' },
                { label: t('analytics.plataforma.promedioMinuto'),   value: `${data.logins_promedio_por_minuto.toFixed(3)}/min`, color: 'text-gray-600', bg: 'bg-gray-50 border-gray-100' },
              ].map(card => (
                <div key={card.label} className={`rounded-lg border p-3 text-center ${card.bg}`}>
                  <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
                  <p className={`text-[10px] font-medium mt-0.5 ${card.color} opacity-80`}>{card.label}</p>
                </div>
              ))}
            </div>

            {/* Timeline logins */}
            {data.logins_por_dia.length > 0 && (
              <TimelineChart data={data.logins_por_dia} color="bg-blue-300" />
            )}
          </div>
        )}
      </Widget>

      {/* Ranking de actividad por institución */}
      <Widget title={t('analytics.plataforma.rankingTitle')}>
        {isLoading ? <Skeleton h="h-32" /> : !data || !data.logins_por_institucion.length ? (
          <p className="text-sm text-gray-400">{t('analytics.plataforma.sinDatos')}</p>
        ) : (
          <div className="space-y-2.5">
            {(() => {
              const max = Math.max(...data.logins_por_institucion.map(i => i.logins), 1)
              return data.logins_por_institucion.map((inst, idx) => (
                <div key={inst.id_institucion} className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 w-5 text-right shrink-0">#{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="text-xs font-medium text-gray-700 truncate">{inst.nombre}</span>
                      <span className="text-xs font-bold text-gray-900 ml-2 shrink-0">{inst.logins}</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-400 rounded-full"
                        style={{ width: `${(inst.logins / max) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            })()}
          </div>
        )}
      </Widget>
    </div>
  )
}
