export interface Persona {
  id_persona: number
  nombre: string
  apellido: string
  dni?: string
  email?: string
  telefono?: string
  direccion?: string
  fecha_nacimiento?: string
  estado_civil?: string
  isDisabled?: boolean
}

export interface Usuario {
  id_usuario: number
  username: string
  rol: string
  activo: boolean
  cuenta_activada?: boolean
  id_persona?: number
  nombre?: string
  apellido?: string
  dni?: string
  email_personal?: string
  telefono?: string
  id_institucion?: number
  is_disabled?: boolean
}

export interface Institucion {
  id_institucion: number
  nombre: string
  direccion?: string
  telefono?: string
  whatsapp?: string
  cbu_alias?: string
  transferencia_titular?: string
  transferencia_cuil?: string
  permite_transferencia?: boolean
  email_contacto?: string
  dns: string
  cuit?: string
  responsables?: number[]
  tipo?: string
  rubro?: string
  activo: boolean
  logo_url?: string
  color_tema?: string
  zona_horaria?: string
  token_expiration_minutes?: number
  plantilla_email_reset?: string
  permite_registro_rapido?: boolean
  modulo_agendas?: boolean
  modulo_caja?: boolean
  modulo_reparto?: boolean
  modulo_dashboard?: boolean
  modulo_ofertas?: boolean
  isDisabled?: boolean
  mp_conectado?: boolean
  mp_user_id?: string
  mp_token_expires_at?: string
  cierre_automatico_caja?: boolean
  horario_cierre_caja?: string
  plan_tipo?: PlanTipo
  plan_valor?: number
  facturacion_dia_cierre?: number
  facturacion_dia_vencimiento?: number
  facturacion_permite_mp?: boolean
  facturacion_permite_manual?: boolean
  facturacion_base_calculo?: BaseCalculo
}

export interface Agenda {
  id_agenda: number
  id_institucion: number
  responsables: number[]
  nombre: string
  descripcion?: string
  especialidad?: string
  duracion_turno_minutos: number
  activo: boolean
  isDisabled?: boolean
}

export interface AgendaConfig {
  id_config: number
  id_agenda: number
  acepta_domingos: boolean
  acepta_sabados: boolean
  solo_dias_habiles: boolean
  acepta_feriados: boolean
  dias_anticipacion_min: number
  dias_anticipacion_max: number
  max_turnos_por_dia?: number
  intervalo_entre_turnos: number
  requiere_confirmacion: boolean
  horas_min_cancelacion: number
  recordatorios_habilitados: boolean
  marca_ausentes_habilitado: boolean
  max_turnos_activos_usuario?: number
  requiere_anticipo?: boolean
  precio_turno?: number
  porcentaje_anticipo?: number
  max_reprogramaciones?: number
  notif_intervalo_seg?: number
  notif_browser?: boolean
  notif_sonido?: boolean
  notif_email_owner?: boolean
}

export interface EjecucionLog {
  fecha: string
  estado: 'OK' | 'ERROR'
  procesados: number
  errorMsg?: string
}

export interface SchedulerEstado {
  nombre: string
  activo: boolean
  descripcion: string
  intervalo: string
  intervaloMs: number
  ultimasEjecuciones: EjecucionLog[]
}

export interface AgendaRecordatorioResumen {
  id_agenda: number
  nombre_agenda: string
  id_institucion: number
  nombre_institucion: string
  recordatorios_habilitados: boolean
}

export type DiaSemana =
  | 'LUNES'
  | 'MARTES'
  | 'MIERCOLES'
  | 'JUEVES'
  | 'VIERNES'
  | 'SABADO'
  | 'DOMINGO'

export interface RepartoConfig {
  abierto: boolean
  usar_horario: boolean
  hora_apertura?: string
  hora_cierre?: string
  lunes: boolean
  martes: boolean
  miercoles: boolean
  jueves: boolean
  viernes: boolean
  sabado: boolean
  domingo: boolean
}

