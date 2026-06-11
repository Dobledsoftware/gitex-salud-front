import { useState, useMemo, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useT, useLang } from '@/i18n/LangContext'
import { useAuth } from '@/hooks/useAuth'
import { useUiStore } from '@/store/uiStore'
import { cajaService } from '@/services/caja.service'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { Info } from 'lucide-react'
import type { CategoriaCaja, CierreCaja, MovimientoCaja, TipoMovimiento } from '@/types/entities.types'

type PeriodoTipo = 'hoy' | 'semana' | 'mes' | 'anio' | 'libre'

const TIPOS: TipoMovimiento[] = ['INGRESO', 'EGRESO']
const CATEGORIAS: CategoriaCaja[] = [
  'PAGO_TURNO', 'ANTICIPO_MP', 'EFECTIVO', 'TRANSFERENCIA', 'TARJETA',
  'INSUMOS', 'SUELDO', 'ALQUILER', 'SERVICIOS', 'OTRO',
]

const SHORTCUTS = [
  { categoria: 'EFECTIVO'      as CategoriaCaja, labelKey: 'cajaPage.shortcuts.efectivo',      key: 'F2' },
  { categoria: 'TRANSFERENCIA' as CategoriaCaja, labelKey: 'cajaPage.shortcuts.transferencia',  key: 'F4' },
  { categoria: 'TARJETA'       as CategoriaCaja, labelKey: 'cajaPage.shortcuts.tarjeta',        key: 'F8' },
]
const PERIODO_TABS: PeriodoTipo[] = ['hoy', 'semana', 'mes', 'anio', 'libre']

function isoDate(d: Date) { return d.toISOString().slice(0, 10) }

function getWeekRange(ref: Date) {
  const d = new Date(ref)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const mon = new Date(d); mon.setDate(d.getDate() + diff)
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6)
  return { desde: isoDate(mon), hasta: isoDate(sun) }
}

function getMonthRange(ref: Date) {
  const first = new Date(ref.getFullYear(), ref.getMonth(), 1)
  const last  = new Date(ref.getFullYear(), ref.getMonth() + 1, 0)
  return { desde: isoDate(first), hasta: isoDate(last) }
}

function getYearRange(ref: Date) {
  return { desde: `${ref.getFullYear()}-01-01`, hasta: `${ref.getFullYear()}-12-31` }
}

function navigatePeriodo(tipo: PeriodoTipo, ref: Date, dir: -1 | 1): Date {
  const next = new Date(ref)
  if (tipo === 'semana') next.setDate(ref.getDate() + dir * 7)
  else if (tipo === 'mes') next.setMonth(ref.getMonth() + dir)
  else if (tipo === 'anio') next.setFullYear(ref.getFullYear() + dir)
  return next
}

function periodoLabel(tipo: PeriodoTipo, ref: Date, locale: string): string {
  if (tipo === 'semana') {
    const { desde, hasta } = getWeekRange(ref)
    const fmt = (s: string) =>
      new Date(s + 'T12:00:00').toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
    return `${fmt(desde)} – ${fmt(hasta)}`
  }
  if (tipo === 'mes') return ref.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  if (tipo === 'anio') return String(ref.getFullYear())
  return ''
}

function fmtDate(dt: string, locale: string) {
  return new Date(dt).toLocaleString(locale, {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

function fmtBalance(n: number) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency', currency: 'ARS', maximumFractionDigits: 2,
  }).format(n)
}

