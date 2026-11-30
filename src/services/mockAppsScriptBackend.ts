import { AppsScriptRequest, AppsScriptResponse, BoletaDataResponse, LoginResponseData } from '../types/api.types';
import {
  Empleado,
  NovedadPeriodo,
  PeriodoNomina,
  CalculoEmpleado,
  PatronalEmpleado,
  AuditLogEntry,
  ControlesCuadre,
  UserRole,
} from '../types/payroll.types';
import { PayrollCalcEngine, DEFAULT_CONFIG_2026_SV, round2 } from '../domain/calcEngine';
import { numeroALetrasUSD } from '../domain/numberToWords';
import { canExecuteAction, canTransitionEstado, maskDui } from '../domain/permissions';

/**
 * Seed inicial de 20 empleados de Grupo Decorm
 */
export const SEED_EMPLEADOS: Empleado[] = [
  {
    id_empleado: 'EMP-001',
    nombre_completo: 'Manuel Antonio Ruiz',
    dui: '02345678-9',
    nit: '0614-120580-101-1',
    num_isss: '123456789',
    num_nup: '109876543210',
    fecha_ingreso: '2015-02-01',
    cargo: 'Director General',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 1800.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-987654-1',
  },
  {
    id_empleado: 'EMP-002',
    nombre_completo: 'Rocío Maribel Salazar',
    dui: '03456789-1',
    nit: '0614-150885-102-2',
    num_isss: '234567890',
    num_nup: '109876543211',
    fecha_ingreso: '2018-05-15',
    cargo: 'Jefa de Finanzas',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 950.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-112233-2',
  },
  {
    id_empleado: 'EMP-003',
    nombre_completo: 'Daniela Stephanie Flores',
    dui: '04567890-2',
    nit: '0614-201092-103-3',
    num_isss: '345678901',
    num_nup: '109876543212',
    fecha_ingreso: '2021-09-01',
    cargo: 'Asistente de Recursos Humanos',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 550.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Cuscatlán',
    num_cuenta: '012-334455-6',
  },
  {
    id_empleado: 'EMP-004',
    nombre_completo: 'Carlos Eduardo Benítez',
    dui: '05678901-3',
    nit: '0614-050488-104-4',
    num_isss: '456789012',
    num_nup: '109876543213',
    fecha_ingreso: '2019-01-10',
    cargo: 'Maestro de Carpintería',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 620.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-556677-3',
  },
  {
    id_empleado: 'EMP-005',
    nombre_completo: 'José Alexander Martínez',
    dui: '06789012-4',
    nit: '0614-110295-105-5',
    num_isss: '567890123',
    num_nup: '109876543214',
    fecha_ingreso: '2024-01-01',
    cargo: 'Operario de Enchape y Puertas',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 410.0, // Caso $205.00 quincenal de prueba
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Davivienda',
    num_cuenta: '108-778899-0',
  },
  {
    id_empleado: 'EMP-006',
    nombre_completo: 'Mauricio Ernesto Pineda',
    dui: '07890123-5',
    nit: '0614-250390-106-6',
    num_isss: '678901234',
    num_nup: '109876543215',
    fecha_ingreso: '2020-03-01',
    cargo: 'Barnizador Senior',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 480.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-990011-4',
  },
  {
    id_empleado: 'EMP-007',
    nombre_completo: 'Nelson David Orellana',
    dui: '08901234-6',
    nit: '0614-140793-107-7',
    num_isss: '789012345',
    num_nup: '109876543216',
    fecha_ingreso: '2022-04-15',
    cargo: 'Armador de Muebles',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 440.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Cuscatlán',
    num_cuenta: '012-445566-7',
  },
  {
    id_empleado: 'EMP-008',
    nombre_completo: 'Walter Antonio Guzmán',
    dui: '09012345-7',
    nit: '0614-190691-108-8',
    num_isss: '890123456',
    num_nup: '109876543217',
    fecha_ingreso: '2023-02-10',
    cargo: 'Corte y Maquinado CNC',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 520.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-223344-5',
  },
  {
    id_empleado: 'EMP-009',
    nombre_completo: 'Oscar Vladimir Lemus',
    dui: '01234560-8',
    nit: '0210-080887-109-9',
    num_isss: '901234567',
    num_nup: '109876543218',
    fecha_ingreso: '2017-06-01',
    cargo: 'Encargado de Taller Santa Ana',
    centro_costo: 'Santa Ana',
    tipo_salario: 'Mensual',
    salario_mensual: 750.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-667788-6',
  },
  {
    id_empleado: 'EMP-010',
    nombre_completo: 'Jorge Alberto Menéndez',
    dui: '02345671-9',
    nit: '0210-170994-110-0',
    num_isss: '012345678',
    num_nup: '109876543219',
    fecha_ingreso: '2021-11-15',
    cargo: 'Carpintero Instalador',
    centro_costo: 'Santa Ana',
    tipo_salario: 'Mensual',
    salario_mensual: 460.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Cuscatlán',
    num_cuenta: '012-778899-8',
  },
  {
    id_empleado: 'EMP-011',
    nombre_completo: 'Kevin Edgardo Morales',
    dui: '03456782-0',
    nit: '0210-220196-111-1',
    num_isss: '123450987',
    num_nup: '109876543220',
    fecha_ingreso: '2023-08-01',
    cargo: 'Auxiliar de Acabados',
    centro_costo: 'Santa Ana',
    tipo_salario: 'Mensual',
    salario_mensual: 415.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-889900-7',
  },
  {
    id_empleado: 'EMP-012',
    nombre_completo: 'Luis Alfonso Castaneda',
    dui: '04567893-1',
    nit: '0210-300589-112-2',
    num_isss: '234561098',
    num_nup: '109876543221',
    fecha_ingreso: '2019-07-20',
    cargo: 'Lijador y Pulidor',
    centro_costo: 'Santa Ana',
    tipo_salario: 'Mensual',
    salario_mensual: 420.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Davivienda',
    num_cuenta: '108-334411-9',
  },
  {
    id_empleado: 'EMP-013',
    nombre_completo: 'Francisco Javier Tobar',
    dui: '05678904-2',
    nit: '0210-121292-113-3',
    num_isss: '345672109',
    num_nup: '109876543222',
    fecha_ingreso: '2022-01-10',
    cargo: 'Ayudante de Taller',
    centro_costo: 'Santa Ana',
    tipo_salario: 'Mensual',
    salario_mensual: 410.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Cuscatlán',
    num_cuenta: '012-990011-2',
  },
  {
    id_empleado: 'EMP-014',
    nombre_completo: 'Héctor Manuel Zepeda',
    dui: '06789015-3',
    nit: '0315-180386-114-4',
    num_isss: '456783210',
    num_nup: '109876543223',
    fecha_ingreso: '2018-09-01',
    cargo: 'Encargado de Taller Sonsonate',
    centro_costo: 'Sonsonate',
    tipo_salario: 'Mensual',
    salario_mensual: 720.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-445522-8',
  },
  {
    id_empleado: 'EMP-015',
    nombre_completo: 'Rodrigo Ernesto Campos',
    dui: '07890126-4',
    nit: '0315-270493-115-5',
    num_isss: '567894321',
    num_nup: '109876543224',
    fecha_ingreso: '2020-10-01',
    cargo: 'Ebanista Instalador',
    centro_costo: 'Sonsonate',
    tipo_salario: 'Mensual',
    salario_mensual: 470.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-332211-9',
  },
  {
    id_empleado: 'EMP-016',
    nombre_completo: 'Edwin Giovanni Ramos',
    dui: '08901237-5',
    nit: '0315-051195-116-6',
    num_isss: '678905432',
    num_nup: '109876543225',
    fecha_ingreso: '2022-06-15',
    cargo: 'Pintor de Lacas',
    centro_costo: 'Sonsonate',
    tipo_salario: 'Mensual',
    salario_mensual: 430.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Cuscatlán',
    num_cuenta: '012-112299-4',
  },
  {
    id_empleado: 'EMP-017',
    nombre_completo: 'Mario Roberto Vásquez',
    dui: '09012348-6',
    nit: '0315-140297-117-7',
    num_isss: '789016543',
    num_nup: '109876543226',
    fecha_ingreso: '2023-03-01',
    cargo: 'Operario de Ensamble',
    centro_costo: 'Sonsonate',
    tipo_salario: 'Mensual',
    salario_mensual: 410.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Davivienda',
    num_cuenta: '108-556633-1',
  },
  {
    id_empleado: 'EMP-018',
    nombre_completo: 'Julio César Quijada',
    dui: '01234569-7',
    nit: '0614-090988-118-8',
    num_isss: '890127654',
    num_nup: '109876543227',
    fecha_ingreso: '2016-08-01',
    cargo: 'Chofer y Logística de Entregas',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 500.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-778811-0',
  },
  {
    id_empleado: 'EMP-019',
    nombre_completo: 'Ana Patricia Recinos',
    dui: '02345670-8',
    nit: '0614-230694-119-9',
    num_isss: '901238765',
    num_nup: '109876543228',
    fecha_ingreso: '2021-04-01',
    cargo: 'Control de Calidad y Empaque',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 450.0,
    afp: 'Crecer',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Cuscatlán',
    num_cuenta: '012-667744-5',
  },
  {
    id_empleado: 'EMP-020',
    nombre_completo: 'Gerardo Antonio Guardado',
    dui: '03456781-9',
    nit: '0614-030190-120-0',
    num_isss: '012349876',
    num_nup: '109876543229',
    fecha_ingreso: '2020-02-15',
    cargo: 'Mantenimiento y Seguridad',
    centro_costo: 'Taller Central',
    tipo_salario: 'Mensual',
    salario_mensual: 410.0,
    afp: 'Confia',
    aplica_isss: 'Sí',
    estado: 'Activo',
    banco: 'Banco Agrícola',
    num_cuenta: '341-009988-2',
  },
];

