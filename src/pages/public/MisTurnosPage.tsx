import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { institucionService } from '@/services/institucion.service'
import { agendaService } from '@/services/agenda.service'
import { slotService } from '@/services/slot.service'
import { turnoService } from '@/services/turno.service'
import { useAuthStore } from '@/store/authStore'
import { BottomNav } from '@/components/public/BottomNav'
import { DateStrip } from '@/components/public/DateStrip'
import { PWAHead } from '@/components/public/PWAHead'
import { PullToRefresh } from '@/components/ui/PullToRefresh'
import type { Turno, EstadoTurno, Slot, AgendaConfig } from '@/types/entities.types'

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const STATUS_COLOR: Record<EstadoTurno, string> = {
  CONFIRMADO: '#16a34a',
  PENDIENTE: '#d97706',
  PENDIENTE_PAGO: '#d97706',
  COMPLETADO: '#6b7280',
  CANCELADO: '#dc2626',
  AUSENTE: '#dc2626',
  REPROGRAMADO: '#2563eb',
}

const STATUS_BG: Record<EstadoTurno, string> = {
  CONFIRMADO: '#f0fdf4',
  PENDIENTE: '#fffbeb',
  PENDIENTE_PAGO: '#fffbeb',
  COMPLETADO: '#f9fafb',
  CANCELADO: '#fef2f2',
  AUSENTE: '#fef2f2',
  REPROGRAMADO: '#eff6ff',
}

const STATUS_LABEL: Record<EstadoTurno, string> = {
  PENDIENTE: 'Pendiente',
  PENDIENTE_PAGO: 'Pago pendiente',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  AUSENTE: 'Ausente',
  COMPLETADO: 'Completado',
  REPROGRAMADO: 'Reprogramado',
}

const ACTIVE_STATES: EstadoTurno[] = ['PENDIENTE_PAGO', 'PENDIENTE', 'CONFIRMADO', 'REPROGRAMADO']

