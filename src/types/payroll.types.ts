/**
 * Types & Contracts for PLANILLA_2026 - Grupo Decorm (El Salvador)
 */

export type UserRole = 'owner' | 'finanzas' | 'asistente' | 'admin_tech' | 'ventas';

export type PeriodoEstado = 'Borrador' | 'Calculada' | 'Revisada' | 'Aprobada' | 'Pagada' | 'Cerrada';

export type CentroCosto = 'Administración' | 'Taller Central' | 'Santa Ana' | 'Sonsonate';

export type TipoSalario = 'Mensual' | 'Quincenal' | 'Jornal';

export type EstadoEmpleado = 'Activo' | 'Inactivo' | 'Retirado';

export interface UserSession {
  userId: string;
  username: string;
  nombre: string;
  role: UserRole;
  expiresAt: string;
  permissions: string[];
  canViewAmounts: boolean;
}

export interface Empleado {
  id_empleado: string;
  nombre_completo: string;
  dui: string;
  nit: string;
  num_isss: string;
  num_nup: string;
  fecha_ingreso: string;
  cargo: string;
  centro_costo: CentroCosto;
  tipo_salario: TipoSalario;
  salario_mensual: number | null;
  afp: 'Crecer' | 'Confia' | 'Ninguna' | string;
  aplica_isss: 'Sí' | 'No';
  aplica_afp?: 'Sí' | 'No';
  aplica_renta?: 'Sí' | 'No' | '10%';
  estado: EstadoEmpleado;
  banco: string;
  num_cuenta: string;
  updated_at?: string;
}

export interface NovedadPeriodo {
  llave_periodo_emp: string; // `${periodo}|${id_empleado}`
  periodo: string;
  id_empleado: string;
  dias_laborados: number;
  dias_incapacidad: number;
  dias_permiso: number;
  dias_ausencia: number;
  horas_extra_diurnas: number;
  horas_extra_nocturnas: number;
  comisiones_bonos: number;
  adelantos: number;
  otros_descuentos: number;
  concepto_descuento?: string;
  observaciones?: string;
  capturado_por?: string;
  updated_at?: string;
}

export interface PeriodoNomina {
  periodo: string; // e.g. "2026-11-Q1"
  estado: PeriodoEstado;
  fecha_pago: string;
  creado_por: string;
  creado_en: string;
  aprobado_por?: string;
  aprobado_en?: string;
  cerrado_por?: string;
  cerrado_en?: string;
  snapshot_config_json?: string;
  comentario?: string;
}

export interface CalculoEmpleado {
  llave_periodo_emp: string;
  periodo: string;
  id_empleado: string;
  nombre_completo: string;
  centro_costo: CentroCosto;
  salario_mensual: number;
  dias_pagados: number;
  salario_devengado: number;
  horas_extra_monto: number;
  comisiones_bonos: number;
  bruto: number;
  isss_emp: number;
  afp_emp: number;
  base_renta: number;
  isr: number;
  adelantos: number;
  otros_descuentos: number;
  concepto_descuento: string;
  total_descuentos: number;
  liquido: number;
  codigo_verificacion: string;
  boleta_entregada: boolean | string;
  boleta_entregada_en?: string;
  boleta_entregada_por?: string;
  calculado_en?: string;
}

export interface PatronalEmpleado {
  llave_periodo_emp: string;
  periodo: string;
  id_empleado: string;
  nombre_completo: string;
  centro_costo: CentroCosto;
  bruto: number;
  isss_pat: number;
  afp_pat: number;
  incaf_pat: number;
  total_cargas_pat: number;
  antiguedad_anios: number;
  dias_aguinaldo: number;
  prov_aguinaldo: number;
  prov_vacaciones: number;
  prov_indemnizacion: number;
  costo_total_empresa: number;
}

export interface ConfigSV2026 {
  tasa_isss_emp: number; // 0.03
  tasa_isss_pat: number; // 0.075
  tope_mensual_isss: number; // 1000.00
  tasa_afp_emp: number; // 0.0725
  tasa_afp_pat: number; // 0.0875
  tasa_incaf_pat: number; // 0.01
  min_empleados_incaf: number; // 10
  salario_minimo_mensual: number; // 408.80
  dias_base_mes: number; // 30
  dias_base_quincena: number; // 15
  horas_base_dia: number; // 8
  recargo_extra_diurna: number; // 1.00 (+100% = 2x)
  recargo_extra_nocturna: number; // 1.50 (+150% = 2.5x)
  recargo_vacaciones: number; // 0.30 (30%)
  incluir_prov_indemnizacion: boolean;
  tabla_isr_quincenal: Array<{
    tramo: string;
    desde: number;
    hasta: number;
    pct: number;
    sobre_exceso: number;
    cuota_fija: number;
  }>;
  tabla_aguinaldo: Array<{
    desde_anios: number;
    dias: number;
  }>;
}

export interface AuditLogEntry {
  log_id: string;
  timestamp: string;
  user_id: string;
  action: string;
  before_json?: string;
  after_json?: string;
}

export interface ControlesCuadre {
  periodo: string;
  total_empleados_calculados: number;
  total_bruto: number;
  total_descuentos: number;
  total_liquido: number;
  cuadre_liquido_cero: number; // bruto - total_descuentos - liquido
  total_isss_emp: number;
  total_afp_emp: number;
  total_isr: number;
  total_isss_pat: number;
  total_afp_pat: number;
  total_incaf_pat: number;
  total_cargas_patronales: number;
  total_provisiones: number;
  costo_total_nomina: number;
  bloqueos: {
    diferencia_cuadre: boolean;
    salario_menor_minimo: boolean;
    otros_descuentos_sin_concepto: boolean;
    empleados_sin_novedades: boolean;
  };
  aprobacion_permitida: boolean;
}