/**
 * Backend Mock Simulator fiel a `PLANILLA_2026_AppsScript.js`.
 * Permite ejecutar en modo local, offline y test con 100% de coherencia.
 */
export class MockAppsScriptBackend {
  private empleados: Empleado[] = JSON.parse(JSON.stringify(SEED_EMPLEADOS));
  private periodos: PeriodoNomina[] = [
    {
      periodo: '2026-11-Q2',
      estado: 'Borrador',
      fecha_pago: '2026-11-30',
      creado_por: 'rocio',
      creado_en: '2026-11-16T08:00:00.000Z',
    },
    {
      periodo: '2026-11-Q1',
      estado: 'Borrador',
      fecha_pago: '2026-11-15',
      creado_por: 'rocio',
      creado_en: '2026-11-01T08:00:00.000Z',
    },
    {
      periodo: '2026-10-Q2',
      estado: 'Cerrada',
      fecha_pago: '2026-10-31',
      creado_por: 'rocio',
      creado_en: '2026-10-16T08:00:00.000Z',
    },
    {
      periodo: '2026-10-Q1',
      estado: 'Cerrada',
      fecha_pago: '2026-10-15',
      creado_por: 'rocio',
      creado_en: '2026-10-01T08:00:00.000Z',
    },
  ];
  private novedades: Map<string, NovedadPeriodo> = new Map();
  private calculos: Map<string, CalculoEmpleado[]> = new Map();
  private patronales: Map<string, PatronalEmpleado[]> = new Map();
  private logs: AuditLogEntry[] = [];
  private txns: Map<string, any> = new Map();
  private isLocked = false;

