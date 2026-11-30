import { PeriodoNomina } from '../types/payroll.types';

/**
 * Retorna la quincena actual basada en la fecha dada (o fecha del sistema).
 * Si el día es del 1 al 15: Q1.
 * Si el día es del 16 al fin de mes: Q2.
 * Ej: 29 de noviembre de 2026 -> "2026-11-Q2"
 */
export function getCurrentQuincena(refDate: Date = new Date()): string {
  const year = refDate.getFullYear();
  const month = String(refDate.getMonth() + 1).padStart(2, '0');
  const q = refDate.getDate() <= 15 ? '1' : '2';
  return `${year}-${month}-Q${q}`;
}

/**
 * Retorna la quincena inmediatamente anterior a la dada.
 * Ej: "2026-11-Q2" -> "2026-11-Q1"
 *     "2026-11-Q1" -> "2026-10-Q2"
 *     "2026-01-Q1" -> "2025-12-Q2"
 */
export function getPeriodoAnterior(periodo: string): string {
  const match = periodo.match(/^(\d{4})-(\d{2})-Q([12])$/);
  if (!match) return periodo;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const q = parseInt(match[3], 10);

  if (q === 2) {
    return `${year}-${String(month).padStart(2, '0')}-Q1`;
  } else {
    if (month === 1) {
      return `${year - 1}-12-Q2`;
    } else {
      return `${year}-${String(month - 1).padStart(2, '0')}-Q2`;
    }
  }
}

/**
 * Formatea la etiqueta visible de la quincena.
 * Ej: "2026-11-Q2" -> "2ª quincena nov 2026"
 *     "2026-11-Q1" -> "1ª quincena nov 2026"
 */
export function formatPeriodoLabel(periodo: string): string {
  const match = periodo.match(/^(\d{4})-(\d{2})-Q([12])$/);
  if (!match) return periodo;
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const monthIdx = parseInt(match[2], 10) - 1;
  const quincena = match[3] === '1' ? '1ª quincena' : '2ª quincena';
  const mesNombre = meses[monthIdx] || match[2];
  return `${quincena} ${mesNombre} ${match[1]}`;
}

/**
 * Genera la lista de quincenas oficiales hasta la quincena y mes actual,
 * garantizando que NUNCA pase del mes actual (regla estricta: si estamos en noviembre,
 * no muestra diciembre; cuando llegue diciembre, mostrará cada quincena de diciembre).
 */
export function generatePeriodosHastaMesActual(refDate: Date = new Date()): PeriodoNomina[] {
  const currentYear = refDate.getFullYear();
  const currentMonth = refDate.getMonth() + 1; // 1-12
  const currentDay = refDate.getDate();
  const currentQ = currentDay <= 15 ? 1 : 2;

  const result: PeriodoNomina[] = [];

  for (let m = currentMonth; m >= 1; m--) {
    const monthStr = String(m).padStart(2, '0');
    const maxQ = (m === currentMonth) ? currentQ : 2;

    for (let q = maxQ; q >= 1; q--) {
      const periodoKey = `${currentYear}-${monthStr}-Q${q}`;
      const isCurrent = (m === currentMonth && q === currentQ);
      const isUltimoDia = q === 1 ? '15' : new Date(currentYear, m, 0).getDate().toString();
      const fechaPago = `${currentYear}-${monthStr}-${isUltimoDia}`;

      result.push({
        periodo: periodoKey,
        estado: isCurrent ? 'Borrador' : 'Cerrada',
        fecha_pago: fechaPago,
        creado_por: 'sistema',
        creado_en: `${currentYear}-${monthStr}-01T00:00:00.000Z`,
      });
    }
  }

  return result;
}

/**
 * Filtra cualquier lista de períodos (por ejemplo, proveniente de Google Sheets)
 * para que no contenga quincenas futuras que sobrepasen el mes actual.
 */
export function filterPeriodosHastaMesActual(
  periodosList: PeriodoNomina[],
  refDate: Date = new Date()
): PeriodoNomina[] {
  const currentYear = refDate.getFullYear();
  const currentMonth = refDate.getMonth() + 1;
  const currentDay = refDate.getDate();
  const currentQ = currentDay <= 15 ? 1 : 2;

  return periodosList.filter((p) => {
    const match = p.periodo.match(/^(\d{4})-(\d{2})-Q([12])$/);
    if (!match) return true;
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const q = parseInt(match[3], 10);

    if (year > currentYear) return false;
    if (year === currentYear) {
      if (month > currentMonth) return false; // Bloquea diciembre si estamos en noviembre
      if (month === currentMonth && q > currentQ) return false; // Bloquea Q2 si estamos en Q1
    }
    return true;
  });
}
