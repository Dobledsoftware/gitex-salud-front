import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { slotService } from '@/services/slot.service'
import { turnoService } from '@/services/turno.service'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import type { Slot, Turno } from '@/types/entities.types'
import { useT } from '@/i18n/LangContext'

interface Props {
  open: boolean
  turno: Turno | null
  agendaId: number
  onClose: () => void
  onSuccess: () => void
}

function fmtFecha(dt: string) {
  return new Date(dt).toLocaleString('es-AR', {
    weekday: 'long', day: '2-digit', month: 'long',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

function apiError(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback
}

export function ReprogramarModal({ open, turno, agendaId, onClose, onSuccess }: Props) {
  const qc = useQueryClient()
  const t = useT()

  const [fecha, setFecha] = useState('')
  const [slot, setSlot] = useState<Slot | null>(null)

  useEffect(() => {
    if (open && turno) {
      setFecha(turno.fecha_hora_inicio.slice(0, 10))
      setSlot(null)
    }
  }, [open, turno])

  const { data: slotsData, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots-reprogramar', agendaId, fecha],
    queryFn: () => slotService.getSlots(agendaId, fecha),
    enabled: !!fecha && open,
  })
  const slots: Slot[] = slotsData?.data?.data ?? []

  const mutation = useMutation({
    mutationFn: () =>
      turnoService.reprogramar(agendaId, turno!.id_turno, `${fecha}T${slot!.hora_inicio}`),
    onSuccess: () => {
      toast.success(t('turnos.reprogramar.success'))
      qc.invalidateQueries({ queryKey: ['turnos-rango', agendaId] })
      qc.invalidateQueries({ queryKey: ['turnos-mes', agendaId] })
      onSuccess()
      handleClose()
    },
    onError: (err) => toast.error(apiError(err, t('turnos.reprogramar.error'))),
  })

  function handleClose() {
    setFecha('')
    setSlot(null)
    onClose()
  }

  return (
    <Modal open={open} onClose={handleClose} title={t('turnos.reprogramar.title')}>
      <div className="space-y-5">

        {/* Turno actual */}
        {turno && (
          <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 space-y-0.5">
            <p className="text-sm font-semibold text-gray-800">
              {turno.nombre_usuario ?? `Persona #${turno.id_usuario}`}
            </p>
            <p className="text-xs text-gray-500">
              {t('turnos.reprogramar.currentSlot')}: <span className="font-medium text-gray-700">{fmtFecha(turno.fecha_hora_inicio)}</span>
            </p>
          </div>
        )}

        {/* Selector de fecha */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t('turnos.dateSection')}
          </h3>
          <input
            type="date"
            value={fecha}
            onChange={(e) => { setFecha(e.target.value); setSlot(null) }}
            className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          {fecha && (
            slotsLoading ? (
              <div className="flex justify-center py-4">
                <div className="h-5 w-5 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
              </div>
            ) : slots.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-2">{t('turnos.noSlots')}</p>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {slots.map((s) => (
                  <button
                    key={s.hora_inicio}
                    type="button"
                    onClick={() => setSlot(s)}
                    className={`rounded-lg py-2 text-sm font-medium border transition-all ${
                      slot?.hora_inicio === s.hora_inicio
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400'
                    }`}
                  >
                    {s.hora_inicio.slice(0, 5)}
                  </button>
                ))}
              </div>
            )
          )}

          {slot && (
            <p className="text-xs text-blue-600 font-medium">
              {t('turnos.selectedSlot')} {slot.hora_inicio.slice(0, 5)} – {slot.hora_fin.slice(0, 5)}
            </p>
          )}
        </section>

        {/* Acciones */}
        <div className="flex justify-end gap-2 pt-1 border-t border-gray-100">
          <Button variant="ghost" onClick={handleClose}>{t('common.cancel')}</Button>
          <Button
            loading={mutation.isPending}
            disabled={!fecha || !slot}
            onClick={() => mutation.mutate()}
          >
            {t('turnos.reprogramar.btn')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