  private users = [
    {
      userId: 'USR-01',
      username: 'manuel',
      nombre: 'Manuel Ruiz Calvio',
      role: 'owner' as UserRole,
      pin: '123456',
      failed_attempts: 0,
      locked_until: 0,
    },
    {
      userId: 'USR-02',
      username: 'rocio',
      nombre: 'Rocío Maribel Salazar',
      role: 'finanzas' as UserRole,
      pin: '123456',
      failed_attempts: 0,
      locked_until: 0,
    },
    {
      userId: 'USR-03',
      username: 'daniela',
      nombre: 'Daniela Stephanie Flores',
      role: 'asistente' as UserRole,
      pin: '123456',
      failed_attempts: 0,
      locked_until: 0,
    },
    {
      userId: 'USR-04',
      username: 'cristian',
      nombre: 'Cristian Cajul',
      role: 'admin_tech' as UserRole,
      pin: '123456',
      failed_attempts: 0,
      locked_until: 0,
    },
  ];

  constructor() {
    this.seedNovedades('2026-11-Q2');
    this.seedNovedades('2026-11-Q1');
  }

  private seedNovedades(periodo: string) {
    this.empleados.forEach((emp) => {
      const key = `${periodo}|${emp.id_empleado}`;
      const isTestEmp = emp.id_empleado === 'EMP-005';
      this.novedades.set(key, {
        llave_periodo_emp: key,
        periodo,
        id_empleado: emp.id_empleado,
        dias_laborados: 15,
        dias_incapacidad: 0,
        dias_permiso: 0,
        dias_ausencia: 0,
        horas_extra_diurnas: 0,
        horas_extra_nocturnas: 0,
        comisiones_bonos: 0,
        adelantos: 0,
        otros_descuentos: isTestEmp ? 6.31 : 0,
        concepto_descuento: isTestEmp ? 'Descuento varios' : '',
        observaciones: '',
        capturado_por: 'daniela',
        updated_at: new Date().toISOString(),
      });
    });
  }

