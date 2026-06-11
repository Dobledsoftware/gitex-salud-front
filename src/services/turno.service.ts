import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { Turno, CanceladoPor } from '@/types/entities.types'

export const turnoService = {
  getByAgenda: (agendaId: number) =>
    apiClient.get<ApiResponse<Turno[]>>(`/agendas/${agendaId}/turnos`),

  getByRango: (agendaId: number, desde: string, hasta: string) =>
    apiClient.get<ApiResponse<Turno[]>>(
      `/agendas/${agendaId}/turnos/rango?desde=${desde}&hasta=${hasta}`,
    ),

  getByUsuario: (agendaId: number, usuarioId: number) =>
    apiClient.get<ApiResponse<Turno[]>>(
      `/agendas/${agendaId}/turnos/usuario/${usuarioId}`,
    ),

  getById: (agendaId: number, turnoId: number) =>
    apiClient.get<ApiResponse<Turno>>(`/agendas/${agendaId}/turnos/${turnoId}`),

  create: (agendaId: number, data: Partial<Turno>) =>
    apiClient.post<ApiResponse<Turno>>(`/agendas/${agendaId}/turnos`, data),

  update: (agendaId: number, turnoId: number, data: Partial<Turno>) =>
    apiClient.put<ApiResponse<Turno>>(
      `/agendas/${agendaId}/turnos/${turnoId}`,
      data,
    ),

  confirmar: (agendaId: number, turnoId: number) =>
    apiClient.patch<ApiResponse<Turno>>(
      `/agendas/${agendaId}/turnos/${turnoId}/confirmar`,
    ),

  completar: (agendaId: number, turnoId: number) =>
    apiClient.patch<ApiResponse<Turno>>(
      `/agendas/${agendaId}/turnos/${turnoId}/completar`,
    ),

  marcarAusente: (agendaId: number, turnoId: number) =>
    apiClient.patch<ApiResponse<Turno>>(
      `/agendas/${agendaId}/turnos/${turnoId}/marcar-ausente`,
    ),

  cancelar: (
    agendaId: number,
    turnoId: number,
    canceladoPor: CanceladoPor,
    motivo?: string,
  ) => {
    const params = new URLSearchParams({ canceladoPor })
    if (motivo) params.append('motivo', motivo)
    return apiClient.patch<ApiResponse<Turno>>(
      `/agendas/${agendaId}/turnos/${turnoId}/cancelar?${params}`,
    )
  },

  reprogramar: (agendaId: number, turnoId: number, nuevaFechaHoraInicio: string) =>
    apiClient.patch<ApiResponse<Turno>>(
      `/agendas/${agendaId}/turnos/${turnoId}/reprogramar?nuevaFechaHoraInicio=${encodeURIComponent(nuevaFechaHoraInicio)}`,
    ),
}
