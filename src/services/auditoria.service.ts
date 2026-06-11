import apiClient from '@/config/axios.config'
import type { ApiResponse, PageResponse } from '@/types/api.types'
import type { Auditoria } from '@/types/entities.types'

export interface AuditoriaFilters {
  page?: number
  size?: number
  institucionId?: number | null
  accion?: string | null
  username?: string | null
  fechaDesde?: string | null
  fechaHasta?: string | null
}

export const auditoriaService = {
  getAll: (filters: AuditoriaFilters = {}) => {
    const params = new URLSearchParams()
    if (filters.page != null) params.set('page', String(filters.page))
    if (filters.size != null) params.set('size', String(filters.size))
    if (filters.institucionId) params.set('institucionId', String(filters.institucionId))
    if (filters.accion) params.set('accion', filters.accion)
    if (filters.username) params.set('username', filters.username)
    if (filters.fechaDesde) params.set('fechaDesde', filters.fechaDesde)
    if (filters.fechaHasta) params.set('fechaHasta', filters.fechaHasta)
    return apiClient.get<ApiResponse<PageResponse<Auditoria>>>(`/auditorias?${params}`)
  },
}