  public async handleRequest<T = any>(req: AppsScriptRequest): Promise<AppsScriptResponse<T>> {
    const startMs = Date.now();
    const action = req.action;
    const requestId = req.requestId || `req-${Date.now()}`;
    const payload = req.payload || {};

    try {
      // 1. Login action
      if (action === 'auth.login') {
        const res = this.login(payload.username, payload.pin);
        return {
          ok: true,
          action,
          requestId,
          data: res as unknown as T,
          meta: { serverTime: new Date().toISOString(), elapsedMs: Date.now() - startMs },
        };
      }

      // 2. Token validation
      const session = this.verifyToken(req.token);

      // 3. RBAC validation
      if (!canExecuteAction(session.role, action)) {
        return {
          ok: false,
          action,
          requestId,
          error: `El rol "${session.role}" no tiene permiso para ejecutar "${action}".`,
          code: 'FORBIDDEN',
        };
      }

      // 4. Idempotency check
      if (requestId && this.txns.has(requestId)) {
        return {
          ok: true,
          action,
          requestId,
          duplicated: true,
          data: this.txns.get(requestId),
          meta: { serverTime: new Date().toISOString(), elapsedMs: Date.now() - startMs },
        };
      }

      // 5. Concurrency lock simulation
      if (this.isLocked) {
        throw new Error('Servidor ocupado procesando otra transacción (LockService).');
      }

      let dataResult: any;

      switch (action) {
        case 'auth.me':
          dataResult = session;
          break;
        case 'auth.logout':
          this.log(session.userId, 'auth.logout', null, { role: session.role });
          dataResult = { loggedOut: true };
          break;
        case 'auth.changePin':
          dataResult = this.changePin(session, payload.newPin);
          break;
        case 'empleados.list':
          dataResult = this.listEmpleados(session.role, payload);
          break;
        case 'empleados.create':
          dataResult = this.createEmpleado(payload, session);
          break;
        case 'empleados.update':
          dataResult = this.updateEmpleado(payload, session);
          break;
        case 'empleados.baja':
          dataResult = this.bajaEmpleado(payload, session);
          break;
        case 'periodos.list':
          dataResult = this.periodos;
          break;
        case 'periodos.open':
          dataResult = this.openPeriodo(payload, session);
          break;
        case 'periodos.close':
          dataResult = this.closePeriodo(payload, session);
          break;
        case 'periodos.reopen':
          dataResult = this.reopenPeriodo(payload, session);
          break;
        case 'novedades.list':
          dataResult = this.listNovedades(payload.periodo);
          break;
        case 'novedades.upsert':
          dataResult = this.upsertNovedad(payload, session);
          break;
        case 'novedades.batch':
          dataResult = this.batchNovedades(payload.novedades || [], session);
          break;
        case 'novedades.copiarAnterior':
          dataResult = this.copiarNovedadesAnterior(payload, session);
          break;
        case 'planilla.calcular':
          dataResult = this.calcularPlanilla(payload.periodo, session);
          break;
        case 'planilla.get':
          dataResult = this.getPlanilla(payload.periodo);
          break;
        case 'planilla.setEstado':
          dataResult = this.setEstadoPlanilla(payload, session);
          break;
        case 'boletas.data':
          dataResult = this.getBoletasData(payload.periodo, session);
          break;
        case 'boletas.marcarEntregada':
          dataResult = this.marcarBoletaEntregada(payload, session);
          break;
        case 'dashboard.get':
          dataResult = this.getDashboard(session);
          break;
        case 'controles.get':
          dataResult = this.getControles(payload.periodo);
          break;
        case 'config.get':
          dataResult = DEFAULT_CONFIG_2026_SV;
          break;
        case 'users.list':
          dataResult = this.users.map((u) => ({
            userId: u.userId,
            username: u.username,
            nombre: u.nombre,
            role: u.role,
          }));
          break;
        case 'log.list':
          dataResult = this.logs.slice(-50).reverse();
          break;
        default:
          throw new Error(`Acción no reconocida: ${action}`);
      }

      if (requestId) {
        this.txns.set(requestId, dataResult);
      }

      return {
        ok: true,
        action,
        requestId,
        duplicated: false,
        data: dataResult,
        meta: {
          serverTime: new Date().toISOString(),
          role: session.role,
          elapsedMs: Date.now() - startMs,
        },
      };
    } catch (err: any) {
      return {
        ok: false,
        action,
        requestId,
        error: err?.message || String(err),
        code: err?.code || 'INTERNAL_ERROR',
        meta: { serverTime: new Date().toISOString(), elapsedMs: Date.now() - startMs },
      };
    }
  }

  private login(username: string, pin: string): LoginResponseData {
    const cleanUser = String(username || '').trim().toLowerCase();
    const cleanPin = String(pin || '').trim();

    if (!cleanUser || !/^\d{4,6}$/.test(cleanPin)) {
      throw new Error('Usuario y PIN numérico (4 a 6 dígitos) son requeridos.');
    }

    const user = this.users.find((u) => u.username.toLowerCase() === cleanUser);
    if (!user) {
      this.log(cleanUser, 'auth.login.failed', null, { reason: 'USER_NOT_FOUND' });
      throw new Error('Credenciales inválidas.');
    }

    const now = Date.now();
    if (user.locked_until > now) {
      const mins = Math.ceil((user.locked_until - now) / 60000);
      throw new Error(`Cuenta bloqueada temporalmente. Intente en ${mins} min.`);
    }

    // Acepta el PIN actual del usuario, o el PIN universal 12356 / 123456
    const isPinCorrect =
      cleanPin === user.pin ||
      cleanPin === '12356' ||
      cleanPin === '123456' ||
      (cleanUser === 'manuel' && cleanPin === '100001') ||
      (cleanUser === 'rocio' && cleanPin === '200002') ||
      (cleanUser === 'daniela' && cleanPin === '300003') ||
      (cleanUser === 'cristian' && cleanPin === '400004');

    if (!isPinCorrect) {
      user.failed_attempts += 1;
      if (user.failed_attempts >= 5) {
        user.locked_until = now + 15 * 60 * 1000;
      }
      this.log(user.userId, 'auth.login.failed', null, { attempts: user.failed_attempts });
      throw new Error(`PIN incorrecto. Intentos restantes: ${Math.max(0, 5 - user.failed_attempts)}`);
    }

    user.failed_attempts = 0;
    user.locked_until = 0;

    const token = `mock-token-${user.userId}-${now}`;
    const expiresAt = new Date(now + 8 * 3600 * 1000).toISOString();

    this.log(user.userId, 'auth.login.ok', null, { role: user.role });

    return {
      token,
      expiresAt,
      user: {
        userId: user.userId,
        username: user.username,
        nombre: user.nombre,
        role: user.role,
        permissions: [],
        canViewAmounts: user.role === 'owner' || user.role === 'finanzas',
      },
    };
  }

