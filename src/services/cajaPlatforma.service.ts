import apiClient from '@/config/axios.config'
import type { ApiResponse, PageResponse } from '@/types/api.types'
import type { BalancePlatforma, MovimientoPlatforma, ResumenInstitucion } from '@/types/entities.types'

export const cajaPlatformaService = {
  getMovimientos: (params?: {
    id_institucion?: number
    tipo?: string
    concepto?: string
    desde?: string
    hasta?: string
    page?: number
    size?: number
  }) =>
    apiClient.get<ApiResponse<PageResponse<MovimientoPlatforma>>>('/plataforma/caja/movimientos', { params }),

  addMovimiento: (data: {
    tipo: string
    concepto: string
    monto: number
    descripcion?: string
    fecha?: string
    id_institucion?: number
  }) =>
    apiClient.post<ApiResponse<MovimientoPlatforma>>('/plataforma/caja/movimientos', data),

  deleteMovimiento: (id: number) =>
    apiClient.delete<ApiResponse<null>>(`/plataforma/caja/movimientos/${id}`),

  getBalance: (params?: { desde?: string; hasta?: string }) =>
    apiClient.get<ApiResponse<BalancePlatforma>>('/plataforma/caja/balance', { params }),

  getResumen: () =>
    apiClient.get<ApiResponse<ResumenInstitucion[]>>('/plataforma/caja/resumen'),
}
