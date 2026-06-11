import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { agendaService } from '@/services/agenda.service'
import { turnoService } from '@/services/turno.service'
import { cajaService } from '@/services/caja.service'
import { useAuth } from '@/hooks/useAuth'
import { useUiStore } from '@/store/uiStore'
import { useT } from '@/i18n/LangContext'
import type { EstadoTurno, Turno } from '@/types/entities.types'

function isoDate(d: Date) { return d.toISOString().slice(0, 10) }

function fmtMoney(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
}

function fmtHora(dt: string) {
  return new Date(dt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function estadoBadge(estado: EstadoTurno) {
  const map: Record<EstadoTurno, string> = {
    CONFIRMADO:     'bg-green-100 text-green-700',
    PENDIENTE:      'bg-yellow-100 text-yellow-700',
    PENDIENTE_PAGO: 'bg-amber-100 text-amber-700',
    COMPLETADO:     'bg-blue-100 text-blue-700',
    CANCELADO:      'bg-gray-100 text-gray-500',
    AUSENTE:        'bg-red-100 text-red-600',
    REPROGRAMADO:   'bg-purple-100 text-purple-700',
  }
  return map[estado] ?? 'bg-gray-100 text-gray-500'
}

function getWeekDates(): string[] {
  const today = new Date()
  const dow = today.getDay()
  const diff = dow === 0 ? -6 : 1 - dow
  const mon = new Date(today)
  mon.setDate(today.getDate() + diff)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon)
    d.setDate(mon.getDate() + i)
    return isoDate(d)
  })
}

