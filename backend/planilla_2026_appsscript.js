/**
 * ============================================================================
 * GRUPO DECORM — BACKEND GOOGLE APPS SCRIPT: PLANILLA QUINCENAL 2026 (SV)
 * ============================================================================
 * Archivo:     PLANILLA_2026_AppsScript.js (pegar en Google Apps Script V8)
 * Versión:     1.1.0 (CRUD completo _USERS + auth.changePin + PIN 4-6 dígitos)
 * Libro:       PLANILLA_2026 (Google Sheet independiente de DICORMS Inventario)
 * Normativa:   El Salvador 2026 (ISSS 3%/7.5% tope $1,000 | AFP 7.25%/8.75% sin
 *              tope | INCAF 1% >=10 emp. | ISR Decreto Ej. No. 10 de 2025 |
 *              Salario mínimo $408.80 Decreto No. 12).
 * Arquitectura: Router (POST text/plain) -> Auth (PIN 4-6 + HMAC 8h) -> RBAC
 *              -> Idempotency (_TXN) -> LockService -> CalcEngine / Services ->
 *              Repository (Sheets) -> Audit (_LOG).
 * ============================================================================
 */

/* ============================================================================
 * 01. CONFIGURACIÓN GLOBAL Y POLÍTICAS DE SEGURIDAD
 * ============================================================================ */

const APP_VERSION = '1.1.0';
const COMPANY_NAME = 'GRUPO DECORM';
const LEGAL_SIGNER_NAME = 'Manuel Ruiz Calvio';

// Política de visibilidad de montos para soporte técnico (cambiar en 1 línea si Manuel lo autoriza)
const ADMIN_TECH_CAN_VIEW_AMOUNTS = false;

// Política de días laborados vs. salario completo:
// true  = si días < 15 prorratea (salario/30)*días; si >= 15 paga salario/2
// false = paga salario/2 fijo salvo ausencias injustificadas explícitas
const PRORRATEAR_DIAS_FALTANTES = true;

// Sesión y seguridad
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 horas
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const LOCK_TIMEOUT_MS = 15000;
const PIN_REGEX = /^\d{4,6}$/; // Compatible con PIN universal 123456 y cambios de 4 a 6 dígitos
const DEFAULT_INITIAL_PIN = '123456';

// Nombres de hojas del libro PLANILLA_2026
const SHEETS = {
  CONFIG: 'PLN_CONFIG',
  EMPLEADOS: 'EMPLEADOS',
  NOVEDADES: 'PLN_NOVEDADES',
  PERIODOS: 'PLN_PERIODOS',
  CALCULO: 'PLN_CALCULO',
  PATRONAL: 'PLN_PATRONAL',
  USERS: '_USERS',
  LOG: '_LOG',
  TXN: '_TXN'
};

// Estados válidos del flujo de aprobación (separación de funciones)
const ESTADOS_PERIODO = ['Borrador', 'Calculada', 'Revisada', 'Aprobada', 'Pagada', 'Cerrada'];

// Matriz de permisos por rol
// - Boletas: owner (Manuel), finanzas (Rocío) y asistente (Daniela)
// - Cambio de PIN (auth.changePin): owner, finanzas y admin_tech (bloqueado para asistente)
// - CRUD _USERS: admin_tech y owner
const PERMISSIONS = {
  owner: [
    'auth.me', 'auth.logout', 'auth.changePin',
    'empleados.list', 'empleados.create', 'empleados.update', 'empleados.baja',
    'periodos.list', 'periodos.open', 'periodos.close', 'periodos.reopen',
    'novedades.list',
    'planilla.get', 'planilla.setEstado',
    'boletas.data', 'boletas.marcarEntregada',
    'dashboard.get', 'controles.get',
    'config.get',
    'users.list', 'users.create', 'users.update', 'users.upsert', 'users.delete',
    'log.list'
  ],
  finanzas: [
    'auth.me', 'auth.logout', 'auth.changePin',
    'empleados.list', 'empleados.create', 'empleados.update', 'empleados.baja',
    'periodos.list', 'periodos.open',
    'novedades.list', 'novedades.upsert', 'novedades.batch', 'novedades.copiarAnterior',
    'planilla.calcular', 'planilla.get', 'planilla.setEstado',
    'boletas.data', 'boletas.marcarEntregada',
    'dashboard.get', 'controles.get',
    'config.get', 'config.set',
    'export.bancario', 'export.previsional',
    'users.list', 'log.list'
  ],
  ventas: [
    'auth.me', 'auth.logout',
    'empleados.list', 'empleados.create', 'empleados.update',
    'periodos.list',
    'novedades.list', 'novedades.upsert', 'novedades.batch', 'novedades.copiarAnterior',
    'planilla.calcular', 'planilla.get', 'planilla.setEstado',
    'boletas.data', 'boletas.marcarEntregada',
    'dashboard.get', 'controles.get'
  ],
  asistente: [
    'auth.me', 'auth.logout',
    // auth.changePin explícitamente omitido -> devuelve FORBIDDEN para Daniela
    'empleados.list', 'empleados.create', 'empleados.update',
    'periodos.list',
    'novedades.list', 'novedades.upsert', 'novedades.batch', 'novedades.copiarAnterior',
    'planilla.calcular', 'planilla.get',
    'boletas.data', 'boletas.marcarEntregada',
    'dashboard.get' // operativo
  ],
  admin_tech: [
    'auth.me', 'auth.logout', 'auth.changePin',
    'empleados.list', // estructura sin montos salvo flag ADMIN_TECH_CAN_VIEW_AMOUNTS
    'periodos.list',
    'dashboard.get', // técnico
    'config.get', 'config.set',
    'users.list', 'users.create', 'users.update', 'users.upsert', 'users.delete',
    'log.list', 'backup.run'
  ]
};

// Transiciones permitidas por rol en planilla.setEstado
const TRANSICIONES_ESTADO = {
  'Borrador->Calculada': ['finanzas', 'ventas'],
  'Calculada->Revisada': ['finanzas', 'ventas'],
  'Calculada->Borrador': ['finanzas', 'ventas'],
  'Revisada->Aprobada': ['owner'],
  'Revisada->Borrador': ['finanzas', 'ventas', 'owner'],
  'Aprobada->Pagada': ['finanzas'],
  'Aprobada->Borrador': ['owner'],
  'Pagada->Cerrada': ['owner'],
  'Cerrada->Borrador': ['owner'] // Reapertura solo por owner (queda en _LOG)
};

/* ============================================================================
 * 02. ENTRYPOINTS WEB APP (CORS / 302 / ENVELOPE / IDEMPOTENCIA)
 * ============================================================================ */

/**
 * Health check liviano (GET). Nunca devuelve datos de planilla.
 */
function doGet() {
  return jsonResponse({
    ok: true,
    service: 'PLANILLA_2026_API',
    version: APP_VERSION,
    company: COMPANY_NAME,
    serverTime: new Date().toISOString()
  });
}

/**
 * Router principal (POST con Content-Type: text/plain para evitar preflight CORS).
 * Body esperado: { action: string, token?: string, requestId?: string, payload?: object }
 */
function doPost(e) {
  const startMs = Date.now();
  let req = {};
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    req = JSON.parse(raw);
  } catch (parseErr) {
    return jsonResponse({ ok: false, error: 'JSON inválido en el cuerpo de la solicitud.' });
  }

  const action = String(req.action || '').trim();
  const requestId = String(req.requestId || '').trim();
  const payload = req.payload || {};

  if (!action) {
    return jsonResponse({ ok: false, error: 'Falta el campo "action".' });
  }

  try {
    // 1. Login no requiere token previo
    if (action === 'auth.login') {
      const loginData = AuthService.login(payload);
      return jsonResponse({
        ok: true,
        action: action,
        requestId: requestId,
        data: loginData,
        meta: { serverTime: new Date().toISOString(), elapsedMs: Date.now() - startMs }
      });
    }

    // 2. Autenticación HMAC (sesión 8h)
    const session = AuthService.verifyToken(req.token);

    // 3. Autorización RBAC en servidor
    Authz.assertAllowed(session.role, action);

    // 4. Determinar si la acción muta estado (requiere LockService + Idempotencia)
    const isMutation = isMutatingAction_(action);
    let result;

    if (isMutation) {
      result = withScriptLock_(function () {
        if (requestId) {
          const cached = TxnRepo.findByRequestId(requestId);
          if (cached) {
            return { duplicated: true, data: cached };
          }
        }
        const execResult = dispatchAction_(action, payload, session);
        if (requestId) {
          TxnRepo.record(requestId, action, session.userId, execResult);
        }
        return { duplicated: false, data: execResult };
      });
    } else {
      result = { duplicated: false, data: dispatchAction_(action, payload, session) };
    }

    return jsonResponse({
      ok: true,
      action: action,
      requestId: requestId,
      duplicated: result.duplicated,
      data: result.data,
      meta: {
        serverTime: new Date().toISOString(),
        role: session.role,
        elapsedMs: Date.now() - startMs
      }
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      action: action,
      requestId: requestId,
      error: err && err.message ? err.message : String(err),
      code: err && err.code ? err.code : 'INTERNAL_ERROR',
      meta: { serverTime: new Date().toISOString(), elapsedMs: Date.now() - startMs }
    });
  }
}

function isMutatingAction_(action) {
  const readOnly = [
    'auth.me', 'empleados.list', 'periodos.list', 'novedades.list',
    'planilla.get', 'boletas.data', 'dashboard.get', 'controles.get',
    'config.get', 'export.bancario', 'export.previsional', 'users.list', 'log.list'
  ];
  return readOnly.indexOf(action) === -1;
}

function dispatchAction_(action, payload, session) {
  switch (action) {
    // Auth & Usuarios (CRUD completo sobre _USERS + cambio de PIN)
    case 'auth.me': return AuthService.me(session);
    case 'auth.logout': return AuthService.logout(session);
    case 'auth.changePin': return AuthService.changePin(payload, session);
    case 'users.list': return UserService.list(payload);
    case 'users.create': return UserService.create(payload, session);
    case 'users.update': return UserService.update(payload, session);
    case 'users.upsert': return UserService.upsert(payload, session);
    case 'users.delete': return UserService.softDelete(payload, session);
    case 'log.list': return LogRepo.list(payload);

    // Empleados (CRUD completo)
    case 'empleados.list': return EmpleadoService.list(payload, session);
    case 'empleados.create': return EmpleadoService.create(payload, session);
    case 'empleados.update': return EmpleadoService.update(payload, session);
    case 'empleados.baja': return EmpleadoService.baja(payload, session);

    // Periodos
    case 'periodos.list': return PeriodoService.list(payload);
    case 'periodos.open': return PeriodoService.open(payload, session);
    case 'periodos.close': return PeriodoService.close(payload, session);
    case 'periodos.reopen': return PeriodoService.reopen(payload, session);

    // Novedades
    case 'novedades.list': return NovedadService.list(payload);
    case 'novedades.upsert': return NovedadService.upsert(payload, session);
    case 'novedades.batch': return NovedadService.batchUpsert(payload, session);
    case 'novedades.copiarAnterior': return NovedadService.copiarAnterior(payload, session);

    // Planilla (Cálculo en servidor + Flujo de aprobación)
    case 'planilla.calcular': return PlanillaService.calcular(payload, session);
    case 'planilla.get': return PlanillaService.get(payload, session);
    case 'planilla.setEstado': return PlanillaService.setEstado(payload, session);

    // Boletas (datos para @react-pdf/renderer y control de entrega)
    case 'boletas.data': return BoletaService.getData(payload, session);
    case 'boletas.marcarEntregada': return BoletaService.marcarEntregada(payload, session);

    // Dashboards, Controles, Config y Exportes
    case 'dashboard.get': return DashboardService.get(payload, session);
    case 'controles.get': return ControlesService.get(payload);
    case 'config.get': return ConfigService.get();
    case 'config.set': return ConfigService.set(payload, session);
    case 'export.bancario': return ExportService.bancario(payload);
    case 'export.previsional': return ExportService.previsional(payload);
    case 'backup.run': return BackupService.runBackup('MANUAL_' + session.userId);

    default:
      throw appError_('UNKNOWN_ACTION', 'Acción no reconocida: ' + action);
  }
}