export interface MenuItem {
  id_menu_item: number
  id_institucion: number
  nombre: string
  descripcion?: string
  precio: number
  stock: number
  activo: boolean
  imagen1?: string
  imagen2?: string
  imagen3?: string
  fecha_alta?: string
}

export type EstadoPedido = 'PENDIENTE' | 'EN_PREPARACION' | 'LISTO' | 'ENTREGADO' | 'CANCELADO'

export interface PedidoItem {
  id_pedido_item: number
  id_menu_item: number
  nombre_item: string
  cantidad: number
  precio_unitario: number
  subtotal: number
}

// ── Ofertas ──────────────────────────────────────────────────────────────────

export type TipoOferta = 'DESCUENTO_PORCENTUAL' | 'HORARIO_PROMOCIONAL' | 'PRIMERA_VEZ' | 'CODIGO_PROMOCIONAL'

export interface DescuentoPorcentualConfig { porcentaje: number }
export interface HorarioPromocionalConfig { porcentaje: number; dias: number[]; horaInicio: string; horaFin: string }
export interface PrimeraVezConfig { porcentaje: number }
export interface CodigoPromocionalConfig { codigo: string; porcentaje: number; usosMax: number | null; fechaVencimiento: string }

export interface OfertaConfig {
  tipo: TipoOferta
  activo: boolean
  config: string // JSON string
  fecha_modificacion?: string
}

export interface OfertaCalculoResponse {
  descuento_porcentaje: number
  monto_original?: number
  monto_final?: number
  descripcion?: string
  tipo_aplicado?: TipoOferta
  codigo_aplicado?: string
  codigo_invalido?: boolean
}

export interface Pedido {
  id_pedido: number
  id_institucion: number
  id_usuario?: number
  estado: EstadoPedido
  metodo_pago?: 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA'
  direccion_entrega?: string
  latitud?: number
  longitud?: number
  observaciones?: string
  total: number
  nombre_cliente?: string
  telefono_cliente?: string
  items: PedidoItem[]
  fecha_alta: string
  fecha_actualizacion?: string
}

export interface HorarioAgenda {
  id_horario: number
  id_agenda: number
  dia_semana: DiaSemana
  hora_inicio: string
  hora_fin: string
  activo: boolean
}

export type TipoBloqueo =
  | 'FERIADO'
  | 'VACACIONES'
  | 'MANTENIMIENTO'
  | 'PERSONAL'
  | 'OTRO'

export interface BloqueoAgenda {
  id_bloqueo: number
  id_agenda: number
  fecha_inicio: string
  fecha_fin: string
  motivo?: string
  tipo: TipoBloqueo
  activo: boolean
  fecha_alta?: string
}

export type EstadoTurno =
  | 'PENDIENTE_PAGO'
  | 'PENDIENTE'
  | 'CONFIRMADO'
  | 'CANCELADO'
  | 'AUSENTE'
  | 'COMPLETADO'
  | 'REPROGRAMADO'

export type EstadoPago = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'CANCELADO'

export interface PagoTurno {
  id_pago: number
  id_turno: number
  mp_preference_id?: string
  mp_payment_id?: string
  mp_init_point?: string
  monto: number
  estado: EstadoPago
  fecha_alta: string
  fecha_actualizacion?: string
}

export type CanceladoPor = 'PERSONA' | 'PROFESIONAL' | 'SISTEMA'

export interface Slot {
  hora_inicio: string
  hora_fin: string
}

export interface Turno {
  id_turno: number
  id_agenda: number
  id_usuario: number
  nombre_usuario?: string
  nombre_agenda?: string
  fecha_hora_inicio: string
  fecha_hora_fin: string
  estado: EstadoTurno
  motivo?: string
  observaciones?: string
  cancelado_por?: CanceladoPor
  motivo_cancelacion?: string
  fecha_alta?: string
  mp_init_point?: string
  cant_reprogramaciones?: number
  codigo_promo?: string
  descuento_porcentaje?: number
}