export default function OwnerDashboard() {
  const t = useT()
  const { isSuperAdmin, institucionId: authInstId, modulo_caja } = useAuth() as any
  const { activeInstitucionId } = useUiStore()

  const institucionId: number | null = isSuperAdmin ? activeInstitucionId : authInstId

  const today = isoDate(new Date())
  const monthStart = `${today.slice(0, 7)}-01`
  const weekDates = useMemo(() => getWeekDates(), [today])
  const weekStart = weekDates[0]
  const weekEnd = weekDates[6]

  const { data: instData } = useQuery({
    queryKey: ['institucion', institucionId],
    queryFn: () => agendaService.getByInstitucion(institucionId!),
    enabled: !!institucionId,
    staleTime: 60_000,
  })
  const agendas = (instData?.data?.data ?? []).filter(a => a.activo)

  const agendaIds = agendas.map(a => a.id_agenda)
  const queryKey = agendaIds.join(',')

  const { data: turnosHoyData } = useQuery({
    queryKey: ['dash-turnos-hoy', queryKey, today],
    queryFn: () =>
      Promise.all(
        agendas.map(ag => turnoService.getByRango(ag.id_agenda, today, today).then(r => r.data?.data ?? []))
      ).then(res => res.flat()),
    enabled: agendas.length > 0,
    staleTime: 30_000,
  })
  const turnosHoy: Turno[] = turnosHoyData ?? []

  const { data: turnosSemData } = useQuery({
    queryKey: ['dash-turnos-sem', queryKey, weekStart, weekEnd],
    queryFn: () =>
      Promise.all(
        agendas.map(ag => turnoService.getByRango(ag.id_agenda, weekStart, weekEnd).then(r => r.data?.data ?? []))
      ).then(res => res.flat()),
    enabled: agendas.length > 0,
    staleTime: 60_000,
  })
  const turnosSem: Turno[] = turnosSemData ?? []

  const { data: cajaData } = useQuery({
    queryKey: ['caja', institucionId],
    queryFn: () => cajaService.getByInstitucion(institucionId!).then(r => r.data.data ?? null).catch(() => null),
    enabled: !!institucionId,
    staleTime: 60_000,
  })
  const caja = cajaData ?? null

  const { data: balanceData } = useQuery({
    queryKey: ['caja-balance-dash', caja?.id_caja, monthStart, today],
    queryFn: () => cajaService.getBalance(caja!.id_caja, { desde: monthStart, hasta: today }).then(r => r.data.data),
    enabled: !!caja,
    staleTime: 60_000,
  })
  const balanceMes = balanceData ?? null

  // Stats
  const turnosSemActivos = turnosSem.filter(t => !['CANCELADO', 'AUSENTE'].includes(t.estado)).length
  const confirmadosHoy   = turnosHoy.filter(t => t.estado === 'CONFIRMADO').length
  const pendientesHoy    = turnosHoy.filter(t => ['PENDIENTE', 'PENDIENTE_PAGO'].includes(t.estado)).length

  // Turnos de hoy ordenados por hora (solo los no cancelados)
  const turnosOrdenados = useMemo(() =>
    [...turnosHoy]
      .filter(t => !['CANCELADO', 'AUSENTE'].includes(t.estado))
      .sort((a, b) => a.fecha_hora_inicio.localeCompare(b.fecha_hora_inicio)),
    [turnosHoy]
  )

  // Próximos: los de ahora en adelante
  const nowIso = new Date().toISOString()
  const proximos = turnosOrdenados.filter(t => t.fecha_hora_fin >= nowIso)
  const mostrarTurnos = proximos.length > 0 ? proximos.slice(0, 8) : turnosOrdenados.slice(-4)

  // Semana: count por día (no cancelados)
  const countPorDia = useMemo(() => {
    const m: Record<string, number> = {}
    for (const t of turnosSem) {
      if (['CANCELADO', 'AUSENTE'].includes(t.estado)) continue
      const day = t.fecha_hora_inicio.slice(0, 10)
      m[day] = (m[day] ?? 0) + 1
    }
    return m
  }, [turnosSem])

  // Por agenda: count hoy
  const countPorAgenda = useMemo(() => {
    const m: Record<number, number> = {}
    for (const t of turnosHoy.filter(x => !['CANCELADO', 'AUSENTE'].includes(x.estado))) {
      m[t.id_agenda] = (m[t.id_agenda] ?? 0) + 1
    }
    return m
  }, [turnosHoy])

  const calDays = t('dashboard.owner.calDays').split(',')
  const maxSem = Math.max(...weekDates.map(d => countPorDia[d] ?? 0), 1)

  if (!institucionId) {
    return (
      <div className="text-center py-20 text-gray-400 text-sm">
        {t('dashboard.owner.sinInstitucion')}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Cards */}
      <div className={`grid gap-4 ${caja ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2 lg:grid-cols-3'}`}>
        {/* Semana — siempre tiene datos si hay actividad */}
        <OwnerCard
          value={turnosSemActivos}
          label={t('dashboard.owner.turnosSemana')}
          color="bg-blue-600"
          textColor="text-white"
        />
        {/* Hoy — operativo */}
        <OwnerCard
          value={confirmadosHoy}
          label={t('dashboard.owner.confirmadosHoy')}
          color="bg-emerald-50 border border-emerald-100"
          textColor="text-emerald-700"
          subColor="text-emerald-500"
        />
        <OwnerCard
          value={pendientesHoy}
          label={t('dashboard.owner.pendientesHoy')}
          color={pendientesHoy > 0 ? 'bg-amber-50 border border-amber-200' : 'bg-gray-50 border border-gray-100'}
          textColor={pendientesHoy > 0 ? 'text-amber-700' : 'text-gray-400'}
          subColor={pendientesHoy > 0 ? 'text-amber-500' : 'text-gray-400'}
        />
        {/* Caja del mes */}
        {caja && (
          <OwnerCard
            value={balanceMes ? fmtMoney(balanceMes.total_ingresos) : '—'}
            label={t('dashboard.owner.ingresoMes')}
            color="bg-violet-50 border border-violet-100"
            textColor="text-violet-700"
            subColor="text-violet-400"
          />
        )}
      </div>

      {/* Middle row: Próximos turnos + Semana */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Próximos turnos — ocupa 2 cols */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-700">{t('dashboard.owner.proximosTurnos')}</h2>
            <Link to="/agendas" className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              {t('dashboard.seeAll')}
            </Link>
          </div>
          {agendas.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">{t('dashboard.owner.sinAgendas')}</p>
          ) : mostrarTurnos.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">{t('dashboard.owner.noProximosTurnos')}</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {mostrarTurnos.map(turno => (
                <div key={turno.id_turno} className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50 transition-colors">
                  <div className="text-center shrink-0 w-12">
                    <p className="text-sm font-bold text-gray-900">{fmtHora(turno.fecha_hora_inicio)}</p>
                    <p className="text-[10px] text-gray-400">{fmtHora(turno.fecha_hora_fin)}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">
                      {turno.nombre_usuario ?? `Turno #${turno.id_turno}`}
                    </p>
                    {turno.nombre_agenda && (
                      <p className="text-xs text-gray-400 truncate">{turno.nombre_agenda}</p>
                    )}
                  </div>
                  <span className={`shrink-0 inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${estadoBadge(turno.estado)}`}>
                    {t(`turnos.status.${turno.estado}` as any)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Semana */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">{t('dashboard.owner.semanaActual')}</h2>
          <div className="flex items-end gap-1.5 h-28">
            {weekDates.map((date, i) => {
              const count = countPorDia[date] ?? 0
              const isToday = date === today
              const isPast = date < today
              const barH = count > 0 ? Math.max((count / maxSem) * 80, 14) : 6
              return (
                <div key={date} className="flex-1 flex flex-col items-center gap-1">
                  {count > 0 && (
                    <span className="text-[10px] text-gray-500 font-medium">{count}</span>
                  )}
                  <div className="w-full flex items-end" style={{ height: '80px' }}>
                    <div
                      className={`w-full rounded-t transition-all ${
                        isToday ? 'bg-blue-500' : isPast ? 'bg-gray-200' : 'bg-blue-200'
                      } ${count === 0 ? 'border-t-2 border-dashed border-gray-200 bg-transparent' : ''}`}
                      style={{ height: `${barH}px` }}
                    />
                  </div>
                  <span className={`text-[10px] font-medium ${isToday ? 'text-blue-600' : 'text-gray-400'}`}>
                    {calDays[i]}
                  </span>
                </div>
              )
            })}
          </div>
          <p className="text-xs text-gray-400 mt-3 text-center">
            {turnosSemActivos} {t('dashboard.owner.turnosCount')}
          </p>
        </div>
      </div>

      {/* Agendas activas */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">{t('dashboard.owner.agendas')}</h2>
          <Link to="/agendas" className="text-xs text-blue-600 hover:text-blue-800 font-medium">
            {t('dashboard.seeAll')}
          </Link>
        </div>
        {agendas.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">{t('dashboard.owner.sinAgendas')}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
            {agendas.map(ag => {
              const count = countPorAgenda[ag.id_agenda] ?? 0
              return (
                <Link
                  key={ag.id_agenda}
                  to={`/agendas/${ag.id_agenda}`}
                  className="px-5 py-4 hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate group-hover:text-blue-600 transition-colors">
                        {ag.nombre}
                      </p>
                      {ag.especialidad && (
                        <p className="text-xs text-gray-400 truncate">{ag.especialidad}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-lg font-bold text-gray-900">{count}</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{t('dashboard.owner.turnosCount')}</p>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function OwnerCard({ value, label, color, textColor, subColor }: {
  value: string | number; label: string
  color: string; textColor: string; subColor?: string
}) {
  return (
    <div className={`rounded-xl p-4 ${color}`}>
      <p className={`text-3xl font-bold ${textColor}`}>{value}</p>
      <p className={`text-xs font-medium mt-1 ${subColor ?? textColor}`}>{label}</p>
    </div>
  )
}
