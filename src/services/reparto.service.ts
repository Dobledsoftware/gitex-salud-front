import apiClient from '@/config/axios.config'
import type { ApiResponse, PageResponse } from '@/types/api.types'
import type { MenuItem, Pedido, RepartoConfig } from '@/types/entities.types'

export const repartoService = {
  // ── Config reparto (abierto/cerrado) ─────────────────────────────────────
  getEstado: (dns: string) =>
    apiClient.get<{ abierto: boolean }>(`/reparto/${dns}/config/estado`),

  getConfig: (dns: string) =>
    apiClient.get<RepartoConfig>(`/reparto/${dns}/config`),

  actualizarConfig: (dns: string, data: RepartoConfig) =>
    apiClient.put<RepartoConfig>(`/reparto/${dns}/config`, data),

  toggleAbierto: (dns: string) =>
    apiClient.patch<{ abierto: boolean }>(`/reparto/${dns}/config/toggle`),

  // ── Uploads ───────────────────────────────────────────────────────────────
  uploadImagen: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<{ url: string }>('/uploads/imagen', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  // ── Menú ──────────────────────────────────────────────────────────────────
  getMenuPublico: (dns: string) =>
    apiClient.get<ApiResponse<MenuItem[]>>(`/reparto/${dns}/menu/publico`),

  getMenuAdmin: (dns: string) =>
    apiClient.get<ApiResponse<MenuItem[]>>(`/reparto/${dns}/menu`),

  crearItem: (dns: string, data: Partial<MenuItem>) =>
    apiClient.post<ApiResponse<MenuItem>>(`/reparto/${dns}/menu`, data),

  actualizarItem: (dns: string, id: number, data: Partial<MenuItem>) =>
    apiClient.put<ApiResponse<MenuItem>>(`/reparto/${dns}/menu/${id}`, data),

  eliminarItem: (dns: string, id: number) =>
    apiClient.delete<ApiResponse<null>>(`/reparto/${dns}/menu/${id}`),

  toggleActivo: (dns: string, id: number) =>
    apiClient.patch<ApiResponse<MenuItem>>(`/reparto/${dns}/menu/${id}/toggle`),

  // ── Pedidos ───────────────────────────────────────────────────────────────
  crearPedido: (
    dns: string,
    data: {
      direccion_entrega?: string
      latitud?: number
      longitud?: number
      observaciones?: string
      nombre_cliente?: string
      telefono_cliente?: string
      metodo_pago?: string
      items: { id_menu_item: number; cantidad: number }[]
    }
  ) => apiClient.post<ApiResponse<Pedido>>(`/reparto/${dns}/pedidos`, data),

  getPedidos: (dns: string, params?: { estado?: string; page?: number; size?: number }) =>
    apiClient.get<ApiResponse<PageResponse<Pedido>>>(`/reparto/${dns}/pedidos`, { params }),

  getMisPedidos: (dns: string) =>
    apiClient.get<ApiResponse<Pedido[]>>(`/reparto/${dns}/pedidos/mis-pedidos`),

  actualizarEstado: (dns: string, id: number, estado: string, metodoPago?: string) =>
    apiClient.patch<ApiResponse<Pedido>>(`/reparto/${dns}/pedidos/${id}/estado`, { estado, metodo_pago: metodoPago }),
}
