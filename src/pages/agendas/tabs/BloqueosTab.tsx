import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { bloqueoService } from '@/services/bloqueo.service'
import type { BloqueoAgenda, TipoBloqueo } from '@/types/entities.types'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { useT, useLang } from '@/i18n/LangContext'

const TIPOS: TipoBloqueo[] = ['FERIADO', 'VACACIONES', 'MANTENIMIENTO', 'PERSONAL', 'OTRO']

const TIPO_VARIANT: Record<TipoBloqueo, 'default' | 'success' | 'warning' | 'danger'> = {
  FERIADO: 'danger',
  VACACIONES: 'success',
  MANTENIMIENTO: 'warning',
  PERSONAL: 'default',
  OTRO: 'default',
}

const schema = z
  .object({
    tipo: z.enum(['FERIADO', 'VACACIONES', 'MANTENIMIENTO', 'PERSONAL', 'OTRO']),
    fecha_inicio: z.string().min(1, 'Requerido'),
    fecha_fin: z.string().min(1, 'Requerido'),
    motivo: z.string().optional(),
  })
  .refine((d) => new Date(d.fecha_fin) > new Date(d.fecha_inicio), {
    message: 'La fecha fin debe ser posterior a la de inicio',
    path: ['fecha_fin'],
  })

type FormValues = z.infer<typeof schema>

