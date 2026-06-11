import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { Agenda, AgendaConfig } from '@/types/entities.types'

export const agendaService = {
  getAll: () =>
    apiClient.get<ApiResponse<Agenda[]>>('/agendas'),

  getById: (id: number) =>
    apiClient.get<ApiResponse<Agenda>>(`/agendas/${id}`),

  getByInstitucion: (institucionId: number) =>
    apiClient.get<ApiResponse<Agenda[]>>(`/agendas/institucion/${institucionId}`),

  create: (data: Partial<Agenda> & { responsables?: number[] }) =>
    apiClient.post<ApiResponse<Agenda>>('/agendas', data),

  update: (id: number, data: Partial<Agenda>) =>
    apiClient.put<ApiResponse<Agenda>>(`/agendas/${id}`, data),

  disable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/agendas/${id}/disable`),

  enable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/agendas/${id}/enable`),

  getConfig: (agendaId: number) =>
    apiClient.get<ApiResponse<AgendaConfig>>(`/agendas/${agendaId}/config`),

  saveConfig: (agendaId: number, data: Partial<AgendaConfig>) =>
    apiClient.put<ApiResponse<AgendaConfig>>(`/agendas/${agendaId}/config`, data),

  agregarResponsable: (agendaId: number, usuarioId: number, password: string | null) =>
    apiClient.post<ApiResponse<null>>(`/agendas/${agendaId}/responsables`, {
      usuario_id: usuarioId,
      password,
    }),

  quitarResponsable: (agendaId: number, usuarioId: number, password: string | null) =>
    apiClient.post<ApiResponse<null>>(`/agendas/${agendaId}/responsables/quitar`, {
      usuario_id: usuarioId,
      password,
    }),
}
