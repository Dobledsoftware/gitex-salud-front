import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { sistemaService } from '@/services/sistema.service'
import { configuracionPlataformaService } from '@/services/configuracionPlataforma.service'
import { useT } from '@/i18n/LangContext'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import type { AgendaRecordatorioResumen, EjecucionLog, SchedulerEstado } from '@/types/entities.types'

function InfoTooltip({ text, position = 'right' }: { text: string; position?: 'right' | 'left' }) {
  const posClass = position === 'left' ? 'right-0 top-6' : 'left-0 top-6'
  return (
    <span className="relative inline-flex items-center group">
      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-gray-300 text-gray-400 text-[10px] font-bold leading-none cursor-default select-none hover:border-blue-400 hover:text-blue-500 transition-colors">
        i
      </span>
      <span className={`absolute z-50 w-72 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs text-gray-600 shadow-lg leading-relaxed opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-150 ${posClass}`}>
        {text}
      </span>
    </span>
  )
}

function fmtDate(dt: string) {
  return new Date(dt).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

export default function SistemaPage() {
  const qc = useQueryClient()
  const t = useT()

  const [historyModal, setHistoryModal] = useState<SchedulerEstado | null>(null)
  const [pendingInterval, setPendingInterval] = useState<{
    nombre: string
    descripcion: string
    currentMins: number
    newMins: number
  } | null>(null)
  const [pendingScheduler, setPendingScheduler] = useState<{
    nombre: string
    descripcion: string
    newActivo: boolean
  } | null>(null)
  const [pendingRecordatorio, setPendingRecordatorio] = useState<{
    agendaId: number
    nombreAgenda: string
    habilitado: boolean
  } | null>(null)
  const [intervalInput, setIntervalInput] = useState<Record<string, string>>({})

  const [configForm, setConfigForm] = useState({ mp_access_token: '', mp_sandbox: true, mp_email_contacto: '' })

  const SCHEDULER_INFO: Record<string, string> = {
    recordatorios: t('sistema.scheduledTasks') === 'Scheduled tasks'
      ? 'Checks confirmed appointments between 23–25 hours in the future and sends a reminder email to the client. Only sends one email per appointment. Only affects agendas with reminders enabled below.'
      : 'Revisa los turnos confirmados con fecha entre 23 y 25 horas en el futuro y envía un email de recordatorio al cliente. Solo envía un correo por turno. Afecta únicamente las agendas con el switch de recordatorios encendido en la sección de abajo.',
    'pago-cleanup': t('sistema.scheduledTasks') === 'Scheduled tasks'
      ? 'Automatically cancels appointments that remained in "Pending payment" status without the client completing payment within the allowed time (default 30 minutes). Immediately frees the slot for another user to book.'
      : 'Cancela automáticamente los turnos que quedaron en estado "Pendiente de pago" sin que el cliente completara el pago dentro del tiempo permitido (por defecto 30 minutos). Libera el slot inmediatamente para que otro usuario pueda reservarlo.',
    'turno-ausente': t('sistema.scheduledTasks') === 'Scheduled tasks'
      ? 'Automatically marks confirmed, rescheduled or pending appointments as ABSENT when more than 48 hours have passed since their start time without the owner resolving them. The time window is configurable via the "turno.ausente.horas-ventana" property (default: 48h).'
      : 'Marca automáticamente como AUSENTE los turnos confirmados, reprogramados o pendientes que llevan más de 48 horas desde su fecha de inicio sin que el local los haya resuelto. La ventana de tiempo es configurable mediante la propiedad "turno.ausente.horas-ventana" (por defecto: 48hs).',
    facturacion: t('sistema.scheduledTasks') === 'Scheduled tasks'
      ? 'Generates and closes billing periods for each active institution once per day. Calculates the amount based on the configured plan and billing method. Does not send payment requests automatically — that is triggered manually or via Mercado Pago integration.'
      : 'Genera y cierra los períodos de facturación de cada institución activa una vez por día. Calcula el monto según el plan configurado y el método de facturación. No envía cobros automáticamente — eso se dispara manualmente o mediante la integración con Mercado Pago.',
  }

  const schedulerNames: Record<string, string> = {
    recordatorios: t('sistema.schedulers.recordatorios'),
    'pago-cleanup': t('sistema.schedulers.pago-cleanup'),
    facturacion: t('sistema.schedulers.facturacion'),
    'turno-ausente': t('sistema.schedulers.turno-ausente'),
    'reparto-horario': t('sistema.schedulers.reparto-horario'),
  }

  const SECTION_INFO = {
    tareas: t('sistema.scheduledTasks') === 'Scheduled tasks'
      ? 'Scheduled tasks are processes that the server runs automatically at fixed intervals. Pausing a task does not remove it from the system: the interval keeps running, but the task does nothing until resumed. Useful to temporarily stop functions without restarting the server.'
      : 'Las tareas programadas son procesos que el servidor ejecuta automáticamente en intervalos fijos. Pausar una tarea no la elimina del sistema: el intervalo sigue corriendo, pero la tarea no hace nada hasta que se reanude. Es útil para detener funciones temporalmente sin reiniciar el servidor.',
    recordatorios: t('sistema.scheduledTasks') === 'Scheduled tasks'
      ? 'Each agenda can opt in or out of automatic reminders. When the switch is on, clients of that agenda will receive an email ~24h before their appointment. The "reminders" task above must also be active for emails to be sent.'
      : 'Cada agenda puede participar o no en el envío de recordatorios automáticos. Cuando el switch está encendido, los clientes de esa agenda recibirán un email ~24 h antes de su turno. Para que los emails se envíen, la tarea "recordatorios" de la sección de arriba también debe estar activa.',
  }

  const { data: configData } = useQuery({
    queryKey: ['plataforma-config'],
    queryFn: () => configuracionPlataformaService.get(),
    staleTime: 60_000,
  })
  const config = configData?.data?.data

  useEffect(() => {
    if (config) {
      setConfigForm(f => ({
        ...f,
        mp_sandbox: config.mp_sandbox,
        mp_email_contacto: config.mp_email_contacto ?? '',
      }))
    }
  }, [config?.mp_token_set, config?.mp_sandbox, config?.mp_email_contacto])

  const mutConfig = useMutation({
    mutationFn: () => configuracionPlataformaService.update({
      mp_access_token: configForm.mp_access_token || undefined,
      mp_sandbox: configForm.mp_sandbox,
      mp_email_contacto: configForm.mp_email_contacto || undefined,
    }),
    onSuccess: () => {
      toast.success(t('sistema.plataformaConfig.saved'))
      qc.invalidateQueries({ queryKey: ['plataforma-config'] })
      setConfigForm(f => ({ ...f, mp_access_token: '' }))
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const { data, isLoading } = useQuery({
    queryKey: ['sistema-recordatorios'],
    queryFn: () => sistemaService.getResumenRecordatorios(),
  })
  const resumen: AgendaRecordatorioResumen[] = data?.data?.data ?? []

  const patchMutation = useMutation({
    mutationFn: ({ agendaId, habilitado }: { agendaId: number; habilitado: boolean }) =>
      sistemaService.patchRecordatorios(agendaId, habilitado),
    onSuccess: (_, vars) => {
      toast.success(vars.habilitado ? t('sistema.toasts.remindersOn') : t('sistema.toasts.remindersOff'))
      qc.invalidateQueries({ queryKey: ['sistema-recordatorios'] })
    },
    onError: () => toast.error(t('sistema.toasts.updateError')),
  })

  const { data: schedulersData } = useQuery({
    queryKey: ['sistema-schedulers'],
    queryFn: () => sistemaService.getSchedulers(),
    refetchInterval: 30000,
  })
  const schedulers: SchedulerEstado[] = schedulersData?.data?.data ?? []

  const schedulerMutation = useMutation({
    mutationFn: ({ nombre, activo }: { nombre: string; activo: boolean }) =>
      sistemaService.patchScheduler(nombre, activo),
    onSuccess: (_, vars) => {
      toast.success(vars.activo ? t('sistema.toasts.resumed') : t('sistema.toasts.paused'))
      qc.invalidateQueries({ queryKey: ['sistema-schedulers'] })
    },
    onError: () => toast.error(t('sistema.toasts.stateError')),
  })

  const intervalMutation = useMutation({
    mutationFn: ({ nombre, ms }: { nombre: string; ms: number }) =>
      sistemaService.patchSchedulerIntervalo(nombre, ms),
    onSuccess: (_, vars) => {
      toast.success(t('sistema.tasks.intervalUpdated'))
      setIntervalInput((prev) => ({ ...prev, [vars.nombre]: '' }))
      setPendingInterval(null)
      qc.invalidateQueries({ queryKey: ['sistema-schedulers'] })
    },
    onError: () => toast.error(t('sistema.tasks.intervalError')),
  })

  const porInstitucion = resumen.reduce<Record<string, AgendaRecordatorioResumen[]>>((acc, a) => {
    const key = a.nombre_institucion
    if (!acc[key]) acc[key] = []
    acc[key].push(a)
    return acc
  }, {})

  const habilitadas = resumen.filter((a) => a.recordatorios_habilitados).length

  function handleIntervalSave(s: SchedulerEstado) {
    const raw = intervalInput[s.nombre]?.trim()
    if (!raw) return
    const newMins = parseInt(raw, 10)
    if (isNaN(newMins) || newMins < 1) {
      toast.error(t('sistema.tasks.intervalError'))
      return
    }
    const currentMins = Math.round(s.intervaloMs / 60_000)
    setPendingInterval({ nombre: s.nombre, descripcion: schedulerNames[s.nombre] ?? s.descripcion, currentMins, newMins })
  }

  function confirmIntervalChange() {
    if (!pendingInterval) return
    intervalMutation.mutate({ nombre: pendingInterval.nombre, ms: pendingInterval.newMins * 60_000 })
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t('sistema.panelTitle')}</h1>
        <p className="text-sm text-gray-500 mt-1">{t('sistema.panelSubtitle')}</p>
      </div>

      {/* Tareas programadas */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-gray-800">{t('sistema.scheduledTasks')}</h2>
          <InfoTooltip text={SECTION_INFO.tareas} />
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-visible">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 rounded-t-xl">
                <th className="text-left text-xs font-semibold text-gray-400 uppercase px-4 py-2.5">
                  {t('sistema.tasks.task')}
                </th>
                <th className="text-left text-xs font-semibold text-gray-400 uppercase px-4 py-2.5 hidden sm:table-cell">
                  {t('sistema.tasks.interval')}
                </th>
                <th className="text-left text-xs font-semibold text-gray-400 uppercase px-4 py-2.5 hidden md:table-cell w-52">
                  {t('sistema.tasks.intervalLabel')}
                </th>
                <th className="text-center text-xs font-semibold text-gray-400 uppercase px-4 py-2.5 w-24">
                  {t('sistema.tasks.active')}
                </th>
                <th className="text-center text-xs font-semibold text-gray-400 uppercase px-4 py-2.5 w-24">
                  {t('sistema.tasks.history')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {schedulers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-gray-400">
                    {t('sistema.tasks.loading')}
                  </td>
                </tr>
              ) : (
                schedulers.map((s) => {
                  const currentMins = Math.round(s.intervaloMs / 60_000)
                  const inputVal = intervalInput[s.nombre] ?? ''

                  return (
                    <tr key={s.nombre} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-800">{schedulerNames[s.nombre] ?? s.descripcion}</p>
                          {SCHEDULER_INFO[s.nombre] && (
                            <InfoTooltip text={SCHEDULER_INFO[s.nombre]} />
                          )}
                        </div>
                        <p className="text-xs text-gray-400 font-mono mt-0.5">{s.nombre}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">{s.intervalo}</td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            placeholder={String(currentMins)}
                            value={inputVal}
                            onChange={(e) =>
                              setIntervalInput((prev) => ({ ...prev, [s.nombre]: e.target.value }))
                            }
                            onKeyDown={(e) => e.key === 'Enter' && handleIntervalSave(s)}
                            className="w-20 rounded border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <span className="text-xs text-gray-400">min</span>
                          {inputVal && (
                            <button
                              onClick={() => handleIntervalSave(s)}
                              className="rounded border border-blue-500 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 transition-colors"
                            >
                              {t('sistema.tasks.intervalSave')}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Toggle
                          checked={s.activo}
                          disabled={schedulerMutation.isPending}
                          onChange={(val) =>
                            setPendingScheduler({ nombre: s.nombre, descripcion: schedulerNames[s.nombre] ?? s.descripcion, newActivo: val })
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => setHistoryModal(s)}
                          className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-500 hover:bg-gray-50 transition-colors"
                        >
                          {s.ultimasEjecuciones.length > 0
                            ? `${s.ultimasEjecuciones.length} ▾`
                            : '—'}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recordatorios por agenda */}
      <section className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-gray-800">{t('sistema.reminders.section')}</h2>
            <InfoTooltip text={SECTION_INFO.recordatorios} position="left" />
          </div>
          {resumen.length > 0 && (
            <div className="flex gap-3 shrink-0">
              <div className="text-center min-w-[56px]">
                <p className="text-2xl font-bold text-green-700">{habilitadas}</p>
                <p className="text-xs text-green-600 leading-tight">{t('sistema.reminders.active')}</p>
              </div>
              <div className="text-center min-w-[56px]">
                <p className="text-2xl font-bold text-gray-400">{resumen.length - habilitadas}</p>
                <p className="text-xs text-gray-400 leading-tight">{t('sistema.reminders.inactive')}</p>
              </div>
              <div className="text-center min-w-[56px]">
                <p className="text-2xl font-bold text-gray-700">{resumen.length}</p>
                <p className="text-xs text-gray-500 leading-tight">{t('sistema.reminders.total')}</p>
              </div>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-10">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : resumen.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-400">
            {t('sistema.reminders.noAgendas')}
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(porInstitucion).map(([institucion, agendas]) => (
              <div key={institucion} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                  <h3 className="text-sm font-semibold text-gray-700">{institucion}</h3>
                </div>
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left text-xs font-semibold text-gray-400 uppercase px-4 py-2.5">
                        {t('sistema.reminders.agenda')}
                      </th>
                      <th className="text-center text-xs font-semibold text-gray-400 uppercase px-4 py-2.5 w-40">
                        {t('sistema.reminders.reminder24h')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {agendas.map((agenda) => (
                      <tr key={agenda.id_agenda} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-gray-800">{agenda.nombre_agenda}</td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <Toggle
                              checked={agenda.recordatorios_habilitados}
                              disabled={patchMutation.isPending}
                              onChange={(val) =>
                                setPendingRecordatorio({
                                  agendaId: agenda.id_agenda,
                                  nombreAgenda: agenda.nombre_agenda,
                                  habilitado: val,
                                })
                              }
                            />
                            <span className={`text-[10px] font-medium ${agenda.recordatorios_habilitados ? 'text-blue-600' : 'text-gray-400'}`}>
                              {agenda.recordatorios_habilitados ? t('sistema.status.active') : t('sistema.status.inactive')}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Configuración de plataforma */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-gray-800">{t('sistema.plataformaConfig.title')}</h2>
          <p className="text-sm text-gray-400">{t('sistema.plataformaConfig.desc')}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('sistema.plataformaConfig.mpToken')}</label>
              {config?.mp_token_set && !configForm.mp_access_token && (
                <p className="text-xs text-green-600 mb-1">{t('sistema.plataformaConfig.mpTokenSet')}</p>
              )}
              {!config?.mp_token_set && (
                <p className="text-xs text-gray-400 mb-1">{t('sistema.plataformaConfig.mpTokenNotSet')}</p>
              )}
              <input
                type="password"
                placeholder={t('sistema.plataformaConfig.mpTokenPlaceholder')}
                value={configForm.mp_access_token}
                onChange={e => setConfigForm(f => ({ ...f, mp_access_token: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('sistema.plataformaConfig.mpEmailContacto')}</label>
              <input
                type="email"
                placeholder="plataforma@ejemplo.com"
                value={configForm.mp_email_contacto}
                onChange={e => setConfigForm(f => ({ ...f, mp_email_contacto: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={configForm.mp_sandbox ?? config?.mp_sandbox ?? true}
                onChange={e => setConfigForm(f => ({ ...f, mp_sandbox: e.target.checked }))}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">{t('sistema.plataformaConfig.mpSandbox')}</span>
            </label>
            <Button onClick={() => mutConfig.mutate()} loading={mutConfig.isPending}>
              {t('sistema.plataformaConfig.saveBtn')}
            </Button>
          </div>
        </div>
      </section>

      {/* ── Modal historial de ejecuciones ── */}
      <Modal
        open={!!historyModal}
        onClose={() => setHistoryModal(null)}
        title={`${t('sistema.tasks.history')} — ${historyModal?.descripcion ?? ''}`}
        maxWidth="2xl"
      >
        <HistoryTable logs={historyModal?.ultimasEjecuciones ?? []} t={t} />
      </Modal>

      {/* ── Modal confirmación de intervalo ── */}
      <Modal
        open={!!pendingInterval}
        onClose={() => setPendingInterval(null)}
        title={t('sistema.tasks.confirmIntervalTitle')}
      >
        {pendingInterval && (
          <>
            <p className="text-sm text-gray-600 mb-5">
              ¿Cambiar el intervalo de <strong>{pendingInterval.descripcion}</strong> de{' '}
              <span className="font-semibold text-gray-800">{pendingInterval.currentMins} min</span>{' '}
              a{' '}
              <span className="font-semibold text-blue-700">{pendingInterval.newMins} min</span>?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPendingInterval(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                loading={intervalMutation.isPending}
                onClick={confirmIntervalChange}
              >
                {t('sistema.tasks.confirmIntervalBtn')}
              </Button>
            </div>
          </>
        )}
      </Modal>

      {/* ── Modal confirmación activar/pausar tarea programada ── */}
      <Modal
        open={!!pendingScheduler}
        onClose={() => setPendingScheduler(null)}
        title={pendingScheduler?.newActivo ? 'Reanudar tarea' : 'Pausar tarea'}
        maxWidth="sm"
      >
        {pendingScheduler && (
          <>
            <p className="text-sm text-gray-600 mb-5">
              {pendingScheduler.newActivo
                ? <>¿Reanudar la tarea <strong>{pendingScheduler.descripcion}</strong>? Volverá a ejecutarse automáticamente.</>
                : <>¿Pausar la tarea <strong>{pendingScheduler.descripcion}</strong>? El intervalo seguirá corriendo pero no hará nada hasta que se reanude.</>
              }
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPendingScheduler(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant={pendingScheduler.newActivo ? 'primary' : 'danger'}
                loading={schedulerMutation.isPending}
                onClick={() => {
                  schedulerMutation.mutate({ nombre: pendingScheduler.nombre, activo: pendingScheduler.newActivo })
                  setPendingScheduler(null)
                }}
              >
                {pendingScheduler.newActivo ? 'Reanudar' : 'Pausar'}
              </Button>
            </div>
          </>
        )}
      </Modal>

      {/* ── Modal confirmación recordatorio por agenda ── */}
      <Modal
        open={!!pendingRecordatorio}
        onClose={() => setPendingRecordatorio(null)}
        title={pendingRecordatorio?.habilitado ? 'Activar recordatorio' : 'Desactivar recordatorio'}
        maxWidth="sm"
      >
        {pendingRecordatorio && (
          <>
            <p className="text-sm text-gray-600 mb-5">
              {pendingRecordatorio.habilitado
                ? <>¿Activar recordatorios automáticos para <strong>{pendingRecordatorio.nombreAgenda}</strong>? Los clientes recibirán un email ~24 h antes de su turno.</>
                : <>¿Desactivar recordatorios automáticos para <strong>{pendingRecordatorio.nombreAgenda}</strong>? Los clientes dejarán de recibir emails de recordatorio.</>
              }
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPendingRecordatorio(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant={pendingRecordatorio.habilitado ? 'primary' : 'danger'}
                loading={patchMutation.isPending}
                onClick={() => {
                  patchMutation.mutate({
                    agendaId: pendingRecordatorio.agendaId,
                    habilitado: pendingRecordatorio.habilitado,
                  })
                  setPendingRecordatorio(null)
                }}
              >
                {pendingRecordatorio.habilitado ? 'Activar' : 'Desactivar'}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}

function HistoryTable({ logs, t }: { logs: EjecucionLog[]; t: ReturnType<typeof useT> }) {
  if (logs.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-gray-400">{t('sistema.tasks.historyEmpty')}</p>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="px-4 py-2 text-left font-semibold text-gray-500 whitespace-nowrap">
              {t('sistema.tasks.colFecha')}
            </th>
            <th className="px-4 py-2 text-left font-semibold text-gray-500">
              {t('sistema.tasks.colEstado')}
            </th>
            <th className="px-4 py-2 text-left font-semibold text-gray-500">
              {t('sistema.tasks.colProcesados')}
            </th>
            <th className="px-4 py-2 text-left font-semibold text-gray-500">
              {t('sistema.tasks.colError')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {logs.map((log, i) => (
            <tr key={i} className="hover:bg-gray-50">
              <td className="px-4 py-2 font-mono text-gray-500 whitespace-nowrap">
                {new Date(log.fecha).toLocaleString('es-AR', {
                  day: '2-digit', month: '2-digit', year: 'numeric',
                  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
                })}
              </td>
              <td className="px-4 py-2">
                <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  log.estado === 'OK'
                    ? 'bg-green-50 text-green-700 ring-1 ring-green-200'
                    : 'bg-red-50 text-red-700 ring-1 ring-red-200'
                }`}>
                  {log.estado === 'OK' ? t('sistema.tasks.execOk') : t('sistema.tasks.execError')}
                </span>
              </td>
              <td className="px-4 py-2 font-mono text-gray-700">{log.procesados}</td>
              <td className="px-4 py-2 text-red-500 max-w-xs truncate" title={log.errorMsg ?? undefined}>
                {log.errorMsg ?? <span className="text-gray-300">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Toggle({ checked, disabled, onChange }: { checked: boolean; disabled: boolean; onChange: (val: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed ${checked ? 'bg-blue-600' : 'bg-gray-200'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  )
}
