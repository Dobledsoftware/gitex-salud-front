import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { OfertaCalculoResponse, OfertaConfig, TipoOferta } from '@/types/entities.types'
import axios from 'axios'

const publicBase = import.meta.env.VITE_API_URL?.replace(/\/api$/, '') ?? ''

export const ofertaService = {
  // OI — gestión por agenda
  getConfiguraciones: (idAgenda: number) =>
    apiClient.get<ApiResponse<OfertaConfig[]>>(`/agendas/${idAgenda}/ofertas`),

  upsertOferta: (idAgenda: number, tipo: TipoOferta, activo: boolean, config: string) =>
    apiClient.put<ApiResponse<OfertaConfig>>(`/agendas/${idAgenda}/ofertas/${tipo}`, {
      activo,
      config,
    }),

  // Público — para clientes sin JWT
  getOfertasPublicas: (dns: string, agendaId: number) =>
    axios.get<ApiResponse<OfertaConfig[]>>(`${publicBase}/api/public/${dns}/agendas/${agendaId}/ofertas`),

  calcularDescuento: (
    dns: string,
    agendaId: number,
    payload: { id_agenda: number; id_usuario?: number; fecha_hora: string; codigo_promo?: string }
  ) =>
    axios.post<ApiResponse<OfertaCalculoResponse>>(`${publicBase}/api/public/${dns}/agendas/${agendaId}/ofertas/calcular`, payload),
}
