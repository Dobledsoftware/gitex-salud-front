import apiClient from '@/config/axios.config'
import type { ApiResponse, PageResponse } from '@/types/api.types'
import type { BalanceCaja, Caja, CierreCaja, MovimientoCaja } from '@/types/entities.types'

export const cajaService = {
  getByInstitucion: (institucionId: number) =>
    apiClient.get<ApiResponse<Caja>>(`/cajas/institucion/${institucionId}`),

  create: (institucionId: number) =>
    apiClient.post<ApiResponse<Caja>>(`/cajas/institucion/${institucionId}`),

  getMovimientos: (
    cajaId: number,
    params?: { desde?: string; hasta?: string; page?: number; size?: number }
  ) =>
    apiClient.get<ApiResponse<PageResponse<MovimientoCaja>>>(`/cajas/${cajaId}/movimientos`, {
      params,
    }),

  addMovimiento: (
    cajaId: number,
    data: { tipo: string; monto: number; descripcion?: string; categoria: string; fecha?: string; id_turno?: number }
  ) => apiClient.post<ApiResponse<MovimientoCaja>>(`/cajas/${cajaId}/movimientos`, data),

  updateMovimiento: (
    cajaId: number,
    movimientoId: number,
    data: { tipo: string; monto: number; descripcion?: string; categoria: string; fecha?: string }
  ) => apiClient.put<ApiResponse<MovimientoCaja>>(`/cajas/${cajaId}/movimientos/${movimientoId}`, data),

  deleteMovimiento: (cajaId: number, movimientoId: number) =>
    apiClient.delete<ApiResponse<null>>(`/cajas/${cajaId}/movimientos/${movimientoId}`),

  getBalance: (cajaId: number, params?: { desde?: string; hasta?: string }) =>
    apiClient.get<ApiResponse<BalanceCaja>>(`/cajas/${cajaId}/balance`, { params }),

  agregarResponsable: (cajaId: number, usuarioId: number) =>
    apiClient.post<ApiResponse<null>>(`/cajas/${cajaId}/responsables`, {
      usuario_id: usuarioId,
    }),

  quitarResponsable: (cajaId: number, usuarioId: number) =>
    apiClient.post<ApiResponse<null>>(`/cajas/${cajaId}/responsables/quitar`, {
      usuario_id: usuarioId,
    }),

  cerrarDia: (cajaId: number, fecha?: string) =>
    apiClient.post<ApiResponse<CierreCaja>>(`/cajas/${cajaId}/cerrar-dia`, null, {
      params: fecha ? { fecha } : undefined,
    }),

  getCierrePorFecha: (cajaId: number, fecha?: string) =>
    apiClient.get<ApiResponse<CierreCaja>>(`/cajas/${cajaId}/cierre`, {
      params: fecha ? { fecha } : undefined,
    }),
}
