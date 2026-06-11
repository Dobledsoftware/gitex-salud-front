import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { horarioService } from '@/services/horario.service'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { useT } from '@/i18n/LangContext'
import type { HorarioAgenda, DiaSemana } from '@/types/entities.types'

const DIAS_KEYS: DiaSemana[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO']

const DIAS_ABREV: Record<DiaSemana, string> = {
  LUNES: 'L', MARTES: 'M', MIERCOLES: 'Mi', JUEVES: 'J',
  VIERNES: 'V', SABADO: 'S', DOMINGO: 'D',
}

const SEMANA_LABORAL: DiaSemana[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES']
const FIN_DE_SEMANA: DiaSemana[] = ['SABADO', 'DOMINGO']

const schema = z
  .object({
    dia_semana: z.enum(['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO']),
    hora_inicio: z.string().min(1, 'Requerido'),
    hora_fin: z.string().min(1, 'Requerido'),
  })
  .refine((d) => d.hora_fin > d.hora_inicio, {
    message: 'La hora de fin debe ser posterior a la de inicio',
    path: ['hora_fin'],
  })

type FormValues = z.infer<typeof schema>

interface Props { agendaId: number }

export function HorariosTab({ agendaId }: Props) {
  const qc = useQueryClient()
  const t = useT()

  // ── Single-day modal ──────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<HorarioAgenda | null>(null)

  // ── Confirmaciones ───────────────────────────────────────────────────────
  const [pendingDelete, setPendingDelete] = useState<HorarioAgenda | null>(null)
  const [pendingToggle, setPendingToggle] = useState<HorarioAgenda | null>(null)

  // ── Bulk modal ────────────────────────────────────────────────────────────
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkDias, setBulkDias] = useState<DiaSemana[]>([...SEMANA_LABORAL])
  const [bulkInicio, setBulkInicio] = useState('09:00')
  const [bulkFin, setBulkFin] = useState('18:00')
  const [bulkLoading, setBulkLoading] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['horarios', agendaId],
    queryFn: () => horarioService.getByAgenda(agendaId),
  })

  const horarios: HorarioAgenda[] = data?.data?.data ?? []

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { dia_semana: 'LUNES' },
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['horarios', agendaId] })

  const createMutation = useMutation({
    mutationFn: (v: FormValues) => horarioService.create(agendaId, v),
    onSuccess: () => { toast.success(t('horarios.added')); invalidate(); closeModal() },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, v }: { id: number; v: FormValues }) => horarioService.update(agendaId, id, v),
    onSuccess: () => { toast.success(t('horarios.updated')); invalidate(); closeModal() },
  })

  const toggleMutation = useMutation({
    mutationFn: (h: HorarioAgenda) =>
      horarioService.update(agendaId, h.id_horario, {
        dia_semana: h.dia_semana,
        hora_inicio: h.hora_inicio,
        hora_fin: h.hora_fin,
        activo: !h.activo,
      }),
    onSuccess: () => invalidate(),
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('horarios.errorToggle')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => horarioService.delete(agendaId, id),
    onSuccess: () => { toast.success(t('horarios.deleted')); invalidate() },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('horarios.errorDelete')),
  })

  // ── Bulk create ───────────────────────────────────────────────────────────
  const bulkValid = bulkDias.length > 0 && !!bulkInicio && !!bulkFin && bulkFin > bulkInicio

  const handleBulkCreate = async () => {
    if (!bulkValid) return
    setBulkLoading(true)
    let created = 0
    for (const dia of bulkDias) {
      try {
        await horarioService.create(agendaId, { dia_semana: dia, hora_inicio: bulkInicio, hora_fin: bulkFin })
        created++
      } catch { /* skip duplicates or errors per day */ }
    }
    setBulkLoading(false)
    invalidate()
    setBulkOpen(false)
    toast.success(t('horarios.bulkAdded').replace('{n}', String(created)))
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  const openCreate = () => {
    setEditing(null)
    reset({ dia_semana: 'LUNES', hora_inicio: '', hora_fin: '' })
    setModalOpen(true)
  }

  const openEdit = (h: HorarioAgenda) => {
    setEditing(h)
    reset({ dia_semana: h.dia_semana, hora_inicio: h.hora_inicio, hora_fin: h.hora_fin })
    setModalOpen(true)
  }

  const closeModal = () => { setModalOpen(false); setEditing(null) }

  const onSubmit = (v: FormValues) => {
    if (editing) updateMutation.mutate({ id: editing.id_horario, v })
    else createMutation.mutate(v)
  }

  const toggleDia = (dia: DiaSemana) =>
    setBulkDias((prev) => prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia])

  const openBulk = () => {
    setBulkDias([...SEMANA_LABORAL])
    setBulkInicio('09:00')
    setBulkFin('18:00')
    setBulkOpen(true)
  }

  const isSaving = createMutation.isPending || updateMutation.isPending

  const porDia = DIAS_KEYS.map((key) => ({
    key,
    label: t(`horarios.dias.${key}` as Parameters<typeof t>[0]),
    slots: horarios
      .filter((h) => h.dia_semana === key)
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio)),
  }))

  // ── Presets for bulk modal ─────────────────────────────────────────────────
  const PRESETS = [
    { label: t('horarios.presetLaboral'), dias: SEMANA_LABORAL },
    { label: t('horarios.presetFinde'),   dias: FIN_DE_SEMANA },
    { label: t('horarios.presetTodos'),   dias: [...DIAS_KEYS] },
  ]

  const isPresetActive = (dias: DiaSemana[]) =>
    dias.length === bulkDias.length && dias.every((d) => bulkDias.includes(d))

  return (
    <div className="space-y-4">
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-center gap-3">
        <p className="text-sm text-gray-500">{t('horarios.subtitle')}</p>
        <div className="flex gap-2 shrink-0">
          <Button size="sm" variant="secondary" onClick={openBulk}>
            {t('horarios.bulkButton')}
          </Button>
          <Button size="sm" onClick={openCreate}>
            {t('horarios.addButton')}
          </Button>
        </div>
      </div>

      {/* ── Schedule grid ─────────────────────────────────────────────────── */}
      {isLoading ? (
        <div className="flex justify-center py-10">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
          {porDia.map(({ key, label, slots }) => (
            <div key={key} className="flex items-start gap-4 px-5 py-4">
              <span className="w-24 shrink-0 text-sm font-medium text-gray-700 pt-1">{label}</span>
              <div className="flex-1 flex flex-wrap gap-2">
                {slots.length === 0 ? (
                  <span className="text-sm text-gray-400 italic">{t('horarios.noSchedule')}</span>
                ) : (
                  slots.map((h) => (
                    <div
                      key={h.id_horario}
                      className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                        h.activo
                          ? 'border-blue-200 bg-blue-50 text-blue-800'
                          : 'border-gray-200 bg-gray-50 text-gray-400 line-through'
                      }`}
                    >
                      <span className="tabular-nums">{h.hora_inicio.slice(0, 5)} – {h.hora_fin.slice(0, 5)}</span>

                      {/* Toggle activo */}
                      <button
                        title={h.activo ? t('horarios.deactivateSlot') : t('horarios.activateSlot')}
                        onClick={() => h.activo ? setPendingToggle(h) : toggleMutation.mutate(h)}
                        disabled={toggleMutation.isPending}
                        className={`w-4 h-4 flex items-center justify-center rounded-full border text-[9px] transition-colors ${
                          h.activo
                            ? 'border-blue-300 text-blue-500 hover:border-gray-400 hover:text-gray-400'
                            : 'border-gray-300 text-gray-300 hover:border-blue-400 hover:text-blue-500'
                        }`}
                      >
                        {h.activo ? '●' : '○'}
                      </button>

                      <button
                        title={t('horarios.editTitle')}
                        onClick={() => openEdit(h)}
                        className="text-gray-400 hover:text-gray-700 text-xs leading-none"
                      >
                        ✎
                      </button>
                      <button
                        title={t('common.delete')}
                        onClick={() => setPendingDelete(h)}
                        className="text-gray-400 hover:text-red-500 text-xs leading-none"
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Modal: agregar / editar horario individual ───────────────────── */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? t('horarios.editTitle') : t('horarios.addTitle')}
        maxWidth="sm"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              {t('horarios.day')} <span className="text-red-500">*</span>
            </label>
            <select
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register('dia_semana')}
            >
              {DIAS_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(`horarios.dias.${key}` as Parameters<typeof t>[0])}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700">
                {t('horarios.from')} <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                {...register('hora_inicio')}
              />
              {errors.hora_inicio && <p className="text-xs text-red-600">{errors.hora_inicio.message}</p>}
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700">
                {t('horarios.to')} <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                {...register('hora_fin')}
              />
              {errors.hora_fin && <p className="text-xs text-red-600">{errors.hora_fin.message}</p>}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={closeModal}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isSaving}>
              {editing ? t('common.save') : t('common.add')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Modal: carga rápida ───────────────────────────────────────────── */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title={t('horarios.bulkTitle')}
        maxWidth="sm"
      >
        <div className="space-y-5">
          {/* Presets */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">{t('horarios.bulkPresets')}</p>
            <div className="flex gap-2 flex-wrap">
              {PRESETS.map(({ label, dias }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setBulkDias([...dias])}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                    isPresetActive(dias)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400 hover:text-blue-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Selector de días */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">{t('horarios.bulkDays')}</p>
            <div className="flex gap-1.5">
              {DIAS_KEYS.map((dia) => (
                <button
                  key={dia}
                  type="button"
                  onClick={() => toggleDia(dia)}
                  className={`w-9 h-9 rounded-lg text-xs font-semibold border transition-colors ${
                    bulkDias.includes(dia)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-500 border-gray-300 hover:border-blue-400'
                  }`}
                >
                  {DIAS_ABREV[dia]}
                </button>
              ))}
            </div>
            {bulkDias.length === 0 && (
              <p className="text-xs text-red-500">{t('horarios.bulkNoDays')}</p>
            )}
          </div>

          {/* Franja horaria */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">{t('horarios.bulkHours')}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs text-gray-500">{t('horarios.from')}</label>
                <input
                  type="time"
                  value={bulkInicio}
                  onChange={(e) => setBulkInicio(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-gray-500">{t('horarios.to')}</label>
                <input
                  type="time"
                  value={bulkFin}
                  onChange={(e) => setBulkFin(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {bulkFin && bulkInicio && bulkFin <= bulkInicio && (
                  <p className="text-xs text-red-500">Debe ser posterior al inicio</p>
                )}
              </div>
            </div>
          </div>

          {/* Preview */}
          {bulkValid && (
            <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2.5 space-y-1.5">
              <p className="text-xs font-semibold text-blue-700">
                {t('horarios.bulkPreview').replace('{n}', String(bulkDias.length))}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {bulkDias.map((dia) => (
                  <span key={dia} className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                    {t(`horarios.dias.${dia}` as Parameters<typeof t>[0])} {bulkInicio}–{bulkFin}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-1">
            <Button type="button" variant="secondary" onClick={() => setBulkOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              loading={bulkLoading}
              disabled={!bulkValid}
              onClick={handleBulkCreate}
            >
              {t('horarios.bulkCreate').replace('{n}', String(bulkDias.length))}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── Confirmación: desactivar franja ──────────────────────────────── */}
      <ConfirmModal
        open={!!pendingToggle}
        title={t('horarios.confirmDeactivateTitle')}
        message={
          pendingToggle
            ? t('horarios.confirmDeactivateMsg')
                .replace('{inicio}', pendingToggle.hora_inicio.slice(0, 5))
                .replace('{fin}', pendingToggle.hora_fin.slice(0, 5))
                .replace('{dia}', t(`horarios.dias.${pendingToggle.dia_semana}` as Parameters<typeof t>[0]))
            : ''
        }
        confirmLabel={t('common.deactivate')}
        confirmVariant="danger"
        loading={toggleMutation.isPending}
        onConfirm={() => {
          if (pendingToggle) toggleMutation.mutate(pendingToggle)
          setPendingToggle(null)
        }}
        onCancel={() => setPendingToggle(null)}
      />

      {/* ── Confirmación: eliminar franja ─────────────────────────────────── */}
      <ConfirmModal
        open={!!pendingDelete}
        title={t('horarios.confirmDeleteTitle')}
        message={
          pendingDelete
            ? t('horarios.confirmDeleteMsg')
                .replace('{inicio}', pendingDelete.hora_inicio.slice(0, 5))
                .replace('{fin}', pendingDelete.hora_fin.slice(0, 5))
                .replace('{dia}', t(`horarios.dias.${pendingDelete.dia_semana}` as Parameters<typeof t>[0]))
            : ''
        }
        confirmLabel={t('common.delete')}
        confirmVariant="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (pendingDelete) deleteMutation.mutate(pendingDelete.id_horario)
          setPendingDelete(null)
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