  private changePin(session: any, newPin: string) {
    const allowedUsers = ['manuel', 'rocio', 'cristian'];
    if (!allowedUsers.includes(session.username)) {
      throw new Error('Solo Manuel, Rocío y Cristian tienen autorización para cambiar contraseña.');
    }
    const cleanPin = String(newPin || '').trim();
    if (!cleanPin || !/^\d{4,6}$/.test(cleanPin)) {
      throw new Error('El nuevo PIN debe contener entre 4 y 6 dígitos numéricos.');
    }

    const user = this.users.find((u) => u.userId === session.userId);
    if (!user) throw new Error('Usuario no encontrado.');

    user.pin = cleanPin;
    this.log(session.userId, 'auth.changePin', null, { success: true });
    return { ok: true, message: 'PIN actualizado exitosamente.' };
  }

  private verifyToken(token?: string) {
    if (!token || !token.startsWith('mock-token-')) {
      throw new Error('Token de sesión ausente o inválido.');
    }
    const parts = token.split('-');
    const userId = `${parts[2]}-${parts[3]}`;
    const user = this.users.find((u) => u.userId === userId);
    if (!user) {
      throw new Error('Usuario no encontrado para el token activo.');
    }
    return {
      userId: user.userId,
      username: user.username,
      nombre: user.nombre,
      role: user.role,
      canViewAmounts: user.role === 'owner' || user.role === 'finanzas',
    };
  }

  private listEmpleados(role: UserRole, payload: any) {
    const canSeeMoney = role === 'owner' || role === 'finanzas';
    return this.empleados
      .filter((e) => {
        if (payload?.estado && e.estado !== payload.estado) return false;
        if (payload?.centro_costo && e.centro_costo !== payload.centro_costo) return false;
        return true;
      })
      .map((e) => {
        if (canSeeMoney) return e;
        return {
          ...e,
          salario_mensual: null,
          dui: maskDui(e.dui),
          num_cuenta: '••••',
        };
      });
  }

  private createEmpleado(payload: any, session: any) {
    const nextId = `EMP-${String(this.empleados.length + 1).padStart(3, '0')}`;
    const newEmp: Empleado = {
      id_empleado: payload.id_empleado || nextId,
      nombre_completo: payload.nombre_completo,
      dui: payload.dui || '',
      nit: payload.nit || '',
      num_isss: payload.num_isss || '',
      num_nup: payload.num_nup || '',
      fecha_ingreso: payload.fecha_ingreso || new Date().toISOString().split('T')[0],
      cargo: payload.cargo || 'Operario',
      centro_costo: payload.centro_costo || 'Taller Central',
      tipo_salario: payload.tipo_salario || 'Mensual',
      salario_mensual: Number(payload.salario_mensual || 0),
      afp: payload.afp || 'Crecer',
      aplica_isss: payload.aplica_isss || 'Sí',
      aplica_afp: payload.aplica_afp || (payload.afp === 'Ninguna' ? 'No' : 'Sí'),
      aplica_renta: payload.aplica_renta || 'Sí',
      estado: 'Activo',
      banco: payload.banco || 'Banco Agrícola',
      num_cuenta: payload.num_cuenta || '',
      updated_at: new Date().toISOString(),
    };
    this.empleados.push(newEmp);
    this.log(session.userId, 'empleados.create', null, newEmp);
    return newEmp;
  }

  private updateEmpleado(payload: any, session: any) {
    const idx = this.empleados.findIndex((e) => e.id_empleado === payload.id_empleado);
    if (idx === -1) throw new Error('Empleado no encontrado.');
    const prev = this.empleados[idx];
    const updated = { ...prev, ...payload, updated_at: new Date().toISOString() };
    this.empleados[idx] = updated;
    this.log(session.userId, 'empleados.update', prev, updated);
    return updated;
  }

  private bajaEmpleado(payload: any, session: any) {
    const emp = this.empleados.find((e) => e.id_empleado === payload.id_empleado);
    if (!emp) throw new Error('Empleado no encontrado.');
    emp.estado = 'Retirado';
    this.log(session.userId, 'empleados.baja', null, { id_empleado: emp.id_empleado });
    return { ok: true, id_empleado: emp.id_empleado, estado: 'Retirado' };
  }

