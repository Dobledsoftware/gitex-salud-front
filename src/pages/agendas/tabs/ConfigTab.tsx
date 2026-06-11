import { useEffect, useState } from 'react'
import { useForm, useWatch, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { agendaService } from '@/services/agenda.service'
import { institucionService } from '@/services/institucion.service'
import { usuarioService } from '@/services/usuario.service'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { InfoTooltip } from '@/components/ui/InfoTooltip'
import { Modal } from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { ConfirmPasswordModal } from '@/components/ui/ConfirmPasswordModal'
import { useAuthStore } from '@/store/authStore'
import { useT } from '@/i18n/LangContext'
import type { Agenda, Usuario } from '@/types/entities.types'

const generalInfoSchema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  especialidad: z.string().optional(),
  descripcion: z.string().optional(),
  duracion_turno_minutos: z.coerce.number().min(5, 'Mínimo 5 min').max(480, 'Máximo 480 min'),
})
type GeneralInfoValues = z.infer<typeof generalInfoSchema>

const toOptPositive = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return undefined
  const n = Number(v)
  return n === 0 ? undefined : n
}

const schema = z
  .object({
    acepta_domingos: z.boolean().default(false),
    acepta_sabados: z.boolean().default(true),
    solo_dias_habiles: z.boolean().default(false),
    acepta_feriados: z.boolean().default(false),
    requiere_confirmacion: z.boolean().default(false),
    recordatorios_habilitados: z.boolean().default(false),
    marca_ausentes_habilitado: z.boolean().default(false),
    dias_anticipacion_min: z.coerce.number({ invalid_type_error: 'Debe ser un número' }).min(0, 'Debe ser ≥ 0'),
    dias_anticipacion_max: z.coerce.number({ invalid_type_error: 'Debe ser un número' }).min(1, 'Debe ser ≥ 1'),
    intervalo_entre_turnos: z.coerce.number({ invalid_type_error: 'Debe ser un número' }).min(0, 'Debe ser ≥ 0'),
    horas_min_cancelacion: z.coerce.number({ invalid_type_error: 'Debe ser un número' }).min(0, 'Debe ser ≥ 0'),
    max_turnos_por_dia: z.preprocess(toOptPositive, z.number().min(1, 'Debe ser ≥ 1').optional()),
    max_turnos_activos_usuario: z.preprocess(toOptPositive, z.number().min(1, 'Debe ser ≥ 1').optional()),
    max_reprogramaciones: z.preprocess(toOptPositive, z.number().min(1, 'Debe ser ≥ 1').optional()),
    notif_intervalo_seg: z.coerce.number().min(0, 'Debe ser ≥ 0').default(30),
    notif_browser: z.boolean().default(false),
    notif_sonido: z.boolean().default(false),
    notif_email_owner: z.boolean().default(false),
    requiere_anticipo: z.boolean().default(false),
    precio_turno: z.preprocess(
      (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
      z.number().min(0).optional()
    ),
    porcentaje_anticipo: z.preprocess(
      (v) => (v === '' || v === null || v === undefined ? 10 : Number(v)),
      z.number().min(1, 'Debe ser ≥ 1').max(100, 'Debe ser ≤ 100')
    ),
  })
  .refine(
    (d) => !d.requiere_anticipo || (d.precio_turno != null && d.precio_turno > 0),
    { message: 'Si se requiere anticipo, el precio del turno debe ser mayor a 0', path: ['precio_turno'] }
  )
  .refine((d) => d.dias_anticipacion_min < d.dias_anticipacion_max, {
    message: 'El mínimo de anticipación debe ser menor al máximo',
    path: ['dias_anticipacion_min'],
  })

type FormValues = z.infer<typeof schema>

interface Props { agendaId: number; agenda?: Agenda }

export function ConfigTab({ agendaId, agenda }: Props) {
  const qc = useQueryClient()
  const t = useT()
  const { rol } = useAuthStore()
  const canManageOwner = rol === 'SUPER_ADMIN' || rol === 'OWNER_INSTITUCION'
  const canEditInfo = rol === 'SUPER_ADMIN' || rol === 'OWNER_INSTITUCION'
  const [saved, setSaved] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['agenda-config', agendaId],
    queryFn: () => agendaService.getConfig(agendaId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
  const config = data?.data?.data

  const { data: instData } = useQuery({
    queryKey: ['institucion', agenda?.id_institucion],
    queryFn: () => institucionService.getById(agenda!.id_institucion),
    enabled: !!agenda?.id_institucion,
    staleTime: 60_000,
  })
  const mpConectado = instData?.data?.data?.mp_conectado ?? false

  const { register, handleSubmit, reset, watch, control, formState: { errors, isSubmitted } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      acepta_domingos: false, acepta_sabados: true, solo_dias_habiles: false, acepta_feriados: false,
      requiere_confirmacion: false, recordatorios_habilitados: false, marca_ausentes_habilitado: false,
      dias_anticipacion_min: 0, dias_anticipacion_max: 30,
      intervalo_entre_turnos: 0, horas_min_cancelacion: 2,
      max_turnos_por_dia: undefined, max_turnos_activos_usuario: undefined, max_reprogramaciones: undefined,
      notif_intervalo_seg: 30, notif_browser: false, notif_sonido: false, notif_email_owner: false,
      requiere_anticipo: false, precio_turno: undefined, porcentaje_anticipo: 10,
    },
  })

  const requiereAnticipo = useWatch({ control, name: 'requiere_anticipo' })

  useEffect(() => {
    const sub = watch(() => setSaved(false))
    return () => sub.unsubscribe()
  }, [watch])

  useEffect(() => {
    if (config) {
      reset({
        acepta_domingos: config.acepta_domingos ?? false,
        acepta_sabados: config.acepta_sabados ?? true,
        solo_dias_habiles: config.solo_dias_habiles ?? false,
        acepta_feriados: config.acepta_feriados ?? false,
        requiere_confirmacion: config.requiere_confirmacion ?? false,
        recordatorios_habilitados: config.recordatorios_habilitados ?? false,
        marca_ausentes_habilitado: config.marca_ausentes_habilitado ?? false,
        dias_anticipacion_min: config.dias_anticipacion_min ?? 0,
        dias_anticipacion_max: config.dias_anticipacion_max ?? 30,
        intervalo_entre_turnos: config.intervalo_entre_turnos ?? 0,
        horas_min_cancelacion: config.horas_min_cancelacion ?? 2,
        max_turnos_por_dia: config.max_turnos_por_dia ?? undefined,
        max_turnos_activos_usuario: config.max_turnos_activos_usuario ?? undefined,
        max_reprogramaciones: config.max_reprogramaciones ?? undefined,
        notif_intervalo_seg: config.notif_intervalo_seg ?? 30,
        notif_browser: config.notif_browser ?? false,
        notif_sonido: config.notif_sonido ?? false,
        notif_email_owner: config.notif_email_owner ?? false,
        requiere_anticipo: config.requiere_anticipo ?? false,
        precio_turno: config.precio_turno ?? undefined,
        porcentaje_anticipo: config.porcentaje_anticipo ?? 10,
      })
    }
  }, [config, reset])

  const saveMutation = useMutation({
    mutationFn: (values: FormValues) => {
      console.log('[ConfigTab] saving config:', JSON.stringify(values))
      return agendaService.saveConfig(agendaId, values)
    },
    onSuccess: () => {
      toast.success(t('config.saved'))
      setSaved(true)
      qc.invalidateQueries({ queryKey: ['agenda-config', agendaId] })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('config.saveError'))
    },
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
    {canEditInfo && agenda && (
      <GeneralInfoSection agendaId={agendaId} agenda={agenda} />
    )}
    <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-6">

      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-gray-700">{t('config.enabledDays')}</h3>
        <div className="grid grid-cols-2 gap-3">
          <CheckField label={t('config.acceptSaturdays')} tooltip="Permite que los usuarios reserven turnos los sábados." {...register('acepta_sabados')} />
          <CheckField label={t('config.acceptSundays')} tooltip="Permite que los usuarios reserven turnos los domingos." {...register('acepta_domingos')} />
          <CheckField label={t('config.acceptHolidays')} tooltip="Permite reservar turnos en días feriados nacionales." {...register('acepta_feriados')} />
          <CheckField label={t('config.workDaysOnly')} tooltip="Restringe las reservas solo a días hábiles (lunes a viernes, sin feriados). Tiene precedencia sobre las opciones de sábados y domingos." {...register('solo_dias_habiles')} />
        </div>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-700">{t('config.advanceBooking')}</h3>
        <div className="grid grid-cols-2 gap-4">
          <Input label={t('config.minDays')} type="number" min={0} error={errors.dias_anticipacion_min?.message} tooltip="Mínimo de días de anticipación para reservar. 0 = se puede reservar para el mismo día. 1 = solo desde mañana." {...register('dias_anticipacion_min')} />
          <Input label={t('config.maxDays')} type="number" min={1} error={errors.dias_anticipacion_max?.message} tooltip="Máximo de días hacia el futuro en que se puede reservar. Ej: 30 = solo se puede reservar dentro de los próximos 30 días." {...register('dias_anticipacion_max')} />
        </div>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-700">{t('config.limitsAndCancellation')}</h3>
        <div className="grid grid-cols-2 gap-4">
          <Input label={t('config.intervalBetweenSlots')} type="number" min={0} hint={t('config.noExtraInterval')} error={errors.intervalo_entre_turnos?.message} tooltip="Minutos de pausa entre un turno y el siguiente, además de la duración del turno. Útil para preparar el espacio entre atenciones. 0 = sin pausa." {...register('intervalo_entre_turnos')} />
          <Input label={t('config.maxPerDay')} type="number" min={0} hint={t('config.noLimit')} error={errors.max_turnos_por_dia?.message} tooltip="Cantidad máxima de turnos en total por día en esta agenda, sin importar el usuario. Vacío = sin límite." {...register('max_turnos_por_dia')} />
          <Input label={t('config.maxPerUser')} type="number" min={0} hint={t('config.noLimit')} error={errors.max_turnos_activos_usuario?.message} tooltip="Máximo de turnos activos simultáneos que puede tener un mismo usuario en esta agenda. Evita que acapare turnos. Vacío = sin límite." {...register('max_turnos_activos_usuario')} />
          <Input label={t('config.maxReprogramaciones')} type="number" min={0} hint={t('config.noLimit')} error={errors.max_reprogramaciones?.message} tooltip="Número máximo de veces que un usuario puede reprogramar un mismo turno. Vacío = sin límite." {...register('max_reprogramaciones')} />
          <Input label={t('config.minHoursToCancel')} type="number" min={0} error={errors.horas_min_cancelacion?.message} tooltip="Horas mínimas de anticipación para poder cancelar un turno. Ej: 24 = debe cancelar con al menos un día de antelación. 0 = puede cancelar en cualquier momento." {...register('horas_min_cancelacion')} />
        </div>
        <CheckField label={t('config.requiresConfirmation')} tooltip="El turno queda en estado 'Pendiente' hasta que un responsable lo confirme manualmente. Útil si querés revisar cada reserva antes de aprobarla." {...register('requiere_confirmacion')} />
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-gray-700">{t('config.autoReminders')}</h3>
        <CheckField label={t('config.reminderLabel')} tooltip="Envía un email de recordatorio automático al usuario antes del turno." {...register('recordatorios_habilitados')} />
        <p className="text-xs text-gray-400">{t('config.reminderHint')}</p>
        <CheckField label={t('config.autoMarkAbsent')} tooltip="Los turnos confirmados/pendientes que no fueron atendidos ni cancelados se marcan como AUSENTE automáticamente pasadas las horas de ventana del sistema (por defecto 48hs)." {...register('marca_ausentes_habilitado')} />
        <p className="text-xs text-gray-400">{t('config.autoMarkAbsentHint')}</p>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-700">{t('config.notifications')}</h3>
        <Input
          label={t('config.notifIntervalLabel')}
          type="number"
          min={0}
          hint={t('config.notifIntervalHint')}
          error={errors.notif_intervalo_seg?.message}
          tooltip="Segundos entre cada actualización automática de la lista de turnos. 0 = sin actualización automática."
          {...register('notif_intervalo_seg')}
        />
        <div className="space-y-2.5">
          <Controller
            control={control}
            name="notif_browser"
            render={({ field }) => (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  checked={!!field.value} onChange={(e) => field.onChange(e.target.checked)} onBlur={field.onBlur} name={field.name} />
                <span className="text-sm text-gray-700">{t('config.notifBrowserLabel')}</span>
                <InfoTooltip text="Muestra una notificación emergente del sistema operativo cuando llega un nuevo turno. Requiere que el navegador tenga permiso de notificaciones." />
              </label>
            )}
          />
          <Controller
            control={control}
            name="notif_sonido"
            render={({ field }) => (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  checked={!!field.value} onChange={(e) => field.onChange(e.target.checked)} onBlur={field.onBlur} name={field.name} />
                <span className="text-sm text-gray-700">{t('config.notifSoundLabel')}</span>
                <InfoTooltip text="Reproduce un sonido de alerta cuando se detecta un nuevo turno durante la actualización automática." />
              </label>
            )}
          />
          <Controller
            control={control}
            name="notif_email_owner"
            render={({ field }) => (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  checked={!!field.value} onChange={(e) => field.onChange(e.target.checked)} onBlur={field.onBlur} name={field.name} />
                <span className="text-sm text-gray-700">{t('config.notifEmailOwnerLabel')}</span>
                <InfoTooltip text="Cuando un cliente reserva un turno, se envía un email de aviso a los responsables de esta agenda y al owner de la institución." />
              </label>
            )}
          />
        </div>
        <p className="text-xs text-gray-400">{t('config.notifHint')}</p>
        <p className="text-xs text-amber-600">{t('config.notifPermissionWarning')}</p>
      </section>

      {mpConectado && rol !== 'OWNER_AGENDA' && (
      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-700">{t('config.advancePayment')}</h3>
        <Controller
          control={control}
          name="requiere_anticipo"
          render={({ field }) => (
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                checked={!!field.value}
                onChange={(e) => field.onChange(e.target.checked)}
                onBlur={field.onBlur}
                name={field.name}
              />
              <span className="text-sm text-gray-700">{t('config.requireAdvancePayment')}</span>
              <InfoTooltip text="Exige que el usuario pague un anticipo al reservar. El turno se confirma automáticamente al completar el pago vía Mercado Pago." />
            </label>
          )}
        />
        {requiereAnticipo && (
          <div className="grid grid-cols-2 gap-4">
            <Input label={t('config.appointmentPrice')} type="number" min={1} error={errors.precio_turno?.message} tooltip="Precio total del turno en pesos. Se usa como base para calcular el monto del anticipo." {...register('precio_turno')} />
            <Input label={t('config.advancePercentage')} type="number" min={1} max={100} hint="1–100" error={errors.porcentaje_anticipo?.message} tooltip="Porcentaje del precio del turno que se cobra como anticipo. Ej: 30 = se cobra el 30% del precio al reservar." {...register('porcentaje_anticipo')} />
          </div>
        )}
        <p className="text-xs text-gray-400">{t('config.advanceHint')}</p>
      </section>
      )}

      {isSubmitted && Object.keys(errors).length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 space-y-1">
          <p className="text-sm font-medium text-red-700">{t('config.validationErrors')}</p>
          <ul className="list-disc list-inside space-y-0.5">
            {Object.values(errors).map((err, i) =>
              err?.message ? <li key={i} className="text-sm text-red-600">{err.message}</li> : null
            )}
          </ul>
        </div>
      )}

      {saved && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-2">
          <svg className="w-4 h-4 text-green-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <p className="text-sm text-green-700 font-medium">{t('config.savedOk')}</p>
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" loading={saveMutation.isPending}>
          {t('config.saveButton')}
        </Button>
      </div>
    </form>

    {canManageOwner && agenda && (
      <OwnerAgendaSection agendaId={agendaId} agenda={agenda} />
    )}

    </div>
  )
}