/* ============================================================================
 * 03. AUTENTICACIÓN (PIN 4-6 DÍGITOS + HMAC-SHA256 8H) Y AUTORIZACIÓN (RBAC)
 * ============================================================================ */

const AuthService = {
  login: function (payload) {
    const username = String(payload.username || '').trim().toLowerCase();
    const pin = String(payload.pin || '').trim();

    if (!username || !PIN_REGEX.test(pin)) {
      throw appError_('INVALID_CREDENTIALS', 'Usuario y PIN numérico (4 a 6 dígitos) son requeridos.');
    }

    const userRow = SheetRepo.findOne(SHEETS.USERS, function (r) {
      return String(r.username || '').trim().toLowerCase() === username;
    });

    if (!userRow || String(userRow.activo).toUpperCase() !== 'TRUE') {
      LogRepo.write(username, 'auth.login.failed', null, { reason: 'USER_NOT_FOUND_OR_INACTIVE' });
      throw appError_('INVALID_CREDENTIALS', 'Credenciales inválidas.');
    }

    // Verificar bloqueo por intentos fallidos
    const now = Date.now();
    const lockedUntil = userRow.locked_until ? new Date(userRow.locked_until).getTime() : 0;
    if (lockedUntil > now) {
      const minsLeft = Math.ceil((lockedUntil - now) / 60000);
      throw appError_('ACCOUNT_LOCKED', 'Cuenta bloqueada temporalmente. Intente en ' + minsLeft + ' min.');
    }

    const expectedHash = hashPin_(pin, String(userRow.salt || ''));
    if (expectedHash !== String(userRow.pin_hash || '')) {
      const attempts = Number(userRow.failed_attempts || 0) + 1;
      const lockDate = attempts >= MAX_LOGIN_ATTEMPTS
        ? new Date(now + LOCKOUT_MINUTES * 60000).toISOString()
        : '';

      withScriptLock_(function () {
        SheetRepo.updateRowByKey(SHEETS.USERS, 'user_id', userRow.user_id, {
          failed_attempts: attempts,
          locked_until: lockDate
        });
      });

      LogRepo.write(userRow.user_id, 'auth.login.failed', null, { attempts: attempts, locked: Boolean(lockDate) });
      throw appError_('INVALID_CREDENTIALS', 'PIN incorrecto. Intentos restantes: ' + Math.max(0, MAX_LOGIN_ATTEMPTS - attempts));
    }

    // Reset de intentos fallidos
    withScriptLock_(function () {
      SheetRepo.updateRowByKey(SHEETS.USERS, 'user_id', userRow.user_id, {
        failed_attempts: 0,
        locked_until: '',
        last_login: new Date().toISOString()
      });
    });

    const exp = now + TOKEN_TTL_MS;
    const roleNormalized = String(userRow.role || '').toLowerCase().trim();
    const tokenPayload = {
      userId: userRow.user_id,
      username: userRow.username,
      nombre: userRow.nombre,
      role: roleNormalized,
      iat: now,
      exp: exp
    };
    const token = signToken_(tokenPayload);

    LogRepo.write(userRow.user_id, 'auth.login.ok', null, { role: roleNormalized });

    return {
      token: token,
      expiresAt: new Date(exp).toISOString(),
      user: {
        userId: userRow.user_id,
        username: userRow.username,
        nombre: userRow.nombre,
        role: roleNormalized,
        permissions: PERMISSIONS[roleNormalized] || [],
        canViewAmounts: Authz.canViewAmounts(roleNormalized),
        canChangePin: Authz.canChangePin(roleNormalized)
      }
    };
  },

  /**
   * Cambio de PIN autorizado para Manuel (owner), Rocío (finanzas) y Cristian (admin_tech).
   * Bloqueado en servidor para Daniela (asistente) vía PERMISSIONS.
   * Payload: { currentPin?: string, newPin: string, targetUserId?: string }
   */
  changePin: function (payload, session) {
    const newPin = String(payload.newPin || payload.new_pin || '').trim();
    const currentPin = String(payload.currentPin || payload.current_pin || '').trim();
    const targetUserId = String(payload.targetUserId || payload.user_id || session.userId).trim();

    if (!PIN_REGEX.test(newPin)) {
      throw appError_('VALIDATION_ERROR', 'El nuevo PIN debe tener entre 4 y 6 dígitos numéricos.');
    }

    // Solo admin_tech u owner pueden cambiar el PIN de otro usuario
    const isSelf = targetUserId === session.userId;
    if (!isSelf && session.role !== 'admin_tech' && session.role !== 'owner') {
      throw appError_('FORBIDDEN', 'Solo admin_tech u owner pueden restablecer el PIN de otro usuario.');
    }

    const userRow = SheetRepo.findOne(SHEETS.USERS, function (r) {
      return String(r.user_id) === targetUserId;
    });
    if (!userRow) throw appError_('NOT_FOUND', 'Usuario no encontrado: ' + targetUserId);

    // Si se proporciona currentPin (autocambio), validarlo
    if (isSelf && currentPin) {
      const currentHash = hashPin_(currentPin, String(userRow.salt || ''));
      if (currentHash !== String(userRow.pin_hash || '')) {
        throw appError_('INVALID_CREDENTIALS', 'El PIN actual es incorrecto.');
      }
    }

    const newSalt = Utilities.getUuid().slice(0, 12);
    const newHash = hashPin_(newPin, newSalt);

    SheetRepo.updateRowByKey(SHEETS.USERS, 'user_id', targetUserId, {
      salt: newSalt,
      pin_hash: newHash,
      failed_attempts: 0,
      locked_until: ''
    });

    LogRepo.write(session.userId, 'auth.changePin', null, {
      target_user_id: targetUserId,
      self_change: isSelf
    });

    return {
      updated: true,
      userId: targetUserId,
      username: userRow.username
    };
  },

  verifyToken: function (token) {
    if (!token || typeof token !== 'string' || token.indexOf('.') === -1) {
      throw appError_('UNAUTHORIZED', 'Token de sesión ausente o malformado.');
    }
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw appError_('UNAUTHORIZED', 'Token inválido.');
    }
    const encodedBody = parts[0];
    const signature = parts[1];
    const expectedSig = computeHmacBase64_(encodedBody);

    if (!constantTimeEquals_(signature, expectedSig)) {
      throw appError_('UNAUTHORIZED', 'Firma de token inválida.');
    }

    const bodyJson = Utilities.newBlob(Utilities.base64DecodeWebSafe(encodedBody)).getDataAsString();
    const session = JSON.parse(bodyJson);

    if (!session.exp || Date.now() > Number(session.exp)) {
      throw appError_('TOKEN_EXPIRED', 'La sesión de 8 horas expiró. Inicie sesión nuevamente.');
    }
    return session;
  },

  me: function (session) {
    return {
      userId: session.userId,
      username: session.username,
      nombre: session.nombre,
      role: session.role,
      expiresAt: new Date(session.exp).toISOString(),
      permissions: PERMISSIONS[session.role] || [],
      canViewAmounts: Authz.canViewAmounts(session.role),
      canChangePin: Authz.canChangePin(session.role)
    };
  },

  logout: function (session) {
    LogRepo.write(session.userId, 'auth.logout', null, { role: session.role });
    return { loggedOut: true };
  }
};

const Authz = {
  assertAllowed: function (role, action) {
    const normRole = String(role || '').toLowerCase();
    const allowed = PERMISSIONS[normRole] || [];
    if (allowed.indexOf(action) === -1) {
      throw appError_('FORBIDDEN', 'El rol "' + role + '" no tiene permiso para ejecutar "' + action + '".');
    }
  },

  canViewAmounts: function (role) {
    const normRole = String(role || '').toLowerCase();
    if (normRole === 'owner' || normRole === 'finanzas' || normRole === 'ventas' || normRole === 'asistente') return true;
    if (normRole === 'admin_tech') return ADMIN_TECH_CAN_VIEW_AMOUNTS;
    return false;
  },

  canChangePin: function (role) {
    const normRole = String(role || '').toLowerCase();
    return (PERMISSIONS[normRole] || []).indexOf('auth.changePin') !== -1;
  }
};

/* ============================================================================
 * 04. MOTOR DE CÁLCULO DE PLANILLA (EL SALVADOR 2026 - SERVIDOR)
 * ============================================================================ */

