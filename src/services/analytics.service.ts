import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { InstitucionAnalytics, PlataformaAnalytics } from '@/types/analytics.types'

export const analyticsService = {
  getInstitucion: (id: number, desde: string, hasta: string) =>
    apiClient.get<ApiResponse<InstitucionAnalytics>>(`/analytics/institucion/${id}`, {
      params: { desde, hasta },
    }),

  getPlataforma: (desde: string, hasta: string) =>
    apiClient.get<ApiResponse<PlataformaAnalytics>>('/analytics/plataforma', {
      params: { desde, hasta },
    }),
}
