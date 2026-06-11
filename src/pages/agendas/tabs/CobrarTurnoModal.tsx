import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { cajaService } from '@/services/caja.service'
import { turnoService } from '@/services/turno.service'
import type { Turno } from '@/types/entities.types'
import { useT } from '@/i18n/LangContext'

type FormaPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO'

interface Extra {
  descripcion: string
  monto: string
}

interface Props {
  open: boolean
  onClose: () => void
  turno: Turno | null
  cajaId: number
  agendaId: number
  precioPorDefecto: number
  onSuccess: () => void
}

function formatHora(dt: string) {
  return new Date(dt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

function apiError(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback
}

const FORMAS_PAGO: FormaPago[] = ['EFECTIVO', 'TRANSFERENCIA', 'OTRO']

export function CobrarTurnoModal({ open, onClose, turno, cajaId, agendaId, precioPorDefecto, onSuccess }: Props) {
  const t = useT()
  const [precioBase, setPrecioBase] = useState('')
  const [extras, setExtras] = useState<Extra[]>([])
  const [formaPago, setFormaPago] = useState<FormaPago>('EFECTIVO')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setPrecioBase(precioPorDefecto > 0 ? String(precioPorDefecto) : '')
      setExtras([])
      setFormaPago('EFECTIVO')
      setSubmitting(false)
    }
  }, [open, precioPorDefecto])

  const baseNum = parseFloat(precioBase) || 0
  const extrasTotal = extras.reduce((acc, e) => acc + (parseFloat(e.monto) || 0), 0)
  const total = baseNum + extrasTotal

  const addExtra = () => setExtras(prev => [...prev, { descripcion: '', monto: '' }])
  const removeExtra = (i: number) => setExtras(prev => prev.filter((_, j) => j !== i))
  const updateExtra = (i: number, field: keyof Extra, value: string) =>
    setExtras(prev => prev.map((e, j) => j === i ? { ...e, [field]: value } : e))

  const canSubmit = !submitting && total > 0

  async function handleRegistrar() {
    if (!turno || !canSubmit) return
    setSubmitting(true)
    try {
      const fecha = new Date().toISOString()
      const nombrePersona = turno.nombre_usuario ?? `Persona #${turno.id_usuario}`
      const horaStr = formatHora(turno.fecha_hora_inicio)

      if (baseNum > 0) {
        await cajaService.addMovimiento(cajaId, {
          tipo: 'INGRESO',
          monto: baseNum,
          descripcion: `Turno ${nombrePersona} ${horaStr}`,
          categoria: formaPago,
          fecha,
          id_turno: turno.id_turno,
        })
      }

      for (const extra of extras) {
        const montoExtra = parseFloat(extra.monto) || 0
        if (montoExtra > 0) {
          await cajaService.addMovimiento(cajaId, {
            tipo: 'INGRESO',
            monto: montoExtra,
            descripcion: extra.descripcion || t('turnos.cobrar.extraDefault'),
            categoria: formaPago,
            fecha,
            id_turno: turno.id_turno,
          })
        }
      }

      await turnoService.completar(agendaId, turno.id_turno)
      toast.success(t('turnos.cobrar.successCobro'))
      onSuccess()
    } catch (err) {
      toast.error(apiError(err, t('turnos.cobrar.errorCobro')))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSinCobrar() {
    if (!turno) return
    setSubmitting(true)
    try {
      await turnoService.completar(agendaId, turno.id_turno)
      toast.success(t('turnos.toasts.completed'))
      onSuccess()
    } catch (err) {
      toast.error(apiError(err, t('turnos.toasts.completeError')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('turnos.cobrar.title')}>
      {turno && (
        <div className="space-y-4">
          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <p className="text-sm font-semibold text-gray-900">
              {turno.nombre_usuario ?? `Persona #${turno.id_usuario}`}
            </p>
            <p className="text-xs text-gray-500">{formatHora(turno.fecha_hora_inicio)}</p>
          </div>

          {/* Cobro base */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('turnos.cobrar.precioBase')}
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-sm text-gray-500 shrink-0">$</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={precioBase}
                onChange={(e) => setPrecioBase(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Extras */}
          {extras.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700">{t('turnos.cobrar.extras')}</p>
              {extras.map((extra, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={t('turnos.cobrar.extraDescPlaceholder')}
                    value={extra.descripcion}
                    onChange={(e) => updateExtra(i, 'descripcion', e.target.value)}
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-1 w-28 shrink-0">
                    <span className="text-sm text-gray-500">$</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0"
                      value={extra.monto}
                      onChange={(e) => updateExtra(i, 'monto', e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeExtra(i)}
                    className="text-red-400 hover:text-red-600 text-xl leading-none shrink-0"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={addExtra}
            className="text-sm text-blue-600 hover:underline"
          >
            {t('turnos.cobrar.addExtra')}
          </button>

          {/* Forma de pago */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              {t('turnos.cobrar.formaPago')}
            </label>
            <div className="flex gap-2">
              {FORMAS_PAGO.map((fp) => (
                <button
                  key={fp}
                  type="button"
                  onClick={() => setFormaPago(fp)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    formaPago === fp
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-gray-300 text-gray-600 hover:border-gray-400'
                  }`}
                >
                  {t(`turnos.cobrar.fp.${fp}` as Parameters<typeof t>[0])}
                </button>
              ))}
            </div>
          </div>

          {/* Total */}
          <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-700">{t('turnos.cobrar.total')}</span>
            <span className="text-lg font-bold text-gray-900">${total.toFixed(2)}</span>
          </div>

          {/* Acciones */}
          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <Button variant="ghost" onClick={handleSinCobrar} loading={submitting}>
              {t('turnos.cobrar.sinCobrar')}
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose} disabled={submitting}>
                {t('turnos.goBack')}
              </Button>
              <Button onClick={handleRegistrar} loading={submitting} disabled={!canSubmit}>
                {t('turnos.cobrar.registrar')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
