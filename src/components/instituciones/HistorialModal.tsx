import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { institucionService } from '@/services/institucion.service'
import { useT } from '@/i18n/LangContext'
import type { HistorialCambio } from '@/types/entities.types'

interface Props {
  open: boolean
  onClose: () => void
  institucionId: number
  institucionNombre: string
}

function formatFecha(iso: string) {
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function HistorialModal({ open, onClose, institucionId, institucionNombre }: Props) {
  const t = useT()
  const [page, setPage] = useState(0)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['historial-institucion', institucionId, page, desde, hasta],
    queryFn: () =>
      institucionService.getHistorial(institucionId, {
        page,
        size: 10,
        desde: desde || undefined,
        hasta: hasta || undefined,
      }),
    enabled: open,
  })

  const paged = data?.data?.data
  const items: HistorialCambio[] = paged?.content ?? []
  const totalPages = paged?.totalPages ?? 0

  const handleFilter = () => setPage(0)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${t('instituciones.historial.title')} — ${institucionNombre}`}
      maxWidth="4xl"
    >
      <div className="space-y-4">
        {/* Filtros de fecha */}
        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">
              {t('instituciones.historial.filterFrom')}
            </label>
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">
              {t('instituciones.historial.filterTo')}
            </label>
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={handleFilter}>
            {t('common.confirm')}
          </Button>
          {(desde || hasta) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setDesde(''); setHasta(''); setPage(0) }}
            >
              {t('common.cancel')}
            </Button>
          )}
        </div>

        {/* Contenido */}
        {isLoading ? (
          <div className="flex justify-center py-10">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-400">
            {t('instituciones.historial.noHistory')}
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((entry) => (
              <div
                key={entry.id_historial}
                className="rounded-lg border border-gray-100 bg-gray-50 p-3 space-y-2"
              >
                {/* Header del registro */}
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span className="font-medium text-gray-700">
                    {entry.username ?? '—'}
                  </span>
                  <span>{formatFecha(entry.fecha)}</span>
                </div>

                {/* Tabla de campos modificados */}
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-gray-400 text-left border-b border-gray-200">
                      <th className="pb-1 pr-3 font-medium w-1/4">
                        {t('instituciones.historial.campo')}
                      </th>
                      <th className="pb-1 pr-3 font-medium w-5/12">
                        {t('instituciones.historial.anterior')}
                      </th>
                      <th className="pb-1 font-medium w-5/12">
                        {t('instituciones.historial.nuevo')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {entry.cambios.map((c, idx) => (
                      <tr key={idx} className="border-b border-gray-100 last:border-0">
                        <td className="py-1 pr-3 font-mono text-gray-600">{c.campo}</td>
                        <td className="py-1 pr-3 text-red-600 break-all">
                          {c.valor_anterior ?? <span className="text-gray-300">—</span>}
                        </td>
                        <td className="py-1 text-green-700 break-all">
                          {c.valor_nuevo ?? <span className="text-gray-300">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <Button
              variant="secondary"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              {t('instituciones.historial.prev')}
            </Button>
            <span className="text-xs text-gray-500">
              {t('instituciones.historial.page')} {page + 1} {t('instituciones.historial.of')} {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('instituciones.historial.next')}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
