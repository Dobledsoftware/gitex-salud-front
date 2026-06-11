import { useState, useDeferredValue } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useT } from '@/i18n/LangContext'
import { auditoriaService } from '@/services/auditoria.service'
import { institucionService } from '@/services/institucion.service'
import type { Auditoria, Institucion } from '@/types/entities.types'

const PAGE_SIZE = 50

const METHOD_COLOR: Record<string, string> = {
  GET: 'text-blue-600',
  POST: 'text-green-600',
  PUT: 'text-yellow-600',
  PATCH: 'text-yellow-500',
  DELETE: 'text-red-600',
}

const TODAY = new Date().toISOString().slice(0, 10)

const ACTION_GROUPS = [
  { label: 'Sesión', actions: ['LOGIN_SUCCESS', 'LOGIN_FAILED', 'GOOGLE_LOGIN'] },
  { label: 'HTTP', actions: ['HTTP_POST', 'HTTP_PUT', 'HTTP_PATCH', 'HTTP_DELETE'] },
]

function AccionCell({ accion }: { accion?: string }) {
  if (!accion) return <span className="text-gray-400">—</span>

  if (accion === 'LOGIN_FAILED') {
    return (
      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold bg-red-50 text-red-700 ring-1 ring-red-200">
        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
        </svg>
        {accion}
      </span>
    )
  }

  if (accion === 'LOGIN_SUCCESS' || accion === 'GOOGLE_LOGIN') {
    return (
      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold bg-green-50 text-green-700 ring-1 ring-green-200">
        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
        </svg>
        {accion}
      </span>
    )
  }

  return <span className="text-gray-600 text-xs">{accion}</span>
}

