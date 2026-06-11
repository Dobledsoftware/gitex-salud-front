import apiClient from '@/config/axios.config'
import type { ApiResponse, PageResponse } from '@/types/api.types'
import type { HistorialCambio, Institucion } from '@/types/entities.types'

export const institucionService = {
  getAll: () =>
    apiClient.get<ApiResponse<Institucion[]>>('/instituciones'),

  getById: (id: number) =>
    apiClient.get<ApiResponse<Institucion>>(`/instituciones/${id}`),

  getByDns: (dns: string) =>
    apiClient.get<ApiResponse<Institucion>>(`/instituciones/dns/${dns}`),

  create: (data: Partial<Institucion>) =>
    apiClient.post<ApiResponse<Institucion>>('/instituciones/', data),

  update: (id: number, data: Partial<Institucion>) =>
    apiClient.put<ApiResponse<Institucion>>(`/instituciones/${id}`, data),

  disable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/instituciones/${id}/disable`),

  enable: (id: number) =>
    apiClient.put<ApiResponse<null>>(`/instituciones/${id}/enable`),

  saveMpToken: (id: number, accessToken: string) =>
    apiClient.put<ApiResponse<null>>(`/instituciones/${id}/mp/token`, { access_token: accessToken }),

  removeMpToken: (id: number) =>
    apiClient.delete<ApiResponse<null>>(`/instituciones/${id}/mp/token`),

  getHistorial: (
    id: number,
    params: { page?: number; size?: number; desde?: string; hasta?: string } = {}
  ) =>
    apiClient.get<ApiResponse<PageResponse<HistorialCambio>>>(
      `/instituciones/${id}/historial`,
      { params: { page: params.page ?? 0, size: params.size ?? 10, ...params } }
    ),

  toggleModulos: (id: number, data: { modulo_agendas?: boolean; modulo_caja?: boolean; modulo_reparto?: boolean; modulo_dashboard?: boolean; modulo_ofertas?: boolean }) =>
    apiClient.put<ApiResponse<Institucion>>(`/instituciones/${id}/modulos`, data),

  agregarResponsable: (institucionId: number, usuarioId: number, password: string | null) =>
    apiClient.post<ApiResponse<null>>(`/instituciones/${institucionId}/responsables`, {
      usuario_id: usuarioId,
      password,
    }),

  quitarResponsable: (institucionId: number, usuarioId: number, password: string | null) =>
    apiClient.post<ApiResponse<null>>(`/instituciones/${institucionId}/responsables/quitar`, {
      usuario_id: usuarioId,
      password,
    }),
}
