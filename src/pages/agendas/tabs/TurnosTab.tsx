import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { turnoService } from '@/services/turno.service'
import { horarioService } from '@/services/horario.service'
import { agendaService } from '@/services/agenda.service'
import { bloqueoService } from '@/services/bloqueo.service'
import { institucionService } from '@/services/institucion.service'
import { cajaService } from '@/services/caja.service'
import type { Turno, EstadoTurno, HorarioAgenda, DiaSemana, BloqueoAgenda, TipoBloqueo } from '@/types/entities.types'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { NuevoTurnoModal } from './NuevoTurnoModal'
import { ReprogramarModal } from './ReprogramarModal'
import { CobrarTurnoModal } from './CobrarTurnoModal'
import { useT, useLang } from '@/i18n/LangContext'

// ── Constantes de display ──────────────────────────────────────────────────

const ESTADO_VARIANT: Record<EstadoTurno, 'default' | 'success' | 'warning' | 'danger'> = {
  PENDIENTE: 'warning',
  PENDIENTE_PAGO: 'warning',
  CONFIRMADO: 'success',
  CANCELADO: 'danger',
  AUSENTE: 'default',
  COMPLETADO: 'success',
  REPROGRAMADO: 'warning',
}

// ── Helpers ────────────────────────────────────────────────────────────────