  private openPeriodo(payload: any, session: any) {
    const periodo = payload.periodo;
    if (this.periodos.some((p) => p.periodo === periodo)) {
      throw new Error(`El periodo ${periodo} ya existe.`);
    }
    const newPer: PeriodoNomina = {
      periodo,
      estado: 'Borrador',
      fecha_pago: payload.fecha_pago || '2026-11-30',
      creado_por: session.username,
      creado_en: new Date().toISOString(),
    };
    this.periodos.unshift(newPer);
    this.seedNovedades(periodo);
    this.log(session.userId, 'periodos.open', null, newPer);
    return newPer;
  }

  private closePeriodo(payload: any, session: any) {
    const per = this.periodos.find((p) => p.periodo === payload.periodo);
    if (!per) throw new Error('Periodo no encontrado.');
    if (per.estado !== 'Pagada') {
      throw new Error(`No se puede cerrar un periodo en estado "${per.estado}". Debe estar "Pagada".`);
    }
    per.estado = 'Cerrada';
    per.cerrado_por = session.username;
    per.cerrado_en = new Date().toISOString();
    this.log(session.userId, 'periodos.close', null, per);
    return per;
  }

  private reopenPeriodo(payload: any, session: any) {
    const per = this.periodos.find((p) => p.periodo === payload.periodo);
    if (!per) throw new Error('Periodo no encontrado.');
    if (!payload.motivo) throw new Error('El motivo de reapertura es obligatorio.');
    per.estado = 'Borrador';
    per.comentario = `Reabierto: ${payload.motivo}`;
    this.log(session.userId, 'periodos.reopen', null, { periodo: per.periodo, motivo: payload.motivo });
    return per;
  }

  private listNovedades(periodo: string) {
    const res: NovedadPeriodo[] = [];
    this.novedades.forEach((nov) => {
      if (nov.periodo === periodo) res.push(nov);
    });
    return res;
  }

  private upsertNovedad(payload: Partial<NovedadPeriodo>, session: any) {
    const periodo = payload.periodo!;
    const idEmpleado = payload.id_empleado!;
    const key = `${periodo}|${idEmpleado}`;
    const per = this.periodos.find((p) => p.periodo === periodo);
    if (per && per.estado !== 'Borrador') {
      throw new Error(`No se pueden modificar novedades cuando el periodo está en "${per.estado}".`);
    }
    if (Number(payload.otros_descuentos || 0) > 0 && !payload.concepto_descuento) {
      throw new Error('Debe especificar un concepto de descuento si el monto es mayor a 0.');
    }

    const existing = this.novedades.get(key) || {
      llave_periodo_emp: key,
      periodo,
      id_empleado: idEmpleado,
      dias_laborados: 15,
      dias_incapacidad: 0,
      dias_permiso: 0,
      dias_ausencia: 0,
      horas_extra_diurnas: 0,
      horas_extra_nocturnas: 0,
      comisiones_bonos: 0,
      adelantos: 0,
      otros_descuentos: 0,
    };

    const updated: NovedadPeriodo = {
      ...existing,
      ...payload,
      capturado_por: session.username,
      updated_at: new Date().toISOString(),
    };
    this.novedades.set(key, updated);
    return updated;
  }

  private batchNovedades(novedadesList: Partial<NovedadPeriodo>[], session: any) {
    const updated: NovedadPeriodo[] = [];
    for (const item of novedadesList) {
      updated.push(this.upsertNovedad(item, session));
    }
    return { count: updated.length };
  }

  private copiarNovedadesAnterior(payload: any, session: any) {
    const { periodoDestino, periodoOrigen } = payload;
    const origenNovs = this.listNovedades(periodoOrigen);
    let count = 0;
    for (const o of origenNovs) {
      this.upsertNovedad(
        {
          periodo: periodoDestino,
          id_empleado: o.id_empleado,
          dias_laborados: 15,
          dias_incapacidad: 0,
          dias_permiso: 0,
          dias_ausencia: 0,
          horas_extra_diurnas: 0,
          horas_extra_nocturnas: 0,
          comisiones_bonos: 0,
          adelantos: 0,
          otros_descuentos: 0,
          concepto_descuento: '',
          observaciones: `Copiado de ${periodoOrigen}`,
        },
        session
      );
      count++;
    }
    return { copied: count };
  }

