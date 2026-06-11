import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { useT } from '@/i18n/LangContext'
import { usuarioService } from '@/services/usuario.service'
import type { Auditoria, Institucion, Turno, Usuario } from '@/types/entities.types'

type TabId = 'info' | 'turnos' | 'actividad'

const TURNO_VARIANT: Record<string, 'success' | 'info' | 'warning' | 'danger' | 'default'> = {
  PENDIENTE_PAGO: 'warning',
  PENDIENTE: 'warning',
  CONFIRMADO: 'info',
  COMPLETADO: 'success',
  CANCELADO: 'danger',
  AUSENTE: 'danger',
  REPROGRAMADO: 'default',
}

const METHOD_COLOR: Record<string, string> = {
  GET: 'text-blue-600',
  POST: 'text-green-600',
  PUT: 'text-yellow-600',
  PATCH: 'text-yellow-500',
  DELETE: 'text-red-600',
}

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

  return <span className="text-gray-600">{accion}</span>
}

function fmt(dt: string) {
  return new Date(dt).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

function InfoTab({
  usuario,
  instName,
}: {
  usuario: Usuario
  instName: (id: number) => string
}) {
  const t = useT()

  const statusBadge = usuario.is_disabled ? (
    <Badge variant="danger">{t('usuarios.status.inactive')}</Badge>
  ) : !usuario.cuenta_activada ? (
    <Badge variant="warning">{t('usuarios.status.pendingActivation')}</Badge>
  ) : (
    <Badge variant="success">{t('usuarios.status.active')}</Badge>
  )

  const rows: [string, React.ReactNode][] = [
    [t('usuarios.detalle.info.username'), usuario.username],
    [t('usuarios.detalle.info.rol'), (
      <Badge variant="default">
        {t(`usuarios.roles.${usuario.rol}` as Parameters<typeof t>[0])}
      </Badge>
    )],
    [t('usuarios.detalle.info.status'), statusBadge],
    [t('usuarios.detalle.info.dni'), usuario.dni ?? t('common.none')],
    [t('usuarios.detalle.info.phone'), usuario.telefono ?? t('common.none')],
    [t('usuarios.detalle.info.emailPersonal'), usuario.email_personal ?? t('common.none')],
    [t('usuarios.detalle.info.institutions'), (
      usuario.id_institucion
        ? (
          <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
            {instName(usuario.id_institucion)}
          </span>
        )
        : <span className="text-gray-400">{t('common.none')}</span>
    )],
    [t('usuarios.detalle.info.idUsuario'), <span className="font-mono text-xs">{usuario.id_usuario}</span>],
    [t('usuarios.detalle.info.idPersona'), (
      <span className="font-mono text-xs">
        {usuario.id_persona ?? t('common.none')}
      </span>
    )],
  ]

  return (
    <dl className="divide-y divide-gray-100">
      {rows.map(([label, value]) => (
        <div key={label as string} className="py-2.5 flex items-start gap-4">
          <dt className="w-36 flex-shrink-0 text-sm text-gray-500">{label}</dt>
          <dd className="text-sm font-medium text-gray-900 flex items-center gap-1">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function TurnosTab({ usuarioId }: { usuarioId: number }) {
  const t = useT()
  const { data, isLoading } = useQuery({
    queryKey: ['usuario-turnos', usuarioId],
    queryFn: () => usuarioService.getTurnos(usuarioId).then((r) => r.data.data ?? []),
  })

  if (isLoading) {
    return <p className="py-8 text-center text-sm text-gray-400">{t('common.loading')}</p>
  }
  if (!data || data.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-400">{t('usuarios.detalle.turnos.empty')}</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="px-3 py-2 text-left font-semibold text-gray-600">
              {t('usuarios.detalle.turnos.colAgenda')}
            </th>
            <th className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">
              {t('usuarios.detalle.turnos.colFecha')}
            </th>
            <th className="px-3 py-2 text-left font-semibold text-gray-600">
              {t('usuarios.detalle.turnos.colEstado')}
            </th>
            <th className="px-3 py-2 text-left font-semibold text-gray-600">
              {t('usuarios.detalle.turnos.colMotivo')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {(data as Turno[]).map((turno) => (
            <tr key={turno.id_turno} className="hover:bg-gray-50">
              <td className="px-3 py-2 font-medium text-gray-800">
                {turno.nombre_agenda ?? `#${turno.id_agenda}`}
              </td>
              <td className="px-3 py-2 text-gray-500 whitespace-nowrap text-xs">
                {fmt(turno.fecha_hora_inicio)}
              </td>
              <td className="px-3 py-2">
                <Badge variant={TURNO_VARIANT[turno.estado] ?? 'default'}>
                  {t(`turnos.status.${turno.estado}` as Parameters<typeof t>[0])}
                </Badge>
              </td>
              <td className="px-3 py-2 text-gray-500 text-xs">
                {turno.motivo ?? <span className="text-gray-300">{t('common.none')}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ActividadTab({
  usuarioId,
  instituciones,
  instName,
}: {
  usuarioId: number
  instituciones: Institucion[]
  instName: (id: number) => string
}) {
  const t = useT()
  const [instFilter, setInstFilter] = useState<number | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['usuario-auditorias', usuarioId],
    queryFn: () => usuarioService.getAuditorias(usuarioId).then((r) => r.data.data ?? []),
  })

  if (isLoading) {
    return <p className="py-8 text-center text-sm text-gray-400">{t('common.loading')}</p>
  }
  if (!data || data.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-400">{t('usuarios.detalle.actividad.empty')}</p>
  }

  // Instituciones que aparecen efectivamente en los logs cargados
  const instIdsEnLogs = Array.from(
    new Set((data as Auditoria[]).map((a) => a.id_institucion).filter((id): id is number => id != null))
  )
  const instOpciones = instituciones.filter((i) => instIdsEnLogs.includes(i.id_institucion))

  const filtered = instFilter == null
    ? (data as Auditoria[])
    : (data as Auditoria[]).filter((a) => a.id_institucion === instFilter)

  return (
    <div className="space-y-3">
      {/* Filtro de institución — solo se muestra si hay más de una en los logs */}
      {instOpciones.length > 1 && (
        <div className="flex items-center gap-3">
          <label className="text-xs text-gray-500 whitespace-nowrap flex-shrink-0">
            {t('usuarios.detalle.actividad.filterInstitution')}:
          </label>
          <select
            value={instFilter ?? ''}
            onChange={(e) => setInstFilter(e.target.value ? Number(e.target.value) : null)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">{t('usuarios.detalle.actividad.allInstitutions')}</option>
            {instOpciones.map((inst) => (
              <option key={inst.id_institucion} value={inst.id_institucion}>
                {inst.nombre}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="px-3 py-2 text-left font-semibold text-gray-600 whitespace-nowrap">
                {t('usuarios.detalle.actividad.colFecha')}
              </th>
              <th className="px-3 py-2 text-left font-semibold text-gray-600">
                {t('usuarios.detalle.actividad.colAccion')}
              </th>
              <th className="px-3 py-2 text-left font-semibold text-gray-600">
                {t('usuarios.detalle.actividad.colMetodo')}
              </th>
              <th className="px-3 py-2 text-left font-semibold text-gray-600">
                {t('usuarios.detalle.actividad.colEndpoint')}
              </th>
              <th className="px-3 py-2 text-left font-semibold text-gray-600">
                {t('usuarios.detalle.actividad.colResultado')}
              </th>
              {instOpciones.length > 0 && (
                <th className="px-3 py-2 text-left font-semibold text-gray-600">
                  {t('usuarios.filter.institution')}
                </th>
              )}
              <th className="px-3 py-2 text-left font-semibold text-gray-600">
                {t('usuarios.detalle.actividad.colIp')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((a) => (
              <tr key={a.id_auditoria} className="hover:bg-gray-50">
                <td className="px-3 py-1.5 whitespace-nowrap text-gray-500 font-mono">
                  {fmt(a.fecha)}
                </td>
                <td className="px-3 py-1.5 max-w-[180px]">
                  <AccionCell accion={a.accion} />
                </td>
                <td className={`px-3 py-1.5 font-bold font-mono ${METHOD_COLOR[a.metodo_http ?? ''] ?? 'text-gray-500'}`}>
                  {a.metodo_http}
                </td>
                <td className="px-3 py-1.5 text-gray-400 font-mono max-w-[200px] truncate" title={a.endpoint}>
                  {a.endpoint}
                </td>
                <td className="px-3 py-1.5 font-bold font-mono">
                  {a.resultado != null ? (
                    <span className={a.resultado < 400 ? 'text-green-600' : 'text-red-600'}>
                      {a.resultado}
                    </span>
                  ) : '—'}
                </td>
                {instOpciones.length > 0 && (
                  <td className="px-3 py-1.5 text-gray-500">
                    {a.id_institucion != null ? instName(a.id_institucion) : '—'}
                  </td>
                )}
                <td className="px-3 py-1.5 text-gray-400 font-mono">
                  {a.ip_origen ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function ModalDetalleUsuario({
  usuario,
  onClose,
  instituciones,
}: {
  usuario: Usuario | null
  onClose: () => void
  instituciones: Institucion[]
}) {
  const t = useT()
  const [tab, setTab] = useState<TabId>('info')

  const instName = (id: number) =>
    instituciones.find((i) => i.id_institucion === id)?.nombre ?? `#${id}`

  if (!usuario) return null

  return (
    <Modal
      open={!!usuario}
      onClose={onClose}
      title={`${t('usuarios.detalle.title')} — ${usuario.nombre ?? ''} ${usuario.apellido ?? ''}`}
      maxWidth="4xl"
    >
      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-4 -mt-2">
        {(['info', 'turnos', 'actividad'] as TabId[]).map((tabId) => (
          <button
            key={tabId}
            onClick={() => setTab(tabId)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === tabId
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t(`usuarios.detalle.tabs.${tabId}` as Parameters<typeof t>[0])}
          </button>
        ))}
      </div>

      <div className="min-h-[320px]">
        {tab === 'info' && <InfoTab usuario={usuario} instName={instName} />}
        {tab === 'turnos' && <TurnosTab usuarioId={usuario.id_usuario} />}
        {tab === 'actividad' && (
          <ActividadTab
            usuarioId={usuario.id_usuario}
            instituciones={instituciones}
            instName={instName}
          />
        )}
      </div>
    </Modal>
  )
}