const CalcEngine = {
  calcularEmpleado: function (emp, nov, cfg, totalActivos, fechaCalculo) {
    const salarioMensual = round2_(Number(emp.salario_mensual || 0));
    const diasLaborados = Number(nov.dias_laborados !== '' && nov.dias_laborados !== undefined ? nov.dias_laborados : cfg.dias_base_quincena);
    const hrsExtraDiurnas = Number(nov.horas_extra_diurnas || 0);
    const hrsExtraNocturnas = Number(nov.horas_extra_nocturnas || 0);
    const comisiones = round2_(Number(nov.comisiones_bonos || 0));
    const adelantos = round2_(Number(nov.adelantos || 0));
    const otrosDescuentos = round2_(Number(nov.otros_descuentos || 0));

    let salarioDevengado;
    if (!PRORRATEAR_DIAS_FALTANTES || diasLaborados >= cfg.dias_base_quincena) {
      salarioDevengado = round2_(salarioMensual / 2);
    } else {
      salarioDevengado = round2_((salarioMensual / cfg.dias_base_mes) * diasLaborados);
    }

    const valorHora = salarioMensual / cfg.dias_base_mes / cfg.horas_base_dia;
    const montoExtrasDiurnas = round2_(valorHora * hrsExtraDiurnas * (1 + cfg.recargo_extra_diurna));
    const montoExtrasNocturnas = round2_(valorHora * hrsExtraNocturnas * (1 + cfg.recargo_extra_nocturna));
    const horasExtraTotal = round2_(montoExtrasDiurnas + montoExtrasNocturnas);

    const bruto = round2_(salarioDevengado + horasExtraTotal + comisiones);

    // 1. ISSS: si aplica_isss !== 'No' (3% laboral con tope quincenal $500, 7.5% patronal)
    const aplicaIsss = String(emp.aplica_isss || 'Sí').toLowerCase().indexOf('s') === 0;
    const topeIsssQuincenal = round2_(cfg.tope_mensual_isss / 2);
    const baseIsss = Math.min(bruto, topeIsssQuincenal);
    const isssEmp = aplicaIsss ? round2_(baseIsss * cfg.tasa_isss_emp) : 0;

    // 2. AFP: si aplica_afp !== 'No' y afp !== 'Ninguna' (7.25% laboral, 8.75% patronal)
    const afpNombre = String(emp.afp || 'Confía').trim();
    const aplicaAfp = (emp.aplica_afp !== undefined)
      ? String(emp.aplica_afp).toLowerCase().indexOf('s') === 0
      : (afpNombre.toLowerCase() !== 'ninguna' && afpNombre !== 'No');
    const afpEmp = aplicaAfp ? round2_(bruto * cfg.tasa_afp_emp) : 0;

    // 3. RENTA (ISR): Tabla de ley quincenal, 10% servicios profesionales, o exento/0
    const rawRenta = String(emp.aplica_renta !== undefined ? emp.aplica_renta : 'Sí').trim();
    let isr = 0;
    let isrTramo = 'Exento';
    let baseRenta = 0;

    if (rawRenta.toLowerCase() === 'no' || rawRenta.toLowerCase() === 'exento') {
      isr = 0;
      isrTramo = 'Exento de ISR';
      baseRenta = 0;
    } else if (rawRenta === '10%' || rawRenta.indexOf('10') !== -1 || rawRenta.toLowerCase().indexOf('servicios') !== -1) {
      // 10% de renta directo sobre el total devengado (régimen servicios profesionales / sin ISSS-AFP)
      isr = round2_(bruto * 0.10);
      isrTramo = 'Retención 10% Serv. Prof.';
      baseRenta = bruto;
    } else {
      // Tabla general de ISR Quincenal El Salvador 2026
      baseRenta = round2_(Math.max(0, bruto - isssEmp - afpEmp));
      const isrCalc = CalcEngine.calcularISRQuincenal(baseRenta, cfg.tabla_isr_quincenal);
      isr = isrCalc.impuesto;
      isrTramo = isrCalc.tramo;
    }

    const totalDescuentos = round2_(isssEmp + afpEmp + isr + adelantos + otrosDescuentos);
    const liquido = round2_(bruto - totalDescuentos);

    const isssPat = aplicaIsss ? round2_(baseIsss * cfg.tasa_isss_pat) : 0;
    const afpPat = aplicaAfp ? round2_(bruto * cfg.tasa_afp_pat) : 0;
    const incafPat = (aplicaIsss || totalActivos >= cfg.min_empleados_incaf) ? round2_(bruto * cfg.tasa_incaf_pat) : 0;
    const totalCargasPat = round2_(isssPat + afpPat + incafPat);

    const refDate = fechaCalculo ? new Date(fechaCalculo) : new Date();
    const fechaIngreso = emp.fecha_ingreso ? new Date(emp.fecha_ingreso) : refDate;
    const antiguedadAnios = Math.max(0, round2_((refDate.getTime() - fechaIngreso.getTime()) / (365.25 * 86400000)));
    const diasAguinaldo = CalcEngine.obtenerDiasAguinaldo(antiguedadAnios, cfg.tabla_aguinaldo);

    const provAguinaldo = round2_(((salarioMensual / cfg.dias_base_mes) * diasAguinaldo) / 24);
    const provVacaciones = round2_(((salarioMensual / cfg.dias_base_mes) * 15 * (1 + cfg.recargo_vacaciones)) / 24);
    const provIndemnizacion = cfg.incluir_prov_indemnizacion ? round2_(salarioMensual / 24) : 0;
    const costoTotalEmpresa = round2_(bruto + totalCargasPat + provAguinaldo + provVacaciones + provIndemnizacion);

    return {
      salario_mensual: salarioMensual,
      dias_pagados: diasLaborados,
      salario_devengado: salarioDevengado,
      horas_extra_monto: horasExtraTotal,
      comisiones_bonos: comisiones,
      bruto: bruto,
      isss_emp: isssEmp,
      afp_emp: afpEmp,
      base_renta: baseRenta,
      isr_tramo: isrCalc.tramo,
      isr: isr,
      adelantos: adelantos,
      otros_descuentos: otrosDescuentos,
      concepto_descuento: String(nov.concepto_descuento || ''),
      total_descuentos: totalDescuentos,
      liquido: liquido,
      isss_pat: isssPat,
      afp_pat: afpPat,
      incaf_pat: incafPat,
      total_cargas_pat: totalCargasPat,
      antiguedad_anios: antiguedadAnios,
      dias_aguinaldo: diasAguinaldo,
      prov_aguinaldo: provAguinaldo,
      prov_vacaciones: provVacaciones,
      prov_indemnizacion: provIndemnizacion,
      costo_total_empresa: costoTotalEmpresa
    };
  },

  calcularISRQuincenal: function (baseRenta, tabla) {
    if (baseRenta <= 0) return { tramo: 'I TRAMO', impuesto: 0 };
    for (let i = 0; i < tabla.length; i++) {
      const t = tabla[i];
      if (baseRenta >= t.desde && baseRenta <= t.hasta) {
        if (t.pct === 0) return { tramo: t.tramo, impuesto: 0 };
        const imp = round2_(t.cuota_fija + (baseRenta - t.sobre_exceso) * t.pct);
        return { tramo: t.tramo, impuesto: imp };
      }
    }
    const last = tabla[tabla.length - 1];
    return {
      tramo: last.tramo,
      impuesto: round2_(last.cuota_fija + (baseRenta - last.sobre_exceso) * last.pct)
    };
  },

  obtenerDiasAguinaldo: function (anios, tablaAguinaldo) {
    let dias = 15;
    for (let i = 0; i < tablaAguinaldo.length; i++) {
      if (anios >= tablaAguinaldo[i].desde_anios) {
        dias = tablaAguinaldo[i].dias;
      }
    }
    return dias;
  },

  generarCodigoVerificacion: function (periodo, idEmpleado, liquido) {
    const base = [periodo, idEmpleado, Number(liquido).toFixed(2)].join('|');
    const sig = computeHmacHex_(base).substring(0, 4).toUpperCase();
    return 'PLN-' + periodo + '-' + String(idEmpleado).replace('-', '') + '-' + sig;
  }
};

/* ============================================================================
 * 05. SERVICIOS DE DOMINIO (CRUD COMPLETO _USERS, EMPLEADOS, PLANILLA, BOLETAS)
 * ============================================================================ */

const UserService = {
  /**
   * Lista usuarios de _USERS sin exponer salt ni pin_hash.
   */
  list: function (payload) {
    const soloActivos = payload && payload.solo_activos === true;
    return SheetRepo.getAll(SHEETS.USERS)
      .filter(function (u) {
        return !soloActivos || String(u.activo).toUpperCase() === 'TRUE';
      })
      .map(function (u) {
        return {
          user_id: u.user_id,
          username: u.username,
          nombre: u.nombre,
          role: u.role,
          activo: String(u.activo).toUpperCase() === 'TRUE',
          failed_attempts: Number(u.failed_attempts || 0),
          locked_until: u.locked_until || '',
          last_login: u.last_login || ''
        };
      });
  },

  create: function (payload, session) {
    const username = String(payload.username || '').trim().toLowerCase();
    const role = String(payload.role || '').trim();
    const pin = String(payload.pin || DEFAULT_INITIAL_PIN).trim();

    if (!username || !role) {
      throw appError_('VALIDATION_ERROR', 'username y role son obligatorios.');
    }
    if (!PERMISSIONS[role]) {
      throw appError_('VALIDATION_ERROR', 'Rol inválido: ' + role);
    }
    if (!PIN_REGEX.test(pin)) {
      throw appError_('VALIDATION_ERROR', 'El PIN debe tener entre 4 y 6 dígitos numéricos.');
    }

    const existingAll = SheetRepo.getAll(SHEETS.USERS);
    if (existingAll.some(function (u) { return String(u.username).toLowerCase() === username; })) {
      throw appError_('DUPLICATE_USER', 'Ya existe un usuario con username "' + username + '".');
    }

    const userId = String(payload.user_id || ('USR-' + String(existingAll.length + 1).padStart(2, '0'))).trim();
    const salt = Utilities.getUuid().slice(0, 12);
    const record = {
      user_id: userId,
      username: username,
      nombre: String(payload.nombre || username).trim(),
      role: role,
      salt: salt,
      pin_hash: hashPin_(pin, salt),
      activo: 'TRUE',
      failed_attempts: 0,
      locked_until: '',
      last_login: ''
    };

    SheetRepo.appendRow(SHEETS.USERS, record);
    LogRepo.write(session.userId, 'users.create', null, { user_id: userId, username: username, role: role });
    return { user_id: userId, username: username, nombre: record.nombre, role: role, activo: true };
  },

  update: function (payload, session) {
    const userId = String(payload.user_id || '').trim();
    if (!userId) throw appError_('VALIDATION_ERROR', 'user_id es obligatorio.');

    const before = SheetRepo.findOne(SHEETS.USERS, function (u) { return String(u.user_id) === userId; });
    if (!before) throw appError_('NOT_FOUND', 'Usuario no encontrado: ' + userId);

    const patch = {};
    if (payload.username !== undefined) patch.username = String(payload.username).trim().toLowerCase();
    if (payload.nombre !== undefined) patch.nombre = String(payload.nombre).trim();
    if (payload.role !== undefined) {
      if (!PERMISSIONS[payload.role]) throw appError_('VALIDATION_ERROR', 'Rol inválido: ' + payload.role);
      patch.role = String(payload.role).trim();
    }
    if (payload.activo !== undefined) {
      patch.activo = String(Boolean(payload.activo)).toUpperCase();
    }
    if (payload.unlock === true) {
      patch.failed_attempts = 0;
      patch.locked_until = '';
    }
    if (payload.pin !== undefined && String(payload.pin).trim() !== '') {
      const pinStr = String(payload.pin).trim();
      if (!PIN_REGEX.test(pinStr)) {
        throw appError_('VALIDATION_ERROR', 'El PIN debe tener entre 4 y 6 dígitos numéricos.');
      }
      const newSalt = Utilities.getUuid().slice(0, 12);
      patch.salt = newSalt;
      patch.pin_hash = hashPin_(pinStr, newSalt);
      patch.failed_attempts = 0;
      patch.locked_until = '';
    }

    const updated = SheetRepo.updateRowByKey(SHEETS.USERS, 'user_id', userId, patch);
    LogRepo.write(session.userId, 'users.update',
      { user_id: userId, role: before.role, activo: before.activo },
      { user_id: userId, role: updated.role, activo: updated.activo, pin_changed: Boolean(patch.pin_hash) }
    );
    return {
      user_id: updated.user_id,
      username: updated.username,
      nombre: updated.nombre,
      role: updated.role,
      activo: String(updated.activo).toUpperCase() === 'TRUE'
    };
  },

  upsert: function (payload, session) {
    const userId = String(payload.user_id || '').trim();
    const existing = userId ? SheetRepo.findOne(SHEETS.USERS, function (u) { return String(u.user_id) === userId; }) : null;
    if (existing) return UserService.update(payload, session);
    return UserService.create(payload, session);
  },

  /**
   * Baja lógica en _USERS (nunca borra filas para preservar auditoría en _LOG).
   */
  softDelete: function (payload, session) {
    const userId = String(payload.user_id || '').trim();
    if (!userId) throw appError_('VALIDATION_ERROR', 'user_id es obligatorio.');
    if (userId === session.userId) {
      throw appError_('FORBIDDEN', 'No puede desactivar su propia cuenta activa.');
    }
    const updated = SheetRepo.updateRowByKey(SHEETS.USERS, 'user_id', userId, {
      activo: 'FALSE',
      locked_until: ''
    });
    LogRepo.write(session.userId, 'users.delete', { activo: 'TRUE' }, { user_id: userId, activo: 'FALSE' });
    return { user_id: userId, username: updated.username, activo: false };
  }
};

