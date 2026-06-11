import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Building2, TrendingUp, AlertTriangle, Clock } from 'lucide-react'
import { institucionService } from '@/services/institucion.service'
import { cajaPlatformaService } from '@/services/cajaPlatforma.service'
import { facturacionService } from '@/services/facturacion.service'
import { sistemaService } from '@/services/sistema.service'
import { useT } from '@/i18n/LangContext'
import type { PeriodoFacturacion, SchedulerEstado } from '@/types/entities.types'

function isoDate(d: Date) { return d.toISOString().slice(0, 10) }

function fmtMoney(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
}

function fmtDate(s: string) {
  return new Date(s + 'T12:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function diasDesde(fecha: string): number {
  const d = new Date(fecha + 'T12:00:00')
  const hoy = new Date()
  return Math.floor((hoy.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
}

export default function SuperAdminDashboard() {
  const t = useT()

  const today = isoDate(new Date())
  const monthStart = `${today.slice(0, 7)}-01`

  const { data: instData } = useQuery({
    queryKey: ['instituciones-publicas'],
    queryFn: () => institucionService.getAll(),
    staleTime: 60_000,
  })
  const instituciones = instData?.data?.data ?? []
  const activas = instituciones.filter(i => i.activo)

  const { data: balanceData } = useQuery({
    queryKey: ['plataforma-balance-dash', monthStart, today],
    queryFn: () => cajaPlatformaService.getBalance({ desde: monthStart, hasta: today }),
    staleTime: 30_000,
  })
  const balance = balanceData?.data?.data

  const { data: pendientesData } = useQuery({
    queryKey: ['facturacion-dash-pendientes'],
    queryFn: () => facturacionService.getPeriodos({ estado: 'PENDIENTE', page: 0, size: 500 }),
    staleTime: 60_000,
  })
  const pendientes: PeriodoFacturacion[] = pendientesData?.data?.data?.content ?? []

  const { data: vencidosData } = useQuery({
    queryKey: ['facturacion-dash-vencidos'],
    queryFn: () => facturacionService.getPeriodos({ estado: 'VENCIDO', page: 0, size: 500 }),
    staleTime: 60_000,
  })
  const vencidos: PeriodoFacturacion[] = vencidosData?.data?.data?.content ?? []

  const { data: schedulersData } = useQuery({
    queryKey: ['sistema-schedulers'],
    queryFn: () => sistemaService.getSchedulers(),
    staleTime: 30_000,
  })
  const schedulers: SchedulerEstado[] = schedulersData?.data?.data ?? []

  const totalPendiente = pendientes.reduce((s, p) => s + p.monto_calculado, 0)
  const totalVencido = vencidos.reduce((s, p) => s + p.monto_calculado, 0)

  const planDist = useMemo(() => {
    const g = activas.filter(i => i.plan_tipo === 'GRATUITO').length
    const m = activas.filter(i => i.plan_tipo === 'MENSUAL')
    const p = activas.filter(i => i.plan_tipo === 'PORCENTAJE').length
    const mTotal = m.reduce((s, i) => s + (i.plan_valor ?? 0), 0)
    return { gratuito: g, mensual: m.length, mensualTotal: mTotal, porcentaje: p }
  }, [activas])

  // Top 5 overdue grouped by institution
  const vencidosPorInst = useMemo(() => {
    const map: Record<number, { nombre: string; count: number; total: number; maxFecha: string }> = {}
    for (const p of vencidos) {
      if (!map[p.id_institucion]) map[p.id_institucion] = { nombre: p.nombre_institucion, count: 0, total: 0, maxFecha: p.fecha_vencimiento ?? '' }
      map[p.id_institucion].count++
      map[p.id_institucion].total += p.monto_calculado
      if ((p.fecha_vencimiento ?? '') < map[p.id_institucion].maxFecha || !map[p.id_institucion].maxFecha)
        map[p.id_institucion].maxFecha = p.fecha_vencimiento ?? ''
    }
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 5)
  }, [vencidos])

  const schedulersActivos = schedulers.filter(s => s.activo).length

  return (
    <div className="space-y-6">
      {/* Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Building2 className="w-5 h-5" />}
          label={t('dashboard.admin.institucionesActivas')}
          value={activas.length}
          sub={`${instituciones.length} ${t('dashboard.admin.institucionesTotal')}`}
          color="bg-blue-500"
          href="/admin/instituciones"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          label={t('dashboard.admin.balanceMes')}
          value={balance ? fmtMoney(balance.balance) : '—'}
          sub={balance ? `${fmtMoney(balance.total_ingresos)} ingresado` : ''}
          color={(balance?.balance ?? 0) >= 0 ? 'bg-emerald-500' : 'bg-red-500'}
          href="/admin/plataforma/caja"
          valueColor={(balance?.balance ?? 0) >= 0 ? '' : 'text-red-600'}
        />
        <StatCard
          icon={<Clock className="w-5 h-5" />}
          label={t('dashboard.admin.pendientesCobro')}
          value={pendientes.length > 0 ? fmtMoney(totalPendiente) : '—'}
          sub={pendientes.length > 0
            ? `${pendientes.length} ${pendientes.length === 1 ? t('dashboard.admin.periodo') : t('dashboard.admin.periodos')}`
            : '—'}
          color="bg-amber-500"
          href="/admin/plataforma/caja"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label={t('dashboard.admin.vencidos')}
          value={vencidos.length > 0 ? fmtMoney(totalVencido) : '—'}
          sub={vencidos.length > 0
            ? `${vencidos.length} ${vencidos.length === 1 ? t('dashboard.admin.periodo') : t('dashboard.admin.periodos')}`
            : '—'}
          color={vencidos.length > 0 ? 'bg-red-500' : 'bg-gray-400'}
          href="/admin/plataforma/caja"
        />
      </div>

      {/* Middle row: Plan distribution + System status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Plan distribution */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">{t('dashboard.admin.porPlan')}</h2>
          <div className="space-y-3">
            <PlanBar
              label={t('dashboard.admin.planGratuito')}
              count={planDist.gratuito}
              total={activas.length}
              color="bg-gray-300"
              textColor="text-gray-600"
              sub={`${planDist.gratuito} ${t('dashboard.admin.institucionesTotal')}`}
            />
            <PlanBar
              label={t('dashboard.admin.planMensual')}
              count={planDist.mensual}
              total={activas.length}
              color="bg-blue-400"
              textColor="text-blue-700"
              sub={planDist.mensual > 0 ? `${planDist.mensual} inst. · ${fmtMoney(planDist.mensualTotal)}/mes` : `${planDist.mensual} ${t('dashboard.admin.institucionesTotal')}`}
            />
            <PlanBar
              label={t('dashboard.admin.planPorcentaje')}
              count={planDist.porcentaje}
              total={activas.length}
              color="bg-purple-400"
              textColor="text-purple-700"
              sub={`${planDist.porcentaje} ${t('dashboard.admin.institucionesTotal')}`}
            />
          </div>
        </div>

        {/* Schedulers */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">{t('dashboard.admin.sistemaEstado')}</h2>
          {schedulers.length === 0 ? (
            <p className="text-sm text-gray-400">{t('dashboard.admin.loading')}</p>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                  <span className="text-sm text-gray-600">
                    <span className="font-semibold text-gray-900">{schedulersActivos}</span> {t('dashboard.admin.schedulersActivos')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-gray-300 inline-block" />
                  <span className="text-sm text-gray-600">
                    <span className="font-semibold text-gray-900">{schedulers.length - schedulersActivos}</span> {t('dashboard.admin.schedulersPausados')}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-gray-50">
                {schedulers.map(s => (
                  <div key={s.nombre} className="flex items-center justify-between py-2">
                    <div>
                      <p className="text-sm text-gray-700">{s.descripcion}</p>
                      <p className="text-xs text-gray-400 font-mono">{s.nombre} · {s.intervalo}</p>
                    </div>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      s.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {s.activo ? '● Activa' : '○ Pausada'}
                    </span>
                  </div>
                ))}
              </div>
              <Link to="/sistema" className="block text-xs text-blue-600 hover:text-blue-800 font-medium mt-1">
                Ver panel del sistema →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Overdue table */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">{t('dashboard.admin.deudaVencida')}</h2>
          {vencidos.length > 0 && (
            <Link to="/admin/plataforma/caja" className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              {t('dashboard.admin.verFacturacion')}
            </Link>
          )}
        </div>
        {vencidosPorInst.length === 0 ? (
          <p className="px-5 py-8 text-sm text-center text-emerald-600 font-medium">
            {t('dashboard.admin.sinVencidos')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">Institución</th>
                  <th className="px-5 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase">Períodos</th>
                  <th className="px-5 py-2.5 text-right text-xs font-semibold text-gray-500 uppercase">{t('dashboard.admin.totalDeuda')}</th>
                  <th className="px-5 py-2.5 text-right text-xs font-semibold text-gray-500 uppercase hidden sm:table-cell">Vencimiento más antiguo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {vencidosPorInst.map(inst => (
                  <tr key={inst.nombre} className="hover:bg-red-50 transition-colors">
                    <td className="px-5 py-3 font-medium text-gray-800">{inst.nombre}</td>
                    <td className="px-5 py-3 text-center">
                      <span className="inline-flex items-center justify-center w-6 h-6 bg-red-100 text-red-700 rounded-full text-xs font-bold">
                        {inst.count}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-red-600">{fmtMoney(inst.total)}</td>
                    <td className="px-5 py-3 text-right text-gray-400 text-xs hidden sm:table-cell">
                      {inst.maxFecha ? `${fmtDate(inst.maxFecha)} (hace ${diasDesde(inst.maxFecha)} días)` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              {vencidosPorInst.length > 0 && (
                <tfoot className="border-t-2 border-gray-200 bg-gray-50">
                  <tr>
                    <td colSpan={2} className="px-5 py-2.5 text-xs font-bold text-gray-500 uppercase">{t('dashboard.admin.totalDeuda')}</td>
                    <td className="px-5 py-2.5 text-right font-bold text-red-600">{fmtMoney(totalVencido)}</td>
                    <td className="hidden sm:table-cell" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({
  icon, label, value, sub, color, href, valueColor,
}: {
  icon: React.ReactNode
  label: string
  value: string | number
  sub?: string
  color: string
  href?: string
  valueColor?: string
}) {
  const inner = (
    <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-center gap-2 mb-3">
        <div className={`p-1.5 rounded-lg text-white ${color}`}>{icon}</div>
        <p className="text-xs text-gray-500 font-medium">{label}</p>
      </div>
      <p className={`text-2xl font-bold ${valueColor ?? 'text-gray-900'}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  )
  return href ? <Link to={href}>{inner}</Link> : inner
}

function PlanBar({ label, count, total, color, textColor, sub }: {
  label: string; count: number; total: number
  color: string; textColor: string; sub: string
}) {
  const pct = total > 0 ? (count / total) * 100 : 0
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className={`text-sm font-medium ${textColor}`}>{label}</span>
        <span className="text-xs text-gray-400">{sub}</span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }} />
      </div>
    </div>
  )
}
