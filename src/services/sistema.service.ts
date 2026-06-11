import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { AgendaRecordatorioResumen, SchedulerEstado } from '@/types/entities.types'

export const sistemaService = {
  getResumenRecordatorios: () =>
    apiClient.get<ApiResponse<AgendaRecordatorioResumen[]>>('/sistema/recordatorios'),

  patchRecordatorios: (agendaId: number, habilitado: boolean) =>
    apiClient.patch<ApiResponse<null>>(`/sistema/recordatorios/${agendaId}?habilitado=${habilitado}`),

  getSchedulers: () =>
    apiClient.get<ApiResponse<SchedulerEstado[]>>('/sistema/schedulers'),

  patchScheduler: (nombre: string, activo: boolean) =>
    apiClient.patch<ApiResponse<null>>(`/sistema/schedulers/${nombre}?activo=${activo}`),

  patchSchedulerIntervalo: (nombre: string, ms: number) =>
    apiClient.patch<ApiResponse<null>>(`/sistema/schedulers/${nombre}/intervalo?ms=${ms}`),
}
