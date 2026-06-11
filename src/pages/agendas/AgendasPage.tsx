import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { agendaService } from '@/services/agenda.service'
import { institucionService } from '@/services/institucion.service'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { useT } from '@/i18n/LangContext'
import type { Agenda } from '@/types/entities.types'

const schema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  descripcion: z.string().optional(),
  especialidad: z.string().optional(),
  duracion_turno_minutos: z.coerce.number().min(5, 'Mínimo 5 minutos').max(480, 'Máximo 8 horas'),
})

function getEspecialidadLabel(rubro?: string): string {
  if (!rubro) return 'Especialidad / Rol'
  const r = rubro.toUpperCase()
  if (['SALUD', 'CLINICA', 'HOSPITAL'].includes(r)) return 'Especialidad médica'
  if (['ESTETICA', 'BARBERIA', 'SALON'].includes(r)) return 'Servicio'
  if (['GYM', 'FITNESS', 'DEPORTE'].includes(r)) return 'Disciplina'
  if (['TECNOLOGIA', 'SOFTWARE'].includes(r)) return 'Área / Servicio'
  return 'Especialidad / Rol'
}

function getEspecialidadPlaceholder(rubro?: string): string {
  if (!rubro) return 'Ej: Cardiología, Corte de pelo, Yoga...'
  const r = rubro.toUpperCase()
  if (['SALUD', 'CLINICA', 'HOSPITAL'].includes(r)) return 'Ej: Cardiología, Pediatría, Clínica General'
  if (['ESTETICA', 'BARBERIA', 'SALON'].includes(r)) return 'Ej: Corte de cabello, Coloración, Barba'
  if (['GYM', 'FITNESS', 'DEPORTE'].includes(r)) return 'Ej: Entrenamiento funcional, Yoga, Pilates'
  return 'Ej: Cardiología, Corte de pelo, Yoga...'
}

type FormValues = z.infer<typeof schema>

export default function AgendasPage() {
  const qc = useQueryClient()
  const { userId, rol } = useAuthStore()
  const { activeInstitucionId } = useUiStore()
  const institucionId = activeInstitucionId ?? 0
  const t = useT()
  const canCreateAgenda = rol === 'OWNER_INSTITUCION' || rol === 'SUPER_ADMIN'

  const [modalOpen, setModalOpen] = useState(false)
  const [pendingDisable, setPendingDisable] = useState<{ id: number; nombre: string } | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['agendas', institucionId],
    queryFn: () => agendaService.getByInstitucion(institucionId),
    enabled: !!institucionId,
  })

  const { data: instData } = useQuery({
    queryKey: ['institucion', institucionId],
    queryFn: () => institucionService.getById(institucionId),
    enabled: !!institucionId,
  })
  const rubro = instData?.data?.data?.rubro

  const agendas: Agenda[] = data?.data?.data ?? []

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['agendas', institucionId] })

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      agendaService.create({
        nombre: values.nombre,
        descripcion: values.descripcion,
        especialidad: values.especialidad || undefined,
        duracion_turno_minutos: values.duracion_turno_minutos,
        id_institucion: institucionId,
        responsables: userId ? [userId] : [],
      }),
    onSuccess: () => {
      toast.success(t('agendas.created'))
      invalidate()
      setModalOpen(false)
    },
  })

  const disableMutation = useMutation({
    mutationFn: (id: number) => agendaService.disable(id),
    onSuccess: () => {
      toast.success(t('common.deactivate'))
      invalidate()
      setPendingDisable(null)
    },
  })

  const enableMutation = useMutation({
    mutationFn: (id: number) => agendaService.enable(id),
    onSuccess: () => invalidate(),
  })

  const openCreate = () => {
    reset({ nombre: '', descripcion: '', especialidad: '', duracion_turno_minutos: 30 })
    setModalOpen(true)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('agendas.title')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t('agendas.subtitle')}</p>
        </div>
        {canCreateAgenda && <Button onClick={openCreate}>{t('agendas.newButton')}</Button>}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : agendas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
          <p className="text-gray-400 text-sm">{t('agendas.emptyState')}</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={openCreate}>
            {t('agendas.createFirst')}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {agendas.map((agenda) => (
            <AgendaCard
              key={agenda.id_agenda}
              agenda={agenda}
              t={t}
              onDisable={() => setPendingDisable({ id: agenda.id_agenda, nombre: agenda.nombre })}
              onEnable={() => enableMutation.mutate(agenda.id_agenda)}
              enabling={enableMutation.isPending}
            />
          ))}
        </div>
      )}

      {/* Modal crear agenda */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('agendas.newTitle')}>
        <form onSubmit={handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <Input
            label={t('agendas.fields.name')}
            placeholder={t('agendas.fields.namePlaceholder')}
            required
            error={errors.nombre?.message}
            {...register('nombre')}
          />

          <Input
            label={getEspecialidadLabel(rubro)}
            placeholder={getEspecialidadPlaceholder(rubro)}
            error={errors.especialidad?.message}
            {...register('especialidad')}
          />

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {t('agendas.fields.description')}
            </label>
            <textarea
              rows={2}
              placeholder={t('agendas.fields.descriptionPlaceholder')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              {...register('descripcion')}
            />
          </div>

          <Input
            label={t('agendas.fields.duration')}
            type="number"
            min={5}
            max={480}
            required
            error={errors.duracion_turno_minutos?.message}
            {...register('duracion_turno_minutos')}
          />

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              {t('agendas.newTitle')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmación desactivar */}
      <ConfirmModal
        open={!!pendingDisable}
        title="Desactivar agenda"
        message={`¿Desactivar la agenda "${pendingDisable?.nombre}"? Los turnos existentes no se verán afectados.`}
        confirmLabel={t('common.deactivate')}
        confirmVariant="danger"
        onConfirm={() => pendingDisable && disableMutation.mutate(pendingDisable.id)}
        onCancel={() => setPendingDisable(null)}
      />
    </div>
  )
}

