import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { institucionService } from '@/services/institucion.service'
import { agendaService } from '@/services/agenda.service'
import { turnoService } from '@/services/turno.service'
import { useAuthStore } from '@/store/authStore'
import { BottomNav } from '@/components/public/BottomNav'
import { PullToRefresh } from '@/components/ui/PullToRefresh'
import type { Turno, EstadoTurno } from '@/types/entities.types'

const PAGE_SIZE = 10

const ACTIVE_STATES: EstadoTurno[] = ['PENDIENTE_PAGO', 'PENDIENTE', 'CONFIRMADO', 'REPROGRAMADO']

const STATUS_COLOR: Record<EstadoTurno, string> = {
  CONFIRMADO: '#16a34a',
  PENDIENTE: '#d97706',
  PENDIENTE_PAGO: '#d97706',
  COMPLETADO: '#6b7280',
  CANCELADO: '#dc2626',
  AUSENTE: '#dc2626',
  REPROGRAMADO: '#2563eb',
}

const STATUS_BG: Record<EstadoTurno, string> = {
  CONFIRMADO: '#f0fdf4',
  PENDIENTE: '#fffbeb',
  PENDIENTE_PAGO: '#fffbeb',
  COMPLETADO: '#f9fafb',
  CANCELADO: '#fef2f2',
  AUSENTE: '#fef2f2',
  REPROGRAMADO: '#eff6ff',
}

const STATUS_LABEL: Record<EstadoTurno, string> = {
  PENDIENTE: 'Pendiente',
  PENDIENTE_PAGO: 'Pago pendiente',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  AUSENTE: 'Ausente',
  COMPLETADO: 'Completado',
  REPROGRAMADO: 'Reprogramado',
}

export default function HistorialPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()
  const { userId } = useAuthStore()
  const qc = useQueryClient()
  const [page, setPage] = useState(0)

  const { data: instData } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
  })
  const institucion = instData?.data?.data
  const accentColor = institucion?.color_tema ?? '#2563eb'

  const { data: agendasData } = useQuery({
    queryKey: ['agendas-inst', institucion?.id_institucion],
    queryFn: () => agendaService.getByInstitucion(institucion!.id_institucion),
    enabled: !!institucion,
  })
  const agendas = agendasData?.data?.data ?? []
  const agendaIdSet = new Set(agendas.map((a) => a.id_agenda))
  const agendaNameMap = Object.fromEntries(agendas.map((a) => [a.id_agenda, a.nombre]))
  const anyAgendaId = agendas[0]?.id_agenda

  const { data: turnosData, isLoading } = useQuery({
    queryKey: ['mis-turnos', userId, institucion?.id_institucion],
    queryFn: () => turnoService.getByUsuario(anyAgendaId!, userId!),
    enabled: !!anyAgendaId && !!userId,
  })

  const historial: Turno[] = (turnosData?.data?.data ?? [])
    .filter((t) => agendaIdSet.has(t.id_agenda) && !ACTIVE_STATES.includes(t.estado))
    .sort((a, b) => b.fecha_hora_inicio.localeCompare(a.fecha_hora_inicio))

  const totalPages = Math.ceil(historial.length / PAGE_SIZE)
  const pageItems = historial.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const handleRefresh = async () => {
    await qc.invalidateQueries({ queryKey: ['mis-turnos', userId, institucion?.id_institucion] })
  }

  return (
    <PullToRefresh onRefresh={handleRefresh} color={accentColor}>
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="px-5 pt-12 pb-5 text-white" style={{ backgroundColor: accentColor }}>
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <button
            onClick={() => navigate(`/i/${dns}/mis-turnos`)}
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:opacity-70 transition-opacity"
            style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M15 19L8 12L15 5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {institucion?.logo_url && (
            <img src={institucion.logo_url} alt="" className="h-8 object-contain shrink-0" />
          )}
          <div>
            <h1 className="text-lg font-bold leading-tight">{institucion?.nombre ?? '...'}</h1>
            <p className="text-xs text-white/70">Historial de turnos</p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-5 pb-28 space-y-3">
        {isLoading ? (
          <SkeletonList />
        ) : historial.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-20 text-center space-y-2">
            <p className="text-base font-semibold text-gray-700">Sin historial todavía</p>
            <p className="text-sm text-gray-400">Tus turnos completados o cancelados aparecerán acá.</p>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400 px-0.5">
              {historial.length} turno{historial.length !== 1 ? 's' : ''}
            </p>

            {pageItems.map((t) => (
              <HistorialCard
                key={t.id_turno}
                turno={t}
                agendaName={agendaNameMap[t.id_agenda] ?? '—'}
              />
            ))}

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <button
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 bg-white shadow-sm disabled:opacity-30 active:bg-gray-50 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M15 19L8 12L15 5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Anterior
                </button>
                <span className="text-xs text-gray-400 font-medium">
                  {page + 1} / {totalPages}
                </span>
                <button
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => p + 1)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 bg-white shadow-sm disabled:opacity-30 active:bg-gray-50 transition-colors"
                >
                  Siguiente
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M9 5L16 12L9 19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <BottomNav dns={dns!} accentColor={accentColor} />
    </div>
    </PullToRefresh>
  )
}

function HistorialCard({ turno, agendaName }: { turno: Turno; agendaName: string }) {
  const color = STATUS_COLOR[turno.estado]
  const bg = STATUS_BG[turno.estado]
  const d = new Date(turno.fecha_hora_inicio)
  const dateDay = d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const dateTime = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden flex">
      <div className="w-1 shrink-0" style={{ backgroundColor: color }} />
      <div className="flex-1 px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 text-sm leading-tight truncate">{agendaName}</p>
            <p className="text-xs text-gray-400 mt-0.5 capitalize">{dateDay} · {dateTime}</p>
          </div>
          <span
            className="shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold"
            style={{ backgroundColor: bg, color }}
          >
            {STATUS_LABEL[turno.estado]}
          </span>
        </div>
        {turno.motivo && (
          <p className="text-xs text-gray-400 italic mt-1.5 truncate">"{turno.motivo}"</p>
        )}
        {turno.motivo_cancelacion && (
          <p className="text-xs text-gray-400 mt-1 truncate">Motivo: {turno.motivo_cancelacion}</p>
        )}
      </div>
    </div>
  )
}

function SkeletonList() {
  return (
    <div className="space-y-3 pt-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl h-[68px] animate-pulse shadow-sm" />
      ))}
    </div>
  )
}
