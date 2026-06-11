import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { Auditoria, Turno, Usuario } from '@/types/entities.types'

export const usuarioService = {
  getAll: () =>
    apiClient.get<ApiResponse<Usuario[]>>('/usuarios'),

  getById: (id: number) =>
    apiClient.get<ApiResponse<Usuario>>(`/usuarios/${id}`),

  getByInstitucion: (institucionId: number) =>
    apiClient.get<ApiResponse<Usuario[]>>(`/usuarios/institucion/${institucionId}`),

  create: (data: Partial<Usuario>) =>
    apiClient.post<ApiResponse<Usuario>>('/usuarios', data),

  update: (id: number, data: Partial<Usuario>) =>
    apiClient.put<ApiResponse<Usuario>>(`/usuarios/${id}`, data),

  disable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/usuarios/${id}/disable`),

  enable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/usuarios/${id}/enable`),

  buscarPorEmail: (email: string) =>
    apiClient.get<ApiResponse<Usuario>>(`/usuarios/buscar?email=${encodeURIComponent(email)}`),

  buscarPorQuery: (q: string, institucionId: number) =>
    apiClient.get<ApiResponse<Usuario[]>>(`/usuarios/buscar-query?q=${encodeURIComponent(q)}&institucionId=${institucionId}`),

  getTurnos: (id: number) =>
    apiClient.get<ApiResponse<Turno[]>>(`/usuarios/${id}/turnos`),

  getAuditorias: (id: number) =>
    apiClient.get<ApiResponse<Auditoria[]>>(`/usuarios/${id}/auditorias`),
}
