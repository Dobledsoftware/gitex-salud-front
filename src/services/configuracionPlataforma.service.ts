import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { ConfiguracionPlataforma } from '@/types/entities.types'

export const configuracionPlataformaService = {
  get: () =>
    apiClient.get<ApiResponse<ConfiguracionPlataforma>>('/plataforma/config'),

  update: (data: {
    mp_access_token?: string
    mp_sandbox?: boolean
    mp_email_contacto?: string
  }) =>
    apiClient.put<ApiResponse<ConfiguracionPlataforma>>('/plataforma/config', data),
}
