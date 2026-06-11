import apiClient from '@/config/axios.config'
import type { ApiResponse, PageResponse } from '@/types/api.types'
import type { PeriodoFacturacion } from '@/types/entities.types'

export const facturacionService = {
  getPeriodos: (params: {
    idInstitucion?: number
    anio?: number
    mes?: number
    estado?: string
    page?: number
    size?: number
  }) =>
    apiClient.get<ApiResponse<PageResponse<PeriodoFacturacion>>>('/facturacion/periodos', { params: {
      idInstitucion: params.idInstitucion,
      anio: params.anio,
      mes: params.mes,
      estado: params.estado,
      page: params.page ?? 0,
      size: params.size ?? 20,
    }}),

  getMisPendientes: () =>
    apiClient.get<ApiResponse<PeriodoFacturacion[]>>('/facturacion/mis-pendientes'),

  marcarPagadoManual: (id: number) =>
    apiClient.post<ApiResponse<PeriodoFacturacion>>(`/facturacion/periodos/${id}/pagar-manual`),

  iniciarPagoMp: (id: number) =>
    apiClient.post<ApiResponse<PeriodoFacturacion>>(`/facturacion/periodos/${id}/iniciar-pago-mp`),

  getPdfUrl: (id: number) => `/api/facturacion/periodos/${id}/pdf`,

  generarManual: (idInstitucion: number, anio: number, mes: number) =>
    apiClient.post<ApiResponse<PeriodoFacturacion>>('/facturacion/generar-manual', null, {
      params: { idInstitucion, anio, mes },
    }),
}
