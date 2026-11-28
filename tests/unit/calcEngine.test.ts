import { describe, it, expect } from 'vitest';
import { PayrollCalcEngine, DEFAULT_CONFIG_2026_SV } from '../../src/domain/calcEngine';
import { numeroALetrasUSD } from '../../src/domain/numberToWords';

describe('PayrollCalcEngine - El Salvador 2026 (Unit Tests)', () => {
  const cfg = DEFAULT_CONFIG_2026_SV;

  it('Caso 1: Boleta de ejemplo $205.00 bruto + $6.31 otros descuentos -> líquido exacto $177.68 (Caso Real Decorm)', () => {
    const res = PayrollCalcEngine.calcularEmpleado(
      { salario_mensual: 410.0, aplica_isss: 'Sí', fecha_ingreso: '2024-01-01' },
      { dias_laborados: 15, otros_descuentos: 6.31, concepto_descuento: 'Descuento varios' },
      cfg,
      20,
      '2026-11-15'
    );

    const c1 = res.calculo;
    expect(c1.bruto).toBe(205.0);
    expect(c1.isss_emp).toBe(6.15);
    expect(c1.afp_emp).toBe(14.86);
    expect(c1.isr).toBe(0.0);
    expect(c1.total_descuentos).toBe(27.32);
    expect(c1.liquido).toBe(177.68); // Corrige desfase de centavo ($205.00 - $27.32 = $177.68)
    expect(res.patronal.total_cargas_pat).toBe(35.37); // ISSS 15.38 + AFP 17.94 + INCAF 2.05
  });

  it('Caso 2: Salario $950.00/mes ($475 quincena) -> Tramo II ISR Decreto No. 10 (cuota fija $8.83)', () => {
    const res = PayrollCalcEngine.calcularEmpleado(
      { salario_mensual: 950.0, aplica_isss: 'Sí', fecha_ingreso: '2016-03-15' },
      { dias_laborados: 15 },
      cfg,
      20,
      '2026-11-15'
    );

    const c2 = res.calculo;
    expect(c2.isss_emp).toBe(14.25);
    expect(c2.afp_emp).toBe(34.44);
    expect(c2.base_renta).toBe(426.31);
    expect(c2.isr).toBe(23.96); // ($426.31 - $275.00)*10% + $8.83 = $15.13 + $8.83 = $23.96
    expect(c2.liquido).toBe(402.35);
    expect(res.patronal.dias_aguinaldo).toBe(21); // Antigüedad > 10 años
  });

  it('Caso 3: Tope ISSS quincenal ($1,200/mes -> $600 quincena -> base ISSS topeada a $500.00)', () => {
    const res = PayrollCalcEngine.calcularEmpleado(
      { salario_mensual: 1200.0, aplica_isss: 'Sí', fecha_ingreso: '2022-01-01' },
      { dias_laborados: 15 },
      cfg,
      20,
      '2026-11-15'
    );

    const c3 = res.calculo;
    expect(c3.isss_emp).toBe(15.0); // $500 * 3% = $15.00
    expect(res.patronal.isss_pat).toBe(37.5); // $500 * 7.5% = $37.50
    expect(c3.afp_emp).toBe(43.5); // $600 * 7.25% (AFP no tiene tope)
  });

  it('Caso 4: Horas extras diurnas (2.0x) y nocturnas (2.5x)', () => {
    // Salario $480.00/mes -> valor hora base = 480 / 30 / 8 = $2.00/hora
    // 2 hrs diurnas = 2 * 2.00 * 2.0 = $8.00
    // 2 hrs nocturnas = 2 * 2.00 * 2.5 = $10.00
    // Total extras = $18.00
    const res = PayrollCalcEngine.calcularEmpleado(
      { salario_mensual: 480.0, aplica_isss: 'Sí', fecha_ingreso: '2024-01-01' },
      { dias_laborados: 15, horas_extra_diurnas: 2, horas_extra_nocturnas: 2 },
      cfg,
      20,
      '2026-11-15'
    );

    expect(res.calculo.horas_extra_monto).toBe(18.0);
    expect(res.calculo.bruto).toBe(258.0); // 240 + 18
  });

  it('Caso 5: Conversión de Monto USD a Letras para Boletas Oficiales', () => {
    expect(numeroALetrasUSD(177.68)).toBe('CIENTO SETENTA Y SIETE CON 68/100 DÓLARES');
    expect(numeroALetrasUSD(402.35)).toBe('CUATROCIENTOS DOS CON 35/100 DÓLARES');
    expect(numeroALetrasUSD(1000.0)).toBe('MIL CON 00/100 DÓLARES');
    expect(numeroALetrasUSD(2500.5)).toBe('DOS MIL QUINIENTOS CON 50/100 DÓLARES');
  });

  it('Caso 6: Generación de Código de Verificación Determinístico', () => {
    const code = PayrollCalcEngine.generarCodigoVerificacion('2026-11-Q1', 'EMP-001', 177.68);
    expect(code).toMatch(/^PLN-2026-11-Q1-EMP001-[0-9A-F]{4}$/);
  });

  it('Caso 7: Empleado con ISSS=No y AFP=No (Sin beneficios previsionales de ley)', () => {
    const { calculo, patronal } = PayrollCalcEngine.calcularEmpleado(
      { salario_mensual: 600, aplica_isss: 'No', aplica_afp: 'No', afp: 'Ninguna' },
      { dias_laborados: 15 }
    );
    expect(calculo.bruto).toBe(300.0);
    expect(calculo.isss_emp).toBe(0.0);
    expect(calculo.afp_emp).toBe(0.0);
    expect(patronal.isss_pat).toBe(0.0);
    expect(patronal.afp_pat).toBe(0.0);
  });

  it('Caso 8: Empleado con Retención 10% Fija (Servicios Profesionales sin beneficios)', () => {
    const { calculo } = PayrollCalcEngine.calcularEmpleado(
      { salario_mensual: 1000, aplica_isss: 'No', aplica_afp: 'No', aplica_renta: '10%' },
      { dias_laborados: 15 }
    );
    // Quincena: 1000/2 = 500 bruto
    expect(calculo.bruto).toBe(500.0);
    expect(calculo.isss_emp).toBe(0.0);
    expect(calculo.afp_emp).toBe(0.0);
    expect(calculo.isr).toBe(50.0); // 10% de 500 = 50
    expect(calculo.liquido).toBe(450.0); // 500 - 50 = 450
  });

  it('Caso 9: Empleado con Renta=No (Exento de Renta)', () => {
    const { calculo } = PayrollCalcEngine.calcularEmpleado(
      { salario_mensual: 1200, aplica_renta: 'No' },
      { dias_laborados: 15 }
    );
    expect(calculo.bruto).toBe(600.0);
    expect(calculo.isr).toBe(0.0);
  });
});