function GeneralInfoSection({ agendaId, agenda }: { agendaId: number; agenda: Agenda }) {
  const qc = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<GeneralInfoValues>({
    resolver: zodResolver(generalInfoSchema),
    defaultValues: {
      nombre: agenda.nombre ?? '',
      especialidad: agenda.especialidad ?? '',
      descripcion: agenda.descripcion ?? '',
      duracion_turno_minutos: agenda.duracion_turno_minutos ?? 30,
    },
  })

  const updateMutation = useMutation({
    mutationFn: (values: GeneralInfoValues) =>
      agendaService.update(agendaId, {
        nombre: values.nombre,
        descripcion: values.descripcion,
        especialidad: values.especialidad || undefined,
        duracion_turno_minutos: values.duracion_turno_minutos,
      }),
    onSuccess: () => {
      toast.success('Datos generales actualizados')
      qc.invalidateQueries({ queryKey: ['agenda', agendaId] })
      qc.invalidateQueries({ queryKey: ['agendas'] })
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? 'Error al actualizar los datos')
    },
  })

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
      <h3 className="text-sm font-semibold text-gray-700">Datos generales</h3>
      <form onSubmit={handleSubmit((v) => updateMutation.mutate(v))} className="space-y-4">
        <Input
          label="Nombre de la agenda"
          required
          error={errors.nombre?.message}
          {...register('nombre')}
        />
        <Input
          label="Especialidad / Rol"
          placeholder="Ej: Cardiología, Corte de pelo, Yoga..."
          error={errors.especialidad?.message}
          {...register('especialidad')}
        />
        <div className="space-y-1">
          <label className="block text-sm font-medium text-gray-700">Descripción</label>
          <textarea
            rows={2}
            placeholder="Descripción breve de la agenda..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
            {...register('descripcion')}
          />
        </div>
        <Input
          label="Duración del turno (minutos)"
          type="number"
          min={5}
          max={480}
          required
          error={errors.duracion_turno_minutos?.message}
          {...register('duracion_turno_minutos')}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={updateMutation.isPending}>
            Guardar datos
          </Button>
        </div>
      </form>
    </section>
  )
}

