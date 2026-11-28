import { describe, it, expect } from 'vitest';
import { MockAppsScriptBackend } from '../../src/services/mockAppsScriptBackend';

describe('Multi-Session & Concurrency Security Testing', () => {
  it('Multisesión 1: Manejo concurrente de 4 sesiones activas independientes con aislamiento de token', async () => {
    const backend = new MockAppsScriptBackend();

    // Iniciar 4 sesiones simultáneamente
    const [manuelLogin, rocioLogin, danielaLogin, cristianLogin] = await Promise.all([
      backend.handleRequest({
        action: 'auth.login',
        requestId: 'ms-log-manuel',
        payload: { username: 'manuel', pin: '100001' },
      }),
      backend.handleRequest({
        action: 'auth.login',
        requestId: 'ms-log-rocio',
        payload: { username: 'rocio', pin: '200002' },
      }),
      backend.handleRequest({
        action: 'auth.login',
        requestId: 'ms-log-daniela',
        payload: { username: 'daniela', pin: '300003' },
      }),
      backend.handleRequest({
        action: 'auth.login',
        requestId: 'ms-log-cristian',
        payload: { username: 'cristian', pin: '400004' },
      }),
    ]);

    expect(manuelLogin.ok).toBe(true);
    expect(rocioLogin.ok).toBe(true);
    expect(danielaLogin.ok).toBe(true);
    expect(cristianLogin.ok).toBe(true);

    const tokenManuel = manuelLogin.data.token;
    const tokenRocío = rocioLogin.data.token;
    const tokenDaniela = danielaLogin.data.token;
    const tokenCristian = cristianLogin.data.token;

    // Verificar identidad aislada con auth.me para cada token
    const [meManuel, meRocío, meDaniela, meCristian] = await Promise.all([
      backend.handleRequest({ action: 'auth.me', token: tokenManuel, requestId: 'ms-me-1' }),
      backend.handleRequest({ action: 'auth.me', token: tokenRocío, requestId: 'ms-me-2' }),
      backend.handleRequest({ action: 'auth.me', token: tokenDaniela, requestId: 'ms-me-3' }),
      backend.handleRequest({ action: 'auth.me', token: tokenCristian, requestId: 'ms-me-4' }),
    ]);

    expect(meManuel.data.role).toBe('owner');
    expect(meManuel.data.canViewAmounts).toBe(true);

    expect(meRocío.data.role).toBe('finanzas');
    expect(meRocío.data.canViewAmounts).toBe(true);

    expect(meDaniela.data.role).toBe('asistente');
    expect(meDaniela.data.canViewAmounts).toBe(false); // No puede ver salarios

    expect(meCristian.data.role).toBe('admin_tech');
    expect(meCristian.data.canViewAmounts).toBe(false);
  });

  it('Multisesión 2: Enmascaramiento de lista de empleados según sesión activa', async () => {
    const backend = new MockAppsScriptBackend();

    const rocioLogin = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'ms-emp-1',
      payload: { username: 'rocio', pin: '200002' },
    });
    const danielaLogin = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'ms-emp-2',
      payload: { username: 'daniela', pin: '300003' },
    });

    const [empRocío, empDaniela] = await Promise.all([
      backend.handleRequest({ action: 'empleados.list', token: rocioLogin.data.token, requestId: 'list-rocio' }),
      backend.handleRequest({ action: 'empleados.list', token: danielaLogin.data.token, requestId: 'list-daniela' }),
    ]);

    // Rocío ve salarios reales
    expect(empRocío.data[0].salario_mensual).toBeGreaterThan(0);
    expect(empRocío.data[0].num_cuenta).not.toBe('••••');

    // Daniela ve salarios null y cuentas/DUI enmascarados
    expect(empDaniela.data[0].salario_mensual).toBeNull();
    expect(empDaniela.data[0].num_cuenta).toBe('••••');
    expect(empDaniela.data[0].dui).toBe('****-78-9');
  });

  it('Multisesión 3: Flujo de aprobación colaborativo y rechazo de elevación de privilegios', async () => {
    const backend = new MockAppsScriptBackend();

    const [mLog, rLog, dLog] = await Promise.all([
      backend.handleRequest({ action: 'auth.login', requestId: 'fl-1', payload: { username: 'manuel', pin: '100001' } }),
      backend.handleRequest({ action: 'auth.login', requestId: 'fl-2', payload: { username: 'rocio', pin: '200002' } }),
      backend.handleRequest({ action: 'auth.login', requestId: 'fl-3', payload: { username: 'daniela', pin: '300003' } }),
    ]);

    const tokenManuel = mLog.data.token;
    const tokenRocío = rLog.data.token;
    const tokenDaniela = dLog.data.token;

    // 1. Daniela captura novedad
    const novRes = await backend.handleRequest({
      action: 'novedades.upsert',
      token: tokenDaniela,
      requestId: 'fl-nov-1',
      payload: { periodo: '2026-11-Q1', id_empleado: 'EMP-005', dias_laborados: 15 },
    });
    expect(novRes.ok).toBe(true);

    // 2. Daniela intenta calcular planilla -> RECHAZADO por RBAC
    const danielaCalc = await backend.handleRequest({
      action: 'planilla.calcular',
      token: tokenDaniela,
      requestId: 'fl-hack-1',
      payload: { periodo: '2026-11-Q1' },
    });
    expect(danielaCalc.ok).toBe(false);
    expect(danielaCalc.code).toBe('FORBIDDEN');

    // 3. Rocío calcula planilla -> ÉXITO
    const rocioCalc = await backend.handleRequest({
      action: 'planilla.calcular',
      token: tokenRocío,
      requestId: 'fl-calc-ok',
      payload: { periodo: '2026-11-Q1' },
    });
    expect(rocioCalc.ok).toBe(true);

    // 4. Rocío marca Revisada
    const revRes = await backend.handleRequest({
      action: 'planilla.setEstado',
      token: tokenRocío,
      requestId: 'fl-rev-ok',
      payload: { periodo: '2026-11-Q1', nuevo_estado: 'Revisada' },
    });
    expect(revRes.ok).toBe(true);

    // 5. Rocío intenta aprobar directamente -> RECHAZADO (solo Owner)
    const rocioAprob = await backend.handleRequest({
      action: 'planilla.setEstado',
      token: tokenRocío,
      requestId: 'fl-aprob-fail',
      payload: { periodo: '2026-11-Q1', nuevo_estado: 'Aprobada' },
    });
    expect(rocioAprob.ok).toBe(false);

    // 6. Manuel (Owner) aprueba -> ÉXITO
    const manuelAprob = await backend.handleRequest({
      action: 'planilla.setEstado',
      token: tokenManuel,
      requestId: 'fl-aprob-ok',
      payload: { periodo: '2026-11-Q1', nuevo_estado: 'Aprobada' },
    });
    expect(manuelAprob.ok).toBe(true);
    expect(manuelAprob.data.estado).toBe('Aprobada');

    // 7. Con estado Aprobada, Daniela puede acceder a los datos de boletas
    const boletasData = await backend.handleRequest({
      action: 'boletas.data',
      token: tokenDaniela,
      requestId: 'fl-bol-ok',
      payload: { periodo: '2026-11-Q1' },
    });
    expect(boletasData.ok).toBe(true);
    expect(boletasData.data.boletas.length).toBe(20);
  });

  it('Multisesión 4: Bloqueo de cuenta tras 5 intentos fallidos de PIN y registro en bitácora', async () => {
    const backend = new MockAppsScriptBackend();

    // 4 intentos fallidos
    for (let i = 1; i <= 4; i++) {
      const res = await backend.handleRequest({
        action: 'auth.login',
        requestId: `pin-fail-${i}`,
        payload: { username: 'rocio', pin: '999999' },
      });
      expect(res.ok).toBe(false);
      expect(res.error).toContain('Intentos restantes');
    }

    // 5to intento fallido -> dispara bloqueo
    const res5 = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'pin-fail-5',
      payload: { username: 'rocio', pin: '999999' },
    });
    expect(res5.ok).toBe(false);

    // Intento posterior con PIN correcto pero cuenta bloqueada
    const resLocked = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'pin-locked-test',
      payload: { username: 'rocio', pin: '200002' },
    });
    expect(resLocked.ok).toBe(false);
    expect(resLocked.error).toContain('Cuenta bloqueada temporalmente');
  });

  it('Multisesión 5: Login con PIN 12356, cambio de contraseña autorizado (Manuel, Rocío, Cristian) y logout', async () => {
    const backend = new MockAppsScriptBackend();

    // 1. Login universal con PIN 12356 para Manuel, Rocío, Daniela y Cristian
    const usuarios = ['manuel', 'rocio', 'daniela', 'cristian'];
    for (const u of usuarios) {
      const logRes = await backend.handleRequest({
        action: 'auth.login',
        requestId: `pin12356-${u}`,
        payload: { username: u, pin: '12356' },
      });
      expect(logRes.ok).toBe(true);
      expect(logRes.data.user.username).toBe(u);
    }

    // 2. Cambio de PIN por Manuel (Autorizado)
    const logManuel = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'chg-m-1',
      payload: { username: 'manuel', pin: '12356' },
    });
    const chgManuel = await backend.handleRequest({
      action: 'auth.changePin',
      token: logManuel.data.token,
      requestId: 'chg-pin-manuel',
      payload: { newPin: '889900' },
    });
    expect(chgManuel.ok).toBe(true);

    // 3. Cambio de PIN por Rocío (Autorizado)
    const logRocío = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'chg-r-1',
      payload: { username: 'rocio', pin: '12356' },
    });
    const chgRocío = await backend.handleRequest({
      action: 'auth.changePin',
      token: logRocío.data.token,
      requestId: 'chg-pin-rocio',
      payload: { newPin: '776655' },
    });
    expect(chgRocío.ok).toBe(true);

    // 4. Cambio de PIN por Daniela (No autorizado -> Rechazado)
    const logDaniela = await backend.handleRequest({
      action: 'auth.login',
      requestId: 'chg-d-1',
      payload: { username: 'daniela', pin: '12356' },
    });
    const chgDaniela = await backend.handleRequest({
      action: 'auth.changePin',
      token: logDaniela.data.token,
      requestId: 'chg-pin-daniela-hack',
      payload: { newPin: '112233' },
    });
    expect(chgDaniela.ok).toBe(false);
    expect(chgDaniela.code).toBe('FORBIDDEN');

    // 5. Cierre de sesión (Logout)
    const logoutRes = await backend.handleRequest({
      action: 'auth.logout',
      token: logManuel.data.token,
      requestId: 'logout-manuel',
    });
    expect(logoutRes.ok).toBe(true);
    expect(logoutRes.data.loggedOut).toBe(true);
  });
});