const EmpleadoService = {
  list: function (payload, session) {
    const rows = SheetRepo.getAll(SHEETS.EMPLEADOS);
    const canSeeMoney = Authz.canViewAmounts(session.role);
    const filterEstado = payload && payload.estado ? String(payload.estado) : '';
    const filterTaller = payload && payload.centro_costo ? String(payload.centro_costo) : '';

    return rows
      .filter(function (r) {
        if (!r.id_empleado) return false;
        if (filterEstado && r.estado !== filterEstado) return false;
        if (filterTaller && r.centro_costo !== filterTaller) return false;
        return true;
      })
      .map(function (r) {
        if (canSeeMoney) return r;
        return {
          id_empleado: r.id_empleado,
          nombre_completo: r.nombre_completo,
          cargo: r.cargo,
          centro_costo: r.centro_costo,
          tipo_salario: r.tipo_salario,
          afp: r.afp,
          aplica_isss: r.aplica_isss,
          aplica_afp: r.aplica_afp,
          aplica_renta: r.aplica_renta,
          estado: r.estado,
          fecha_ingreso: r.fecha_ingreso,
          salario_mensual: null,
          dui: maskDui_(r.dui),
          banco: r.banco,
          num_cuenta: r.num_cuenta ? '••••' : ''
        };
      });
  },

  create: function (payload, session) {
    if (!payload.nombre_completo) throw appError_('VALIDATION_ERROR', 'nombre_completo es obligatorio.');
    const existing = SheetRepo.getAll(SHEETS.EMPLEADOS);
    const nextNum = existing.length + 1;
    const idEmp = payload.id_empleado || ('EMP-' + String(nextNum).padStart(3, '0'));

    if (existing.some(function (e) { return e.id_empleado === idEmp; })) {
      throw appError_('DUPLICATE_ID', 'Ya existe un empleado con id ' + idEmp);
    }

    const record = {
      id_empleado: idEmp,
      nombre_completo: String(payload.nombre_completo).trim(),
      dui: String(payload.dui || '').trim(),
      nit: String(payload.nit || '').trim(),
      num_isss: String(payload.num_isss || '').trim(),
      num_nup: String(payload.num_nup || '').trim(),
      fecha_ingreso: String(payload.fecha_ingreso || new Date().toISOString().slice(0, 10)),
      cargo: String(payload.cargo || ''),
      centro_costo: String(payload.centro_costo || 'Taller Central'),
      tipo_salario: String(payload.tipo_salario || 'Mensual'),
      salario_mensual: round2_(Number(payload.salario_mensual || 408.80)),
      afp: String(payload.afp || 'Confía'),
      aplica_isss: String(payload.aplica_isss !== undefined ? payload.aplica_isss : 'Sí'),
      aplica_afp: String(payload.aplica_afp !== undefined ? payload.aplica_afp : (payload.afp === 'Ninguna' ? 'No' : 'Sí')),
      aplica_renta: String(payload.aplica_renta !== undefined ? payload.aplica_renta : 'Sí'),
      estado: 'Activo',
      banco: String(payload.banco || 'Banco Agrícola'),
      num_cuenta: String(payload.num_cuenta || ''),
      updated_at: new Date().toISOString()
    };

    SheetRepo.appendRow(SHEETS.EMPLEADOS, record);
    LogRepo.write(session.userId, 'empleados.create', null, { id_empleado: idEmp, nombre: record.nombre_completo, cargo: record.cargo });
    return record;
  },

  update: function (payload, session) {
    const idEmp = String(payload.id_empleado || '').trim();
    if (!idEmp) throw appError_('VALIDATION_ERROR', 'id_empleado es obligatorio.');

    const before = SheetRepo.findOne(SHEETS.EMPLEADOS, function (r) { return r.id_empleado === idEmp; });
    if (!before) throw appError_('NOT_FOUND', 'Empleado no encontrado: ' + idEmp);

    const patch = Object.assign({}, payload, { updated_at: new Date().toISOString() });
    delete patch.id_empleado;
    if (patch.salario_mensual !== undefined) {
      patch.salario_mensual = round2_(Number(patch.salario_mensual));
    }

    const updated = SheetRepo.updateRowByKey(SHEETS.EMPLEADOS, 'id_empleado', idEmp, patch);
    LogRepo.write(session.userId, 'empleados.update', { id_empleado: idEmp, salario_antes: before.salario_mensual }, { id_empleado: idEmp, salario_despues: updated.salario_mensual });
    return updated;
  },

  baja: function (payload, session) {
    const idEmp = String(payload.id_empleado || '').trim();
    const motivo = String(payload.motivo || 'Baja administrativa').trim();
    if (!idEmp) throw appError_('VALIDATION_ERROR', 'id_empleado es obligatorio.');

    const updated = SheetRepo.updateRowByKey(SHEETS.EMPLEADOS, 'id_empleado', idEmp, {
      estado: 'Retirado',
      updated_at: new Date().toISOString()
    });
    LogRepo.write(session.userId, 'empleados.baja', { estado: 'Activo' }, { id_empleado: idEmp, estado: 'Retirado', motivo: motivo });
    return updated;
  }
};

const PeriodoService = {
  list: function (payload) {
    const rows = SheetRepo.getAll(SHEETS.PERIODOS);
    if (payload && payload.anio) {
      return rows.filter(function (r) { return String(r.periodo).indexOf(String(payload.anio)) === 0; });
    }
    return rows;
  },

  open: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    if (!/^\d{4}-\d{2}-Q[12]$/.test(periodo)) {
      throw appError_('VALIDATION_ERROR', 'Formato de periodo inválido. Use YYYY-MM-Q1 o YYYY-MM-Q2.');
    }
    const exists = SheetRepo.findOne(SHEETS.PERIODOS, function (r) { return r.periodo === periodo; });
    if (exists) throw appError_('DUPLICATE_PERIOD', 'El periodo ' + periodo + ' ya existe.');

    const record = {
      periodo: periodo,
      estado: 'Borrador',
      fecha_pago: String(payload.fecha_pago || ''),
      creado_por: session.userId,
      creado_en: new Date().toISOString(),
      aprobado_por: '',
      aprobado_en: '',
      cerrado_por: '',
      cerrado_en: '',
      snapshot_config_json: '',
      comentario: String(payload.comentario || '')
    };
    SheetRepo.appendRow(SHEETS.PERIODOS, record);
    LogRepo.write(session.userId, 'periodos.open', null, record);
    return record;
  },

  close: function (payload, session) {
    return PlanillaService.setEstado({ periodo: payload.periodo, estado: 'Cerrada', comentario: payload.comentario }, session);
  },

  reopen: function (payload, session) {
    if (!payload.comentario) {
      throw appError_('VALIDATION_ERROR', 'Reabrir un periodo cerrado requiere un comentario justificativo obligatorio.');
    }
    return PlanillaService.setEstado({ periodo: payload.periodo, estado: 'Borrador', comentario: payload.comentario }, session);
  }
};

const NovedadService = {
  list: function (payload) {
    const periodo = String(payload.periodo || '').trim();
    if (!periodo) throw appError_('VALIDATION_ERROR', 'periodo es obligatorio.');
    return SheetRepo.getAll(SHEETS.NOVEDADES).filter(function (r) { return r.periodo === periodo; });
  },

  upsert: function (payload, session) {
    return NovedadService.batchUpsert({ periodo: payload.periodo, items: [payload] }, session);
  },

  batchUpsert: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!periodo || items.length === 0) {
      throw appError_('VALIDATION_ERROR', 'periodo e items[] son obligatorios.');
    }

    const perRow = PeriodoService.list({}).find(function (p) { return p.periodo === periodo; });
    if (!perRow) throw appError_('NOT_FOUND', 'Periodo no encontrado: ' + periodo);
    if (perRow.estado !== 'Borrador') {
      throw appError_('PERIOD_LOCKED', 'Solo se pueden editar novedades en periodos en estado Borrador (actual: ' + perRow.estado + ').');
    }

    const saved = [];
    items.forEach(function (item) {
      const idEmp = String(item.id_empleado || '').trim();
      if (!idEmp) throw appError_('VALIDATION_ERROR', 'Falta id_empleado en novedad.');
      const llave = periodo + '|' + idEmp;
      const rec = {
        llave_periodo_emp: llave,
        periodo: periodo,
        id_empleado: idEmp,
        dias_laborados: Number(item.dias_laborados !== undefined ? item.dias_laborados : 15),
        dias_incapacidad: Number(item.dias_incapacidad || 0),
        dias_permiso: Number(item.dias_permiso || 0),
        dias_ausencia: Number(item.dias_ausencia || 0),
        horas_extra_diurnas: Number(item.horas_extra_diurnas || 0),
        horas_extra_nocturnas: Number(item.horas_extra_nocturnas || 0),
        comisiones_bonos: round2_(Number(item.comisiones_bonos || 0)),
        adelantos: round2_(Number(item.adelantos || 0)),
        otros_descuentos: round2_(Number(item.otros_descuentos || 0)),
        concepto_descuento: String(item.concepto_descuento || '').trim(),
        observaciones: String(item.observaciones || '').trim(),
        capturado_por: session.userId,
        updated_at: new Date().toISOString()
      };
      if (rec.otros_descuentos > 0 && !rec.concepto_descuento) {
        throw appError_('VALIDATION_ERROR', 'El empleado ' + idEmp + ' tiene otros_descuentos > 0 sin concepto_descuento.');
      }
      SheetRepo.upsertByKey(SHEETS.NOVEDADES, 'llave_periodo_emp', llave, rec);
      saved.push(rec);
    });

    LogRepo.write(session.userId, 'novedades.batch', null, { periodo: periodo, count: saved.length });
    return { periodo: periodo, count: saved.length, items: saved };
  },

  copiarAnterior: function (payload, session) {
    const origen = String(payload.periodo_origen || '').trim();
    const destino = String(payload.periodo_destino || '').trim();
    if (!origen || !destino) throw appError_('VALIDATION_ERROR', 'periodo_origen y periodo_destino son obligatorios.');
    const prev = NovedadService.list({ periodo: origen });
    const mapped = prev.map(function (r) {
      return {
        id_empleado: r.id_empleado,
        dias_laborados: 15,
        dias_incapacidad: 0,
        dias_permiso: 0,
        dias_ausencia: 0,
        horas_extra_diurnas: 0,
        horas_extra_nocturnas: 0,
        comisiones_bonos: 0,
        adelantos: 0,
        otros_descuentos: r.otros_descuentos,
        concepto_descuento: r.concepto_descuento,
        observaciones: ''
      };
    });
    return NovedadService.batchUpsert({ periodo: destino, items: mapped }, session);
  }
};