function formatDateRange(inicio: string, fin: string, lang: string) {
  const locale = lang === 'es' ? 'es-AR' : 'en-US'
  const fmt = (d: string) =>
    new Date(d).toLocaleString(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  return `${fmt(inicio)} → ${fmt(fin)}`
}

interface FeriadoAR {
  date: string
  localName: string
  name: string
  types: string[]
}

interface FeriadosModalProps {
  open: boolean
  onClose: () => void
  agendaId: number
  onImported: () => void
}

function FeriadosModal({ open, onClose, agendaId, onImported }: FeriadosModalProps) {
  const t = useT()
  const { lang } = useLang()
  const currentYear = new Date().getFullYear()
  const [año, setAño] = useState(currentYear)
  const [feriados, setFeriados] = useState<FeriadoAR[]>([])
  const [loadingFeriados, setLoadingFeriados] = useState(false)
  const [errorFeriados, setErrorFeriados] = useState<string | null>(null)
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set())
  const [importando, setImportando] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoadingFeriados(true)
    setErrorFeriados(null)
    setFeriados([])
    setSeleccionados(new Set())

    fetch(`https://date.nager.at/api/v3/PublicHolidays/${año}/AR`)
      .then((res) => {
        if (!res.ok) throw new Error(t('bloqueos.holidays.loadError'))
        return res.json() as Promise<FeriadoAR[]>
      })
      .then((data) => {
        setFeriados(data)
        setSeleccionados(new Set(data.map((f) => f.date)))
      })
      .catch((err: Error) => setErrorFeriados(err.message))
      .finally(() => setLoadingFeriados(false))
  }, [año, open])

  const toggleFeriado = (date: string) => {
    setSeleccionados((prev) => {
      const next = new Set(prev)
      if (next.has(date)) next.delete(date)
      else next.add(date)
      return next
    })
  }

  const toggleTodos = () => {
    if (seleccionados.size === feriados.length) setSeleccionados(new Set())
    else setSeleccionados(new Set(feriados.map((f) => f.date)))
  }

  const importar = async () => {
    if (seleccionados.size === 0) return
    setImportando(true)
    try {
      const feriadosSeleccionados = feriados.filter((f) => seleccionados.has(f.date))
      const resultados = await Promise.allSettled(
        feriadosSeleccionados.map((f) =>
          bloqueoService.create(agendaId, {
            tipo: 'FERIADO',
            fecha_inicio: `${f.date}T00:00:00`,
            fecha_fin: `${f.date}T23:59:59`,
            motivo: f.localName,
            activo: true,
          }),
        ),
      )
      const exitosos = resultados.filter((r) => r.status === 'fulfilled').length
      const fallidos = resultados.length - exitosos
      if (exitosos > 0) {
        const h = lang === 'es' ? `feriado${exitosos !== 1 ? 's' : ''}` : `holiday${exitosos !== 1 ? 's' : ''}`
        const imp = lang === 'es' ? `importado${exitosos !== 1 ? 's' : ''}` : 'imported'
        const ok = lang === 'es' ? 'correctamente' : 'successfully'
        const already = lang === 'es' ? 'ya existían o fallaron' : 'already existed or failed'
        toast.success(
          fallidos > 0
            ? `${exitosos} ${h} ${imp} (${fallidos} ${already})`
            : `${exitosos} ${h} ${imp} ${ok}`,
        )
      } else {
        toast.error(t('bloqueos.holidays.importError'))
      }
      onImported()
      onClose()
    } finally {
      setImportando(false)
    }
  }

  const formatFecha = (date: string) => {
    const [, m, d] = date.split('-')
    return `${d}/${m}`
  }

  return (
    <Modal open={open} onClose={onClose} title={t('bloqueos.holidays.title')}>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">{t('bloqueos.holidays.year')}</span>
          <div className="flex rounded-lg border border-gray-200 overflow-hidden">
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <button
                key={y}
                onClick={() => setAño(y)}
                className={`px-4 py-1.5 text-sm font-medium transition-colors ${
                  año === y ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        {loadingFeriados ? (
          <div className="flex justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : errorFeriados ? (
          <p className="text-sm text-red-500 text-center py-4">{errorFeriados}</p>
        ) : feriados.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">{t('bloqueos.holidays.empty')}</p>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500">
                {seleccionados.size} {t('bloqueos.holidays.selected')} {feriados.length}
              </span>
              <button onClick={toggleTodos} className="text-xs text-blue-600 hover:underline">
                {seleccionados.size === feriados.length ? t('bloqueos.holidays.none') : t('bloqueos.holidays.all')}
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-100 divide-y divide-gray-50">
              {feriados.map((f) => (
                <label key={f.date} className="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seleccionados.has(f.date)}
                    onChange={() => toggleFeriado(f.date)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-xs font-mono text-gray-500 w-10 shrink-0">{formatFecha(f.date)}</span>
                  <span className="text-sm text-gray-800">{f.localName}</span>
                </label>
              ))}
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            loading={importando}
            disabled={seleccionados.size === 0 || loadingFeriados}
            onClick={importar}
          >
            {t('bloqueos.holidays.importButton')}{seleccionados.size > 0 ? ` ${seleccionados.size} ${t('bloqueos.holidays.importSelected')}` : ''}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function BloqueosTab({ agendaId }: { agendaId: number }) {
  const qc = useQueryClient()
  const t = useT()
  const { lang } = useLang()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<BloqueoAgenda | null>(null)
  const [deleting, setDeleting] = useState<BloqueoAgenda | null>(null)
  const [feriadosModal, setFeriadosModal] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['bloqueos', agendaId],
    queryFn: () => bloqueoService.getByAgenda(agendaId),
  })

  const bloqueos: BloqueoAgenda[] = data?.data?.data ?? []

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { tipo: 'FERIADO' },
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['bloqueos', agendaId] })

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      bloqueoService.create(agendaId, {
        tipo: values.tipo,
        fecha_inicio: values.fecha_inicio,
        fecha_fin: values.fecha_fin,
        motivo: values.motivo || undefined,
        activo: true,
      }),
    onSuccess: () => { toast.success(t('bloqueos.created')); invalidate(); closeModal() },
    onError: () => toast.error(t('bloqueos.createError')),
  })

  const updateMutation = useMutation({
    mutationFn: (values: FormValues) =>
      bloqueoService.update(agendaId, editing!.id_bloqueo, {
        tipo: values.tipo,
        fecha_inicio: values.fecha_inicio,
        fecha_fin: values.fecha_fin,
        motivo: values.motivo || undefined,
      }),
    onSuccess: () => { toast.success(t('bloqueos.updated')); invalidate(); closeModal() },
    onError: () => toast.error(t('bloqueos.updateError')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => bloqueoService.delete(agendaId, id),
    onSuccess: () => { toast.success(t('bloqueos.deleted')); invalidate(); setDeleting(null) },
    onError: () => toast.error(t('bloqueos.deleteError')),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ tipo: 'FERIADO', fecha_inicio: '', fecha_fin: '', motivo: '' })
    setModalOpen(true)
  }

  const openEdit = (b: BloqueoAgenda) => {
    setEditing(b)
    reset({
      tipo: b.tipo,
      fecha_inicio: b.fecha_inicio.slice(0, 16),
      fecha_fin: b.fecha_fin.slice(0, 16),
      motivo: b.motivo ?? '',
    })
    setModalOpen(true)
  }

  const closeModal = () => { setModalOpen(false); setEditing(null) }

  const onSubmit = (values: FormValues) => {
    editing ? updateMutation.mutate(values) : createMutation.mutate(values)
  }

  const isSaving = createMutation.isPending || updateMutation.isPending

  const tipoLabel = (tipo: TipoBloqueo) => t(`bloqueos.tipos.${tipo}` as Parameters<typeof t>[0])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-500">{t('bloqueos.subtitle')}</p>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setFeriadosModal(true)}>
            {t('bloqueos.importHolidays')}
          </Button>
          <Button size="sm" onClick={openCreate}>{t('bloqueos.newButton')}</Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : bloqueos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-400">
          {t('bloqueos.emptyState')}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">{t('bloqueos.type')}</th>
                <th className="px-4 py-3">{t('bloqueos.period')}</th>
                <th className="px-4 py-3">{t('bloqueos.reason')}</th>
                <th className="px-4 py-3">{t('bloqueos.status')}</th>
                <th className="px-4 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bloqueos.map((b) => (
                <tr key={b.id_bloqueo} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Badge variant={TIPO_VARIANT[b.tipo]}>{tipoLabel(b.tipo)}</Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                    {formatDateRange(b.fecha_inicio, b.fecha_fin, lang)}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{b.motivo ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={b.activo ? 'success' : 'default'}>
                      {b.activo ? t('bloqueos.activeStatus') : t('bloqueos.inactiveStatus')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button onClick={() => openEdit(b)} className="text-xs text-blue-600 hover:underline">
                      {t('common.edit')}
                    </button>
                    <button onClick={() => setDeleting(b)} className="text-xs text-red-500 hover:underline">
                      {t('common.delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={closeModal} title={editing ? t('bloqueos.editTitle') : t('bloqueos.newTitle')}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700">{t('bloqueos.type')}</label>
            <select
              {...register('tipo')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {TIPOS.map((tipo) => (
                <option key={tipo} value={tipo}>{tipoLabel(tipo)}</option>
              ))}
            </select>
            {errors.tipo && <p className="text-xs text-red-500">{errors.tipo.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('bloqueos.startDate')}
              type="datetime-local"
              error={errors.fecha_inicio?.message}
              {...register('fecha_inicio')}
            />
            <Input
              label={t('bloqueos.endDate')}
              type="datetime-local"
              error={errors.fecha_fin?.message}
              {...register('fecha_fin')}
            />
          </div>

          <Input
            label={`${t('bloqueos.reason')} (${t('common.optional')})`}
            placeholder={t('bloqueos.reasonPlaceholder')}
            {...register('motivo')}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={closeModal}>{t('common.cancel')}</Button>
            <Button type="submit" loading={isSaving}>
              {editing ? t('common.saveChanges') : t('bloqueos.saveButton')}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title={t('bloqueos.deleteTitle')}>
        <p className="text-sm text-gray-600 mb-4">
          {t('bloqueos.deleteConfirm')}{' '}
          <strong>{deleting ? tipoLabel(deleting.tipo) : ''}</strong>?
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>{t('common.cancel')}</Button>
          <Button
            variant="danger"
            loading={deleteMutation.isPending}
            onClick={() => deleting && deleteMutation.mutate(deleting.id_bloqueo)}
          >
            {t('common.delete')}
          </Button>
        </div>
      </Modal>

      <FeriadosModal
        open={feriadosModal}
        onClose={() => setFeriadosModal(false)}
        agendaId={agendaId}
        onImported={invalidate}
      />
    </div>
  )
}
