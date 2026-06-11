import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { BloqueoAgenda } from '@/types/entities.types'

export const bloqueoService = {
  getByAgenda: (agendaId: number) =>
    apiClient.get<ApiResponse<BloqueoAgenda[]>>(`/agendas/${agendaId}/bloqueos`),

  getActivos: (agendaId: number) =>
    apiClient.get<ApiResponse<BloqueoAgenda[]>>(
      `/agendas/${agendaId}/bloqueos/activos`,
    ),

  getById: (agendaId: number, id: number) =>
    apiClient.get<ApiResponse<BloqueoAgenda>>(
      `/agendas/${agendaId}/bloqueos/${id}`,
    ),

  create: (agendaId: number, data: Partial<BloqueoAgenda>) =>
    apiClient.post<ApiResponse<BloqueoAgenda>>(
      `/agendas/${agendaId}/bloqueos`,
      data,
    ),

  update: (agendaId: number, id: number, data: Partial<BloqueoAgenda>) =>
    apiClient.put<ApiResponse<BloqueoAgenda>>(
      `/agendas/${agendaId}/bloqueos/${id}`,
      data,
    ),

  delete: (agendaId: number, id: number) =>
    apiClient.delete<ApiResponse<null>>(
      `/agendas/${agendaId}/bloqueos/${id}`,
    ),
}