const PlanillaService = {
  calcular: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    if (!periodo) throw appError_('VALIDATION_ERROR', 'periodo es obligatorio.');

    const perRow = SheetRepo.findOne(SHEETS.PERIODOS, function (r) { return r.periodo === periodo; });
    if (!perRow) throw appError_('NOT_FOUND', 'Periodo no encontrado: ' + periodo);
    if (perRow.estado !== 'Borrador' && perRow.estado !== 'Calculada') {
      throw appError_('PERIOD_LOCKED', 'No se puede recalcular un periodo en estado ' + perRow.estado + '.');
    }

    const cfg = ConfigService.get();
    const empleados = SheetRepo.getAll(SHEETS.EMPLEADOS).filter(function (e) { return e.estado === 'Activo'; });
    const novedades = NovedadService.list({ periodo: periodo });
    const novMap = {};
    novedades.forEach(function (n) { novMap[n.id_empleado] = n; });

    const totalActivos = empleados.length;
    const calcRows = [];
    const patRows = [];
    const nowIso = new Date().toISOString();

    empleados.forEach(function (emp) {
      const nov = novMap[emp.id_empleado] || { dias_laborados: cfg.dias_base_quincena };
      const res = CalcEngine.calcularEmpleado(emp, nov, cfg, totalActivos, perRow.fecha_pago || nowIso);
      const llave = periodo + '|' + emp.id_empleado;
      const codigoVerif = CalcEngine.generarCodigoVerificacion(periodo, emp.id_empleado, res.liquido);

      calcRows.push({
        llave_periodo_emp: llave,
        periodo: periodo,
        id_empleado: emp.id_empleado,
        nombre_completo: emp.nombre_completo,
        centro_costo: emp.centro_costo,
        salario_mensual: res.salario_mensual,
        dias_pagados: res.dias_pagados,
        salario_devengado: res.salario_devengado,
        horas_extra_monto: res.horas_extra_monto,
        comisiones_bonos: res.comisiones_bonos,
        bruto: res.bruto,
        isss_emp: res.isss_emp,
        afp_emp: res.afp_emp,
        base_renta: res.base_renta,
        isr: res.isr,
        adelantos: res.adelantos,
        otros_descuentos: res.otros_descuentos,
        concepto_descuento: res.concepto_descuento,
        total_descuentos: res.total_descuentos,
        liquido: res.liquido,
        codigo_verificacion: codigoVerif,
        boleta_entregada: 'NO',
        boleta_entregada_en: '',
        boleta_entregada_por: '',
        calculado_en: nowIso
      });

      patRows.push({
        llave_periodo_emp: llave,
        periodo: periodo,
        id_empleado: emp.id_empleado,
        nombre_completo: emp.nombre_completo,
        centro_costo: emp.centro_costo,
        bruto: res.bruto,
        isss_pat: res.isss_pat,
        afp_pat: res.afp_pat,
        incaf_pat: res.incaf_pat,
        total_cargas_pat: res.total_cargas_pat,
        antiguedad_anios: res.antiguedad_anios,
        dias_aguinaldo: res.dias_aguinaldo,
        prov_aguinaldo: res.prov_aguinaldo,
        prov_vacaciones: res.prov_vacaciones,
        prov_indemnizacion: res.prov_indemnizacion,
        costo_total_empresa: res.costo_total_empresa
      });
    });

    SheetRepo.replacePeriodRows(SHEETS.CALCULO, periodo, calcRows);
    SheetRepo.replacePeriodRows(SHEETS.PATRONAL, periodo, patRows);

    SheetRepo.updateRowByKey(SHEETS.PERIODOS, 'periodo', periodo, {
      estado: 'Calculada',
      snapshot_config_json: JSON.stringify(cfg)
    });

    LogRepo.write(session.userId, 'planilla.calcular', null, { periodo: periodo, empleados: calcRows.length });
    return PlanillaService.get({ periodo: periodo }, session);
  },

  get: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    if (!periodo) throw appError_('VALIDATION_ERROR', 'periodo es obligatorio.');

    const perRow = SheetRepo.findOne(SHEETS.PERIODOS, function (r) { return r.periodo === periodo; });
    if (!perRow) throw appError_('NOT_FOUND', 'Periodo no encontrado: ' + periodo);

    const rows = SheetRepo.getAll(SHEETS.CALCULO).filter(function (r) { return r.periodo === periodo; });
    const patRows = SheetRepo.getAll(SHEETS.PATRONAL).filter(function (r) { return r.periodo === periodo; });

    const totales = {
      empleados: rows.length,
      bruto: round2_(sumBy_(rows, 'bruto')),
      isss_emp: round2_(sumBy_(rows, 'isss_emp')),
      afp_emp: round2_(sumBy_(rows, 'afp_emp')),
      isr: round2_(sumBy_(rows, 'isr')),
      adelantos: round2_(sumBy_(rows, 'adelantos')),
      otros_descuentos: round2_(sumBy_(rows, 'otros_descuentos')),
      total_descuentos: round2_(sumBy_(rows, 'total_descuentos')),
      liquido: round2_(sumBy_(rows, 'liquido')),
      isss_pat: round2_(sumBy_(patRows, 'isss_pat')),
      afp_pat: round2_(sumBy_(patRows, 'afp_pat')),
      incaf_pat: round2_(sumBy_(patRows, 'incaf_pat')),
      total_cargas_pat: round2_(sumBy_(patRows, 'total_cargas_pat')),
      costo_total_empresa: round2_(sumBy_(patRows, 'costo_total_empresa'))
    };

    const controles = ControlesService.get({ periodo: periodo });
    return {
      periodo: perRow,
      totales: totales,
      controles: controles,
      detalle: rows,
      patronal: patRows
    };
  },

  setEstado: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    const nuevoEstado = String(payload.estado || '').trim();
    const comentario = String(payload.comentario || '').trim();

    if (ESTADOS_PERIODO.indexOf(nuevoEstado) === -1) {
      throw appError_('VALIDATION_ERROR', 'Estado inválido: ' + nuevoEstado);
    }

    const perRow = SheetRepo.findOne(SHEETS.PERIODOS, function (r) { return r.periodo === periodo; });
    if (!perRow) throw appError_('NOT_FOUND', 'Periodo no encontrado: ' + periodo);

    const key = perRow.estado + '->' + nuevoEstado;
    const allowedRoles = TRANSICIONES_ESTADO[key];
    if (!allowedRoles || allowedRoles.indexOf(session.role) === -1) {
      throw appError_('INVALID_TRANSITION', 'Transición "' + key + '" no permitida para el rol "' + session.role + '".');
    }

    if (nuevoEstado === 'Aprobada') {
      const ctrl = ControlesService.get({ periodo: periodo });
      if (!ctrl.todoOk) {
        throw appError_('CONTROLS_FAILED', 'No se puede aprobar: existen controles de auditoría pendientes de resolver.');
      }
    }

    const patch = { estado: nuevoEstado, comentario: comentario };
    const nowIso = new Date().toISOString();
    if (nuevoEstado === 'Aprobada') {
      patch.aprobado_por = session.userId;
      patch.aprobado_en = nowIso;
    } else if (nuevoEstado === 'Cerrada') {
      patch.cerrado_por = session.userId;
      patch.cerrado_en = nowIso;
    }

    const updated = SheetRepo.updateRowByKey(SHEETS.PERIODOS, 'periodo', periodo, patch);
    LogRepo.write(session.userId, 'planilla.setEstado', { estado: perRow.estado }, { periodo: periodo, estado: nuevoEstado, comentario: comentario });

    if (nuevoEstado === 'Cerrada') {
      BackupService.runBackup('CIERRE_' + periodo);
    }

    return updated;
  }
};

const BoletaService = {
  getData: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    const ids = Array.isArray(payload.ids) ? payload.ids : [];
    if (!periodo) throw appError_('VALIDATION_ERROR', 'periodo es obligatorio.');

    const perRow = SheetRepo.findOne(SHEETS.PERIODOS, function (r) { return r.periodo === periodo; });
    if (!perRow) throw appError_('NOT_FOUND', 'Periodo no encontrado: ' + periodo);

    const estadosBoletaAsistente = ['Aprobada', 'Pagada', 'Cerrada'];
    if (session.role === 'asistente' && estadosBoletaAsistente.indexOf(perRow.estado) === -1) {
      throw appError_('FORBIDDEN', 'Las boletas solo pueden generarse por asistente cuando el periodo esté Aprobado.');
    }

    const empMap = {};
    SheetRepo.getAll(SHEETS.EMPLEADOS).forEach(function (e) { empMap[e.id_empleado] = e; });

    let calcRows = SheetRepo.getAll(SHEETS.CALCULO).filter(function (r) { return r.periodo === periodo; });
    if (ids.length > 0) {
      calcRows = calcRows.filter(function (r) { return ids.indexOf(r.id_empleado) !== -1; });
    }

    return calcRows.map(function (c) {
      const emp = empMap[c.id_empleado] || {};
      return {
        empresa: COMPANY_NAME,
        periodo: periodo,
        estado_periodo: perRow.estado,
        fecha_pago: perRow.fecha_pago || '',
        id_empleado: c.id_empleado,
        nombre_completo: c.nombre_completo,
        dui_parcial: maskDui_(emp.dui),
        num_isss: emp.num_isss || '',
        num_nup: emp.num_nup || '',
        afp: emp.afp || '',
        cargo: emp.cargo || '',
        centro_costo: c.centro_costo,
        dias_pagados: Number(c.dias_pagados),
        ingresos: {
          salario_devengado: Number(c.salario_devengado),
          horas_extra: Number(c.horas_extra_monto),
          comisiones_bonos: Number(c.comisiones_bonos),
          total_bruto: Number(c.bruto)
        },
        descuentos: {
          isss: Number(c.isss_emp),
          afp: Number(c.afp_emp),
          isr: Number(c.isr),
          adelantos: Number(c.adelantos),
          otros: Number(c.otros_descuentos),
          concepto_otros: c.concepto_descuento || '',
          total_descuentos: Number(c.total_descuentos)
        },
        liquido: Number(c.liquido),
        liquido_en_letras: numeroALetrasUSD_(Number(c.liquido)),
        firma_empresa: LEGAL_SIGNER_NAME,
        codigo_verificacion: c.codigo_verificacion,
        boleta_entregada: c.boleta_entregada === 'SI',
        boleta_entregada_en: c.boleta_entregada_en || ''
      };
    });
  },

  marcarEntregada: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    const idEmp = String(payload.id_empleado || '').trim();
    if (!periodo || !idEmp) throw appError_('VALIDATION_ERROR', 'periodo e id_empleado son obligatorios.');

    const llave = periodo + '|' + idEmp;
    const nowIso = new Date().toISOString();
    const updated = SheetRepo.updateRowByKey(SHEETS.CALCULO, 'llave_periodo_emp', llave, {
      boleta_entregada: 'SI',
      boleta_entregada_en: nowIso,
      boleta_entregada_por: session.userId
    });
    LogRepo.write(session.userId, 'boletas.marcarEntregada', null, { llave: llave, entregada_en: nowIso });
    return updated;
  }
};