function ownerAvatarBg(rol: string): string {
  switch (rol) {
    case 'SUPER_ADMIN': return 'bg-red-100 text-red-700'
    case 'OWNER_INSTITUCION': return 'bg-purple-100 text-purple-700'
    case 'OWNER_AGENDA': return 'bg-yellow-100 text-yellow-700'
    default: return 'bg-blue-100 text-blue-700'
  }
}

function ownerRolBadge(rol: string): 'success' | 'warning' | 'danger' | 'info' | 'default' {
  switch (rol) {
    case 'SUPER_ADMIN': return 'danger'
    case 'OWNER_INSTITUCION': return 'warning'
    case 'OWNER_AGENDA': return 'warning'
    default: return 'info'
  }
}

function initials(u: Usuario): string {
  return ((u.nombre?.[0] ?? '') + (u.apellido?.[0] ?? '')).toUpperCase() || '?'
}

function OwnerAgendaSection({ agendaId, agenda }: { agendaId: number; agenda: Agenda }) {
  const qc = useQueryClient()
  const { rol } = useAuthStore()
  const isSuperAdmin = rol === 'SUPER_ADMIN'
  const [modalOpen, setModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [pendingUsuario, setPendingUsuario] = useState<Usuario | null>(null)
  const [pendingAction, setPendingAction] = useState<'agregar' | 'quitar' | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmPasswordOpen, setConfirmPasswordOpen] = useState(false)

  const { data: usuariosData } = useQuery({
    queryKey: ['usuarios-inst', agenda.id_institucion],
    queryFn: () => usuarioService.getByInstitucion(agenda.id_institucion),
    enabled: !!agenda.id_institucion,
  })
  const todosUsuarios: Usuario[] = usuariosData?.data?.data ?? []
  const usuariosActivos: Usuario[] = todosUsuarios.filter((u) => !u.is_disabled)

  const responsablesIds: number[] = agenda.responsables ?? []
  const responsablesActuales = todosUsuarios.filter((u) => responsablesIds.includes(u.id_usuario))

  const usuariosFiltrados = usuariosActivos.filter((u) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      (u.nombre ?? '').toLowerCase().includes(q) ||
      (u.apellido ?? '').toLowerCase().includes(q) ||
      (u.username ?? '').toLowerCase().includes(q)
    )
  })

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ['agenda', agendaId] })
    qc.invalidateQueries({ queryKey: ['usuarios-inst', agenda.id_institucion] })
  }

  const mutAgregar = useMutation({
    mutationFn: ({ usuario, password }: { usuario: Usuario; password: string | null }) =>
      agendaService.agregarResponsable(agendaId, usuario.id_usuario, password),
    onSuccess: () => {
      toast.success('Responsable agregado')
      invalidar()
      setConfirmOpen(false)
      setConfirmPasswordOpen(false)
      setModalOpen(true)
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? 'Error al agregar el responsable')
      setConfirmPasswordOpen(false)
    },
  })

  const mutQuitar = useMutation({
    mutationFn: ({ usuario, password }: { usuario: Usuario; password: string | null }) =>
      agendaService.quitarResponsable(agendaId, usuario.id_usuario, password),
    onSuccess: () => {
      toast.success('Responsable quitado')
      invalidar()
      setConfirmOpen(false)
      setConfirmPasswordOpen(false)
      setModalOpen(true)
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? 'Error al quitar el responsable')
      setConfirmPasswordOpen(false)
    },
  })

  const isMutating = mutAgregar.isPending || mutQuitar.isPending

  const closeModal = () => { setModalOpen(false); setSearch('') }

  // Desde modal: siempre cierra el modal antes de abrir cualquier confirm
  const handleModalAsignar = (u: Usuario) => {
    closeModal()
    setPendingUsuario(u)
    setPendingAction('agregar')
    if (isSuperAdmin) {
      setConfirmOpen(true)
    } else {
      setConfirmPasswordOpen(true)
    }
  }

  const handleModalQuitar = (u: Usuario) => {
    closeModal()
    setPendingUsuario(u)
    setPendingAction('quitar')
    if (isSuperAdmin) {
      setConfirmOpen(true)
    } else {
      setConfirmPasswordOpen(true)
    }
  }

  // Desde sección card (fuera del modal)
  const handlePasswordConfirm = (password: string) => {
    if (!pendingUsuario || !pendingAction) return
    if (pendingAction === 'agregar') {
      mutAgregar.mutate({ usuario: pendingUsuario, password })
    } else {
      mutQuitar.mutate({ usuario: pendingUsuario, password })
    }
  }

  return (
    <>
      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-700">Responsables de la agenda</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              {responsablesActuales.length === 0
                ? 'Sin responsables asignados'
                : `${responsablesActuales.length} responsable${responsablesActuales.length > 1 ? 's' : ''} asignado${responsablesActuales.length > 1 ? 's' : ''}`}
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(true)}>
            + Gestionar
          </Button>
        </div>

        {responsablesActuales.length === 0 ? (
          <div className="flex items-center gap-3 p-4 rounded-lg border border-dashed border-gray-300">
            <div className="h-9 w-9 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <p className="text-sm text-gray-400">Ningún responsable asignado aún</p>
          </div>
        ) : (
          <div className="space-y-2">
            {responsablesActuales.map((u) => (
              <div key={u.id_usuario} className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 bg-gray-50">
                <div className={`h-9 w-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${ownerAvatarBg(u.rol)}`}>
                  {initials(u)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-gray-900">{u.nombre} {u.apellido}</p>
                    <Badge variant={ownerRolBadge(u.rol)}>{u.rol}</Badge>
                  </div>
                  <p className="text-xs text-gray-500 truncate mt-0.5">{u.username}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal gestión — permanece abierto */}
      <Modal open={modalOpen} onClose={() => { setModalOpen(false); setSearch('') }} title="Gestionar responsables" maxWidth="2xl">
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Buscar por nombre, apellido o username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
            {usuariosFiltrados.length === 0 ? (
              <p className="text-center py-8 text-sm text-gray-400">No se encontraron usuarios</p>
            ) : (
              usuariosFiltrados.map((u) => {
                const esResponsable = responsablesIds.includes(u.id_usuario)
                return (
                  <div
                    key={u.id_usuario}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                      esResponsable
                        ? 'border-blue-200 bg-blue-50'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className={`h-9 w-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${ownerAvatarBg(u.rol)}`}>
                      {initials(u)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-gray-900">{u.nombre} {u.apellido}</p>
                        <Badge variant={ownerRolBadge(u.rol)}>{u.rol}</Badge>
                      </div>
                      <p className="text-xs text-gray-500 truncate mt-0.5">{u.username}</p>
                    </div>
                    <div className="shrink-0">
                      {esResponsable ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          disabled={isMutating}
                          loading={mutQuitar.isPending && pendingUsuario?.id_usuario === u.id_usuario}
                          onClick={() => handleModalQuitar(u)}
                        >
                          Quitar
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isMutating}
                          loading={mutAgregar.isPending && pendingUsuario?.id_usuario === u.id_usuario}
                          onClick={() => handleModalAsignar(u)}
                        >
                          Asignar
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </Modal>

      {/* Confirm agregar / quitar (SUPER_ADMIN) */}
      <ConfirmModal
        open={confirmOpen}
        title={pendingAction === 'agregar' ? 'Agregar responsable' : 'Quitar responsable'}
        message={
          pendingAction === 'agregar'
            ? `¿Asignar a ${pendingUsuario?.nombre} ${pendingUsuario?.apellido} como responsable de esta agenda?`
            : `¿Quitar a ${pendingUsuario?.nombre} ${pendingUsuario?.apellido} como responsable?${pendingUsuario?.rol === 'OWNER_AGENDA' ? ' Si no tiene otras agendas asignadas, su rol volverá a CLIENTE.' : ''}`
        }
        confirmLabel={pendingAction === 'agregar' ? 'Asignar' : 'Quitar'}
        confirmVariant={pendingAction === 'quitar' ? 'danger' : 'primary'}
        onConfirm={() => {
          if (!pendingUsuario) return
          if (pendingAction === 'agregar') mutAgregar.mutate({ usuario: pendingUsuario, password: null })
          else mutQuitar.mutate({ usuario: pendingUsuario, password: null })
        }}
        onCancel={() => { setConfirmOpen(false); setPendingUsuario(null); setPendingAction(null) }}
        loading={isMutating}
      />

      {/* Confirm con contraseña (OWNER_INSTITUCION) */}
      <ConfirmPasswordModal
        open={confirmPasswordOpen}
        title={pendingAction === 'agregar' ? 'Agregar responsable' : 'Quitar responsable'}
        message={
          pendingAction === 'agregar'
            ? `Ingresá tu contraseña para asignar a ${pendingUsuario?.nombre} ${pendingUsuario?.apellido} como responsable.`
            : `Ingresá tu contraseña para quitar a ${pendingUsuario?.nombre} ${pendingUsuario?.apellido} como responsable.${pendingUsuario?.rol === 'OWNER_AGENDA' ? ' Si no tiene otras agendas asignadas, su rol volverá a CLIENTE.' : ''}`
        }
        confirmLabel={pendingAction === 'agregar' ? 'Asignar' : 'Quitar'}
        loading={isMutating}
        onConfirm={handlePasswordConfirm}
        onCancel={() => { setConfirmPasswordOpen(false); setPendingUsuario(null); setPendingAction(null) }}
      />
    </>
  )
}

function CheckField({ label, tooltip, ...props }: { label: string; tooltip?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none">
      <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" {...props} />
      <span className="text-sm text-gray-700">{label}</span>
      {tooltip && <InfoTooltip text={tooltip} />}
    </label>
  )
}