function fmt(dt: string) {
  return new Date(dt).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

export default function AuditoriaPage() {
  const t = useT()

  const [page, setPage] = useState(0)
  const [usernameInput, setUsernameInput] = useState('')
  const [accion, setAccion] = useState('')
  const [institucionId, setInstitucionId] = useState<number | null>(null)
  const [fechaDesde, setFechaDesde] = useState(TODAY)
  const [fechaHasta, setFechaHasta] = useState('')

  const deferredUsername = useDeferredValue(usernameInput)

  const hasFilters = !!deferredUsername || !!accion || !!institucionId || fechaDesde !== TODAY || !!fechaHasta

  const { data, isLoading, isPlaceholderData } = useQuery({
    queryKey: ['auditorias', page, deferredUsername, accion, institucionId, fechaDesde, fechaHasta],
    queryFn: () =>
      auditoriaService.getAll({
        page,
        size: PAGE_SIZE,
        username: deferredUsername || null,
        accion: accion || null,
        institucionId,
        fechaDesde: fechaDesde ? `${fechaDesde}T00:00:00` : null,
        fechaHasta: fechaHasta ? `${fechaHasta}T23:59:59` : null,
      }).then((r) => r.data.data),
    placeholderData: (prev) => prev,
  })

  const { data: instData } = useQuery({
    queryKey: ['instituciones-publicas'],
    queryFn: () => institucionService.getAll().then((r) => r.data.data ?? []),
  })
  const instituciones: Institucion[] = instData ?? []

  const instName = (id: number) =>
    instituciones.find((i) => i.id_institucion === id)?.nombre ?? `#${id}`

  function clearFilters() {
    setUsernameInput('')
    setAccion('')
    setInstitucionId(null)
    setFechaDesde(TODAY)
    setFechaHasta('')
    setPage(0)
  }

  function handleFilterChange(fn: () => void) {
    fn()
    setPage(0)
  }

  const records: Auditoria[] = data?.content ?? []
  const totalPages = data?.totalPages ?? 1
  const totalElements = data?.totalElements ?? 0

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t('auditoriaPage.title')}</h1>
        <p className="text-sm text-gray-500 mt-0.5">{t('auditoriaPage.subtitle')}</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-wrap gap-3 items-end">
          {/* Username */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">{t('auditoriaPage.filters.username')}</label>
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => handleFilterChange(() => setUsernameInput(e.target.value))}
              placeholder={t('auditoriaPage.filters.usernamePlaceholder')}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Action */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">{t('auditoriaPage.filters.accion')}</label>
            <select
              value={accion}
              onChange={(e) => handleFilterChange(() => setAccion(e.target.value))}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">{t('auditoriaPage.filters.allActions')}</option>
              {ACTION_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.actions.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Institution */}
          {instituciones.length > 0 && (
            <div className="flex flex-col gap-1">
              <label className="text-xs text-gray-500">{t('auditoriaPage.filters.institution')}</label>
              <select
                value={institucionId ?? ''}
                onChange={(e) => handleFilterChange(() => setInstitucionId(e.target.value ? Number(e.target.value) : null))}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">{t('auditoriaPage.filters.allInstitutions')}</option>
                {instituciones.map((i) => (
                  <option key={i.id_institucion} value={i.id_institucion}>{i.nombre}</option>
                ))}
              </select>
            </div>
          )}

          {/* Date from */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">{t('auditoriaPage.filters.fechaDesde')}</label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => handleFilterChange(() => setFechaDesde(e.target.value))}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Date to */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">{t('auditoriaPage.filters.fechaHasta')}</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => handleFilterChange(() => setFechaHasta(e.target.value))}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Clear */}
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs text-gray-600 hover:bg-gray-50 transition-colors self-end"
            >
              {t('auditoriaPage.filters.clearFilters')}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={`bg-white rounded-xl border border-gray-200 overflow-hidden transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        {isLoading && !isPlaceholderData ? (
          <p className="py-12 text-center text-sm text-gray-400">{t('auditoriaPage.loading')}</p>
        ) : records.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">{t('auditoriaPage.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">
                    {t('auditoriaPage.cols.fecha')}
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">
                    {t('auditoriaPage.cols.usuario')}
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">
                    {t('auditoriaPage.cols.accion')}
                  </th>
                  <th className="hidden md:table-cell px-3 py-2 text-left font-semibold text-gray-600">
                    {t('auditoriaPage.cols.metodo')}
                  </th>
                  <th className="hidden md:table-cell px-3 py-2 text-left font-semibold text-gray-600">
                    {t('auditoriaPage.cols.endpoint')}
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">
                    {t('auditoriaPage.cols.resultado')}
                  </th>
                  {instituciones.length > 0 && (
                    <th className="hidden sm:table-cell px-3 py-2 text-left font-semibold text-gray-600">
                      {t('auditoriaPage.cols.institucion')}
                    </th>
                  )}
                  <th className="hidden md:table-cell px-3 py-2 text-left font-semibold text-gray-600">
                    {t('auditoriaPage.cols.ip')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.map((a) => (
                  <tr key={a.id_auditoria} className="hover:bg-gray-50">
                    <td className="px-3 py-1.5 whitespace-nowrap text-gray-500 font-mono">
                      {fmt(a.fecha)}
                    </td>
                    <td className="px-3 py-1.5 text-gray-700 max-w-[180px] truncate" title={a.username}>
                      {a.username ?? '—'}
                    </td>
                    <td className="px-3 py-1.5 max-w-[160px]">
                      <AccionCell accion={a.accion} />
                    </td>
                    <td className={`hidden md:table-cell px-3 py-1.5 font-bold font-mono ${METHOD_COLOR[a.metodo_http ?? ''] ?? 'text-gray-500'}`}>
                      {a.metodo_http ?? '—'}
                    </td>
                    <td className="hidden md:table-cell px-3 py-1.5 text-gray-400 font-mono max-w-[220px] truncate" title={a.endpoint}>
                      {a.endpoint ?? '—'}
                    </td>
                    <td className="px-3 py-1.5 font-bold font-mono">
                      {a.resultado != null ? (
                        <span className={a.resultado < 400 ? 'text-green-600' : 'text-red-600'}>
                          {a.resultado}
                        </span>
                      ) : '—'}
                    </td>
                    {instituciones.length > 0 && (
                      <td className="hidden sm:table-cell px-3 py-1.5 text-gray-500">
                        {a.id_institucion != null ? instName(a.id_institucion) : '—'}
                      </td>
                    )}
                    <td className="hidden md:table-cell px-3 py-1.5 text-gray-400 font-mono">
                      {a.ip_origen ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
            <span className="text-xs text-gray-500">
              {totalElements} {t('auditoriaPage.pagination.total')}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => p - 1)}
                disabled={page === 0}
                className="px-3 py-1 rounded border border-gray-300 text-xs text-gray-600 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {t('auditoriaPage.pagination.prev')}
              </button>
              <span className="text-xs text-gray-600">
                {t('auditoriaPage.pagination.page')} {page + 1} {t('auditoriaPage.pagination.of')} {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= totalPages - 1}
                className="px-3 py-1 rounded border border-gray-300 text-xs text-gray-600 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {t('auditoriaPage.pagination.next')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