interface AgendaCardProps {
  agenda: Agenda
  t: ReturnType<typeof useT>
  onDisable: () => void
  onEnable: () => void
  enabling: boolean
}

function AgendaCard({ agenda, t, onDisable, onEnable, enabling }: AgendaCardProps) {
  const navigate = useNavigate()

  return (
    <div
      className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-3 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
      onClick={() => navigate(`/agendas/${agenda.id_agenda}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/agendas/${agenda.id_agenda}`)}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-gray-900 leading-tight">{agenda.nombre}</h3>
        <Badge variant={agenda.activo ? 'success' : 'default'}>
          {agenda.activo ? t('agendas.status.active') : t('agendas.status.inactive')}
        </Badge>
      </div>

      {agenda.especialidad && (
        <p className="text-sm font-medium text-blue-600">{agenda.especialidad}</p>
      )}

      {agenda.descripcion && (
        <p className="text-sm text-gray-500 line-clamp-2">{agenda.descripcion}</p>
      )}

      <div className="flex items-center gap-1.5 text-sm text-gray-500">
        <span className="inline-block w-2 h-2 rounded-full bg-blue-400" />
        {agenda.duracion_turno_minutos} {t('agendas.minPerSlot')}
      </div>

      <div className="flex items-center gap-2 pt-1 border-t border-gray-100">
        <button
          className="text-xs text-blue-600 font-medium flex-1 text-left hover:underline"
          onClick={() => navigate(`/agendas/${agenda.id_agenda}`)}
        >
          {t('common.manage')} →
        </button>
        {agenda.activo ? (
          <Button variant="danger" size="sm" onClick={(e) => { e.stopPropagation(); onDisable() }}>
            {t('common.deactivate')}
          </Button>
        ) : (
          <Button variant="secondary" size="sm" loading={enabling} onClick={(e) => { e.stopPropagation(); onEnable() }}>
            {t('common.activate')}
          </Button>
        )}
      </div>
    </div>
  )
}
