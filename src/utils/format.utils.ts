import type { EstadoTurno } from '@/types/entities.types'

export function formatRol(rol: string): string {
  return rol.replace(/_/g, ' ')
}

export function estadoTurnoLabel(estado: EstadoTurno): string {
  const labels: Record<EstadoTurno, string> = {
    PENDIENTE: 'Pendiente',
    PENDIENTE_PAGO: 'Pago pendiente',
    CONFIRMADO: 'Confirmado',
    CANCELADO: 'Cancelado',
    AUSENTE: 'Ausente',
    COMPLETADO: 'Completado',
    REPROGRAMADO: 'Reprogramado',
  }
  return labels[estado]
}

export function estadoTurnoBadgeVariant(
  estado: EstadoTurno,
): 'success' | 'warning' | 'danger' | 'info' | 'default' {
  const map: Record<EstadoTurno, 'success' | 'warning' | 'danger' | 'info' | 'default'> = {
    PENDIENTE: 'warning',
    PENDIENTE_PAGO: 'warning',
    CONFIRMADO: 'success',
    CANCELADO: 'danger',
    AUSENTE: 'danger',
    COMPLETADO: 'info',
    REPROGRAMADO: 'default',
  }
  return map[estado]
}
