import { ConfigSV2026, Empleado, NovedadPeriodo, CalculoEmpleado, PatronalEmpleado } from '../types/payroll.types';

export const DEFAULT_CONFIG_2026_SV: ConfigSV2026 = {
  tasa_isss_emp: 0.03,
  tasa_isss_pat: 0.075,
  tope_mensual_isss: 1000.0,
  tasa_afp_emp: 0.0725,
  tasa_afp_pat: 0.0875,
  tasa_incaf_pat: 0.01,
  min_empleados_incaf: 10,
  salario_minimo_mensual: 408.8,
  dias_base_mes: 30,
  dias_base_quincena: 15,
  horas_base_dia: 8,
  recargo_extra_diurna: 1.0, // +100% = 2x
  recargo_extra_nocturna: 1.5, // +150% = 2.5x
  recargo_vacaciones: 0.3, // 30%
  incluir_prov_indemnizacion: true,
  tabla_isr_quincenal: [
    { tramo: 'I TRAMO', desde: 0.0, hasta: 275.0, pct: 0.0, sobre_exceso: 0.0, cuota_fija: 0.0 },
    { tramo: 'II TRAMO', desde: 275.01, hasta: 447.62, pct: 0.1, sobre_exceso: 275.0, cuota_fija: 8.83 },
    { tramo: 'III TRAMO', desde: 447.63, hasta: 1019.05, pct: 0.2, sobre_exceso: 447.62, cuota_fija: 30.0 },
    { tramo: 'IV TRAMO', desde: 1019.06, hasta: 999999.0, pct: 0.3, sobre_exceso: 1019.05, cuota_fija: 144.28 },
  ],
  tabla_aguinaldo: [
    { desde_anios: 0, dias: 15 },
    { desde_anios: 1, dias: 15 },
    { desde_anios: 3, dias: 19 },
    { desde_anios: 10, dias: 21 },
  ],
};

/**
 * Redondeo financiero bancario estricto a 2 decimales para evitar desajustes de centavo.
 */
export function round2(num: number): number {
  return Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;
}

/**
 * Motor de Cálculo Quincenal El Salvador 2026.
 * Reproduce exactamente la lógica de Apps Script en el cliente y en pruebas.
 */
export class PayrollCalcEngine {
  public static calcularISR(
    baseRenta: number,
    tabla = DEFAULT_CONFIG_2026_SV.tabla_isr_quincenal
  ): { tramo: string; impuesto: number } {
    if (baseRenta <= 0) return { tramo: 'I TRAMO', impuesto: 0 };

    for (let i = 0; i < tabla.length; i++) {
      const t = tabla[i];
      if (baseRenta >= t.desde && baseRenta <= t.hasta) {
        if (t.pct === 0) return { tramo: t.tramo, impuesto: 0 };
        const imp = round2(t.cuota_fija + (baseRenta - t.sobre_exceso) * t.pct);
        return { tramo: t.tramo, impuesto: imp };
      }
    }

    const last = tabla[tabla.length - 1];
    return {
      tramo: last.tramo,
      impuesto: round2(last.cuota_fija + (baseRenta - last.sobre_exceso) * last.pct),
    };
  }

  public static obtenerDiasAguinaldo(anios: number, tabla = DEFAULT_CONFIG_2026_SV.tabla_aguinaldo): number {
    let dias = 15;
    for (let i = 0; i < tabla.length; i++) {
      if (anios >= tabla[i].desde_anios) {
        dias = tabla[i].dias;
      }
    }
    return dias;
  }