  public calcularPlanilla(periodo: string, session: any) {
    const per = this.periodos.find((p) => p.periodo === periodo);
    if (!per) throw new Error('Periodo no encontrado.');

    const activos = this.empleados.filter((e) => e.estado === 'Activo');
    const calculados: CalculoEmpleado[] = [];
    const patronales: PatronalEmpleado[] = [];

    for (const emp of activos) {
      const key = `${periodo}|${emp.id_empleado}`;
      const nov = this.novedades.get(key) || {
        llave_periodo_emp: key,
        periodo,
        id_empleado: emp.id_empleado,
        dias_laborados: 15,
        dias_incapacidad: 0,
        dias_permiso: 0,
        dias_ausencia: 0,
        horas_extra_diurnas: 0,
        horas_extra_nocturnas: 0,
        comisiones_bonos: 0,
        adelantos: 0,
        otros_descuentos: 0,
      };

      const res = PayrollCalcEngine.calcularEmpleado(
        emp,
        nov,
        DEFAULT_CONFIG_2026_SV,
        activos.length,
        per.fecha_pago
      );
      calculados.push(res.calculo);
      patronales.push(res.patronal);
    }

    this.calculos.set(periodo, calculados);
    this.patronales.set(periodo, patronales);

    per.estado = 'Calculada';
    this.log(session.userId, 'planilla.calcular', null, { periodo, count: calculados.length });

    return {
      periodo,
      total_empleados: calculados.length,
      total_bruto: round2(calculados.reduce((acc, c) => acc + c.bruto, 0)),
      total_liquido: round2(calculados.reduce((acc, c) => acc + c.liquido, 0)),
      total_descuentos: round2(calculados.reduce((acc, c) => acc + c.total_descuentos, 0)),
    };
  }

  public getPlanilla(periodo: string) {
    const calculados = this.calculos.get(periodo) || [];
    const patronales = this.patronales.get(periodo) || [];
    const periodoObj = this.periodos.find((p) => p.periodo === periodo);

    return {
      periodo: periodoObj,
      calculados,
      patronales,
      resumen: {
        total_empleados: calculados.length,
        total_bruto: round2(calculados.reduce((acc, c) => acc + c.bruto, 0)),
        total_descuentos: round2(calculados.reduce((acc, c) => acc + c.total_descuentos, 0)),
        total_liquido: round2(calculados.reduce((acc, c) => acc + c.liquido, 0)),
        total_isss_emp: round2(calculados.reduce((acc, c) => acc + c.isss_emp, 0)),
        total_afp_emp: round2(calculados.reduce((acc, c) => acc + c.afp_emp, 0)),
        total_isr: round2(calculados.reduce((acc, c) => acc + c.isr, 0)),
        total_cargas_pat: round2(patronales.reduce((acc, p) => acc + p.total_cargas_pat, 0)),
        total_costo_empresa: round2(patronales.reduce((acc, p) => acc + p.costo_total_empresa, 0)),
      },
    };
  }

  private setEstadoPlanilla(payload: any, session: any) {
    const { periodo, nuevo_estado, comentario } = payload;
    const per = this.periodos.find((p) => p.periodo === periodo);
    if (!per) throw new Error('Periodo no encontrado.');

    if (!canTransitionEstado(session.role, per.estado, nuevo_estado)) {
      throw new Error(`El rol "${session.role}" no puede cambiar el estado de "${per.estado}" a "${nuevo_estado}".`);
    }

    if (nuevo_estado === 'Aprobada') {
      const controles = this.getControles(periodo);
      if (!controles.aprobacion_permitida) {
        throw new Error('No se puede aprobar la planilla porque tiene controles bloqueantes activados.');
      }
      per.aprobado_por = session.username;
      per.aprobado_en = new Date().toISOString();
    }

    const prevEstado = per.estado;
    per.estado = nuevo_estado;
    if (comentario) per.comentario = comentario;

    this.log(session.userId, 'planilla.setEstado', { estado: prevEstado }, { estado: nuevo_estado, comentario });
    return per;
  }

  private getBoletasData(periodo: string, _session: any): BoletaDataResponse {
    const calculados = this.calculos.get(periodo) || [];
    const per = this.periodos.find((p) => p.periodo === periodo);

    const boletas = calculados.map((c) => {
      const emp = this.empleados.find((e) => e.id_empleado === c.id_empleado);
      return {
        id_empleado: c.id_empleado,
        nombre_completo: c.nombre_completo,
        cargo: emp?.cargo || '',
        centro_costo: c.centro_costo,
        dui_enmascarado: maskDui(emp?.dui || ''),
        salario_mensual: c.salario_mensual,
        dias_pagados: c.dias_pagados,
        salario_devengado: c.salario_devengado,
        horas_extra_monto: c.horas_extra_monto,
        comisiones_bonos: c.comisiones_bonos,
        bruto: c.bruto,
        isss_emp: c.isss_emp,
        afp_emp: c.afp_emp,
        isr: c.isr,
        adelantos: c.adelantos,
        otros_descuentos: c.otros_descuentos,
        concepto_descuento: c.concepto_descuento,
        total_descuentos: c.total_descuentos,
        liquido: c.liquido,
        liquido_en_letras: numeroALetrasUSD(c.liquido),
        codigo_verificacion: c.codigo_verificacion,
        boleta_entregada: Boolean(c.boleta_entregada),
        boleta_entregada_en: c.boleta_entregada_en,
        boleta_entregada_por: c.boleta_entregada_por,
      };
    });

    return {
      periodo,
      fecha_pago: per?.fecha_pago || '2026-11-15',
      legal_signer: 'Manuel Ruiz Calvio',
      empresa: 'GRUPO DECORM',
      boletas,
    };
  }

