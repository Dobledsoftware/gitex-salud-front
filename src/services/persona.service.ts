import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { Persona } from '@/types/entities.types'

export const personaService = {
  getAll: () =>
    apiClient.get<ApiResponse<Persona[]>>('/personas'),

  getById: (id: number) =>
    apiClient.get<ApiResponse<Persona>>(`/personas/${id}`),

  create: (data: Partial<Persona>) =>
    apiClient.post<ApiResponse<Persona>>('/personas', data),

  update: (id: number, data: Partial<Persona>) =>
    apiClient.put<ApiResponse<Persona>>(`/personas/${id}`, data),

  disable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/personas/${id}/disable`),

  enable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/personas/${id}/enable`),

  updateMe: (data: { nombre: string; apellido: string; telefono?: string; dni?: string; direccion?: string }) =>
    apiClient.put<ApiResponse<Persona>>('/auth/me', data),
}