const ControlesService = {
  get: function (payload) {
    const periodo = String(payload.periodo || '').trim();
    const cfg = ConfigService.get();
    const activos = SheetRepo.getAll(SHEETS.EMPLEADOS).filter(function (e) { return e.estado === 'Activo'; });
    const novs = SheetRepo.getAll(SHEETS.NOVEDADES).filter(function (n) { return n.periodo === periodo; });
    const calcs = SheetRepo.getAll(SHEETS.CALCULO).filter(function (c) { return c.periodo === periodo; });
    const pats = SheetRepo.getAll(SHEETS.PATRONAL).filter(function (p) { return p.periodo === periodo; });

    const sumBruto = round2_(sumBy_(calcs, 'bruto'));
    const sumDesc = round2_(sumBy_(calcs, 'total_descuentos'));
    const sumLiq = round2_(sumBy_(calcs, 'liquido'));
    const cuadrePlanilla = round2_(sumLiq + sumDesc - sumBruto);

    const novIds = {};
    novs.forEach(function (n) { novIds[n.id_empleado] = true; });
    const sinNovedades = activos.filter(function (e) { return !novIds[e.id_empleado]; }).map(function (e) { return e.id_empleado; });

    const bajoMinimo = activos.filter(function (e) { return Number(e.salario_mensual) < cfg.salario_minimo_legal; }).map(function (e) { return e.id_empleado; });
    const sinConcepto = novs.filter(function (n) { return Number(n.otros_descuentos) > 0 && !String(n.concepto_descuento || '').trim(); }).map(function (n) { return n.id_empleado; });

    const totalIsssPlanilla = round2_(sumBy_(calcs, 'isss_emp') + sumBy_(pats, 'isss_pat'));
    const totalAfpPlanilla = round2_(sumBy_(calcs, 'afp_emp') + sumBy_(pats, 'afp_pat'));
    const totalIncaf = round2_(sumBy_(pats, 'incaf_pat'));
    const totalIsr = round2_(sumBy_(calcs, 'isr'));

    const checks = [
      { id: 1, nombre: 'Cuadre general (Líquido + Descuentos - Bruto)', valor: cuadrePlanilla, esperado: 0, ok: cuadrePlanilla === 0 },
      { id: 2, nombre: 'Empleados activos sin novedades', valor: sinNovedades.length, esperado: 0, ok: sinNovedades.length === 0, detalle: sinNovedades },
      { id: 3, nombre: 'Salarios por debajo del mínimo legal ($' + cfg.salario_minimo_legal.toFixed(2) + ')', valor: bajoMinimo.length, esperado: 0, ok: bajoMinimo.length === 0, detalle: bajoMinimo },
      { id: 4, nombre: 'Otros descuentos sin concepto', valor: sinConcepto.length, esperado: 0, ok: sinConcepto.length === 0, detalle: sinConcepto }
    ];

    return {
      periodo: periodo,
      todoOk: checks.every(function (c) { return c.ok; }),
      checks: checks,
      resumenPrevisional: {
        isss_total: totalIsssPlanilla,
        afp_total: totalAfpPlanilla,
        incaf_total: totalIncaf,
        isr_total: totalIsr
      }
    };
  }
};

const DashboardService = {
  get: function (payload, session) {
    const periodo = String(payload.periodo || '').trim();
    const role = session.role;
    const activos = SheetRepo.getAll(SHEETS.EMPLEADOS).filter(function (e) { return e.estado === 'Activo'; });
    const novs = SheetRepo.getAll(SHEETS.NOVEDADES).filter(function (n) { return n.periodo === periodo; });

    if (role === 'admin_tech' && !ADMIN_TECH_CAN_VIEW_AMOUNTS) {
      return {
        vista: 'tecnico',
        periodo: periodo,
        empleados_activos: activos.length,
        novedades_capturadas: novs.length,
        ultimos_logs: LogRepo.list({ limit: 15 })
      };
    }

    if (role === 'asistente') {
      const novIds = {};
      novs.forEach(function (n) { novIds[n.id_empleado] = true; });
      return {
        vista: 'operativo',
        periodo: periodo,
        empleados_activos: activos.length,
        novedades_capturadas: novs.length,
        pendientes_captura: activos.filter(function (e) { return !novIds[e.id_empleado]; }).map(function (e) {
          return { id_empleado: e.id_empleado, nombre_completo: e.nombre_completo, centro_costo: e.centro_costo };
        }),
        ausentismo_dias: sumBy_(novs, 'dias_ausencia') + sumBy_(novs, 'dias_incapacidad') + sumBy_(novs, 'dias_permiso')
      };
    }

    const calcs = SheetRepo.getAll(SHEETS.CALCULO).filter(function (c) { return c.periodo === periodo; });
    const pats = SheetRepo.getAll(SHEETS.PATRONAL).filter(function (p) { return p.periodo === periodo; });

    const bruto = round2_(sumBy_(calcs, 'bruto'));
    const liquido = round2_(sumBy_(calcs, 'liquido'));
    const cargasPat = round2_(sumBy_(pats, 'total_cargas_pat'));
    const pasivos = round2_(sumBy_(pats, 'prov_aguinaldo') + sumBy_(pats, 'prov_vacaciones') + sumBy_(pats, 'prov_indemnizacion'));
    const costoTotal = round2_(sumBy_(pats, 'costo_total_empresa'));
    const cajaRequerida = round2_(liquido + sumBy_(calcs, 'isss_emp') + sumBy_(pats, 'isss_pat') + sumBy_(calcs, 'afp_emp') + sumBy_(pats, 'afp_pat') + sumBy_(pats, 'incaf_pat') + sumBy_(calcs, 'isr'));

    const porTaller = {};
    pats.forEach(function (p) {
      const t = p.centro_costo || 'Sin Taller';
      porTaller[t] = round2_((porTaller[t] || 0) + Number(p.costo_total_empresa || 0));
    });

    return {
      vista: role === 'owner' ? 'ejecutivo' : 'completo',
      periodo: periodo,
      kpis: {
        costo_laboral_total: costoTotal,
        total_bruto: bruto,
        total_liquido: liquido,
        cargas_patronales: cargasPat,
        pasivos_quincena: pasivos,
        caja_requerida: cajaRequerida,
        horas_extra_monto: round2_(sumBy_(calcs, 'horas_extra_monto'))
      },
      costo_por_taller: porTaller,
      controles: ControlesService.get({ periodo: periodo })
    };
  }
};

const ConfigService = {
  get: function () {
    const props = PropertiesService.getScriptProperties();
    const raw = props.getProperty('PLN_CONFIG_JSON');
    if (raw) return JSON.parse(raw);
    return DEFAULT_CONFIG_2026_SV_;
  },

  set: function (payload, session) {
    if (!payload.confirmado) {
      throw appError_('CONFIRMATION_REQUIRED', 'Modificar parámetros legales requiere confirmación explícita (confirmado: true).');
    }
    const before = ConfigService.get();
    const next = Object.assign({}, before, payload.config || {});
    PropertiesService.getScriptProperties().setProperty('PLN_CONFIG_JSON', JSON.stringify(next));
    LogRepo.write(session.userId, 'config.set', before, next);
    return next;
  }
};

const ExportService = {
  bancario: function (payload) {
    const periodo = String(payload.periodo || '').trim();
    const empMap = {};
    SheetRepo.getAll(SHEETS.EMPLEADOS).forEach(function (e) { empMap[e.id_empleado] = e; });
    const rows = SheetRepo.getAll(SHEETS.CALCULO).filter(function (c) { return c.periodo === periodo; });
    return rows.map(function (c) {
      const e = empMap[c.id_empleado] || {};
      return {
        id_empleado: c.id_empleado,
        nombre_completo: c.nombre_completo,
        dui: e.dui || '',
        banco: e.banco || '',
        num_cuenta: e.num_cuenta || '',
        liquido_pagar: Number(c.liquido)
      };
    });
  },

  previsional: function (payload) {
    const periodo = String(payload.periodo || '').trim();
    const empMap = {};
    SheetRepo.getAll(SHEETS.EMPLEADOS).forEach(function (e) { empMap[e.id_empleado] = e; });
    const patMap = {};
    SheetRepo.getAll(SHEETS.PATRONAL).filter(function (p) { return p.periodo === periodo; }).forEach(function (p) { patMap[p.id_empleado] = p; });

    return SheetRepo.getAll(SHEETS.CALCULO)
      .filter(function (c) { return c.periodo === periodo; })
      .map(function (c) {
        const e = empMap[c.id_empleado] || {};
        const p = patMap[c.id_empleado] || {};
        return {
          id_empleado: c.id_empleado,
          nombre_completo: c.nombre_completo,
          dui: e.dui || '',
          num_isss: e.num_isss || '',
          num_nup: e.num_nup || '',
          afp: e.afp || '',
          dias_pagados: Number(c.dias_pagados),
          salario_devengado: Number(c.bruto),
          isss_emp: Number(c.isss_emp),
          isss_pat: Number(p.isss_pat || 0),
          afp_emp: Number(c.afp_emp),
          afp_pat: Number(p.afp_pat || 0),
          incaf_pat: Number(p.incaf_pat || 0)
        };
      });
  }
};

/* ============================================================================
 * 06. RESPALDOS AUTOMÁTICOS (TRIGGER DIARIO Y CIERRE DE QUINCENA)
 * ============================================================================ */

