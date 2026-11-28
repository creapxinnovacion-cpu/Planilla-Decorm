import { describe, it, expect } from 'vitest';
import { MockAppsScriptBackend } from '../../src/services/mockAppsScriptBackend';

describe('Load & Stress Testing (Pruebas de Soporte de Carga)', () => {
  const backend = new MockAppsScriptBackend();

  it('Carga 1: Ejecuta ráfaga concurrente de 50 peticiones simultáneas sin colapsar', async () => {
    // Login inicial de Rocío (finanzas)
    const loginRes = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'load-auth-1',
      payload: { username: 'rocio', pin: '200002' },
    });
    expect(loginRes.ok).toBe(true);
    const token = loginRes.data.token;

    const start = performance.now();
    const promises: Promise<any>[] = [];

    for (let i = 0; i < 50; i++) {
      const p = backend.handleRequest({
        action: 'empleados.list',
        token,
        requestId: `req-load-${i}`,
        payload: {},
      });
      promises.push(p);
    }

    const results = await Promise.all(promises);
    const elapsed = performance.now() - start;

    expect(results.length).toBe(50);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(elapsed).toBeLessThan(3000); // 50 peticiones procesadas en menos de 3s
  });

  it('Carga 2: Mutación en lote masiva de novedades para 20 empleados con verificación de integridad', async () => {
    const loginRes = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'load-auth-2',
      payload: { username: 'daniela', pin: '300003' },
    });
    const token = loginRes.data.token;

    const batchUpdates = Array.from({ length: 20 }, (_, i) => ({
      periodo: '2026-11-Q1',
      id_empleado: `EMP-${String(i + 1).padStart(3, '0')}`,
      dias_laborados: 15,
      horas_extra_diurnas: i % 2 === 0 ? 2 : 0,
      horas_extra_nocturnas: 0,
      comisiones_bonos: i % 3 === 0 ? 25.0 : 0,
      adelantos: 0,
      otros_descuentos: 0,
    }));

    const start = performance.now();
    const batchRes = await backend.handleRequest({
      action: 'novedades.batch',
      token,
      requestId: 'load-batch-novedades',
      payload: { novedades: batchUpdates },
    });
    const elapsed = performance.now() - start;

    expect(batchRes.ok).toBe(true);
    expect(batchRes.data.count).toBe(20);
    expect(elapsed).toBeLessThan(500); // Procesamiento en memoria veloz
  });

  it('Carga 3: Estrés de deduplicación e idempotencia con requestId repetido', async () => {
    const loginRes = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'load-auth-3',
      payload: { username: 'rocio', pin: '200002' },
    });
    const token = loginRes.data.token;

    const fixedRequestId = 'req-idempotency-fixed-999';

    // Primera ejecución
    const firstRes = await backend.handleRequest({
      action: 'novedades.upsert',
      token,
      requestId: fixedRequestId,
      payload: {
        periodo: '2026-11-Q1',
        id_empleado: 'EMP-001',
        dias_laborados: 14,
      },
    });
    expect(firstRes.ok).toBe(true);
    expect(firstRes.duplicated).toBe(false);

    // Reintento idéntico simulando reintento por pérdida de paquete o doble clic
    const secondRes = await backend.handleRequest({
      action: 'novedades.upsert',
      token,
      requestId: fixedRequestId,
      payload: {
        periodo: '2026-11-Q1',
        id_empleado: 'EMP-001',
        dias_laborados: 14,
      },
    });
    expect(secondRes.ok).toBe(true);
    expect(secondRes.duplicated).toBe(true); // Reconocido como duplicado por _TXN
  });

  it('Carga 4: Ciclo completo rápido de cálculo y auditoría de controles', async () => {
    const loginRes = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'load-auth-4',
      payload: { username: 'rocio', pin: '200002' },
    });
    const token = loginRes.data.token;

    const calcRes = await backend.handleRequest({
      action: 'planilla.calcular',
      token,
      requestId: 'load-calc-full',
      payload: { periodo: '2026-11-Q1' },
    });
    expect(calcRes.ok).toBe(true);
    expect(calcRes.data.total_empleados).toBe(20);

    const controlesRes = await backend.handleRequest({
      action: 'controles.get',
      token,
      requestId: 'load-controles-get',
      payload: { periodo: '2026-11-Q1' },
    });
    expect(controlesRes.ok).toBe(true);
    expect(controlesRes.data.cuadre_liquido_cero).toBe(0.0);
  });
});