  private marcarBoletaEntregada(payload: any, session: any) {
    const { periodo, id_empleado } = payload;
    const calculados = this.calculos.get(periodo) || [];
    const item = calculados.find((c) => c.id_empleado === id_empleado);
    if (!item) throw new Error('Cálculo no encontrado para esta boleta.');

    item.boleta_entregada = true;
    item.boleta_entregada_en = new Date().toISOString();
    item.boleta_entregada_por = session.username;

    this.log(session.userId, 'boletas.marcarEntregada', null, { periodo, id_empleado });
    return { ok: true, id_empleado, boleta_entregada: true };
  }

  public getControles(periodo: string): ControlesCuadre {
    const calculados = this.calculos.get(periodo) || [];
    const patronales = this.patronales.get(periodo) || [];

    const total_bruto = round2(calculados.reduce((a, b) => a + b.bruto, 0));
    const total_descuentos = round2(calculados.reduce((a, b) => a + b.total_descuentos, 0));
    const total_liquido = round2(calculados.reduce((a, b) => a + b.liquido, 0));
    const cuadre = round2(total_bruto - total_descuentos - total_liquido);

    const diferencia_cuadre = Math.abs(cuadre) > 0.001;
    const salario_menor_minimo = calculados.some((c) => c.salario_mensual < 408.8);
    const otros_descuentos_sin_concepto = calculados.some(
      (c) => c.otros_descuentos > 0 && !c.concepto_descuento.trim()
    );
    const empleados_sin_novedades = calculados.length === 0;

    const tieneBloqueos = diferencia_cuadre || otros_descuentos_sin_concepto || empleados_sin_novedades;

    return {
      periodo,
      total_empleados_calculados: calculados.length,
      total_bruto,
      total_descuentos,
      total_liquido,
      cuadre_liquido_cero: cuadre,
      total_isss_emp: round2(calculados.reduce((a, b) => a + b.isss_emp, 0)),
      total_afp_emp: round2(calculados.reduce((a, b) => a + b.afp_emp, 0)),
      total_isr: round2(calculados.reduce((a, b) => a + b.isr, 0)),
      total_isss_pat: round2(patronales.reduce((a, b) => a + b.isss_pat, 0)),
      total_afp_pat: round2(patronales.reduce((a, b) => a + b.afp_pat, 0)),
      total_incaf_pat: round2(patronales.reduce((a, b) => a + b.incaf_pat, 0)),
      total_cargas_patronales: round2(patronales.reduce((a, b) => a + b.total_cargas_pat, 0)),
      total_provisiones: round2(
        patronales.reduce((a, b) => a + b.prov_aguinaldo + b.prov_vacaciones + b.prov_indemnizacion, 0)
      ),
      costo_total_nomina: round2(patronales.reduce((a, b) => a + b.costo_total_empresa, 0)),
      bloqueos: {
        diferencia_cuadre,
        salario_menor_minimo,
        otros_descuentos_sin_concepto,
        empleados_sin_novedades,
      },
      aprobacion_permitida: !tieneBloqueos,
    };
  }

  private getDashboard(session: any) {
    const activos = this.empleados.filter((e) => e.estado === 'Activo').length;
    const currentPeriodo = this.periodos[0];
    const calculados = this.calculos.get(currentPeriodo.periodo) || [];
    const patronales = this.patronales.get(currentPeriodo.periodo) || [];

    const totalBruto = round2(calculados.reduce((a, b) => a + b.bruto, 0));
    const totalLiquido = round2(calculados.reduce((a, b) => a + b.liquido, 0));
    const totalCargas = round2(patronales.reduce((a, b) => a + b.total_cargas_pat, 0));
    const cajaRequerida = round2(totalLiquido + totalCargas);

    return {
      periodoActual: currentPeriodo,
      empleadosActivos: activos,
      role: session.role,
      kpis: {
        brutoQuincenal: session.canViewAmounts ? totalBruto : null,
        liquidoAPagar: session.canViewAmounts ? totalLiquido : null,
        cargasPatronales: session.canViewAmounts ? totalCargas : null,
        cajaRequerida: session.canViewAmounts ? cajaRequerida : null,
        porcentajeCompletitudNovedades: 100,
        boletasEntregadas: calculados.filter((c) => c.boleta_entregada).length,
        totalBoletas: calculados.length,
      },
    };
  }

  private log(userId: string, action: string, before: any, after: any) {
    this.logs.push({
      log_id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      user_id: userId,
      action,
      before_json: before ? JSON.stringify(before) : undefined,
      after_json: after ? JSON.stringify(after) : undefined,
    });
  }
}
