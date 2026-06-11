import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { agendaService } from '@/services/agenda.service'
import { institucionService } from '@/services/institucion.service'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { HorariosTab } from './tabs/HorariosTab'
import { ConfigTab } from './tabs/ConfigTab'
import { BloqueosTab } from './tabs/BloqueosTab'
import { TurnosTab } from './tabs/TurnosTab'
import OfertasSection from '@/components/ui/OfertasSection'
import { useAuthStore } from '@/store/authStore'
import { useT } from '@/i18n/LangContext'

type Tab = 'turnos' | 'horarios' | 'bloqueos' | 'ofertas' | 'config'

export default function AgendaDetailPage() {
  const { id } = useParams<{ id: string }>()
  const agendaId = Number(id)
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('turnos')
  const t = useT()
  const { rol } = useAuthStore()
  const canManageOwner = rol === 'SUPER_ADMIN' || rol === 'OWNER_INSTITUCION'

  const { data, isLoading } = useQuery({
    queryKey: ['agenda', agendaId],
    queryFn: () => agendaService.getById(agendaId),
    enabled: !!agendaId,
  })

  const agenda = data?.data?.data

  const { data: instData } = useQuery({
    queryKey: ['institucion', agenda?.id_institucion],
    queryFn: () => institucionService.getById(agenda!.id_institucion),
    enabled: !!agenda?.id_institucion,
    staleTime: 60_000,
  })
  const moduloOfertas = instData?.data?.data?.modulo_ofertas ?? false

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    )
  }

  if (!agenda) {
    return (
      <div className="text-center py-20 text-gray-400">
        <p>{t('agendas.notFound')}</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate('/agendas')}>
          {t('agendas.backButton')}
        </Button>
      </div>
    )
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'turnos',   label: t('agendas.tabs.turnos') },
    { key: 'horarios', label: t('agendas.tabs.horarios') },
    { key: 'bloqueos', label: t('agendas.tabs.bloqueos') },
    ...(moduloOfertas && canManageOwner ? [{ key: 'ofertas' as Tab, label: t('agendas.tabs.ofertas') }] : []),
    { key: 'config',   label: t('agendas.tabs.config') },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link to="/agendas" className="mt-1 text-gray-400 hover:text-gray-600 transition-colors text-sm">
          {t('agendas.backToAgendas')}
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{agenda.nombre}</h1>
            <Badge variant={agenda.activo ? 'success' : 'default'}>
              {agenda.activo ? t('agendas.status.active') : t('agendas.status.inactive')}
            </Badge>
          </div>
          {agenda.especialidad && (
            <p className="text-sm font-medium text-blue-600 mt-0.5">{agenda.especialidad}</p>
          )}
          {agenda.descripcion && (
            <p className="text-sm text-gray-500 mt-0.5">{agenda.descripcion}</p>
          )}
          <p className="text-xs text-gray-400 mt-1">
            {agenda.duracion_turno_minutos} {t('agendas.minPerSlot')}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 -mx-4 sm:mx-0">
        <nav className="flex gap-1 overflow-x-auto scrollbar-hide px-4 sm:px-0">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`whitespace-nowrap shrink-0 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                tab === key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'turnos'   && <TurnosTab agendaId={agendaId} institucionId={agenda.id_institucion} duracion={agenda.duracion_turno_minutos} />}
      {tab === 'horarios' && <HorariosTab agendaId={agendaId} />}
      {tab === 'bloqueos' && <BloqueosTab agendaId={agendaId} />}
      {tab === 'ofertas'  && (
        <div className="space-y-4 max-w-2xl">
          <OfertasSection idAgenda={agendaId} />
        </div>
      )}
      {tab === 'config'   && <ConfigTab agendaId={agendaId} agenda={agenda} />}
    </div>
  )
}
