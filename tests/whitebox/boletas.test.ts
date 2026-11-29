import { describe, it, expect } from 'vitest';
import { MockAppsScriptBackend, SEED_EMPLEADOS } from '../../src/services/mockAppsScriptBackend';
import { PayrollCalcEngine, DEFAULT_CONFIG_2026_SV } from '../../src/domain/calcEngine';
import { numeroALetrasUSD } from '../../src/domain/numberToWords';

describe('White-Box Testing: Generación y Emisión de Boletas PDF', () => {
  const backend = new MockAppsScriptBackend();

  it('Caja Blanca 1 (Rama Borrador): Generación de boletas en vivo sin snapshot previo en PLN_CALCULO', () => {
    // Cuando el periodo está en Borrador, la lista de boletas NUNCA debe estar vacía.
    // CalcEngine calcula el desglose en caliente para cada uno de los colaboradores activos.
    const activos = SEED_EMPLEADOS.filter((e) => e.estado === 'Activo');
    expect(activos.length).toBe(20);

    const boletasEnVivo = activos.map((emp) => {
      const novMock = {
        periodo: '2026-11-Q1',
        id_empleado: emp.id_empleado,
        dias_laborados: 15,
        horas_extra_diurnas: 0,
        horas_extra_nocturnas: 0,
        comisiones_bonos: 0,
        adelantos: 0,
        otros_descuentos: emp.id_empleado === 'EMP-005' ? 6.31 : 0,
        concepto_descuento: emp.id_empleado === 'EMP-005' ? 'Descuento varios' : '',
      };

      const res = PayrollCalcEngine.calcularEmpleado(
        emp,
        novMock,
        DEFAULT_CONFIG_2026_SV,
        activos.length,
        '2026-11-15'
      );

      return {
        emp,
        calculo: res.calculo,
      };
    });

    // Validar que se generan las 20 boletas
    expect(boletasEnVivo.length).toBe(20);

    // Validar búsqueda de "Manuel"
    const searchManuel = boletasEnVivo.filter((b) =>
      b.emp.nombre_completo.toLowerCase().includes('manuel')
    );
    expect(searchManuel.length).toBeGreaterThanOrEqual(1);
    expect(searchManuel[0].emp.nombre_completo).toContain('Manuel');

    // Validar cálculo exacto de EMP-005 ($205.00 -> $177.68)
    const boletaEmp005 = boletasEnVivo.find((b) => b.emp.id_empleado === 'EMP-005');
    expect(boletaEmp005).toBeDefined();
    expect(boletaEmp005!.calculo.bruto).toBe(205.0);
    expect(boletaEmp005!.calculo.liquido).toBe(177.68);
    expect(boletaEmp005!.calculo.total_descuentos).toBe(27.32);
    expect(numeroALetrasUSD(boletaEmp005!.calculo.liquido)).toBe(
      'CIENTO SETENTA Y SIETE CON 68/100 DÓLARES'
    );
  });

  it('Caja Blanca 2 (Rama Snapshot Oficial): Transición Borrador -> Calculada -> Aprobada y boletas.data', async () => {
    // 1. Login como Rocío (finanzas)
    const logRocío = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'wb-auth-1',
      payload: { username: 'rocio', pin: '200002' },
    });
    const tokenRocío = logRocío.data.token;

    // 2. Ejecutar cálculo formal en servidor
    const calcRes = await backend.handleRequest({
      action: 'planilla.calcular',
      token: tokenRocío,
      requestId: 'wb-calc-1',
      payload: { periodo: '2026-11-Q1' },
    });
    expect(calcRes.ok).toBe(true);

    // 3. Pasar a Revisada
    const revRes = await backend.handleRequest({
      action: 'planilla.setEstado',
      token: tokenRocío,
      requestId: 'wb-set-rev',
      payload: { periodo: '2026-11-Q1', nuevo_estado: 'Revisada' },
    });
    expect(revRes.ok).toBe(true);

    // 4. Manuel (owner) aprueba
    const logManuel = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'wb-auth-2',
      payload: { username: 'manuel', pin: '100001' },
    });
    const tokenManuel = logManuel.data.token;

    const aprobRes = await backend.handleRequest({
      action: 'planilla.setEstado',
      token: tokenManuel,
      requestId: 'wb-set-aprob',
      payload: { periodo: '2026-11-Q1', nuevo_estado: 'Aprobada' },
    });
    expect(aprobRes.ok).toBe(true);
    expect(aprobRes.data.estado).toBe('Aprobada');

    // 5. Daniela (asistente) solicita boletas.data
    const logDaniela = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'wb-auth-3',
      payload: { username: 'daniela', pin: '300003' },
    });
    const tokenDaniela = logDaniela.data.token;

    const boletasDataRes = await backend.handleRequest({
      action: 'boletas.data',
      token: tokenDaniela,
      requestId: 'wb-boletas-get',
      payload: { periodo: '2026-11-Q1' },
    });

    expect(boletasDataRes.ok).toBe(true);
    expect(boletasDataRes.data.empresa).toBe('GRUPO DECORM');
    expect(boletasDataRes.data.legal_signer).toBe('Manuel Ruiz Calvio');
    expect(boletasDataRes.data.boletas.length).toBe(20);

    // Validar integridad de cada boleta en el snapshot
    boletasDataRes.data.boletas.forEach((b: any) => {
      expect(b.codigo_verificacion).toMatch(/^PLN-2026-11-Q1-EMP\d{3}-[0-9A-F]{4}$/);
      expect(b.dui_enmascarado).toMatch(/^\*{4}-\d{2}-\d$/);
      expect(b.liquido).toBeGreaterThan(0);
      expect(b.liquido_en_letras).toContain('DÓLARES');
      expect(b.bruto - b.total_descuentos - b.liquido).toBeCloseTo(0, 2);
    });
  });

  it('Caja Blanca 3 (Control de Entrega Física): Marcar boleta como entregada/firmada', async () => {
    const logDaniela = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'wb-auth-4',
      payload: { username: 'daniela', pin: '300003' },
    });
    const tokenDaniela = logDaniela.data.token;

    const markRes = await backend.handleRequest({
      action: 'boletas.marcarEntregada',
      token: tokenDaniela,
      requestId: 'wb-mark-emp005',
      payload: { periodo: '2026-11-Q1', id_empleado: 'EMP-005' },
    });

    expect(markRes.ok).toBe(true);
    expect(markRes.data.boleta_entregada).toBe(true);
    expect(markRes.data.id_empleado).toBe('EMP-005');

    // Verificar en boletas.data que EMP-005 aparece como entregada
    const checkRes = await backend.handleRequest({
      action: 'boletas.data',
      token: tokenDaniela,
      requestId: 'wb-check-after-mark',
      payload: { periodo: '2026-11-Q1' },
    });

    const b005 = checkRes.data.boletas.find((b: any) => b.id_empleado === 'EMP-005');
    expect(b005.boleta_entregada).toBe(true);
    expect(b005.boleta_entregada_por).toBe('daniela');
  });

  it('Caja Blanca 4 (Búsqueda y Filtros de Boleta): Cobertura de caminos lógicos', () => {
    const list = SEED_EMPLEADOS.map((emp) => ({
      nombre_completo: emp.nombre_completo,
      id_empleado: emp.id_empleado,
      cargo: emp.cargo,
      centro_costo: emp.centro_costo,
    }));

    // Búsqueda por nombre
    const filterNombre = list.filter((b) => b.nombre_completo.toLowerCase().includes('manuel'));
    expect(filterNombre.length).toBeGreaterThanOrEqual(1);

    // Búsqueda por ID
    const filterId = list.filter((b) => b.id_empleado.toLowerCase().includes('emp-002'));
    expect(filterId.length).toBe(1);
    expect(filterId[0].nombre_completo).toBe('Rocío Maribel Salazar');

    // Búsqueda por Taller
    const filterTaller = list.filter((b) => b.centro_costo.toLowerCase().includes('santa ana'));
    expect(filterTaller.length).toBe(5);
  });

  it('Caja Blanca 5 (Agrupación en Lote - 2 Comprobantes por Página Carta con Línea de Corte)', () => {
    const list = SEED_EMPLEADOS;
    expect(list.length).toBe(20);

    // Algoritmo de emparejamiento para 2 boletas por página física
    const pairs: [any, any | null][] = [];
    for (let i = 0; i < list.length; i += 2) {
      pairs.push([list[i], list[i + 1] || null]);
    }

    // 20 empleados deben generar exactamente 10 páginas de papel Carta (ahorro del 50%)
    expect(pairs.length).toBe(10);
    pairs.forEach(([b1, b2]) => {
      expect(b1).toBeDefined();
      expect(b2).toBeDefined();
    });

    // Caso impar: 21 empleados deben generar 11 páginas (última con b2 null)
    const listImpar = [...list, { ...list[0], id_empleado: 'EMP-021' }];
    const pairsImpar: [any, any | null][] = [];
    for (let i = 0; i < listImpar.length; i += 2) {
      pairsImpar.push([listImpar[i], listImpar[i + 1] || null]);
    }
    expect(pairsImpar.length).toBe(11);
    expect(pairsImpar[10][0].id_empleado).toBe('EMP-021');
    expect(pairsImpar[10][1]).toBeNull();
  });
});
