/**
 * API Contract Types for Google Apps Script Web App
 */

import { UserRole } from './payroll.types';

export interface AppsScriptRequest<T = any> {
  action: string;
  token?: string;
  requestId: string;
  payload?: T;
}

export interface AppsScriptResponse<T = any> {
  ok: boolean;
  action?: string;
  requestId?: string;
  duplicated?: boolean;
  data?: T;
  error?: string;
  code?: string;
  meta?: {
    serverTime: string;
    role?: string;
    elapsedMs?: number;
  };
}

export interface LoginPayload {
  username: string;
  pin: string;
}

export interface LoginResponseData {
  token: string;
  expiresAt: string;
  user: {
    userId: string;
    username: string;
    nombre: string;
    role: UserRole;
    permissions: string[];
    canViewAmounts: boolean;
  };
}

export interface PlanillaSetEstadoPayload {
  periodo: string;
  nuevo_estado: string;
  comentario?: string;
}

export interface BoletaDataResponse {
  periodo: string;
  fecha_pago: string;
  legal_signer: string;
  empresa: string;
  boletas: Array<{
    id_empleado: string;
    nombre_completo: string;
    cargo: string;
    centro_costo: string;
    dui_enmascarado: string;
    salario_mensual: number;
    dias_pagados: number;
    salario_devengado: number;
    horas_extra_monto: number;
    comisiones_bonos: number;
    bruto: number;
    isss_emp: number;
    afp_emp: number;
    isr: number;
    adelantos: number;
    otros_descuentos: number;
    concepto_descuento: string;
    total_descuentos: number;
    liquido: number;
    liquido_en_letras: string;
    codigo_verificacion: string;
    boleta_entregada: boolean;
    boleta_entregada_en?: string;
    boleta_entregada_por?: string;
  }>;
}
