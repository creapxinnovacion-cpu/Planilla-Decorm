import { describe, it, expect } from 'vitest';
import {
  getCurrentQuincena,
  getPeriodoAnterior,
  formatPeriodoLabel,
  generatePeriodosHastaMesActual,
  filterPeriodosHastaMesActual,
} from '../../src/domain/periods';
import { PeriodoNomina } from '../../src/types/payroll.types';

describe('Periodos y Regla Quincenal Decorm', () => {
  it('Calcula la quincena actual exacta: 29 de Noviembre 2026 es 2026-11-Q2', () => {
    // 29 de Noviembre 2026 (mes 10 en Date de JS)
    const refDate = new Date(2026, 10, 29, 12, 0, 0);
    expect(getCurrentQuincena(refDate)).toBe('2026-11-Q2');
    expect(formatPeriodoLabel('2026-11-Q2')).toBe('2ª quincena nov 2026');
  });

  it('Calcula el período anterior correctamente para cualquier quincena', () => {
    expect(getPeriodoAnterior('2026-11-Q2')).toBe('2026-11-Q1');
    expect(getPeriodoAnterior('2026-11-Q1')).toBe('2026-10-Q2');
    expect(getPeriodoAnterior('2026-10-Q2')).toBe('2026-10-Q1');
    expect(getPeriodoAnterior('2026-01-Q1')).toBe('2025-12-Q2');
  });

  it('Genera las quincenas del año y garantiza que NO pase del mes actual (Noviembre 2026)', () => {
    const nov29 = new Date(2026, 10, 29); // 29 Nov 2026
    const periodos = generatePeriodosHastaMesActual(nov29);

    // Debe iniciar exactamente con 2ª quincena de noviembre
    expect(periodos[0].periodo).toBe('2026-11-Q2');
    expect(periodos[0].estado).toBe('Borrador');

    // Debe contener las quincenas previas del año
    const periodosIds = periodos.map((p) => p.periodo);
    expect(periodosIds).toContain('2026-11-Q1');
    expect(periodosIds).toContain('2026-10-Q2');
    expect(periodosIds).toContain('2026-10-Q1');

    // NO debe incluir diciembre ni ningún mes futuro
    expect(periodosIds.some((p) => p.startsWith('2026-12'))).toBe(false);
    expect(periodosIds.some((p) => p.startsWith('2027'))).toBe(false);
  });

  it('En diciembre incorpora cada quincena dinámicamente sin pasar de la actual', () => {
    // Caso 1: 5 de Diciembre 2026 -> solo 1ª quincena dic
    const dic5 = new Date(2026, 11, 5);
    const periodosDic1 = generatePeriodosHastaMesActual(dic5);
    expect(periodosDic1[0].periodo).toBe('2026-12-Q1');
    expect(periodosDic1.some((p) => p.periodo === '2026-12-Q2')).toBe(false);

    // Caso 2: 20 de Diciembre 2026 -> 2ª quincena dic activa
    const dic20 = new Date(2026, 11, 20);
    const periodosDic2 = generatePeriodosHastaMesActual(dic20);
    expect(periodosDic2[0].periodo).toBe('2026-12-Q2');
    expect(periodosDic2.map((p) => p.periodo)).toContain('2026-12-Q1');
    expect(periodosDic2.some((p) => p.periodo.startsWith('2027'))).toBe(false);
  });

  it('filterPeriodosHastaMesActual purga quincenas futuras provenientes del servidor', () => {
    const nov29 = new Date(2026, 10, 29);
    const listaServidor: PeriodoNomina[] = [
      { periodo: '2027-01-Q1', estado: 'Borrador', fecha_pago: '2027-01-15', creado_por: 'test', creado_en: '' },
      { periodo: '2026-12-Q2', estado: 'Borrador', fecha_pago: '2026-12-31', creado_por: 'test', creado_en: '' },
      { periodo: '2026-12-Q1', estado: 'Borrador', fecha_pago: '2026-12-15', creado_por: 'test', creado_en: '' },
      { periodo: '2026-11-Q2', estado: 'Borrador', fecha_pago: '2026-11-30', creado_por: 'test', creado_en: '' },
      { periodo: '2026-11-Q1', estado: 'Cerrada', fecha_pago: '2026-11-15', creado_por: 'test', creado_en: '' },
    ];

    const filtrados = filterPeriodosHastaMesActual(listaServidor, nov29);
    const ids = filtrados.map((p) => p.periodo);

    expect(ids).toEqual(['2026-11-Q2', '2026-11-Q1']);
    expect(ids).not.toContain('2026-12-Q1');
    expect(ids).not.toContain('2026-12-Q2');
    expect(ids).not.toContain('2027-01-Q1');
  });
});