  public static generarCodigoVerificacion(periodo: string, idEmpleado: string, liquido: number): string {
    const raw = `${periodo}|${idEmpleado}|${liquido.toFixed(2)}`;
    // Deterministic simple hash for client side representation
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
    }
    const hex = Math.abs(hash).toString(16).toUpperCase().padStart(4, '0').slice(0, 4);
    return `PLN-${periodo}-${idEmpleado.replace('-', '')}-${hex}`;
  }

  public static calcularEmpleado(
    emp: Partial<Empleado>,
    nov: Partial<NovedadPeriodo>,
    cfg = DEFAULT_CONFIG_2026_SV,
    totalActivos = 20,
    fechaCalculo = '2026-11-15',
    prorratearDias = true
  ): { calculo: CalculoEmpleado; patronal: PatronalEmpleado } {
    const salarioMensual = round2(Number(emp.salario_mensual || 0));
    const diasLaborados = Number(
      nov.dias_laborados !== undefined ? nov.dias_laborados : cfg.dias_base_quincena
    );
    const hrsExtraDiurnas = Number(nov.horas_extra_diurnas || 0);
    const hrsExtraNocturnas = Number(nov.horas_extra_nocturnas || 0);
    const comisiones = round2(Number(nov.comisiones_bonos || 0));
    const adelantos = round2(Number(nov.adelantos || 0));
    const otrosDescuentos = round2(Number(nov.otros_descuentos || 0));

    // 1. Salario devengado
    let salarioDevengado: number;
    if (!prorratearDias || diasLaborados >= cfg.dias_base_quincena) {
      salarioDevengado = round2(salarioMensual / 2);
    } else {
      salarioDevengado = round2((salarioMensual / cfg.dias_base_mes) * diasLaborados);
    }

    // 2. Horas extras (diurnas 100% recargo = 2x, nocturnas 150% recargo = 2.5x)
    const valorHora = salarioMensual / cfg.dias_base_mes / cfg.horas_base_dia;
    const montoExtrasDiurnas = round2(valorHora * hrsExtraDiurnas * (1 + cfg.recargo_extra_diurna));
    const montoExtrasNocturnas = round2(valorHora * hrsExtraNocturnas * (1 + cfg.recargo_extra_nocturna));
    const horasExtraTotal = round2(montoExtrasDiurnas + montoExtrasNocturnas);

    // 3. Bruto
    const bruto = round2(salarioDevengado + horasExtraTotal + comisiones);

    // 4. Retenciones Ley (ISSS, AFP y Renta parametrizables por colaborador)
    const aplicaIsss = String(emp.aplica_isss || 'Sí').toLowerCase().startsWith('s');
    const topeIsssQuincenal = round2(cfg.tope_mensual_isss / 2); // 500.00
    const baseIsss = Math.min(bruto, topeIsssQuincenal);
    const isssEmp = aplicaIsss ? round2(baseIsss * cfg.tasa_isss_emp) : 0;

    const afpNombre = String(emp.afp || 'Confia').trim();
    const aplicaAfp = emp.aplica_afp !== undefined
      ? String(emp.aplica_afp).toLowerCase().startsWith('s')
      : (afpNombre.toLowerCase() !== 'ninguna' && afpNombre !== 'No');
    const afpEmp = aplicaAfp ? round2(bruto * cfg.tasa_afp_emp) : 0;

    const rawRenta = String(emp.aplica_renta !== undefined ? emp.aplica_renta : 'Sí').trim();
    let isr = 0;
    let baseRenta = 0;

    if (rawRenta.toLowerCase() === 'no' || rawRenta.toLowerCase() === 'exento') {
      isr = 0;
      baseRenta = 0;
    } else if (rawRenta === '10%' || rawRenta.includes('10') || rawRenta.toLowerCase().includes('servicios')) {
      // Retención directa del 10% (servicios profesionales o sin beneficios de ley)
      isr = round2(bruto * 0.10);
      baseRenta = bruto;
    } else {
      // 5. ISR Quincenal de Ley
      baseRenta = round2(Math.max(0, bruto - isssEmp - afpEmp));
      const isrCalc = PayrollCalcEngine.calcularISR(baseRenta, cfg.tabla_isr_quincenal);
      isr = isrCalc.impuesto;
    }

    // 6. Líquido
    const totalDescuentos = round2(isssEmp + afpEmp + isr + adelantos + otrosDescuentos);
    const liquido = round2(bruto - totalDescuentos);

    // 7. Cargas Patronales y Provisiones
    const isssPat = aplicaIsss ? round2(baseIsss * cfg.tasa_isss_pat) : 0;
    const afpPat = aplicaAfp ? round2(bruto * cfg.tasa_afp_pat) : 0;
    const incafPat = (aplicaIsss || totalActivos >= cfg.min_empleados_incaf) ? round2(bruto * cfg.tasa_incaf_pat) : 0;
    const totalCargasPat = round2(isssPat + afpPat + incafPat);

    const refDate = new Date(fechaCalculo);
    const fechaIngreso = emp.fecha_ingreso ? new Date(emp.fecha_ingreso) : refDate;
    const antiguedadAnios = Math.max(0, round2((refDate.getTime() - fechaIngreso.getTime()) / (365.25 * 86400000)));
    const diasAguinaldo = PayrollCalcEngine.obtenerDiasAguinaldo(antiguedadAnios, cfg.tabla_aguinaldo);

    const provAguinaldo = round2(((salarioMensual / cfg.dias_base_mes) * diasAguinaldo) / 24);
    const provVacaciones = round2(((salarioMensual / cfg.dias_base_mes) * 15 * (1 + cfg.recargo_vacaciones)) / 24);
    const provIndemnizacion = cfg.incluir_prov_indemnizacion ? round2(salarioMensual / 24) : 0;
    const costoTotalEmpresa = round2(bruto + totalCargasPat + provAguinaldo + provVacaciones + provIndemnizacion);

    const periodo = nov.periodo || '2026-11-Q1';
    const idEmpleado = emp.id_empleado || 'EMP-001';
    const llave = `${periodo}|${idEmpleado}`;
    const codigoVerif = PayrollCalcEngine.generarCodigoVerificacion(periodo, idEmpleado, liquido);

    return {
      calculo: {
        llave_periodo_emp: llave,
        periodo,
        id_empleado: idEmpleado,
        nombre_completo: emp.nombre_completo || '',
        centro_costo: emp.centro_costo || 'Taller Central',
        salario_mensual: salarioMensual,
        dias_pagados: diasLaborados,
        salario_devengado: salarioDevengado,
        horas_extra_monto: horasExtraTotal,
        comisiones_bonos: comisiones,
        bruto,
        isss_emp: isssEmp,
        afp_emp: afpEmp,
        base_renta: baseRenta,
        isr,
        adelantos,
        otros_descuentos: otrosDescuentos,
        concepto_descuento: nov.concepto_descuento || '',
        total_descuentos: totalDescuentos,
        liquido,
        codigo_verificacion: codigoVerif,
        boleta_entregada: false,
      },
      patronal: {
        llave_periodo_emp: llave,
        periodo,
        id_empleado: idEmpleado,
        nombre_completo: emp.nombre_completo || '',
        centro_costo: emp.centro_costo || 'Taller Central',
        bruto,
        isss_pat: isssPat,
        afp_pat: afpPat,
        incaf_pat: incafPat,
        total_cargas_pat: totalCargasPat,
        antiguedad_anios: antiguedadAnios,
        dias_aguinaldo: diasAguinaldo,
        prov_aguinaldo: provAguinaldo,
        prov_vacaciones: provVacaciones,
        prov_indemnizacion: provIndemnizacion,
        costo_total_empresa: costoTotalEmpresa,
      },
    };
  }
}