function fmtCompact(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}k`
  return Math.round(n).toString()
}

function fmtMonto(n: number, tipo: TipoMovimiento) {
  const formatted = fmtBalance(n)
  return tipo === 'INGRESO'
    ? <span className="text-green-600 font-semibold">+{formatted}</span>
    : <span className="text-red-500 font-semibold">-{formatted}</span>
}

interface FormState { tipo: string; monto: string; categoria: string; descripcion: string; fecha: string }
type MovData = { tipo: string; monto: number; descripcion?: string; categoria: string; fecha?: string }

function emptyForm(): FormState {
  return { tipo: '', monto: '', categoria: '', descripcion: '', fecha: isoDate(new Date()) }
}

function formFromMov(m: MovimientoCaja): FormState {
  return {
    tipo: m.tipo, monto: String(m.monto), categoria: m.categoria,
    descripcion: m.descripcion ?? '', fecha: m.fecha ? m.fecha.slice(0, 10) : isoDate(new Date()),
  }
}

// ── Calendario mes ─────────────────────────────────────────────────────────

function CalendarioCaja({
  periodoRef,
  movsPorDia,
  calDays,
  onDiaClick,
}: {
  periodoRef: Date
  movsPorDia: Record<string, { ingresos: number; egresos: number }>
  calDays: string[]
  onDiaClick: (fecha: string) => void
}) {
  const year = periodoRef.getFullYear()
  const month = periodoRef.getMonth()

  const firstDay = new Date(year, month, 1)
  const startDow = firstDay.getDay()
  const startOffset = startDow === 0 ? 6 : startDow - 1

  const gridStart = new Date(firstDay)
  gridStart.setDate(gridStart.getDate() - startOffset)

  const today = isoDate(new Date())
  const days: { date: string; enMes: boolean }[] = []
  const cur = new Date(gridStart)
  for (let i = 0; i < 42; i++) {
    days.push({ date: isoDate(cur), enMes: cur.getMonth() === month })
    cur.setDate(cur.getDate() + 1)
  }
  const visibleDays = days[35].enMes ? days : days.slice(0, 35)

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200">
        {calDays.map((d) => (
          <div key={d} className="text-center text-xs font-semibold text-gray-400 py-2">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
        {visibleDays.map(({ date, enMes }) => {
          const data = movsPorDia[date]
          const isToday = date === today

          return (
            <button
              key={date}
              onClick={() => onDiaClick(date)}
              disabled={!enMes}
              className={`min-h-[72px] p-2 text-left flex flex-col transition-colors ${
                !enMes
                  ? 'bg-gray-50 opacity-30 cursor-default'
                  : isToday
                    ? 'bg-blue-50 hover:bg-blue-100'
                    : 'hover:bg-gray-50'
              }`}
            >
              <span className={`text-sm font-semibold leading-none ${
                isToday
                  ? 'text-white bg-blue-600 rounded-full w-6 h-6 flex items-center justify-center text-center'
                  : 'text-gray-800'
              }`}>
                {new Date(date + 'T12:00:00').getDate()}
              </span>
              {data && enMes && (
                <div className="mt-1 flex flex-col gap-0.5 w-full overflow-hidden">
                  {data.ingresos > 0 && (
                    <span className="text-[10px] leading-none font-semibold bg-green-100 text-green-700 rounded px-1 py-0.5 truncate">
                      +{fmtCompact(data.ingresos)}
                    </span>
                  )}
                  {data.egresos > 0 && (
                    <span className="text-[10px] leading-none font-semibold bg-red-100 text-red-600 rounded px-1 py-0.5 truncate">
                      -{fmtCompact(data.egresos)}
                    </span>
                  )}
                </div>
              )}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-4 px-3 py-2 bg-gray-50 border-t border-gray-100 text-xs text-gray-400 rounded-b-xl">
        <span><span className="font-semibold text-green-600">+</span> Ingresos del día</span>
        <span><span className="font-semibold text-red-500">-</span> Egresos del día</span>
        <span className="text-blue-600 font-semibold">Hoy</span>
        <span className="ml-1 text-gray-400">· Clic en un día para ver detalle</span>
      </div>
    </div>
  )
}

// ── Tabla de movimientos ───────────────────────────────────────────────────

function TablaMovimientos({
  movimientos, movLoading, totalPages, totalElements, page, setPage,
  canGestionar, diaCerrado, onEdit, onDelete, t, locale,
}: {
  movimientos: MovimientoCaja[]
  movLoading: boolean
  totalPages: number
  totalElements: number
  page: number
  setPage: (fn: (p: number) => number) => void
  canGestionar: boolean
  diaCerrado: boolean
  onEdit: (m: MovimientoCaja) => void
  onDelete: (m: MovimientoCaja) => void
  t: ReturnType<typeof useT>
  locale: string
}) {
  if (movLoading) {
    return <p className="py-12 text-center text-sm text-gray-400">{t('cajaPage.loading')}</p>
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {movimientos.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-400">{t('cajaPage.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-3 py-2 text-left font-semibold text-gray-600">{t('cajaPage.cols.fecha')}</th>
                <th className="px-3 py-2 text-left font-semibold text-gray-600">{t('cajaPage.cols.tipo')}</th>
                <th className="hidden sm:table-cell px-3 py-2 text-left font-semibold text-gray-600">{t('cajaPage.cols.categoria')}</th>
                <th className="px-3 py-2 text-left font-semibold text-gray-600">{t('cajaPage.cols.descripcion')}</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-600">{t('cajaPage.cols.monto')}</th>
                <th className="hidden md:table-cell px-3 py-2 text-left font-semibold text-gray-600">{t('cajaPage.cols.registradoPor')}</th>
                {canGestionar && (
                  <th className="px-3 py-2 text-center font-semibold text-gray-600">{t('cajaPage.cols.acciones')}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {movimientos.map((m) => (
                <tr key={m.id_movimiento} className="hover:bg-gray-50">
                  <td className="px-3 py-2 text-gray-500 font-mono whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {fmtDate(m.fecha, locale)}
                      {m.automatico && (
                        <span className="text-[10px] font-semibold bg-blue-100 text-blue-600 rounded px-1 py-0.5 leading-none">
                          Auto
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      m.tipo === 'INGRESO' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                    }`}>
                      {t(`cajaPage.tipos.${m.tipo}` as Parameters<typeof t>[0])}
                    </span>
                  </td>
                  <td className="hidden sm:table-cell px-3 py-2 text-gray-600">
                    {t(`cajaPage.categorias.${m.categoria}` as Parameters<typeof t>[0])}
                  </td>
                  <td className="px-3 py-2 text-gray-500 max-w-[200px] truncate" title={m.descripcion}>
                    {m.descripcion ?? '—'}
                    <span className="sm:hidden block text-xs text-gray-400 truncate">
                      {t(`cajaPage.categorias.${m.categoria}` as Parameters<typeof t>[0])}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">{fmtMonto(m.monto, m.tipo)}</td>
                  <td className="hidden md:table-cell px-3 py-2 text-gray-400">{m.username_registro ?? '—'}</td>
                  {canGestionar && (
                    <td className="px-3 py-2 text-center">
                      {diaCerrado ? (
                        <span className="text-xs text-gray-300">—</span>
                      ) : (
                        <div className="flex justify-center gap-1">
                          <button onClick={() => onEdit(m)} className="text-blue-400 hover:text-blue-600 transition-colors text-xs px-2 py-1 rounded hover:bg-blue-50">
                            {t('common.edit')}
                          </button>
                          <button onClick={() => onDelete(m)} className="text-red-400 hover:text-red-600 transition-colors text-xs px-2 py-1 rounded hover:bg-red-50">
                            {t('common.delete')}
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
          <span className="text-xs text-gray-500">{totalElements} {t('cajaPage.pagination.total')}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 0}
              className="px-3 py-1 rounded border border-gray-300 text-xs text-gray-600 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {t('cajaPage.pagination.prev')}
            </button>
            <span className="text-xs text-gray-600">
              {t('cajaPage.pagination.page')} {page + 1} {t('cajaPage.pagination.of')} {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages - 1}
              className="px-3 py-1 rounded border border-gray-300 text-xs text-gray-600 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {t('cajaPage.pagination.next')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── CajaPage ───────────────────────────────────────────────────────────────

export default function CajaPage() {
  const t = useT()
  const { lang } = useLang()
  const locale = lang === 'en' ? 'en-US' : 'es-AR'
  const qc = useQueryClient()
  const { isSuperAdmin, isOwnerInstitucion, institucionId: authInstId } = useAuth()
  const { activeInstitucionId } = useUiStore()

  const institucionId = isSuperAdmin ? activeInstitucionId : authInstId
  const canGestionar = isSuperAdmin || isOwnerInstitucion

  // Period state — starts in "Hoy"
  const [periodoTipo, setPeriodoTipo] = useState<PeriodoTipo>('hoy')
  const [periodoRef, setPeriodoRef] = useState<Date>(() => new Date())
  const [libreDesde, setLibreDesde] = useState(
    isoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  )
  const [libreHasta, setLibreHasta] = useState(isoDate(new Date()))

  const { desde, hasta } = useMemo(() => {
    const today = isoDate(new Date())
    if (periodoTipo === 'hoy')   return { desde: today, hasta: today }
    if (periodoTipo === 'libre') return { desde: libreDesde, hasta: libreHasta }
    if (periodoTipo === 'semana') return getWeekRange(periodoRef)
    if (periodoTipo === 'mes')   return getMonthRange(periodoRef)
    return getYearRange(periodoRef)
  }, [periodoTipo, periodoRef, libreDesde, libreHasta])

  const [page, setPage] = useState(0)

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<MovimientoCaja | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [formError, setFormError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<MovimientoCaja | null>(null)
  const [cierreModalOpen, setCierreModalOpen] = useState(false)
  const montoRef = useRef<HTMLInputElement>(null)

  function openNew() { setEditTarget(null); setForm(emptyForm()); setFormError(''); setModalOpen(true) }
  function openEdit(m: MovimientoCaja) { setEditTarget(m); setForm(formFromMov(m)); setFormError(''); setModalOpen(true) }
  function closeModal() { setModalOpen(false); setEditTarget(null); setFormError('') }

  function openWithPreset(categoria: CategoriaCaja) {
    setEditTarget(null)
    setForm({ ...emptyForm(), tipo: 'INGRESO', categoria })
    setFormError('')
    setModalOpen(true)
    setTimeout(() => montoRef.current?.focus(), 50)
  }

  // Queries
  const { data: cajaData, isLoading: cajaLoading } = useQuery({
    queryKey: ['caja', institucionId],
    queryFn: () => cajaService.getByInstitucion(institucionId!).then((r) => r.data.data ?? null),
    enabled: !!institucionId,
  })
  const caja = cajaData ?? null

  const { data: balance } = useQuery({
    queryKey: ['caja-balance', caja?.id_caja, desde, hasta],
    queryFn: () => cajaService.getBalance(caja!.id_caja, { desde, hasta }).then((r) => r.data.data),
    enabled: !!caja,
  })

  // Table query — used for all periods except 'mes'
  const { data: movPage, isLoading: movLoading } = useQuery({
    queryKey: ['caja-movimientos', caja?.id_caja, desde, hasta, page],
    queryFn: () =>
      cajaService.getMovimientos(caja!.id_caja, { desde, hasta, page, size: 20 }).then((r) => r.data.data),
    enabled: !!caja && periodoTipo !== 'mes',
    placeholderData: (prev) => prev,
  })

  // Calendar query — used only for 'mes' view
  const { data: movsMes, isLoading: movMesLoading } = useQuery({
    queryKey: ['caja-mov-cal', caja?.id_caja, desde, hasta],
    queryFn: () =>
      cajaService
        .getMovimientos(caja!.id_caja, { desde, hasta, page: 0, size: 500 })
        .then((r) => r.data.data?.content ?? []),
    enabled: !!caja && periodoTipo === 'mes',
  })

  const movimientos = movPage?.content ?? []
  const totalPages  = movPage?.totalPages ?? 1
  const totalElements = movPage?.totalElements ?? 0

  const movsPorDia = useMemo(() => {
    const result: Record<string, { ingresos: number; egresos: number }> = {}
    for (const m of movsMes ?? []) {
      const day = m.fecha.slice(0, 10)
      if (!result[day]) result[day] = { ingresos: 0, egresos: 0 }
      if (m.tipo === 'INGRESO') result[day].ingresos += m.monto
      else result[day].egresos += m.monto
    }
    return result
  }, [movsMes])

  const calDays = t('cajaPage.calDays').split(',')

  const todayIso = isoDate(new Date())

  const { data: cierreHoyData, refetch: refetchCierre } = useQuery({
    queryKey: ['caja-cierre', caja?.id_caja, todayIso],
    queryFn: () => cajaService.getCierrePorFecha(caja!.id_caja, todayIso)
      .then((r) => r.data.data ?? null)
      .catch(() => null),
    enabled: !!caja,
    staleTime: 60_000,
  })
  const cierreHoy: CierreCaja | null = cierreHoyData ?? null

  // Atajos de teclado F2/F4/F8 — después de caja y cierreHoy
  useEffect(() => {
    if (!caja || !canGestionar) return
    function handler(e: KeyboardEvent) {
      if (modalOpen || cierreHoy) return
      const sc = SHORTCUTS.find((s) => s.key === e.key)
      if (sc) { e.preventDefault(); openWithPreset(sc.categoria) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [caja, canGestionar, modalOpen, cierreHoy])

  // Mutations
  const mutHabilitar = useMutation({
    mutationFn: () => cajaService.create(institucionId!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['caja', institucionId] }),
  })

  function invalidateMov() {
    qc.invalidateQueries({ queryKey: ['caja-movimientos', caja?.id_caja] })
    qc.invalidateQueries({ queryKey: ['caja-mov-cal',    caja?.id_caja] })
    qc.invalidateQueries({ queryKey: ['caja-balance',    caja?.id_caja] })
  }

  const mutAddMov = useMutation({
    mutationFn: (data: MovData) => cajaService.addMovimiento(caja!.id_caja, data),
    onSuccess: () => { invalidateMov(); closeModal(); setForm(emptyForm()) },
    onError: (e: Error) => setFormError(e.message),
  })

  const mutUpdateMov = useMutation({
    mutationFn: ({ id, data }: { id: number; data: MovData }) =>
      cajaService.updateMovimiento(caja!.id_caja, id, data),
    onSuccess: () => { invalidateMov(); closeModal(); setForm(emptyForm()) },
    onError: (e: Error) => setFormError(e.message),
  })

  const mutDelete = useMutation({
    mutationFn: (mov: MovimientoCaja) => cajaService.deleteMovimiento(caja!.id_caja, mov.id_movimiento),
    onSuccess: () => { invalidateMov(); setDeleteTarget(null) },
  })

  const mutCerrarDia = useMutation({
    mutationFn: () => cajaService.cerrarDia(caja!.id_caja, todayIso),
    onSuccess: () => { setCierreModalOpen(false); refetchCierre() },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      setCierreModalOpen(false)
      alert(msg ?? 'Error al cerrar el día')
    },
  })

  function handleSubmitMov(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const monto = parseFloat(form.monto)
    if (!form.tipo || !form.categoria || isNaN(monto) || monto <= 0) {
      setFormError(t('cajaPage.form.validationError'))
      return
    }
    const fechaForm = form.fecha || isoDate(new Date())
    if (cierreHoy && fechaForm === isoDate(new Date())) {
      setFormError(t('cajaPage.cierre.diaYaCerrado'))
      return
    }
    const data: MovData = {
      tipo: form.tipo, monto, categoria: form.categoria,
      descripcion: form.descripcion || undefined,
      // Si es hoy no enviamos fecha — el backend usa LocalDateTime.now() con la hora exacta.
      // Si es fecha pasada usamos mediodía como hora por defecto.
      fecha: form.fecha && form.fecha !== isoDate(new Date())
        ? `${form.fecha}T12:00:00`
        : undefined,
    }
    if (editTarget) mutUpdateMov.mutate({ id: editTarget.id_movimiento, data })
    else mutAddMov.mutate(data)
  }

  function changePeriodo(tipo: PeriodoTipo) {
    setPeriodoTipo(tipo); setPeriodoRef(new Date()); setPage(0)
  }

  function navigate(dir: -1 | 1) {
    setPeriodoRef((r) => navigatePeriodo(periodoTipo, r, dir)); setPage(0)
  }

  // Clicking a day in the month calendar → switch to libre for that day
  function handleDiaClick(fecha: string) {
    setLibreDesde(fecha); setLibreHasta(fecha)
    setPeriodoTipo('libre'); setPage(0)
  }

  if (!institucionId) {
    return (
      <div className="py-16 text-center text-sm text-gray-400">
        {t('cajaPage.noInstitucion')}
      </div>
    )
  }

  if (cajaLoading) {
    return <p className="py-12 text-center text-sm text-gray-400">{t('cajaPage.loading')}</p>
  }

  const isSaving = mutAddMov.isPending || mutUpdateMov.isPending

  const todayLabel = new Date().toLocaleDateString(locale, {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('cajaPage.title')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t('cajaPage.subtitle')}</p>
        </div>
        {caja && canGestionar && (
          <div className="flex items-center gap-2">
            {cierreHoy && (
              <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
                {t('cajaPage.cierre.diaYaCerrado')}
              </span>
            )}
            <Button onClick={openNew} disabled={!!cierreHoy}>{t('cajaPage.nuevoMovimiento')}</Button>
          </div>
        )}
      </div>

      {/* Sin caja */}
      {!caja && (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center space-y-4">
          <p className="text-gray-500 text-sm">{t('cajaPage.sinCaja')}</p>
          {isSuperAdmin && (
            <Button loading={mutHabilitar.isPending} onClick={() => mutHabilitar.mutate()}>
              {mutHabilitar.isPending ? t('cajaPage.habilitando') : t('cajaPage.habilitarCaja')}
            </Button>
          )}
        </div>
      )}

      {caja && (
        <>
          {/* Balance cards — always reflect the current period */}
          {balance && (
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-green-50 rounded-xl border border-green-100 p-4 text-center">
                <p className="text-xs text-green-600 font-medium mb-1">{t('cajaPage.ingresos')}</p>
                <p className="text-xl font-bold text-green-700">{fmtBalance(balance.total_ingresos)}</p>
              </div>
              <div className="bg-red-50 rounded-xl border border-red-100 p-4 text-center">
                <p className="text-xs text-red-500 font-medium mb-1">{t('cajaPage.egresos')}</p>
                <p className="text-xl font-bold text-red-600">{fmtBalance(balance.total_egresos)}</p>
              </div>
              <div className={`rounded-xl border p-4 text-center ${
                balance.balance >= 0 ? 'bg-blue-50 border-blue-100' : 'bg-orange-50 border-orange-100'
              }`}>
                <p className={`text-xs font-medium mb-1 ${
                  balance.balance >= 0 ? 'text-blue-600' : 'text-orange-500'
                }`}>
                  {t('cajaPage.balanceNeto')}
                </p>
                <p className={`text-xl font-bold ${
                  balance.balance >= 0 ? 'text-blue-700' : 'text-orange-600'
                }`}>
                  {fmtBalance(balance.balance)}
                </p>
              </div>
            </div>
          )}

          {/* Period selector */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
            {/* Tabs */}
            <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
              {PERIODO_TABS.map((tp) => (
                <button
                  key={tp}
                  onClick={() => changePeriodo(tp)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    periodoTipo === tp
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {t(`cajaPage.periodos.${tp}` as Parameters<typeof t>[0])}
                </button>
              ))}
            </div>

            {/* Navigation / label */}
            {periodoTipo === 'hoy' ? (
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-700 capitalize">{todayLabel}</p>
                {canGestionar && (
                  cierreHoy ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gray-100 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 inline-block" />
                        {t('cajaPage.cierre.alreadyClosed')}
                      </span>
                      <span className="text-gray-400">
                        {cierreHoy.cerrado_manualmente
                          ? `${t('cajaPage.cierre.closedBy')} ${cierreHoy.usuario_cierre ?? '—'}`
                          : t('cajaPage.cierre.automatic')}
                        {' '}{t('cajaPage.cierre.closedAt')}{' '}
                        {new Date(cierreHoy.fecha_cierre).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })}
                      </span>
                    </div>
                  ) : (
                    <Button size="sm" onClick={() => setCierreModalOpen(true)}>
                      {t('cajaPage.cierre.button')}
                    </Button>
                  )
                )}
              </div>
            ) : periodoTipo === 'libre' ? (
              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-gray-500">{t('cajaPage.filters.desde')}</label>
                  <input
                    type="date"
                    value={libreDesde}
                    onChange={(e) => { setLibreDesde(e.target.value); setPage(0) }}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-gray-500">{t('cajaPage.filters.hasta')}</label>
                  <input
                    type="date"
                    value={libreHasta}
                    onChange={(e) => { setLibreHasta(e.target.value); setPage(0) }}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate(-1)}
                  title={t('cajaPage.periodos.prev')}
                  className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors text-base leading-none"
                >
                  ‹
                </button>
                <span className="text-sm font-medium text-gray-700 min-w-[200px] text-center capitalize">
                  {periodoLabel(periodoTipo, periodoRef, locale)}
                </span>
                <button
                  onClick={() => navigate(1)}
                  title={t('cajaPage.periodos.next')}
                  className="w-7 h-7 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors text-base leading-none"
                >
                  ›
                </button>
              </div>
            )}
          </div>

          {/* Accesos rápidos */}
          {canGestionar && (
            <div className="flex gap-3 pt-1">
              {SHORTCUTS.map((sc) => (
                <button
                  key={sc.categoria}
                  onClick={() => !cierreHoy && openWithPreset(sc.categoria)}
                  disabled={!!cierreHoy}
                  title={cierreHoy ? t('cajaPage.cierre.diaYaCerrado') : sc.key}
                  className={`flex-1 flex flex-col items-center gap-1 py-4 rounded-xl border-2 border-dashed transition-colors
                    ${cierreHoy
                      ? 'border-gray-100 bg-gray-50 opacity-40 cursor-not-allowed'
                      : 'border-gray-200 bg-white hover:border-green-400 hover:bg-green-50 group cursor-pointer'}`}
                >
                  <span className={`text-base font-semibold ${cierreHoy ? 'text-gray-400' : 'text-gray-700 group-hover:text-green-700'}`}>
                    {t(sc.labelKey as Parameters<typeof t>[0])}
                  </span>
                  <kbd className={`text-xs rounded-md px-2 py-0.5 font-mono
                    ${cierreHoy ? 'bg-gray-100 text-gray-300' : 'bg-gray-100 text-gray-400 group-hover:bg-green-100 group-hover:text-green-600'}`}>
                    {sc.key}
                  </kbd>
                </button>
              ))}
              <span
                title={t('cajaPage.shortcuts.info')}
                className="self-center text-gray-300 hover:text-gray-500 cursor-help px-1"
              >
                <Info className="w-4 h-4" />
              </span>
            </div>
          )}

          {/* Content area */}
          {periodoTipo === 'mes' ? (
            movMesLoading ? (
              <p className="py-12 text-center text-sm text-gray-400">{t('cajaPage.loading')}</p>
            ) : (
              <CalendarioCaja
                periodoRef={periodoRef}
                movsPorDia={movsPorDia}
                calDays={calDays}
                onDiaClick={handleDiaClick}
              />
            )
          ) : (
            <TablaMovimientos
              movimientos={movimientos}
              movLoading={movLoading}
              totalPages={totalPages}
              totalElements={totalElements}
              page={page}
              setPage={setPage}
              canGestionar={canGestionar}
              diaCerrado={periodoTipo === 'hoy' && !!cierreHoy}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
              t={t}
              locale={locale}
            />
          )}
        </>
      )}

      {/* Modal nuevo / editar */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editTarget ? t('cajaPage.editMovimiento') : t('cajaPage.nuevoMovimiento')}
        maxWidth="sm"
      >
        <form onSubmit={handleSubmitMov} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">{t('cajaPage.form.tipo')} *</label>
            <select
              value={form.tipo}
              onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              required
            >
              <option value="">{t('cajaPage.form.selectTipo')}</option>
              {TIPOS.map((t_) => (
                <option key={t_} value={t_}>
                  {t(`cajaPage.tipos.${t_}` as Parameters<typeof t>[0])}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">{t('cajaPage.form.monto')} *</label>
            <input
              ref={montoRef}
              type="number" min="0.01" step="0.01"
              value={form.monto}
              onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))}
              placeholder="0.00"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">{t('cajaPage.form.categoria')} *</label>
            <select
              value={form.categoria}
              onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              required
            >
              <option value="">{t('cajaPage.form.selectCategoria')}</option>
              {CATEGORIAS.map((c) => (
                <option key={c} value={c}>
                  {t(`cajaPage.categorias.${c}` as Parameters<typeof t>[0])}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">{t('cajaPage.form.descripcion')}</label>
            <input
              type="text"
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">{t('cajaPage.form.fecha')}</label>
            <input
              type="date"
              value={form.fecha}
              onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {formError && <p className="text-xs text-red-500">{formError}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={closeModal} disabled={isSaving}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isSaving}>
              {editTarget ? t('cajaPage.form.guardarEdicion') : t('cajaPage.form.guardar')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm cierre del día */}
      <Modal open={cierreModalOpen} onClose={() => setCierreModalOpen(false)} title={t('cajaPage.cierre.modalTitle')} maxWidth="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">{t('cajaPage.cierre.modalDesc')}</p>
          {balance && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 divide-y divide-gray-100 text-sm">
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-gray-500">{t('cajaPage.ingresos')}</span>
                <span className="font-semibold text-green-600">{fmtBalance(balance.total_ingresos)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-gray-500">{t('cajaPage.egresos')}</span>
                <span className="font-semibold text-red-500">{fmtBalance(balance.total_egresos)}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="font-semibold text-gray-800">{t('cajaPage.balanceNeto')}</span>
                <span className={`font-bold text-base ${balance.balance >= 0 ? 'text-blue-700' : 'text-orange-600'}`}>
                  {fmtBalance(balance.balance)}
                </span>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setCierreModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={mutCerrarDia.isPending} onClick={() => mutCerrarDia.mutate()}>
              {t('cajaPage.cierre.confirm')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm delete */}
      <ConfirmModal
        open={!!deleteTarget}
        title={t('cajaPage.deleteConfirm')}
        message={
          deleteTarget
            ? `${t(`cajaPage.tipos.${deleteTarget.tipo}` as Parameters<typeof t>[0])} — ${fmtBalance(deleteTarget.monto)}`
            : ''
        }
        confirmLabel={t('common.delete')}
        confirmVariant="danger"
        loading={mutDelete.isPending}
        onConfirm={() => deleteTarget && mutDelete.mutate(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