export interface CampoModificado {
  campo: string
  valor_anterior: string | null
  valor_nuevo: string | null
}

export interface HistorialCambio {
  id_historial: number
  tipo_entidad: string
  id_entidad: number
  cambios: CampoModificado[]
  id_usuario?: number
  username?: string
  fecha: string
}

export type TipoMovimiento = 'INGRESO' | 'EGRESO'

export type CategoriaCaja =
  | 'PAGO_TURNO'
  | 'ANTICIPO_MP'
  | 'EFECTIVO'
  | 'TRANSFERENCIA'
  | 'TARJETA'
  | 'INSUMOS'
  | 'SUELDO'
  | 'ALQUILER'
  | 'SERVICIOS'
  | 'OTRO'

export interface Caja {
  id_caja: number
  id_institucion: number
  nombre: string
  activo: boolean
  responsables: number[]
  fecha_alta: string
}

export interface MovimientoCaja {
  id_movimiento: number
  id_caja: number
  tipo: TipoMovimiento
  monto: number
  descripcion?: string
  categoria: CategoriaCaja
  fecha: string
  id_turno?: number
  id_usuario_registro?: number
  username_registro?: string
  activo: boolean
  automatico: boolean
  fecha_alta: string
}

export interface BalanceCaja {
  total_ingresos: number
  total_egresos: number
  balance: number
  periodo_desde: string
  periodo_hasta: string
}

export interface CierreCaja {
  id: number
  caja_id: number
  fecha: string
  total_ingresos: number
  total_egresos: number
  balance: number
  cerrado_manualmente: boolean
  usuario_cierre?: string
  fecha_cierre: string
  email_enviado: boolean
}

export type PlanTipo = 'GRATUITO' | 'MENSUAL' | 'PORCENTAJE'

export type BaseCalculo = 'INGRESOS_BRUTOS' | 'BALANCE_NETO'

export type EstadoPeriodo = 'PENDIENTE' | 'PAGADO' | 'VENCIDO' | 'GRATUITO'

export type MetodoPagoPlataforma = 'MP' | 'MANUAL'

export interface PeriodoFacturacion {
  id: number
  id_institucion: number
  nombre_institucion: string
  anio: number
  mes: number
  monto_calculado: number
  base_calculo: BaseCalculo
  porcentaje?: number
  plan_tipo: PlanTipo
  estado: EstadoPeriodo
  metodo_pago?: MetodoPagoPlataforma
  fecha_cierre: string
  fecha_vencimiento?: string
  fecha_pago?: string
  mp_init_point?: string
  email_enviado: boolean
  pdf_generado: boolean
  fecha_alta: string
  permite_mp: boolean
  permite_manual: boolean
}

export interface ConfiguracionPlataforma {
  mp_token_set: boolean
  mp_sandbox: boolean
  mp_email_contacto?: string
}

export type ConceptoPlatforma = 'PLAN_MENSUAL' | 'COMISION' | 'GASTO_PLATAFORMA' | 'OTRO'

export interface MovimientoPlatforma {
  id: number
  tipo: TipoMovimiento
  concepto: ConceptoPlatforma
  monto: number
  descripcion?: string
  fecha: string
  id_institucion?: number
  nombre_institucion?: string
  username_registro?: string
  fecha_alta: string
}

export interface BalancePlatforma {
  total_ingresos: number
  total_egresos: number
  balance: number
  periodo_desde?: string
  periodo_hasta?: string
}

export interface ResumenInstitucion {
  id_institucion: number
  nombre_institucion: string
  plan_tipo: PlanTipo
  plan_valor?: number
  total_cobrado: number
  total_mes: number
  total_anio: number
}

export interface Auditoria {
  id_auditoria: number
  username: string
  metodo_http?: string
  endpoint?: string
  accion?: string
  detalles?: string
  ip_origen?: string
  resultado?: number
  id_institucion?: number
  fecha: string
}
