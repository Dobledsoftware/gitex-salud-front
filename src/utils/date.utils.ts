import { format, isToday, isTomorrow, isPast } from 'date-fns'
import { es } from 'date-fns/locale'

export function formatDateTime(iso: string): string {
  return format(new Date(iso), "d MMM yyyy 'a las' HH:mm", { locale: es })
}

export function formatDate(iso: string): string {
  return format(new Date(iso), 'dd/MM/yyyy', { locale: es })
}

export function formatTime(iso: string): string {
  return format(new Date(iso), 'HH:mm')
}

export function isTurnoHoy(iso: string): boolean {
  return isToday(new Date(iso))
}

export function isTurnoManana(iso: string): boolean {
  return isTomorrow(new Date(iso))
}

export function isTurnoPasado(iso: string): boolean {
  return isPast(new Date(iso))
}

export function toIsoLocal(date: Date): string {
  const p = (n: number) => n.toString().padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}:00`
}
