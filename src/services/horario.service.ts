import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { HorarioAgenda } from '@/types/entities.types'

export const horarioService = {
  getByAgenda: (agendaId: number) =>
    apiClient.get<ApiResponse<HorarioAgenda[]>>(`/agendas/${agendaId}/horarios`),

  getActivos: (agendaId: number) =>
    apiClient.get<ApiResponse<HorarioAgenda[]>>(
      `/agendas/${agendaId}/horarios/activos`,
    ),

  create: (agendaId: number, data: Partial<HorarioAgenda>) =>
    apiClient.post<ApiResponse<HorarioAgenda>>(
      `/agendas/${agendaId}/horarios`,
      data,
    ),

  update: (agendaId: number, id: number, data: Partial<HorarioAgenda>) =>
    apiClient.put<ApiResponse<HorarioAgenda>>(
      `/agendas/${agendaId}/horarios/${id}`,
      data,
    ),

  delete: (agendaId: number, id: number) =>
    apiClient.delete<ApiResponse<null>>(`/agendas/${agendaId}/horarios/${id}`),
}
