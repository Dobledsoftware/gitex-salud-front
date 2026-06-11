import { useState, useMemo, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { cajaPlatformaService } from '@/services/cajaPlatforma.service'
import { facturacionService } from '@/services/facturacion.service'
import { institucionService } from '@/services/institucion.service'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { useT } from '@/i18n/LangContext'
import type { ConceptoPlatforma, EstadoPeriodo, Institucion, MovimientoPlatforma, PeriodoFacturacion, PlanTipo, TipoMovimiento } from '@/types/entities.types'

type TabKey = 'movimientos' | 'resumen' | 'facturacion'
type PeriodoTipo = 'mes' | 'anio' | 'libre'

const TIPOS: TipoMovimiento[] = ['INGRESO', 'EGRESO']
const CONCEPTOS: ConceptoPlatforma[] = ['PLAN_MENSUAL', 'COMISION', 'GASTO_PLATAFORMA', 'OTRO']

function isoDate(d: Date) { return d.toISOString().slice(0, 10) }

function getMonthRange(ref: Date) {
  const first = new Date(ref.getFullYear(), ref.getMonth(), 1)
  const last  = new Date(ref.getFullYear(), ref.getMonth() + 1, 0)
  return { desde: isoDate(first), hasta: isoDate(last) }
}

function fmtBalance(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(n)
}

function fmtDate(s: string) {
  return new Date(s + 'T12:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function FactInfoTooltip({ text }: { text: string }) {
  return (
    <span className="relative inline-flex items-center group">
      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-gray-300 text-gray-400 text-[10px] font-bold leading-none cursor-default select-none hover:border-blue-400 hover:text-blue-500 transition-colors">
        i
      </span>
      <span className="absolute z-50 left-0 top-6 w-72 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs text-gray-600 shadow-lg leading-relaxed opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-150">
        {text}
      </span>
    </span>
  )
}

export default function CajaPlatformaPage() {
  const t = useT()
  const qc = useQueryClient()

  const [tab, setTab] = useState<TabKey>('movimientos')
  const [periodo, setPeriodo] = useState<PeriodoTipo>('mes')
  const [periodoRef, setPeriodoRef] = useState(new Date())
  const [libreDesde, setLibreDesde] = useState('')
  const [libreHasta, setLibreHasta] = useState('')

  const [filterTipo, setFilterTipo] = useState('')
  const [filterConcepto, setFilterConcepto] = useState('')
  const [filterInstitucion, setFilterInstitucion] = useState<number | ''>('')
  const [currentPage, setCurrentPage] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)

  // Facturación tab state
  const [factFilterEstado, setFactFilterEstado] = useState('')
  const [factFilterInstitucion, setFactFilterInstitucion] = useState<number | ''>('')
  const [expandedInst, setExpandedInst] = useState<Set<number>>(new Set())
  const [confirmManualId, setConfirmManualId] = useState<PeriodoFacturacion | null>(null)
  const [generateModal, setGenerateModal] = useState(false)
  const [generateInst, setGenerateInst] = useState<number | ''>('')
  const [generateAnio, setGenerateAnio] = useState(new Date().getFullYear())
  const [generateMes, setGenerateMes] = useState(new Date().getMonth() + 1)

  const [form, setForm] = useState({
    tipo: '',
    concepto: '',
    monto: '',
    descripcion: '',
    fecha: isoDate(new Date()),
    id_institucion: '' as number | '',
  })

  const { desde, hasta } = (() => {
    if (periodo === 'mes') return getMonthRange(periodoRef)
    if (periodo === 'anio') return { desde: `${periodoRef.getFullYear()}-01-01`, hasta: `${periodoRef.getFullYear()}-12-31` }
    return { desde: libreDesde || undefined, hasta: libreHasta || undefined }
  })()

  const periodoLabel = (() => {
    if (periodo === 'mes') return periodoRef.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
    if (periodo === 'anio') return String(periodoRef.getFullYear())
    return ''
  })()

  function navigate(dir: -1 | 1) {
    const next = new Date(periodoRef)
    if (periodo === 'mes') next.setMonth(periodoRef.getMonth() + dir)
    else if (periodo === 'anio') next.setFullYear(periodoRef.getFullYear() + dir)
    setPeriodoRef(next)
    setCurrentPage(0)
  }

  const { data: instData } = useQuery({
    queryKey: ['instituciones-publicas'],
    queryFn: () => institucionService.getAll(),
    staleTime: 60_000,
  })
  const instituciones: Institucion[] = instData?.data?.data ?? []

  const { data: balanceData } = useQuery({
    queryKey: ['plataforma-balance', desde, hasta],
    queryFn: () => cajaPlatformaService.getBalance({ desde, hasta }),
  })
  const balance = balanceData?.data?.data

  const { data: movData, isLoading: movLoading } = useQuery({
    queryKey: ['plataforma-movimientos', desde, hasta, filterTipo, filterConcepto, filterInstitucion, currentPage],
    queryFn: () => cajaPlatformaService.getMovimientos({
      desde, hasta,
      tipo: filterTipo || undefined,
      concepto: filterConcepto || undefined,
      id_institucion: filterInstitucion || undefined,
      page: currentPage,
      size: 20,
    }),
    enabled: tab === 'movimientos',
  })
  const movPage = movData?.data?.data
  const movimientos: MovimientoPlatforma[] = movPage?.content ?? []
  const totalPages = movPage?.totalPages ?? 1

  const { data: resumenData } = useQuery({
    queryKey: ['plataforma-resumen'],
    queryFn: () => cajaPlatformaService.getResumen(),
    enabled: tab === 'resumen',
    staleTime: 30_000,
  })
  const resumen = resumenData?.data?.data ?? []

  const mutAdd = useMutation({
    mutationFn: () => cajaPlatformaService.addMovimiento({
      tipo: form.tipo,
      concepto: form.concepto,
      monto: parseFloat(form.monto),
      descripcion: form.descripcion || undefined,
      fecha: form.fecha,
      id_institucion: form.id_institucion || undefined,
    }),
    onSuccess: () => {
      toast.success('Movimiento registrado')
      qc.invalidateQueries({ queryKey: ['plataforma-movimientos'] })
      qc.invalidateQueries({ queryKey: ['plataforma-balance'] })
      setModalOpen(false)
      setForm({ tipo: '', concepto: '', monto: '', descripcion: '', fecha: isoDate(new Date()), id_institucion: '' })
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error al guardar'),
  })

  const mutDelete = useMutation({
    mutationFn: (id: number) => cajaPlatformaService.deleteMovimiento(id),
    onSuccess: () => {
      toast.success('Movimiento eliminado')
      qc.invalidateQueries({ queryKey: ['plataforma-movimientos'] })
      qc.invalidateQueries({ queryKey: ['plataforma-balance'] })
      setDeleteId(null)
    },
    onError: () => toast.error('Error al eliminar'),
  })

  const { data: factData, isLoading: factLoading } = useQuery({
    queryKey: ['facturacion-periodos', factFilterEstado, factFilterInstitucion],
    queryFn: () => facturacionService.getPeriodos({
      estado: factFilterEstado || undefined,
      idInstitucion: factFilterInstitucion || undefined,
      page: 0,
      size: 500,
    }),
    enabled: tab === 'facturacion',
  })
  const periodos: PeriodoFacturacion[] = factData?.data?.data?.content ?? []

  type InstGroup = {
    id: number
    nombre: string
    plan: PlanTipo
    periodos: PeriodoFacturacion[]
    pendientes: number
    pagados: number
    vencidos: number
    gratuitos: number
  }
  const instGroups: InstGroup[] = useMemo(() => {
    const map: Record<number, InstGroup> = {}
    for (const p of periodos) {
      if (!map[p.id_institucion]) {
        map[p.id_institucion] = {
          id: p.id_institucion, nombre: p.nombre_institucion, plan: p.plan_tipo,
          periodos: [], pendientes: 0, pagados: 0, vencidos: 0, gratuitos: 0,
        }
      }
      map[p.id_institucion].periodos.push(p)
      if (p.estado === 'PENDIENTE') map[p.id_institucion].pendientes++
      else if (p.estado === 'PAGADO') map[p.id_institucion].pagados++
      else if (p.estado === 'VENCIDO') map[p.id_institucion].vencidos++
      else if (p.estado === 'GRATUITO') map[p.id_institucion].gratuitos++
    }
    return Object.values(map).sort((a, b) => a.nombre.localeCompare(b.nombre))
  }, [periodos])

  // Auto-expand when filtering by institution
  useEffect(() => {
    if (factFilterInstitucion) setExpandedInst(new Set([factFilterInstitucion as number]))
  }, [factFilterInstitucion])

  const mutMarcarPagado = useMutation({
    mutationFn: (id: number) => facturacionService.marcarPagadoManual(id),
    onSuccess: () => {
      toast.success(t('cajaPlatforma.facturacion.paidSuccess'))
      qc.invalidateQueries({ queryKey: ['facturacion-periodos'] })
      setConfirmManualId(null)
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const mutIniciarMP = useMutation({
    mutationFn: (id: number) => facturacionService.iniciarPagoMp(id),
    onSuccess: (res) => {
      const p = res.data.data
      if (p.mp_init_point) {
        toast.success(t('cajaPlatforma.facturacion.mpStarted'))
        window.open(p.mp_init_point, '_blank')
      }
      qc.invalidateQueries({ queryKey: ['facturacion-periodos'] })
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const mutGenerar = useMutation({
    mutationFn: () => facturacionService.generarManual(generateInst as number, generateAnio, generateMes),
    onSuccess: () => {
      toast.success('Período generado')
      qc.invalidateQueries({ queryKey: ['facturacion-periodos'] })
      setGenerateModal(false)
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const formValid = form.tipo && form.concepto && parseFloat(form.monto) > 0

  const planLabel = (p: PlanTipo, valor?: number) => {
    const labels = { GRATUITO: t('instituciones.modulos.planGratuito'), MENSUAL: t('instituciones.modulos.planMensual'), PORCENTAJE: t('instituciones.modulos.planPorcentaje') }
    const base = labels[p] ?? p
    if (p === 'MENSUAL' && valor) return `${base} — ${fmtBalance(valor)}`
    if (p === 'PORCENTAJE' && valor) return `${base} — ${valor}%`
    return base
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('cajaPlatforma.title')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t('cajaPlatforma.subtitle')}</p>
        </div>
        <Button onClick={() => setModalOpen(true)}>{t('cajaPlatforma.nuevoMovimiento')}</Button>
      </div>

      {/* Balance cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl bg-green-50 border border-green-100 px-5 py-4">
          <p className="text-xs text-green-600 font-medium">{t('cajaPlatforma.ingresos')}</p>
          <p className="text-2xl font-bold text-green-700 mt-1">{fmtBalance(balance?.total_ingresos ?? 0)}</p>
        </div>
        <div className="rounded-xl bg-red-50 border border-red-100 px-5 py-4">
          <p className="text-xs text-red-600 font-medium">{t('cajaPlatforma.egresos')}</p>
          <p className="text-2xl font-bold text-red-700 mt-1">{fmtBalance(balance?.total_egresos ?? 0)}</p>
        </div>
        <div className={`rounded-xl border px-5 py-4 ${(balance?.balance ?? 0) >= 0 ? 'bg-blue-50 border-blue-100' : 'bg-orange-50 border-orange-100'}`}>
          <p className={`text-xs font-medium ${(balance?.balance ?? 0) >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>{t('cajaPlatforma.balance')}</p>
          <p className={`text-2xl font-bold mt-1 ${(balance?.balance ?? 0) >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>{fmtBalance(balance?.balance ?? 0)}</p>
        </div>
      </div>

      {/* Period selector */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex rounded-lg border border-gray-200 bg-white overflow-hidden">
          {(['mes', 'anio', 'libre'] as PeriodoTipo[]).map((p) => (
            <button
              key={p}
              onClick={() => { setPeriodo(p); setPeriodoRef(new Date()); setCurrentPage(0) }}
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${periodo === p ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
            >
              {t(`cajaPlatforma.periodos.${p}` as any)}
            </button>
          ))}
        </div>
        {periodo !== 'libre' ? (
          <div className="flex items-center gap-2">
            <button onClick={() => navigate(-1)} className="p-1 rounded hover:bg-gray-100 text-gray-500 text-sm">‹</button>
            <span className="text-sm font-medium text-gray-700 min-w-[120px] text-center capitalize">{periodoLabel}</span>
            <button onClick={() => navigate(1)} className="p-1 rounded hover:bg-gray-100 text-gray-500 text-sm">›</button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input type="date" value={libreDesde} onChange={e => setLibreDesde(e.target.value)}
              className="rounded-lg border border-gray-200 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none" />
            <span className="text-gray-400 text-sm">—</span>
            <input type="date" value={libreHasta} onChange={e => setLibreHasta(e.target.value)}
              className="rounded-lg border border-gray-200 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none" />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {(['movimientos', 'resumen', 'facturacion'] as TabKey[]).map((tk) => (
          <button
            key={tk}
            onClick={() => setTab(tk)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === tk ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            {tk === 'movimientos' ? t('cajaPlatforma.tabMovimientos') : tk === 'resumen' ? t('cajaPlatforma.tabResumen') : t('cajaPlatforma.tabFacturacion')}
          </button>
        ))}
      </div>

      {/* Tab: Movimientos */}
      {tab === 'movimientos' && (
        <div className="space-y-3">
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <select value={filterTipo} onChange={e => { setFilterTipo(e.target.value); setCurrentPage(0) }}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none">
              <option value="">{t('cajaPlatforma.form.selectTipo')}</option>
              {TIPOS.map(t2 => <option key={t2} value={t2}>{t(`cajaPlatforma.tipos.${t2}` as any)}</option>)}
            </select>
            <select value={filterConcepto} onChange={e => { setFilterConcepto(e.target.value); setCurrentPage(0) }}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none">
              <option value="">{t('cajaPlatforma.form.selectConcepto')}</option>
              {CONCEPTOS.map(c => <option key={c} value={c}>{t(`cajaPlatforma.conceptos.${c}` as any)}</option>)}
            </select>
            <select value={filterInstitucion} onChange={e => { setFilterInstitucion(e.target.value ? Number(e.target.value) : ''); setCurrentPage(0) }}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none">
              <option value="">{t('cajaPlatforma.form.selectInstitucion')}</option>
              {instituciones.map(i => <option key={i.id_institucion} value={i.id_institucion}>{i.nombre}</option>)}
            </select>
            {(filterTipo || filterConcepto || filterInstitucion) && (
              <button onClick={() => { setFilterTipo(''); setFilterConcepto(''); setFilterInstitucion(''); setCurrentPage(0) }}
                className="text-xs text-gray-500 hover:text-gray-700 px-2">✕ Limpiar</button>
            )}
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {movLoading ? (
              <div className="flex justify-center py-12">
                <div className="h-7 w-7 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
              </div>
            ) : movimientos.length === 0 ? (
              <p className="text-center text-gray-400 text-sm py-12">{t('cajaPlatforma.empty')}</p>
            ) : (
              <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    {['fecha', 'tipo', 'concepto', 'institucion', 'descripcion', 'monto', 'registradoPor', 'acciones'].map(col => (
                      <th key={col} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        {t(`cajaPlatforma.cols.${col}` as any)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {movimientos.map(mov => (
                    <tr key={mov.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtDate(mov.fecha)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${mov.tipo === 'INGRESO' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {t(`cajaPlatforma.tipos.${mov.tipo}` as any)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{t(`cajaPlatforma.conceptos.${mov.concepto}` as any)}</td>
                      <td className="px-4 py-3 text-gray-600">{mov.nombre_institucion ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500">{mov.descripcion ?? '—'}</td>
                      <td className={`px-4 py-3 font-semibold whitespace-nowrap ${mov.tipo === 'INGRESO' ? 'text-green-700' : 'text-red-700'}`}>
                        {mov.tipo === 'EGRESO' && '−'}{fmtBalance(mov.monto)}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{mov.username_registro ?? '—'}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => setDeleteId(mov.id)}
                          className="text-red-500 hover:text-red-700 text-xs font-medium transition-colors">
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 text-sm text-gray-600">
              <button disabled={currentPage === 0} onClick={() => setCurrentPage(p => p - 1)}
                className="px-3 py-1 rounded border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors">
                {t('cajaPlatforma.pagination.prev')}
              </button>
              <span>{t('cajaPlatforma.pagination.page')} {currentPage + 1} {t('cajaPlatforma.pagination.of')} {totalPages}</span>
              <button disabled={currentPage >= totalPages - 1} onClick={() => setCurrentPage(p => p + 1)}
                className="px-3 py-1 rounded border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors">
                {t('cajaPlatforma.pagination.next')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab: Resumen */}
      {tab === 'resumen' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('cajaPlatforma.resumen.institucion')}</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('cajaPlatforma.resumen.plan')}</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('cajaPlatforma.resumen.valor')}</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-blue-600 uppercase tracking-wide">{t('cajaPlatforma.resumen.totalMes')}</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-indigo-600 uppercase tracking-wide">{t('cajaPlatforma.resumen.totalAnio')}</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('cajaPlatforma.resumen.totalCobrado')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {resumen.map(r => (
                <tr key={r.id_institucion} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800">{r.nombre_institucion}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${r.plan_tipo === 'GRATUITO' ? 'bg-gray-100 text-gray-600' : r.plan_tipo === 'MENSUAL' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                      {t(`cajaPlatforma.planes.${r.plan_tipo}` as any)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.plan_tipo === 'MENSUAL' && r.plan_valor ? fmtBalance(r.plan_valor) : r.plan_tipo === 'PORCENTAJE' && r.plan_valor ? `${r.plan_valor}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-blue-700">{fmtBalance(r.total_mes ?? 0)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-indigo-700">{fmtBalance(r.total_anio ?? 0)}</td>
                  <td className="px-4 py-3 text-right font-medium text-gray-600">{fmtBalance(r.total_cobrado ?? 0)}</td>
                </tr>
              ))}
            </tbody>
            {resumen.length > 0 && (
              <tfoot className="border-t-2 border-gray-200 bg-gray-50">
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">{t('cajaPlatforma.resumen.totales')}</td>
                  <td className="px-4 py-3 text-right font-bold text-blue-700">
                    {fmtBalance(resumen.reduce((s, r) => s + (r.total_mes ?? 0), 0))}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-indigo-700">
                    {fmtBalance(resumen.reduce((s, r) => s + (r.total_anio ?? 0), 0))}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-gray-700">
                    {fmtBalance(resumen.reduce((s, r) => s + (r.total_cobrado ?? 0), 0))}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
          </div>
        </div>
      )}

      {/* Tab: Facturación */}
      {tab === 'facturacion' && (
        <div className="space-y-3">
          {/* Header */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-gray-700">{t('cajaPlatforma.tabFacturacion')}</h2>
              <FactInfoTooltip text={t('cajaPlatforma.facturacion.tooltip')} />
            </div>
            {instGroups.length > 0 && (
              <div className="flex gap-2">
                <button
                  onClick={() => setExpandedInst(new Set(instGroups.map(g => g.id)))}
                  className="text-xs text-blue-600 hover:text-blue-800 transition-colors"
                >
                  {t('cajaPlatforma.facturacion.expandAll')}
                </button>
                <span className="text-gray-300 text-xs">|</span>
                <button
                  onClick={() => setExpandedInst(new Set())}
                  className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
                >
                  {t('cajaPlatforma.facturacion.collapseAll')}
                </button>
              </div>
            )}
          </div>

          {/* Filter bar */}
          <div className="flex flex-wrap gap-2 items-center">
            <select value={factFilterEstado} onChange={e => setFactFilterEstado(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none">
              <option value="">{t('cajaPlatforma.facturacion.filterEstado')}</option>
              {(['PENDIENTE', 'PAGADO', 'VENCIDO', 'GRATUITO'] as EstadoPeriodo[]).map(e => (
                <option key={e} value={e}>{t(`cajaPlatforma.facturacion.estados.${e}` as any)}</option>
              ))}
            </select>
            <select value={factFilterInstitucion} onChange={e => setFactFilterInstitucion(e.target.value ? Number(e.target.value) : '')}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none">
              <option value="">{t('cajaPlatforma.facturacion.filterInstitucion')}</option>
              {instituciones.map(i => <option key={i.id_institucion} value={i.id_institucion}>{i.nombre}</option>)}
            </select>
            {(factFilterEstado || factFilterInstitucion) && (
              <button onClick={() => { setFactFilterEstado(''); setFactFilterInstitucion('') }}
                className="text-xs text-gray-500 hover:text-gray-700 px-2">✕ Limpiar</button>
            )}
            <div className="ml-auto">
              <Button size="sm" onClick={() => setGenerateModal(true)}>{t('cajaPlatforma.facturacion.actions.generarManual')}</Button>
            </div>
          </div>

          {/* Grouped by institution */}
          {factLoading ? (
            <div className="flex justify-center py-12">
              <div className="h-7 w-7 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
            </div>
          ) : instGroups.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 py-12 text-center text-sm text-gray-400">
              {t('cajaPlatforma.facturacion.empty')}
            </div>
          ) : (
            <div className="space-y-2">
              {instGroups.map(group => {
                const isExpanded = expandedInst.has(group.id)
                return (
                  <div key={group.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    {/* Institution header — always visible */}
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                      onClick={() => setExpandedInst(prev => {
                        const next = new Set(prev)
                        if (next.has(group.id)) next.delete(group.id)
                        else next.add(group.id)
                        return next
                      })}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-gray-800 text-sm truncate">{group.nombre}</span>
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${group.plan === 'GRATUITO' ? 'bg-gray-100 text-gray-600' : group.plan === 'MENSUAL' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                            {t(`cajaPlatforma.planes.${group.plan}` as any)}
                          </span>
                        </div>
                        <div className="flex gap-1.5 mt-1 flex-wrap">
                          {group.vencidos > 0 && (
                            <span className="inline-flex text-xs font-medium text-red-700 bg-red-50 rounded-full px-2 py-0.5">
                              {group.vencidos} {t('cajaPlatforma.facturacion.estados.VENCIDO')}
                            </span>
                          )}
                          {group.pendientes > 0 && (
                            <span className="inline-flex text-xs font-medium text-yellow-700 bg-yellow-50 rounded-full px-2 py-0.5">
                              {group.pendientes} {t('cajaPlatforma.facturacion.estados.PENDIENTE')}
                            </span>
                          )}
                          {group.pagados > 0 && (
                            <span className="inline-flex text-xs font-medium text-green-700 bg-green-50 rounded-full px-2 py-0.5">
                              {group.pagados} {t('cajaPlatforma.facturacion.estados.PAGADO')}
                            </span>
                          )}
                          {group.gratuitos > 0 && (
                            <span className="inline-flex text-xs font-medium text-gray-600 bg-gray-100 rounded-full px-2 py-0.5">
                              {group.gratuitos} {t('cajaPlatforma.facturacion.estados.GRATUITO')}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`text-gray-400 text-sm shrink-0 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}>▾</span>
                    </button>

                    {/* Expandable period rows */}
                    {isExpanded && (
                      <div className="border-t border-gray-100">
                        {group.periodos.length === 0 ? (
                          <p className="text-center text-xs text-gray-400 py-4">
                            {t('cajaPlatforma.facturacion.noPeriodosInstitucion')}
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-gray-50">
                                <tr>
                                  {(['periodo', 'plan', 'monto', 'estado', 'vencimiento', 'acciones'] as const).map(col => (
                                    <th key={col} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                      {t(`cajaPlatforma.facturacion.cols.${col}` as any)}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {group.periodos.map(p => (
                                  <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-4 py-2.5 text-gray-600 font-mono text-xs">
                                      {String(p.mes).padStart(2, '0')}/{p.anio}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${p.plan_tipo === 'GRATUITO' ? 'bg-gray-100 text-gray-600' : p.plan_tipo === 'MENSUAL' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                                        {t(`cajaPlatforma.planes.${p.plan_tipo}` as any)}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5 font-semibold text-gray-800">
                                      {fmtBalance(p.monto_calculado)}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                                        p.estado === 'PAGADO' ? 'bg-green-100 text-green-700' :
                                        p.estado === 'VENCIDO' ? 'bg-red-100 text-red-700' :
                                        p.estado === 'GRATUITO' ? 'bg-gray-100 text-gray-600' :
                                        'bg-yellow-100 text-yellow-700'
                                      }`}>
                                        {t(`cajaPlatforma.facturacion.estados.${p.estado}` as any)}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5 text-gray-500 text-xs">
                                      {p.fecha_vencimiento ? fmtDate(p.fecha_vencimiento) : '—'}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <div className="flex items-center gap-1 flex-wrap">
                                        {p.estado === 'PENDIENTE' && p.permite_mp && (
                                          <button onClick={() => mutIniciarMP.mutate(p.id)}
                                            disabled={mutIniciarMP.isPending}
                                            className="px-2 py-1 rounded border border-blue-300 text-xs text-blue-700 hover:bg-blue-50 disabled:opacity-50 transition-colors">
                                            {t('cajaPlatforma.facturacion.actions.pagarMP')}
                                          </button>
                                        )}
                                        {p.estado === 'PENDIENTE' && p.permite_manual && (
                                          <button onClick={() => setConfirmManualId(p)}
                                            className="px-2 py-1 rounded border border-green-300 text-xs text-green-700 hover:bg-green-50 transition-colors">
                                            {t('cajaPlatforma.facturacion.actions.marcarPagado')}
                                          </button>
                                        )}
                                        {p.pdf_generado && (
                                          <a href={facturacionService.getPdfUrl(p.id)} target="_blank" rel="noreferrer"
                                            className="px-2 py-1 rounded border border-gray-300 text-xs text-gray-600 hover:bg-gray-50 transition-colors">
                                            {t('cajaPlatforma.facturacion.actions.descargarPDF')}
                                          </a>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: nuevo movimiento */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('cajaPlatforma.nuevoMovimiento')}>
        <div className="space-y-4 p-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.form.tipo')} *</label>
              <select value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none">
                <option value="">{t('cajaPlatforma.form.selectTipo')}</option>
                {TIPOS.map(tp => <option key={tp} value={tp}>{t(`cajaPlatforma.tipos.${tp}` as any)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.form.concepto')} *</label>
              <select value={form.concepto} onChange={e => setForm(f => ({ ...f, concepto: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none">
                <option value="">{t('cajaPlatforma.form.selectConcepto')}</option>
                {CONCEPTOS.map(c => <option key={c} value={c}>{t(`cajaPlatforma.conceptos.${c}` as any)}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.form.monto')} *</label>
              <input type="number" min="0.01" step="0.01" value={form.monto}
                onChange={e => setForm(f => ({ ...f, monto: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.form.fecha')}</label>
              <input type="date" value={form.fecha}
                onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.form.institucion')}</label>
            <select value={form.id_institucion} onChange={e => setForm(f => ({ ...f, id_institucion: e.target.value ? Number(e.target.value) : '' }))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none">
              <option value="">{t('cajaPlatforma.form.selectInstitucion')}</option>
              {instituciones.map(i => <option key={i.id_institucion} value={i.id_institucion}>{i.nombre}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.form.descripcion')}</label>
            <input type="text" value={form.descripcion}
              onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" disabled={!formValid || mutAdd.isPending} onClick={() => mutAdd.mutate()}>
              {mutAdd.isPending ? t('common.saving') : t('cajaPlatforma.form.guardar')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm delete */}
      <ConfirmModal
        open={deleteId !== null}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId !== null && mutDelete.mutate(deleteId)}
        title={t('cajaPlatforma.deleteConfirm')}
        message=""
        confirmLabel={t('common.delete')}
        confirmVariant="danger"
        loading={mutDelete.isPending}
      />

      {/* Confirm marcar pagado manual */}
      <ConfirmModal
        open={confirmManualId !== null}
        onCancel={() => setConfirmManualId(null)}
        onConfirm={() => confirmManualId && mutMarcarPagado.mutate(confirmManualId.id)}
        title={t('cajaPlatforma.facturacion.confirmManual').replace('{periodo}', confirmManualId ? `${String(confirmManualId.mes).padStart(2,'0')}/${confirmManualId.anio}` : '')}
        message=""
        confirmLabel={t('cajaPlatforma.facturacion.actions.marcarPagado')}
        confirmVariant="primary"
        loading={mutMarcarPagado.isPending}
      />

      {/* Modal generar período manual */}
      <Modal open={generateModal} onClose={() => setGenerateModal(false)} title={t('cajaPlatforma.facturacion.generateTitle')}>
        <div className="space-y-4 p-1">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.facturacion.filterInstitucion')}</label>
            <select value={generateInst} onChange={e => setGenerateInst(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none">
              <option value="">— Seleccionar institución —</option>
              {instituciones.map(i => <option key={i.id_institucion} value={i.id_institucion}>{i.nombre}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.facturacion.generateLabel')}</label>
              <input type="number" min="2024" max="2099" value={generateAnio}
                onChange={e => setGenerateAnio(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('cajaPlatforma.facturacion.generateMes')}</label>
              <input type="number" min="1" max="12" value={generateMes}
                onChange={e => setGenerateMes(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setGenerateModal(false)}>{t('common.cancel')}</Button>
            <Button disabled={!generateInst || mutGenerar.isPending} loading={mutGenerar.isPending} onClick={() => mutGenerar.mutate()}>
              {t('cajaPlatforma.facturacion.actions.generarManual')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
