export interface SerieItem {
  fecha: string   // ISO date "YYYY-MM-DD"
  valor: number
}

export interface InstitucionAnalytics {
  desde: string
  hasta: string
  turnos_total: number
  turnos_cancelados: number
  turnos_ausentes: number
  turnos_completados: number
  turnos_confirmados: number
  turnos_pendientes: number
  tasa_cancelacion: number
  personas_nuevas: number
  turnos_por_dia: SerieItem[]
  ingreso_caja: number
  egreso_caja: number
  balance_caja: number
  ingresos_caja_por_dia: SerieItem[]
  logins_exitosos: number
  logins_fallidos: number
  usuarios_activos: number
  logins_por_dia: SerieItem[]
}

export interface LoginInstitucion {
  id_institucion: number
  nombre: string
  logins: number
}

export interface PlataformaAnalytics {
  desde: string
  hasta: string
  instituciones_activas: number
  nuevas_instituciones: number
  distribucion_plan: Record<string, number>
  ingresos_plataforma: number
  egresos_plataforma: number
  balance_plataforma: number
  periodos_pendientes: number
  periodos_vencidos: number
  monto_pendiente: number
  monto_vencido: number
  ingresos_por_dia: SerieItem[]
  logins_totales: number
  logins_fallidos_totales: number
  tasa_fallo_logins: number
  logins_ultima_hora: number
  logins_promedio_por_minuto: number
  logins_por_dia: SerieItem[]
  logins_por_institucion: LoginInstitucion[]
}

export type PresetPeriodo = 'semana' | 'mes' | 'mes_anterior' | 'ultimos30' | 'anio' | 'custom'

export interface DateRange {
  desde: string
  hasta: string
  preset: PresetPeriodo
}