const BackupService = {
  runBackup: function (tag) {
    const folderId = PropertiesService.getScriptProperties().getProperty('BACKUP_FOLDER_ID');
    if (!folderId) {
      return { skipped: true, reason: 'BACKUP_FOLDER_ID no configurado en ScriptProperties.' };
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const file = DriveApp.getFileById(ss.getId());
    const folder = DriveApp.getFolderById(folderId);
    const stamp = Utilities.formatDate(new Date(), 'America/El_Salvador', 'yyyyMMdd_HHmm');
    const copyName = ss.getName() + '_BACKUP_' + tag + '_' + stamp;
    const copy = file.makeCopy(copyName, folder);
    LogRepo.write('SYSTEM', 'backup.created', null, { fileId: copy.getId(), name: copyName });
    return { ok: true, fileId: copy.getId(), name: copyName };
  }
};

function triggerRespaldoDiario() {
  BackupService.runBackup('DIARIO');
}

/* ============================================================================
 * 07. REPOSITORY PATTERN (GOOGLE SHEETS) + _TXN + _LOG
 * ============================================================================ */

const SheetRepo = {
  getSheet: function (name) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(name);
    if (!sh) throw appError_('MISSING_SHEET', 'No existe la hoja "' + name + '". Ejecute setupPlanillaWorkbook().');
    return sh;
  },

  getAll: function (name) {
    const sh = SheetRepo.getSheet(name);
    const values = sh.getDataRange().getValues();
    if (values.length < 2) return [];
    const headers = values[0].map(String);
    const out = [];
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (row.every(function (v) { return v === '' || v === null; })) continue;
      const obj = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = row[c];
      }
      // Si es hoja EMPLEADOS, inyectar también las propiedades canónicas para compatibilidad total con Excel/Sheets
      if (name === SHEETS.EMPLEADOS) {
        obj.id_empleado = String(obj.id_empleado || obj['ID'] || obj['id'] || '').trim();
        obj.nombre_completo = String(obj.nombre_completo || obj['Nombre completo'] || obj['Nombre'] || '').trim();
        obj.dui = String(obj.dui || obj['DUI'] || '').trim();
        obj.nit = String(obj.nit || obj['NIT'] || '').trim();
        obj.num_isss = String(obj.num_isss || obj['N.º ISSS'] || obj['ISSS'] || '').trim();
        obj.num_nup = String(obj.num_nup || obj['N.º NUP (AFP)'] || obj['NUP'] || '').trim();
        obj.fecha_ingreso = obj.fecha_ingreso || obj['Fecha de ingreso'] || '';
        obj.cargo = String(obj.cargo || obj['Cargo'] || '').trim();
        obj.centro_costo = String(obj.centro_costo || obj['Centro de costo'] || 'Taller Central').trim();
        obj.tipo_salario = String(obj.tipo_salario || obj['Tipo de salario'] || 'Mensual').trim();
        obj.salario_mensual = Number(obj.salario_mensual !== undefined ? obj.salario_mensual : (obj['Salario mensual pactado'] !== undefined ? obj['Salario mensual pactado'] : 0));
        obj.afp = String(obj.afp || obj['AFP'] || 'Confía').trim();
        obj.aplica_isss = String(obj.aplica_isss || obj['Aplica ISSS'] || 'Sí').trim();
        obj.aplica_afp = String(obj.aplica_afp || obj['Aplica AFP'] || (obj.afp === 'Ninguna' ? 'No' : 'Sí')).trim();
        obj.aplica_renta = String(obj.aplica_renta || obj['Aplica Renta'] || 'Sí').trim();
        obj.estado = String(obj.estado || obj['Estado'] || 'Activo').trim();
        obj.banco = String(obj.banco || obj['Banco'] || '').trim();
        obj.num_cuenta = String(obj.num_cuenta || obj['N.º cuenta'] || '').trim();
      }
      out.push(obj);
    }
    return out;
  },

  findOne: function (name, predicate) {
    const rows = SheetRepo.getAll(name);
    for (let i = 0; i < rows.length; i++) {
      if (predicate(rows[i])) return rows[i];
    }
    return null;
  },

  appendRow: function (name, obj) {
    const sh = SheetRepo.getSheet(name);
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const row = headers.map(function (h) {
      if (obj[h] !== undefined) return obj[h];
      const hNorm = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (hNorm === 'nombrecompleto' || hNorm === 'nombre') return obj.nombre_completo || '';
      if (hNorm === 'salariomensualpactado' || hNorm === 'salariomensual' || hNorm === 'salariobase') return obj.salario_mensual !== undefined ? obj.salario_mensual : '';
      if (hNorm === 'centrodecosto' || hNorm === 'departamento' || hNorm === 'taller') return obj.centro_costo || '';
      if (hNorm === 'tipodesalario') return obj.tipo_salario || 'Mensual';
      if (hNorm === 'aplicaisss' || hNorm === 'isss') return obj.aplica_isss || 'Sí';
      if (hNorm === 'aplicaafp') return obj.aplica_afp || 'Sí';
      if (hNorm === 'aplicarenta' || hNorm === 'renta') return obj.aplica_renta || 'Sí';
      if (hNorm === 'nisss' || hNorm === 'numisss') return obj.num_isss || '';
      if (hNorm === 'nnupafp' || hNorm === 'numnup' || hNorm === 'nup') return obj.num_nup || '';
      if (hNorm === 'fechadeingreso') return obj.fecha_ingreso || '';
      if (hNorm === 'ncuenta' || hNorm === 'numcuenta') return obj.num_cuenta || '';
      if (hNorm === 'estado') return obj.estado || 'Activo';
      if (hNorm === 'cargo') return obj.cargo || '';
      if (hNorm === 'banco') return obj.banco || '';
      if (hNorm === 'dui') return obj.dui || '';
      if (hNorm === 'nit') return obj.nit || '';
      if (hNorm === 'afp') return obj.afp || 'Confía';
      return '';
    });
    sh.appendRow(row);
    return obj;
  },

  updateRowByKey: function (name, keyField, keyVal, patch) {
    const sh = SheetRepo.getSheet(name);
    const data = sh.getDataRange().getValues();
    const headers = data[0].map(String);
    let keyIdx = headers.indexOf(keyField);
    if (keyIdx === -1) {
      const kNorm = keyField.toLowerCase().replace(/[^a-z0-9]/g, '');
      for (let c = 0; c < headers.length; c++) {
        if (headers[c].toLowerCase().replace(/[^a-z0-9]/g, '') === kNorm) {
          keyIdx = c;
          break;
        }
      }
    }
    if (keyIdx === -1) throw appError_('SCHEMA_ERROR', 'Columna llave no encontrada: ' + keyField);

    for (let r = 1; r < data.length; r++) {
      if (String(data[r][keyIdx]).trim() === String(keyVal).trim()) {
        const updatedObj = {};
        const newRow = headers.map(function (h, c) {
          let val = data[r][c];
          if (patch[h] !== undefined) {
            val = patch[h];
          } else {
            const hNorm = h.toLowerCase().replace(/[^a-z0-9]/g, '');
            if ((hNorm === 'nombrecompleto' || hNorm === 'nombre') && patch.nombre_completo !== undefined) val = patch.nombre_completo;
            else if ((hNorm === 'salariomensualpactado' || hNorm === 'salariomensual') && patch.salario_mensual !== undefined) val = patch.salario_mensual;
            else if ((hNorm === 'centrodecosto') && patch.centro_costo !== undefined) val = patch.centro_costo;
            else if ((hNorm === 'tipodesalario') && patch.tipo_salario !== undefined) val = patch.tipo_salario;
            else if ((hNorm === 'aplicaisss') && patch.aplica_isss !== undefined) val = patch.aplica_isss;
            else if ((hNorm === 'aplicaafp') && patch.aplica_afp !== undefined) val = patch.aplica_afp;
            else if ((hNorm === 'aplicarenta') && patch.aplica_renta !== undefined) val = patch.aplica_renta;
            else if ((hNorm === 'nisss' || hNorm === 'numisss') && patch.num_isss !== undefined) val = patch.num_isss;
            else if ((hNorm === 'nnupafp' || hNorm === 'numnup') && patch.num_nup !== undefined) val = patch.num_nup;
            else if ((hNorm === 'fechadeingreso') && patch.fecha_ingreso !== undefined) val = patch.fecha_ingreso;
            else if ((hNorm === 'ncuenta' || hNorm === 'numcuenta') && patch.num_cuenta !== undefined) val = patch.num_cuenta;
            else if (hNorm === 'estado' && patch.estado !== undefined) val = patch.estado;
            else if (hNorm === 'cargo' && patch.cargo !== undefined) val = patch.cargo;
            else if (hNorm === 'banco' && patch.banco !== undefined) val = patch.banco;
            else if (hNorm === 'dui' && patch.dui !== undefined) val = patch.dui;
            else if (hNorm === 'nit' && patch.nit !== undefined) val = patch.nit;
            else if (hNorm === 'afp' && patch.afp !== undefined) val = patch.afp;
          }
          updatedObj[h] = val;
          return val;
        });
        sh.getRange(r + 1, 1, 1, headers.length).setValues([newRow]);
        return updatedObj;
      }
    }
    throw appError_('NOT_FOUND', 'Registro no encontrado en ' + name + ' para ' + keyField + '=' + keyVal);
  },

  upsertByKey: function (name, keyField, keyVal, obj) {
    const existing = SheetRepo.findOne(name, function (r) { return String(r[keyField]) === String(keyVal); });
    if (existing) return SheetRepo.updateRowByKey(name, keyField, keyVal, obj);
    return SheetRepo.appendRow(name, obj);
  },

  replacePeriodRows: function (name, periodo, newRows) {
    const sh = SheetRepo.getSheet(name);
    const data = sh.getDataRange().getValues();
    const headers = data[0].map(String);
    const perIdx = headers.indexOf('periodo');

    const kept = [headers];
    for (let r = 1; r < data.length; r++) {
      if (String(data[r][perIdx]) !== String(periodo)) {
        kept.push(data[r]);
      }
    }
    newRows.forEach(function (obj) {
      kept.push(headers.map(function (h) { return obj[h] !== undefined ? obj[h] : ''; }));
    });

    sh.clearContents();
    sh.getRange(1, 1, kept.length, headers.length).setValues(kept);
  }
};

const TxnRepo = {
  findByRequestId: function (requestId) {
    const row = SheetRepo.findOne(SHEETS.TXN, function (r) { return String(r.request_id) === String(requestId); });
    if (!row || !row.response_json) return null;
    try { return JSON.parse(row.response_json); } catch (e) { return null; }
  },

  record: function (requestId, action, userId, responseObj) {
    SheetRepo.appendRow(SHEETS.TXN, {
      request_id: requestId,
      action: action,
      user_id: userId,
      created_at: new Date().toISOString(),
      response_json: JSON.stringify(responseObj).slice(0, 45000)
    });
  }
};

const LogRepo = {
  write: function (userId, action, beforeObj, afterObj) {
    try {
      SheetRepo.appendRow(SHEETS.LOG, {
        log_id: Utilities.getUuid().slice(0, 12),
        timestamp: new Date().toISOString(),
        user_id: userId,
        action: action,
        before_json: beforeObj ? JSON.stringify(beforeObj).slice(0, 10000) : '',
        after_json: afterObj ? JSON.stringify(afterObj).slice(0, 10000) : ''
      });
    } catch (e) {
      // No bloquear operación si falla log secundario
    }
  },

  list: function (payload) {
    const limit = Number((payload && payload.limit) || 100);
    const rows = SheetRepo.getAll(SHEETS.LOG);
    return rows.slice(-limit).reverse();
  }
};

/* ============================================================================
 * 08. PARÁMETROS POR DEFECTO 2026 (EL SALVADOR) Y UTILIDADES CRIPTOGRÁFICAS
 * ============================================================================ */

