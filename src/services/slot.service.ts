import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type { Slot } from '@/types/entities.types'

export const slotService = {
  getSlots: (agendaId: number, fecha: string) =>
    apiClient.get<ApiResponse<Slot[]>>(`/agendas/${agendaId}/slots?fecha=${fecha}`),
}