export default function MisTurnosPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { userId } = useAuthStore()

  const [cancelTarget, setCancelTarget] = useState<Turno | null>(null)
  const [cancelMotivo, setCancelMotivo] = useState('')
  const [reprogramarTarget, setReprogramarTarget] = useState<Turno | null>(null)
  const [reprogramarStep, setReprogramarStep] = useState<'date' | 'slot'>('date')
  const [reprogramarDate, setReprogramarDate] = useState('')
  const [reprogramarSlot, setReprogramarSlot] = useState<Slot | null>(null)

  const { data: instData } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
  })
  const institucion = instData?.data?.data
  const accentColor = institucion?.color_tema ?? '#2563eb'

  useEffect(() => {
    if (institucion && institucion.modulo_reparto && !institucion.modulo_agendas) {
      navigate(`/i/${dns}/menu`, { replace: true })
    }
  }, [institucion, dns, navigate])

  const { data: agendasData } = useQuery({
    queryKey: ['agendas-inst', institucion?.id_institucion],
    queryFn: () => agendaService.getByInstitucion(institucion!.id_institucion),
    enabled: !!institucion,
  })
  const agendas = agendasData?.data?.data ?? []
  const agendaIdSet = new Set(agendas.map((a) => a.id_agenda))
  const agendaNameMap = Object.fromEntries(agendas.map((a) => [a.id_agenda, a.nombre]))
  const anyAgendaId = agendas[0]?.id_agenda

  const { data: turnosData, isLoading } = useQuery({
    queryKey: ['mis-turnos', userId, institucion?.id_institucion],
    queryFn: () => turnoService.getByUsuario(anyAgendaId!, userId!),
    enabled: !!anyAgendaId && !!userId,
  })

  const allTurnos: Turno[] = (turnosData?.data?.data ?? [])
    .filter((t) => agendaIdSet.has(t.id_agenda))
    .sort((a, b) => a.fecha_hora_inicio.localeCompare(b.fecha_hora_inicio))

  const now = new Date()

  // Solo turnos con estado activo Y fecha futura
  const upcoming = allTurnos.filter(
    (t) => ACTIVE_STATES.includes(t.estado) && new Date(t.fecha_hora_inicio) > now,
  )

  // Turnos activos pero ya pasados (ej: REPROGRAMADO del 27/5) + terminados → historial
  const past = allTurnos
    .filter((t) => !ACTIVE_STATES.includes(t.estado) || new Date(t.fecha_hora_inicio) <= now)
    .reverse()

  const cancelMutation = useMutation({
    mutationFn: () =>
      turnoService.cancelar(cancelTarget!.id_agenda, cancelTarget!.id_turno, 'PERSONA', cancelMotivo || undefined),
    onSuccess: () => {
      toast.success('Turno cancelado')
      qc.invalidateQueries({ queryKey: ['mis-turnos'] })
      setCancelTarget(null)
      setCancelMotivo('')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? 'No se pudo cancelar el turno')
    },
  })

  const { data: reprogramarConfigData } = useQuery({
    queryKey: ['agenda-config', reprogramarTarget?.id_agenda],
    queryFn: () => agendaService.getConfig(reprogramarTarget!.id_agenda),
    enabled: !!reprogramarTarget,
  })
  const reprogramarConfig: AgendaConfig | undefined = reprogramarConfigData?.data?.data
  const today = new Date().toISOString().slice(0, 10)
  const reprogramarMinDate = reprogramarConfig ? addDays(today, reprogramarConfig.dias_anticipacion_min) : today
  const reprogramarMaxDate = reprogramarConfig ? addDays(today, reprogramarConfig.dias_anticipacion_max) : addDays(today, 60)

  const { data: reprogramarSlotsData, isLoading: reprogramarSlotsLoading } = useQuery({
    queryKey: ['reprogramar-slots', reprogramarTarget?.id_agenda, reprogramarDate],
    queryFn: () => slotService.getSlots(reprogramarTarget!.id_agenda, reprogramarDate),
    enabled: !!reprogramarTarget && !!reprogramarDate && reprogramarStep === 'slot',
  })
  const reprogramarSlots: Slot[] = reprogramarSlotsData?.data?.data ?? []

  const reprogramarMutation = useMutation({
    mutationFn: () =>
      turnoService.reprogramar(
        reprogramarTarget!.id_agenda,
        reprogramarTarget!.id_turno,
        `${reprogramarDate}T${reprogramarSlot!.hora_inicio}`,
      ),
    onSuccess: () => {
      toast.success('Turno reprogramado')
      qc.invalidateQueries({ queryKey: ['mis-turnos'] })
      qc.invalidateQueries({ queryKey: ['slots'] })
      closeReprogramar()
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? 'No se pudo reprogramar el turno')
    },
  })

  const closeReprogramar = () => {
    setReprogramarTarget(null)
    setReprogramarStep('date')
    setReprogramarDate('')
    setReprogramarSlot(null)
  }

  const handleRefresh = async () => {
    await qc.invalidateQueries({ queryKey: ['mis-turnos', userId, institucion?.id_institucion] })
  }

  return (
    <PullToRefresh onRefresh={handleRefresh} color={accentColor}>
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {institucion && (
        <PWAHead
          dns={dns!}
          name={institucion.nombre}
          color={accentColor}
          iconUrl={institucion.logo_url}
        />
      )}
      {/* Header branding */}
      <header className="px-5 pt-12 pb-5 text-white" style={{ backgroundColor: accentColor }}>
        <div className="max-w-lg mx-auto flex items-center gap-3">
          {institucion?.logo_url && (
            <img src={institucion.logo_url} alt="" className="h-8 object-contain shrink-0" />
          )}
          <div>
            <h1 className="text-lg font-bold leading-tight">{institucion?.nombre ?? '...'}</h1>
            <p className="text-xs text-white/70">Mis turnos</p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-5 pb-28 space-y-6">
        {isLoading ? (
          <SkeletonList />
        ) : allTurnos.length === 0 ? (
          <EmptyState accentColor={accentColor} onReservar={() => navigate(`/i/${dns}/reservar`)} />
        ) : (
          <>
            {/* Próximos */}
            {upcoming.length > 0 && (
              <section className="space-y-3">
                <SectionLabel text="Próximos" />
                {upcoming.map((t, i) => (
                  <TurnoCard
                    key={t.id_turno}
                    turno={t}
                    agendaName={agendaNameMap[t.id_agenda] ?? '—'}
                    featured={i === 0}
                    accentColor={accentColor}
                    onCancel={ACTIVE_STATES.includes(t.estado) ? () => { setCancelTarget(t); setCancelMotivo('') } : null}
                    onReprogramar={ACTIVE_STATES.includes(t.estado) ? () => setReprogramarTarget(t) : null}
                  />
                ))}
              </section>
            )}

            {/* Historial */}
            {past.length > 0 && (
              <section className="space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <SectionLabel text="Historial reciente" />
                  {past.length > 3 && (
                    <Link
                      to={`/i/${dns}/historial`}
                      className="text-xs font-semibold"
                      style={{ color: accentColor }}
                    >
                      Ver todo ({past.length}) →
                    </Link>
                  )}
                </div>
                {past.slice(0, 3).map((t) => {
                  const esPasadoActivo = ACTIVE_STATES.includes(t.estado) && new Date(t.fecha_hora_inicio) <= now
                  return (
                    <TurnoCard
                      key={t.id_turno}
                      turno={t}
                      agendaName={agendaNameMap[t.id_agenda] ?? '—'}
                      featured={false}
                      accentColor={accentColor}
                      onCancel={null}
                      onReprogramar={null}
                      sinResolver={esPasadoActivo}
                    />
                  )
                })}
                {past.length > 3 && (
                  <Link
                    to={`/i/${dns}/historial`}
                    className="flex items-center justify-center w-full py-3 rounded-2xl border border-gray-200 bg-white text-sm font-semibold shadow-sm active:bg-gray-50 transition-colors"
                    style={{ color: accentColor }}
                  >
                    Ver historial completo
                  </Link>
                )}
              </section>
            )}
          </>
        )}
      </main>

      <BottomNav dns={dns!} accentColor={accentColor} moduloReparto={institucion?.modulo_reparto} />

      {/* Sheet: reprogramar turno */}
      {reprogramarTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
          onClick={(e) => { if (e.target === e.currentTarget) closeReprogramar() }}
        >
          <div className="w-full max-w-lg bg-white rounded-t-3xl px-5 pt-4 pb-8 space-y-4 shadow-2xl">
            <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-2" />

            <div className="flex items-center gap-3">
              {reprogramarStep === 'slot' && (
                <button
                  onClick={() => { setReprogramarStep('date'); setReprogramarSlot(null) }}
                  className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-100 shrink-0"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M15 19L8 12L15 5" stroke="#374151" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
              <h3 className="text-base font-bold text-gray-900">
                {reprogramarStep === 'date' ? 'Elegí la nueva fecha' : 'Elegí el horario'}
              </h3>
            </div>

            <div className="bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3">
              <p className="text-sm font-semibold text-gray-800">{agendaNameMap[reprogramarTarget.id_agenda]}</p>
              <p className="text-xs text-gray-500 mt-0.5">Actual: {formatDateTime(reprogramarTarget.fecha_hora_inicio)}</p>
            </div>

            {reprogramarConfig?.max_reprogramaciones != null &&
              (reprogramarTarget.cant_reprogramaciones ?? 0) >= reprogramarConfig.max_reprogramaciones ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center mx-auto">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M12 9V13M12 17H12.01M5.07183 19H18.9282C20.4678 19 21.4301 17.3333 20.6603 16L13.7321 4C12.9623 2.66667 11.0377 2.66667 10.2679 4L3.33975 16C2.56995 17.3333 3.53223 19 5.07183 19Z" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <p className="text-sm font-semibold text-gray-800">Límite de reprogramaciones alcanzado</p>
                <p className="text-xs text-gray-400">
                  Este turno ya fue reprogramado {reprogramarTarget.cant_reprogramaciones} vez{(reprogramarTarget.cant_reprogramaciones ?? 0) !== 1 ? 'es' : ''}.
                  El máximo permitido es {reprogramarConfig.max_reprogramaciones}.
                </p>
                <button
                  onClick={closeReprogramar}
                  className="mt-2 w-full py-3.5 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600"
                >
                  Cerrar
                </button>
              </div>
            ) : reprogramarStep === 'date' && (
              <>
                <DateStrip
                  minDate={reprogramarMinDate}
                  maxDate={reprogramarMaxDate}
                  value={reprogramarDate}
                  onChange={setReprogramarDate}
                  accentColor={accentColor}
                />
                <button
                  disabled={!reprogramarDate}
                  onClick={() => setReprogramarStep('slot')}
                  className="w-full py-4 rounded-2xl text-white font-semibold text-sm shadow-md disabled:opacity-40 active:opacity-80 transition-opacity"
                  style={{ backgroundColor: accentColor }}
                >
                  Ver horarios disponibles
                </button>
              </>
            )}

            {reprogramarStep === 'slot' && (
              <>
                <p className="text-sm font-medium text-gray-600 capitalize">
                  {new Date(reprogramarDate + 'T12:00:00').toLocaleDateString('es-AR', {
                    weekday: 'long', day: 'numeric', month: 'long',
                  })}
                </p>
                {reprogramarSlotsLoading ? (
                  <div className="grid grid-cols-3 gap-2.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="h-14 rounded-2xl bg-gray-100 animate-pulse" />
                    ))}
                  </div>
                ) : reprogramarSlots.length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-gray-400 text-sm">No hay horarios disponibles.</p>
                    <button
                      onClick={() => setReprogramarStep('date')}
                      className="mt-2 text-sm font-semibold"
                      style={{ color: accentColor }}
                    >
                      Elegir otra fecha
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 max-h-48 overflow-y-auto">
                    {reprogramarSlots.map((slot) => {
                      const isSelected = reprogramarSlot?.hora_inicio === slot.hora_inicio
                      return (
                        <button
                          key={slot.hora_inicio}
                          onClick={() => setReprogramarSlot(slot)}
                          className="py-4 rounded-2xl text-sm font-bold shadow-sm transition-all active:scale-95 border"
                          style={isSelected
                            ? { backgroundColor: accentColor, color: 'white', borderColor: accentColor }
                            : { backgroundColor: 'white', color: '#374151', borderColor: '#f3f4f6' }
                          }
                        >
                          {slot.hora_inicio.slice(0, 5)}
                        </button>
                      )
                    })}
                  </div>
                )}

                {reprogramarSlot && (
                  <button
                    disabled={reprogramarMutation.isPending}
                    onClick={() => reprogramarMutation.mutate()}
                    className="w-full py-4 rounded-2xl text-white font-bold text-sm shadow-md disabled:opacity-50 active:opacity-80 transition-opacity"
                    style={{ backgroundColor: accentColor }}
                  >
                    {reprogramarMutation.isPending
                      ? 'Reprogramando…'
                      : `Confirmar a las ${reprogramarSlot.hora_inicio.slice(0, 5)}`}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Sheet: cancelar turno */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
          onClick={(e) => { if (e.target === e.currentTarget) setCancelTarget(null) }}
        >
          <div className="w-full max-w-lg bg-white rounded-t-3xl px-5 pt-4 pb-8 space-y-4 shadow-2xl animate-[slideUp_0.2s_ease-out]">
            <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-2" />
            <h3 className="text-base font-bold text-gray-900">Cancelar turno</h3>
            <div className="bg-red-50 border border-red-100 rounded-2xl px-4 py-3">
              <p className="text-sm font-semibold text-gray-800">{agendaNameMap[cancelTarget.id_agenda]}</p>
              <p className="text-sm text-gray-500 mt-0.5">{formatDateTime(cancelTarget.fecha_hora_inicio)}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Motivo (opcional)</label>
              <textarea
                value={cancelMotivo}
                onChange={(e) => setCancelMotivo(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-red-300 resize-none bg-gray-50"
                placeholder="¿Por qué cancelás?"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setCancelTarget(null)}
                className="flex-1 py-3.5 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 active:bg-gray-50 transition-colors"
              >
                Volver
              </button>
              <button
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate()}
                className="flex-1 py-3.5 rounded-2xl text-white text-sm font-semibold bg-red-500 active:bg-red-600 disabled:opacity-50 transition-colors"
              >
                {cancelMutation.isPending ? 'Cancelando…' : 'Cancelar turno'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </PullToRefresh>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionLabel({ text }: { text: string }) {
  return (
    <p className="text-xs font-bold uppercase tracking-widest text-gray-400 px-0.5">{text}</p>
  )
}

function TurnoCard({
  turno, agendaName, featured, accentColor, onCancel, onReprogramar, sinResolver = false,
}: {
  turno: Turno
  agendaName: string
  featured: boolean
  accentColor: string
  onCancel: (() => void) | null
  onReprogramar: (() => void) | null
  sinResolver?: boolean
}) {
  const color = STATUS_COLOR[turno.estado]
  const bg = STATUS_BG[turno.estado]
  const d = new Date(turno.fecha_hora_inicio)
  const dateDay = d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
  const dateTime = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })

  if (featured) {
    return (
      <div className="rounded-3xl overflow-hidden shadow-sm" style={{ backgroundColor: accentColor }}>
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-1">Próximo turno</p>
              <p className="text-white font-bold text-lg leading-tight">{agendaName}</p>
            </div>
            <span
              className="px-2.5 py-1 rounded-full text-xs font-bold"
              style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: 'white' }}
            >
              {STATUS_LABEL[turno.estado]}
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between">
            <div>
              <p className="text-white/70 text-xs capitalize">{dateDay}</p>
              <p className="text-white font-bold text-3xl">{dateTime}</p>
            </div>
            {(onReprogramar || onCancel) && (
              <div className="flex gap-2">
                {onReprogramar && (
                  <button
                    onClick={onReprogramar}
                    className="px-4 py-2 rounded-2xl text-xs font-bold transition-colors active:opacity-80"
                    style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: 'white' }}
                  >
                    Reprogramar
                  </button>
                )}
                {onCancel && (
                  <button
                    onClick={onCancel}
                    className="px-4 py-2 rounded-2xl text-xs font-bold transition-colors active:opacity-80"
                    style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: 'white' }}
                  >
                    Cancelar
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden flex">
      <div className="w-1 shrink-0" style={{ backgroundColor: color }} />
      <div className="flex-1 px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 text-sm leading-tight truncate">{agendaName}</p>
            <p className="text-xs text-gray-400 mt-0.5 capitalize">{dateDay} · {dateTime}</p>
          </div>
          <span
            className="shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold"
            style={{ backgroundColor: bg, color }}
          >
            {STATUS_LABEL[turno.estado]}
          </span>
        </div>
        {turno.motivo && (
          <p className="text-xs text-gray-400 italic mt-1.5 truncate">"{turno.motivo}"</p>
        )}
        {sinResolver && (
          <p className="text-[10px] text-amber-500 font-medium mt-1.5">Pendiente de resolución por el local</p>
        )}
        {(onReprogramar || onCancel) && (
          <div className="mt-2 flex items-center gap-3">
            {onReprogramar && (
              <button
                onClick={onReprogramar}
                className="text-xs font-semibold"
                style={{ color: accentColor }}
              >
                Reprogramar
              </button>
            )}
            {onCancel && (
              <button onClick={onCancel} className="text-xs text-red-400 font-semibold">
                Cancelar
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function EmptyState({ accentColor, onReservar }: { accentColor: string; onReservar: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center pt-16 pb-8 px-6 text-center space-y-5">
      <div
        className="w-20 h-20 rounded-3xl flex items-center justify-center"
        style={{ backgroundColor: `${accentColor}18` }}
      >
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
          <path d="M8 7V3M16 7V3M7 11H17M5 21H19C20.1046 21 21 20.1046 21 19V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V19C3 20.1046 3.89543 21 5 21Z" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div>
        <p className="text-base font-bold text-gray-800">Sin turnos por ahora</p>
        <p className="text-sm text-gray-400 mt-1">Reservá tu primer turno en segundos</p>
      </div>
      <button
        onClick={onReservar}
        className="px-8 py-3.5 rounded-2xl text-white font-semibold text-sm shadow-md active:opacity-80 transition-opacity"
        style={{ backgroundColor: accentColor }}
      >
        Reservar turno
      </button>
    </div>
  )
}

function SkeletonCard({ big = false }: { big?: boolean }) {
  return (
    <div className={`bg-white animate-pulse rounded-3xl ${big ? 'h-36' : 'h-20'} shadow-sm`}>
      <div className="p-4 space-y-3">
        <div className="flex justify-between">
          <div className="space-y-1.5">
            <div className="h-3.5 bg-gray-200 rounded-full w-28" />
            <div className="h-3 bg-gray-100 rounded-full w-40" />
          </div>
          <div className="h-6 bg-gray-200 rounded-full w-20" />
        </div>
        {big && <div className="h-8 bg-gray-100 rounded-full w-20 mt-4" />}
      </div>
    </div>
  )
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      <SkeletonCard big />
      <SkeletonCard />
      <SkeletonCard />
    </div>
  )
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long',
    hour: '2-digit', minute: '2-digit',
  })
}