const DEFAULT_CONFIG_2026_SV_ = {
  tasa_isss_emp: 0.03,
  tasa_isss_pat: 0.075,
  tope_mensual_isss: 1000.00,
  tasa_afp_emp: 0.0725,
  tasa_afp_pat: 0.0875,
  tasa_incaf_pat: 0.01,
  min_empleados_incaf: 10,
  recargo_extra_diurna: 1.00,
  recargo_extra_nocturna: 1.50,
  dias_base_mes: 30,
  dias_base_quincena: 15,
  horas_base_dia: 8,
  salario_minimo_legal: 408.80,
  recargo_vacaciones: 0.30,
  incluir_prov_indemnizacion: true,
  tabla_isr_quincenal: [
    { tramo: 'I TRAMO', desde: 0.00, hasta: 275.00, pct: 0.00, sobre_exceso: 0.00, cuota_fija: 0.00 },
    { tramo: 'II TRAMO', desde: 275.01, hasta: 447.62, pct: 0.10, sobre_exceso: 275.00, cuota_fija: 8.83 },
    { tramo: 'III TRAMO', desde: 447.63, hasta: 1019.05, pct: 0.20, sobre_exceso: 447.62, cuota_fija: 30.00 },
    { tramo: 'IV TRAMO', desde: 1019.06, hasta: 9999999.99, pct: 0.30, sobre_exceso: 1019.05, cuota_fija: 144.28 }
  ],
  tabla_aguinaldo: [
    { desde_anios: 0, dias: 15 },
    { desde_anios: 3, dias: 19 },
    { desde_anios: 10, dias: 21 }
  ]
};

function getHmacSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('HMAC_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('HMAC_SECRET', secret);
  }
  return secret;
}

function signToken_(payloadObj) {
  const encoded = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  const sig = computeHmacBase64_(encoded);
  return encoded + '.' + sig;
}

function computeHmacBase64_(message) {
  const bytes = Utilities.computeHmacSha256Signature(message, getHmacSecret_());
  return Utilities.base64EncodeWebSafe(bytes);
}

function computeHmacHex_(message) {
  const bytes = Utilities.computeHmacSha256Signature(message, getHmacSecret_());
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function hashPin_(pin, salt) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pin);
  return raw.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function withScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_TIMEOUT_MS)) {
    throw appError_('LOCK_TIMEOUT', 'El servidor está procesando otra operación. Intente en unos segundos.');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function appError_(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function round2_(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function sumBy_(arr, key) {
  return arr.reduce(function (acc, item) { return acc + Number(item[key] || 0); }, 0);
}

function maskDui_(dui) {
  const s = String(dui || '').trim();
  if (s.length < 4) return s;
  return '****-' + s.slice(-4);
}

function numeroALetrasUSD_(monto) {
  const val = round2_(Math.abs(Number(monto || 0)));
  const entero = Math.floor(val);
  const centavos = String(Math.round((val - entero) * 100)).padStart(2, '0');
  return enteroALetras_(entero) + ' CON ' + centavos + '/100 DÓLARES';
}

function enteroALetras_(n) {
  if (n === 0) return 'CERO';
  const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const especiales = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
  const decenas = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  function menorMil(x) {
    if (x === 0) return '';
    if (x === 100) return 'CIEN';
    let out = '';
    const c = Math.floor(x / 100);
    const rem = x % 100;
    if (c > 0) out += centenas[c] + (rem > 0 ? ' ' : '');
    if (rem >= 10 && rem <= 19) return out + especiales[rem - 10];
    if (rem >= 21 && rem <= 29) return out + 'VEINTI' + unidades[rem - 20];
    const d = Math.floor(rem / 10);
    const u = rem % 10;
    if (d > 0) out += decenas[d] + (u > 0 ? ' Y ' : '');
    if (u > 0) out += unidades[u];
    return out;
  }

  const miles = Math.floor(n / 1000);
  const resto = n % 1000;
  let res = '';
  if (miles === 1) res += 'MIL';
  else if (miles > 1) res += menorMil(miles) + ' MIL';
  if (resto > 0) res += (res ? ' ' : '') + menorMil(resto);
  return res.trim();
}

/* ============================================================================
 * 09. INSTALACIÓN INICIAL (BOOTSTRAP) Y PRUEBAS UNITARIAS DEL MOTOR
 * ============================================================================ */

/**
 * Ejecutar UNA VEZ desde el editor de Apps Script en el libro PLANILLA_2026.
 * Crea las 8 hojas, encabezados, configuración 2026 y los 4 usuarios con PIN universal 123456.
 */
function setupPlanillaWorkbook() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const schemas = {};
  schemas[SHEETS.EMPLEADOS] = ['id_empleado', 'nombre_completo', 'dui', 'nit', 'num_isss', 'num_nup', 'fecha_ingreso', 'cargo', 'centro_costo', 'tipo_salario', 'salario_mensual', 'afp', 'aplica_isss', 'estado', 'banco', 'num_cuenta', 'updated_at'];
  schemas[SHEETS.NOVEDADES] = ['llave_periodo_emp', 'periodo', 'id_empleado', 'dias_laborados', 'dias_incapacidad', 'dias_permiso', 'dias_ausencia', 'horas_extra_diurnas', 'horas_extra_nocturnas', 'comisiones_bonos', 'adelantos', 'otros_descuentos', 'concepto_descuento', 'observaciones', 'capturado_por', 'updated_at'];
  schemas[SHEETS.PERIODOS] = ['periodo', 'estado', 'fecha_pago', 'creado_por', 'creado_en', 'aprobado_por', 'aprobado_en', 'cerrado_por', 'cerrado_en', 'snapshot_config_json', 'comentario'];
  schemas[SHEETS.CALCULO] = ['llave_periodo_emp', 'periodo', 'id_empleado', 'nombre_completo', 'centro_costo', 'salario_mensual', 'dias_pagados', 'salario_devengado', 'horas_extra_monto', 'comisiones_bonos', 'bruto', 'isss_emp', 'afp_emp', 'base_renta', 'isr', 'adelantos', 'otros_descuentos', 'concepto_descuento', 'total_descuentos', 'liquido', 'codigo_verificacion', 'boleta_entregada', 'boleta_entregada_en', 'boleta_entregada_por', 'calculado_en'];
  schemas[SHEETS.PATRONAL] = ['llave_periodo_emp', 'periodo', 'id_empleado', 'nombre_completo', 'centro_costo', 'bruto', 'isss_pat', 'afp_pat', 'incaf_pat', 'total_cargas_pat', 'antiguedad_anios', 'dias_aguinaldo', 'prov_aguinaldo', 'prov_vacaciones', 'prov_indemnizacion', 'costo_total_empresa'];
  schemas[SHEETS.USERS] = ['user_id', 'username', 'nombre', 'role', 'salt', 'pin_hash', 'activo', 'failed_attempts', 'locked_until', 'last_login'];
  schemas[SHEETS.LOG] = ['log_id', 'timestamp', 'user_id', 'action', 'before_json', 'after_json'];
  schemas[SHEETS.TXN] = ['request_id', 'action', 'user_id', 'created_at', 'response_json'];

  Object.keys(schemas).forEach(function (sheetName) {
    let sh = ss.getSheetByName(sheetName);
    if (!sh) sh = ss.insertSheet(sheetName);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, schemas[sheetName].length).setValues([schemas[sheetName]]);
      sh.setFrozenRows(1);
    }
  });

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PLN_CONFIG_JSON')) {
    props.setProperty('PLN_CONFIG_JSON', JSON.stringify(DEFAULT_CONFIG_2026_SV_));
  }
  getHmacSecret_();

  // Sembrar los 4 usuarios base con PIN inicial universal 123456
  if (SheetRepo.getAll(SHEETS.USERS).length === 0) {
    const seed = [
      { user_id: 'USR-01', username: 'manuel', nombre: 'Manuel Ruiz Calvio', role: 'owner', pin: DEFAULT_INITIAL_PIN },
      { user_id: 'USR-02', username: 'rocio', nombre: 'Rocío', role: 'finanzas', pin: DEFAULT_INITIAL_PIN },
      { user_id: 'USR-03', username: 'daniela', nombre: 'Daniela Flores', role: 'asistente', pin: DEFAULT_INITIAL_PIN },
      { user_id: 'USR-04', username: 'cristian', nombre: 'Cristian Cajul', role: 'admin_tech', pin: DEFAULT_INITIAL_PIN }
    ];
    seed.forEach(function (u) {
      const salt = Utilities.getUuid().slice(0, 12);
      SheetRepo.appendRow(SHEETS.USERS, {
        user_id: u.user_id,
        username: u.username,
        nombre: u.nombre,
        role: u.role,
        salt: salt,
        pin_hash: hashPin_(u.pin, salt),
        activo: 'TRUE',
        failed_attempts: 0,
        locked_until: '',
        last_login: ''
      });
    });
  }

  Logger.log('PLANILLA_2026 v' + APP_VERSION + ' inicializada correctamente.');
}

function runCalcUnitTests() {
  const cfg = DEFAULT_CONFIG_2026_SV_;

  const c1 = CalcEngine.calcularEmpleado(
    { salario_mensual: 410.00, aplica_isss: 'Sí', fecha_ingreso: '2024-01-01' },
    { dias_laborados: 15, otros_descuentos: 6.31, concepto_descuento: 'Descuento varios' },
    cfg, 20, '2026-11-15'
  );
  assertEq_(c1.bruto, 205.00, 'Caso 1 Bruto');
  assertEq_(c1.isss_emp, 6.15, 'Caso 1 ISSS Emp');
  assertEq_(c1.afp_emp, 14.86, 'Caso 1 AFP Emp');
  assertEq_(c1.isr, 0.00, 'Caso 1 ISR');
  assertEq_(c1.total_descuentos, 27.32, 'Caso 1 Total Descuentos');
  assertEq_(c1.liquido, 177.68, 'Caso 1 Líquido exacto');
  assertEq_(c1.total_cargas_pat, 35.37, 'Caso 1 Cargas Patronales');

  const c2 = CalcEngine.calcularEmpleado(
    { salario_mensual: 950.00, aplica_isss: 'Sí', fecha_ingreso: '2016-03-15' },
    { dias_laborados: 15 },
    cfg, 20, '2026-11-15'
  );
  assertEq_(c2.isr, 23.96, 'Caso 2 ISR Tramo II');
  assertEq_(c2.liquido, 402.35, 'Caso 2 Líquido');

  // Validar permisos de cambio de PIN (Manuel, Rocío, Cristian = true; Daniela = false)
  assertEq_(Authz.canChangePin('owner'), true, 'RBAC changePin owner');
  assertEq_(Authz.canChangePin('finanzas'), true, 'RBAC changePin finanzas');
  assertEq_(Authz.canChangePin('admin_tech'), true, 'RBAC changePin admin_tech');
  assertEq_(Authz.canChangePin('asistente'), false, 'RBAC changePin asistente bloqueado');

  // Validar formato PIN 4-6 dígitos (incluye 12356 y 123456)
  assertEq_(PIN_REGEX.test('12356'), true, 'PIN 5 dígitos 12356');
  assertEq_(PIN_REGEX.test('123456'), true, 'PIN 6 dígitos 123456');
  assertEq_(PIN_REGEX.test('123'), false, 'PIN 3 dígitos rechazado');

  Logger.log('TODAS LAS PRUEBAS UNITARIAS Y RBAC PASARON CORRECTAMENTE (OK).');
}

function assertEq_(actual, expected, label) {
  if (actual !== expected) {
    throw new Error('FALLÓ [' + label + ']: esperado=' + expected + ', obtenido=' + actual);
  }
}