function formatHora(dt: string) {
  return new Date(dt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

function toDateInput(d: Date) {
  return d.toISOString().slice(0, 10)
}

function startOfDay(dateStr: string) { return `${dateStr}T00:00:00` }
function endOfDay(dateStr: string)   { return `${dateStr}T23:59:59` }

function startOfMonth(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01T00:00:00`
}

function endOfMonth(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return `${toDateInput(last)}T23:59:59`
}

function mesLabel(dateStr: string, lang: string): string {
  const locale = lang === 'es' ? 'es-AR' : 'en-US'
  const d = new Date(dateStr + 'T12:00:00')
  const s = d.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function getDiaSemana(dateStr: string): DiaSemana {
  const idx = new Date(dateStr + 'T12:00:00').getDay()
  return ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'][idx] as DiaSemana
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function minutesToTime(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

function apiError(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback
}

function bloqueosDia(dateStr: string, bloqueos: BloqueoAgenda[]): BloqueoAgenda[] {
  const diaStart = new Date(dateStr + 'T00:00:00').getTime()
  const diaEnd   = new Date(dateStr + 'T23:59:59').getTime()
  return bloqueos.filter(
    (b) => b.activo && new Date(b.fecha_inicio).getTime() <= diaEnd && new Date(b.fecha_fin).getTime() >= diaStart,
  )
}

// ── BloqueosBanner ─────────────────────────────────────────────────────────

function BloqueosBanner({ bloqueos }: { bloqueos: BloqueoAgenda[] }) {
  const t = useT()
  if (bloqueos.length === 0) return null
  return (
    <div className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 space-y-1">
      {bloqueos.map((b) => (
        <p key={b.id_bloqueo} className="text-sm font-medium text-orange-700">
          {t(`turnos.blockType.${b.tipo}` as Parameters<typeof t>[0])}{b.motivo ? ` — ${b.motivo}` : ''}
        </p>
      ))}
    </div>
  )
}

// ── AccionesRow ────────────────────────────────────────────────────────────

interface AccionesRowProps {
  turno: Turno
  confirmarPending: boolean
  completarPending: boolean
  ausentePending: boolean
  onConfirmar: (t: Turno) => void
  onCompletar: (t: Turno) => void
  onAusente: (t: Turno) => void
  onCancelar: (t: Turno) => void
  onReprogramar: (t: Turno) => void
}

function AccionesRow({
  turno, confirmarPending, completarPending, ausentePending,
  onConfirmar, onCompletar, onAusente, onCancelar, onReprogramar,
}: AccionesRowProps) {
  const t = useT()
  return (
    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
      {turno.estado === 'PENDIENTE' && (
        <Button size="sm" variant="ghost" loading={confirmarPending} onClick={() => onConfirmar(turno)}>
          {t('turnos.actions.confirm')}
        </Button>
      )}
      {(turno.estado === 'PENDIENTE' || turno.estado === 'CONFIRMADO' || turno.estado === 'REPROGRAMADO') && (
        <>
          <Button size="sm" variant="ghost" loading={completarPending} onClick={() => onCompletar(turno)}>
            {t('turnos.actions.complete')}
          </Button>
          <Button size="sm" variant="ghost" loading={ausentePending} onClick={() => onAusente(turno)}>
            {t('turnos.actions.absent')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onReprogramar(turno)}>
            {t('turnos.actions.reschedule')}
          </Button>
          <Button size="sm" variant="danger" onClick={() => onCancelar(turno)}>
            {t('turnos.actions.cancel')}
          </Button>
        </>
      )}
    </div>
  )
}

// ── TableroView ────────────────────────────────────────────────────────────

interface TableroViewProps {
  fecha: string
  turnos: Turno[]
  horarios: HorarioAgenda[]
  duracion: number
  intervalo: number
  confirmarPending: boolean
  completarPending: boolean
  ausentePending: boolean
  onConfirmar: (t: Turno) => void
  onCompletar: (t: Turno) => void
  onAusente: (t: Turno) => void
  onCancelar: (t: Turno) => void
  onReprogramar: (t: Turno) => void
  onAgregarEnSlot: (fecha: string, horaInicio: string) => void
}

function TableroView({
  fecha, turnos, horarios, duracion, intervalo,
  confirmarPending, completarPending, ausentePending,
  onConfirmar, onCompletar, onAusente, onCancelar, onReprogramar, onAgregarEnSlot,
}: TableroViewProps) {
  const t = useT()
  const dia = getDiaSemana(fecha)
  const franjas = horarios.filter((h) => h.dia_semana === dia && h.activo)

  if (franjas.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-400">
        {t('turnos.noSchedule')}
      </div>
    )
  }

  const globalStart = Math.min(...franjas.map((f) => timeToMinutes(f.hora_inicio)))
  const globalEnd   = Math.max(...franjas.map((f) => timeToMinutes(f.hora_fin)))
  const paso = duracion + intervalo

  const celdas = []
  for (let s = globalStart; s + duracion <= globalEnd; s += paso) {
    const enHorario = franjas.some(
      (f) => timeToMinutes(f.hora_inicio) <= s && s + duracion <= timeToMinutes(f.hora_fin),
    )
    const horaInicioStr = minutesToTime(s)
    const horaFinStr    = minutesToTime(s + duracion)
    const inicioISO = new Date(`${fecha}T${horaInicioStr}:00`)
    const finISO    = new Date(`${fecha}T${horaFinStr}:00`)
    const turnoOcupa =
      turnos.find(
        (turno) => new Date(turno.fecha_hora_inicio) < finISO && new Date(turno.fecha_hora_fin) > inicioISO,
      ) ?? null
    celdas.push({ horaInicio: horaInicioStr, horaFin: horaFinStr, enHorario, turno: turnoOcupa })
  }

  return (
    <div className="space-y-1.5">
      {celdas.map((celda) => {
        const borderColor = !celda.enHorario
          ? 'border-l-gray-200'
          : !celda.turno
            ? 'border-l-green-400'
            : celda.turno.estado === 'CONFIRMADO' ? 'border-l-blue-500'
            : celda.turno.estado === 'PENDIENTE'  ? 'border-l-yellow-400'
            : celda.turno.estado === 'COMPLETADO' ? 'border-l-gray-400'
            : celda.turno.estado === 'CANCELADO'  ? 'border-l-red-300'
            : 'border-l-orange-400'
        const bgClass = !celda.enHorario ? 'bg-gray-50' : 'bg-white'

        return (
          <div
            key={celda.horaInicio}
            className={`flex items-center gap-3 border-l-4 ${borderColor} ${bgClass} rounded-r-lg px-4 py-3 border border-gray-100`}
          >
            <span className="text-xs font-mono text-gray-500 w-20 shrink-0">
              {celda.horaInicio}–{celda.horaFin}
            </span>
            <div className="flex-1 min-w-0">
              {!celda.enHorario && <span className="text-xs text-gray-300">—</span>}
              {celda.enHorario && !celda.turno && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-green-600 font-medium">{t('turnos.free')}</span>
                  <button
                    onClick={() => onAgregarEnSlot(fecha, celda.horaInicio)}
                    className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 rounded px-1.5 py-0.5 hover:bg-blue-50 transition-colors shrink-0"
                  >
                    {t('turnos.addInSlot')}
                  </button>
                </div>
              )}
              {celda.turno && (
                <>
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {celda.turno.nombre_usuario ?? `${t('turnos.person')}${celda.turno.id_usuario}`}
                  </p>
                  {celda.turno.motivo && (
                    <p className="text-xs text-gray-400 truncate">{celda.turno.motivo}</p>
                  )}
                </>
              )}
            </div>
            {celda.turno && (
              <Badge variant={ESTADO_VARIANT[celda.turno.estado]}>
                {t(`turnos.status.${celda.turno.estado}` as Parameters<typeof t>[0])}
              </Badge>
            )}
            {celda.turno && (
              <AccionesRow
                turno={celda.turno}
                confirmarPending={confirmarPending}
                completarPending={completarPending}
                ausentePending={ausentePending}
                onConfirmar={onConfirmar}
                onCompletar={onCompletar}
                onAusente={onAusente}
                onCancelar={onCancelar}
                onReprogramar={onReprogramar}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── CalendarioMes ──────────────────────────────────────────────────────────

interface CalendarioMesProps {
  fecha: string
  turnosMes: Turno[]
  bloqueos: BloqueoAgenda[]
  onDiaClick: (dateStr: string) => void
}

function CalendarioMes({ fecha, turnosMes, bloqueos, onDiaClick }: CalendarioMesProps) {
  const t = useT()
  const ref   = new Date(fecha + 'T12:00:00')
  const year  = ref.getFullYear()
  const month = ref.getMonth()

  const firstDay    = new Date(year, month, 1)
  const startDow    = firstDay.getDay()
  const startOffset = startDow === 0 ? 6 : startDow - 1

  const gridStart = new Date(firstDay)
  gridStart.setDate(gridStart.getDate() - startOffset)

  const today = toDateInput(new Date())

  const turnosPorDia: Record<string, Turno[]> = {}
  for (const tr of turnosMes) {
    const d = tr.fecha_hora_inicio.slice(0, 10)
    if (!turnosPorDia[d]) turnosPorDia[d] = []
    turnosPorDia[d].push(tr)
  }

  const days: { date: string; enMes: boolean }[] = []
  const cur = new Date(gridStart)
  for (let i = 0; i < 42; i++) {
    days.push({ date: toDateInput(cur), enMes: cur.getMonth() === month })
    cur.setDate(cur.getDate() + 1)
  }
  const visibleDays = days[35].enMes ? days : days.slice(0, 35)

  const dayHeaders = t('turnos.calendar.days').split(',')

  const bloqueoLabel = (tipo: TipoBloqueo) => t(`turnos.blockType.${tipo}` as Parameters<typeof t>[0])

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-visible">
      <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200 rounded-t-xl overflow-hidden">
        {dayHeaders.map((d) => (
          <div key={d} className="text-center text-xs font-semibold text-gray-400 py-2">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
        {visibleDays.map(({ date, enMes }) => {
          const turnos      = turnosPorDia[date] ?? []
          const confirmados = turnos.filter((tr) => tr.estado === 'CONFIRMADO').length
          const pendientes  = turnos.filter((tr) => tr.estado === 'PENDIENTE').length
          const completados = turnos.filter((tr) => tr.estado === 'COMPLETADO').length
          const bloqueados  = bloqueosDia(date, bloqueos)
          const isToday     = date === today
          const tieneBloq   = enMes && bloqueados.length > 0

          return (
            <button
              key={date}
              onClick={() => onDiaClick(date)}
              disabled={!enMes}
              className={`relative min-h-[80px] p-2 text-left flex flex-col transition-colors group ${
                !enMes
                  ? 'bg-gray-50 opacity-30 cursor-default'
                  : tieneBloq
                    ? 'bg-red-50 hover:bg-red-100'
                    : isToday
                      ? 'bg-blue-50 hover:bg-blue-100'
                      : 'hover:bg-gray-50'
              }`}
            >
              <span className={`text-sm font-semibold leading-none ${
                isToday
                  ? 'text-white bg-blue-600 rounded-full w-6 h-6 flex items-center justify-center'
                  : enMes ? 'text-gray-800' : 'text-gray-300'
              }`}>
                {new Date(date + 'T12:00:00').getDate()}
              </span>

              {tieneBloq && (
                <>
                  <span className="mt-1 text-[10px] leading-none font-semibold text-red-600 bg-red-100 rounded px-1 py-0.5 truncate max-w-full">
                    {bloqueados[0].motivo ?? bloqueoLabel(bloqueados[0].tipo)}
                  </span>
                  {/* Tooltip personalizado */}
                  <div className="pointer-events-none absolute bottom-full left-0 z-[100] mb-1 hidden group-hover:block min-w-[160px] max-w-[220px] rounded-lg border border-red-200 bg-white shadow-lg px-3 py-2">
                    {bloqueados.map((b) => (
                      <div key={b.id_bloqueo} className="text-[11px] leading-snug">
                        <span className="font-semibold text-red-700">{bloqueoLabel(b.tipo)}</span>
                        {b.motivo && (
                          <span className="text-gray-600"> — {b.motivo}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {(confirmados > 0 || pendientes > 0 || completados > 0) && (
                <div className="mt-1 flex flex-wrap gap-0.5">
                  {confirmados > 0 && (
                    <span className="text-[10px] leading-none font-semibold bg-blue-100 text-blue-700 rounded px-1 py-0.5">
                      {confirmados}C
                    </span>
                  )}
                  {pendientes > 0 && (
                    <span className="text-[10px] leading-none font-semibold bg-yellow-100 text-yellow-700 rounded px-1 py-0.5">
                      {pendientes}P
                    </span>
                  )}
                  {completados > 0 && (
                    <span className="text-[10px] leading-none font-semibold bg-gray-100 text-gray-500 rounded px-1 py-0.5">
                      {completados}✓
                    </span>
                  )}
                </div>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-4 px-3 py-2 bg-gray-50 border-t border-gray-100 text-xs text-gray-400 rounded-b-xl overflow-hidden">
        <span><span className="font-semibold text-blue-600">C</span> {t('turnos.calendar.legendConfirmed')}</span>
        <span><span className="font-semibold text-yellow-600">P</span> {t('turnos.calendar.legendPending')}</span>
        <span><span className="font-semibold text-gray-500">✓</span> {t('turnos.calendar.legendCompleted')}</span>
        <span className="text-red-400 font-semibold">{t('turnos.calendar.legendBlocked')}</span>
      </div>
    </div>
  )
}

// ── TurnosTab ──────────────────────────────────────────────────────────────

type AccionConfirmacion = 'confirmar' | 'completar' | 'ausente'

export function TurnosTab({
  agendaId,
  institucionId,
  duracion,
}: {
  agendaId: number
  institucionId: number
  duracion: number
}) {
  const qc = useQueryClient()
  const t = useT()
  const { lang } = useLang()
  const [fecha, setFecha]                 = useState(toDateInput(new Date()))
  const [cancelando, setCancelando]       = useState<Turno | null>(null)
  const [motivoCancelacion, setMotivoCancelacion] = useState('')
  const [confirmando, setConfirmando]     = useState<{ turno: Turno; accion: AccionConfirmacion } | null>(null)
  const [reprogramando, setReprogramando] = useState<Turno | null>(null)
  const [view, setView]                   = useState<'mes' | 'tablero' | 'lista'>('tablero')
  const [nuevoTurnoOpen, setNuevoTurnoOpen] = useState(false)
  const [nuevoTurnoSlot, setNuevoTurnoSlot] = useState<{ fecha: string; horaInicio: string } | null>(null)
  const [cobrandoTurno, setCobrandoTurno] = useState<Turno | null>(null)

  const mesKey = fecha.slice(0, 7)

  const prevTurnoIds = useRef<Set<number> | null>(null)

  const { data: configData } = useQuery({
    queryKey: ['agenda-config', agendaId],
    queryFn: () => agendaService.getConfig(agendaId),
  })

  const notifIntervaloSeg = configData?.data?.data?.notif_intervalo_seg ?? 30
  const notifBrowser      = configData?.data?.data?.notif_browser ?? false
  const notifSonido       = configData?.data?.data?.notif_sonido ?? false
  const refetchMs: number | false = notifIntervaloSeg > 0 ? notifIntervaloSeg * 1000 : false

  const { data, isLoading } = useQuery({
    queryKey: ['turnos-rango', agendaId, fecha],
    queryFn: () => turnoService.getByRango(agendaId, startOfDay(fecha), endOfDay(fecha)),
    enabled: view !== 'mes',
    refetchInterval: view !== 'mes' ? refetchMs : false,
  })

  const { data: mesDatos, isLoading: mesLoading } = useQuery({
    queryKey: ['turnos-mes', agendaId, mesKey],
    queryFn: () => turnoService.getByRango(agendaId, startOfMonth(fecha), endOfMonth(fecha)),
    enabled: view === 'mes',
  })

  const { data: horariosData } = useQuery({
    queryKey: ['horarios', agendaId],
    queryFn: () => horarioService.getByAgenda(agendaId),
  })

  const { data: bloqueosData } = useQuery({
    queryKey: ['bloqueos-activos', agendaId],
    queryFn: () => bloqueoService.getActivos(agendaId),
  })

  const { data: institucionData } = useQuery({
    queryKey: ['institucion', institucionId],
    queryFn: () => institucionService.getById(institucionId),
  })

  const moduloCajaActivo        = institucionData?.data?.data?.modulo_caja ?? false
  const permiteRegistroRapido   = institucionData?.data?.data?.permite_registro_rapido ?? false

  const { data: cajaData } = useQuery({
    queryKey: ['caja-inst', institucionId],
    queryFn: () => cajaService.getByInstitucion(institucionId),
    enabled: moduloCajaActivo,
    retry: false,
  })

  const cajaId: number | null = cajaData?.data?.data?.id_caja ?? null

  const turnos: Turno[]           = data?.data?.data ?? []
  const turnosMes: Turno[]        = mesDatos?.data?.data ?? []
  const horarios: HorarioAgenda[] = horariosData?.data?.data ?? []
  const bloqueos: BloqueoAgenda[] = bloqueosData?.data?.data ?? []
  const intervalo                 = configData?.data?.data?.intervalo_entre_turnos ?? 0
  const bloqueosHoy               = bloqueosDia(fecha, bloqueos)

  useEffect(() => {
    prevTurnoIds.current = null
  }, [fecha, agendaId])

  useEffect(() => {
    if (notifBrowser && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }, [notifBrowser])

  useEffect(() => {
    if (view === 'mes') return
    if (!data) return  // evita inicializar con el array vacío por defecto antes de que cargue la query
    const ids = new Set(turnos.map((tr) => tr.id_turno))
    if (prevTurnoIds.current === null) {
      prevTurnoIds.current = ids
      return
    }
    const newIds = [...ids].filter((id) => !prevTurnoIds.current!.has(id))
    prevTurnoIds.current = ids
    if (newIds.length === 0) return

    if (notifBrowser && 'Notification' in window && Notification.permission === 'granted') {
      new Notification('Nuevo turno', {
        body: `${newIds.length} nuevo${newIds.length > 1 ? 's turnos' : ' turno'} para este día`,
        icon: '/icon-192x192.png',
      })
    }
    if (notifSonido) {
      try {
        const AudioCtx = window.AudioContext || (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (AudioCtx) {
          const ctx  = new AudioCtx()
          const osc  = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.frequency.value = 880
          osc.type = 'sine'
          gain.gain.setValueAtTime(0.3, ctx.currentTime)
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
          osc.start(ctx.currentTime)
          osc.stop(ctx.currentTime + 0.5)
        }
      } catch { /* audio not available */ }
    }
  }, [turnos])

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['turnos-rango', agendaId, fecha] })
    qc.invalidateQueries({ queryKey: ['turnos-mes', agendaId, mesKey] })
  }

  const confirmarMutation = useMutation({
    mutationFn: (id: number) => turnoService.confirmar(agendaId, id),
    onSuccess: () => { toast.success(t('turnos.toasts.confirmed')); invalidate(); setConfirmando(null) },
    onError: (err) => toast.error(apiError(err, t('turnos.toasts.confirmError'))),
  })

  const completarMutation = useMutation({
    mutationFn: (id: number) => turnoService.completar(agendaId, id),
    onSuccess: () => { toast.success(t('turnos.toasts.completed')); invalidate(); setConfirmando(null) },
    onError: (err) => toast.error(apiError(err, t('turnos.toasts.completeError'))),
  })

  const ausenteMutation = useMutation({
    mutationFn: (id: number) => turnoService.marcarAusente(agendaId, id),
    onSuccess: () => { toast.success(t('turnos.toasts.markedAbsent')); invalidate(); setConfirmando(null) },
    onError: (err) => toast.error(apiError(err, t('turnos.toasts.absentError'))),
  })

  const cancelarMutation = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) =>
      turnoService.cancelar(agendaId, id, 'PROFESIONAL', motivo || undefined),
    onSuccess: () => { toast.success(t('turnos.toasts.cancelled')); invalidate(); setCancelando(null) },
    onError: (err) => toast.error(apiError(err, t('turnos.toasts.cancelError'))),
  })

  const changeDate = (delta: number) => {
    const d = new Date(fecha + 'T12:00:00')
    if (view === 'mes') {
      d.setDate(1)
      d.setMonth(d.getMonth() + delta)
    } else {
      d.setDate(d.getDate() + delta)
    }
    setFecha(toDateInput(d))
  }

  const isToday        = fecha === toDateInput(new Date())
  const isCurrentMonth = mesKey === toDateInput(new Date()).slice(0, 7)

  const pending =
    confirmarMutation.isPending || completarMutation.isPending ||
    ausenteMutation.isPending   || cancelarMutation.isPending

  const handleCancelar   = (tr: Turno) => { setCancelando(tr); setMotivoCancelacion('') }
  const handleConfirmar  = (tr: Turno) => setConfirmando({ turno: tr, accion: 'confirmar' })
  const handleCompletar  = (tr: Turno) => {
    if (moduloCajaActivo && cajaId !== null) {
      setCobrandoTurno(tr)
    } else {
      setConfirmando({ turno: tr, accion: 'completar' })
    }
  }
  const handleAusente    = (tr: Turno) => setConfirmando({ turno: tr, accion: 'ausente' })
  const handleReprogramar = (tr: Turno) => setReprogramando(tr)
  const handleDiaClick  = (dateStr: string) => { setFecha(dateStr); setView('tablero') }
  const handleAgregarEnSlot = (f: string, horaInicio: string) => {
    setNuevoTurnoSlot({ fecha: f, horaInicio })
    setNuevoTurnoOpen(true)
  }

  function executeConfirmacion() {
    if (!confirmando) return
    const id = confirmando.turno.id_turno
    if (confirmando.accion === 'confirmar') confirmarMutation.mutate(id)
    else if (confirmando.accion === 'completar') completarMutation.mutate(id)
    else ausenteMutation.mutate(id)
  }

  const accionesProps = {
    confirmarPending: confirmarMutation.isPending,
    completarPending: completarMutation.isPending,
    ausentePending:   ausenteMutation.isPending,
    onConfirmar: handleConfirmar,
    onCompletar: handleCompletar,
    onAusente:   handleAusente,
    onCancelar:  handleCancelar,
    onReprogramar: handleReprogramar,
  }

  const viewLabel = (v: 'mes' | 'tablero' | 'lista') =>
    v === 'mes' ? t('turnos.viewMonth') : v === 'tablero' ? t('turnos.viewBoard') : t('turnos.viewList')

  // Confirmation dialog labels
  const confirmDialogTitle = confirmando
    ? confirmando.accion === 'confirmar'
      ? t('turnos.actions.confirm')
      : confirmando.accion === 'completar'
        ? t('turnos.actions.complete')
        : t('turnos.actions.absent')
    : ''

  const confirmDialogQuestion = confirmando
    ? `${t(`turnos.confirmDialog.${confirmando.accion}` as Parameters<typeof t>[0])} ${confirmando.turno.nombre_usuario ?? `${t('turnos.person')}${confirmando.turno.id_usuario}`} ${t('turnos.confirmDialog.at')} ${formatHora(confirmando.turno.fecha_hora_inicio)}?`
    : ''

  const confirmDialogBtn = confirmando
    ? confirmando.accion === 'confirmar'
      ? t('turnos.confirmDialog.confirmBtn')
      : confirmando.accion === 'completar'
        ? t('turnos.confirmDialog.completeBtn')
        : t('turnos.confirmDialog.absentBtn')
    : ''

  return (
    <div className="space-y-4">

      {/* ── Barra de navegación ───────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => changeDate(-1)}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm hover:bg-gray-50"
        >
          {t('turnos.prev')}
        </button>

        {view === 'mes' ? (
          <span className="text-sm font-semibold text-gray-700 min-w-[150px] text-center">
            {mesLabel(fecha, lang)}
          </span>
        ) : (
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        )}

        <button
          onClick={() => changeDate(1)}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm hover:bg-gray-50"
        >
          {t('turnos.next')}
        </button>

        {view !== 'mes' && !isToday && (
          <button onClick={() => setFecha(toDateInput(new Date()))} className="text-sm text-blue-600 hover:underline">
            {t('turnos.today')}
          </button>
        )}
        {view === 'mes' && !isCurrentMonth && (
          <button onClick={() => setFecha(toDateInput(new Date()))} className="text-sm text-blue-600 hover:underline">
            {t('turnos.currentMonth')}
          </button>
        )}

        <div className="ml-auto flex items-center gap-1 rounded-lg border border-gray-200 p-0.5">
          {(['mes', 'tablero', 'lista'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                view === v ? 'bg-blue-600 text-white' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {viewLabel(v)}
            </button>
          ))}
        </div>

        {view !== 'mes' && (
          <span className="text-sm text-gray-500">
            {turnos.length} {turnos.length !== 1 ? t('turnos.countPlural') : t('turnos.countSingular')}
          </span>
        )}

        <Button size="sm" onClick={() => setNuevoTurnoOpen(true)}>
          {t('turnos.newButton')}
        </Button>
      </div>

      {/* ── Contenido ────────────────────────────────────────────── */}
      {view === 'mes' ? (
        mesLoading ? (
          <div className="flex justify-center py-10">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : (
          <CalendarioMes fecha={fecha} turnosMes={turnosMes} bloqueos={bloqueos} onDiaClick={handleDiaClick} />
        )
      ) : isLoading ? (
        <div className="flex justify-center py-10">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-3">
          <BloqueosBanner bloqueos={bloqueosHoy} />

          {view === 'tablero' ? (
            <TableroView
              fecha={fecha}
              turnos={turnos}
              horarios={horarios}
              duracion={duracion}
              intervalo={intervalo}
              {...accionesProps}
              onAgregarEnSlot={handleAgregarEnSlot}
            />
          ) : turnos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-400">
              {t('turnos.noAppointments')}
            </div>
          ) : (
            <div className="space-y-2">
              {turnos
                .sort((a, b) => a.fecha_hora_inicio.localeCompare(b.fecha_hora_inicio))
                .map((tr) => (
                  <div
                    key={tr.id_turno}
                    className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3"
                  >
                    <div className="w-28 shrink-0 text-sm font-mono text-gray-700">
                      {formatHora(tr.fecha_hora_inicio)} – {formatHora(tr.fecha_hora_fin)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {tr.nombre_usuario ?? `${t('turnos.person')}${tr.id_usuario}`}
                      </p>
                      {tr.motivo && <p className="text-xs text-gray-400 truncate">{tr.motivo}</p>}
                    </div>
                    <Badge variant={ESTADO_VARIANT[tr.estado]}>
                      {t(`turnos.status.${tr.estado}` as Parameters<typeof t>[0])}
                    </Badge>
                    <AccionesRow turno={tr} {...accionesProps} />
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      <NuevoTurnoModal
        open={nuevoTurnoOpen}
        onClose={() => { setNuevoTurnoOpen(false); setNuevoTurnoSlot(null) }}
        agendaId={agendaId}
        institucionId={institucionId}
        permiteRegistroRapido={permiteRegistroRapido}
        onSuccess={() => { setNuevoTurnoOpen(false); setNuevoTurnoSlot(null); invalidate() }}
        slotPreseleccionado={nuevoTurnoSlot ?? undefined}
      />

      {/* ── Modal cancelar ──────────────────────────────────────── */}
      <Modal open={!!cancelando} onClose={() => setCancelando(null)} title={t('turnos.cancelTitle')}>
        <p className="text-sm text-gray-600 mb-3">
          {t('turnos.cancelQuestion')}{' '}
          <strong>{cancelando?.nombre_usuario ?? `${t('turnos.person')}${cancelando?.id_usuario}`}</strong>{' '}
          {t('turnos.cancelAt')} {cancelando ? formatHora(cancelando.fecha_hora_inicio) : ''}?
        </p>
        <div className="space-y-1 mb-4">
          <label className="text-sm font-medium text-gray-700">{t('turnos.cancelReason')}</label>
          <input
            type="text"
            value={motivoCancelacion}
            onChange={(e) => setMotivoCancelacion(e.target.value)}
            placeholder={t('turnos.cancelReasonPlaceholder')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCancelando(null)}>{t('turnos.goBack')}</Button>
          <Button
            variant="danger"
            loading={cancelarMutation.isPending || pending}
            onClick={() =>
              cancelando && cancelarMutation.mutate({ id: cancelando.id_turno, motivo: motivoCancelacion })
            }
          >
            {t('turnos.confirmCancel')}
          </Button>
        </div>
      </Modal>

      {/* ── Modal confirmar / completar / ausente ────────────────── */}
      <Modal open={!!confirmando} onClose={() => setConfirmando(null)} title={confirmDialogTitle}>
        <p className="text-sm text-gray-600 mb-5">{confirmDialogQuestion}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmando(null)}>{t('turnos.goBack')}</Button>
          <Button
            loading={confirmarMutation.isPending || completarMutation.isPending || ausenteMutation.isPending}
            onClick={executeConfirmacion}
          >
            {confirmDialogBtn}
          </Button>
        </div>
      </Modal>

      <ReprogramarModal
        open={!!reprogramando}
        turno={reprogramando}
        agendaId={agendaId}
        onClose={() => setReprogramando(null)}
        onSuccess={() => { setReprogramando(null); invalidate() }}
      />

      {cajaId !== null && (
        <CobrarTurnoModal
          open={!!cobrandoTurno}
          onClose={() => setCobrandoTurno(null)}
          turno={cobrandoTurno}
          cajaId={cajaId}
          agendaId={agendaId}
          precioPorDefecto={configData?.data?.data?.precio_turno ?? 0}
          onSuccess={() => { setCobrandoTurno(null); invalidate() }}
        />
      )}
    </div>
  )
}
